import React from 'react';

export function BrandLogo({ size = 24, showTagline = false, compact = false }) {
  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <div
        className="flex items-center justify-center rounded-lg shrink-0 shadow-xs"
        style={{
          width: size,
          height: size,
          backgroundColor: 'var(--primary)',
        }}
        aria-hidden="true"
      >
        <svg
          width={Math.round(size * 0.58)}
          height={Math.round(size * 0.58)}
          viewBox="0 0 24 24"
          fill="none"
        >
          <rect x="6" y="3" width="13" height="15" rx="2.5" fill="rgba(255,255,255,0.4)" />
          <path
            d="M4.5 6.5C4.5 5.39543 5.39543 4.5 6.5 4.5H15.5C16.6046 4.5 17.5 5.39543 17.5 6.5V20.5L11 16.5L4.5 20.5V6.5Z"
            fill="#FFFFFF"
          />
          <rect x="7.5" y="8.5" width="7" height="1.8" rx="0.9" fill="#635BFF" />
          <rect x="7.5" y="11.7" width="4.8" height="1.8" rx="0.9" fill="#9D97FF" />
        </svg>
      </div>
      {!compact && (
        <div className="min-w-0">
          <div
            className="font-semibold tracking-tight leading-tight truncate"
            style={{ fontSize: size >= 28 ? '15px' : '14px', color: 'var(--text-main)' }}
          >
            RecallTab
          </div>
          {showTagline && (
            <div
              className="text-[10.5px] leading-tight whitespace-nowrap"
              style={{ color: 'var(--text-secondary)' }}
            >
              Never forget what you learn online
            </div>
          )}
        </div>
      )}
    </div>
  );
}
