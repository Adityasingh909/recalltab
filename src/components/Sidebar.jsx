import {
  BookOpen,
  FolderKanban,
  LayoutDashboard,
  Layers,
  RotateCw,
  Settings,
  X,
} from 'lucide-react';
import React from 'react';
import { BrandLogo } from './BrandLogo.jsx';
import { SearchBarButton } from './SearchBar.jsx';
import { ThemeToggle } from './ThemeToggle.jsx';

export const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'knowledge', label: 'My Knowledge', icon: BookOpen },
  { id: 'revision', label: 'Daily Revision', icon: RotateCw },
  { id: 'flashcards', label: 'Flashcards', icon: Layers },
  { id: 'collections', label: 'Collections', icon: FolderKanban },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function Sidebar({
  activeSection,
  onNavigate,
  onOpenSearch,
  dueCount = 0,
  knowledgeCount = 0,
  flashcardsCount = 0,
  mobileOpen = false,
  onCloseMobile,
}) {
  const getBadge = (id) => {
    if (id === 'revision' && dueCount > 0) {
      return {
        value: dueCount,
        accent: true,
      };
    }
    if (id === 'knowledge' && knowledgeCount > 0) {
      return { value: knowledgeCount, accent: false };
    }
    if (id === 'flashcards' && flashcardsCount > 0) {
      return { value: flashcardsCount, accent: false };
    }
    return null;
  };

  const navContent = (
    <div className="flex flex-col h-full">
      <div
        className="px-3.5 py-3.5 flex items-center justify-between border-b"
        style={{ borderColor: 'var(--border-color)' }}
      >
        <BrandLogo size={26} showTagline />
        {mobileOpen && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="p-1 rounded-md md:hidden hover:bg-[var(--bg-hover)]"
            style={{ color: 'var(--text-secondary)' }}
            aria-label="Close navigation menu"
          >
            <X size={16} />
          </button>
        )}
      </div>

      <div className="px-3 pt-3 pb-2">
        <SearchBarButton onClick={onOpenSearch} />
      </div>

      <nav className="flex-1 px-2.5 py-1 space-y-0.5 overflow-y-auto" aria-label="Primary Navigation">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = activeSection === id;
          const badge = getBadge(id);
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                onNavigate(id);
                onCloseMobile?.();
              }}
              className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors"
              style={{
                backgroundColor: active ? 'var(--primary-soft)' : 'transparent',
                color: active ? 'var(--primary)' : 'var(--text-secondary)',
              }}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon size={15} className="shrink-0" />
                <span className="truncate">{label}</span>
              </span>
              {badge && (
                <span
                  className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold tabular-nums shrink-0"
                  style={{
                    backgroundColor: badge.accent ? 'var(--primary)' : 'var(--bg-subtle)',
                    color: badge.accent ? '#FFFFFF' : 'var(--text-secondary)',
                  }}
                >
                  {badge.value}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div
        className="px-3.5 py-3 border-t flex items-center justify-between gap-2"
        style={{ borderColor: 'var(--border-color)' }}
      >
        <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
          Offline-first • Local
        </span>
        <ThemeToggle />
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside
        className="hidden md:flex md:flex-col md:w-64 shrink-0 border-r h-screen sticky top-0"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-color)',
        }}
      >
        {navContent}
      </aside>

      {/* Mobile / narrow SidePanel drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 md:hidden flex"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.45)' }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onCloseMobile?.();
          }}
        >
          <aside
            className="w-64 max-w-[82vw] h-full border-r shadow-lg"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-color)',
            }}
          >
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
