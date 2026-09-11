
import { createClient } from '@supabase/supabase-js';

// Configurações de acesso à Cloud Monte Imobiliária
// Estas chaves permitem que a aplicação execute operações de leitura e escrita
// Sanitize and validate URL
const getSanitizedUrl = (url: string) => {
  if (!url) return '';
  let sanitized = url.trim();
  // Remove any internal spaces (typo common in copy-pasting)
  sanitized = sanitized.replace(/\s+/g, '');
  // Handle common typo cases from user input
  if (sanitized.includes('https::')) sanitized = sanitized.replace('https::', 'https://');
  if (sanitized.includes('http://:')) sanitized = sanitized.replace('http://:', 'http://');
  if (sanitized.includes('https://:')) sanitized = sanitized.replace('https://:', 'https://');
  
  if (!sanitized.startsWith('http') && sanitized.length > 0) sanitized = `https://${sanitized}`;
  
  // Strip REST/Auth endpoint suffixes if copied from Supabase dashboard
  sanitized = sanitized.replace(/\/rest\/v1\/?$/, '');
  sanitized = sanitized.replace(/\/auth\/v1\/?$/, '');

  if (sanitized.length > 0 && !sanitized.includes('.supabase.co') && !sanitized.includes('localhost')) {
     sanitized = sanitized.endsWith('/') ? sanitized.slice(0, -1) : sanitized;
     sanitized = `${sanitized}.supabase.co`;
  }
  // Remove trailing slashes
  sanitized = sanitized.replace(/\/+$/, '');
  return sanitized;
};

const rawUrl = import.meta.env.VITE_SUPABASE_URL || 'https://vazhjvigorytfuebfdca.supabase.co';
const supabaseUrl = getSanitizedUrl(rawUrl);
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_cAdT9JABZhCUoBAL50KJkQ_7F6b-qo9').trim();

console.log('Initializing Supabase with URL:', supabaseUrl);

// Suppress benign browser Web Locks 'steal' rejection and transient fetch rejections
if (typeof window !== 'undefined') {
  window.addEventListener('unhandledrejection', (event) => {
    const msg = event?.reason?.message || String(event?.reason || '');
    if (
      msg.includes("Lock broken by another request with the 'steal' option") ||
      (event?.reason?.name === 'AbortError' && msg.includes('steal'))
    ) {
      event.preventDefault();
      console.warn("Handled browser Web Locks lock collision gracefully:", msg);
      return;
    }

    if (
      msg.includes('Failed to fetch') ||
      msg.includes('Load failed') ||
      msg.includes('NetworkError') ||
      event?.reason?.name === 'TypeError' && msg.includes('fetch')
    ) {
      event.preventDefault();
      console.warn("Handled transient network/fetch rejection gracefully:", msg);
      return;
    }
  });
}

// In-memory sequential lock to replace browser navigator.locks API and avoid 'steal' lock break cascades
const lockQueue: Record<string, Promise<any>> = {};

const safeLock = async <R>(name: string, _acquireTimeout: number, fn: () => Promise<R>): Promise<R> => {
  const prev = lockQueue[name] || Promise.resolve();
  let release: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  lockQueue[name] = prev.then(() => current, () => current);

  try {
    await prev.catch(() => {});
    return await fn();
  } finally {
    release!();
  }
};

// Resilient fetch wrapper to retry on transient network or aborted fetch errors with progressive backoff
const resilientFetch: typeof fetch = async (input, init) => {
  const maxRetries = 2;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fetch(input, init);
    } catch (err: any) {
      const isTransient = 
        err?.name === 'AbortError' || 
        err?.message?.includes('Failed to fetch') ||
        err?.message?.includes('NetworkError') ||
        err?.message?.includes('Load failed') ||
        (err?.name === 'TypeError' && String(err?.message || '').includes('fetch'));
      
      if (isTransient && attempt < maxRetries) {
        await new Promise((resolve) => setTimeout(resolve, 200 * (attempt + 1)));
        continue;
      }

      // If the browser is completely offline or the request was blocked by an adblocker/cross-origin policy
      const url = typeof input === 'string' ? input : ((input as any)?.url || '');
      const method = (init?.method || (input as any)?.method || 'GET').toUpperCase();

      if (url.includes('/rest/v1/')) {
        console.warn(`[Supabase Network Notice] Sem conexão ou requisição restrita para ${url}. Ativando modo local.`);
        if (method === 'GET' || method === 'HEAD') {
          return new Response('[]', {
            status: 200,
            headers: {
              'Content-Type': 'application/json',
              'Content-Range': '0-0/0'
            }
          });
        }
        return new Response(JSON.stringify({ error: 'network_unavailable', message: 'Conexão indisponível no momento' }), {
          status: 503,
          headers: { 'Content-Type': 'application/json' }
        });
      }

      if (url.includes('/auth/v1/')) {
        return new Response(JSON.stringify({ error: 'network_unavailable', message: 'Serviço de autenticação temporariamente indisponível' }), {
          status: 503,
          headers: { 'Content-Type': 'application/json' }
        });
      }

      throw err;
    }
  }
  return await fetch(input, init);
};

// Inicialização do cliente Supabase com tratamento de erro
let supabaseInstance: any;
try {
  supabaseInstance = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: 'monte-auth-token',
      lock: safeLock,
    },
    global: {
      fetch: resilientFetch,
    },
  });
} catch (error) {
  console.warn('Aviso na inicialização do Supabase client:', error);
  supabaseInstance = {
    auth: { onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }), getSession: async () => ({ data: { session: null }, error: new Error('Invalid Supabase Configuration') }), signOut: async () => {} },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: new Error('Invalid Supabase Configuration') }) }) }) })
  } as any;
}

// Helpers para acessar os esquemas corporativos (hr, fleet, finance, catalog, core)
export const db = {
  hr: (table: string) => supabaseInstance.schema('hr').from(table),
  fleet: (table: string) => supabaseInstance.schema('fleet').from(table),
  finance: (table: string) => supabaseInstance.schema('finance').from(table),
  catalog: (table: string) => supabaseInstance.schema('catalog').from(table),
  core: (table: string) => supabaseInstance.schema('core').from(table),
  public: (table: string) => supabaseInstance.from(table)
};

export const supabase = supabaseInstance;

