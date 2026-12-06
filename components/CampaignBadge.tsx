import React from 'react';
import { useBranding } from '../BrandingContext';

interface CampaignBadgeProps {
  variant?: 'topbar' | 'footer';
}

const AwarenessRibbonIcon: React.FC<{ primary: string; secondary: string; size?: number }> = ({
  primary,
  secondary,
  size = 14,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className="shrink-0"
  >
    <path
      d="M12 2.5C9.4 2.5 7.5 4.4 7.5 7C7.5 9.2 9.1 11.1 12 14.3C14.9 11.1 16.5 9.2 16.5 7C16.5 4.4 14.6 2.5 12 2.5ZM12 5C13.2 5 14 5.8 14 7C14 8.2 13.1 9.4 12 10.8C10.9 9.4 10 8.2 10 7C10 5.8 10.8 5 12 5Z"
      fill={primary}
    />
    <path
      d="M10.4 12.6L6.2 20.6C5.9 21.1 6.3 21.7 6.9 21.6L9.4 21C9.8 20.9 10.1 20.7 10.3 20.3L12.7 15.6L10.4 12.6Z"
      fill={secondary}
    />
    <path
      d="M13.6 12.6L17.8 20.6C18.1 21.1 17.7 21.7 17.1 21.6L14.6 21C14.2 20.9 13.9 20.7 13.7 20.3L11.3 15.6L13.6 12.6Z"
      fill={primary}
    />
  </svg>
);

export const CampaignBadge: React.FC<CampaignBadgeProps> = ({ variant = 'footer' }) => {
  const { activeCampaign } = useBranding();

  if (!activeCampaign) return null;

  if (variant === 'topbar') {
    return (
      <div
        title={`${activeCampaign.name} — ${activeCampaign.tagline}`}
        className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-[10px] font-bold tracking-wider text-white/85"
      >
        <AwarenessRibbonIcon
          primary={activeCampaign.primary}
          secondary={activeCampaign.secondary}
          size={12}
        />
        <span>{activeCampaign.name}</span>
      </div>
    );
  }

  return (
    <div
      title={`${activeCampaign.name} — ${activeCampaign.tagline}`}
      className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[10px] font-bold uppercase tracking-[0.16em] text-white/75"
    >
      <AwarenessRibbonIcon
        primary={activeCampaign.primary}
        secondary={activeCampaign.secondary}
        size={13}
      />
      <span>{activeCampaign.name}</span>
    </div>
  );
};

export default CampaignBadge;
