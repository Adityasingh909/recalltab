import { Monitor, Moon, Sun } from 'lucide-react';
import React from 'react';
import { useTheme } from '../hooks/useTheme.js';

export function ThemeToggle({ mode = 'button' }) {
  const { theme, resolvedTheme, setTheme, cycleTheme } = useTheme();

  if (mode === 'segmented') {
    const options = [
      { id: 'light', label: 'Light', icon: Sun },
      { id: 'dark', label: 'Dark', icon: Moon },
      { id: 'system', label: 'System', icon: Monitor },
    ];

    return (
      <div
        className="inline-flex items-center p-1 rounded-lg border"
        style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
        role="radiogroup"
        aria-label="Theme preference"
      >
        {options.map(({ id, label, icon: Icon }) => {
          const active = theme === id;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setTheme(id)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"
              style={{
                backgroundColor: active ? 'var(--bg-surface)' : 'transparent',
                color: active ? 'var(--text-main)' : 'var(--text-secondary)',
                boxShadow: active ? 'var(--shadow-xs)' : 'none',
              }}
            >
              <Icon size={13} />
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={cycleTheme}
      className="rt-btn-secondary flex items-center justify-center w-8 h-8 rounded-lg"
      title={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
      aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
    >
      {resolvedTheme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
    </button>
  );
}
