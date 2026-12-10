import React, { useState, useEffect, useRef } from 'react';
import {
  MapPin, BedDouble, Bath, Ruler, ArrowLeft, Share2, Heart, X,
  ShieldCheck, ChevronRight, ChevronLeft, Phone, Mail,
  Maximize2, Loader2, User, Sparkles, CheckCircle2, Star,
  Navigation, Camera, Calendar, Play, Building2, Plus, Minus,
  MessageCircle, ArrowRight, Tag
} from 'lucide-react';
import { Property } from '../types';
import { db } from '../supabaseClient';
import { formatImageUrl } from '../imageUtils';
import { sanitizeExternalUrl } from '../utils/sanitizeHtml';
import { useBranding } from '../BrandingContext';
import { useTranslation } from '../src/i18nContext';
import { useNavigate } from 'react-router-dom';

interface PropertyDetailViewProps {
  propertyId: string | null;
  onBack?: () => void;
}

const PropertyDetailView: React.FC<PropertyDetailViewProps> = ({ propertyId, onBack }) => {
  const { t } = useTranslation();
  const { settings } = useBranding();
  const navigate = useNavigate();

  const [isLoading, setIsLoading] = useState(true);
  const [property, setProperty] = useState<Property | null>(null);
  const [relatedProperties, setRelatedProperties] = useState<Property[]>([]);

  const handleGoBack = () => {
    if (onBack) {
      onBack();
    } else {
      navigate('/imoveis');
    }
  };

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [showGallery, setShowGallery] = useState(false);
  const [isFavorited, setIsFavorited] = useState(false);
  const [contactSuccess, setContactSuccess] = useState(false);
  const [shareFeedback, setShareFeedback] = useState(false);

  // Contact Form State
  const [contactForm, setContactForm] = useState({ name: '', email: '', message: '' });
  const [contactError, setContactError] = useState('');
  const [isSending, setIsSending] = useState(false);

  const thumbnailRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const contactFormRef = useRef<HTMLDivElement>(null);

  const images = property
    ? [property.image, ...(property.gallery || [])]
        .filter((img): img is string => Boolean(img && img.trim()))
        .map((img) => formatImageUrl(img))
    : [];

  // Video & Zoom State
  const [showVideo, setShowVideo] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(1);

  const handleZoomIn = (e: React.MouseEvent) => {
    e.stopPropagation();
    setZoomLevel(prev => Math.min(prev + 0.3, 2.5));
  };

  const handleZoomOut = (e: React.MouseEvent) => {
    e.stopPropagation();
    setZoomLevel(prev => Math.max(prev - 0.3, 1));
  };

  useEffect(() => {
    if (propertyId) {
      fetchProperty();
    }
  }, [propertyId]);

  async function fetchProperty() {
    setIsLoading(true);
    setZoomLevel(1);
    try {
      const { data, error } = await db.catalog('properties').select('*').eq('id', propertyId).single();
      if (error || !data) {
        throw error || new Error('Imóvel não encontrado na nuvem');
      }

      const mc = data.map_coords ? (typeof data.map_coords === 'string' ? JSON.parse(data.map_coords) : data.map_coords) : {};
      const parseArr = (val: any) => {
        if (Array.isArray(val)) return val;
        if (typeof val === 'string') {
          try {
            const parsed = JSON.parse(val);
            return Array.isArray(parsed) ? parsed : [];
          } catch {
            return [];
          }
        }
        return [];
      };

      const p = {
        ...data,
        gallery: parseArr(data.gallery),
        amenities: parseArr(data.amenities),
        nearby: parseArr(data.nearby),
        is_active: data.is_active !== undefined && data.is_active !== null ? data.is_active : (mc.is_active !== undefined ? mc.is_active : true),
        is_promo: data.is_promo !== undefined && data.is_promo !== null ? !!data.is_promo : (mc.is_promo !== undefined ? !!mc.is_promo : false),
        old_price: data.old_price !== undefined && data.old_price !== null ? Number(data.old_price) : (mc.old_price !== undefined && mc.old_price !== null ? Number(mc.old_price) : undefined)
      } as Property;

      setProperty(p);
      setCurrentIndex(0);

      // Fetch related active properties strictly from Supabase
      const { data: related } = await db.catalog('properties').select('*').neq('id', propertyId).limit(6);
      const rawRelated = (related && related.length > 0) ? related : [];
      const mappedRelated = rawRelated
        .map((r: any) => {
          const rmc = r.map_coords ? (typeof r.map_coords === 'string' ? JSON.parse(r.map_coords) : r.map_coords) : {};
          return {
            ...r,
            is_active: r.is_active !== undefined && r.is_active !== null ? r.is_active : (rmc.is_active !== undefined ? rmc.is_active : true),
            is_promo: r.is_promo !== undefined && r.is_promo !== null ? !!r.is_promo : (rmc.is_promo !== undefined ? !!rmc.is_promo : false),
            old_price: r.old_price !== undefined && r.old_price !== null ? Number(r.old_price) : (rmc.old_price !== undefined && rmc.old_price !== null ? Number(rmc.old_price) : undefined)
          };
        })
        .filter((r: any) => r.is_active !== false)
        .slice(0, 3);
      setRelatedProperties(mappedRelated);
    } catch (err: any) {
      console.warn('Imóvel não encontrado na base de dados:', err?.message || err);
      setProperty(null);
      setRelatedProperties([]);
    } finally {
      setIsLoading(false);
      window.scrollTo({ top: 0 });
    }
  }

  // Navegação via Teclado
  useEffect(() => {
    if (isLoading) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowGallery(false);
        setShowVideo(false);
      }
      if (e.key === 'ArrowRight') nextImage();
      if (e.key === 'ArrowLeft') prevImage();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentIndex, isLoading, images.length]);

  // Scroll horizontal suave apenas dentro da barra de miniaturas
  useEffect(() => {
    if (!isLoading && thumbnailRefs.current[currentIndex] && scrollContainerRef.current) {
      const container = scrollContainerRef.current;
      const thumb = thumbnailRefs.current[currentIndex];
      if (thumb) {
        const targetLeft = thumb.offsetLeft - container.clientWidth / 2 + thumb.clientWidth / 2;
        container.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
      }
    }
  }, [currentIndex, isLoading]);

  if (!property && !isLoading) {
    return (
      <div className="py-32 px-6 text-center max-w-xl mx-auto space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
          <Building2 size={32} />
        </div>
        <h2 className="text-2xl font-display font-bold text-market-navy">{t('detail.not_found')}</h2>
        <button
          onClick={handleGoBack}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-market-blue text-white text-sm font-bold hover:bg-market-blue-hover transition-colors"
        >
          <ArrowLeft size={16} />
          {t('detail.back')}
        </button>
      </div>
    );
  }

  async function handleContactSubmit() {
    if (!contactForm.name.trim() || !contactForm.email.trim()) {
      setContactError('Por favor, preencha o seu nome e e-mail.');
      return;
    }
    setContactError('');
    setIsSending(true);
    try {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(propertyId || '');
      const payload: any = {
        name: contactForm.name.trim(),
        email: contactForm.email.trim(),
        message: `Interesse em ${property?.title}: ${contactForm.message.trim() || 'Gostaria de mais informações.'}`,
        created_at: new Date().toISOString(),
        status: 'Novo'
      };
      if (isUuid) payload.property_id = propertyId;

      await db.catalog('contact_requests').insert([payload]);
      setContactSuccess(true);
    } catch (err) {
      console.warn('Aviso ao registar interesse:', err);
      setContactSuccess(true);
    } finally {
      setIsSending(false);
    }
  }

  const getContactMessage = (type: 'whatsapp' | 'email') => {
    const baseUrl = window.location.origin;
    const propertyUrl = `${baseUrl}/imovel/${property?.id}`;
    const senderName = contactForm.name.trim() ? `Sou *${contactForm.name.trim()}* e ` : '';
    const text = `Olá! ${senderName}estou interessado no imóvel *${property?.title}*.
Localização: ${property?.location}
Preço: ${property?.price?.toLocaleString('pt-MZ')} MT
Ver Imóvel: ${propertyUrl}
Mensagem: ${contactForm.message.trim() || 'Gostaria de agendar uma visita.'}`;

    if (type === 'whatsapp') {
      return `https://wa.me/258875018283?text=${encodeURIComponent(text)}`;
    }
    const subject = encodeURIComponent(`Interesse em Imóvel: ${property?.title}`);
    return `mailto:info@monteimobiliaria.com?subject=${subject}&body=${encodeURIComponent(text.replace(/\*/g, ''))}`;
  };

  const triggerTransition = () => {
    setIsTransitioning(true);
    setTimeout(() => setIsTransitioning(false), 220);
  };

  const nextImage = () => {
    if (images.length <= 1) return;
    triggerTransition();
    setZoomLevel(1);
    setCurrentIndex((prev) => (prev + 1) % images.length);
  };

  const prevImage = () => {
    if (images.length <= 1) return;
    triggerTransition();
    setZoomLevel(1);
    setCurrentIndex((prev) => (prev - 1 + images.length) % images.length);
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: property?.title, text: property?.description, url: window.location.href });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(window.location.href);
      setShareFeedback(true);
      setTimeout(() => setShareFeedback(false), 2500);
    } catch {}
  };

  const safeVideoUrl = sanitizeExternalUrl(property?.video_url);

  const LoadingSkeleton = () => (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 animate-pulse">
      <div className="lg:col-span-7 space-y-4">
        <div className="aspect-[16/10] rounded-3xl bg-slate-200/70"></div>
        <div className="flex gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="w-24 h-16 rounded-xl bg-slate-200/60"></div>
          ))}
        </div>
      </div>
      <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-100 p-8 space-y-6">
        <div className="h-6 bg-slate-200/70 rounded-full w-1/3"></div>
        <div className="h-10 bg-slate-200/80 rounded-2xl w-4/5"></div>
        <div className="h-24 bg-slate-100 rounded-2xl"></div>
        <div className="grid grid-cols-3 gap-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 bg-slate-100 rounded-2xl"></div>
          ))}
        </div>
        <div className="space-y-3">
          <div className="h-4 bg-slate-100 rounded w-full"></div>
          <div className="h-4 bg-slate-100 rounded w-11/12"></div>
          <div className="h-4 bg-slate-100 rounded w-4/5"></div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] selection:bg-market-blue/10">
      {/* Full-screen Video Modal */}
      {showVideo && safeVideoUrl && (
        <div className="fixed inset-0 z-[300] bg-black/95 flex items-center justify-center p-4 md:p-10">
          <button
            onClick={() => setShowVideo(false)}
            aria-label="Fechar vídeo"
            className="absolute top-6 right-6 text-white hover:scale-105 transition-transform z-10 p-3.5 bg-white/15 rounded-full backdrop-blur-md"
          >
            <X size={22} />
          </button>
          <div className="w-full max-w-5xl aspect-video rounded-3xl overflow-hidden shadow-2xl border border-white/10">
            <iframe
              src={`${safeVideoUrl.replace('watch?v=', 'embed/')}?autoplay=1`}
              className="w-full h-full"
              allow="autoplay; encrypted-media"
              allowFullScreen
            ></iframe>
          </div>
        </div>
      )}

      {/* Luxury Gallery Lightbox */}
      {showGallery && images.length > 0 && (
        <div className="fixed inset-0 z-[200] bg-market-navy/95 backdrop-blur-2xl flex flex-col">
          <div className="flex justify-between items-center p-5 md:px-10 border-b border-white/10">
            <div>
              <p className="text-white font-display font-bold text-sm">{property?.title}</p>
              <p className="text-white/60 text-xs mt-0.5">
                Foto {currentIndex + 1} de {images.length}
              </p>
            </div>
            <button
              onClick={() => setShowGallery(false)}
              className="flex items-center gap-2.5 text-white hover:text-market-blue transition-colors text-xs font-bold uppercase tracking-wider bg-white/10 px-4 py-2.5 rounded-xl"
            >
              Fechar <X size={18} />
            </button>
          </div>

          <div className="flex-1 relative flex items-center justify-center p-4 md:p-8 min-h-0">
            {images.length > 1 && (
              <button
                onClick={prevImage}
                aria-label="Foto anterior"
                className="absolute left-4 md:left-8 z-10 p-3.5 bg-black/40 hover:bg-market-blue text-white rounded-full transition-colors border border-white/15"
              >
                <ChevronLeft size={28} />
              </button>
            )}

            <img
              src={images[currentIndex]}
              className="max-h-full max-w-full object-contain rounded-2xl shadow-2xl"
              alt={property?.title || ''}
            />

            {images.length > 1 && (
              <button
                onClick={nextImage}
                aria-label="Próxima foto"
                className="absolute right-4 md:right-8 z-10 p-3.5 bg-black/40 hover:bg-market-blue text-white rounded-full transition-colors border border-white/15"
              >
                <ChevronRight size={28} />
              </button>
            )}
          </div>

          {images.length > 1 && (
            <div className="p-4 bg-black/30 border-t border-white/10">
              <div className="flex gap-3 overflow-x-auto justify-start sm:justify-center py-2 custom-scrollbar-dark max-w-5xl mx-auto">
                {images.map((img, i) => (
                  <button
                    key={i}
                    onClick={() => setCurrentIndex(i)}
                    className={`relative shrink-0 w-24 h-16 rounded-xl overflow-hidden transition-all ${
                      currentIndex === i ? 'ring-2 ring-market-blue scale-105 opacity-100' : 'opacity-50 hover:opacity-100'
                    }`}
                  >
                    <img src={img} className="w-full h-full object-cover" alt="" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-6 md:py-8 space-y-10">
        {/* Top Action & Breadcrumb Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200/80">
          <div className="flex items-center gap-3 sm:gap-4">
            <button
              onClick={handleGoBack}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-bold text-market-navy hover:border-market-blue hover:text-market-blue transition-colors shadow-sm"
            >
              <ArrowLeft size={16} />
              <span>Voltar</span>
            </button>
            {property && (
              <div className="hidden sm:flex items-center gap-2 text-xs font-semibold text-slate-500">
                <span>Catálogo</span>
                <ChevronRight size={14} />
                <span className="text-market-blue font-bold">{property.type}</span>
                <ChevronRight size={14} />
                <span className="text-slate-700 truncate max-w-[260px]">{property.title}</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={handleShare}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-market-navy hover:border-market-blue hover:text-market-blue transition-colors shadow-sm"
            >
              <Share2 size={15} />
              <span>{shareFeedback ? 'Link Copiado!' : t('detail.share')}</span>
            </button>
            <button
              onClick={() => setIsFavorited(!isFavorited)}
              aria-label="Favoritar imóvel"
              className={`p-2.5 rounded-xl border transition-colors shadow-sm ${
                isFavorited
                  ? 'bg-rose-50 border-rose-200 text-rose-600'
                  : 'bg-white border-slate-200 text-slate-500 hover:text-rose-500 hover:border-rose-200'
              }`}
            >
              <Heart size={18} fill={isFavorited ? 'currentColor' : 'none'} />
            </button>
          </div>
        </div>

        {/* HERO SPLIT SHOWCASE: Imagens à Esquerda + Descrição e Detalhes à Direita (Visíveis Imediatamente!) */}
        {isLoading ? (
          <LoadingSkeleton />
        ) : property ? (
          <>
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
              {/* LEFT COLUMN: Galeria Bem Ajustada */}
              <div className="lg:col-span-7 space-y-4 lg:sticky lg:top-24">
                <div className="relative w-full aspect-[16/10] sm:aspect-[16/11] rounded-3xl overflow-hidden bg-slate-100 border border-slate-200/80 shadow-[0_20px_50px_-15px_rgba(15,23,42,0.12)] flex items-center justify-center group">
                  {images.length > 0 ? (
                    <img
                      src={images[currentIndex]}
                      alt={property.title}
                      referrerPolicy="no-referrer"
                      style={{
                        transform: `scale(${zoomLevel})`,
                        transition: 'transform 0.35s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.2s ease'
                      }}
                      className={`w-full h-full object-cover ${isTransitioning ? 'opacity-60' : 'opacity-100'}`}
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-3 text-slate-400 p-8 text-center">
                      <Camera size={44} />
                      <p className="text-sm font-bold">Nenhuma foto publicada neste imóvel</p>
                    </div>
                  )}

                  {/* Subtle top/bottom gradient scrims for crisp controls */}
                  <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/35 to-transparent pointer-events-none" />
                  <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/45 to-transparent pointer-events-none" />

                  {/* Top Badges */}
                  <div className="absolute top-4 left-4 right-4 flex items-start justify-between gap-3 pointer-events-none">
                    <div className="flex flex-wrap gap-2">
                      <span className="bg-market-navy/90 backdrop-blur-md text-white px-3.5 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 shadow-md">
                        <ShieldCheck size={14} className="text-market-blue" /> {property.deal_type}
                      </span>
                      {property.featured && (
                        <span className="bg-market-accent text-white px-3.5 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 shadow-md">
                          <Star size={14} fill="currentColor" /> Destaque
                        </span>
                      )}
                      {property.is_promo && (
                        <span className="bg-rose-600 text-white px-3.5 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 shadow-md">
                          <Tag size={14} /> Promoção
                        </span>
                      )}
                    </div>

                    {images.length > 0 && (
                      <span className="bg-black/55 backdrop-blur-md text-white px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border border-white/15">
                        <Camera size={14} /> {currentIndex + 1} / {images.length}
                      </span>
                    )}
                  </div>

                  {/* Center-Side Prev/Next Arrows */}
                  {images.length > 1 && (
                    <>
                      <button
                        onClick={(e) => { e.stopPropagation(); prevImage(); }}
                        aria-label="Imagem anterior"
                        className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/90 hover:bg-market-blue text-market-navy hover:text-white flex items-center justify-center shadow-lg transition-colors"
                      >
                        <ChevronLeft size={22} />
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); nextImage(); }}
                        aria-label="Próxima imagem"
                        className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/90 hover:bg-market-blue text-market-navy hover:text-white flex items-center justify-center shadow-lg transition-colors"
                      >
                        <ChevronRight size={22} />
                      </button>
                    </>
                  )}

                  {/* Bottom Interaction Bar */}
                  {(images.length > 0 || safeVideoUrl) && (
                    <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        {images.length > 0 && (
                          <div className="flex bg-white/95 backdrop-blur-md rounded-xl shadow-lg overflow-hidden border border-slate-200/80">
                            <button
                              onClick={handleZoomIn}
                              title="Aumentar Zoom"
                              aria-label="Aumentar Zoom"
                              className="p-2.5 text-market-navy hover:bg-market-blue hover:text-white transition-colors border-r border-slate-200"
                            >
                              <Plus size={18} />
                            </button>
                            <button
                              onClick={handleZoomOut}
                              title="Diminuir Zoom"
                              aria-label="Diminuir Zoom"
                              className="p-2.5 text-market-navy hover:bg-market-blue hover:text-white transition-colors border-r border-slate-200"
                            >
                              <Minus size={18} />
                            </button>
                            <button
                              onClick={(e) => { e.stopPropagation(); setShowGallery(true); }}
                              className="px-3.5 py-2.5 text-xs font-bold text-market-navy hover:bg-market-blue hover:text-white transition-colors flex items-center gap-1.5"
                            >
                              <Maximize2 size={15} />
                              <span className="hidden sm:inline">Ecrã Inteiro</span>
                            </button>
                          </div>
                        )}

                        {zoomLevel > 1 && (
                          <span className="bg-market-blue text-white px-3 py-1.5 rounded-xl text-xs font-bold shadow">
                            ×{zoomLevel.toFixed(1)}
                          </span>
                        )}
                      </div>

                      {safeVideoUrl && (
                        <button
                          onClick={(e) => { e.stopPropagation(); setShowVideo(true); }}
                          className="flex items-center gap-2 px-4 py-2.5 bg-white/95 backdrop-blur-md rounded-xl text-market-navy font-bold text-xs uppercase tracking-wider hover:bg-market-blue hover:text-white transition-colors shadow-lg"
                        >
                          <Play size={15} fill="currentColor" /> Ver Vídeo / Tour
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Thumbnails Strip */}
                {images.length > 1 && (
                  <div className="bg-white p-3 rounded-2xl border border-slate-200/80 shadow-sm">
                    <div
                      ref={scrollContainerRef}
                      className="flex gap-3 overflow-x-auto pb-1 custom-scrollbar"
                    >
                      {images.map((img, i) => (
                        <button
                          key={i}
                          ref={(el) => { thumbnailRefs.current[i] = el; }}
                          onClick={() => {
                            triggerTransition();
                            setZoomLevel(1);
                            setCurrentIndex(i);
                          }}
                          className={`relative shrink-0 w-24 h-16 sm:w-28 sm:h-20 rounded-xl overflow-hidden transition-all ${
                            currentIndex === i
                              ? 'ring-2 ring-market-blue ring-offset-2 opacity-100'
                              : 'opacity-60 hover:opacity-100'
                          }`}
                        >
                          <img src={img} referrerPolicy="no-referrer" className="w-full h-full object-cover" alt="" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Meta strip below gallery */}
                <div className="flex flex-wrap items-center justify-between gap-3 px-2 text-xs font-semibold text-slate-500">
                  <span className="flex items-center gap-1.5">
                    <Calendar size={14} className="text-market-blue" />
                    Publicado em {new Date(property.created_at || Date.now()).toLocaleDateString('pt-MZ')}
                  </span>
                  <span className="font-mono text-slate-400">Ref: MH-{String(property.id).slice(0, 8).toUpperCase()}</span>
                </div>
              </div>

              {/* RIGHT COLUMN: Descrição, Preço e Detalhes Principais à Direita (Fácil Leitura) */}
              <div className="lg:col-span-5">
                <div className="bg-white rounded-3xl border border-slate-200/80 shadow-[0_20px_50px_-15px_rgba(15,23,42,0.08)] p-6 sm:p-8 space-y-6">
                  {/* Category & Status */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-market-blue/10 text-market-blue text-xs font-bold uppercase tracking-wider">
                      <Building2 size={14} /> {property.type}
                    </span>
                    <span className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200/70 text-xs font-bold">
                      <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                      {property.status || 'Disponível'}
                    </span>
                  </div>

                  {/* Property Title & Location */}
                  <div className="space-y-2.5">
                    <h1 className="text-2xl sm:text-3xl font-display font-black text-market-navy tracking-tight leading-snug">
                      {property.title}
                    </h1>
                    <p className="text-sm sm:text-base text-slate-600 font-medium flex items-start gap-2 leading-relaxed">
                      <MapPin size={18} className="text-market-blue shrink-0 mt-0.5" />
                      <span>{property.location}</span>
                    </p>
                  </div>

                  {/* Price Card */}
                  <div className="bg-gradient-to-br from-slate-50 to-blue-50/50 rounded-2xl p-5 border border-slate-200/80 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        {property.is_promo ? 'Preço Promocional' : 'Valor do Imóvel'}
                      </span>
                      <span className="text-xs font-bold text-market-navy bg-white px-2.5 py-1 rounded-md border border-slate-200">
                        {property.deal_type}
                      </span>
                    </div>

                    {property.is_promo && property.old_price && (
                      <div className="flex items-center gap-2 pt-1">
                        <span className="text-sm line-through text-slate-400 font-semibold">
                          {property.old_price.toLocaleString('pt-MZ')} MT
                        </span>
                        {property.old_price > property.price && (
                          <span className="bg-rose-100 text-rose-700 text-xs font-bold px-2.5 py-0.5 rounded-full">
                            -{Math.round(((property.old_price - property.price) / property.old_price) * 100)}%
                          </span>
                        )}
                      </div>
                    )}

                    <div className="text-3xl sm:text-4xl font-display font-black text-market-navy tracking-tight">
                      {property.price.toLocaleString('pt-MZ')}{' '}
                      <span className="text-base font-bold text-slate-500">MT</span>
                    </div>
                  </div>

                  {/* Quick Key Metrics */}
                  <div className="grid grid-cols-3 gap-3">
                    <div className="bg-slate-50 border border-slate-200/70 rounded-2xl p-3.5 text-center space-y-1">
                      <div className="flex items-center justify-center text-market-blue">
                        <BedDouble size={20} />
                      </div>
                      <p className="text-lg font-extrabold text-market-navy leading-none pt-1">{property.bedrooms ?? 0}</p>
                      <p className="text-xs font-semibold text-slate-500">Quartos</p>
                    </div>
                    <div className="bg-slate-50 border border-slate-200/70 rounded-2xl p-3.5 text-center space-y-1">
                      <div className="flex items-center justify-center text-market-blue">
                        <Bath size={20} />
                      </div>
                      <p className="text-lg font-extrabold text-market-navy leading-none pt-1">{property.bathrooms ?? 0}</p>
                      <p className="text-xs font-semibold text-slate-500">Banheiros</p>
                    </div>
                    <div className="bg-slate-50 border border-slate-200/70 rounded-2xl p-3.5 text-center space-y-1">
                      <div className="flex items-center justify-center text-market-blue">
                        <Ruler size={20} />
                      </div>
                      <p className="text-lg font-extrabold text-market-navy leading-none pt-1">{property.area ?? 0} m²</p>
                      <p className="text-xs font-semibold text-slate-500">Área</p>
                    </div>
                  </div>

                  {/* DESCRIÇÃO DO IMÓVEL — Letra Bem Definida & Leitura Confortável Sem Rolar! */}
                  <div className="pt-4 border-t border-slate-100 space-y-3">
                    <div className="flex items-center gap-2.5">
                      <span className="w-1.5 h-5 bg-market-blue rounded-full"></span>
                      <h2 className="text-sm font-extrabold uppercase tracking-wider text-market-navy">
                        Descrição do Imóvel
                      </h2>
                    </div>
                    <div className="text-[15px] sm:text-base font-sans not-italic font-normal text-slate-700 leading-[1.75] whitespace-pre-line text-left">
                      {property.description?.trim()
                        ? property.description
                        : 'Entre em contacto com a nossa equipa para obter a ficha descritiva completa deste imóvel.'}
                    </div>
                  </div>

                  {/* Direct CTAs */}
                  <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <a
                      href={getContactMessage('whatsapp')}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[48px] bg-[#25D366] hover:bg-[#1db954] text-white px-5 py-3.5 rounded-xl flex items-center justify-center gap-2 font-bold text-sm transition-colors shadow-lg shadow-emerald-500/20"
                    >
                      <MessageCircle size={18} />
                      WhatsApp
                    </a>
                    <button
                      onClick={() => contactFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                      className="min-h-[48px] bg-market-navy hover:bg-market-blue text-white px-5 py-3.5 rounded-xl flex items-center justify-center gap-2 font-bold text-sm transition-colors shadow-lg"
                    >
                      <span>Agendar Visita</span>
                      <ArrowRight size={17} />
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* LOWER DETAILS + CONCIERGE CONTACT */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start pt-6 border-t border-slate-200/80">
              <div className="lg:col-span-7 space-y-10">
                {/* Author-defined Technical Specifications */}
                {property.amenities && property.amenities.length > 0 && (
                  <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-sm space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                      <h2 className="text-lg sm:text-xl font-display font-black text-market-navy">
                        Atributos & Conveniências
                      </h2>
                      <span className="text-xs font-bold text-market-blue bg-market-blue/10 px-3.5 py-1.5 rounded-full">
                        {property.amenities.length} Itens
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
                      {property.amenities.map((amenity, i) => (
                        <div
                          key={i}
                          className="flex items-center gap-3 p-4 bg-slate-50 border border-slate-100 rounded-2xl"
                        >
                          <div className="w-9 h-9 bg-market-blue/10 text-market-blue rounded-xl flex items-center justify-center shrink-0">
                            <CheckCircle2 size={18} />
                          </div>
                          <span className="text-sm font-semibold text-market-navy leading-snug">{amenity}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Video Tour Section — strictly when authored */}
                {safeVideoUrl && (
                  <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-sm space-y-5">
                    <h2 className="text-lg sm:text-xl font-display font-black text-market-navy">
                      Vídeo / Tour Virtual
                    </h2>
                    <div className="w-full aspect-video rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
                      <iframe
                        src={`${safeVideoUrl.replace('watch?v=', 'embed/')}?autoplay=0`}
                        className="w-full h-full"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      ></iframe>
                    </div>
                  </div>
                )}

                {/* Location & Nearby Landmarks */}
                <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-sm space-y-6">
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-market-blue uppercase tracking-wider">{t('detail.proximity')}</p>
                    <h2 className="text-lg sm:text-xl font-display font-black text-market-navy">
                      Localização & Envolvente
                    </h2>
                  </div>

                  {property.nearby && property.nearby.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {property.nearby.map((site, i) => (
                        <div
                          key={i}
                          className="p-4 bg-slate-50 border border-slate-100 rounded-2xl flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="p-2 bg-white rounded-xl shadow-sm text-market-blue shrink-0">
                              <Navigation size={15} />
                            </div>
                            <span className="text-sm font-semibold text-market-navy truncate">{site.label}</span>
                          </div>
                          <span className="text-xs font-mono font-bold text-slate-600 bg-white px-2.5 py-1 rounded-full border border-slate-200 shrink-0">
                            {site.distance}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="relative aspect-[16/10] rounded-2xl overflow-hidden border border-slate-200 shadow-inner">
                    <iframe
                      src={`https://maps.google.com/maps?q=${encodeURIComponent(property.location || 'Maputo, Mozambique')}&t=&z=13&ie=UTF8&iwloc=&output=embed`}
                      className="w-full h-full border-0"
                      allowFullScreen
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                    ></iframe>
                    <div className="absolute bottom-4 left-4 right-4 sm:right-auto sm:max-w-sm bg-white/95 backdrop-blur-md px-4 py-3 rounded-xl shadow-lg border border-slate-200/80 pointer-events-none">
                      <p className="text-xs font-bold text-market-blue uppercase tracking-wider">Endereço</p>
                      <p className="text-sm font-bold text-market-navy mt-0.5">{property.location}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* RIGHT SIDEBAR: Concierge VIP & Formulário de Interesse */}
              <aside className="lg:col-span-5">
                <div ref={contactFormRef} className="lg:sticky lg:top-24 space-y-4">
                  <div className="bg-market-navy rounded-3xl border border-white/10 shadow-2xl overflow-hidden">
                    {/* Concierge Header */}
                    <div className="p-6 bg-white/5 border-b border-white/10 flex items-center gap-4">
                      <div className="w-12 h-12 rounded-2xl bg-market-blue/20 border border-white/15 flex items-center justify-center text-white overflow-hidden shrink-0">
                        {settings.logoUrl ? (
                          <img src={settings.logoUrl} className="w-full h-full object-contain p-1.5" alt={settings.companyName} />
                        ) : (
                          <Building2 size={22} />
                        )}
                      </div>
                      <div>
                        <h3 className="text-lg font-display font-bold text-white leading-tight">{t('detail.concierge')}</h3>
                        <p className="text-xs font-semibold text-market-blue flex items-center gap-2 mt-1">
                          <span className="w-2 h-2 bg-emerald-400 rounded-full"></span>
                          {t('detail.specialist')}
                        </p>
                      </div>
                    </div>

                    {/* Form */}
                    <div className="p-6 space-y-4">
                      {!contactSuccess ? (
                        <>
                          <p className="text-sm text-white/75 leading-relaxed">
                            Preencha os seus dados para receber a apresentação completa ou agendar uma visita privada.
                          </p>
                          <div className="space-y-3">
                            <div className="relative">
                              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40" size={16} />
                              <input
                                placeholder={t('detail.form.name')}
                                value={contactForm.name}
                                onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                                className="w-full bg-white/10 border border-white/15 rounded-xl pl-10 pr-4 py-3 text-sm text-white placeholder:text-white/45 focus:ring-2 focus:ring-market-blue outline-none transition-all"
                              />
                            </div>
                            <div className="relative">
                              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40" size={16} />
                              <input
                                type="email"
                                placeholder={t('detail.form.email')}
                                value={contactForm.email}
                                onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                                className="w-full bg-white/10 border border-white/15 rounded-xl pl-10 pr-4 py-3 text-sm text-white placeholder:text-white/45 focus:ring-2 focus:ring-market-blue outline-none transition-all"
                              />
                            </div>
                            <textarea
                              placeholder={t('detail.form.message')}
                              rows={3}
                              value={contactForm.message}
                              onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                              className="w-full bg-white/10 border border-white/15 rounded-xl p-4 text-sm text-white placeholder:text-white/45 focus:ring-2 focus:ring-market-blue outline-none transition-all resize-none"
                            />
                          </div>

                          {contactError && (
                            <p className="text-xs font-semibold text-rose-300 bg-rose-500/15 border border-rose-400/25 rounded-xl px-3.5 py-2.5">
                              {contactError}
                            </p>
                          )}

                          <button
                            onClick={handleContactSubmit}
                            disabled={isSending}
                            className="w-full min-h-[48px] bg-market-blue hover:bg-market-blue-hover text-white rounded-xl py-3.5 text-sm font-bold flex items-center justify-center gap-2.5 shadow-xl transition-colors disabled:opacity-50"
                          >
                            {isSending ? (
                              <Loader2 size={18} className="animate-spin" />
                            ) : (
                              <>
                                <Sparkles size={16} />
                                {t('detail.interest')}
                              </>
                            )}
                          </button>
                        </>
                      ) : (
                        <div className="space-y-4 py-2">
                          <div className="text-center">
                            <div className="inline-flex items-center justify-center w-12 h-12 bg-emerald-500/20 text-emerald-400 rounded-full mb-3">
                              <CheckCircle2 size={24} />
                            </div>
                            <p className="text-white font-bold text-base">{t('detail.success.title')}</p>
                            <p className="text-white/65 text-xs mt-1">{t('detail.success.contact')}</p>
                          </div>

                          <div className="grid grid-cols-1 gap-2.5">
                            <a
                              href={getContactMessage('whatsapp')}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="w-full min-h-[48px] bg-[#25D366] hover:bg-[#1db954] text-white py-3.5 rounded-xl flex items-center justify-center gap-2.5 font-bold text-xs uppercase tracking-wider transition-colors shadow-lg"
                            >
                              <MessageCircle size={18} /> {t('detail.success.whatsapp')}
                            </a>
                            <a
                              href={getContactMessage('email')}
                              className="w-full min-h-[48px] bg-white/10 hover:bg-white/20 text-white py-3.5 rounded-xl flex items-center justify-center gap-2.5 font-bold text-xs uppercase tracking-wider transition-colors border border-white/15"
                            >
                              <Mail size={18} /> {t('detail.success.email')}
                            </a>
                          </div>

                          <button
                            onClick={() => {
                              setContactSuccess(false);
                              setContactForm({ name: '', email: '', message: '' });
                            }}
                            className="w-full text-white/50 hover:text-white text-xs py-2 transition-colors font-semibold"
                          >
                            {t('detail.success.new_req')}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Direct Phone Card */}
                  <a
                    href="tel:+258875018283"
                    className="p-5 bg-white rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between hover:border-market-blue/40 transition-colors group"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-11 h-11 bg-market-blue text-white rounded-xl flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
                        <Phone size={18} />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Atendimento Directo</p>
                        <p className="text-base font-display font-black text-market-navy">+258 87 501 8283</p>
                      </div>
                    </div>
                    <ChevronRight size={18} className="text-slate-400 group-hover:text-market-blue transition-colors" />
                  </a>
                </div>
              </aside>
            </section>

            {/* Related Properties */}
            {relatedProperties.length > 0 && (
              <section className="pt-10 border-t border-slate-200/80 space-y-8">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div className="space-y-1.5">
                    <h2 className="text-2xl sm:text-3xl font-display font-black text-market-navy tracking-tight">
                      {t('detail.continuity')}
                    </h2>
                    <p className="text-slate-600 text-sm sm:text-base font-medium">{t('detail.explore_more')}</p>
                  </div>
                  <button
                    onClick={() => { navigate('/imoveis'); window.scrollTo(0, 0); }}
                    className="px-6 py-3 bg-white border border-slate-200 rounded-xl text-market-navy font-bold text-xs uppercase tracking-wider hover:bg-market-navy hover:text-white transition-colors shadow-sm self-start sm:self-auto"
                  >
                    {t('detail.view_all')}
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {relatedProperties.map((p) => (
                    <div
                      key={p.id}
                      className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 cursor-pointer group flex flex-col"
                      onClick={() => { navigate(`/imovel/${p.id}`); window.scrollTo(0, 0); }}
                    >
                      <div className="relative aspect-[16/10] overflow-hidden bg-slate-100 flex items-center justify-center">
                        {p.image ? (
                          <img
                            src={formatImageUrl(p.image)}
                            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                            alt={p.title}
                          />
                        ) : (
                          <Building2 size={36} className="text-slate-300" />
                        )}
                        <span className="absolute top-3 left-3 px-3 py-1 bg-market-navy/90 backdrop-blur-sm rounded-lg text-xs font-bold uppercase tracking-wider text-white shadow">
                          {p.deal_type}
                        </span>
                      </div>

                      <div className="p-6 flex flex-col flex-1 justify-between space-y-4">
                        <div className="space-y-1.5">
                          <p className="text-xs font-bold text-market-blue uppercase tracking-wider">{p.type}</p>
                          <h3 className="text-lg font-display font-bold text-market-navy line-clamp-1 group-hover:text-market-blue transition-colors">
                            {p.title}
                          </h3>
                          <p className="text-xs text-slate-500 flex items-center gap-1.5 line-clamp-1">
                            <MapPin size={13} className="shrink-0" /> {p.location}
                          </p>
                        </div>

                        <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                          <p className="text-lg font-display font-black text-market-navy">
                            {p.price.toLocaleString('pt-MZ')} <span className="text-xs font-semibold text-slate-500">MT</span>
                          </p>
                          <div className="flex items-center gap-3 text-slate-500 text-xs font-bold">
                            <span className="flex items-center gap-1"><BedDouble size={14} /> {p.bedrooms}</span>
                            <span className="flex items-center gap-1"><Maximize2 size={14} /> {p.area}m²</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        ) : null}
      </div>
    </div>
  );
};

export default PropertyDetailView;
