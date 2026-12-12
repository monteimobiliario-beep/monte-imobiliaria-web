import React, { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { Mail, Lock, Zap, Loader2, AlertCircle, ArrowLeft, CheckCircle2, RotateCcw } from 'lucide-react';
import { useTranslation } from '../src/i18nContext';
import { clearAllAppCaches } from '../cacheCleaner';

interface LoginViewProps {
  onLoginSuccess: (sbUser: any) => Promise<boolean> | void;
  onBack: () => void;
}

const LoginView: React.FC<LoginViewProps> = ({ onLoginSuccess, onBack }) => {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [isClearingCache, setIsClearingCache] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const DEFAULT_LOGO = 'https://i.ibb.co/324wtnf/fivicom-monte.png';
  const [systemLogo, setSystemLogo] = useState(() => {
    const saved = localStorage.getItem('monte_custom_logo');
    if (!saved || saved.includes('building-2.svg') || saved.includes('monteimobiliaria.co.mz')) {
      return DEFAULT_LOGO;
    }
    return saved;
  });

  useEffect(() => {
    const handleLogoUpdate = (e: any) => {
      if (e.detail) setSystemLogo(e.detail);
    };
    window.addEventListener('monteLogoUpdated', handleLogoUpdate);
    return () => window.removeEventListener('monteLogoUpdated', handleLogoUpdate);
  }, []);

  const showPendingAuthError = () => {
    const authError = localStorage.getItem('monte_auth_error');
    if (authError) {
      if (authError === 'unauthorized_staff') {
        setError('Acesso Negado: Seu e-mail não está cadastrado como um colaborador autorizado no sistema. Por favor, solicite o seu cadastro à Administração.');
      } else if (authError === 'suspended_staff') {
        setError('Acesso Negado: A sua conta de colaborador na Monte Imobiliária está inativa ou suspensa. Contacte os Recursos Humanos.');
      }
      localStorage.removeItem('monte_auth_error');
      return true;
    }
    return false;
  };

  useEffect(() => {
    showPendingAuthError();
  }, []);

  const handleClearCache = async () => {
    setIsClearingCache(true);
    setError(null);
    try {
      const result = await clearAllAppCaches();
      setSuccessMessage(`Cache limpo com sucesso! ${result.localStorageCleared} chaves e tokens foram removidos.`);
    } catch (err: any) {
      setError(`Erro ao limpar cache: ${err?.message || err}`);
    } finally {
      setIsClearingCache(false);
    }
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccessMessage(null);

    const cleanEmail = email.trim().toLowerCase();

    try {
      const { data: authResult, error: authError } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (authError) throw authError;

      const authorized = await onLoginSuccess(authResult?.user || null);
      if (authorized === false) {
        showPendingAuthError();
      }
    } catch (err: any) {
      console.warn("Aviso de autenticação:", err?.message || err);
      const msg = String(err?.message || err?.error_description || '');

      if (msg.includes('Failed to fetch') || msg.includes('network_unavailable')) {
        setError('Erro de conexão: Não foi possível alcançar o servidor de autenticação. Verifique a rede e a configuração do sistema.');
      } else if (msg.includes('Lock broken')) {
        setError('Erro de sincronização de sessão. Por favor, tente clicar em entrar novamente.');
      } else if (msg.includes('Invalid login credentials') || err?.code === 'invalid_credentials') {
        setError('E-mail ou senha incorretos. Verifique os seus dados de acesso ou contacte a Administração.');
      } else if (msg.includes('Email not confirmed')) {
        setError('E-mail ainda não confirmado. Por favor, confirme o link recebido no seu e-mail antes de entrar.');
      } else {
        setError(msg || (t('login.error.creds') || 'Credenciais inválidas.'));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-market-bg relative">
      <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
        <div className="absolute top-[-10%] right-[-10%] w-[500px] h-[500px] bg-market-blue/10 rounded-full blur-[120px]"></div>
        <div className="absolute bottom-[-10%] left-[-10%] w-[500px] h-[500px] bg-market-blue/5 rounded-full blur-[120px]"></div>
      </div>

      <div className="w-full max-w-md relative z-10 animate-in fade-in slide-in-from-bottom-8 duration-700">
        <div className="relative pointer-events-auto z-10 p-8 md:p-12 rounded-[2.5rem] border border-slate-100 shadow-2xl bg-white shadow-slate-200/50">
          
          <div className="text-center mb-8">
            <div className="w-24 h-24 flex items-center justify-center mx-auto mb-4 transition-transform hover:scale-105 duration-500">
              <img src={systemLogo} alt="Monte Logo" className="w-full h-full object-contain" />
            </div>
            <h1 className="text-lg font-black text-market-navy uppercase tracking-wider">
              Monte <span className="text-market-blue">Imobiliária</span>
            </h1>
            <p className="text-[11px] font-semibold text-slate-400 mt-1">
              Iniciar Sessão na Área Restrita
            </p>
          </div>

          {error && (
            <div className="mb-6 p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-start gap-3 text-rose-600 text-xs font-medium animate-in zoom-in duration-300">
              <div className="p-1 bg-rose-500 rounded-md text-white mt-0.5 shrink-0">
                <AlertCircle size={14} />
              </div>
              <span className="leading-relaxed">{error}</span>
            </div>
          )}

          {successMessage && (
            <div className="mb-6 p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-start gap-3 text-emerald-700 text-xs font-medium animate-in zoom-in duration-300">
              <div className="p-1 bg-emerald-500 rounded-md text-white mt-0.5 shrink-0">
                <CheckCircle2 size={14} />
              </div>
              <span className="leading-relaxed">{successMessage}</span>
            </div>
          )}

          <form onSubmit={handleSignIn} className="space-y-5 pointer-events-auto">
            <div className="space-y-1.5">
              <label htmlFor="email-field" className="text-[10px] font-bold uppercase tracking-widest ml-2 flex items-center gap-2 text-market-slate">
                <Mail size={12} className="text-market-blue" /> {t('login.staff_id')}
              </label>
              <input 
                id="email-field"
                required 
                type="email" 
                value={email} 
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                className="w-full px-5 py-4 rounded-2xl border border-slate-200 font-medium text-sm transition-all outline-none focus:ring-4 bg-white text-market-navy placeholder:text-slate-300 focus:ring-market-blue/10 focus:border-market-blue"
                placeholder="Introduza o seu e-mail"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pass-field" className="text-[10px] font-bold uppercase tracking-widest ml-2 flex items-center gap-2 text-market-slate">
                <Lock size={12} className="text-market-blue" /> {t('login.security_key')}
              </label>
              <input 
                id="pass-field"
                required 
                type="password" 
                value={password} 
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                className="w-full px-5 py-4 rounded-2xl border border-slate-200 font-medium text-sm transition-all outline-none focus:ring-4 bg-white text-market-navy placeholder:text-slate-300 focus:ring-market-blue/10 focus:border-market-blue"
                placeholder="••••••••••••"
              />
            </div>

            <div className="pt-2 space-y-3">
              <button 
                disabled={loading} 
                type="submit" 
                className="market-button market-button-primary w-full py-4 text-xs tracking-wider flex items-center justify-center gap-2 shadow-lg"
              >
                {loading ? (
                  <Loader2 className="animate-spin" size={18} />
                ) : (
                  <>
                    {t('login.title')} <Zap size={16} className="fill-current" />
                  </>
                )}
              </button>
            </div>
          </form>

          <div className="mt-8 pt-6 border-t border-dashed border-slate-200 flex flex-col items-center gap-3 text-center">
            <button 
              type="button"
              onClick={handleClearCache}
              disabled={isClearingCache}
              className="text-[10px] font-bold uppercase tracking-wider text-slate-400 hover:text-rose-600 transition-colors flex items-center gap-2 py-2 px-4 rounded-xl hover:bg-rose-50/70 border border-slate-100 hover:border-rose-100"
              title="Limpa sessões antigas e tokens obsoletos"
            >
              <RotateCcw size={12} className={isClearingCache ? "animate-spin text-rose-500" : ""} />
              {isClearingCache ? "A limpar cache..." : "Limpar Cache de Sessão"}
            </button>

            <button onClick={onBack} className="group text-[10px] font-bold uppercase tracking-widest flex items-center gap-2 transition-colors text-market-slate hover:text-market-blue mt-1">
              <ArrowLeft size={14} className="group-hover:-translate-x-1 transition-transform" /> {t('login.back')}
            </button>
          </div>
        </div>
        <p className="text-center mt-6 text-[9px] font-bold uppercase tracking-[0.4em] text-market-slate/50">
          Monte Imobiliária • Gestão Imobiliária
        </p>
      </div>
    </div>
  );
};

export default LoginView;
