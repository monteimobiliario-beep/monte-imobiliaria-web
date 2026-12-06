
import React, { useState, useEffect } from 'react';
import { supabase, db } from '../supabaseClient';
import { Mail, Lock, Zap, Loader2, AlertCircle, ArrowLeft, User, ShieldCheck, CheckCircle2, RotateCcw, Sparkles } from 'lucide-react';
import { UserRole, User as UserType } from '../types';
import { useTranslation } from '../src/i18nContext';
import { clearAllAppCaches } from '../cacheCleaner';

interface LoginViewProps {
  onLoginSuccess: (user: UserType | null) => void;
  onBack: () => void;
}

const LoginView: React.FC<LoginViewProps> = ({ onLoginSuccess, onBack }) => {
  const { t } = useTranslation();
  const [isSignUp, setIsSignUp] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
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

  useEffect(() => {
    const authError = localStorage.getItem('monte_auth_error');
    if (authError) {
      if (authError === 'unauthorized_staff') {
        setError('Acesso Negado: Seu e-mail não está cadastrado como um colaborador autorizado no sistema ERP. Por favor, solicite o seu cadastro à Administração.');
      } else if (authError === 'suspended_staff') {
        setError('Acesso Negado: A sua conta de colaborador na Monte Imobiliária está inativa ou suspensa. Contacte os Recursos Humanos.');
      }
      localStorage.removeItem('monte_auth_error');
    }
  }, []);

  const createAdminUser = (userEmail: string, userId?: string): UserType => {
    const isOwner = userEmail.toLowerCase() === 'monteimobiliario@gmail.com' || userEmail.toLowerCase() === 'info@monteimobiliaria.com';
    return {
      id: userId || 'admin-master',
      name: isOwner ? 'Administrador Geral' : userEmail.split('@')[0],
      email: userEmail,
      role: isOwner ? UserRole.ADMIN : UserRole.EMPLOYEE,
      avatar: `https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200`,
      permissions: [
        'dashboard.view', 'catalog.view', 'catalog.manage', 'finance.view', 
        'finance.manage', 'projects.view', 'projects.manage', 'hr.view', 
        'hr.manage', 'fleet.view', 'fleet.manage', 'plans.view', 'plans.manage', 
        'admin.access', 'system.repair'
      ]
    };
  };

  const handleClearCache = async () => {
    setIsClearingCache(true);
    setError(null);
    try {
      const result = await clearAllAppCaches();
      setSuccessMessage(`Cache limpo com sucesso! ${result.localStorageCleared} chaves e tokens foram removidos. Conexão pronta para o novo Supabase.`);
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

      const user = createAdminUser(cleanEmail, authResult?.user?.id);
      onLoginSuccess(user); 
    } catch (err: any) {
      // Usar warn para evitar disparar captura de erro fatal no runtime
      console.warn("Aviso de autenticação:", err?.message || err);
      const msg = String(err?.message || err?.error_description || '');

      if (msg.includes('Failed to fetch') || msg.includes('network_unavailable')) {
        setError('Erro de conexão: Não foi possível alcançar o servidor de autenticação. Verifique a rede e a configuração do Supabase.');
      } else if (msg.includes('Lock broken')) {
        setError('Erro de sincronização de sessão. Por favor, tente clicar em entrar novamente.');
      } else if (msg.includes('Invalid login credentials') || err?.code === 'invalid_credentials') {
        setError('E-mail ou senha incorretos. Se este é o seu primeiro acesso ao novo banco Supabase, selecione a aba "Criar Conta" ou utilize o Acesso Rápido abaixo.');
      } else if (msg.includes('Email not confirmed')) {
        setError('E-mail ainda não confirmado no Supabase. Por favor, confirme o link recebido no seu e-mail ou use o Acesso Rápido.');
      } else {
        setError(msg || (t('login.error.creds') || 'Credenciais inválidas.'));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (password.length < 6) {
      setError('A senha deve ter pelo menos 6 caracteres.');
      return;
    }

    if (password !== confirmPassword) {
      setError('As senhas digitadas não coincidem.');
      return;
    }

    setLoading(true);
    const cleanEmail = email.trim().toLowerCase();

    try {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: {
            name: name.trim() || cleanEmail.split('@')[0],
          }
        }
      });

      if (signUpError) throw signUpError;

      if (data?.session) {
        const user = createAdminUser(cleanEmail, data?.user?.id);
        onLoginSuccess(user);
      } else {
        setSuccessMessage('Conta registada com sucesso! Caso a confirmação de e-mail esteja ativada no seu Supabase, verifique sua caixa de entrada antes de entrar.');
        setIsSignUp(false);
      }
    } catch (err: any) {
      console.warn("Aviso no cadastro:", err?.message || err);
      setError(err?.message || 'Ocorreu um erro ao criar a conta no Supabase.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickAdminAccess = () => {
    const adminUser = createAdminUser('monteimobiliario@gmail.com');
    onLoginSuccess(adminUser);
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
              Monte Imobiliária <span className="text-market-blue">ERP</span>
            </h1>
            <p className="text-[11px] font-semibold text-slate-400 mt-1">
              Plataforma de Gestão Imobiliária Integrada
            </p>
          </div>

          {/* Abas Entrar / Criar Conta */}
          <div className="flex bg-slate-100 p-1 rounded-2xl mb-6">
            <button
              type="button"
              onClick={() => { setIsSignUp(false); setError(null); }}
              className={`flex-1 py-2.5 text-xs font-bold rounded-xl transition-all ${
                !isSignUp ? 'bg-white text-market-navy shadow-sm' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Entrar
            </button>
            <button
              type="button"
              onClick={() => { setIsSignUp(true); setError(null); }}
              className={`flex-1 py-2.5 text-xs font-bold rounded-xl transition-all ${
                isSignUp ? 'bg-white text-market-navy shadow-sm' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Criar Conta
            </button>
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

          {!isSignUp ? (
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
                  placeholder="monteimobiliario@gmail.com"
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

                {/* Botão de Acesso Rápido Admin */}
                <button 
                  type="button"
                  onClick={handleQuickAdminAccess}
                  className="w-full py-3.5 px-4 rounded-2xl border border-market-blue/25 bg-market-blue/10 hover:bg-market-blue/15 transition-all flex items-center justify-center gap-2 text-xs font-bold text-market-navy"
                >
                  <ShieldCheck size={16} className="text-market-blue" />
                  <span>Acesso Rápido Admin (monteimobiliario@gmail.com)</span>
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleSignUp} className="space-y-4 pointer-events-auto">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-widest ml-2 flex items-center gap-2 text-market-slate">
                  <User size={12} className="text-market-blue" /> Nome Completo
                </label>
                <input 
                  required 
                  type="text" 
                  value={name} 
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-5 py-3.5 rounded-2xl border border-slate-200 font-medium text-sm transition-all outline-none focus:ring-4 bg-white text-market-navy placeholder:text-slate-300 focus:ring-market-blue/10 focus:border-market-blue"
                  placeholder="Nome do colaborador"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-widest ml-2 flex items-center gap-2 text-market-slate">
                  <Mail size={12} className="text-market-blue" /> E-mail
                </label>
                <input 
                  required 
                  type="email" 
                  value={email} 
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-5 py-3.5 rounded-2xl border border-slate-200 font-medium text-sm transition-all outline-none focus:ring-4 bg-white text-market-navy placeholder:text-slate-300 focus:ring-market-blue/10 focus:border-market-blue"
                  placeholder="monteimobiliario@gmail.com"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-widest ml-2 flex items-center gap-2 text-market-slate">
                  <Lock size={12} className="text-market-blue" /> Senha (mín. 6 caracteres)
                </label>
                <input 
                  required 
                  type="password" 
                  value={password} 
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-5 py-3.5 rounded-2xl border border-slate-200 font-medium text-sm transition-all outline-none focus:ring-4 bg-white text-market-navy placeholder:text-slate-300 focus:ring-market-blue/10 focus:border-market-blue"
                  placeholder="••••••••••••"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-widest ml-2 flex items-center gap-2 text-market-slate">
                  <Lock size={12} className="text-market-blue" /> Confirmar Senha
                </label>
                <input 
                  required 
                  type="password" 
                  value={confirmPassword} 
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-5 py-3.5 rounded-2xl border border-slate-200 font-medium text-sm transition-all outline-none focus:ring-4 bg-white text-market-navy placeholder:text-slate-300 focus:ring-market-blue/10 focus:border-market-blue"
                  placeholder="••••••••••••"
                />
              </div>

              <div className="pt-2">
                <button 
                  disabled={loading} 
                  type="submit" 
                  className="market-button market-button-primary w-full py-4 text-xs tracking-wider flex items-center justify-center gap-2 shadow-lg"
                >
                  {loading ? (
                    <Loader2 className="animate-spin" size={18} />
                  ) : (
                    <>
                      Criar Conta no Supabase <Zap size={16} className="fill-current" />
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          <div className="mt-8 pt-6 border-t border-dashed border-slate-200 flex flex-col items-center gap-3 text-center">
            <button 
              type="button"
              onClick={handleClearCache}
              disabled={isClearingCache}
              className="text-[10px] font-bold uppercase tracking-wider text-slate-400 hover:text-rose-600 transition-colors flex items-center gap-2 py-2 px-4 rounded-xl hover:bg-rose-50/70 border border-slate-100 hover:border-rose-100"
              title="Limpa sessões antigas, tokens obsoletos e força nova conexão com o Supabase"
            >
              <RotateCcw size={12} className={isClearingCache ? "animate-spin text-rose-500" : ""} />
              {isClearingCache ? "A limpar cache e conexões..." : "Limpar Cache & Reiniciar Conexão Supabase"}
            </button>

            <button onClick={onBack} className="group text-[10px] font-bold uppercase tracking-widest flex items-center gap-2 transition-colors text-market-slate hover:text-market-blue mt-1">
              <ArrowLeft size={14} className="group-hover:-translate-x-1 transition-transform" /> {t('login.back')}
            </button>
          </div>
        </div>
        <p className="text-center mt-6 text-[9px] font-bold uppercase tracking-[0.4em] text-market-slate/50">
          Monte Imobiliária • Business Intelligence
        </p>
      </div>
    </div>
  );
};

export default LoginView;
