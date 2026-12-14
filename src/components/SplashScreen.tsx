import React, { useEffect, useState } from 'react';

interface SplashScreenProps {
  onComplete?: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete }) => {
  const [visible, setVisible] = useState<boolean>(true);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setVisible(false);
      onComplete?.();
    }, 2320);

    return () => window.clearTimeout(timer);
  }, [onComplete]);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-[var(--ts-bg-canvas)] px-4 select-none pointer-events-none ts-splash-overlay"
    >
      <div className="flex flex-col items-center text-center">
        {/* Exact TradeSense Pro circular badge + rising trendline arrow */}
        <div className="relative flex items-center justify-center mb-5">
          <span className="absolute w-[76px] h-[76px] rounded-full border border-[var(--ts-pill-active-bg)] ts-splash-ring" />
          <div className="relative w-[72px] h-[72px] rounded-full bg-[var(--ts-pill-active-bg)] text-[var(--ts-pill-active-text)] flex items-center justify-center shadow-md ts-splash-badge">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-8 h-8"
            >
              <polyline
                points="22 7 13.5 15.5 8.5 10.5 2 17"
                className="ts-splash-arrow-line"
              />
              <polyline
                points="16 7 22 7 22 13"
                className="ts-splash-arrow-head"
              />
            </svg>
          </div>
        </div>

        {/* Exact App Name & Subtitle */}
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--ts-text-primary)] ts-splash-title">
          TradeSense Pro
        </h1>
        <p className="text-xs sm:text-sm text-[var(--ts-text-secondary)] mt-1.5 ts-splash-subtitle">
          AI Paper Trading &amp; Psychology Terminal
        </p>
      </div>
    </div>
  );
};
