export type MonthlyCampaignId =
  | 'setembro-amarelo'
  | 'outubro-rosa'
  | 'novembro-azul'
  | 'dezembro-vermelho';

export interface MonthlyCampaignTheme {
  id: MonthlyCampaignId;
  month: number; // 0-indexed (8 = Sep, 9 = Oct, 10 = Nov, 11 = Dec)
  name: string;
  tagline: string;
  primary: string;
  secondary: string;
  onPrimary: string;
  lightSurfaceText: string;
}

export const ORIGINAL_PRIMARY_COLOR = '#0052FF';
export const ORIGINAL_PRIMARY_HOVER = '#1D4ED8';
export const ORIGINAL_ON_PRIMARY = '#FFFFFF';

const CAMPAIGN_THEMES: Record<number, MonthlyCampaignTheme> = {
  8: {
    id: 'setembro-amarelo',
    month: 8,
    name: 'Setembro Amarelo',
    tagline: 'Conscientização e Valorização da Vida',
    primary: '#EAB308',
    secondary: '#CA8A04',
    onPrimary: '#0F172A',
    lightSurfaceText: '#CA8A04',
  },
  9: {
    id: 'outubro-rosa',
    month: 9,
    name: 'Outubro Rosa',
    tagline: 'Conscientização e Prevenção',
    primary: '#EC4899',
    secondary: '#DB2777',
    onPrimary: '#FFFFFF',
    lightSurfaceText: '#DB2777',
  },
  10: {
    id: 'novembro-azul',
    month: 10,
    name: 'Novembro Azul',
    tagline: 'Saúde e Prevenção',
    primary: '#2563EB',
    secondary: '#1D4ED8',
    onPrimary: '#FFFFFF',
    lightSurfaceText: '#1D4ED8',
  },
  11: {
    id: 'dezembro-vermelho',
    month: 11,
    name: 'Dezembro Vermelho',
    tagline: 'Prevenção e Solidariedade',
    primary: '#DC2626',
    secondary: '#B91C1C',
    onPrimary: '#FFFFFF',
    lightSurfaceText: '#B91C1C',
  },
};

export function getMonthlyCampaignTheme(date: Date = new Date()): MonthlyCampaignTheme | null {
  const month = date.getMonth();
  return CAMPAIGN_THEMES[month] ?? null;
}

export function applyMonthlyThemeToRoot(
  campaign: MonthlyCampaignTheme | null,
  defaultPrimary: string = ORIGINAL_PRIMARY_COLOR,
  defaultAccent: string = '#10B981'
): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;

  if (campaign) {
    root.style.setProperty('--color-market-blue', campaign.primary);
    root.style.setProperty('--color-market-blue-hover', campaign.secondary);
    root.style.setProperty('--color-market-on-primary', campaign.onPrimary);
    root.style.setProperty('--theme-primary', campaign.primary);
    root.style.setProperty('--theme-primary-hover', campaign.secondary);
    root.style.setProperty('--theme-on-primary', campaign.onPrimary);
    root.style.setProperty('--theme-accent-text', campaign.lightSurfaceText);
    root.style.setProperty('--market-blue', campaign.primary);
    root.style.setProperty('--market-accent', defaultAccent);
    root.setAttribute('data-campaign', campaign.id);
  } else {
    root.style.setProperty('--color-market-blue', defaultPrimary || ORIGINAL_PRIMARY_COLOR);
    root.style.setProperty('--color-market-blue-hover', ORIGINAL_PRIMARY_HOVER);
    root.style.setProperty('--color-market-on-primary', ORIGINAL_ON_PRIMARY);
    root.style.setProperty('--theme-primary', defaultPrimary || ORIGINAL_PRIMARY_COLOR);
    root.style.setProperty('--theme-primary-hover', ORIGINAL_PRIMARY_HOVER);
    root.style.setProperty('--theme-on-primary', ORIGINAL_ON_PRIMARY);
    root.style.setProperty('--theme-accent-text', defaultPrimary || ORIGINAL_PRIMARY_COLOR);
    root.style.setProperty('--market-blue', defaultPrimary || ORIGINAL_PRIMARY_COLOR);
    root.style.setProperty('--market-accent', defaultAccent);
    root.removeAttribute('data-campaign');
  }
}
