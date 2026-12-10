import { Maximize2, Menu, Plus, Search } from 'lucide-react';
import React from 'react';
import { isExtensionContext } from '../services/messagingService.js';
import { ThemeToggle } from './ThemeToggle.jsx';

export function Header({
  title,
  subtitle,
  onOpenMenu,
  onOpenSearch,
  onQuickAdd,
  dueCount = 0,
  onStartRevision,
}) {
  const handlePopOutTab = () => {
    if (isExtensionContext() && chrome.tabs?.create && chrome.runtime?.getURL) {
      chrome.tabs.create({ url: chrome.runtime.getURL('sidepanel.html') });
    }
  };

  return (
    <header
      className="sticky top-0 z-20 px-4 py-3 border-b flex items-center justify-between gap-2"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-color)',
      }}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onOpenMenu}
          className="md:hidden rt-btn-secondary p-1.5 rounded-lg shrink-0"
          aria-label="Open menu"
        >
          <Menu size={16} />
        </button>

        <div className="min-w-0">
          <h1 className="text-sm font-semibold truncate" style={{ color: 'var(--text-main)' }}>
            {title}
          </h1>
          {subtitle && (
            <p className="text-[11px] truncate hidden sm:block" style={{ color: 'var(--text-secondary)' }}>
              {subtitle}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onOpenSearch}
          className="md:hidden rt-btn-secondary p-1.5 rounded-lg"
          title="Search (Cmd/Ctrl + K)"
          aria-label="Search"
        >
          <Search size={15} />
        </button>

        {dueCount > 0 && onStartRevision && (
          <button
            type="button"
            onClick={onStartRevision}
            className="rt-btn-secondary px-2.5 py-1.5 rounded-lg text-xs font-medium hidden sm:inline-flex items-center gap-1.5"
          >
            <span
              className="w-1.5 h-1.5 rounded-full"
              style={{ backgroundColor: 'var(--primary)' }}
            />
            <span>{dueCount} due</span>
          </button>
        )}

        {onQuickAdd && (
          <button
            type="button"
            onClick={onQuickAdd}
            className="rt-btn-primary px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1"
          >
            <Plus size={13} />
            <span>Add</span>
          </button>
        )}

        {isExtensionContext() && (
          <button
            type="button"
            onClick={handlePopOutTab}
            className="rt-btn-secondary p-1.5 rounded-lg hidden sm:inline-flex"
            title="Open RecallTab in full browser tab"
            aria-label="Open RecallTab in full browser tab"
          >
            <Maximize2 size={14} />
          </button>
        )}

        <div className="md:hidden">
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
