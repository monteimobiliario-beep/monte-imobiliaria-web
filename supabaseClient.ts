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

const DEFAULT_PROJECT_REF = 'uchcjryqilncupgmxqay';
const DEFAULT_SUPABASE_URL = `https://${DEFAULT_PROJECT_REF}.supabase.co`;
const DEFAULT_SUPABASE_KEY = 'sb_publishable_-rsn--EI-FTFMUD6D34H0w_cEv1tSba';

const envUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
const isActiveProjectUrl = envUrl.includes(DEFAULT_PROJECT_REF);

const rawUrl = isActiveProjectUrl ? envUrl : DEFAULT_SUPABASE_URL;
const supabaseUrl = getSanitizedUrl(rawUrl) || DEFAULT_SUPABASE_URL;
const supabaseAnonKey = (
  !envKey || !isActiveProjectUrl
    ? DEFAULT_SUPABASE_KEY
    : envKey
);

// Auto-clear stale auth tokens when switching Supabase projects
if (typeof window !== 'undefined') {
  try {
    const projectRef = supabaseUrl.split('://')[1]?.split('.')[0] || DEFAULT_PROJECT_REF;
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

const fetchViaSameOriginProxy = async (url: string, init?: RequestInit): Promise<Response | null> => {
  if (typeof window === 'undefined' || !url.startsWith(supabaseUrl)) {
    return null;
  }

  const relativePath = url.slice(supabaseUrl.length) || '/';
  const proxyUrl = `/api/supabase-proxy?path=${encodeURIComponent(relativePath)}`;

  try {
    const proxyRes = await fetch(proxyUrl, {
      method: init?.method || 'GET',
      headers: init?.headers,
      body: init?.body,
    });

    if ((proxyRes.status === 406 || proxyRes.status === 404) && relativePath.startsWith('/rest/v1/')) {
      const fallbackInit = withPublicProfileInit(init);
      if (fallbackInit) {
        const fallbackProxyRes = await fetch(proxyUrl, {
          method: fallbackInit.method || init?.method || 'GET',
          headers: fallbackInit.headers,
          body: fallbackInit.body ?? init?.body,
        });
        if (fallbackProxyRes.ok || fallbackProxyRes.status !== 406) {
          return fallbackProxyRes;
        }
      }
    }

    return proxyRes;
  } catch {
    return null;
  }
};

// Resilient fetch wrapper with automatic schema fallback (custom schema -> public), retry, and same-origin proxy failover
const resilientFetch: typeof fetch = async (input, init) => {
  const maxRetries = 1;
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
        await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
        continue;
      }

      // Browser fetch to *.supabase.co failed (CORS, extension, DNS/ISP block, payload reset):
      // Fail over seamlessly through same-origin Node/Vite server proxy
      const proxied = await fetchViaSameOriginProxy(url, init);
      if (proxied) {
        return proxied;
      }

      const method = (init?.method || (input as any)?.method || 'GET').toUpperCase();

      if (url.includes('/rest/v1/')) {
        if (method === 'GET' || method === 'HEAD') {
          return new Response('[]', {
            status: 200,
            headers: {
              'Content-Type': 'application/json',
              'Content-Range': '0-0/0',
            },
          });
        }
        return new Response(
          JSON.stringify({
            error: 'network_unavailable',
            message: 'Falha de comunicação com a base de dados. Verifique a sua ligação à internet e tente novamente.',
          }),
          {
            status: 503,
            headers: { 'Content-Type': 'application/json' },
          }
        );
      }

      if (url.includes('/auth/v1/')) {
        return new Response(
          JSON.stringify({
            error: 'network_unavailable',
            message: 'Serviço de autenticação temporariamente indisponível',
          }),
          {
            status: 503,
            headers: { 'Content-Type': 'application/json' },
          }
        );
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

export interface IsolatedSignupResult {
  ok: boolean;
  alreadyExists?: boolean;
  needsEmailConfirmation?: boolean;
  message: string;
}

/**
 * Regista credenciais no Supabase Auth sem alterar nem substituir a sessão ativa do administrador.
 */
export async function registerAuthUserWithoutSessionSwitch(params: {
  email: string;
  password: string;
  name: string;
}): Promise<IsolatedSignupResult> {
  const cleanEmail = params.email.trim().toLowerCase();
  const cleanName = params.name.trim() || cleanEmail.split('@')[0];

  try {
    const response = await resilientFetch(`${supabaseUrl}/auth/v1/signup`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${supabaseAnonKey}`,
      },
      body: JSON.stringify({
        email: cleanEmail,
        password: params.password,
        data: { name: cleanName },
      }),
    });

    const data = await response.json().catch(() => ({}));
    const rawMsg = String(data?.msg || data?.message || data?.error_description || data?.error || '');

    if (!response.ok) {
      if (rawMsg.toLowerCase().includes('already registered') || rawMsg.toLowerCase().includes('already exists')) {
        return {
          ok: true,
          alreadyExists: true,
          message: 'O utilizador já tinha conta de autenticação no Supabase; as permissões do sistema foram aplicadas ao e-mail.',
        };
      }
      return {
        ok: false,
        message: rawMsg || 'Não foi possível criar as credenciais de login no Supabase Auth.',
      };
    }

    const hasImmediateSession = Boolean(data?.access_token || data?.session?.access_token);
    return {
      ok: true,
      needsEmailConfirmation: !hasImmediateSession,
      message: hasImmediateSession
        ? 'Credenciais criadas e acesso imediato ativado.'
        : 'Credenciais criadas. Se a confirmação de e-mail estiver ativa no Supabase, o utilizador deve confirmar o link enviado.',
    };
  } catch (err: any) {
    return {
      ok: false,
      message: err?.message || 'Erro de rede ao registar credenciais de acesso.',
    };
  }
}

export const supabase = supabaseInstance;
export const SUPABASE_CONFIG_INFO = {
  url: supabaseUrl,
  projectRef: supabaseUrl.split('://')[1]?.split('.')[0] || DEFAULT_PROJECT_REF
};
