import React, { useState, useEffect, useRef } from 'react';
import {
  Calendar, DollarSign, Loader2, Plus, X, Save, Edit3, Trash2, Camera,
  CheckCircle2, Building, AlertCircle, UserPlus, TrendingUp, TrendingDown,
  AlertTriangle, Upload, ChevronLeft, ChevronRight, Star, Image as ImageIcon
} from 'lucide-react';
import { db } from '../supabaseClient';
import { Project } from '../types';
import { ImageUploadField } from '../components/ImageUploadField';
import { uploadImage, formatImageUrl } from '../imageUtils';

function parseProjectPhotos(rawImage?: string, rawGallery?: any): string[] {
  const photos: string[] = [];
  if (rawImage && typeof rawImage === 'string') {
    const trimmed = rawImage.trim();
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          parsed.forEach((u) => {
            if (typeof u === 'string' && u.trim() && !photos.includes(u.trim())) {
              photos.push(u.trim());
            }
          });
        }
      } catch {
        photos.push(trimmed);
      }
    } else if (trimmed) {
      photos.push(trimmed);
    }
  }
  if (Array.isArray(rawGallery)) {
    rawGallery.forEach((u) => {
      if (typeof u === 'string' && u.trim() && !photos.includes(u.trim())) {
        photos.push(u.trim());
      }
    });
  }
  return photos;
}

const ProjectsView: React.FC = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [formData, setFormData] = useState<Partial<Project>>({
    name: '',
    description: '',
    status: 'Planejado',
    budget: 0,
    spent: 0,
    deadline: '',
    image: '',
    gallery: [],
    team: []
  });

  const [coverPhoto, setCoverPhoto] = useState('');
  const [extraPhotos, setExtraPhotos] = useState<string[]>([]);
  const [extraPhotoInput, setExtraPhotoInput] = useState('');
  const [isUploadingAlbum, setIsUploadingAlbum] = useState(false);
  const multiFileInputRef = useRef<HTMLInputElement>(null);
  const [teamInput, setTeamInput] = useState('');

  // Gallery Lightbox state for viewing project photos
  const [lightboxProject, setLightboxProject] = useState<{ name: string; photos: string[]; index: number } | null>(null);

  useEffect(() => {
    fetchProjects();
  }, []);

  async function fetchProjects() {
    setLoading(true);
    try {
      const { data, error } = await db.finance('projects')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && data) {
        setProjects(data.map((p: any) => {
          const parsedPhotos = parseProjectPhotos(p.image, p.gallery);
          return {
            ...p,
            name: p.name || p.title || 'Projeto Sem Nome',
            description: p.description || '',
            budget: Number(p.budget || 0),
            spent: Number(p.spent || 0),
            team: Array.isArray(p.team) ? p.team : [],
            image: parsedPhotos[0] || '',
            gallery: parsedPhotos
          };
        }));
      }
    } catch (e) {
      console.warn('Aviso ao carregar projetos:', e);
    } finally {
      setLoading(false);
    }
  }

  const handleOpenModal = (project: Project | null = null) => {
    setMessage(null);
    setExtraPhotoInput('');
    if (project) {
      const allPhotos = parseProjectPhotos(project.image, project.gallery);
      setEditingProject(project);
      setFormData({
        name: project.name || '',
        description: project.description || '',
        status: project.status || 'Planejado',
        budget: Number(project.budget || 0),
        spent: Number(project.spent || 0),
        deadline: project.deadline ? String(project.deadline).slice(0, 10) : '',
        image: allPhotos[0] || '',
        gallery: allPhotos.slice(1),
        team: project.team || []
      });
      setCoverPhoto(allPhotos[0] || '');
      setExtraPhotos(allPhotos.slice(1));
      setTeamInput(project.team ? project.team.join(', ') : '');
    } else {
      setEditingProject(null);
      setFormData({
        name: '',
        description: '',
        status: 'Planejado',
        budget: 0,
        spent: 0,
        deadline: '',
        image: '',
        gallery: [],
        team: []
      });
      setCoverPhoto('');
      setExtraPhotos([]);
      setTeamInput('');
    }
    setShowModal(true);
  };

  const handleMultiFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files: File[] = e.target.files ? Array.from(e.target.files) : [];
    if (files.length === 0) return;

    setIsUploadingAlbum(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of files) {
        const url = await uploadImage(file);
        if (url) uploadedUrls.push(url);
      }

      if (uploadedUrls.length > 0) {
        if (!coverPhoto.trim()) {
          setCoverPhoto(uploadedUrls[0]);
          if (uploadedUrls.length > 1) {
            setExtraPhotos(prev => [...prev, ...uploadedUrls.slice(1)]);
          }
        } else {
          setExtraPhotos(prev => [...prev, ...uploadedUrls]);
        }
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message || 'Erro ao carregar imagens da obra.' });
    } finally {
      setIsUploadingAlbum(false);
      if (multiFileInputRef.current) {
        multiFileInputRef.current.value = '';
      }
    }
  };

  const handleAddExtraPhotoUrl = () => {
    const url = extraPhotoInput.trim();
    if (!url) return;
    if (!coverPhoto.trim()) {
      setCoverPhoto(url);
    } else if (!extraPhotos.includes(url) && url !== coverPhoto.trim()) {
      setExtraPhotos(prev => [...prev, url]);
    }
    setExtraPhotoInput('');
  };

  const handlePromoteToCover = (index: number) => {
    const chosen = extraPhotos[index];
    if (!chosen) return;
    const oldCover = coverPhoto.trim();
    const updatedExtras = extraPhotos.filter((_, idx) => idx !== index);
    if (oldCover) {
      updatedExtras.unshift(oldCover);
    }
    setCoverPhoto(chosen);
    setExtraPhotos(updatedExtras);
  };

  const handleRemoveExtraPhoto = (index: number) => {
    setExtraPhotos(prev => prev.filter((_, idx) => idx !== index));
  };

  const handleSaveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setMessage(null);

    const teamArray = teamInput.split(',').map(name => name.trim()).filter(name => name !== '');
    const allPhotos = [coverPhoto.trim(), ...extraPhotos.map(u => u.trim())]
      .filter((u, idx, arr) => Boolean(u) && arr.indexOf(u) === idx);

    // Optional photo field: empty string if none, plain URL if 1 photo, JSON array if multiple photos
    const serializedImage =
      allPhotos.length === 0 ? '' : allPhotos.length === 1 ? allPhotos[0] : JSON.stringify(allPhotos);

    const payload: Record<string, any> = {
      name: (formData.name || '').trim(),
      title: (formData.name || '').trim(),
      description: (formData.description || '').trim(),
      status: formData.status || 'Planejado',
      budget: Number(formData.budget || 0),
      spent: Number(formData.spent || 0),
      deadline: formData.deadline?.trim() ? formData.deadline.trim() : null,
      team: teamArray,
      image: serializedImage
    };

    try {
      let { error } = editingProject
        ? await db.finance('projects').update(payload).eq('id', editingProject.id)
        : await db.finance('projects').insert([payload]);

      if (error) {
        // Fallback preserving image & team even if an optional field like description isn't present
        const legacyPayload: Record<string, any> = {
          name: payload.name,
          title: payload.title,
          status: payload.status,
          budget: payload.budget,
          spent: payload.spent,
          deadline: payload.deadline,
          team: payload.team,
          image: payload.image
        };
        const retry = editingProject
          ? await db.finance('projects').update(legacyPayload).eq('id', editingProject.id)
          : await db.finance('projects').insert([legacyPayload]);
        error = retry.error;
      }

      if (error) throw error;

      setMessage({
        type: 'success',
        text: editingProject ? 'Projeto atualizado com sucesso!' : 'Obra registada com sucesso na Cloud.'
      });
      setShowModal(false);
      fetchProjects();

      setTimeout(() => setMessage(null), 5000);
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Erro ao processar solicitação.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteProject = async (id: string) => {
    const { error } = await db.finance('projects').delete().eq('id', id);
    if (!error) {
      setMessage({ type: 'success', text: 'Projeto removido com sucesso.' });
      setTimeout(() => setMessage(null), 3000);
      fetchProjects();
    }
  };

  const getProgressStyles = (percent: number) => {
    if (percent >= 100) {
      return {
        bar: 'bg-rose-500 shadow-[0_0_12px_rgba(244,63,94,0.4)]',
        text: 'text-rose-600',
        label: 'Excedido'
      };
    }
    if (percent >= 80) {
      return {
        bar: 'bg-amber-500 shadow-[0_0_12px_rgba(245,158,11,0.3)]',
        text: 'text-amber-600',
        label: 'Crítico'
      };
    }
    return {
      bar: 'bg-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.3)]',
      text: 'text-emerald-600',
      label: 'Saudável'
    };
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-12">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <div className="w-14 h-14 bg-market-blue rounded-2xl flex items-center justify-center text-white shadow-xl shadow-market-blue/20">
            <Building size={28} />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-market-navy tracking-tight">Projetos & Obras</h1>
            <p className="text-market-slate font-medium">Controle financeiro, registo fotográfico opcional e execução em tempo real.</p>
          </div>
        </div>
        <button
          onClick={() => handleOpenModal()}
          className="market-button market-button-primary px-8 py-4 text-sm flex items-center gap-2"
        >
          <Plus size={20} /> Iniciar Obra
        </button>
      </div>

      {message && (
        <div className={`p-5 rounded-[2rem] border-l-4 flex items-center justify-between gap-4 animate-in slide-in-from-top-4 ${
          message.type === 'success' ? 'bg-market-accent/10 border-market-accent text-market-accent' : 'bg-rose-50 border-rose-500 text-rose-800'
        }`}>
          <div className="flex items-center gap-4">
            {message.type === 'success' ? <CheckCircle2 size={24} /> : <AlertCircle size={24} />}
            <p className="text-sm font-bold uppercase tracking-tight">{message.text}</p>
          </div>
          <button onClick={() => setMessage(null)} className="p-2 hover:bg-black/5 rounded-full transition-colors"><X size={18} /></button>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="animate-spin text-market-blue" size={40} /></div>
      ) : projects.length === 0 ? (
        <div className="bg-white rounded-3xl border border-dashed border-slate-200 p-14 text-center space-y-4">
          <div className="w-14 h-14 bg-slate-50 text-market-blue rounded-2xl flex items-center justify-center mx-auto">
            <Building size={28} />
          </div>
          <h3 className="text-xl font-bold text-market-navy">Nenhum projeto ou obra registada</h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Inicie uma nova obra para controlar o orçamento, equipa e adicionar fotos opcionais do andamento.
          </p>
          <button
            onClick={() => handleOpenModal()}
            className="market-button market-button-primary px-6 py-3 text-xs uppercase tracking-widest mx-auto"
          >
            <Plus size={16} /> Registar Primeira Obra
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {projects.map((project) => {
            const spentPercent = project.budget > 0 ? Math.round((Number(project.spent) / Number(project.budget)) * 100) : 0;
            const remaining = Number(project.budget) - Number(project.spent);
            const isOverBudget = spentPercent >= 100;
            const styles = getProgressStyles(spentPercent);
            const projectPhotos = parseProjectPhotos(project.image, project.gallery);
            const coverUrl = projectPhotos[0] ? formatImageUrl(projectPhotos[0]) : '';

            return (
              <div key={project.id} className="market-card overflow-hidden flex flex-col hover:shadow-2xl transition-all duration-500 group">
                <div
                  className={`h-48 relative overflow-hidden bg-market-navy ${projectPhotos.length > 0 ? 'cursor-pointer' : ''}`}
                  onClick={() => {
                    if (projectPhotos.length > 0) {
                      setLightboxProject({ name: project.name, photos: projectPhotos, index: 0 });
                    }
                  }}
                >
                  {coverUrl ? (
                    <img src={coverUrl} referrerPolicy="no-referrer" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" alt={project.name} />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-market-navy via-slate-800 to-market-navy text-white/25 gap-2">
                      <Building size={42} />
                      <span className="text-[10px] font-bold uppercase tracking-widest text-white/30">Sem foto</span>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-market-navy/85 to-transparent pointer-events-none"></div>

                  <div className="absolute top-4 left-4 right-4 flex items-center justify-between gap-2">
                    <span className="bg-white/95 backdrop-blur-md px-3.5 py-1.5 rounded-xl text-[10px] font-bold uppercase text-market-blue shadow-sm border border-white/20">
                      {project.status}
                    </span>

                    {projectPhotos.length > 0 && (
                      <span className="bg-black/60 backdrop-blur-md text-white px-3 py-1.5 rounded-xl text-[10px] font-bold flex items-center gap-1.5 border border-white/15">
                        <Camera size={12} /> {projectPhotos.length} {projectPhotos.length === 1 ? 'foto' : 'fotos'}
                      </span>
                    )}
                  </div>

                  <div className="absolute bottom-4 left-6 right-6 flex items-center justify-between text-white">
                    <div className="flex -space-x-2">
                      {project.team?.slice(0, 3).map((member, i) => (
                        <div key={i} className="w-8 h-8 rounded-full border-2 border-white bg-market-blue flex items-center justify-center text-[10px] font-black uppercase" title={member}>
                          {member.trim().charAt(0) || '?'}
                        </div>
                      ))}
                      {project.team && project.team.length > 3 && (
                        <div className="w-8 h-8 rounded-full border-2 border-white bg-market-navy flex items-center justify-center text-[10px] font-bold">+{project.team.length - 3}</div>
                      )}
                    </div>
                    {project.deadline && (
                      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase">
                        <Calendar size={12} className="text-market-blue" /> {project.deadline}
                      </div>
                    )}
                  </div>
                </div>

                <div className="p-8 flex-1 flex flex-col">
                  <div className="flex justify-between items-start mb-3">
                    <h3 className="text-xl font-bold text-market-navy line-clamp-1 flex-1 group-hover:text-market-blue transition-colors">{project.name}</h3>
                    <div className="flex gap-1 ml-3 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => handleOpenModal(project)}
                        title="Editar projeto e fotos"
                        className="p-2 text-market-slate hover:text-market-blue bg-slate-50 rounded-lg transition-all"
                      >
                        <Edit3 size={16} />
                      </button>
                      <button
                        onClick={() => handleDeleteProject(project.id)}
                        title="Eliminar projeto"
                        className="p-2 text-market-slate hover:text-rose-600 bg-slate-50 rounded-lg transition-all"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>

                  {project.description && (
                    <p className="text-xs text-slate-500 leading-relaxed line-clamp-2 mb-5">
                      {project.description}
                    </p>
                  )}

                  <div className="grid grid-cols-2 gap-4 mb-8">
                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                      <p className="text-[9px] font-bold text-market-slate uppercase tracking-widest mb-1 flex items-center gap-1">
                        <DollarSign size={10} className="text-market-blue" /> Orçamento
                      </p>
                      <p className="text-sm font-bold text-market-navy">{Number(project.budget).toLocaleString()} MT</p>
                    </div>
                    <div className={`p-4 rounded-2xl border ${isOverBudget ? 'bg-rose-50 border-rose-100' : 'bg-market-blue/5 border-market-blue/10'}`}>
                      <p className={`text-[9px] font-bold uppercase tracking-widest mb-1 flex items-center gap-1 ${isOverBudget ? 'text-rose-600' : 'text-market-blue'}`}>
                        {isOverBudget ? <TrendingUp size={10} /> : <TrendingDown size={10} />} Saldo
                      </p>
                      <p className={`text-sm font-bold ${isOverBudget ? 'text-rose-700' : 'text-market-navy'}`}>
                        {remaining.toLocaleString()} MT
                      </p>
                    </div>
                  </div>

                  <div className="mt-auto">
                    <div className="flex justify-between items-end mb-3">
                      <div>
                        <p className="text-[10px] font-bold text-market-slate uppercase tracking-widest leading-none mb-1">Saúde Financeira</p>
                        <p className={`text-sm font-bold ${styles.text} ${isOverBudget ? 'animate-pulse' : ''}`}>
                          {styles.label} ({spentPercent}%)
                        </p>
                      </div>
                      <div className={`text-xl font-bold tracking-tighter ${styles.text}`}>
                        {spentPercent}%
                      </div>
                    </div>

                    <div className="w-full bg-slate-100 h-4 rounded-full overflow-hidden relative shadow-inner">
                      <div
                        className={`h-full transition-all duration-1000 ease-out relative ${styles.bar}`}
                        style={{ width: `${Math.min(spentPercent, 100)}%` }}
                      >
                        <div className="absolute inset-0 bg-white/20 blur-[1px]"></div>
                        <div className="absolute inset-y-0 right-0 w-8 bg-gradient-to-r from-transparent to-white/30 skew-x-[-20deg]"></div>
                      </div>
                    </div>

                    <div className="flex justify-between mt-3 text-[10px] font-bold">
                      <span className="text-market-slate uppercase">Gasto: <span className="text-market-navy">{Number(project.spent).toLocaleString()} MT</span></span>
                      {isOverBudget && (
                        <span className="text-rose-600 flex items-center gap-1 uppercase font-bold">
                          <AlertTriangle size={10} /> Risco Crítico
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Lightbox Modal to view Project Photos */}
      {lightboxProject && lightboxProject.photos.length > 0 && (
        <div className="fixed inset-0 z-[200] bg-market-navy/95 backdrop-blur-xl flex flex-col">
          <div className="flex items-center justify-between p-5 md:px-10 border-b border-white/10">
            <div>
              <h3 className="text-white font-bold text-base">{lightboxProject.name}</h3>
              <p className="text-white/60 text-xs mt-0.5">
                Foto {lightboxProject.index + 1} de {lightboxProject.photos.length}
              </p>
            </div>
            <button
              onClick={() => setLightboxProject(null)}
              className="flex items-center gap-2 text-white bg-white/10 hover:bg-market-blue px-4 py-2 rounded-xl text-xs font-bold transition-colors"
            >
              Fechar <X size={18} />
            </button>
          </div>

          <div className="flex-1 relative flex items-center justify-center p-4 md:p-8 min-h-0">
            {lightboxProject.photos.length > 1 && (
              <button
                onClick={() =>
                  setLightboxProject(prev =>
                    prev ? { ...prev, index: (prev.index - 1 + prev.photos.length) % prev.photos.length } : null
                  )
                }
                className="absolute left-4 md:left-8 z-10 p-3.5 bg-black/40 hover:bg-market-blue text-white rounded-full transition-colors border border-white/15"
              >
                <ChevronLeft size={26} />
              </button>
            )}

            <img
              src={formatImageUrl(lightboxProject.photos[lightboxProject.index])}
              alt={lightboxProject.name}
              className="max-h-full max-w-full object-contain rounded-2xl shadow-2xl"
            />

            {lightboxProject.photos.length > 1 && (
              <button
                onClick={() =>
                  setLightboxProject(prev =>
                    prev ? { ...prev, index: (prev.index + 1) % prev.photos.length } : null
                  )
                }
                className="absolute right-4 md:right-8 z-10 p-3.5 bg-black/40 hover:bg-market-blue text-white rounded-full transition-colors border border-white/15"
              >
                <ChevronRight size={26} />
              </button>
            )}
          </div>

          {lightboxProject.photos.length > 1 && (
            <div className="p-4 bg-black/30 border-t border-white/10">
              <div className="flex gap-3 overflow-x-auto justify-center py-1 custom-scrollbar-dark">
                {lightboxProject.photos.map((url, idx) => (
                  <button
                    key={idx}
                    onClick={() => setLightboxProject(prev => (prev ? { ...prev, index: idx } : null))}
                    className={`w-20 h-14 rounded-xl overflow-hidden shrink-0 transition-all ${
                      lightboxProject.index === idx ? 'ring-2 ring-market-blue opacity-100 scale-105' : 'opacity-50 hover:opacity-100'
                    }`}
                  >
                    <img src={formatImageUrl(url)} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Project Create/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-market-navy/60 backdrop-blur-md animate-in fade-in">
          <div className="bg-white rounded-[2.5rem] p-6 sm:p-10 max-w-2xl w-full shadow-2xl relative overflow-y-auto max-h-[90vh] border border-slate-100">
            <button
              onClick={() => setShowModal(false)}
              className="absolute top-6 right-6 p-2.5 text-market-slate hover:text-market-navy bg-slate-50 rounded-xl transition-colors"
            >
              <X size={22} />
            </button>
            <h2 className="text-2xl font-bold text-market-navy mb-8 flex items-center gap-3 pr-10">
              <Building className="text-market-blue" /> {editingProject ? 'Editar Projeto & Fotos' : 'Nova Obra Monte'}
            </h2>

            <form onSubmit={handleSaveProject} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="md:col-span-2 space-y-2">
                  <label className="text-[11px] font-bold text-market-slate uppercase tracking-widest ml-1">Nome do Projeto / Obra</label>
                  <input
                    required
                    value={formData.name || ''}
                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                    className="w-full bg-slate-50 rounded-2xl p-4 border border-slate-200 focus:ring-4 focus:ring-market-blue/10 focus:border-market-blue font-medium outline-none transition-all"
                    placeholder="Ex: Reforma Condomínio Mar"
                  />
                </div>

                <div className="md:col-span-2 space-y-2">
                  <label className="text-[11px] font-bold text-market-slate uppercase tracking-widest ml-1">Descrição da Obra (Opcional)</label>
                  <textarea
                    rows={3}
                    value={formData.description || ''}
                    onChange={e => setFormData({ ...formData, description: e.target.value })}
                    className="w-full bg-slate-50 rounded-2xl p-4 border border-slate-200 focus:ring-4 focus:ring-market-blue/10 focus:border-market-blue font-medium text-sm outline-none transition-all resize-none"
                    placeholder="Detalhes técnicos, fase de execução, localização..."
                  />
                </div>

                <div className="md:col-span-2 space-y-2">
                  <label className="text-[11px] font-bold text-market-slate uppercase tracking-widest ml-1 flex items-center gap-2">
                    <UserPlus size={14} className="text-market-blue" /> Equipa (Nomes separados por vírgula)
                  </label>
                  <input
                    value={teamInput}
                    onChange={e => setTeamInput(e.target.value)}
                    className="w-full bg-slate-50 rounded-2xl p-4 border border-slate-200 focus:ring-4 focus:ring-market-blue/10 focus:border-market-blue font-medium outline-none transition-all"
                    placeholder="Ex: Ana Silva, Bruno Costa"
                  />
                </div>

                {/* Optional Photo Upload Section */}
                <div className="md:col-span-2 bg-slate-50/70 border border-slate-200/80 rounded-2xl p-5 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Camera size={16} className="text-market-blue" />
                      <span className="text-xs font-extrabold text-market-navy uppercase tracking-wider">
                        Fotos do Projeto & Obra
                      </span>
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-white border border-slate-200 text-slate-500">
                      Opcional
                    </span>
                  </div>

                  <ImageUploadField
                    label="Foto Principal / Capa da Obra (Opcional)"
                    value={coverPhoto}
                    onChange={(url) => setCoverPhoto(url)}
                    placeholder="Cole um link ou carregue uma foto da galeria..."
                  />

                  <div className="pt-3 border-t border-slate-200/80 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-[10px] font-bold text-market-slate uppercase tracking-widest ml-1 flex items-center gap-1.5">
                        <ImageIcon size={13} className="text-market-blue" /> Álbum de Fotos Adicionais (Opcional)
                      </label>
                      <button
                        type="button"
                        onClick={() => multiFileInputRef.current?.click()}
                        disabled={isUploadingAlbum}
                        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-market-navy hover:border-market-blue hover:text-market-blue transition-colors shadow-sm disabled:opacity-50"
                      >
                        {isUploadingAlbum ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                        {isUploadingAlbum ? 'A carregar...' : 'Carregar Várias Fotos'}
                      </button>
                      <input
                        ref={multiFileInputRef}
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handleMultiFileUpload}
                        className="hidden"
                      />
                    </div>

                    <div className="flex gap-2">
                      <div className="flex-1">
                        <ImageUploadField
                          label="Ou adicionar outra foto individual"
                          value={extraPhotoInput}
                          onChange={setExtraPhotoInput}
                          placeholder="Cole o link da foto ou carregue da galeria..."
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleAddExtraPhotoUrl}
                        disabled={!extraPhotoInput.trim()}
                        className="self-end px-5 h-[46px] bg-market-navy text-white rounded-xl font-bold text-[10px] uppercase tracking-widest hover:bg-market-blue transition-colors disabled:opacity-40"
                      >
                        Adicionar
                      </button>
                    </div>

                    {extraPhotos.length > 0 && (
                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 pt-2">
                        {extraPhotos.map((url, idx) => (
                          <div key={idx} className="relative group aspect-square rounded-xl overflow-hidden border border-slate-200 bg-white">
                            <img src={formatImageUrl(url)} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5 p-1">
                              <button
                                type="button"
                                onClick={() => handlePromoteToCover(idx)}
                                title="Definir como foto principal"
                                className="p-1.5 bg-white/90 text-amber-500 rounded-lg hover:bg-amber-500 hover:text-white transition-colors"
                              >
                                <Star size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveExtraPhoto(idx)}
                                title="Remover foto"
                                className="p-1.5 bg-white/90 text-rose-600 rounded-lg hover:bg-rose-600 hover:text-white transition-colors"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[11px] font-bold text-market-slate uppercase tracking-widest ml-1">Orçamento Total (MT)</label>
                  <input
                    required
                    type="number"
                    value={formData.budget ?? 0}
                    onChange={e => setFormData({ ...formData, budget: Number(e.target.value) })}
                    className="w-full bg-slate-50 rounded-2xl p-4 border border-slate-200 focus:ring-4 focus:ring-market-blue/10 focus:border-market-blue font-medium outline-none transition-all"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[11px] font-bold text-market-slate uppercase tracking-widest ml-1">Valor Gasto Atual (MT)</label>
                  <input
                    required
                    type="number"
                    value={formData.spent ?? 0}
                    onChange={e => setFormData({ ...formData, spent: Number(e.target.value) })}
                    className="w-full bg-slate-50 rounded-2xl p-4 border border-slate-200 focus:ring-4 focus:ring-market-blue/10 focus:border-market-blue font-medium outline-none transition-all"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[11px] font-bold text-market-slate uppercase tracking-widest ml-1">Status Atual</label>
                  <select
                    value={formData.status}
                    onChange={e => setFormData({ ...formData, status: e.target.value as any })}
                    className="w-full bg-slate-50 rounded-2xl p-4 border border-slate-200 font-medium outline-none cursor-pointer focus:ring-4 focus:ring-market-blue/10 focus:border-market-blue transition-all"
                  >
                    <option>Planejado</option>
                    <option>Em Andamento</option>
                    <option>Concluído</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-[11px] font-bold text-market-slate uppercase tracking-widest ml-1">Data de Entrega (Opcional)</label>
                  <input
                    type="date"
                    value={formData.deadline || ''}
                    onChange={e => setFormData({ ...formData, deadline: e.target.value })}
                    className="w-full bg-slate-50 rounded-2xl p-4 border border-slate-200 focus:ring-4 focus:ring-market-blue/10 focus:border-market-blue font-medium outline-none transition-all"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting || isUploadingAlbum}
                className="market-button market-button-primary w-full py-5 text-sm flex items-center justify-center gap-3 disabled:opacity-50"
              >
                {isSubmitting ? <Loader2 className="animate-spin" size={20} /> : <Save size={20} />}
                {editingProject ? 'Guardar Alterações' : 'Iniciar Projeto na Cloud'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProjectsView;
