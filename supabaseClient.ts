import { createClient } from '@supabase/supabase-js';

// Configurações de acesso à Cloud Monte Imobiliária
// Sanitize and validate URL
const getSanitizedUrl = (url: string) => {
  if (!url) return '';
  let sanitized = url.trim();
  sanitized = sanitized.replace(/\s+/g, '');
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
  sanitized = sanitized.replace(/\/+$/, '');
  return sanitized;
};

const DEFAULT_SUPABASE_URL = 'https://juqmiupwjdlkgysjhqhh.supabase.co';
const DEFAULT_SUPABASE_KEY = 'sb_publishable_XECAz8Qqp6NFFHBWnRChgg_2vY-QAsD';

const envUrl = import.meta.env.VITE_SUPABASE_URL || '';
const isLegacyEnvUrl = envUrl.includes('vazhjvigorytfuebfdca') || envUrl.includes('yoktcnhhwdoffwjpcrqp');

const rawUrl = (!envUrl || isLegacyEnvUrl) ? DEFAULT_SUPABASE_URL : envUrl;
const supabaseUrl = getSanitizedUrl(rawUrl);
const supabaseAnonKey = (
  (!import.meta.env.VITE_SUPABASE_ANON_KEY || isLegacyEnvUrl)
    ? DEFAULT_SUPABASE_KEY
    : import.meta.env.VITE_SUPABASE_ANON_KEY
).trim();

// Auto-clear stale auth tokens when switching Supabase projects
if (typeof window !== 'undefined') {
  try {
    const projectRef = supabaseUrl.split('://')[1]?.split('.')[0] || 'juqmiupwjdlkgysjhqhh';
    const storedRef = localStorage.getItem('monte_supabase_ref');
    if (storedRef !== projectRef) {
      Object.keys(localStorage).forEach((key) => {
        if (
          key.startsWith('sb-') ||
          key.startsWith('supabase.') ||
          key === 'monte-auth-token' ||
          key === 'monte_active_user' ||
          key === 'monte_auth_error'
        ) {
          localStorage.removeItem(key);
        }
      });
      sessionStorage.clear();
      localStorage.setItem('monte_supabase_ref', projectRef);
    }
  } catch (e) {
    // Ignore storage access errors
  }

  window.addEventListener('unhandledrejection', (event) => {
    const msg = event?.reason?.message || String(event?.reason || '');
    if (
      msg.includes("Lock broken by another request with the 'steal' option") ||
      (event?.reason?.name === 'AbortError' && msg.includes('steal'))
    ) {
      event.preventDefault();
      return;
    }

    if (
      msg.includes('Failed to fetch') ||
      msg.includes('Load failed') ||
      msg.includes('NetworkError') ||
      (event?.reason?.name === 'TypeError' && msg.includes('fetch'))
    ) {
      event.preventDefault();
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

// Helper to clone headers and switch profile to 'public' when custom schema is not exposed
const withPublicProfileInit = (init?: RequestInit): RequestInit | undefined => {
  if (!init) return init;
  const headers = new Headers(init.headers || {});
  let changed = false;
  const acceptProfile = headers.get('Accept-Profile');
  if (acceptProfile && acceptProfile !== 'public') {
    headers.set('Accept-Profile', 'public');
    changed = true;
  }
  const contentProfile = headers.get('Content-Profile');
  if (contentProfile && contentProfile !== 'public') {
    headers.set('Content-Profile', 'public');
    changed = true;
  }
  if (!changed) return undefined;
  return { ...init, headers };
};

// Resilient fetch wrapper with automatic schema fallback (custom schema -> public) and retry on transient network errors
const resilientFetch: typeof fetch = async (input, init) => {
  const maxRetries = 2;
  const url = typeof input === 'string' ? input : ((input as any)?.url || '');

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(input, init);

      // If custom schema is not exposed in PostgREST (406 PGRST106) or table is in public schema (404 PGRST205),
      // automatically retry with 'public' profile header
      if ((response.status === 406 || response.status === 404) && url.includes('/rest/v1/')) {
        const fallbackInit = withPublicProfileInit(init);
        if (fallbackInit) {
          const fallbackResponse = await fetch(input, fallbackInit);
          if (fallbackResponse.ok || fallbackResponse.status !== 406) {
            return fallbackResponse;
          }
        }
      }

      return response;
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

      const method = (init?.method || (input as any)?.method || 'GET').toUpperCase();

      if (url.includes('/rest/v1/')) {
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

// Helpers para acessar os esquemas corporativos (hr, fleet, finance, catalog, core, public)
export const db = {
  hr: (table: string) => supabaseInstance.schema('hr').from(table),
  fleet: (table: string) => supabaseInstance.schema('fleet').from(table),
  finance: (table: string) => supabaseInstance.schema('finance').from(table),
  catalog: (table: string) => supabaseInstance.schema('catalog').from(table),
  core: (table: string) => supabaseInstance.schema('core').from(table),
  public: (table: string) => supabaseInstance.from(table)
};

export const supabase = supabaseInstance;
export const SUPABASE_CONFIG_INFO = {
  url: supabaseUrl,
  projectRef: supabaseUrl.split('://')[1]?.split('.')[0] || 'juqmiupwjdlkgysjhqhh'
};
