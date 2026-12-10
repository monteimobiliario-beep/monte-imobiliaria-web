
import React, { useState, useEffect } from 'react';
import { 
  Plus, Search, Edit3, Trash2, X, Check, Camera, 
  Loader2, Building2, MapPin, Star, Sparkles,
  CheckCircle2, AlertCircle, Image as ImageIcon
} from 'lucide-react';
import { supabase, db } from '../supabaseClient';
import { Property } from '../types';
import { ImageUploadField } from '../components/ImageUploadField';
import { formatImageUrl } from '../imageUtils';
import { generatePropertyDescription } from '../geminiService';

const CatalogView: React.FC = () => {
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState<Property | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [schemaNeedsSetup, setSchemaNeedsSetup] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [newProp, setNewProp] = useState<Partial<Property>>({
    title: '', 
    type: 'Casa', 
    deal_type: 'Venda', 
    price: 0, 
    location: '', 
    bedrooms: 1, 
    bathrooms: 1, 
    area: 0, 
    description: '', 
    image: '',
    gallery: [],
    amenities: [],
    nearby: [],
    featured: false,
    status: 'Disponível',
    is_active: true,
    is_promo: false,
    old_price: undefined
  });

  const [galleryInput, setGalleryInput] = useState('');
  const [amenityInput, setAmenityInput] = useState('');
  const [nearbyLabel, setNearbyLabel] = useState('');
  const [nearbyDistance, setNearbyDistance] = useState('');
  const [generatingAI, setGeneratingAI] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const handleGenerateAIDescription = async () => {
    const hasSeedContent =
      Boolean(newProp.title?.trim()) ||
      Boolean(newProp.location?.trim()) ||
      Boolean(newProp.description?.trim());

    if (!hasSeedContent) {
      setAiError('Preencha pelo menos o título, localização ou alguns dizeres iniciais para a IA redigir a descrição.');
      return;
    }

    setAiError(null);
    setGeneratingAI(true);
    try {
      const generated = await generatePropertyDescription({
        title: newProp.title,
        type: newProp.type,
        dealType: newProp.deal_type,
        price: newProp.price,
        oldPrice: newProp.old_price,
        isPromo: newProp.is_promo,
        area: newProp.area,
        location: newProp.location,
        bedrooms: newProp.bedrooms,
        bathrooms: newProp.bathrooms,
        status: newProp.status,
        amenities: newProp.amenities,
        nearby: newProp.nearby,
        currentDescription: newProp.description,
      });
      setNewProp(prev => ({ ...prev, description: generated }));
    } catch (err: any) {
      setAiError(err?.message || 'Não foi possível gerar a descrição com IA neste momento.');
    } finally {
      setGeneratingAI(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  async function fetchData() {
    setLoading(true);
    try {
      const { data, error } = await db.catalog('properties').select('*').order('created_at', { ascending: false });
      if (error) {
        const msg = String(error?.message || error || '');
        const isSchemaMissing = msg.includes('schema cache') || msg.includes('Could not find the table') || error?.code === 'PGRST205';
        setSchemaNeedsSetup(isSchemaMissing);
        if (!isSchemaMissing) {
          console.warn("Aviso ao carregar catálogo da nuvem:", msg);
        }
      } else {
        setSchemaNeedsSetup(false);
      }
      const rawList = (data && data.length > 0) ? data : [];
      setProperties(rawList.map(p => {
        let mc: any = {};
        try {
          mc = p.map_coords ? (typeof p.map_coords === 'string' ? JSON.parse(p.map_coords) : p.map_coords) : {};
        } catch(e) {}
        const parseArr = (val: any) => {
          if (Array.isArray(val)) return val;
          if (typeof val === 'string') { try { const parsed = JSON.parse(val); return Array.isArray(parsed) ? parsed : []; } catch { return []; } }
          return [];
        };
        return {
          ...p,
          gallery: parseArr(p.gallery),
          amenities: parseArr(p.amenities),
          nearby: parseArr(p.nearby),
          is_active: p.is_active !== undefined && p.is_active !== null ? p.is_active : (mc.is_active !== undefined ? mc.is_active : true),
          is_promo: p.is_promo !== undefined && p.is_promo !== null ? !!p.is_promo : (mc.is_promo !== undefined ? !!mc.is_promo : false),
          old_price: p.old_price !== undefined && p.old_price !== null ? Number(p.old_price) : (mc.old_price !== undefined && mc.old_price !== null ? Number(mc.old_price) : undefined)
        };
      }));
    } catch {
      setProperties([]);
    } finally {
      setLoading(false);
    }
  }

  const handleDeleteProp = async (id: string) => {
    if(confirm('Eliminar este imóvel permanentemente?')) {
      try {
        const { error } = await db.catalog('properties').delete().eq('id', id);
        if (error) throw error;
        setMessage({ type: 'success', text: 'Imóvel removido.' });
        setTimeout(() => setMessage(null), 3000);
        fetchData();
      } catch (err: any) {
        setMessage({ type: 'error', text: 'Erro ao eliminar: ' + err.message });
      }
    }
  };

  const handleAddGalleryImage = () => {
    if (galleryInput.trim()) {
      setNewProp(prev => ({
        ...prev,
        gallery: [...(prev.gallery || []), galleryInput.trim()]
      }));
      setGalleryInput('');
    }
  };

  const handleRemoveGalleryImage = (index: number) => {
    setNewProp(prev => ({
      ...prev,
      gallery: (prev.gallery || []).filter((_, i) => i !== index)
    }));
  };

  const handleAddAmenity = () => {
    const val = amenityInput.trim();
    if (!val) return;
    setNewProp(prev => ({
      ...prev,
      amenities: [...(prev.amenities || []), val]
    }));
    setAmenityInput('');
  };

  const handleRemoveAmenity = (index: number) => {
    setNewProp(prev => ({
      ...prev,
      amenities: (prev.amenities || []).filter((_, i) => i !== index)
    }));
  };

  const handleAddNearby = () => {
    const label = nearbyLabel.trim();
    const distance = nearbyDistance.trim();
    if (!label || !distance) return;
    setNewProp(prev => ({
      ...prev,
      nearby: [...(prev.nearby || []), { label, distance }]
    }));
    setNearbyLabel('');
    setNearbyDistance('');
  };

  const handleRemoveNearby = (index: number) => {
    setNewProp(prev => ({
      ...prev,
      nearby: (prev.nearby || []).filter((_, i) => i !== index)
    }));
  };

  const handleSaveProperty = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setIsSubmitting(true);
    let attempts = 0;
    const maxAttempts = 2;

    const isUuid = (val?: string | null) =>
      !!val && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);

    const executeSave = async (): Promise<void> => {
      try {
        const isValidEditingId = editingItem && isUuid(editingItem.id);
        const payload: any = {
          title: newProp.title || '',
          type: newProp.type || 'Casa',
          deal_type: newProp.deal_type || 'Venda',
          price: Number(newProp.price) || 0,
          location: newProp.location || '',
          area: Number(newProp.area) || 0,
          bedrooms: Number(newProp.bedrooms) || 0,
          bathrooms: Number(newProp.bathrooms) || 0,
          description: newProp.description || '',
          image: newProp.image?.trim() || '',
          gallery: Array.isArray(newProp.gallery) ? newProp.gallery : [],
          amenities: Array.isArray(newProp.amenities) ? newProp.amenities : [],
          nearby: Array.isArray(newProp.nearby) ? newProp.nearby : [],
          featured: !!newProp.featured,
          status: newProp.status || 'Disponível',
          video_url: newProp.video_url?.trim() || null,
          is_active: newProp.is_active !== undefined ? newProp.is_active : true,
          is_promo: newProp.is_promo !== undefined ? newProp.is_promo : false,
          old_price: newProp.is_promo && newProp.old_price ? Number(newProp.old_price) : null,
          map_coords: newProp.map_coords || null
        };

        // Try primary catalog schema
        let result = isValidEditingId
          ? await db.catalog('properties').update(payload).eq('id', editingItem.id)
          : await db.catalog('properties').insert([payload]);

        // If error occurs, inspect and apply progressive fallbacks
        if (result.error) {
          const errMsg = result.error.message || '';
          console.warn("Primary save encountered error:", errMsg);

          // Fallback 1: Remove unindexed/optional columns that might be missing in schema cache
          if (errMsg.includes('column') || errMsg.includes('schema cache') || errMsg.includes('not exist') || errMsg.includes('missing')) {
            const sanitizedPayload = { ...payload };
            
            // If map_coords was the culprit, remove it
            if (errMsg.includes('map_coords')) {
              delete sanitizedPayload.map_coords;
            }
            if (errMsg.includes('is_active')) {
              delete sanitizedPayload.is_active;
            }
            if (errMsg.includes('is_promo') || errMsg.includes('old_price')) {
              delete sanitizedPayload.is_promo;
              delete sanitizedPayload.old_price;
            }
            if (errMsg.includes('video_url')) {
              delete sanitizedPayload.video_url;
            }
            if (errMsg.includes('amenities')) {
              delete sanitizedPayload.amenities;
            }
            if (errMsg.includes('nearby')) {
              delete sanitizedPayload.nearby;
            }

            // Retry on catalog schema with sanitized payload
            let retryResult = isValidEditingId
              ? await db.catalog('properties').update(sanitizedPayload).eq('id', editingItem.id)
              : await db.catalog('properties').insert([sanitizedPayload]);

            // Fallback 2: If catalog schema still fails or isn't exposed, try public schema
            if (retryResult.error) {
              console.warn("Retrying save on public.properties...");
              const pubResult = isValidEditingId
                ? await supabase.from('properties').update(sanitizedPayload).eq('id', editingItem.id)
                : await supabase.from('properties').insert([sanitizedPayload]);

              if (pubResult.error) {
                // Strip all optional modern columns as last resort
                const minimalPayload = {
                  title: payload.title,
                  description: payload.description,
                  price: payload.price,
                  location: payload.location,
                  bathrooms: payload.bathrooms,
                  bedrooms: payload.bedrooms,
                  area: payload.area,
                  image: payload.image,
                  type: payload.type,
                  deal_type: payload.deal_type,
                  status: payload.status,
                  featured: payload.featured || false
                };
                const lastResort = isValidEditingId
                  ? await supabase.from('properties').update(minimalPayload).eq('id', editingItem.id)
                  : await supabase.from('properties').insert([minimalPayload]);

                if (lastResort.error) throw lastResort.error;
              }
            }
            setMessage({ type: 'success', text: 'Imóvel guardado com sucesso!' });
          } else {
            // If catalog schema is inaccessible, try public schema directly
            const pubResult = isValidEditingId
              ? await supabase.from('properties').update(payload).eq('id', editingItem.id)
              : await supabase.from('properties').insert([payload]);

            if (pubResult.error) throw pubResult.error;
            setMessage({ type: 'success', text: 'Imóvel guardado com sucesso!' });
          }
        } else {
          setMessage({ type: 'success', text: 'Operação concluída com sucesso!' });
        }

        setShowModal(false);
        setEditingItem(null);
        fetchData();
        setTimeout(() => setMessage(null), 5000);
      } catch (err: any) {
        if (err.message?.includes('Lock broken') && attempts < maxAttempts) {
          attempts++;
          await new Promise(r => setTimeout(r, 800));
          return executeSave();
        }
        throw err;
      }
    };

    try {
      await executeSave();
    } catch (err: any) {
      setMessage({ type: 'error', text: 'Erro: ' + (err.message || 'Falha na rede') });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-16 max-w-[1800px] mx-auto">
      {message && (
        <div className={`fixed top-24 right-8 z-[150] p-4 rounded-2xl flex items-center gap-3 shadow-2xl animate-in slide-in-from-right-10 ${
          message.type === 'success' ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' : 'bg-rose-50 text-rose-600 border border-rose-100'
        }`}>
          {message.type === 'success' ? <CheckCircle2 size={20} /> : <AlertCircle size={20} />}
          <span className="text-sm font-bold">{message.text}</span>
        </div>
      )}

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
           <div className="w-12 h-12 bg-market-blue rounded-xl flex items-center justify-center text-white shadow-xl shadow-market-blue/20">
             <Building2 size={24} />
           </div>
           <div>
             <h1 className="text-2xl font-bold text-market-navy tracking-tight leading-none mb-1.5">Catálogo Monte</h1>
             <p className="text-[10px] text-market-slate font-bold uppercase tracking-widest">Sincronizado com a Cloud Operacional</p>
           </div>
        </div>
        <button 
          onClick={() => { 
            setShowModal(true); 
            setEditingItem(null); 
            setAiError(null);
            setGalleryInput('');
            setAmenityInput('');
            setNearbyLabel('');
            setNearbyDistance('');
            setNewProp({title:'', type:'Casa', deal_type:'Venda', price:0, location:'', bedrooms:1, bathrooms:1, area:0, description:'', image:'', gallery: [], amenities: [], nearby: [], featured: false, status: 'Disponível', video_url: '', is_active: true, is_promo: false, old_price: undefined}); 
          }} 
          className="market-button market-button-primary px-6 py-3 text-[10px] uppercase tracking-widest flex items-center gap-2"
        >
          <Plus size={16} /> Novo Imóvel
        </button>
      </div>

      {schemaNeedsSetup && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 flex items-start gap-4 text-amber-900">
          <AlertCircle className="text-amber-600 shrink-0 mt-0.5" size={20} />
          <div className="space-y-1 text-xs">
            <p className="font-bold uppercase tracking-wider">Tabela de imóveis ainda não criada no Supabase</p>
            <p className="text-amber-800">
              Execute o script <code className="font-mono bg-amber-100 px-1.5 py-0.5 rounded">schema.sql</code> no SQL Editor do projeto Supabase conectado para criar as tabelas e iniciar o cadastro de imóveis do zero.
            </p>
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex flex-col items-center justify-center py-24 gap-4">
          <Loader2 className="animate-spin text-market-blue" size={40} />
          <p className="text-[11px] font-bold text-market-slate uppercase tracking-widest animate-pulse">Sincronizando Base de Dados...</p>
        </div>
      ) : properties.length === 0 ? (
        <div className="bg-white rounded-3xl border-2 border-dashed border-slate-200 p-16 text-center space-y-4">
          <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center mx-auto text-market-blue">
            <Building2 size={32} />
          </div>
          <h3 className="text-xl font-bold text-market-navy">Catálogo pronto para começar do zero</h3>
          <p className="text-sm text-market-slate max-w-md mx-auto">
            Nenhum imóvel cadastrado no momento. Clique em "Novo Imóvel" para publicar o primeiro ativo na plataforma.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4">
          {properties.map(prop => (
            <div key={prop.id} className={`group market-card overflow-hidden transition-all hover:shadow-xl relative border border-slate-100 bg-white ${prop.is_active === false ? 'opacity-60 bg-slate-50' : ''}`}>
              <div className="h-40 relative overflow-hidden bg-slate-100 flex items-center justify-center">
                {prop.image ? (
                  <img 
                    src={formatImageUrl(prop.image)} 
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" 
                    alt={prop.title} 
                    referrerPolicy="no-referrer" 
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                ) : (
                  <div className="flex flex-col items-center gap-1 text-slate-300">
                    <ImageIcon size={28} />
                    <span className="text-[9px] font-bold uppercase tracking-widest">Sem Foto</span>
                  </div>
                )}
                <div className="absolute top-3 left-3 flex flex-col gap-1.5 z-10">
                  <div className="bg-market-navy/90 backdrop-blur-md px-2.5 py-1 rounded text-[8px] font-bold uppercase text-white shadow-sm w-fit">
                    {prop.deal_type}
                  </div>
                  {prop.is_active === false ? (
                    <div className="bg-slate-500/90 backdrop-blur-md px-2.5 py-1 rounded text-[8px] font-bold uppercase text-white shadow-sm w-fit">
                      Inativo (Oculto)
                    </div>
                  ) : (
                    <div className="bg-emerald-600/90 backdrop-blur-md px-2.5 py-1 rounded text-[8px] font-bold uppercase text-white shadow-sm w-fit">
                      Ativo
                    </div>
                  )}
                  {prop.is_promo && (
                    <div className="bg-rose-600/95 backdrop-blur-md px-2.5 py-1 rounded text-[8px] font-bold uppercase text-white shadow-sm animate-pulse flex items-center gap-1 w-fit">
                      % Promoção
                    </div>
                  )}
                  {prop.featured && (
                    <div className="bg-market-gold/90 backdrop-blur-md px-2.5 py-1 rounded text-[8px] font-bold uppercase text-white shadow-sm flex items-center gap-1 w-fit">
                      <Star size={8} fill="currentColor" /> Destaque
                    </div>
                  )}
                </div>
              </div>
              <div className="p-4">
                <div className="flex justify-between items-start mb-2">
                   <p className="text-[9px] font-bold text-market-slate uppercase tracking-widest">{prop.type}</p>
                   <div className="text-right">
                     {prop.is_promo && prop.old_price && (
                       <p className="text-[8px] line-through text-slate-400 font-medium mb-0.5">{Number(prop.old_price).toLocaleString()} MT</p>
                     )}
                     <p className="text-market-blue font-bold text-xs">{Number(prop.price).toLocaleString()} MT</p>
                   </div>
                </div>
                <h3 className="text-sm font-bold text-market-navy mb-2 truncate leading-none group-hover:text-market-blue transition-colors">{prop.title}</h3>
                
                <div className="flex items-center gap-1.5 text-[9px] text-market-slate font-medium mb-4">
                  <MapPin size={10} className="text-market-blue" /> {prop.location || 'N/D'}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-50">
                   <div className="flex items-center gap-2 text-[9px] font-bold text-slate-400">
                     <span>{prop.bedrooms} Q</span>
                     <span>{prop.area}m²</span>
                   </div>
                   <div className="flex items-center gap-1.5">
                     <button onClick={() => { setEditingItem(prop); setNewProp(prop); setAiError(null); setGalleryInput(''); setAmenityInput(''); setNearbyLabel(''); setNearbyDistance(''); setShowModal(true); }} className="p-1.5 bg-slate-50 text-slate-400 hover:text-market-blue hover:bg-market-blue/5 rounded-lg transition-all border border-slate-100"><Edit3 size={12} /></button>
                     <button onClick={() => handleDeleteProp(prop.id)} className="p-1.5 bg-slate-50 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all border border-slate-100"><Trash2 size={12} /></button>
                   </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal - Robust Management */}
      {showModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-market-navy/80 backdrop-blur-xl animate-in fade-in">
          <div className="bg-white rounded-3xl p-8 md:p-10 max-w-4xl w-full shadow-2xl relative border-t-8 border-market-blue max-h-[90vh] overflow-y-auto custom-scrollbar">
            <button onClick={() => setShowModal(false)} className="absolute top-8 right-8 p-2 text-slate-400 hover:text-market-navy bg-slate-50 rounded-xl transition-all border border-slate-100"><X size={24} /></button>
            <div className="mb-8">
              <h2 className="text-2xl font-bold text-market-navy flex items-center gap-3">
                <Camera size={28} className="text-market-blue" /> {editingItem ? 'Editar Ativo' : 'Novo Ativo Imobiliário'}
              </h2>
              <p className="text-[10px] text-market-slate font-bold uppercase mt-1 tracking-widest">Preencha todos os campos técnicos</p>
            </div>

            <form onSubmit={handleSaveProperty} className="space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="md:col-span-2 space-y-1.5">
                  <label className="text-[10px] font-bold text-market-slate uppercase tracking-widest ml-1">Título Comercial</label>
                  <input required value={newProp.title} onChange={e => setNewProp({...newProp, title: e.target.value})} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 font-medium text-sm outline-none focus:ring-2 focus:ring-market-blue/20 focus:border-market-blue transition-all" placeholder="Ex: Apartamento T3 na Polana" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-market-slate uppercase tracking-widest ml-1">Tipo de Activo</label>
                  <select value={newProp.type} onChange={e => setNewProp({...newProp, type: e.target.value as any})} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 font-medium text-sm outline-none focus:ring-2 focus:ring-market-blue/20 focus:border-market-blue transition-all">
                    <option>Casa</option><option>Apartamento</option><option>Hotel</option><option>Terreno</option><option>Guest House</option><option>Condomínio</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-market-slate uppercase tracking-widest ml-1">Finalidade</label>
                  <select value={newProp.deal_type} onChange={e => setNewProp({...newProp, deal_type: e.target.value as any})} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 font-medium text-sm outline-none focus:ring-2 focus:ring-market-blue/20 focus:border-market-blue transition-all">
                    <option value="Venda">Venda</option>
                    <option value="Aluguel">Aluguel</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-market-slate uppercase tracking-widest ml-1">
                    {newProp.is_promo ? 'Preço Promocional / Recente (MT)' : 'Preço (MT)'}
                  </label>
                  <input type="number" required value={newProp.price} onChange={e => setNewProp({...newProp, price: Number(e.target.value)})} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 font-medium text-sm outline-none focus:ring-2 focus:ring-market-blue/20 focus:border-market-blue transition-all" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-market-slate uppercase tracking-widest ml-1">Área (m²)</label>
                  <input type="number" required value={newProp.area} onChange={e => setNewProp({...newProp, area: Number(e.target.value)})} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 font-medium text-sm outline-none focus:ring-2 focus:ring-market-blue/20 focus:border-market-blue transition-all" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-market-slate uppercase tracking-widest ml-1">Endereço / Localização</label>
                  <input required value={newProp.location} onChange={e => setNewProp({...newProp, location: e.target.value})} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 font-medium text-sm outline-none focus:ring-2 focus:ring-market-blue/20 focus:border-market-blue transition-all" placeholder="Ex: Beira, Alto da Manga" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-market-slate uppercase tracking-widest ml-1">Quartos</label>
                  <input type="number" value={newProp.bedrooms} onChange={e => setNewProp({...newProp, bedrooms: Number(e.target.value)})} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 font-medium text-sm outline-none focus:ring-2 focus:ring-market-blue/20 focus:border-market-blue transition-all" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-market-slate uppercase tracking-widest ml-1">Banheiros</label>
                  <input type="number" value={newProp.bathrooms} onChange={e => setNewProp({...newProp, bathrooms: Number(e.target.value)})} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 font-medium text-sm outline-none focus:ring-2 focus:ring-market-blue/20 focus:border-market-blue transition-all" />
                </div>

                <div className="md:col-span-3">
                  <ImageUploadField 
                    label="Imagem de Destaque (Principal)"
                    value={newProp.image || ''}
                    onChange={(url) => setNewProp({...newProp, image: url})}
                    placeholder="Cole um link (Google Drive, etc) ou carregue da galeria..."
                  />
                </div>
                <div className="md:col-span-3 space-y-1.5">
                  <label className="text-[10px] font-bold text-market-slate uppercase tracking-widest ml-1">URL do Vídeo (YouTube/Vimeo) - Opcional</label>
                  <input value={newProp.video_url || ''} onChange={e => setNewProp({...newProp, video_url: e.target.value})} className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 font-medium text-sm outline-none focus:ring-2 focus:ring-market-blue/20 focus:border-market-blue transition-all" placeholder="Ex: https://youtube.com/watch?v=..." />
                </div>

                <div className="md:col-span-3 space-y-4">
                  <label className="text-[10px] font-bold text-market-navy uppercase tracking-widest ml-1">Galeria de Imagens Complementares (Álbum)</label>
                  
                  <div className="flex flex-col gap-4 bg-slate-50/50 p-4 rounded-2xl border border-slate-100">
                    <div className="flex gap-3">
                      <div className="flex-1">
                        <ImageUploadField 
                          label="Adicionar Nova Foto"
                          value={galleryInput}
                          onChange={setGalleryInput}
                          placeholder="Link da imagem..."
                        />
                      </div>
                      <button 
                        type="button" 
                        onClick={handleAddGalleryImage} 
                        disabled={!galleryInput}
                        className="self-end px-6 h-[46px] bg-market-navy text-white rounded-xl font-bold text-[10px] uppercase tracking-widest transition-all hover:bg-market-blue disabled:opacity-50"
                      >
                        Adicionar ao Álbum
                      </button>
                    </div>
                  
                    <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
                      {newProp.gallery?.map((url, i) => (
                        <div key={i} className="relative group aspect-square rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                          <img loading="lazy" src={formatImageUrl(url) || undefined} className="w-full h-full object-cover" alt="" referrerPolicy="no-referrer" />
                          <button 
                            type="button" 
                            onClick={() => handleRemoveGalleryImage(i)}
                            className="absolute inset-0 bg-rose-500/80 text-white opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="md:col-span-3 space-y-4">
                  <label className="text-[10px] font-bold text-market-navy uppercase tracking-widest ml-1">Atributos & Comodidades (Opcional — apenas o que desejar exibir)</label>
                  <div className="bg-slate-50/50 p-4 rounded-2xl border border-slate-100 space-y-3">
                    <div className="flex gap-3">
                      <input
                        value={amenityInput}
                        onChange={e => setAmenityInput(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAddAmenity(); } }}
                        className="flex-1 bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm font-medium outline-none focus:ring-2 focus:ring-market-blue/20 focus:border-market-blue"
                        placeholder="Ex: Piscina, Segurança 24h, Garagem..."
                      />
                      <button
                        type="button"
                        onClick={handleAddAmenity}
                        disabled={!amenityInput.trim()}
                        className="px-6 bg-market-navy text-white rounded-xl font-bold text-[10px] uppercase tracking-widest hover:bg-market-blue disabled:opacity-50"
                      >
                        Adicionar
                      </button>
                    </div>
                    {newProp.amenities && newProp.amenities.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {newProp.amenities.map((item, idx) => (
                          <span key={idx} className="inline-flex items-center gap-2 px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-market-navy">
                            {item}
                            <button type="button" onClick={() => handleRemoveAmenity(idx)} className="text-slate-400 hover:text-rose-500">
                              <X size={12} />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="md:col-span-3 space-y-4">
                  <label className="text-[10px] font-bold text-market-navy uppercase tracking-widest ml-1">Proximidades & Pontos de Interesse (Opcional)</label>
                  <div className="bg-slate-50/50 p-4 rounded-2xl border border-slate-100 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        value={nearbyLabel}
                        onChange={e => setNearbyLabel(e.target.value)}
                        className="bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm font-medium outline-none focus:ring-2 focus:ring-market-blue/20 focus:border-market-blue"
                        placeholder="Local (Ex: Escola Internacional)"
                      />
                      <input
                        value={nearbyDistance}
                        onChange={e => setNearbyDistance(e.target.value)}
                        className="bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm font-medium outline-none focus:ring-2 focus:ring-market-blue/20 focus:border-market-blue"
                        placeholder="Distância (Ex: 5 min)"
                      />
                      <button
                        type="button"
                        onClick={handleAddNearby}
                        disabled={!nearbyLabel.trim() || !nearbyDistance.trim()}
                        className="px-6 py-3 bg-market-navy text-white rounded-xl font-bold text-[10px] uppercase tracking-widest hover:bg-market-blue disabled:opacity-50"
                      >
                        Adicionar Ponto
                      </button>
                    </div>
                    {newProp.nearby && newProp.nearby.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {newProp.nearby.map((site, idx) => (
                          <span key={idx} className="inline-flex items-center gap-2 px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-market-navy">
                            {site.label} ({site.distance})
                            <button type="button" onClick={() => handleRemoveNearby(idx)} className="text-slate-400 hover:text-rose-500">
                              <X size={12} />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="md:col-span-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                    <label className="text-[10px] font-bold text-market-slate uppercase tracking-widest">
                      Descrição do Ativo
                    </label>
                    <button
                      type="button"
                      onClick={handleGenerateAIDescription}
                      disabled={generatingAI}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-market-blue/10 text-market-blue rounded-xl text-[10px] font-black uppercase tracking-wider hover:bg-market-blue hover:text-white transition-all disabled:opacity-50"
                    >
                      {generatingAI ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                      {generatingAI ? 'A redigir com IA...' : 'Gerar Descrição com IA'}
                    </button>
                  </div>
                  {aiError && (
                    <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                      <AlertCircle size={15} className="shrink-0" />
                      <span>{aiError}</span>
                    </div>
                  )}
                  <textarea
                    value={newProp.description}
                    onChange={e => setNewProp({...newProp, description: e.target.value})}
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-5 font-medium text-sm leading-relaxed outline-none focus:ring-2 focus:ring-market-blue/20 focus:border-market-blue transition-all h-36 resize-y"
                    placeholder="Escreva a descrição ou notas rápidas (ex: vista mar, acabamentos modernos...) e clique em «Gerar Descrição com IA» para transformar em texto comercial completo..."
                  />
                  <p className="text-[11px] text-slate-400 ml-1">
                    A Inteligência Artificial utiliza o título, localização, quartos, comodidades, proximidades e quaisquer dizeres preenchidos acima.
                  </p>
                </div>

                {/* Painel de Visibilidade e Promoção */}
                <div className="md:col-span-3 bg-slate-50/50 p-6 rounded-2xl border border-slate-150 space-y-6">
                  <h3 className="text-[11px] font-bold text-market-navy uppercase tracking-wider border-b border-slate-100 pb-2">Configurações de Visibilidade & Preço Promocional</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-market-slate uppercase tracking-widest ml-1">Estado de Visibilidade do Imóvel</label>
                      <select 
                        value={newProp.is_active === false ? 'false' : 'true'} 
                        onChange={e => setNewProp({...newProp, is_active: e.target.value === 'true'})} 
                        className="w-full bg-white border border-slate-200 rounded-xl p-4 font-medium text-sm outline-none focus:ring-2 focus:ring-market-blue/20 focus:border-market-blue transition-all cursor-pointer"
                      >
                        <option value="true">🟢 Ativo (Aparece no site para Clientes)</option>
                        <option value="false">🔴 Inativo (Ocultado dos Clientes / Rascunho)</option>
                      </select>
                    </div>

                    <div className="space-y-3">
                      <label className="text-[10px] font-bold text-market-slate uppercase tracking-widest ml-1 block">Campanha Promocional</label>
                      <label className="flex items-center gap-3 cursor-pointer group">
                        <div className={`w-12 h-6 rounded-full transition-all relative ${newProp.is_promo ? 'bg-rose-500' : 'bg-slate-200'}`}>
                           <input type="checkbox" checked={!!newProp.is_promo} onChange={e => setNewProp({...newProp, is_promo: e.target.checked})} className="hidden" />
                           <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${newProp.is_promo ? 'left-7' : 'left-1'}`}></div>
                        </div>
                        <span className="text-[10px] font-bold text-market-navy uppercase tracking-widest">Ativar Preço de Promoção</span>
                      </label>
                    </div>
                  </div>

                  {newProp.is_promo && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 animate-in fade-in slide-in-from-top-1">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-rose-600 uppercase tracking-widest ml-1 flex items-center gap-1">
                          Preço Anterior (Antes da Promoção em MT)
                        </label>
                        <input 
                          type="number" 
                          required={!!newProp.is_promo} 
                          value={newProp.old_price || ''} 
                          onChange={e => setNewProp({...newProp, old_price: e.target.value ? Number(e.target.value) : undefined})} 
                          className="w-full bg-white border border-rose-200 text-slate-500 line-through rounded-xl p-4 font-medium text-sm outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition-all font-mono" 
                          placeholder="Ex: Preço de 1200000 antes da promoção"
                        />
                      </div>
                      
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-emerald-600 uppercase tracking-widest ml-1">
                          Preço de Promoção Atual (Recente em MT)
                        </label>
                        <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-150 font-mono font-bold text-[13px] text-emerald-700">
                          {newProp.price ? Number(newProp.price).toLocaleString() : '0'} MT
                        </div>
                        <p className="text-[9px] text-slate-400 font-medium">Nota: O preço acima é definido no campo principal "Preço".</p>
                      </div>
                    </div>
                  )}
                </div>

                <div className="md:col-span-3">
                   <label className="flex items-center gap-3 cursor-pointer group">
                     <div className={`w-12 h-6 rounded-full transition-all relative ${newProp.featured ? 'bg-market-gold' : 'bg-slate-200'}`}>
                        <input type="checkbox" checked={newProp.featured} onChange={e => setNewProp({...newProp, featured: e.target.checked})} className="hidden" />
                        <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${newProp.featured ? 'left-7' : 'left-1'}`}></div>
                     </div>
                     <span className="text-[10px] font-bold text-market-navy uppercase tracking-widest">Activo em Destaque na Home</span>
                   </label>
                </div>
              </div>

              <div className="pt-8 flex gap-4 border-t border-slate-100">
                <button disabled={isSubmitting} type="submit" className="market-button market-button-primary flex-1 py-5 text-[11px] uppercase tracking-[0.2em]">
                  {isSubmitting ? <Loader2 className="animate-spin mx-auto" size={24} /> : (editingItem ? 'Actualizar Registo' : 'Confirmar Cadastro')}
                </button>
                <button type="button" onClick={() => setShowModal(false)} className="market-button market-button-outline px-10 py-5 text-[11px] uppercase tracking-[0.2em]">Descartar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default CatalogView;
