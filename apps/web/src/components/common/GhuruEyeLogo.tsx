import React from 'react';

interface GhuruEyeLogoProps {
  className?: string;
  size?: number;
}

/**
 * Diamond Spark Ghuru Eye — official Sports Ghuru brand mark.
 * Winged arena eye (electric blue -> cyan -> emerald), glowing gold live-core pupil + white diamond spark.
 */
export const GhuruEyeMark: React.FC<GhuruEyeLogoProps> = ({ className = '', size = 32 }) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 48"
      width={size}
      height={Math.round(size * 0.75)}
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sgEyeTop" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#1D4ED8" />
          <stop offset="52%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#22D3EE" />
        </linearGradient>
        <linearGradient id="sgEyeBot" x1="0%" y1="20%" x2="100%" y2="80%">
          <stop offset="0%" stopColor="#06B6D4" />
          <stop offset="55%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#34D399" />
        </linearGradient>
        <radialGradient id="sgEyePupil" cx="42%" cy="38%" r="60%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="55%" stopColor="#FACC15" />
          <stop offset="100%" stopColor="#D97706" />
        </radialGradient>
      </defs>
      {/* Upper winged brow (blue -> cyan) */}
      <path
        d="M4 29 C11 10, 31 5, 60 6 C50 13, 39 16, 26 16 C16 16, 9 22, 4 29 Z"
        fill="url(#sgEyeTop)"
      />
      {/* Lower sweeping lid (cyan -> emerald) */}
      <path
        d="M11 31 C19 42, 39 43, 53 26 C46 21, 41 21, 35 28 C27 36, 17 35, 11 31 Z"
        fill="url(#sgEyeBot)"
      />
      {/* Subtle diamond glint notch at wing corner */}
      <path d="M44 17 L47 15 L49 17 L47 19 Z" fill="#E0F2FE" opacity="0.9" />
      {/* Gold live-core pupil */}
      <circle cx="30" cy="25" r="8.2" fill="url(#sgEyePupil)" />
      {/* Crisp white diamond spark cutting across pupil */}
      <path d="M25.5 28 L39.5 17.5 L31.2 26.2 L29.2 28.6 Z" fill="#FFFFFF" />
      <path d="M29 22.8 L31.5 25 L26.5 28.4 Z" fill="#060B19" opacity="0.55" />
    </svg>
  );
};

export default GhuruEyeMark;
