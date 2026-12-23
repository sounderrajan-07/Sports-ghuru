import React from 'react';

interface ConceptCSpeedBallLogoProps {
  compact?: boolean;
}

export const ConceptCSpeedBallLogo: React.FC<ConceptCSpeedBallLogoProps> = ({ compact = false }) => (
  <div className="flex items-center gap-2.5 min-w-0">
    <svg
      width="36"
      height="36"
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="11" fill="#060B19" />
      <rect x="1" y="1" width="38" height="38" rx="10" stroke="#10B981" strokeOpacity="0.4" strokeWidth="1.5" />
      {/* Speed motion trails */}
      <path d="M7 14H15" stroke="#A3E635" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M5 20H13" stroke="#10B981" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M8 26H15" stroke="#064E3B" strokeWidth="2.4" strokeLinecap="round" />
      {/* Speed Ball core */}
      <circle cx="24.5" cy="20" r="9.5" fill="url(#sgSpeedBallGrad)" />
      <path
        d="M19.5 13.5C22.5 16.5 22.5 23.5 19.5 26.5M29.5 13.5C26.5 16.5 26.5 23.5 29.5 26.5"
        stroke="#060B19"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle cx="29" cy="14" r="2" fill="#A3E635" />
      <defs>
        <linearGradient id="sgSpeedBallGrad" x1="15" y1="10.5" x2="34" y2="29.5" gradientUnits="userSpaceOnUse">
          <stop stopColor="#A3E635" />
          <stop offset="0.55" stopColor="#10B981" />
          <stop offset="1" stopColor="#064E3B" />
        </linearGradient>
      </defs>
    </svg>
    {!compact && (
      <div className="min-w-0 leading-tight">
        <div className="text-sm font-black tracking-tight text-white truncate">
          SPORTS <span className="text-[#10B981]">GHURU</span>
        </div>
        <div className="text-[10px] font-bold uppercase tracking-widest text-[#A3E635] truncate">
          Command Centre
        </div>
      </div>
    )}
  </div>
);
