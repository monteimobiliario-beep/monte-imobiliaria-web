
import React, { useState, useEffect } from 'react';
import { UserRole, User } from './types';
import { ArrowUp, ShieldAlert } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Routes, Route, useNavigate, useLocation, Navigate, useParams } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import { supabase, db } from './supabaseClient';
import { clearAllAppCaches } from './cacheCleaner';

// ERP Views
import DashboardView from './views/DashboardView';
import FinanceView from './views/FinanceView';
import HRView from './views/HRView';
import ProjectsView from './views/ProjectsView';
import PlansView from './views/PlansView';
import ReportsView from './views/ReportsView';
import AdminView from './views/AdminView';
import CatalogView from './views/CatalogView';
import FleetView from './views/FleetView';
import LoginView from './views/LoginView';
import OverviewView from './views/OverviewView';
import BeneficiariesView from './views/BeneficiariesView'; 

// Public Views
import HomeView from './views/HomeView';
import PropertyListView from './views/PropertyListView';
import PropertyDetailView from './views/PropertyDetailView';
import ServicesView from './views/ServicesView';
import ContactView from './views/ContactView';
import AboutView from './views/AboutView';
import CareerView from './views/CareerView';

import { useBranding } from './BrandingContext';

// Helper for Property Detail with params
const PropertyDetailWrapper: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  return <PropertyDetailView propertyId={id || null} onBack={() => navigate('/imoveis')} />;
};

const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const [showScrollTop, setShowScrollTop] = useState(false);
  
  const { settings } = useBranding();
  const navigate = useNavigate();
  const location = useLocation();

  const ADMIN_GERAL_EMAIL = 'info@monteimobiliaria.com';

  useEffect(() => {
    document.documentElement.classList.remove('dark');
    localStorage.removeItem('monte_theme');
    
    let ticking = false;
    const handleScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        const y = window.scrollY;
        setShowScrollTop(prev => {
          if (!prev && y > 420) return true;
          if (prev && y < 320) return false;
          return prev;
        });
        ticking = false;
      });
    };
    window.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  useEffect(() => {
    // Check if user requested cache clearing via URL
    if (typeof window !== 'undefined') {
      const search = window.location.search.toLowerCase();
      if (search.includes('clearcache') || search.includes('resetcache') || search.includes('limparcache')) {
        clearAllAppCaches().then(() => {
          window.history.replaceState({}, document.title, window.location.pathname);
          window.location.reload();
        });
        return;
      }

      const handleCacheCleared = () => {
        setCurrentUser(null);
        lastFetchedEmail.current = null;
      };
      window.addEventListener('monteCacheCleared', handleCacheCleared);
      return () => window.removeEventListener('monteCacheCleared', handleCacheCleared);
    }
  }, []);

  useEffect(() => {
    checkUser();
    
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      console.log("Auth Event:", event);
      if (session) {
        if (lastFetchedEmail.current !== session.user.email) {
          fetchAndSetUser(session.user);
        }
      } else if (event === 'SIGNED_OUT') {
        setCurrentUser(null);
        localStorage.removeItem('monte_active_user');
        lastFetchedEmail.current = null;
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    // Protected Routes logic
    const erpPaths = [
      '/dashboard', '/finance', '/hr', '/projects', '/plans', 
      '/reports', '/admin', '/catalog', '/fleet', '/overview', '/beneficiaries'
    ];
    
    if (!isInitializing && !currentUser && erpPaths.some(path => location.pathname.startsWith(path))) {
      console.log("Redirecting to login: ERP route protected");
      navigate('/login');
    }
  }, [currentUser, location.pathname, isInitializing, navigate]);

  useEffect(() => {
    if (currentUser && location.pathname === '/login') {
      navigate('/dashboard');
    }
  }, [currentUser, location.pathname, navigate]);

  const isChecking = React.useRef(false);

  async function checkUser() {
    if (isChecking.current) return;
    isChecking.current = true;
    try {
      const cleanCorruptedState = () => {
        Object.keys(localStorage)
          .filter(k => (k.startsWith('sb-') && k.endsWith('-auth-token')) || k === 'monte-auth-token')
          .forEach(k => localStorage.removeItem(k));
        sessionStorage.clear();
        setCurrentUser(null);
      };

      const { data: { session }, error } = await supabase.auth.getSession();

      if (error) {
        console.warn("Auth session error detected, cleaning up local state:", error.message);
        cleanCorruptedState();
        return;
      }
      
      if (session?.user) {
        await fetchAndSetUser(session.user);
      } else {
        // Never trust unverified localStorage user state without an active Supabase Auth session
        localStorage.removeItem('monte_active_user');

        const hasToken = localStorage.getItem('monte-auth-token') || Object.keys(localStorage).some(k => k.startsWith('sb-') && k.endsWith('-auth-token'));
        if (hasToken) {
          try {
            const { data: { user }, error: userErr } = await supabase.auth.getUser();
            if (!userErr && user) {
              await fetchAndSetUser(user);
            } else {
              cleanCorruptedState();
            }
          } catch {
            cleanCorruptedState();
          }
        } else {
          setCurrentUser(null);
        }
      }
    } catch (err: any) {
      console.warn("Soft error in checkUser:", err?.message || err);
      localStorage.removeItem('monte_active_user');
      Object.keys(localStorage)
        .filter(k => (k.startsWith('sb-') && k.endsWith('-auth-token')) || k === 'monte-auth-token')
        .forEach(k => localStorage.removeItem(k));
      setCurrentUser(null);
    } finally { 
      isChecking.current = false;
      setIsInitializing(false);
    }
  }

  const lastFetchedEmail = React.useRef<string | null>(null);
  const OWNER_PERMISSIONS = [
    'dashboard.view', 'catalog.view', 'catalog.manage', 'finance.view',
    'finance.manage', 'projects.view', 'projects.manage', 'hr.view',
    'hr.manage', 'fleet.view', 'fleet.manage', 'plans.view', 'plans.manage',
    'admin.access', 'system.repair'
  ];

  async function fetchAndSetUser(sbUser: any): Promise<boolean> {
    if (!sbUser || !sbUser.email) return false;
    const cleanEmail = String(sbUser.email).toLowerCase().trim();
    if (lastFetchedEmail.current === cleanEmail && currentUser) return true;

    const isOwner = cleanEmail === ADMIN_GERAL_EMAIL.toLowerCase().trim() || cleanEmail === 'monteimobiliario@gmail.com';

    try {
      lastFetchedEmail.current = cleanEmail;
      let emp: any = null;
      let lookupFailed = false;

      try {
        const { data, error: empError } = await db.hr('employees').select('*').ilike('email', cleanEmail).maybeSingle();
        if (!empError && data) {
          emp = data;
        } else if (empError) {
          const fallbackRes = await supabase.from('employees').select('*').ilike('email', cleanEmail).maybeSingle();
          if (!fallbackRes.error) {
            emp = fallbackRes.data;
          } else {
            lookupFailed = true;
          }
        }
      } catch (e) {
        lookupFailed = true;
      }

      if (!isOwner && (lookupFailed || !emp || emp.status === 'Inativo' || emp.status === 'Suspenso')) {
        console.warn("Acesso negado: Colaborador não cadastrado, inativo ou erro de verificação.");
        localStorage.setItem('monte_auth_error', emp && (emp.status === 'Inativo' || emp.status === 'Suspenso') ? 'suspended_staff' : 'unauthorized_staff');
        lastFetchedEmail.current = null;
        setCurrentUser(null);
        localStorage.removeItem('monte_active_user');
        await supabase.auth.signOut();
        navigate('/login');
        return false;
      }

      let resolvedPermissions: string[] = isOwner ? OWNER_PERMISSIONS : (Array.isArray(emp?.permissions) ? emp.permissions : []);

      // Inherit default role permissions from core.roles if employee record has none customized yet
      if (!isOwner && resolvedPermissions.length === 0 && emp?.role) {
        try {
          const { data: roleRow } = await db.core('roles').select('permissions').eq('name', emp.role).maybeSingle();
          if (Array.isArray(roleRow?.permissions)) {
            resolvedPermissions = roleRow.permissions;
          }
        } catch {
          // Keep empty permissions safely
        }
      }

      const user: User = {
        id: sbUser.id,
        name: isOwner ? 'Administrador Geral' : (emp?.name || cleanEmail.split('@')[0]),
        email: sbUser.email,
        role: isOwner ? UserRole.ADMIN : (emp?.role || UserRole.EMPLOYEE),
        avatar: emp?.avatar || '',
        permissions: resolvedPermissions
      };
      setCurrentUser(user);
      localStorage.removeItem('monte_active_user');
      return true;
    } catch (err: any) {
      console.warn("fetchAndSetUser warning:", err?.message || err);
      if (isOwner) {
        const ownerUser: User = {
          id: sbUser.id,
          name: 'Administrador Geral',
          email: sbUser.email,
          role: UserRole.ADMIN,
          avatar: '',
          permissions: OWNER_PERMISSIONS
        };
        setCurrentUser(ownerUser);
        return true;
      }

      localStorage.setItem('monte_auth_error', 'unauthorized_staff');
      lastFetchedEmail.current = null;
      setCurrentUser(null);
      localStorage.removeItem('monte_active_user');
      try { await supabase.auth.signOut(); } catch {}
      navigate('/login');
      return false;
    }
  }

  const handleLogout = async () => { 
    try {
      await supabase.auth.signOut(); 
    } catch (e) {
      console.warn("Aviso ao sair:", e);
    }
    lastFetchedEmail.current = null;
    localStorage.removeItem('monte_active_user');
    setCurrentUser(null); 
    navigate('/'); 
  };

  const currentERPPath = location.pathname.substring(1); // e.g. "dashboard"
  const isERPRoute = ['dashboard', 'finance', 'hr', 'projects', 'plans', 'reports', 'admin', 'catalog', 'fleet', 'overview', 'beneficiaries'].includes(currentERPPath);

  if (isInitializing) {
    return (
      <div className="fixed inset-0 bg-white flex flex-col items-center justify-center z-[9999]">
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, repeat: Infinity, repeatType: "reverse" }}
          className="w-32 h-32 flex items-center justify-center p-4"
        >
          <img src={settings.logoUrl || undefined} alt="Carregando..." className="w-full h-full object-contain" />
        </motion.div>
        <div className="mt-8 flex flex-col items-center">
          <div className="w-48 h-1 bg-slate-100 rounded-full overflow-hidden">
            <motion.div 
              className="h-full bg-market-blue"
              initial={{ width: "0%" }}
              animate={{ width: "100%" }}
              transition={{ duration: 2, repeat: Infinity }}
            />
          </div>
          <span className="mt-3 text-[10px] font-black uppercase tracking-[0.2em] text-market-navy animate-pulse">
            Monte Imobiliária <span className="text-market-blue">Hub</span>
          </span>
        </div>
      </div>
    );
  }

  const publicLayout = (content: React.ReactNode) => (
    <div className="min-h-screen flex flex-col bg-white text-slate-900 overflow-x-clip">
      <Navbar isLoggedIn={!!currentUser} />
      <main className="flex-1">{content}</main>
      <Footer />

      <AnimatePresence>
        {showScrollTop && (
          <motion.button
            initial={{ opacity: 0, scale: 0.5, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.5, y: 20 }}
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="fixed bottom-8 right-8 z-[100] w-12 h-12 bg-market-blue text-market-on-primary rounded-2xl shadow-2xl flex items-center justify-center hover:bg-market-navy hover:text-white hover:-translate-y-2 transition-all"
          >
            <ArrowUp size={20} />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );

  const erpLayout = (content: React.ReactNode) => (
    <div className={`flex h-screen overflow-hidden bg-slate-50 relative`}>
      <Sidebar user={currentUser!} isOpen={isSidebarOpen} toggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)} />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header 
          user={currentUser!} 
          onLogout={handleLogout} 
          onOpenSidebar={() => setIsSidebarOpen(true)} 
        />
        <main className="flex-1 overflow-y-auto p-4 md:p-8 custom-scrollbar">
          <div className="max-w-[1800px] mx-auto min-h-[calc(100vh-theme(spacing.40))]">{content}</div>
        </main>
      </div>
    </div>
  );

  const hasAnyPermission = (user: User, required: string[]) => {
    if (required.length === 0) return true;
    const perms = user.permissions || [];
    if (perms.includes('admin.access')) return true;
    return required.some((perm) => perms.includes(perm));
  };

  const guardErpRoute = (element: React.ReactNode, requiredPermissions: string[] = []) => {
    if (!currentUser) {
      return <Navigate to="/login" replace />;
    }
    if (!hasAnyPermission(currentUser, requiredPermissions)) {
      return erpLayout(
        <div className="min-h-[60vh] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 p-8 text-center shadow-sm space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <ShieldAlert size={28} />
            </div>
            <h2 className="text-lg font-black text-market-navy uppercase tracking-wide">Acesso Restrito</h2>
            <p className="text-sm text-slate-500">
              O seu perfil ({currentUser.role}) não possui permissão para aceder a este módulo. Solicite autorização à Administração se necessário.
            </p>
            <button
              onClick={() => navigate('/dashboard')}
              className="market-button market-button-primary px-6 py-3 text-xs uppercase tracking-widest"
            >
              Voltar ao Dashboard
            </button>
          </div>
        </div>
      );
    }
    return erpLayout(element);
  };

  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/" element={publicLayout(<HomeView />)} />
      <Route path="/home" element={<Navigate to="/" replace />} />
      <Route path="/imoveis" element={publicLayout(<PropertyListView />)} />
      <Route path="/imovel/:id" element={publicLayout(<PropertyDetailWrapper />)} />
      <Route path="/servicos" element={publicLayout(<ServicesView />)} />
      <Route path="/contato" element={publicLayout(<ContactView />)} />
      <Route path="/sobre" element={publicLayout(<AboutView />)} />
      <Route path="/carreira" element={publicLayout(<CareerView />)} />
      <Route path="/login" element={
        <LoginView 
          onLoginSuccess={async (sbUser) => { 
            if (!sbUser) return false;
            const authorized = await fetchAndSetUser(sbUser);
            if (authorized) {
              navigate('/dashboard');
            }
            return authorized;
          }} 
          onBack={() => navigate('/')} 
        />
      } />

      {/* ERP Routes (authenticated + permission guarded) */}
      <Route path="/dashboard" element={guardErpRoute(<DashboardView user={currentUser} />)} />
      <Route path="/catalog" element={guardErpRoute(<CatalogView />, ['catalog.view', 'catalog.manage'])} />
      <Route path="/finance" element={guardErpRoute(<FinanceView />, ['finance.view', 'finance.manage'])} />
      <Route path="/beneficiaries" element={guardErpRoute(<BeneficiariesView />, ['finance.view', 'finance.manage', 'projects.view', 'projects.manage'])} />
      <Route path="/hr" element={guardErpRoute(<HRView />, ['hr.view', 'hr.manage'])} />
      <Route path="/fleet" element={guardErpRoute(<FleetView />, ['fleet.view', 'fleet.manage'])} />
      <Route path="/projects" element={guardErpRoute(<ProjectsView />, ['projects.view', 'projects.manage'])} />
      <Route path="/plans" element={guardErpRoute(<PlansView />, ['plans.view', 'plans.manage'])} />
      <Route path="/reports" element={guardErpRoute(<ReportsView />, ['finance.view', 'finance.manage', 'hr.view', 'hr.manage', 'projects.view', 'projects.manage', 'admin.access'])} />
      <Route path="/overview" element={guardErpRoute(<OverviewView />, ['dashboard.view', 'admin.access'])} />
      <Route path="/admin" element={guardErpRoute(<AdminView currentUser={currentUser} />, ['admin.access'])} />

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

export default App;
