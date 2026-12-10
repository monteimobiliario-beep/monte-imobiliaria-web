
import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'motion/react';
import { useTranslation } from '../src/i18nContext';
import { 
  Wallet, Bot, RefreshCw, ArrowUpRight, Zap, Home, Users, 
  PieChart as PieIcon, Activity, Gauge, Briefcase, UserPlus, Linkedin, Truck, 
  BarChart3, History, CheckCircle2, Loader2, Target, TrendingUp,
  Mail, Phone, FileBadge, ExternalLink, X, Calendar, XCircle, Eye, MessageCircle, AlertCircle
} from 'lucide-react';
import { 
  Tooltip, ResponsiveContainer, PieChart, Pie, Cell, AreaChart, Area, XAxis, YAxis, CartesianGrid
} from 'recharts';
import { db } from '../supabaseClient';
import { getStrategicInsight } from '../geminiService';
import TodoList from '../components/TodoList';
import { Transaction, JobApplication, User } from '../types';
import { sanitizeExternalUrl } from '../utils/sanitizeHtml';

import { useNavigate } from 'react-router-dom';

const DashboardView: React.FC<{ user?: User | null }> = ({ user }) => {
  const { t, language } = useTranslation();
  const navigate = useNavigate();

  const perms = user?.permissions || [];
  const hasAdmin = perms.includes('admin.access');
  const canDashboard = hasAdmin || perms.includes('dashboard.view');
  const canFinance = hasAdmin || perms.includes('finance.view') || perms.includes('finance.manage');
  const canCatalog = hasAdmin || perms.includes('catalog.view') || perms.includes('catalog.manage');
  const canHR = hasAdmin || perms.includes('hr.view') || perms.includes('hr.manage');
  const canProjects = hasAdmin || perms.includes('projects.view') || perms.includes('projects.manage');
  const canFleet = hasAdmin || perms.includes('fleet.view') || perms.includes('fleet.manage');
  const canPlans = hasAdmin || perms.includes('plans.view') || perms.includes('plans.manage');

  const [stats, setStats] = useState({ 
    revenue: 0, 
    expenses: 0, 
    employees: 0, 
    properties: 0, 
    contacts: 0,
    pendingApps: 0,
    projects: 0,
    fleet: 0
  });
  const [allTransactions, setAllTransactions] = useState<Transaction[]>([]);
  const [recentApps, setRecentApps] = useState<JobApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSync, setLastSync] = useState<string>(new Date().toLocaleTimeString());
  const [aiInsight, setAiInsight] = useState<string>(t('dash.thinking'));
  
  const [propertyTypes, setPropertyTypes] = useState<{name: string, value: number, color: string}[]>([]);
  const [appStatusFilter, setAppStatusFilter] = useState<'Todas' | 'Pendente' | 'Entrevista' | 'Aprovado' | 'Rejeitado'>('Todas');
  const [selectedApp, setSelectedApp] = useState<JobApplication | null>(null);
  const [updatingAppId, setUpdatingAppId] = useState<string | null>(null);
  const [appFeedback, setAppFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  
  useEffect(() => {
    fetchGlobalStats();
  }, [canFinance, canCatalog, canHR, canProjects, canFleet, canDashboard]);

  async function fetchGlobalStats() {
    setIsSyncing(true);
    try {
      const [txRes, empRes, propRes, contactRes, appCountRes, recentAppsRes, projectRes, vehicleRes] = await Promise.all([
        canFinance ? db.finance('transactions').select('*') : Promise.resolve({ data: [] }),
        canHR ? db.hr('employees').select('*', { count: 'exact', head: true }) : Promise.resolve({ count: 0 }),
        canCatalog ? db.catalog('properties').select('*') : Promise.resolve({ data: [] }),
        canCatalog ? db.catalog('contact_requests').select('*', { count: 'exact', head: true }) : Promise.resolve({ count: 0 }),
        canHR ? db.hr('job_applications').select('*', { count: 'exact', head: true }).eq('status', 'Pendente') : Promise.resolve({ count: 0 }),
        canHR ? db.hr('job_applications').select('*').order('created_at', { ascending: false }).limit(50) : Promise.resolve({ data: [] }),
        canProjects ? db.finance('projects').select('*', { count: 'exact', head: true }) : Promise.resolve({ count: 0 }),
        canFleet ? db.fleet('vehicles').select('*', { count: 'exact', head: true }) : Promise.resolve({ count: 0 })
      ]);

      const txs = (txRes as any)?.data || [];
      const props = (propRes as any)?.data || [];
      setAllTransactions(txs);
      
      const rawApps = (recentAppsRes as any)?.data || [];
      const mappedApps: JobApplication[] = rawApps.map((app: any) => ({
        id: app.id,
        job_id: app.job_id || app.vacancy_id || '',
        job_title: app.job_title || app.job_vacancies?.title || 'Vaga Geral',
        applicant_name: app.applicant_name || app.name || '',
        applicant_email: app.applicant_email || app.email || '',
        applicant_phone: app.applicant_phone || app.phone || '',
        cv_url: app.cv_url || app.resume_url || '',
        cover_letter_url: app.cover_letter_url || '',
        applicant_linkedin: app.applicant_linkedin || '',
        message: app.message || '',
        status: (app.status || 'Pendente') as JobApplication['status'],
        created_at: app.created_at
      }));
      setRecentApps(mappedApps);
      
      const rev = txs.filter((t: any) => t.type === 'RECEITA').reduce((a: number, b: any) => a + Number(b.amount || 0), 0);
      const exp = txs.filter((t: any) => t.type === 'DESPESA').reduce((a: number, b: any) => a + Number(b.amount || 0), 0);

      setStats({
        revenue: rev, 
        expenses: exp,
        employees: (empRes as any)?.count || 0,
        properties: props.length || 0, 
        contacts: (contactRes as any)?.count || 0,
        pendingApps: (appCountRes as any)?.count ?? mappedApps.filter(a => a.status === 'Pendente').length,
        projects: (projectRes as any)?.count || 0,
        fleet: (vehicleRes as any)?.count || 0
      });

      if (canCatalog && props.length > 0) {
        const counts: Record<string, number> = {};
        props.forEach((p: any) => {
          counts[p.type] = (counts[p.type] || 0) + 1;
        });
        const colors = ['#0052FF', '#10b981', '#fb923c', '#8b5cf6', '#f43f5e'];
        const dynamicPie = Object.entries(counts).map(([name, value], idx) => ({
          name, 
          value, 
          color: colors[idx % colors.length]
        }));
        setPropertyTypes(dynamicPie);
      } else {
        setPropertyTypes([]);
      }
      
      if (canDashboard || canFinance) {
        const insightParts = [
          canFinance ? `Saldo: ${rev - exp}MT` : null,
          canCatalog ? `Propriedades: ${props.length}` : null,
          canProjects ? `Projetos: ${(projectRes as any)?.count || 0}` : null,
          canFleet ? `Frota: ${(vehicleRes as any)?.count || 0}` : null,
        ].filter(Boolean);
        if (insightParts.length > 0) {
          const insight = await getStrategicInsight(insightParts.join(', '));
          setAiInsight(insight);
        } else {
          setAiInsight('Operação pronta nos seus módulos autorizados.');
        }
      }
      setLastSync(new Date().toLocaleTimeString());
    } catch (error: any) {
      console.warn("Aviso na sincronização do Dashboard:", error?.message || error);
    } finally {
      setLoading(false);
      setIsSyncing(false);
    }
  }

  const handleUpdateAppStatus = async (appId: string, newStatus: JobApplication['status']) => {
    setUpdatingAppId(appId);
    setAppFeedback(null);
    try {
      const { error } = await db.hr('job_applications').update({ status: newStatus }).eq('id', appId);
      if (error) throw error;

      setRecentApps(prev => {
        const updated = prev.map(a => a.id === appId ? { ...a, status: newStatus } : a);
        setStats(s => ({ ...s, pendingApps: updated.filter(a => a.status === 'Pendente').length }));
        return updated;
      });
      setSelectedApp(prev => prev && prev.id === appId ? { ...prev, status: newStatus } : prev);

      const statusLabels: Record<JobApplication['status'], string> = {
        Pendente: 'Candidatura marcada como Pendente.',
        Entrevista: 'Candidato selecionado para Entrevista!',
        Aprovado: 'Candidato aprovado!',
        Rejeitado: 'Candidato marcado como Não Selecionado.'
      };
      setAppFeedback({ type: 'success', text: statusLabels[newStatus] });
    } catch (err: any) {
      setAppFeedback({ type: 'error', text: err?.message || 'Sem permissão ou falha ao atualizar estado da candidatura.' });
    } finally {
      setUpdatingAppId(null);
    }
  };

  const filteredApps = useMemo(() => {
    if (appStatusFilter === 'Todas') return recentApps;
    return recentApps.filter(a => a.status === appStatusFilter);
  }, [recentApps, appStatusFilter]);

  const getStatusBadgeStyle = (status: JobApplication['status']) => {
    switch (status) {
      case 'Entrevista':
        return 'bg-market-blue/10 text-market-blue border-market-blue/20';
      case 'Aprovado':
        return 'bg-emerald-50 text-emerald-600 border-emerald-200';
      case 'Rejeitado':
        return 'bg-rose-50 text-rose-600 border-rose-200';
      default:
        return 'bg-amber-50 text-amber-600 border-amber-200';
    }
  };

  const expenseChartData = useMemo(() => {
    const months = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthName = d.toLocaleString(language === 'pt' ? 'pt-MZ' : 'en-US', { month: 'short' });
      months.push({
        monthKey: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
        name: monthName.charAt(0).toUpperCase() + monthName.slice(1),
        valor: 0
      });
    }
    allTransactions.forEach(t => {
      if (t.type === 'DESPESA' && t.date) {
        const tMonth = t.date.substring(0, 7);
        const monthObj = months.find(m => m.monthKey === tMonth);
        if (monthObj) monthObj.valor += Number(t.amount || 0);
      }
    });
    return months;
  }, [allTransactions]);

  if (loading) return (
    <div className="h-[70vh] flex flex-col items-center justify-center gap-6">
      <div className="relative">
        <Loader2 className="animate-spin text-market-blue" size={48} />
        <div className="absolute inset-0 blur-xl bg-market-blue/20 animate-pulse"></div>
      </div>
      <div className="space-y-1 text-center">
        <p className="text-[10px] font-black text-market-navy uppercase tracking-[0.4em] animate-pulse">{t('dash.core_sync')}</p>
        <p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">{t('dash.syncing')}</p>
      </div>
    </div>
  );

  const container = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1
      }
    }
  };

  const item = {
    hidden: { opacity: 0, y: 10 },
    show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: "easeOut" } }
  };

  const authorizedAccessCards = [
    canCatalog && { title: 'Imóveis & Catálogo', desc: 'Publicação e gestão de imóveis', path: '/catalog', icon: <Home size={20} />, badge: `${stats.properties} imóveis` },
    canFinance && { title: 'Financeiro', desc: 'Tesouraria, receitas e despesas', path: '/finance', icon: <Wallet size={20} />, badge: 'Tesouraria' },
    canHR && { title: 'Recursos Humanos', desc: 'Equipa, vagas e candidaturas', path: '/hr', icon: <Users size={20} />, badge: `${stats.pendingApps} pendentes` },
    canProjects && { title: 'Projetos & Obras', desc: 'Obras e álbuns de construção', path: '/projects', icon: <Briefcase size={20} />, badge: `${stats.projects} projetos` },
    canFleet && { title: 'Frota & Viaturas', desc: 'Controlo operacional de viaturas', path: '/fleet', icon: <Truck size={20} />, badge: `${stats.fleet} viaturas` },
    canPlans && { title: 'Planos Estratégicos', desc: 'Metas e indicadores OKR', path: '/plans', icon: <Target size={20} />, badge: 'Estratégia' },
    hasAdmin && { title: 'Administração & Acessos', desc: 'Utilizadores, pontos e auditoria', path: '/admin', icon: <CheckCircle2 size={20} />, badge: 'Core TI' },
  ].filter(Boolean) as { title: string; desc: string; path: string; icon: React.ReactNode; badge: string }[];

  const visibleKpis = [
    canFinance && { label: t('dash.profit'), val: `${(stats.revenue - stats.expenses).toLocaleString()} MT`, icon: <Wallet size={18}/>, color: 'text-market-accent', trend: <TrendingUp size={12}/>, bg: 'bg-market-accent/10', border: 'border-market-accent/20' },
    canCatalog && { label: t('dash.properties'), val: stats.properties, icon: <Home size={18}/>, color: 'text-market-blue', trend: stats.properties > 0 ? t('dash.online') : '0', bg: 'bg-market-blue/10', border: 'border-market-blue/20' },
    canHR && { label: t('dash.employees'), val: stats.employees, icon: <Users size={18}/>, color: 'text-market-navy', trend: t('dash.online'), bg: 'bg-slate-100', border: 'border-slate-200' },
    canProjects && { label: t('dash.projects'), val: stats.projects, icon: <Briefcase size={18}/>, color: 'text-market-blue', trend: 'Obras', bg: 'bg-market-blue/10', border: 'border-market-blue/20' },
    canFleet && { label: t('dash.fleet'), val: stats.fleet, icon: <Truck size={18}/>, color: 'text-market-blue', trend: t('dash.audit'), bg: 'bg-market-blue/10', border: 'border-market-blue/20' },
    canHR && { label: t('dash.pending_apps'), val: stats.pendingApps, icon: <UserPlus size={18}/>, color: 'text-indigo-500', trend: t('dash.new'), bg: 'bg-indigo-50', border: 'border-indigo-100' },
    canCatalog && { label: t('dash.contacts'), val: stats.contacts, icon: <Zap size={18}/>, color: 'text-amber-500', trend: t('dash.peak'), bg: 'bg-amber-50', border: 'border-amber-100' },
  ].filter(Boolean) as { label: string; val: any; icon: React.ReactNode; color: string; trend: React.ReactNode; bg: string; border: string }[];

  return (
    <motion.div 
      variants={container}
      initial="hidden"
      animate="show"
      className="space-y-6 pb-6 max-w-[1800px] mx-auto"
    >
      {/* Authorized Access Points Bar */}
      <div className="bg-white rounded-[2rem] border border-slate-100 p-5 md:p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.25em] text-market-blue">
              Os Seus Pontos de Acesso Autorizados
            </p>
            <p className="text-xs font-medium text-slate-500 mt-0.5">
              Olá, <span className="font-bold text-market-navy">{user?.name || 'Colaborador'}</span> — o seu painel apresenta apenas os módulos atribuídos ao seu perfil.
            </p>
          </div>
          <span className="px-3 py-1 rounded-full bg-slate-100 text-market-navy text-[10px] font-black uppercase tracking-wider">
            {authorizedAccessCards.length} Módulo(s) Liberado(s)
          </span>
        </div>

        {authorizedAccessCards.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {authorizedAccessCards.map((mod) => (
              <button
                key={mod.path}
                type="button"
                onClick={() => navigate(mod.path)}
                className="p-4 rounded-2xl border border-slate-100 bg-slate-50/70 hover:bg-market-blue hover:border-market-blue text-left transition-all group flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-white text-market-blue group-hover:bg-white/20 group-hover:text-white flex items-center justify-center shadow-sm shrink-0 transition-colors">
                    {mod.icon}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-black text-market-navy group-hover:text-white truncate">{mod.title}</p>
                    <p className="text-[10px] font-medium text-slate-500 group-hover:text-white/80 truncate">{mod.desc}</p>
                  </div>
                </div>
                <ArrowUpRight size={16} className="text-slate-400 group-hover:text-white shrink-0" />
              </button>
            ))}
          </div>
        ) : (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
            Nenhum módulo específico atribuído ainda. Contacte o Administrador para liberar o seu ponto de acesso.
          </div>
        )}
      </div>

      {/* Top Section: AI & Health (only for Dashboard or Finance users) */}
      {(canDashboard || canFinance) && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
           <motion.div variants={item} className="lg:col-span-3 bg-market-navy rounded-[2.5rem] border border-white/10 p-6 md:p-8 flex flex-col md:flex-row items-center justify-between gap-8 shadow-2xl relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-market-blue/10 rounded-full blur-[100px] pointer-events-none group-hover:bg-market-blue/20 transition-all duration-[3000ms]"></div>
              <div className="absolute -bottom-20 -left-20 w-80 h-80 bg-market-accent/10 rounded-full blur-[120px] pointer-events-none animate-pulse"></div>
              
              <div className="flex items-center gap-8 relative z-10 flex-1 min-w-0">
                 <div className="w-16 h-16 bg-white/5 rounded-3xl flex items-center justify-center shadow-[inset_0_2px_10px_rgba(255,255,255,0.05)] border border-white/10 shrink-0 relative overflow-hidden">
                    <div className="absolute inset-0 bg-gradient-to-br from-market-blue/40 to-transparent opacity-50"></div>
                    <Bot size={32} className="text-market-blue relative z-10 animate-pulse" />
                 </div>
                 <div className="min-w-0 space-y-2">
                    <div className="flex items-center gap-3">
                       <span className="text-[8px] font-black text-market-blue uppercase tracking-[0.5em] bg-market-blue/10 px-3 py-1 rounded-full border border-market-blue/20">Executive AI Agent</span>
                       <span className="text-[8px] font-black text-market-accent uppercase tracking-[0.4em] bg-market-accent/10 px-3 py-1 rounded-full border border-market-accent/20 flex items-center gap-1.5 shadow-[0_0_15px_rgba(16,185,129,0.1)]">
                          <Activity size={10} className="animate-pulse" /> Live Pulse
                       </span>
                       <span className="text-[8px] font-black text-white/30 uppercase tracking-[0.2em]">{t('dash.last_sync')}: {lastSync}</span>
                    </div>
                    <h2 className="text-xl md:text-2xl font-bold text-white tracking-tight leading-snug italic truncate font-display">"{aiInsight}"</h2>
                 </div>
              </div>
              <button 
                onClick={fetchGlobalStats} 
                disabled={isSyncing}
                className="bg-white/10 hover:bg-white hover:text-market-navy text-white px-7 py-3.5 rounded-2xl font-black text-[10px] uppercase tracking-widest transition-all border border-white/10 flex items-center gap-3 relative z-10 group/btn shadow-xl"
              >
                 <RefreshCw size={14} className={`group-hover/btn:rotate-180 transition-transform duration-1000 ${isSyncing ? 'animate-spin' : ''}`} /> {isSyncing ? t('dash.syncing') : t('dash.sync_button')}
              </button>
           </motion.div>

           <motion.div variants={item} className="bg-white rounded-[2.5rem] p-6 md:p-8 border border-slate-100 shadow-[0_10px_40px_rgba(0,0,0,0.04)] flex flex-col justify-center items-center text-center relative overflow-hidden group">
               <div className="absolute top-0 right-0 w-24 h-24 bg-slate-50 rounded-full blur-3xl group-hover:bg-market-blue/5 transition-all"></div>
               <div className="relative mb-3">
                  <div className="absolute inset-0 blur-lg bg-market-blue/10 animate-pulse"></div>
                  <Gauge size={32} className="text-market-blue relative z-10" />
               </div>
               <p className="text-[10px] font-black text-market-slate uppercase tracking-[0.3em] mb-1">Health Score</p>
               <h3 className="text-3xl font-black text-market-navy tracking-tighter">94.8<span className="text-sm opacity-30">%</span></h3>
               <div className="w-full bg-slate-100 h-2 rounded-full mt-4 overflow-hidden shadow-inner">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: "94.8%" }}
                    transition={{ duration: 1.5, ease: "circOut", delay: 0.5 }}
                    className="h-full bg-market-accent shadow-[0_0_15px_rgba(16,185,129,0.4)]"
                  ></motion.div>
               </div>
           </motion.div>
        </div>
      )}
      
      {/* KPI Ribbons (strictly scoped to authorized modules) */}
      {visibleKpis.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4">
          {visibleKpis.map((kpi, i) => (
            <motion.div 
              key={i} 
              variants={item}
              whileHover={{ y: -5, scale: 1.02 }}
              className={`bg-white p-4 md:p-5 rounded-[2rem] border ${kpi.border} shadow-sm hover:shadow-xl transition-all group overflow-hidden relative`}
            >
               <div className="flex justify-between items-start mb-4">
                  <div className={`w-10 h-10 ${kpi.bg} ${kpi.color} rounded-[1.2rem] flex items-center justify-center shadow-inner group-hover:rotate-12 transition-transform duration-500`}>
                     {kpi.icon}
                  </div>
                  <span className={`text-[8px] font-black ${kpi.color} uppercase tracking-tighter bg-white px-2 py-0.5 rounded-full border border-slate-100 shadow-sm flex items-center gap-1`}>
                     {kpi.trend}
                  </span>
               </div>
               <div>
                  <p className="text-[9px] font-black text-market-slate uppercase tracking-[0.2em] mb-1">{kpi.label}</p>
                  <h3 className="text-lg font-black text-market-navy tracking-tighter leading-none">{kpi.val}</h3>
               </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Charts & Secondary Grid (strictly scoped) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Asset Distribution (Catalog access only) */}
        {canCatalog && (
          <motion.div variants={item} className="xl:col-span-4 bg-white p-6 md:p-8 rounded-[2.5rem] border border-slate-100 shadow-sm flex flex-col h-full min-h-[400px] overflow-hidden relative">
             <div className="absolute top-0 right-0 w-32 h-32 bg-slate-50 rounded-full blur-[60px] opacity-50"></div>
             <div className="flex items-center justify-between mb-8 relative z-10">
                <div className="space-y-1">
                  <h3 className="text-[12px] font-black text-market-navy uppercase tracking-widest flex items-center gap-2 italic">
                    <PieIcon className="text-market-blue" size={16} /> {t('dash.asset_dist')}
                  </h3>
                  <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{t('dash.asset_dist')}</p>
                </div>
             </div>
             <div className="flex-1 w-full h-[220px] relative z-10">
                {propertyTypes.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
                    <PieChart>
                      <Pie
                        data={propertyTypes}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={90}
                        paddingAngle={8}
                        dataKey="value"
                        stroke="none"
                      >
                        {propertyTypes.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip cursor={false} contentStyle={{ borderRadius: '1rem', border: 'none', backgroundColor: '#0F172A', padding: '12px', boxShadow: '0 20px 40px rgba(0,0,0,0.2)' }} itemStyle={{ color: '#fff', fontSize: '10px', fontWeight: 800, textTransform: 'uppercase' }} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex flex-col items-center justify-center h-full gap-3 text-slate-300">
                     <Home size={28} />
                     <p className="text-[10px] font-black uppercase tracking-widest">Nenhum imóvel publicado</p>
                  </div>
                )}
             </div>
             <div className="grid grid-cols-2 gap-4 mt-8 relative z-10 border-t border-slate-50 pt-6">
                {propertyTypes.slice(0, 4).map((propType, i) => (
                  <motion.div key={i} whileHover={{ x: 5 }} className="flex items-center gap-3 p-2 rounded-xl transition-all hover:bg-slate-50 cursor-pointer">
                     <div className="w-3 h-3 rounded-full shadow-lg" style={{ backgroundColor: propType.color }}></div>
                     <div className="min-w-0 flex-1">
                        <p className="text-[9px] font-black text-market-navy truncate uppercase leading-none mb-1">{propType.name}</p>
                        <p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">{t('dash.properties')}</p>
                     </div>
                  </motion.div>
                ))}
             </div>
          </motion.div>
        )}

        {/* Operational Timeline (Finance access only) */}
        {canFinance && (
          <motion.div variants={item} className={`${canCatalog ? 'xl:col-span-8' : 'xl:col-span-12'} bg-white p-6 md:p-8 rounded-[2.5rem] border border-slate-100 shadow-sm h-full flex flex-col min-h-[400px] overflow-hidden relative`}>
             <div className="absolute bottom-0 left-0 w-64 h-64 bg-market-blue/5 rounded-full blur-[100px] opacity-30"></div>
             <div className="flex items-center justify-between mb-8 relative z-10">
                <div className="space-y-1">
                  <h3 className="text-[12px] font-black text-market-navy uppercase tracking-widest flex items-center gap-2 italic">
                    <BarChart3 className="text-market-blue" size={16} /> {t('dash.financial_overview') || 'Fluxo Financeiro'}
                  </h3>
                  <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{t('dash.expenses')}</p>
                </div>
                <div className="flex items-center gap-4">
                   <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-market-blue ring-4 ring-market-blue/10"></div>
                      <span className="text-[9px] font-bold text-market-navy uppercase">{t('dash.projection')}</span>
                   </div>
                </div>
             </div>
             <div className="flex-1 w-full h-[300px] relative z-10">
                <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
                   <AreaChart data={expenseChartData}>
                      <defs>
                        <linearGradient id="colorVal" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#0052FF" stopOpacity={0.15}/>
                          <stop offset="95%" stopColor="#0052FF" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="6 6" vertical={false} stroke="#ECEFF1" />
                      <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 9, fontWeight: 800, fill: '#94A3B8' }} dy={10} />
                      <YAxis hide />
                      <Tooltip cursor={{ stroke: '#0052FF', strokeWidth: 1 }} contentStyle={{ borderRadius: '1.2rem', border: '1px solid #ECEFF1', backgroundColor: '#fff', padding: '15px', color: '#0F172A', boxShadow: '0 15px 30px rgba(0,0,0,0.05)' }} />
                      <Area type="monotone" dataKey="valor" stroke="#0052FF" strokeWidth={4} fillOpacity={1} fill="url(#colorVal)" animationDuration={2000} />
                   </AreaChart>
                </ResponsiveContainer>
             </div>
          </motion.div>
        )}

        {/* Talent Pipeline & Interview Management (HR access only) */}
        {canHR && (
          <motion.div variants={item} className="xl:col-span-6 bg-white p-6 md:p-8 rounded-[2.5rem] border border-slate-100 shadow-sm flex flex-col relative overflow-hidden group">
             <div className="absolute top-0 right-0 w-2 h-full bg-market-blue opacity-5"></div>
             <div className="flex justify-between items-center mb-5 gap-4">
                <div className="space-y-1">
                   <h4 className="text-[12px] font-black uppercase tracking-widest text-market-navy flex items-center gap-2 italic">
                      <Briefcase size={16} className="text-market-blue" /> {t('dash.recent_apps')}
                   </h4>
                   <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">
                     Clique num candidato para ver todos os detalhes e gerir entrevista
                   </p>
                </div>
                <button 
                  onClick={() => navigate('/hr')}
                  title="Abrir Gestão de RH Completa"
                  className="p-2.5 bg-slate-50 text-market-navy rounded-xl hover:bg-market-blue hover:text-white transition-all shadow-sm border border-slate-100 shrink-0"
                >
                   <ArrowUpRight size={18} />
                </button>
             </div>

             {/* Status Filter Pills */}
             <div className="flex flex-wrap gap-2 mb-5">
               {(['Todas', 'Pendente', 'Entrevista', 'Aprovado', 'Rejeitado'] as const).map(statusKey => {
                 const count = statusKey === 'Todas'
                   ? recentApps.length
                   : recentApps.filter(a => a.status === statusKey).length;
                 const active = appStatusFilter === statusKey;
                 return (
                   <button
                     key={statusKey}
                     type="button"
                     onClick={() => setAppStatusFilter(statusKey)}
                     className={`px-3 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-wider transition-all border ${
                       active
                         ? 'bg-market-navy text-white border-market-navy shadow-sm'
                         : 'bg-slate-50 text-market-slate border-slate-100 hover:border-market-blue/30'
                     }`}
                   >
                     {statusKey} ({count})
                   </button>
                 );
               })}
             </div>
             
             <div className="flex-1 space-y-3 max-h-[380px] overflow-y-auto pr-1">
                {filteredApps.length > 0 ? filteredApps.map((app) => (
                   <motion.div 
                     key={app.id} 
                     whileHover={{ x: 4 }}
                     onClick={() => { setSelectedApp(app); setAppFeedback(null); }}
                     className="p-4 bg-slate-50/50 rounded-2xl border border-slate-100 flex items-center justify-between gap-3 group/row hover:bg-white hover:shadow-xl hover:border-market-blue/20 transition-all duration-300 cursor-pointer"
                   >
                      <div className="flex items-center gap-3.5 min-w-0 flex-1">
                         <div className="w-10 h-10 bg-white rounded-xl shadow-sm flex items-center justify-center border border-slate-100 text-market-blue font-black text-xs shrink-0">
                            {(app.applicant_name || 'C').charAt(0).toUpperCase()}
                         </div>
                         <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 mb-1 flex-wrap">
                              <p className="text-[11px] font-black text-market-navy truncate uppercase leading-none">{app.applicant_name || 'Candidato'}</p>
                              <span className={`px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-wider border ${getStatusBadgeStyle(app.status)}`}>
                                {app.status === 'Entrevista' ? 'Para Entrevista' : app.status}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[9px] font-bold text-slate-400">
                               <span className="text-market-blue uppercase tracking-wider">{app.job_title}</span>
                               {app.applicant_phone && <span>• {app.applicant_phone}</span>}
                               <span>• {app.created_at ? new Date(app.created_at).toLocaleDateString('pt-MZ') : ''}</span>
                            </div>
                         </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                         {sanitizeExternalUrl(app.cv_url) && (
                            <span className="px-2 py-1 bg-emerald-50 text-emerald-600 rounded-lg text-[8px] font-black uppercase border border-emerald-100 hidden sm:inline-flex">
                               CV
                            </span>
                         )}
                         <button
                           type="button"
                           onClick={(e) => { e.stopPropagation(); setSelectedApp(app); setAppFeedback(null); }}
                           className="px-3 py-2 bg-white text-market-navy hover:bg-market-blue hover:text-white rounded-xl border border-slate-200 shadow-sm text-[9px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-all"
                         >
                           <Eye size={12} /> Gerir
                         </button>
                      </div>
                   </motion.div>
                )) : (
                   <div className="flex flex-col items-center justify-center py-16 opacity-40 text-center">
                      <UserPlus size={44} className="mb-3 text-slate-400" />
                      <p className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-500">Nenhuma candidatura encontrada</p>
                   </div>
                )}
             </div>
          </motion.div>
        )}

        <motion.div variants={item} className={`${canHR ? 'xl:col-span-6' : 'xl:col-span-12'} bg-slate-950 rounded-[2.5rem] border border-white/5 shadow-2xl overflow-hidden flex flex-col relative`}>
           <div className="absolute inset-0 bg-gradient-to-br from-market-blue/10 to-transparent opacity-30 pointer-events-none"></div>
           <div className="p-6 md:p-8 flex-1 flex flex-col h-full min-h-[400px]">
              <div className="flex items-center justify-between mb-8 relative z-10">
                 <div className="space-y-1">
                    <h4 className="text-[12px] font-black uppercase tracking-widest text-white flex items-center gap-2 italic">
                       <Target size={16} className="text-market-blue" /> {t('dash.insight')}
                    </h4>
                    <p className="text-[9px] font-bold text-white/30 uppercase tracking-widest">{t('dash.agenda')}</p>
                 </div>
                 <div className="w-10 h-10 bg-white/5 rounded-2xl flex items-center justify-center border border-white/10 text-white/40">
                    <History size={18} />
                 </div>
              </div>
              <div className="flex-1 relative z-10 shadow-2xl rounded-3xl overflow-hidden glass-morphism border-white/5">
                 <TodoList />
              </div>
           </div>
        </motion.div>
      </div>

      {/* Candidate Full Details & Interview Management Modal */}
      {selectedApp && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-market-navy/80 backdrop-blur-md animate-in fade-in">
          <div className="bg-white rounded-[2.5rem] max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl relative border-t-8 border-market-blue overflow-hidden">
            {/* Modal Header */}
            <div className="p-6 md:p-8 border-b border-slate-100 flex items-start justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-14 h-14 rounded-2xl bg-market-blue/10 text-market-blue flex items-center justify-center font-black text-xl shrink-0">
                  {(selectedApp.applicant_name || 'C').charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <h2 className="text-xl md:text-2xl font-black text-market-navy truncate">
                      {selectedApp.applicant_name || 'Candidato'}
                    </h2>
                    <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border ${getStatusBadgeStyle(selectedApp.status)}`}>
                      {selectedApp.status === 'Entrevista' ? 'Para Entrevista' : selectedApp.status}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-market-slate">
                    <span className="text-market-blue flex items-center gap-1"><Briefcase size={13} /> {selectedApp.job_title}</span>
                    <span className="flex items-center gap-1"><Calendar size={13} /> {selectedApp.created_at ? new Date(selectedApp.created_at).toLocaleString('pt-MZ') : 'N/D'}</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => { setSelectedApp(null); setAppFeedback(null); }}
                className="p-2 text-slate-400 hover:text-market-navy bg-slate-50 rounded-xl border border-slate-100 transition-colors shrink-0"
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-6">
              {appFeedback && (
                <div className={`p-4 rounded-2xl border flex items-center gap-3 text-xs font-bold ${
                  appFeedback.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : 'bg-rose-50 border-rose-200 text-rose-700'
                }`}>
                  {appFeedback.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
                  <span>{appFeedback.text}</span>
                </div>
              )}

              {/* Contact Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-1">
                  <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                    <Mail size={12} className="text-market-blue" /> E-mail do Candidato
                  </p>
                  {selectedApp.applicant_email ? (
                    <a href={`mailto:${selectedApp.applicant_email}`} className="text-sm font-bold text-market-navy hover:text-market-blue break-all block">
                      {selectedApp.applicant_email}
                    </a>
                  ) : (
                    <p className="text-sm font-medium text-slate-400">Não informado</p>
                  )}
                </div>

                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-1">
                  <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                    <Phone size={12} className="text-market-blue" /> Telefone / Contacto Directo
                  </p>
                  <div className="flex items-center justify-between gap-2">
                    {selectedApp.applicant_phone ? (
                      <>
                        <a href={`tel:${selectedApp.applicant_phone}`} className="text-sm font-bold text-market-navy hover:text-market-blue">
                          {selectedApp.applicant_phone}
                        </a>
                        <a
                          href={`https://wa.me/${selectedApp.applicant_phone.replace(/\D/g, '')}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 bg-[#25D366] text-white rounded-lg text-[9px] font-black uppercase tracking-wider flex items-center gap-1 hover:bg-[#1db954] transition-colors"
                        >
                          <MessageCircle size={11} /> WhatsApp
                        </a>
                      </>
                    ) : (
                      <p className="text-sm font-medium text-slate-400">Não informado</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Documents & Links */}
              <div className="space-y-2.5">
                <p className="text-[10px] font-black text-market-slate uppercase tracking-widest">
                  Documentação & Perfis Anexados
                </p>
                <div className="flex flex-wrap gap-3">
                  {sanitizeExternalUrl(selectedApp.cv_url) ? (
                    <a
                      href={sanitizeExternalUrl(selectedApp.cv_url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white rounded-xl border border-emerald-200 text-xs font-bold flex items-center gap-2 transition-all"
                    >
                      <FileBadge size={16} /> Abrir Currículo (CV)
                    </a>
                  ) : (
                    <span className="px-4 py-2.5 bg-slate-50 text-slate-400 rounded-xl border border-slate-100 text-xs font-medium">
                      CV não anexado
                    </span>
                  )}

                  {sanitizeExternalUrl(selectedApp.cover_letter_url) ? (
                    <a
                      href={sanitizeExternalUrl(selectedApp.cover_letter_url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2.5 bg-market-blue/10 text-market-blue hover:bg-market-blue hover:text-white rounded-xl border border-market-blue/20 text-xs font-bold flex items-center gap-2 transition-all"
                    >
                      <ExternalLink size={16} /> Carta de Apresentação
                    </a>
                  ) : (
                    <span className="px-4 py-2.5 bg-slate-50 text-slate-400 rounded-xl border border-slate-100 text-xs font-medium">
                      Carta não anexada
                    </span>
                  )}

                  {sanitizeExternalUrl(selectedApp.applicant_linkedin) ? (
                    <a
                      href={sanitizeExternalUrl(selectedApp.applicant_linkedin)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2.5 bg-indigo-50 text-indigo-700 hover:bg-indigo-600 hover:text-white rounded-xl border border-indigo-200 text-xs font-bold flex items-center gap-2 transition-all"
                    >
                      <Linkedin size={16} /> Perfil LinkedIn
                    </a>
                  ) : (
                    <span className="px-4 py-2.5 bg-slate-50 text-slate-400 rounded-xl border border-slate-100 text-xs font-medium">
                      LinkedIn não informado
                    </span>
                  )}
                </div>
              </div>

              {/* Motivation / Full Message */}
              <div className="space-y-2.5">
                <p className="text-[10px] font-black text-market-slate uppercase tracking-widest">
                  Mensagem / Nota de Motivação
                </p>
                <div className="p-5 bg-slate-50 rounded-2xl border border-slate-100 text-sm text-market-navy leading-relaxed whitespace-pre-wrap">
                  {selectedApp.message?.trim() || 'O candidato não escreveu uma mensagem adicional.'}
                </div>
              </div>

              {/* Decision Panel */}
              <div className="p-5 bg-slate-50 rounded-3xl border border-slate-200/80 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[10px] font-black text-market-navy uppercase tracking-widest">
                      Decisão de Recrutamento — Vai para Entrevista?
                    </p>
                    <p className="text-xs text-market-slate font-medium mt-0.5">
                      Atualize diretamente o estado do candidato na base de dados.
                    </p>
                  </div>
                  {updatingAppId === selectedApp.id && <Loader2 size={18} className="animate-spin text-market-blue" />}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <button
                    type="button"
                    disabled={updatingAppId === selectedApp.id}
                    onClick={() => handleUpdateAppStatus(selectedApp.id, 'Entrevista')}
                    className={`py-3 px-4 rounded-xl font-black text-[10px] uppercase tracking-wider flex items-center justify-center gap-2 transition-all border ${
                      selectedApp.status === 'Entrevista'
                        ? 'bg-market-blue text-white border-market-blue shadow-lg'
                        : 'bg-white text-market-blue border-market-blue/30 hover:bg-market-blue hover:text-white'
                    }`}
                  >
                    <Calendar size={14} /> Vai p/ Entrevista
                  </button>

                  <button
                    type="button"
                    disabled={updatingAppId === selectedApp.id}
                    onClick={() => handleUpdateAppStatus(selectedApp.id, 'Aprovado')}
                    className={`py-3 px-4 rounded-xl font-black text-[10px] uppercase tracking-wider flex items-center justify-center gap-2 transition-all border ${
                      selectedApp.status === 'Aprovado'
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-lg'
                        : 'bg-white text-emerald-600 border-emerald-200 hover:bg-emerald-600 hover:text-white'
                    }`}
                  >
                    <CheckCircle2 size={14} /> Aprovar
                  </button>

                  <button
                    type="button"
                    disabled={updatingAppId === selectedApp.id}
                    onClick={() => handleUpdateAppStatus(selectedApp.id, 'Rejeitado')}
                    className={`py-3 px-4 rounded-xl font-black text-[10px] uppercase tracking-wider flex items-center justify-center gap-2 transition-all border ${
                      selectedApp.status === 'Rejeitado'
                        ? 'bg-rose-600 text-white border-rose-600 shadow-lg'
                        : 'bg-white text-rose-600 border-rose-200 hover:bg-rose-600 hover:text-white'
                    }`}
                  >
                    <XCircle size={14} /> Não Vai / Recusar
                  </button>

                  <button
                    type="button"
                    disabled={updatingAppId === selectedApp.id}
                    onClick={() => handleUpdateAppStatus(selectedApp.id, 'Pendente')}
                    className={`py-3 px-4 rounded-xl font-black text-[10px] uppercase tracking-wider flex items-center justify-center gap-2 transition-all border ${
                      selectedApp.status === 'Pendente'
                        ? 'bg-amber-500 text-white border-amber-500 shadow-lg'
                        : 'bg-white text-amber-600 border-amber-200 hover:bg-amber-500 hover:text-white'
                    }`}
                  >
                    <History size={14} /> Pendente
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

    </motion.div>
  );
};

export default DashboardView;
