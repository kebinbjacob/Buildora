import React from 'react';

interface BuildoraLogoProps {
  size?: number;
  variant?: 'dark' | 'light';
}

/**
 * Vector SVG monogram mark for Buildora Construction ERP.
 * Matches the geometric amber & navy tower "B" brand mark.
 */
export function BuildoraLogo({ size = 32, variant = 'dark' }: BuildoraLogoProps) {
  const primary = variant === 'dark' ? '#f1f5f9' : '#0b1b2d';
  const secondary = variant === 'dark' ? '#cbd5e1' : '#0b1b2d';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 128"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Buildora Construction ERP"
      style={{ flexShrink: 0 }}
    >
      <defs>
        <linearGradient id={`bldAmber-${variant}`} x1="58" y1="10" x2="96" y2="112" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#d97706" />
        </linearGradient>
      </defs>

      {/* Left lower shoulder */}
      <path d="M16 116V84L30 74V116H16Z" fill={primary} />

      {/* Left amber ribbed tower */}
      <rect x="33" y="54" width="4" height="62" fill="#f59e0b" />
      <rect x="39" y="50" width="4" height="66" fill="#d97706" />
      <path d="M30 46L48 37V44L30 53V46Z" fill="#f59e0b" />

      {/* Tall center-left spire */}
      <path d="M41 26L60 12V116H48V34L41 39V26Z" fill={primary} />

      {/* Tall center-right amber tower */}
      <path d="M64 12L80 23V64L64 74V12Z" fill={`url(#bldAmber-${variant})`} />
      <path d="M64 81L80 71V102H64V81Z" fill={`url(#bldAmber-${variant})`} />

      {/* Upper-right angled amber wing */}
      <path d="M84 32L104 45V66L84 55V32Z" fill="#d97706" />

      {/* Bold lower geometric B loop */}
      <path
        d="M56 76L84 56L104 68V101L82 116H56V76ZM68 85V104H79L92 95V75L84 70L68 85Z"
        fill={secondary}
      />
    </svg>
  );
}
