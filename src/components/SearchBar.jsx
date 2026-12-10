import { BookOpen, Layers, Search, X } from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { searchAll } from '../utils/searchUtils.js';
import { HighlightedText } from './HighlightedText.jsx';

export function SearchBarButton({ onClick, compact = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rt-btn-secondary w-full px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between gap-2"
      title="Search knowledge & flashcards (Cmd/Ctrl + K)"
    >
      <span className="flex items-center gap-2 min-w-0" style={{ color: 'var(--text-secondary)' }}>
        <Search size={13} className="shrink-0" />
        <span className="truncate">{compact ? 'Search...' : 'Search everything...'}</span>
      </span>
      {!compact && (
        <kbd
          className="px-1.5 py-0.5 rounded text-[10px] font-mono border shrink-0"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            color: 'var(--text-muted)',
            borderColor: 'var(--border-color)',
          }}
        >
          ⌘K
        </kbd>
      )}
    </button>
  );
}

export function GlobalSearchModal({
  open,
  onClose,
  knowledge = [],
  flashcards = [],
  collections = [],
  onSelectKnowledge,
  onSelectFlashcard,
}) {
  const [query, setQuery] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
    return () => clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const collectionMap = useMemo(() => {
    const map = new Map();
    for (const c of collections) map.set(c.id, c);
    return map;
  }, [collections]);

  const results = useMemo(
    () => searchAll({ knowledge, flashcards, query }),
    [knowledge, flashcards, query]
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-12 sm:pt-16 px-3 sm:px-4"
      style={{ backgroundColor: 'rgba(15, 23, 42, 0.5)', backdropFilter: 'blur(2px)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Global Search"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        className="rt-surface w-full max-w-xl rounded-xl overflow-hidden flex flex-col max-h-[78vh]"
        style={{ boxShadow: 'var(--shadow-md)' }}
      >
        <div
          className="flex items-center gap-2.5 px-3.5 py-3 border-b"
          style={{ borderColor: 'var(--border-color)' }}
        >
          <Search size={16} style={{ color: 'var(--text-secondary)' }} className="shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search knowledge titles, snippets, notes, tags, flashcards..."
            className="flex-1 bg-transparent text-sm outline-none border-none"
            style={{ color: 'var(--text-main)' }}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="p-1 rounded hover:bg-[var(--bg-hover)]"
              style={{ color: 'var(--text-muted)' }}
              aria-label="Clear search"
            >
              <X size={14} />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-1.5 py-0.5 rounded text-[11px] border"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              color: 'var(--text-secondary)',
              borderColor: 'var(--border-color)',
            }}
          >
            Esc
          </button>
        </div>

        <div className="overflow-y-auto p-3 space-y-4">
          {!query.trim() ? (
            <div className="py-8 text-center space-y-1.5">
              <Search size={20} className="mx-auto" style={{ color: 'var(--text-muted)' }} />
              <div className="text-xs font-medium" style={{ color: 'var(--text-main)' }}>
                Search your learning memory
              </div>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Type keywords to match knowledge titles, snippets, personal notes, tags, or flashcards.
              </p>
            </div>
          ) : results.total === 0 ? (
            <div className="py-8 text-center space-y-1.5">
              <div className="text-xs font-medium" style={{ color: 'var(--text-main)' }}>
                No results for “{query}”
              </div>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Try fewer words, check tag names, or search for another topic.
              </p>
            </div>
          ) : (
            <>
              {results.knowledgeMatches.length > 0 && (
                <div className="space-y-1.5">
                  <div
                    className="px-2 text-[11px] font-semibold uppercase tracking-wider flex items-center justify-between"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    <span>Knowledge ({results.knowledgeMatches.length})</span>
                  </div>
                  {results.knowledgeMatches.slice(0, 12).map(({ item }) => {
                    const col = collectionMap.get(item.collectionId);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onSelectKnowledge?.(item, query);
                          onClose?.();
                        }}
                        className="w-full text-left px-3 py-2.5 rounded-lg transition-colors hover:bg-[var(--bg-hover)] flex items-start gap-2.5"
                      >
                        <BookOpen
                          size={14}
                          className="shrink-0 mt-0.5"
                          style={{ color: 'var(--primary)' }}
                        />
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="text-xs font-semibold truncate"
                              style={{ color: 'var(--text-main)' }}
                            >
                              <HighlightedText text={item.title} query={query} />
                            </span>
                            {col && (
                              <span
                                className="text-[10px] px-1.5 py-0.5 rounded shrink-0"
                                style={{
                                  backgroundColor: `${col.color}18`,
                                  color: col.color,
                                }}
                              >
                                {col.name}
                              </span>
                            )}
                          </div>
                          <p
                            className="text-[11px] line-clamp-2"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            <HighlightedText text={item.content} query={query} />
                          </p>
                          {item.notes && (
                            <p
                              className="text-[11px] truncate"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              Note: <HighlightedText text={item.notes} query={query} />
                            </p>
                          )}
                          {item.tags?.length > 0 && (
                            <div className="flex flex-wrap gap-1 pt-0.5">
                              {item.tags.map((tag) => (
                                <span
                                  key={tag}
                                  className="text-[10px] px-1.5 py-0.2 rounded"
                                  style={{
                                    backgroundColor: 'var(--bg-subtle)',
                                    color: 'var(--text-secondary)',
                                  }}
                                >
                                  #<HighlightedText text={tag} query={query} />
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {results.flashcardMatches.length > 0 && (
                <div className="space-y-1.5">
                  <div
                    className="px-2 text-[11px] font-semibold uppercase tracking-wider"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Flashcards ({results.flashcardMatches.length})
                  </div>
                  {results.flashcardMatches.slice(0, 12).map(({ card }) => {
                    const col = collectionMap.get(card.collectionId);
                    return (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => {
                          onSelectFlashcard?.(card, query);
                          onClose?.();
                        }}
                        className="w-full text-left px-3 py-2.5 rounded-lg transition-colors hover:bg-[var(--bg-hover)] flex items-start gap-2.5"
                      >
                        <Layers
                          size={14}
                          className="shrink-0 mt-0.5"
                          style={{ color: 'var(--success)' }}
                        />
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="text-xs font-semibold truncate"
                              style={{ color: 'var(--text-main)' }}
                            >
                              <HighlightedText text={card.question} query={query} />
                            </span>
                            {col && (
                              <span
                                className="text-[10px] px-1.5 py-0.5 rounded shrink-0"
                                style={{
                                  backgroundColor: `${col.color}18`,
                                  color: col.color,
                                }}
                              >
                                {col.name}
                              </span>
                            )}
                          </div>
                          <p
                            className="text-[11px] line-clamp-2"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            A: <HighlightedText text={card.answer} query={query} />
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
