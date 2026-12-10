import React from 'react';

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div
      className="rt-surface rounded-xl px-6 py-10 text-center flex flex-col items-center justify-center"
      style={{ borderStyle: 'dashed' }}
    >
      {Icon && (
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center mb-3"
          style={{
            backgroundColor: 'var(--primary-soft)',
            color: 'var(--primary)',
          }}
        >
          <Icon size={20} />
        </div>
      )}
      <h3 className="text-sm font-semibold" style={{ color: 'var(--text-main)' }}>
        {title}
      </h3>
      {description && (
        <p
          className="text-xs mt-1 max-w-sm leading-relaxed"
          style={{ color: 'var(--text-secondary)' }}
        >
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
