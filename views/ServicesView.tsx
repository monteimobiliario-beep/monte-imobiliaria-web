
import React, { useState, useEffect } from 'react';
import * as LucideIcons from 'lucide-react';
import { db } from '../supabaseClient';
import { RealEstateService, Partner } from '../types';
import { useTranslation } from '../src/i18nContext';

interface ServiceDetail extends RealEstateService {
  longDescription?: string;
  benefits?: string[];
}

const ServicesView: React.FC = () => {
  const { t } = useTranslation();
  const [services, setServices] = useState<ServiceDetail[]>([]);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedService, setSelectedService] = useState<ServiceDetail | null>(null);

  useEffect(() => {
    fetchServices();
  }, []);

  async function fetchServices() {
    setLoading(true);
    try {
      const [servicesRes, partnersRes] = await Promise.all([
        db.catalog('real_estate_services').select('*').order('title'),
        db.catalog('partners').select('*').order('name')
      ]);

      if (!servicesRes.error && servicesRes.data) {
        setServices(servicesRes.data);
      } else {
        setServices([]);
      }

      if (!partnersRes.error && partnersRes.data) {
        setPartners(partnersRes.data);
      } else {
        setPartners([]);
      }
    } catch (err: any) {
      console.warn("Aviso ao carregar serviços da nuvem:", err?.message || err);
      setServices([]);
      setPartners([]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="animate-in fade-in duration-1000">
      {/* Hero Section - Compact & Professional */}
      <section className="w-full relative h-[250px] md:h-[300px] flex items-center justify-center overflow-hidden bg-market-navy">
        <div className="absolute inset-0 z-0">
          <img 
            src="https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&q=80&w=1600" 
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-20" 
            alt="Monte Imobiliária Engineering" 
          />
          <div className="absolute inset-0 bg-gradient-to-b from-market-navy/80 via-market-navy/40 to-market-navy/95"></div>
        </div>

        <div className="relative z-10 w-full max-w-7xl px-6 text-center">
          <div className="inline-flex items-center gap-2 bg-market-blue/10 backdrop-blur-md border border-white/5 px-4 py-1.5 rounded-full text-market-blue text-[9px] font-bold uppercase tracking-[0.4em] mb-4">
            <LucideIcons.Settings size={12} /> {t('services.hero.tag')}
          </div>
          <h1 className="text-2xl md:text-4xl font-display font-black text-white tracking-tight">
            {t('services.hero.title')}
          </h1>
          <p className="text-white/30 text-xs md:text-sm max-w-lg mx-auto mt-4 font-medium italic">
            {t('services.hero.subtitle')}
          </p>
        </div>
      </section>

      {/* Services Grid - Modern Cards */}
      <section className="py-20 px-4 md:px-8 max-w-7xl mx-auto -mt-16 relative z-20">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-24 gap-4 bg-white rounded-3xl shadow-xl border border-slate-200">
            <LucideIcons.Loader2 className="animate-spin text-market-blue" size={40} />
            <p className="text-slate-400 font-bold uppercase tracking-widest text-[11px]">{t('services.loading')}</p>
          </div>
        ) : services.length === 0 ? (
          <div className="bg-white rounded-3xl border border-dashed border-slate-200 p-16 text-center shadow-sm space-y-3">
            <div className="w-16 h-16 bg-slate-50 text-market-blue rounded-2xl flex items-center justify-center mx-auto">
              <LucideIcons.Briefcase size={30} />
            </div>
            <h3 className="text-xl font-bold text-market-navy">Nenhum serviço publicado</h3>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              Os serviços serão apresentados aqui assim que forem publicados pela administração.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {services.map((service) => {
              const IconComponent = (LucideIcons as any)[service.icon] || LucideIcons.HelpCircle;
              return (
                <div 
                  key={service.id} 
                  className="market-card group p-10 flex flex-col items-center text-center"
                >
                  <div className="w-20 h-20 bg-slate-50 text-market-blue rounded-2xl flex items-center justify-center mb-8 group-hover:bg-market-blue group-hover:text-market-on-primary transition-all duration-300 shadow-inner">
                    <IconComponent size={36} />
                  </div>
                  <h3 className="text-xl font-bold text-market-navy mb-4 group-hover:text-market-blue transition-colors">{service.title}</h3>
                  <p className="text-slate-500 leading-relaxed mb-8 flex-1">{service.description}</p>
                  <button 
                    onClick={() => setSelectedService(service)}
                    className="market-button market-button-primary w-full flex items-center justify-center gap-2 text-xs uppercase tracking-widest"
                  >
                    {t('services.details')} <LucideIcons.ArrowRight size={16} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Partners Section - Rendered strictly when authored partners exist */}
      {partners.length > 0 && (
        <section className="py-24 px-6 bg-slate-50">
          <div className="max-w-7xl mx-auto">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-5xl font-bold text-market-navy tracking-tight mb-4">{t('services.partners.title')}</h2>
              <p className="text-market-slate text-lg">{t('services.partners.subtitle')}</p>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
              {partners.map(partner => (
                <div key={partner.id} className="group flex flex-col items-center text-center p-10 bg-white rounded-3xl border border-slate-200 hover:shadow-lg transition-all">
                  <div className="w-24 h-24 rounded-2xl overflow-hidden mb-8 grayscale group-hover:grayscale-0 transition-all duration-500 shadow-md bg-slate-100 flex items-center justify-center">
                    {partner.logo ? (
                      <img src={partner.logo} referrerPolicy="no-referrer" className="w-full h-full object-cover" alt={partner.name} />
                    ) : (
                      <LucideIcons.Building2 size={32} className="text-slate-400" />
                    )}
                  </div>
                  <h4 className="text-xl font-bold text-market-navy mb-3">{partner.name}</h4>
                  <p className="text-xs text-market-slate font-semibold uppercase tracking-widest leading-relaxed px-4">{partner.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* CTA Section - Dynamic Theme */}
      <section className="py-24 px-6 bg-market-blue text-market-on-primary relative overflow-hidden">
        <div className="max-w-4xl mx-auto text-center relative z-10">
          <h2 className="text-4xl md:text-6xl font-bold mb-8 tracking-tight">{t('services.cta.title')}</h2>
          <p className="opacity-85 text-lg md:text-xl mb-12 max-w-2xl mx-auto leading-relaxed">{t('services.cta.desc')}</p>
          <div className="flex flex-col sm:flex-row justify-center gap-6">
            <a href="tel:+258875018283" className="bg-market-navy text-white px-10 py-4 rounded-xl font-bold text-sm uppercase tracking-widest shadow-xl hover:bg-white hover:text-market-navy transition-all flex items-center justify-center gap-3 active:scale-95">
              <LucideIcons.Phone size={20} /> {t('services.cta.call')}
            </a>
            <a href="https://wa.me/258875018283" target="_blank" rel="noopener noreferrer" className="bg-white text-market-navy px-10 py-4 rounded-xl font-bold text-sm uppercase tracking-widest shadow-xl hover:bg-market-navy hover:text-white transition-all flex items-center justify-center gap-3 active:scale-95">
              <LucideIcons.MessageCircle size={20} className="text-market-blue" /> {t('services.cta.whatsapp')}
            </a>
          </div>
        </div>
      </section>

      {/* MODAL SABER MAIS - Modern */}
      {selectedService && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-market-navy/80 backdrop-blur-sm animate-in fade-in duration-300">
           <div className="bg-white rounded-3xl w-full max-w-2xl shadow-2xl relative overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-300">
              <button 
                onClick={() => setSelectedService(null)} 
                className="absolute top-6 right-6 p-2 text-slate-400 hover:text-market-navy hover:bg-slate-100 rounded-xl transition-all z-10"
              >
                <LucideIcons.X size={24} />
              </button>

              <div className="p-8 md:p-12 overflow-y-auto custom-scrollbar">
                <div className="flex items-center gap-6 mb-10">
                   <div className="w-16 h-16 bg-market-blue/10 text-market-blue rounded-2xl flex items-center justify-center shadow-inner">
                      {(LucideIcons as any)[selectedService.icon] ? React.createElement((LucideIcons as any)[selectedService.icon], { size: 32 }) : <LucideIcons.HelpCircle size={32} />}
                   </div>
                   <div>
                      <p className="text-[11px] font-bold text-market-blue uppercase tracking-widest mb-1">{t('services.modal.tag')}</p>
                      <h2 className="text-2xl font-bold text-market-navy tracking-tight">{selectedService.title}</h2>
                   </div>
                </div>

                <div className="space-y-10">
                   <div className="bg-slate-50 rounded-2xl p-8 border border-slate-100">
                      <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                         <LucideIcons.Info size={16} className="text-market-blue" /> {t('services.modal.desc_title')}
                      </h3>
                      <p className="text-market-navy leading-relaxed">
                        {selectedService.longDescription || selectedService.description}
                      </p>
                   </div>

                   {selectedService.benefits && (
                     <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {selectedService.benefits.map((benefit, i) => (
                          <div key={i} className="flex items-center gap-3 p-4 bg-white rounded-xl border border-slate-100 shadow-sm">
                             <div className="w-8 h-8 bg-market-accent/10 text-market-accent rounded-lg flex items-center justify-center">
                                <LucideIcons.CheckCircle2 size={16} />
                             </div>
                             <span className="text-xs font-bold text-market-navy uppercase tracking-wider">{benefit}</span>
                          </div>
                        ))}
                     </div>
                   )}

                   <div className="pt-8 border-t border-slate-100">
                      <div className="flex flex-col sm:flex-row gap-4">
                         <a 
                           href={`https://wa.me/258875018283?text=Olá! Gostaria de saber mais informações sobre o serviço de ${selectedService.title}.`}
                           target="_blank"
                           rel="noopener noreferrer"
                           className="flex-1 py-4 bg-market-blue text-market-on-primary rounded-xl font-bold text-xs uppercase tracking-widest shadow-lg hover:bg-market-blue-hover transition-all flex items-center justify-center gap-3 active:scale-95"
                         >
                           <LucideIcons.MessageCircle size={18} /> {t('services.modal.quote')}
                         </a>
                         <button 
                           onClick={() => setSelectedService(null)}
                           className="px-8 py-4 bg-slate-100 text-slate-600 rounded-xl font-bold text-xs uppercase tracking-widest hover:bg-slate-200 transition-all"
                         >
                           {t('services.modal.close')}
                         </button>
                      </div>
                   </div>
                </div>
              </div>
           </div>
        </div>
      )}
    </div>
  );
};

export default ServicesView;
