import path from 'path';
import { defineConfig, loadEnv, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { handleGeminiRequest } from './server/geminiHandler.mjs';
import { handleSupabaseProxy } from './server/supabaseProxy.mjs';

function monteServerApiPlugin(serverEnv: Record<string, string>): Plugin {
  const attachMiddleware = (middlewares: { use: (fn: (req: any, res: any, next: () => void) => void) => void }) => {
    middlewares.use((req, res, next) => {
      const reqUrl = req.url || '';
      if (reqUrl.startsWith('/api/gemini')) {
        handleGeminiRequest(req, res, {
          apiKey:
            process.env.GEMINI_API_KEY ||
            process.env.API_KEY ||
            serverEnv.GEMINI_API_KEY ||
            serverEnv.API_KEY,
          supabaseUrl: process.env.VITE_SUPABASE_URL || serverEnv.VITE_SUPABASE_URL,
          supabaseAnonKey: process.env.VITE_SUPABASE_ANON_KEY || serverEnv.VITE_SUPABASE_ANON_KEY,
        })
          .then((handled) => {
            if (!handled) next();
          })
          .catch((err) => {
            console.error('Vite Gemini middleware error:', err);
            if (!res.headersSent) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ error: 'Internal server error' }));
            }
          });
        return;
      }

      if (reqUrl.startsWith('/api/supabase-proxy')) {
        handleSupabaseProxy(req, res, {
          supabaseUrl: process.env.VITE_SUPABASE_URL || serverEnv.VITE_SUPABASE_URL,
        })
          .then((handled) => {
            if (!handled) next();
          })
          .catch((err) => {
            console.error('Vite Supabase proxy middleware error:', err);
            if (!res.headersSent) {
              res.statusCode = 502;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ error: 'Supabase proxy error' }));
            }
          });
        return;
      }

      next();
    });
  };

  return {
    name: 'monte-server-api',
    configureServer(server) {
      attachMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachMiddleware(server.middlewares);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  return {
    server: {
      port: 3000,
      host: '0.0.0.0',
    },
    plugins: [react(), tailwindcss(), monteServerApiPlugin(env)],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
  };
});
