'use client';

import React from 'react';

interface JarLoaderProps {
  text?: string;
  subtext?: string;
  fullScreen?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function JarLoader({
  text = 'ONEWISHES',
  subtext = 'Preparing archival folio...',
  fullScreen = false,
  size = 'md',
}: JarLoaderProps) {
  const sizeMap = {
    sm: { outer: 56, inner: 34, textClass: 'text-xs', subClass: 'text-[11px]' },
    md: { outer: 76, inner: 46, textClass: 'text-sm', subClass: 'text-xs' },
    lg: { outer: 96, inner: 58, textClass: 'text-base', subClass: 'text-xs' },
  };

  const { outer, inner, textClass, subClass } = sizeMap[size];

  const content = (
    <div className="flex flex-col items-center justify-center text-center select-none py-8 px-4">
      <div className="relative flex items-center justify-center mb-5" style={{ width: outer, height: outer }}>
        {/* Outer rotating fine gold ring */}
        <svg
          width={outer}
          height={outer}
          viewBox="0 0 100 100"
          className="animate-astrolabe absolute inset-0"
        >
          <circle
            cx="50"
            cy="50"
            r="46"
            fill="none"
            stroke="#E4DDD0"
            strokeWidth="1.2"
          />
          <circle
            cx="50"
            cy="50"
            r="46"
            fill="none"
            stroke="#B5892E"
            strokeWidth="1.5"
            strokeDasharray="60 230"
            strokeLinecap="round"
          />
        </svg>

        {/* Inner counter-rotating ring */}
        <svg
          width={inner}
          height={inner}
          viewBox="0 0 60 60"
          className="animate-astrolabe-reverse"
        >
          <circle
            cx="30"
            cy="30"
            r="26"
            fill="none"
            stroke="#D6CFC2"
            strokeWidth="1"
            strokeDasharray="4 6"
          />
        </svg>

        {/* Center Monogram Dot */}
        <span className="absolute font-serif italic text-base text-[#181614] font-medium">
          ✦
        </span>
      </div>

      <div className="space-y-1">
        <div className={`font-courier font-bold tracking-[0.25em] uppercase text-[#181614] ${textClass}`}>
          {text}
        </div>
        {subtext && (
          <p className={`font-serif italic text-[#6B655D] ${subClass}`}>
            {subtext}
          </p>
        )}
      </div>
    </div>
  );

  if (fullScreen) {
    return (
      <div className="fixed inset-0 z-[100] bg-[#FBF9F5]/95 backdrop-blur-md flex items-center justify-center">
        {content}
      </div>
    );
  }

  return content;
}
