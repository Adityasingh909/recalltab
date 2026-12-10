import React from 'react';

export function StatCard({ label, value, subtext, icon: Icon, accentColor, onClick }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`rt-surface rounded-xl p-3.5 text-left w-full transition-colors ${
        onClick ? 'hover:border-[var(--border-strong)]' : ''
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium truncate" style={{ color: 'var(--text-secondary)' }}>
          {label}
        </span>
        {Icon && (
          <div
            className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
            style={{
              backgroundColor: accentColor ? `${accentColor}1A` : 'var(--bg-subtle)',
              color: accentColor || 'var(--text-secondary)',
            }}
          >
            <Icon size={14} />
          </div>
        )}
      </div>
      <div
        className="text-xl font-semibold mt-1.5 tracking-tight tabular-nums"
        style={{ color: 'var(--text-main)' }}
      >
        {value}
      </div>
      {subtext && (
        <div className="text-[11px] mt-0.5 truncate" style={{ color: 'var(--text-secondary)' }}>
          {subtext}
        </div>
      )}
    </Tag>
  );
}
