import React from 'react';

export const HarixLogo = ({ className = "h-12 w-auto" }) => {
  return (
    <svg viewBox="0 0 500 500" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
      {/* Left Blue Pillar & Tech Circuit Nodes */}
      <path d="M140 180 V370 H180 V280 H230 V240 H180 V180 Z" fill="url(#blueGrad)" />
      <rect x="110" y="195" width="22" height="22" rx="4" fill="#0b63d6" />
      <rect x="90" y="160" width="22" height="22" rx="4" fill="#0b63d6" />
      <circle cx="105" cy="320" r="16" fill="#0b63d6" />
      <circle cx="105" cy="390" r="16" fill="#0b63d6" />
      <path d="M105 320 L150 350" stroke="#0b63d6" strokeWidth="8" strokeLinecap="round" />
      <path d="M105 390 L150 370" stroke="#0b63d6" strokeWidth="8" strokeLinecap="round" />
      
      {/* Center Connecting Bridge */}
      <polygon points="210,240 270,240 290,280 230,280" fill="url(#bridgeGrad)" />
      
      {/* Right Orange Futuristic Angle & Nodes */}
      <path d="M280 200 L340 160 V330 L280 370 V320 L305 305 V225 L280 240 Z" fill="url(#orangeGrad)" />
      <circle cx="365" cy="205" r="14" fill="#f59e0b" />
      <path d="M315 220 L365 205" stroke="#f59e0b" strokeWidth="6" strokeLinecap="round" />
      <circle cx="330" cy="355" r="12" fill="#f59e0b" />
      <path d="M305 330 L330 355" stroke="#f59e0b" strokeWidth="6" strokeLinecap="round" />
      
      {/* Gradients */}
      <defs>
        <linearGradient id="blueGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0b63d6" />
          <stop offset="50%" stopColor="#0b63d6" />
          <stop offset="100%" stopColor="#084da7" />
        </linearGradient>
        <linearGradient id="orangeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fbbf24" />
          <stop offset="50%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#d97706" />
        </linearGradient>
        <linearGradient id="bridgeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#0b63d6" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
      </defs>
    </svg>
  );
};

export default HarixLogo;
