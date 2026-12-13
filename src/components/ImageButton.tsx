import React, { useState } from 'react';
import { ProcessedPlates } from '../game/assets';
import { soundEngine } from '../game/audio';

export type ArcadeButtonVariant = 'orange' | 'blue';

interface ImageButtonProps {
  label: string;
  onClick: () => void;
  plates: ProcessedPlates;
  variant?: ArcadeButtonVariant;
  size?: 'sm' | 'md' | 'lg';
  icon?: React.ReactNode;
  active?: boolean;
  disabled?: boolean;
  className?: string;
  subtitle?: string;
}

export const ImageButton: React.FC<ImageButtonProps> = ({
  label,
  onClick,
  plates,
  variant = 'blue',
  size = 'md',
  icon,
  active = false,
  disabled = false,
  className = '',
  subtitle,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const plateSrc = variant === 'orange' ? plates.orangeButton : plates.blueButton;

  const sizeClasses =
    size === 'lg'
      ? 'min-w-[230px] h-[68px] px-10 text-xl'
      : size === 'sm'
      ? 'min-w-[132px] h-[46px] px-5 text-xs'
      : 'min-w-[184px] h-[56px] px-7 text-base';

  const handleClick = () => {
    if (disabled) return;
    soundEngine.playClick();
    onClick();
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled}
      className={`group relative inline-flex items-center justify-center shrink-0 select-none overflow-hidden rounded-2xl transition-all duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0d1b35] ${
        disabled
          ? 'opacity-50 cursor-not-allowed'
          : 'cursor-pointer hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0.5 active:scale-[0.97]'
      } ${
        active
          ? 'ring-2 ring-amber-300 brightness-110 drop-shadow-[0_0_16px_rgba(251,191,36,0.55)]'
          : 'drop-shadow-[0_6px_14px_rgba(0,0,0,0.5)]'
      } ${sizeClasses} ${className}`}
    >
      {/* Styled Glossy Fallback if Image Fails */}
      <span
        aria-hidden="true"
        className={`absolute inset-1 rounded-xl border-2 transition-colors ${
          variant === 'orange'
            ? 'bg-gradient-to-b from-orange-400 via-orange-500 to-red-600 border-amber-300 shadow-inner'
            : 'bg-gradient-to-b from-sky-400 via-blue-500 to-blue-700 border-amber-200 shadow-inner'
        }`}
      />

      {!imgFailed && (
        <img
          src={plateSrc}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="pointer-events-none absolute inset-0 h-full w-full object-fill"
        />
      )}

      {/* Glossy hover sheen */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-150"
      >
        <span className="block h-full w-1/3 bg-gradient-to-r from-transparent via-white/30 to-transparent -translate-x-full group-hover:btn-sheen" />
      </span>

      <span className="relative z-10 flex items-center justify-center gap-2 whitespace-nowrap font-display font-bold tracking-wide text-white arcade-text-shadow">
        {icon && <span className="shrink-0 flex items-center">{icon}</span>}
        <span className="flex flex-col items-center leading-tight">
          <span>{label}</span>
          {subtitle && (
            <span className="font-sans text-[11px] font-extrabold tracking-normal text-amber-100">
              {subtitle}
            </span>
          )}
        </span>
      </span>
    </button>
  );
};

interface CircleImageButtonProps {
  label: string;
  onClick: () => void;
  plates: ProcessedPlates;
  icon: React.ReactNode;
  size?: number;
  title?: string;
  className?: string;
}

export const CircleImageButton: React.FC<CircleImageButtonProps> = ({
  label,
  onClick,
  plates,
  icon,
  size = 52,
  title,
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <button
      type="button"
      onClick={() => {
        soundEngine.playClick();
        onClick();
      }}
      title={title ?? label}
      aria-label={label}
      style={{ width: size, height: size }}
      className={`group relative inline-flex items-center justify-center shrink-0 select-none rounded-full transition-all duration-150 ease-out cursor-pointer hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0.5 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 drop-shadow-[0_5px_12px_rgba(0,0,0,0.45)] ${className}`}
    >
      <span
        aria-hidden="true"
        className="absolute inset-1 rounded-full bg-gradient-to-b from-sky-400 to-blue-600 border-2 border-amber-300"
      />
      {!imgFailed && (
        <img
          src={plates.circleBadge}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="pointer-events-none absolute inset-0 h-full w-full object-contain"
        />
      )}
      <span className="relative z-10 flex items-center justify-center transition-transform duration-150 group-hover:scale-105">
        {icon}
      </span>
    </button>
  );
};

/* Crisp Cartoon Arcade SVG Emblems */
export const PlayEmblem: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M7 5.5C7 4.6 8 4 8.8 4.5L19.2 10.9C20 11.4 20 12.6 19.2 13.1L8.8 19.5C8 20 7 19.4 7 18.5V5.5Z"
      fill="#FEF08A"
      stroke="#78350F"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
  </svg>
);

export const GearEmblem: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M12 8.5A3.5 3.5 0 1 0 12 15.5A3.5 3.5 0 1 0 12 8.5Z"
      fill="#FFFFFF"
      stroke="#1E3A8A"
      strokeWidth="1.5"
    />
    <path
      d="M19.4 13.5L21 12L19.4 10.5L18.9 8.6L20 6.8L17.2 4L15.4 5.1L13.5 4.6L12 3L10.5 4.6L8.6 5.1L6.8 4L4 6.8L5.1 8.6L4.6 10.5L3 12L4.6 13.5L5.1 15.4L4 17.2L6.8 20L8.6 18.9L10.5 19.4L12 21L13.5 19.4L15.4 18.9L17.2 20L20 17.2L18.9 15.4L19.4 13.5Z"
      stroke="#FFFFFF"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
  </svg>
);

export const SoundEmblem: React.FC<{ muted: boolean; className?: string }> = ({
  muted,
  className = 'w-6 h-6',
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M5 9H9L14 5V19L9 15H5V9Z" fill="#FFFFFF" stroke="#1E3A8A" strokeWidth="1.4" strokeLinejoin="round" />
    {muted ? (
      <path d="M17 9L21 15M21 9L17 15" stroke="#FCA5A5" strokeWidth="2.5" strokeLinecap="round" />
    ) : (
      <>
        <path d="M17 8.5C18.5 10 18.5 14 17 15.5" stroke="#FEF08A" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M19.5 6.5C22 9.5 22 14.5 19.5 17.5" stroke="#FEF08A" strokeWidth="2" strokeLinecap="round" />
      </>
    )}
  </svg>
);

export const GridEmblem: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect x="4" y="4" width="7" height="7" rx="1.8" fill="#FEF08A" />
    <rect x="13" y="4" width="7" height="7" rx="1.8" fill="#FFFFFF" />
    <rect x="4" y="13" width="7" height="7" rx="1.8" fill="#FFFFFF" />
    <rect x="13" y="13" width="7" height="7" rx="1.8" fill="#FEF08A" />
  </svg>
);

export const CoinEmblem: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="9.5" fill="#FBBF24" stroke="#92400E" strokeWidth="1.8" />
    <circle cx="12" cy="12" r="6.5" fill="#FDE047" stroke="#D97706" strokeWidth="1.2" />
    <text
      x="12"
      y="15.5"
      textAnchor="middle"
      fontSize="10"
      fontWeight="bold"
      fill="#92400E"
      fontFamily="Fredoka, sans-serif"
    >
      $
    </text>
  </svg>
);

export const CameraEmblem: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M4 8.5C4 7.4 4.9 6.5 6 6.5H8.2L9.6 4.5H14.4L15.8 6.5H18C19.1 6.5 20 7.4 20 8.5V17.5C20 18.6 19.1 19.5 18 19.5H6C4.9 19.5 4 18.6 4 17.5V8.5Z"
      fill="#FFFFFF"
      stroke="#1E3A8A"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <circle cx="12" cy="13" r="3.4" fill="#38BDF8" stroke="#1E3A8A" strokeWidth="1.4" />
  </svg>
);

