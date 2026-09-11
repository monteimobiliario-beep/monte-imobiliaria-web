import { supabase } from './supabaseClient';

export interface CacheClearResult {
  localStorageCleared: number;
  sessionStorageCleared: boolean;
  cachesCleared: number;
  serviceWorkersUnregistered: number;
  timestamp: string;
}

/**
 * Limpa todos os caches locais, tokens de autenticação antigos e dados em cache
 * para garantir sincronização imediata com a nova instância do Supabase.
 */
export async function clearAllAppCaches(): Promise<CacheClearResult> {
  let localStorageCleared = 0;
  let cachesCleared = 0;
  let serviceWorkersUnregistered = 0;

  // 1. Desconectar sessão local sem bloquear a interface
  try {
    if (supabase?.auth?.signOut) {
      await supabase.auth.signOut({ scope: 'local' });
    }
  } catch (e) {
    console.warn('Aviso ao desconectar sessão local do Supabase:', e);
  }

  // 2. Limpar chaves do localStorage associadas a sessões, autenticação e dados cacheados
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key) {
        if (
          key.startsWith('sb-') ||
          key.startsWith('supabase.') ||
          key.startsWith('monte_') ||
          key === 'monte-auth-token' ||
          key === 'monte_active_user' ||
          key === 'monte_auth_error' ||
          key === 'monte_custom_logo' ||
          key === 'monte_theme' ||
          key.includes('cache') ||
          key.includes('token')
        ) {
          keysToRemove.push(key);
        }
      }
    }

    keysToRemove.forEach((k) => {
      localStorage.removeItem(k);
      localStorageCleared++;
    });
  } catch (e) {
    console.warn('Aviso ao limpar localStorage:', e);
  }

  // 3. Limpar sessionStorage por completo
  try {
    sessionStorage.clear();
  } catch (e) {
    console.warn('Aviso ao limpar sessionStorage:', e);
  }

  // 4. Limpar cache de requisições HTTP (CacheStorage API do navegador)
  try {
    if (typeof window !== 'undefined' && 'caches' in window) {
      const cacheNames = await window.caches.keys();
      for (const name of cacheNames) {
        await window.caches.delete(name);
        cachesCleared++;
      }
    }
  } catch (e) {
    console.warn('Aviso ao limpar CacheStorage:', e);
  }

  // 5. Desregistrar Service Workers se houver
  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      for (const reg of registrations) {
        await reg.unregister();
        serviceWorkersUnregistered++;
      }
    }
  } catch (e) {
    console.warn('Aviso ao desregistrar Service Workers:', e);
  }

  // 6. Notificar componentes do sistema
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('monteCacheCleared'));
  }

  return {
    localStorageCleared,
    sessionStorageCleared: true,
    cachesCleared,
    serviceWorkersUnregistered,
    timestamp: new Date().toISOString(),
  };
}
