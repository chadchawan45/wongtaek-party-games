import React from 'react';

export type AnimalAvatarId =
  | 'cat'
  | 'shiba'
  | 'fox'
  | 'bear'
  | 'panda'
  | 'rabbit'
  | 'frog'
  | 'lion'
  | 'tiger'
  | 'pig'
  | 'koala'
  | 'penguin'
  | 'duck'
  | 'owl';

export const AnimalFaceSvg: React.FC<{ id: AnimalAvatarId; size: number }> = ({ id, size }) => {
  switch (id) {
    case 'cat':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path d="M14 28L12 11L26 19Z" fill="#FB923C" />
          <path d="M50 28L52 11L38 19Z" fill="#FB923C" />
          <path d="M16 24L15 15L23 20Z" fill="#FDA4AF" />
          <path d="M48 24L49 15L41 20Z" fill="#FDA4AF" />
          <ellipse cx="32" cy="36" rx="21" ry="19" fill="#FDBA74" />
          <path d="M28 18L30 24M32 17V24M36 18L34 24" stroke="#EA580C" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="24" cy="35" r="3.4" fill="#1E1B2E" />
          <circle cx="40" cy="35" r="3.4" fill="#1E1B2E" />
          <circle cx="25.2" cy="33.8" r="1.2" fill="#FFFFFF" />
          <circle cx="41.2" cy="33.8" r="1.2" fill="#FFFFFF" />
          <ellipse cx="18.5" cy="40" rx="3.2" ry="2" fill="#FB7185" opacity="0.55" />
          <ellipse cx="45.5" cy="40" rx="3.2" ry="2" fill="#FB7185" opacity="0.55" />
          <path d="M29.5 39.5H34.5L32 42.5Z" fill="#F43F5E" />
          <path d="M27.5 44C29 46 31 45.5 32 43.2C33 45.5 35 46 36.5 44" stroke="#7C2D12" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M10 36H17M11 41H17M47 36H54M47 41H53" stroke="#9A3412" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
        </svg>
      );

    case 'shiba':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path d="M13 27L16 10L28 19Z" fill="#D97706" />
          <path d="M51 27L48 10L36 19Z" fill="#D97706" />
          <path d="M16 24L18 14L25 20Z" fill="#FEF3C7" />
          <path d="M48 24L46 14L39 20Z" fill="#FEF3C7" />
          <ellipse cx="32" cy="36" rx="22" ry="19" fill="#F59E0B" />
          <path d="M13 38C13 48 21 55 32 55C43 55 51 48 51 38C45 36 41 39 38 35C35 31 29 31 26 35C23 39 19 36 13 38Z" fill="#FFFBEB" />
          <ellipse cx="24" cy="28" rx="2.8" ry="1.8" fill="#FFFBEB" />
          <ellipse cx="40" cy="28" rx="2.8" ry="1.8" fill="#FFFBEB" />
          <circle cx="24" cy="34.5" r="3.2" fill="#1E1B2E" />
          <circle cx="40" cy="34.5" r="3.2" fill="#1E1B2E" />
          <circle cx="25" cy="33.3" r="1.1" fill="#FFFFFF" />
          <circle cx="41" cy="33.3" r="1.1" fill="#FFFFFF" />
          <ellipse cx="18" cy="41.5" rx="3.2" ry="2" fill="#FB7185" opacity="0.45" />
          <ellipse cx="46" cy="41.5" rx="3.2" ry="2" fill="#FB7185" opacity="0.45" />
          <ellipse cx="32" cy="39.5" rx="3.5" ry="2.5" fill="#1E1B2E" />
          <path d="M27.5 44.5C29.5 47 34.5 47 36.5 44.5" stroke="#78350F" strokeWidth="2.3" strokeLinecap="round" />
        </svg>
      );

    case 'fox':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path d="M11 30L12 9L28 19Z" fill="#EA580C" />
          <path d="M53 30L52 9L36 19Z" fill="#EA580C" />
          <path d="M12 9L17 12L12 17Z" fill="#1E1B2E" />
          <path d="M52 9L47 12L52 17Z" fill="#1E1B2E" />
          <path d="M15 26L16 16L24 21Z" fill="#FFEDD5" />
          <path d="M49 26L48 16L40 21Z" fill="#FFEDD5" />
          <path d="M11 36C11 24 20 18 32 18C44 18 53 24 53 36C53 45 41 55 32 55C23 55 11 45 11 36Z" fill="#F97316" />
          <path d="M11 36C17 34 24 38 32 55C21 53 11 45 11 36Z" fill="#FFF7ED" />
          <path d="M53 36C47 34 40 38 32 55C43 53 53 45 53 36Z" fill="#FFF7ED" />
          <circle cx="23.5" cy="34" r="3.2" fill="#1E1B2E" />
          <circle cx="40.5" cy="34" r="3.2" fill="#1E1B2E" />
          <circle cx="24.5" cy="32.8" r="1.1" fill="#FFFFFF" />
          <circle cx="41.5" cy="32.8" r="1.1" fill="#FFFFFF" />
          <circle cx="32" cy="45" r="3.3" fill="#1E1B2E" />
        </svg>
      );

    case 'bear':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <circle cx="16" cy="20" r="8.5" fill="#92400E" />
          <circle cx="48" cy="20" r="8.5" fill="#92400E" />
          <circle cx="16" cy="20" r="4.5" fill="#FDE68A" />
          <circle cx="48" cy="20" r="4.5" fill="#FDE68A" />
          <circle cx="32" cy="36" r="20" fill="#B45309" />
          <ellipse cx="32" cy="42.5" rx="10.5" ry="8.5" fill="#FDE68A" />
          <circle cx="23.5" cy="33" r="3.2" fill="#1E1B2E" />
          <circle cx="40.5" cy="33" r="3.2" fill="#1E1B2E" />
          <circle cx="24.6" cy="31.8" r="1.1" fill="#FFFFFF" />
          <circle cx="41.6" cy="31.8" r="1.1" fill="#FFFFFF" />
          <ellipse cx="17.5" cy="38.5" rx="3.2" ry="2" fill="#FB7185" opacity="0.45" />
          <ellipse cx="46.5" cy="38.5" rx="3.2" ry="2" fill="#FB7185" opacity="0.45" />
          <ellipse cx="32" cy="39.2" rx="4" ry="2.8" fill="#451A03" />
          <path d="M28 45C30 47.2 34 47.2 36 45" stroke="#451A03" strokeWidth="2.3" strokeLinecap="round" />
        </svg>
      );

    case 'panda':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <circle cx="15.5" cy="19.5" r="8" fill="#1F2937" />
          <circle cx="48.5" cy="19.5" r="8" fill="#1F2937" />
          <ellipse cx="32" cy="36" rx="21" ry="19.5" fill="#FFFFFF" />
          <ellipse cx="22.5" cy="35" rx="6.2" ry="7.4" transform="rotate(-18 22.5 35)" fill="#1F2937" />
          <ellipse cx="41.5" cy="35" rx="6.2" ry="7.4" transform="rotate(18 41.5 35)" fill="#1F2937" />
          <circle cx="23.5" cy="34.5" r="2.2" fill="#FFFFFF" />
          <circle cx="40.5" cy="34.5" r="2.2" fill="#FFFFFF" />
          <circle cx="23.8" cy="34.5" r="1" fill="#111827" />
          <circle cx="40.2" cy="34.5" r="1" fill="#111827" />
          <ellipse cx="17" cy="43" rx="3.2" ry="2" fill="#FB7185" opacity="0.5" />
          <ellipse cx="47" cy="43" rx="3.2" ry="2" fill="#FB7185" opacity="0.5" />
          <ellipse cx="32" cy="41" rx="3.8" ry="2.4" fill="#1F2937" />
          <path d="M28 45.5C30 47.5 34 47.5 36 45.5" stroke="#1F2937" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    case 'rabbit':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <ellipse cx="22" cy="18" rx="6.2" ry="14" transform="rotate(-8 22 18)" fill="#FFF1F2" />
          <ellipse cx="42" cy="18" rx="6.2" ry="14" transform="rotate(8 42 18)" fill="#FFF1F2" />
          <ellipse cx="22" cy="19" rx="3.2" ry="9.5" transform="rotate(-8 22 19)" fill="#FDA4AF" />
          <ellipse cx="42" cy="19" rx="3.2" ry="9.5" transform="rotate(8 42 19)" fill="#FDA4AF" />
          <ellipse cx="32" cy="40" rx="19.5" ry="16.5" fill="#FFFFFF" />
          <circle cx="24" cy="38.5" r="3.2" fill="#1E1B2E" />
          <circle cx="40" cy="38.5" r="3.2" fill="#1E1B2E" />
          <circle cx="25" cy="37.3" r="1.1" fill="#FFFFFF" />
          <circle cx="41" cy="37.3" r="1.1" fill="#FFFFFF" />
          <ellipse cx="18" cy="43.5" rx="3.4" ry="2.1" fill="#FB7185" opacity="0.55" />
          <ellipse cx="46" cy="43.5" rx="3.4" ry="2.1" fill="#FB7185" opacity="0.55" />
          <ellipse cx="32" cy="43" rx="2.8" ry="2" fill="#F43F5E" />
          <path d="M28.5 47C30 48.8 31.3 48.2 32 46.5C32.7 48.2 34 48.8 35.5 47" stroke="#9F1239" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );

    case 'frog':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <circle cx="19" cy="21" r="10.5" fill="#16A34A" />
          <circle cx="45" cy="21" r="10.5" fill="#16A34A" />
          <circle cx="19" cy="21" r="9" fill="#22C55E" />
          <circle cx="45" cy="21" r="9" fill="#22C55E" />
          <ellipse cx="32" cy="40" rx="22.5" ry="16.5" fill="#22C55E" />
          <ellipse cx="32" cy="46.5" rx="15.5" ry="8.5" fill="#DCFCE7" />
          <circle cx="19" cy="21" r="6" fill="#FFFFFF" />
          <circle cx="45" cy="21" r="6" fill="#FFFFFF" />
          <circle cx="19.8" cy="21" r="3.2" fill="#14532D" />
          <circle cx="44.2" cy="21" r="3.2" fill="#14532D" />
          <circle cx="21" cy="19.6" r="1.2" fill="#FFFFFF" />
          <circle cx="45.4" cy="19.6" r="1.2" fill="#FFFFFF" />
          <circle cx="28.5" cy="34.5" r="1.2" fill="#14532D" />
          <circle cx="35.5" cy="34.5" r="1.2" fill="#14532D" />
          <ellipse cx="15.5" cy="40" rx="3.8" ry="2.3" fill="#FB7185" opacity="0.65" />
          <ellipse cx="48.5" cy="40" rx="3.8" ry="2.3" fill="#FB7185" opacity="0.65" />
          <path d="M22.5 40.5C26.5 45.8 37.5 45.8 41.5 40.5" stroke="#14532D" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );

    case 'lion':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <circle cx="32" cy="34" r="24" fill="#C2410C" />
          <circle cx="15" cy="23" r="6.5" fill="#EA580C" />
          <circle cx="49" cy="23" r="6.5" fill="#EA580C" />
          <circle cx="32" cy="13" r="6.5" fill="#EA580C" />
          <circle cx="13" cy="37" r="6.5" fill="#EA580C" />
          <circle cx="51" cy="37" r="6.5" fill="#EA580C" />
          <circle cx="21" cy="51" r="6.5" fill="#EA580C" />
          <circle cx="43" cy="51" r="6.5" fill="#EA580C" />
          <circle cx="21" cy="21" r="5.5" fill="#FBBF24" />
          <circle cx="43" cy="21" r="5.5" fill="#FBBF24" />
          <circle cx="32" cy="35" r="16.5" fill="#FCD34D" />
          <ellipse cx="32" cy="41.5" rx="8.5" ry="6.5" fill="#FEF3C7" />
          <circle cx="25" cy="32.5" r="3" fill="#1E1B2E" />
          <circle cx="39" cy="32.5" r="3" fill="#1E1B2E" />
          <circle cx="26" cy="31.5" r="1" fill="#FFFFFF" />
          <circle cx="40" cy="31.5" r="1" fill="#FFFFFF" />
          <path d="M29 38H35L32 41.5Z" fill="#7C2D12" />
          <path d="M28.5 44C30 45.8 34 45.8 35.5 44" stroke="#7C2D12" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );

    case 'tiger':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <circle cx="16" cy="20" r="7.5" fill="#EA580C" />
          <circle cx="48" cy="20" r="7.5" fill="#EA580C" />
          <circle cx="16" cy="20" r="3.8" fill="#FEF3C7" />
          <circle cx="48" cy="20" r="3.8" fill="#FEF3C7" />
          <ellipse cx="32" cy="36" rx="21" ry="19" fill="#FB923C" />
          <path d="M27 18L30 24M32 17V24M37 18L34 24" stroke="#1E1B2E" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M12 33L18 35M12 39L18 39M52 33L46 35M52 39L46 39" stroke="#1E1B2E" strokeWidth="2.6" strokeLinecap="round" />
          <ellipse cx="32" cy="43" rx="9.5" ry="7.5" fill="#FFFBEB" />
          <circle cx="24" cy="34" r="3.2" fill="#1E1B2E" />
          <circle cx="40" cy="34" r="3.2" fill="#1E1B2E" />
          <circle cx="25" cy="32.8" r="1.1" fill="#FFFFFF" />
          <circle cx="41" cy="32.8" r="1.1" fill="#FFFFFF" />
          <path d="M28.8 39.2H35.2L32 42.6Z" fill="#F43F5E" />
          <path d="M28 45.2C30 47.2 34 47.2 36 45.2" stroke="#1E1B2E" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    case 'pig':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path d="M12 27C10 17 16 12 24 17Z" fill="#F472B6" />
          <path d="M52 27C54 17 48 12 40 17Z" fill="#F472B6" />
          <ellipse cx="32" cy="36" rx="21" ry="19" fill="#FBCFE8" />
          <circle cx="23.5" cy="32" r="3.2" fill="#1E1B2E" />
          <circle cx="40.5" cy="32" r="3.2" fill="#1E1B2E" />
          <circle cx="24.5" cy="30.8" r="1.1" fill="#FFFFFF" />
          <circle cx="41.5" cy="30.8" r="1.1" fill="#FFFFFF" />
          <ellipse cx="32" cy="41.5" rx="9.5" ry="6.8" fill="#F472B6" />
          <ellipse cx="28.5" cy="41.5" rx="1.9" ry="2.7" fill="#9D174D" />
          <ellipse cx="35.5" cy="41.5" rx="1.9" ry="2.7" fill="#9D174D" />
          <ellipse cx="16.5" cy="38.5" rx="3" ry="1.9" fill="#EC4899" opacity="0.4" />
          <ellipse cx="47.5" cy="38.5" rx="3" ry="1.9" fill="#EC4899" opacity="0.4" />
        </svg>
      );

    case 'koala':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <circle cx="14" cy="27" r="10.5" fill="#94A3B8" />
          <circle cx="50" cy="27" r="10.5" fill="#94A3B8" />
          <circle cx="14.5" cy="27" r="6" fill="#F1F5F9" />
          <circle cx="49.5" cy="27" r="6" fill="#F1F5F9" />
          <ellipse cx="32" cy="36" rx="19" ry="18.5" fill="#CBD5E1" />
          <circle cx="23" cy="34" r="3.1" fill="#1E293B" />
          <circle cx="41" cy="34" r="3.1" fill="#1E293B" />
          <circle cx="24" cy="32.9" r="1.1" fill="#FFFFFF" />
          <circle cx="42" cy="32.9" r="1.1" fill="#FFFFFF" />
          <ellipse cx="32" cy="39" rx="5.2" ry="7.2" fill="#334155" />
          <ellipse cx="18.5" cy="40.5" rx="3.1" ry="1.9" fill="#FB7185" opacity="0.48" />
          <ellipse cx="45.5" cy="40.5" rx="3.1" ry="1.9" fill="#FB7185" opacity="0.48" />
        </svg>
      );

    case 'penguin':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <ellipse cx="32" cy="35" rx="21" ry="22" fill="#1E293B" />
          <path d="M16 36C16 27 23 23 28 28C30 30 34 30 36 28C41 23 48 27 48 36C48 47 41 54 32 54C23 54 16 47 16 36Z" fill="#FFFFFF" />
          <circle cx="24" cy="35" r="3.2" fill="#0F172A" />
          <circle cx="40" cy="35" r="3.2" fill="#0F172A" />
          <circle cx="25" cy="33.8" r="1.1" fill="#FFFFFF" />
          <circle cx="41" cy="33.8" r="1.1" fill="#FFFFFF" />
          <ellipse cx="19" cy="40.5" rx="3.2" ry="2" fill="#FB7185" opacity="0.55" />
          <ellipse cx="45" cy="40.5" rx="3.2" ry="2" fill="#FB7185" opacity="0.55" />
          <path d="M26 40C29 38 35 38 38 40L32 47Z" fill="#F59E0B" />
        </svg>
      );

    case 'duck':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path d="M29 14C29 10 33 9 34 13C36 10 39 12 37 16Z" fill="#FACC15" />
          <circle cx="32" cy="36" r="20.5" fill="#FDE047" />
          <circle cx="23.5" cy="33.5" r="3.3" fill="#1E1B2E" />
          <circle cx="40.5" cy="33.5" r="3.3" fill="#1E1B2E" />
          <circle cx="24.5" cy="32.3" r="1.1" fill="#FFFFFF" />
          <circle cx="41.5" cy="32.3" r="1.1" fill="#FFFFFF" />
          <ellipse cx="17.5" cy="39" rx="3.3" ry="2.1" fill="#FB7185" opacity="0.55" />
          <ellipse cx="46.5" cy="39" rx="3.3" ry="2.1" fill="#FB7185" opacity="0.55" />
          <ellipse cx="32" cy="42" rx="8.5" ry="4.5" fill="#F97316" />
          <path d="M26.5 42C29.5 44 34.5 44 37.5 42" stroke="#C2410C" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );

    case 'owl':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path d="M14 25L12 11L25 18Z" fill="#6D28D9" />
          <path d="M50 25L52 11L39 18Z" fill="#6D28D9" />
          <ellipse cx="32" cy="36" rx="21" ry="20" fill="#7C3AED" />
          <ellipse cx="32" cy="45" rx="13" ry="9" fill="#DDD6FE" />
          <circle cx="23.5" cy="33" r="8" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="2" />
          <circle cx="40.5" cy="33" r="8" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="2" />
          <circle cx="24" cy="33" r="4" fill="#1E1B2E" />
          <circle cx="40" cy="33" r="4" fill="#1E1B2E" />
          <circle cx="25.3" cy="31.5" r="1.4" fill="#FFFFFF" />
          <circle cx="41.3" cy="31.5" r="1.4" fill="#FFFFFF" />
          <path d="M29 39H35L32 45Z" fill="#F59E0B" />
        </svg>
      );
  }
};
