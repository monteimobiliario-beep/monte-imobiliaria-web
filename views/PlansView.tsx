import React, { useState, useEffect } from 'react';
import { db } from '../supabaseClient';
import { StrategicPlan } from '../types';
import { Target, Flag, CheckCircle2, Plus, X, Save, Loader2, Trash2, Edit3 } from 'lucide-react';

const PlansView: React.FC = () => {
  const [plans, setPlans] = useState<StrategicPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingPlan, setEditingPlan] = useState<StrategicPlan | null>(null);
  const [formData, setFormData] = useState({
    goal: '',
    kpi: '',
    responsible: '',
    progress: 0,
    deadline: ''
  });

  useEffect(() => {
    fetchPlans();
  }, []);

  async function fetchPlans() {
    setLoading(true);
    try {
      const { data, error } = await db.core('strategic_plans').select('*').order('created_at', { ascending: false });
      if (!error && data && data.length > 0) {
        setPlans(data.map((p: any) => ({
          id: p.id,
          goal: p.goal,
          kpi: p.kpi,
          responsible: p.responsible || 'Diretoria',
          progress: Number(p.progress || 0),
          deadline: p.deadline || 'Dez 2026'
        })));
      } else {
        setPlans([]);
      }
    } catch {
      setPlans([]);
    } finally {
      setLoading(false);
    }
  }

  const handleOpenModal = (plan?: StrategicPlan) => {
    if (plan) {
      setEditingPlan(plan);
      setFormData({
        goal: plan.goal,
        kpi: plan.kpi,
        responsible: plan.responsible,
        progress: plan.progress,
        deadline: plan.deadline
      });
    } else {
      setEditingPlan(null);
      setFormData({
        goal: '',
        kpi: '',
        responsible: '',
        progress: 0,
        deadline: ''
      });
    }
    setShowModal(true);
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        goal: formData.goal.trim(),
        kpi: formData.kpi.trim(),
        responsible: formData.responsible.trim(),
        progress: Number(formData.progress),
        deadline: formData.deadline.trim()
      };

      const isUuid = editingPlan && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(editingPlan.id);

      if (editingPlan && isUuid) {
        const { error } = await db.core('strategic_plans').update(payload).eq('id', editingPlan.id);
        if (error) throw error;
      } else {
        const { error } = await db.core('strategic_plans').insert([payload]);
        if (error) throw error;
      }

      setShowModal(false);
      await fetchPlans();
    } catch (err) {
      // Fallback local update if table is read-only or offline
      if (editingPlan) {
        setPlans(prev => prev.map(p => p.id === editingPlan.id ? { ...editingPlan, ...formData } : p));
      } else {
        setPlans(prev => [{ id: String(Date.now()), ...formData }, ...prev]);
      }
      setShowModal(false);
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePlan = async (id: string) => {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    if (isUuid) {
      await db.core('strategic_plans').delete().eq('id', id);
    }
    setPlans(prev => prev.filter(p => p.id !== id));
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-3xl font-bold text-market-navy tracking-tight">Plano Estratégico</h1>
          <p className="text-market-slate font-medium">Metas corporativas e indicadores chave de desempenho (KPIs).</p>
        </div>
        <button 
          onClick={() => handleOpenModal()}
          className="market-button market-button-primary px-8 py-3 text-sm flex items-center gap-2"
        >
          <Plus size={18} /> Definir Nova Meta
        </button>
      </div>

      <div className="market-card p-10 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-market-blue/5 rounded-full blur-[80px] -translate-y-1/2 translate-x-1/2"></div>
        
        <div className="flex items-center gap-4 mb-12 relative z-10">
          <div className="bg-market-blue p-3 rounded-2xl text-white shadow-lg shadow-market-blue/30">
            <Target size={28} />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-market-navy">Objetivos Estratégicos</h2>
            <p className="text-xs font-bold text-market-slate uppercase tracking-widest">Acompanhamento de Resultados Cloud</p>
          </div>
        </div>

        {loading ? (
          <div className="py-16 flex justify-center">
            <Loader2 className="animate-spin text-market-blue" size={36} />
          </div>
        ) : plans.length === 0 ? (
          <div className="py-16 text-center space-y-3 border-2 border-dashed border-slate-100 rounded-3xl">
            <Target className="mx-auto text-slate-300" size={36} />
            <p className="text-sm font-bold text-market-navy">Nenhuma meta estratégica registada</p>
            <p className="text-xs text-market-slate">Clique em "Definir Nova Meta" para criar o primeiro objetivo.</p>
          </div>
        ) : (
          <div className="space-y-16 relative z-10">
            {plans.map((plan) => (
              <div key={plan.id} className="relative group">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-6">
                  <div className="flex items-center gap-6">
                    <div className="w-14 h-14 bg-slate-50 rounded-[1.5rem] flex items-center justify-center text-market-blue shrink-0 group-hover:bg-market-blue group-hover:text-white transition-all duration-500 border border-slate-100">
                      <Flag size={28} />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-market-navy mb-1">{plan.goal}</h3>
                      <div className="flex flex-wrap items-center gap-3">
                        <p className="text-xs font-bold text-market-slate">KPI: <span className="text-market-blue uppercase">{plan.kpi}</span></p>
                        <span className="text-slate-200">•</span>
                        <p className="text-xs font-bold text-market-slate">RESPONSÁVEL: <span className="text-market-navy uppercase">{plan.responsible}</span></p>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-6">
                    <div className="text-right">
                      <p className="text-4xl font-bold text-market-navy tracking-tighter">{plan.progress}%</p>
                      <p className="text-[10px] text-market-slate font-bold uppercase tracking-widest mt-1">Prazo: {plan.deadline}</p>
                    </div>
                    <div className="flex flex-col gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => handleOpenModal(plan)} className="p-2 bg-slate-50 text-slate-400 hover:text-market-blue rounded-xl border border-slate-100"><Edit3 size={14} /></button>
                      <button onClick={() => handleDeletePlan(plan.id)} className="p-2 bg-slate-50 text-slate-400 hover:text-rose-600 rounded-xl border border-slate-100"><Trash2 size={14} /></button>
                    </div>
                  </div>
                </div>

                <div className="w-full bg-slate-100 h-4 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-gradient-to-r from-market-blue to-market-navy transition-all duration-1000 shadow-[0_0_20px_rgba(0,82,255,0.2)]" 
                    style={{width: `${Math.min(Math.max(plan.progress, 0), 100)}%`}}
                  ></div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mt-8">
                  {[
                    { label: 'Status', value: plan.progress >= 100 ? 'Concluído' : 'Em andamento', icon: <CheckCircle2 size={14} className="text-market-accent" /> },
                    { label: 'Indicador', value: plan.kpi, icon: null },
                    { label: 'Responsável', value: plan.responsible, icon: null },
                    { label: 'Prazo', value: plan.deadline, icon: null },
                  ].map((item, i) => (
                    <div key={i} className="p-4 bg-slate-50/50 rounded-2xl border border-slate-100 hover:bg-white hover:shadow-md transition-all">
                      <p className="text-[10px] text-market-slate font-bold uppercase tracking-widest mb-1">{item.label}</p>
                      <p className="text-sm font-bold text-market-navy flex items-center gap-2 truncate">{item.icon}{item.value}</p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-market-navy/70 backdrop-blur-md animate-in fade-in">
          <div className="bg-white rounded-[2.5rem] p-10 max-w-xl w-full shadow-2xl relative border border-slate-100">
            <button onClick={() => setShowModal(false)} className="absolute top-8 right-8 p-2 text-slate-400 hover:text-market-navy bg-slate-50 rounded-xl"><X size={20} /></button>
            <h2 className="text-2xl font-bold text-market-navy mb-8 flex items-center gap-3">
              <Target className="text-market-blue" /> {editingPlan ? 'Editar Meta Estratégica' : 'Nova Meta Estratégica'}
            </h2>
            <form onSubmit={handleSavePlan} className="space-y-5">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-market-slate uppercase tracking-widest ml-1">Objetivo / Meta</label>
                <input required value={formData.goal} onChange={e => setFormData({...formData, goal: e.target.value})} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm font-medium outline-none focus:border-market-blue" placeholder="Ex: Expandir carteira de imóveis de luxo" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-market-slate uppercase tracking-widest ml-1">Indicador (KPI)</label>
                  <input required value={formData.kpi} onChange={e => setFormData({...formData, kpi: e.target.value})} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm font-medium outline-none focus:border-market-blue" placeholder="Ex: +25 novos ativos" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-market-slate uppercase tracking-widest ml-1">Responsável</label>
                  <input required value={formData.responsible} onChange={e => setFormData({...formData, responsible: e.target.value})} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm font-medium outline-none focus:border-market-blue" placeholder="Ex: Diretoria Comercial" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-market-slate uppercase tracking-widest ml-1">Progresso (%)</label>
                  <input required type="number" min="0" max="100" value={formData.progress} onChange={e => setFormData({...formData, progress: Number(e.target.value)})} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm font-medium outline-none focus:border-market-blue" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-market-slate uppercase tracking-widest ml-1">Prazo</label>
                  <input required value={formData.deadline} onChange={e => setFormData({...formData, deadline: e.target.value})} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm font-medium outline-none focus:border-market-blue" placeholder="Ex: Dez 2026" />
                </div>
              </div>
              <button type="submit" disabled={saving} className="market-button market-button-primary w-full py-4 text-xs uppercase tracking-widest flex items-center justify-center gap-2 mt-4">
                {saving ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />}
                {editingPlan ? 'Guardar Alterações' : 'Registar Meta'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default PlansView;
