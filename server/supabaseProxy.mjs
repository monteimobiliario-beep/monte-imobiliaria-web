const DEFAULT_PROJECT_REF = 'uchcjryqilncupgmxqay';
const DEFAULT_SUPABASE_URL = `https://${DEFAULT_PROJECT_REF}.supabase.co`;
const ALLOWED_PATH_PREFIXES = ['/rest/v1/', '/auth/v1/', '/storage/v1/'];
const MAX_PROXY_BODY_BYTES = 10 * 1024 * 1024; // 10MB

const FORWARDED_REQUEST_HEADERS = [
  'apikey',
  'authorization',
  'content-type',
  'accept',
  'accept-profile',
  'content-profile',
  'prefer',
  'range',
  'x-client-info',
  'x-upsert',
  'cache-control',
];

const FORWARDED_RESPONSE_HEADERS = [
  'content-type',
  'content-range',
  'content-profile',
  'preference-applied',
  'cache-control',
];

function resolveSupabaseOrigin(overrideUrl) {
  let candidate = typeof overrideUrl === 'string' && overrideUrl.trim()
    ? overrideUrl.trim()
    : (process.env.VITE_SUPABASE_URL || '').trim();

  if (!candidate || !candidate.includes(DEFAULT_PROJECT_REF)) {
    return DEFAULT_SUPABASE_URL;
  }

  candidate = candidate.replace(/\s+/g, '');
  if (!candidate.startsWith('http://') && !candidate.startsWith('https://')) {
    candidate = `https://${candidate}`;
  }
  candidate = candidate
    .replace(/\/rest\/v1\/?$/, '')
    .replace(/\/auth\/v1\/?$/, '')
    .replace(/\/+$/, '');

  if (!candidate.includes('.supabase.co') && !candidate.includes('localhost')) {
    candidate = `${candidate}.supabase.co`;
  }

  try {
    const parsed = new URL(candidate);
    return parsed.origin;
  } catch {
    return DEFAULT_SUPABASE_URL;
  }
}

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    const method = (req.method || 'GET').toUpperCase();
    if (method === 'GET' || method === 'HEAD') {
      resolve(undefined);
      return;
    }

    let size = 0;
    const chunks = [];

    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_PROXY_BODY_BYTES) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      resolve(chunks.length > 0 ? Buffer.concat(chunks) : undefined);
    });

    req.on('error', (err) => reject(err));
  });
}

/**
 * Same-origin proxy fallback for Supabase REST/Auth/Storage requests when browser fetch fails.
 */
export async function handleSupabaseProxy(req, res, options = {}) {
  const rawUrl = req.url || '/';
  if (!rawUrl.startsWith('/api/supabase-proxy')) {
    return false;
  }

  const parsed = new URL(rawUrl, 'http://localhost');
  const targetPath = parsed.searchParams.get('path') || '';

  if (
    !targetPath.startsWith('/') ||
    targetPath.startsWith('//') ||
    /[\r\n@\\]/.test(targetPath) ||
    targetPath.includes('..')
  ) {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'invalid_proxy_path', message: 'Caminho de proxy inválido.' }));
    return true;
  }

  const origin = resolveSupabaseOrigin(options.supabaseUrl);
  let resolvedTarget;
  try {
    resolvedTarget = new URL(targetPath, origin);
  } catch {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'invalid_proxy_path', message: 'Caminho de proxy inválido.' }));
    return true;
  }

  if (
    resolvedTarget.origin !== origin ||
    !ALLOWED_PATH_PREFIXES.some((prefix) => resolvedTarget.pathname.startsWith(prefix))
  ) {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'invalid_proxy_path', message: 'Caminho de proxy inválido.' }));
    return true;
  }

  const targetUrl = resolvedTarget.toString();

  let body;
  try {
    body = await readRawBody(req);
  } catch (err) {
    res.statusCode = err?.message === 'PAYLOAD_TOO_LARGE' ? 413 : 400;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'invalid_body', message: 'Corpo da requisição inválido ou muito grande.' }));
    return true;
  }

  const headers = new Headers();
  for (const headerName of FORWARDED_REQUEST_HEADERS) {
    const val = req.headers[headerName];
    if (typeof val === 'string' && val.length > 0) {
      headers.set(headerName, val);
    }
  }

  try {
    const upstream = await fetch(targetUrl, {
      method: req.method || 'GET',
      headers,
      body,
    });

    res.statusCode = upstream.status;
    for (const headerName of FORWARDED_RESPONSE_HEADERS) {
      const val = upstream.headers.get(headerName);
      if (val !== null) {
        res.setHeader(headerName, val);
      }
    }

    const arrayBuffer = await upstream.arrayBuffer();
    res.end(Buffer.from(arrayBuffer));
    return true;
  } catch (err) {
    console.error('Supabase proxy upstream error:', err?.message || err);
    res.statusCode = 502;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(
      JSON.stringify({
        error: 'upstream_unreachable',
        message: 'Não foi possível alcançar o servidor Supabase.',
      })
    );
    return true;
  }
}
