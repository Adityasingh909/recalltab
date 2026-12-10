import {
  AlertCircle,
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  Layers,
  PanelRightOpen,
  RotateCw,
  Sparkles,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { BrandLogo } from '../components/BrandLogo.jsx';
import { TagInput } from '../components/TagInput.jsx';
import { ThemeToggle } from '../components/ThemeToggle.jsx';
import { RecallDataProvider } from '../hooks/RecallDataContext.jsx';
import { useKnowledge } from '../hooks/useKnowledge.js';
import { useTheme } from '../hooks/useTheme.js';
import {
  getActiveTabContext,
  openSidePanelWorkspace,
  openUrlInNewTab,
} from '../services/messagingService.js';
import { classifyKnowledgeReviewState } from '../services/revisionService.js';
import { formatRelativeTime } from '../utils/dateUtils.js';
import { extractHostname, suggestTitleFromText } from '../utils/searchUtils.js';

function PopupContent() {
  useTheme();
  const {
    knowledge,
    collections,
    tags: availableTags,
    preferences,
    loading,
    addKnowledge,
  } = useKnowledge();

  const [tabContext, setTabContext] = useState({
    loading: true,
    restricted: false,
    title: '',
    url: '',
    capturedSelection: false,
  });

  const [content, setContent] = useState('');
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [collectionId, setCollectionId] = useState('uncategorized');
  const [itemTags, setItemTags] = useState([]);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [duplicateWarning, setDuplicateWarning] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  useEffect(() => {
    if (preferences?.defaultCollectionId) {
      setCollectionId(preferences.defaultCollectionId);
    }
  }, [preferences?.defaultCollectionId]);

  useEffect(() => {
    let active = true;
    (async () => {
      const ctx = await getActiveTabContext();
      if (!active) return;

      const selected = ctx.selectedText || '';
      setTabContext({
        loading: false,
        restricted: Boolean(ctx.restricted),
        title: ctx.title || '',
        url: ctx.url || '',
        capturedSelection: Boolean(selected),
      });

      if (selected) {
        setContent(selected);
        setTitle(suggestTitleFromText(selected, ctx.title));
      } else if (ctx.title && !ctx.restricted) {
        setTitle('');
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const dueCount = useMemo(
    () => classifyKnowledgeReviewState(knowledge).dueNow.length,
    [knowledge]
  );

  const recentSaves = useMemo(() => knowledge.slice(0, 4), [knowledge]);

  const collectionMap = useMemo(() => {
    const map = new Map();
    for (const col of collections) map.set(col.id, col);
    return map;
  }, [collections]);

  const handleSave = async (allowDuplicate = false) => {
    setFeedback(null);
    setDuplicateWarning(null);

    const trimmedContent = content.trim();
    const trimmedTitle = title.trim();
    const trimmedNotes = notes.trim();

    if (!trimmedContent && !trimmedTitle && !trimmedNotes) {
      setFeedback({
        type: 'error',
        text: 'Select text on the page or enter a title / snippet before saving.',
      });
      return;
    }

    setSaving(true);
    try {
      const result = await addKnowledge(
        {
          title: trimmedTitle || suggestTitleFromText(trimmedContent || trimmedNotes, tabContext.title),
          content: trimmedContent || trimmedNotes || trimmedTitle,
          notes: trimmedNotes,
          sourceUrl: tabContext.url,
          sourceTitle: tabContext.title,
          tags: itemTags,
          collectionId,
        },
        { allowDuplicate }
      );

      if (result.duplicate) {
        setDuplicateWarning(result.existingItem);
        return;
      }

      if (!result.ok) {
        setFeedback({ type: 'error', text: result.error || 'Could not save knowledge.' });
        return;
      }

      setFeedback({ type: 'success', text: 'Saved to RecallTab!' });
      setContent('');
      setTitle('');
      setNotes('');
      setItemTags([]);
      setDuplicateWarning(null);
    } finally {
      setSaving(false);
    }
  };

  const handleOpenWorkspace = async (section = 'dashboard') => {
    const res = await openSidePanelWorkspace(section);
    if (res.ok && res.mode === 'sidePanel') {
      window.close();
    } else if (!res.ok) {
      window.open(`./sidepanel.html#${section}`, '_blank', 'noopener');
    }
  };

  const handleCopy = async (item) => {
    try {
      await navigator.clipboard.writeText(item.content || item.title);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Clipboard denied cleanly ignored.
    }
  };

  const sourceHost = extractHostname(tabContext.url);

  return (
    <div className="popup-shell overflow-y-auto">
      {/* Top Bar */}
      <header
        className="px-3.5 py-2.5 border-b flex items-center justify-between gap-2 sticky top-0 z-20"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-color)',
        }}
      >
        <BrandLogo size={24} />

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleOpenWorkspace('revision')}
            className="rt-btn-secondary px-2 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5"
            title="Start Daily Revision"
          >
            <RotateCw size={12} style={{ color: 'var(--primary)' }} />
            <span>Revision</span>
            {dueCount > 0 && (
              <span
                className="px-1.5 py-0.2 rounded-full text-[10px] font-semibold tabular-nums"
                style={{
                  backgroundColor: 'var(--primary-soft)',
                  color: 'var(--primary)',
                }}
              >
                {dueCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => handleOpenWorkspace('dashboard')}
            className="rt-btn-primary px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5"
            title="Open RecallTab Side Panel"
          >
            <PanelRightOpen size={12} />
            <span>Open RecallTab</span>
          </button>

          <ThemeToggle />
        </div>
      </header>

      <main className="p-3.5 space-y-3.5 flex-1">
        {/* Quick Save Form */}
        <section className="rt-surface rounded-xl p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Sparkles size={13} style={{ color: 'var(--primary)' }} />
              <h1 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                Quick Save
              </h1>
            </div>

            {tabContext.capturedSelection ? (
              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium"
                style={{
                  backgroundColor: 'var(--success-soft)',
                  color: 'var(--success)',
                }}
              >
                <Check size={10} />
                Selection captured
              </span>
            ) : (
              <span
                className="text-[11px]"
                style={{ color: 'var(--text-muted)' }}
              >
                {tabContext.loading ? 'Reading tab...' : 'Manual note or highlight'}
              </span>
            )}
          </div>

          {/* Captured Source Pill */}
          {(tabContext.title || sourceHost) && (
            <div
              className="px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2 text-[11px]"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <span className="truncate font-medium" style={{ color: 'var(--text-main)' }}>
                {tabContext.title || sourceHost}
              </span>
              {sourceHost && (
                <span className="shrink-0 font-mono text-[10px]">{sourceHost}</span>
              )}
            </div>
          )}

          <div>
            <textarea
              rows={3}
              value={content}
              onChange={(e) => {
                setContent(e.target.value);
                setDuplicateWarning(null);
              }}
              placeholder={
                tabContext.restricted
                  ? 'Paste a snippet, concept, or code you want to remember...'
                  : 'Select text on any webpage before clicking RecallTab, or type/paste here...'
              }
              className="rt-input w-full px-2.5 py-2 text-xs resize-y leading-relaxed"
            />
          </div>

          <div className="grid grid-cols-1 gap-2">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                content.trim()
                  ? `Title (auto: "${suggestTitleFromText(content, tabContext.title)}")`
                  : 'Custom title (optional)'
              }
              className="rt-input w-full px-2.5 py-1.5 text-xs"
            />

            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Personal explanation or why this matters (optional)"
              className="rt-input w-full px-2.5 py-1.5 text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="col-span-1">
              <label className="sr-only" htmlFor="popup-collection">
                Collection
              </label>
              <select
                id="popup-collection"
                value={collectionId}
                onChange={(e) => setCollectionId(e.target.value)}
                className="rt-input w-full px-2.5 py-1.5 text-xs"
              >
                {collections.map((col) => (
                  <option key={col.id} value={col.id}>
                    {col.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-span-1 flex items-center justify-end">
              <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                Shortcut: <kbd className="px-1 py-0.5 rounded border text-[10px]">Alt+Shift+S</kbd>
              </span>
            </div>
          </div>

          <TagInput
            tags={itemTags}
            onChange={setItemTags}
            availableTags={availableTags}
            compact
            placeholder="Tags (e.g. React, DSA)..."
          />

          {duplicateWarning && (
            <div
              className="p-2.5 rounded-lg border text-xs space-y-2"
              style={{
                backgroundColor: 'var(--warning-soft)',
                borderColor: 'var(--warning)',
                color: 'var(--text-main)',
              }}
            >
              <div className="flex items-start gap-2">
                <AlertCircle size={14} className="shrink-0 mt-0.5" style={{ color: 'var(--warning)' }} />
                <div>
                  <div className="font-medium">Already saved in RecallTab</div>
                  <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                    “{duplicateWarning.title}” is already in your library.
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setDuplicateWarning(null)}
                  className="rt-btn-secondary px-2 py-1 rounded text-[11px]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleSave(true)}
                  className="rt-btn-primary px-2.5 py-1 rounded text-[11px] font-medium"
                >
                  Save Copy Anyway
                </button>
              </div>
            </div>
          )}

          {feedback && (
            <div
              className="px-2.5 py-2 rounded-lg text-xs flex items-center gap-2"
              style={{
                backgroundColor:
                  feedback.type === 'success' ? 'var(--success-soft)' : 'var(--danger-soft)',
                color: feedback.type === 'success' ? 'var(--success)' : 'var(--danger)',
              }}
            >
              {feedback.type === 'success' ? <Check size={13} /> : <AlertCircle size={13} />}
              <span>{feedback.text}</span>
            </div>
          )}

          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave(false)}
            className="rt-btn-primary w-full py-2 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 disabled:opacity-60"
          >
            <BookOpen size={13} />
            <span>{saving ? 'Saving...' : 'Save Knowledge'}</span>
          </button>
        </section>

        {/* Recent Saves */}
        <section className="space-y-2">
          <div className="flex items-center justify-between px-0.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
              Recent Saves
            </h2>
            <button
              type="button"
              onClick={() => handleOpenWorkspace('knowledge')}
              className="text-xs font-medium hover:underline"
              style={{ color: 'var(--primary)' }}
            >
              View all ({knowledge.length})
            </button>
          </div>

          {loading ? (
            <div className="rt-surface rounded-xl p-4 text-center text-xs" style={{ color: 'var(--text-secondary)' }}>
              Loading saved knowledge...
            </div>
          ) : recentSaves.length === 0 ? (
            <div className="rt-surface rounded-xl p-4 text-center space-y-1">
              <Layers size={16} className="mx-auto" style={{ color: 'var(--text-muted)' }} />
              <div className="text-xs font-medium" style={{ color: 'var(--text-main)' }}>
                No saved knowledge yet
              </div>
              <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                Highlight text on any page or right-click → “Save to RecallTab”.
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {recentSaves.map((item) => {
                const col = collectionMap.get(item.collectionId);
                const host = extractHostname(item.sourceUrl);
                return (
                  <div
                    key={item.id}
                    className="rt-surface rounded-xl px-3 py-2.5 flex items-start justify-between gap-2 transition-colors hover:border-[var(--border-strong)]"
                  >
                    <button
                      type="button"
                      onClick={() => handleOpenWorkspace('knowledge')}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="text-xs font-medium truncate" style={{ color: 'var(--text-main)' }}>
                        {item.title}
                      </div>
                      <div className="text-[11px] truncate mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                        {item.content}
                      </div>
                      <div className="flex items-center gap-2 mt-1.5 text-[10px]" style={{ color: 'var(--text-muted)' }}>
                        {col && (
                          <span className="inline-flex items-center gap-1" style={{ color: 'var(--text-secondary)' }}>
                            <span
                              className="w-1.5 h-1.5 rounded-full"
                              style={{ backgroundColor: col.color }}
                            />
                            {col.name}
                          </span>
                        )}
                        {host && <span className="truncate">{host}</span>}
                        <span>• {formatRelativeTime(item.createdAt)}</span>
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCopy(item)}
                        className="p-1.5 rounded-md transition-colors hover:bg-[var(--bg-hover)]"
                        style={{ color: copiedId === item.id ? 'var(--success)' : 'var(--text-secondary)' }}
                        title="Copy content"
                        aria-label="Copy content"
                      >
                        {copiedId === item.id ? <Check size={12} /> : <Copy size={12} />}
                      </button>
                      {item.sourceUrl && (
                        <button
                          type="button"
                          onClick={() => openUrlInNewTab(item.sourceUrl)}
                          className="p-1.5 rounded-md transition-colors hover:bg-[var(--bg-hover)]"
                          style={{ color: 'var(--text-secondary)' }}
                          title="Open source URL"
                          aria-label="Open source URL"
                        >
                          <ExternalLink size={12} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export function Popup() {
  return (
    <RecallDataProvider>
      <PopupContent />
    </RecallDataProvider>
  );
}
