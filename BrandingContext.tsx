
import React, { createContext, useContext, useState, useEffect, useLayoutEffect } from 'react';
import {
  MonthlyCampaignTheme,
  getMonthlyCampaignTheme,
  applyMonthlyThemeToRoot,
} from './monthlyTheme';

interface BrandingSettings {
  companyName: string;
  tagline: string;
  heroTitle: string;
  heroSubtitle: string;
  heroDescription: string;
  logoUrl: string;
  faviconUrl: string;
  heroBgUrl: string;
  legacyTitle: string;
  primaryColor: string;
  accentColor: string;
}

const DEFAULT_SETTINGS: BrandingSettings = {
  companyName: 'Monte Imobiliária',
  tagline: 'Patrimónios',
  heroTitle: 'Onde o Legado Encontra o Destino',
  heroSubtitle: 'Onde o Legado Encontra o Destino', // Fallback for components using different labels
  heroDescription: 'A Monte Imobiliária curadoria de patrimónios. Descubra a nova era do imobiliário de luxo em Moçambique.',
  logoUrl: 'https://i.ibb.co/324wtnf/fivicom-monte.png',
  faviconUrl: 'https://i.ibb.co/324wtnf/fivicom-monte.png',
  heroBgUrl: 'https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&q=80&w=1600',
  legacyTitle: 'Curadoria de Ativos Premium',
  primaryColor: '#0052FF', // market-blue
  accentColor: '#10B981',  // market-accent
};

interface BrandingContextType {
  settings: BrandingSettings;
  updateSettings: (newSettings: Partial<BrandingSettings>) => void;
  activeCampaign: MonthlyCampaignTheme | null;
}

const BrandingContext = createContext<BrandingContextType | undefined>(undefined);

export const BrandingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<BrandingSettings>(() => {
    try {
      const saved = localStorage.getItem('monte_branding_settings');
      if (saved) {
        const parsed = JSON.parse(saved);
        // Auto-heal legacy or broken asset links
        let changed = false;
        if (!parsed.logoUrl || parsed.logoUrl.includes('building-2.svg') || parsed.logoUrl.includes('monteimobiliaria.co.mz') || parsed.logoUrl === '/logo.svg' || parsed.logoUrl === '/logo.png') {
          parsed.logoUrl = 'https://i.ibb.co/324wtnf/fivicom-monte.png';
          changed = true;
        }
        if (!parsed.faviconUrl || parsed.faviconUrl.includes('monteimobiliaria.co.mz') || parsed.faviconUrl === '/favicon.svg' || parsed.faviconUrl === '/favicon.png') {
          parsed.faviconUrl = 'https://i.ibb.co/324wtnf/fivicom-monte.png';
          changed = true;
        }
        if (!parsed.companyName || parsed.companyName.toLowerCase().includes('hub')) {
          parsed.companyName = 'Monte Imobiliária';
          changed = true;
        }
        if (changed) {
          localStorage.setItem('monte_branding_settings', JSON.stringify(parsed));
        }
        return { ...DEFAULT_SETTINGS, ...parsed };
      }
      return DEFAULT_SETTINGS;
    } catch (e) {
      console.warn("Could not parse branding settings, using defaults", e);
      return DEFAULT_SETTINGS;
    }
  });

  const [activeCampaign, setActiveCampaign] = useState<MonthlyCampaignTheme | null>(() =>
    getMonthlyCampaignTheme()
  );

  // Sync automatically if the system month changes while the app is open
  useEffect(() => {
    const syncMonth = () => {
      const next = getMonthlyCampaignTheme();
      setActiveCampaign((prev) => (prev?.id === next?.id ? prev : next));
    };

    const interval = setInterval(syncMonth, 60 * 60 * 1000);
    window.addEventListener('focus', syncMonth);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', syncMonth);
    };
  }, []);

  const updateSettings = (newSettings: Partial<BrandingSettings>) => {
    setSettings(prev => {
      const updated = { ...prev, ...newSettings };
      localStorage.setItem('monte_branding_settings', JSON.stringify(updated));
      return updated;
    });
    
    // Sync with old logo listener just in case
    if (newSettings.logoUrl) {
      window.dispatchEvent(new CustomEvent('monteLogoUpdated', { detail: newSettings.logoUrl }));
    }
  };

  // Sync monthly campaign theme variables and favicon with :root
  useLayoutEffect(() => {
    applyMonthlyThemeToRoot(activeCampaign, settings.primaryColor, settings.accentColor);
    
    // Update Favicon
    if (settings.faviconUrl) {
      let link: HTMLLinkElement | null = document.querySelector("link[rel*='icon']");
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = settings.faviconUrl;
    }
  }, [activeCampaign, settings.primaryColor, settings.accentColor, settings.faviconUrl]);

  return (
    <BrandingContext.Provider value={{ settings, updateSettings, activeCampaign }}>
      {children}
    </BrandingContext.Provider>
  );
};

export const useBranding = () => {
  const context = useContext(BrandingContext);
  if (!context) throw new Error('useBranding must be used within a BrandingProvider');
  return context;
};
