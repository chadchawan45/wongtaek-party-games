import React from 'react';

export const PartyBackdrop: React.FC = () => {
  return (
    <div className="party-backdrop" aria-hidden="true">
      {/* Subtle glowing neon aurora orbs */}
      <span className="backdrop-orb backdrop-orb-amber" />
      <span className="backdrop-orb backdrop-orb-rose" />
      <span className="backdrop-orb backdrop-orb-cyan" />

      {/* Subtle masked gaming dot/grid mesh */}
      <span className="backdrop-grid" />

      {/* Subtle themed vector suit outlines on desktop side margins */}
      <svg
        className="backdrop-suit backdrop-suit-1"
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M32 6C24 18 10 26 10 38C10 45.2 15.6 50 22 50C26.2 50 29.4 47.9 31.2 44.8C30.8 49.5 29.2 54.4 25.5 58H38.5C34.8 54.4 33.2 49.5 32.8 44.8C34.6 47.9 37.8 50 42 50C48.4 50 54 45.2 54 38C54 26 40 18 32 6Z"
          stroke="currentColor"
          strokeWidth="2.2"
        />
      </svg>

      <svg
        className="backdrop-suit backdrop-suit-2"
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M32 54C32 54 10 40.5 10 24.5C10 16.8 16 11 23 11C27.5 11 30.8 13.4 32 16.5C33.2 13.4 36.5 11 41 11C48 11 54 16.8 54 24.5C54 40.5 32 54 32 54Z"
          stroke="currentColor"
          strokeWidth="2.2"
        />
      </svg>

      <svg
        className="backdrop-suit backdrop-suit-3"
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M32 7L53 32L32 57L11 32L32 7Z"
          stroke="currentColor"
          strokeWidth="2.2"
        />
      </svg>

      <svg
        className="backdrop-suit backdrop-suit-4"
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M32 10C26.5 10 22 14.5 22 20C22 22.8 23.1 25.3 25 27.1C23.5 26.4 21.8 26 20 26C14.5 26 10 30.5 10 36C10 41.5 14.5 46 20 46C24.4 46 28.1 43.2 29.5 39.2C29.1 45.2 27.3 51.2 24 56H40C36.7 51.2 34.9 45.2 34.5 39.2C35.9 43.2 39.6 46 44 46C49.5 46 54 41.5 54 36C54 30.5 49.5 26 44 26C42.2 26 40.5 26.4 39 27.1C40.9 25.3 42 22.8 42 20C42 14.5 37.5 10 32 10Z"
          stroke="currentColor"
          strokeWidth="2.2"
        />
      </svg>

      {/* Crisp geometric sparkles */}
      <svg className="backdrop-sparkle backdrop-sparkle-1" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 1L14.5 9.5L23 12L14.5 14.5L12 23L9.5 14.5L1 12L9.5 9.5L12 1Z" />
      </svg>
      <svg className="backdrop-sparkle backdrop-sparkle-2" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 1L14.5 9.5L23 12L14.5 14.5L12 23L9.5 14.5L1 12L9.5 9.5L12 1Z" />
      </svg>
      <svg className="backdrop-sparkle backdrop-sparkle-3" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 1L14.5 9.5L23 12L14.5 14.5L12 23L9.5 14.5L1 12L9.5 9.5L12 1Z" />
      </svg>
    </div>
  );
};
