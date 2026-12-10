import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Edit3,
  Layers,
  Plus,
  Search,
  Shuffle,
  Trash2,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { EmptyState } from '../components/EmptyState.jsx';
import { Flashcard } from '../components/Flashcard.jsx';
import { FlashcardFormModal } from '../components/FlashcardFormModal.jsx';
import { Modal } from '../components/Modal.jsx';
import { normalizeText } from '../utils/searchUtils.js';

export function FlashcardsPage({
  flashcards = [],
  knowledge = [],
  collections = [],
  tags = [],
  preferences,
  initialSelectedCardId = null,
  onCreateFlashcard,
  onEditFlashcard,
  onDeleteFlashcard,
  onToggleDifficult,
}) {
  const [collectionFilter, setCollectionFilter] = useState('all');
  const [tagFilter, setTagFilter] = useState('all');
  const [difficultOnly, setDifficultOnly] = useState(false);
  const [deckIds, setDeckIds] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [studiedIds, setStudiedIds] = useState(new Set());
  const [viewMode, setViewMode] = useState('study');

  const [formOpen, setFormOpen] = useState(false);
  const [editingCard, setEditingCard] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [knowledgePickerOpen, setKnowledgePickerOpen] = useState(false);
  const [knowledgeSearch, setKnowledgeSearch] = useState('');
  const [sourceKnowledge, setSourceKnowledge] = useState(null);

  const collectionMap = useMemo(() => {
    const map = new Map();
    for (const c of collections) map.set(c.id, c);
    return map;
  }, [collections]);

  const cardMap = useMemo(() => {
    const map = new Map();
    for (const c of flashcards) map.set(c.id, c);
    return map;
  }, [flashcards]);

  const filteredCards = useMemo(() => {
    return flashcards.filter((card) => {
      if (collectionFilter !== 'all' && card.collectionId !== collectionFilter) {
        return false;
      }
      if (
        tagFilter !== 'all' &&
        !(card.tags || []).some((t) => t.toLowerCase() === tagFilter.toLowerCase())
      ) {
        return false;
      }
      if (difficultOnly && !card.isDifficult) {
        return false;
      }
      return true;
    });
  }, [flashcards, collectionFilter, tagFilter, difficultOnly]);

  // Keep deck ordering synced cleanly with filtered cards.
  useEffect(() => {
    const filteredIds = filteredCards.map((c) => c.id);
    const filteredSet = new Set(filteredIds);
    setDeckIds((prev) => {
      const kept = prev.filter((id) => filteredSet.has(id));
      const keptSet = new Set(kept);
      const added = filteredIds.filter((id) => !keptSet.has(id));
      return [...kept, ...added];
    });
  }, [filteredCards]);

  useEffect(() => {
    if (!initialSelectedCardId) return;
    const idx = deckIds.indexOf(initialSelectedCardId);
    if (idx >= 0) {
      setCurrentIndex(idx);
      setFlipped(false);
      setViewMode('study');
    }
  }, [initialSelectedCardId, deckIds]);

  useEffect(() => {
    if (currentIndex >= deckIds.length && deckIds.length > 0) {
      setCurrentIndex(deckIds.length - 1);
      setFlipped(false);
    }
  }, [currentIndex, deckIds.length]);

  const orderedCards = useMemo(
    () => deckIds.map((id) => cardMap.get(id)).filter(Boolean),
    [deckIds, cardMap]
  );

  const currentCard = orderedCards[currentIndex] || null;

  useEffect(() => {
    if (currentCard && flipped) {
      setStudiedIds((prev) => {
        if (prev.has(currentCard.id)) return prev;
        const next = new Set(prev);
        next.add(currentCard.id);
        return next;
      });
    }
  }, [currentCard, flipped]);

  const handleNext = () => {
    if (orderedCards.length === 0) return;
    setFlipped(false);
    setCurrentIndex((i) => (i + 1) % orderedCards.length);
  };

  const handlePrev = () => {
    if (orderedCards.length === 0) return;
    setFlipped(false);
    setCurrentIndex((i) => (i - 1 + orderedCards.length) % orderedCards.length);
  };

  const handleShuffle = () => {
    if (orderedCards.length <= 1) return;
    const copy = [...deckIds];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    setDeckIds(copy);
    setCurrentIndex(0);
    setFlipped(false);
  };

  useEffect(() => {
    if (viewMode !== 'study' || formOpen || deleteTarget || knowledgePickerOpen) {
      return undefined;
    }
    const onKey = (e) => {
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const filteredKnowledgeChoices = useMemo(() => {
    const q = normalizeText(knowledgeSearch);
    if (!q) return knowledge.slice(0, 20);
    return knowledge
      .filter((k) =>
        `${normalizeText(k.title)} ${normalizeText(k.content)}`.includes(q)
      )
      .slice(0, 20);
  }, [knowledge, knowledgeSearch]);

  const studiedInDeck = orderedCards.filter((c) => studiedIds.has(c.id)).length;
  const progressPct =
    orderedCards.length > 0 ? Math.round((studiedInDeck / orderedCards.length) * 100) : 0;

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="rt-surface rounded-xl p-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={collectionFilter}
            onChange={(e) => {
              setCollectionFilter(e.target.value);
              setCurrentIndex(0);
              setFlipped(false);
            }}
            aria-label="Filter flashcards by collection"
            className="rt-input px-2.5 py-1.5 text-xs"
          >
            <option value="all">All Collections</option>
            {collections.map((col) => (
              <option key={col.id} value={col.id}>
                {col.name}
              </option>
            ))}
          </select>

          <select
            value={tagFilter}
            onChange={(e) => {
              setTagFilter(e.target.value);
              setCurrentIndex(0);
              setFlipped(false);
            }}
            aria-label="Filter flashcards by tag"
            className="rt-input px-2.5 py-1.5 text-xs"
          >
            <option value="all">All Tags</option>
            {tags.map((tag) => (
              <option key={tag} value={tag}>
                #{tag}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              setDifficultOnly((prev) => !prev);
              setCurrentIndex(0);
              setFlipped(false);
            }}
            className="px-2.5 py-1.5 rounded-lg text-xs font-medium border inline-flex items-center gap-1 transition-colors"
            style={{
              backgroundColor: difficultOnly ? 'var(--warning-soft)' : 'var(--bg-surface)',
              borderColor: difficultOnly ? 'var(--warning)' : 'var(--border-color)',
              color: difficultOnly ? 'var(--warning)' : 'var(--text-secondary)',
            }}
          >
            <AlertTriangle size={12} />
            <span>Difficult only</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex rounded-lg border p-0.5"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-color)',
            }}
          >
            <button
              type="button"
              onClick={() => setViewMode('study')}
              className="px-2.5 py-1 rounded-md text-xs font-medium"
              style={{
                backgroundColor: viewMode === 'study' ? 'var(--bg-surface)' : 'transparent',
                color: viewMode === 'study' ? 'var(--text-main)' : 'var(--text-secondary)',
              }}
            >
              Study
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className="px-2.5 py-1 rounded-md text-xs font-medium"
              style={{
                backgroundColor: viewMode === 'list' ? 'var(--bg-surface)' : 'transparent',
                color: viewMode === 'list' ? 'var(--text-main)' : 'var(--text-secondary)',
              }}
            >
              All ({orderedCards.length})
            </button>
          </div>

          {knowledge.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setKnowledgeSearch('');
                setKnowledgePickerOpen(true);
              }}
              className="rt-btn-secondary px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1"
            >
              <BookOpen size={13} />
              <span>From Knowledge</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setEditingCard(null);
              setSourceKnowledge(null);
              setFormOpen(true);
            }}
            className="rt-btn-primary px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1"
          >
            <Plus size={14} />
            <span>New Flashcard</span>
          </button>
        </div>
      </div>

      {/* Main Content */}
      {flashcards.length === 0 ? (
        <EmptyState
          icon={Layers}
          title="No flashcards yet"
          description="Create question-and-answer flashcards manually or convert any saved knowledge snippet into a flashcard."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingCard(null);
                  setSourceKnowledge(null);
                  setFormOpen(true);
                }}
                className="rt-btn-primary px-3.5 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5"
              >
                <Plus size={14} />
                <span>Create Flashcard</span>
              </button>
              {knowledge.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setKnowledgeSearch('');
                    setKnowledgePickerOpen(true);
                  }}
                  className="rt-btn-secondary px-3.5 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <BookOpen size={14} />
                  <span>Convert from Knowledge</span>
                </button>
              )}
            </div>
          }
        />
      ) : orderedCards.length === 0 ? (
        <EmptyState
          icon={Layers}
          title="No flashcards match these filters"
          description="Clear the collection, tag, or difficult filter to study your cards."
          action={
            <button
              type="button"
              onClick={() => {
                setCollectionFilter('all');
                setTagFilter('all');
                setDifficultOnly(false);
              }}
              className="rt-btn-secondary px-3 py-1.5 rounded-lg text-xs font-medium"
            >
              Reset Filters
            </button>
          }
        />
      ) : viewMode === 'study' ? (
        <div className="space-y-4 max-w-2xl mx-auto">
          {/* Review Progress */}
          <div className="rt-surface rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium tabular-nums" style={{ color: 'var(--text-main)' }}>
                Card {currentIndex + 1} of {orderedCards.length}
              </span>
              <span className="tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                Session progress: {studiedInDeck}/{orderedCards.length} flipped ({progressPct}%)
              </span>
            </div>
            <div
              className="w-full h-1.5 rounded-full overflow-hidden"
              style={{ backgroundColor: 'var(--bg-subtle)' }}
            >
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${progressPct}%`,
                  backgroundColor: 'var(--primary)',
                }}
              />
            </div>
          </div>

          {/* 3D Flip Card */}
          {currentCard && (
            <Flashcard
              card={currentCard}
              collection={collectionMap.get(currentCard.collectionId)}
              flipped={flipped}
              onFlip={() => setFlipped((f) => !f)}
              onToggleDifficult={onToggleDifficult}
              onEdit={(card) => {
                setEditingCard(card);
                setSourceKnowledge(null);
                setFormOpen(true);
              }}
              onDelete={(card) => setDeleteTarget(card)}
            />
          )}

          {/* Navigation Controls */}
          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={handlePrev}
              disabled={orderedCards.length <= 1}
              className="rt-btn-secondary px-3.5 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <ArrowLeft size={14} />
              <span>Previous</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleShuffle}
                disabled={orderedCards.length <= 1}
                className="rt-btn-secondary px-3 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50"
                title="Shuffle deck"
              >
                <Shuffle size={13} />
                <span>Shuffle</span>
              </button>

              <button
                type="button"
                onClick={() => setFlipped((f) => !f)}
                className="rt-btn-primary px-4 py-2 rounded-lg text-xs font-medium"
              >
                {flipped ? 'Show Question' : 'Reveal Answer'}
              </button>
            </div>

            <button
              type="button"
              onClick={handleNext}
              disabled={orderedCards.length <= 1}
              className="rt-btn-secondary px-3.5 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <span>Next</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      ) : (
        /* All Flashcards List */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {orderedCards.map((card, idx) => {
            const col = collectionMap.get(card.collectionId);
            return (
              <div
                key={card.id}
                className="rt-surface rounded-xl p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {col && (
                        <span
                          className="text-[11px] font-medium px-2 py-0.5 rounded-full"
                          style={{ backgroundColor: `${col.color}18`, color: col.color }}
                        >
                          {col.name}
                        </span>
                      )}
                      {card.isDifficult && (
                        <span
                          className="text-[11px] font-medium px-2 py-0.5 rounded-full"
                          style={{ backgroundColor: 'var(--warning-soft)', color: 'var(--warning)' }}
                        >
                          Difficult
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setCurrentIndex(idx);
                        setFlipped(false);
                        setViewMode('study');
                      }}
                      className="text-[11px] font-medium hover:underline"
                      style={{ color: 'var(--primary)' }}
                    >
                      Study card
                    </button>
                  </div>

                  <div>
                    <div className="text-xs font-semibold" style={{ color: 'var(--text-main)' }}>
                      Q: {card.question}
                    </div>
                    <div className="text-xs mt-1 line-clamp-2" style={{ color: 'var(--text-secondary)' }}>
                      A: {card.answer}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t" style={{ borderColor: 'var(--border-color)' }}>
                  <div className="flex flex-wrap gap-1">
                    {card.tags?.map((tag) => (
                      <span
                        key={tag}
                        className="text-[10px] px-1.5 py-0.5 rounded"
                        style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)' }}
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onToggleDifficult(card.id)}
                      className="p-1.5 rounded hover:bg-[var(--bg-hover)]"
                      style={{ color: card.isDifficult ? 'var(--warning)' : 'var(--text-muted)' }}
                      title="Toggle difficult"
                    >
                      <AlertTriangle size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCard(card);
                        setSourceKnowledge(null);
                        setFormOpen(true);
                      }}
                      className="p-1.5 rounded hover:bg-[var(--bg-hover)]"
                      style={{ color: 'var(--text-secondary)' }}
                      title="Edit flashcard"
                    >
                      <Edit3 size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(card)}
                      className="p-1.5 rounded hover:bg-[var(--danger-soft)]"
                      style={{ color: 'var(--danger)' }}
                      title="Delete flashcard"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Flashcard Modal */}
      <FlashcardFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingCard(null);
          setSourceKnowledge(null);
        }}
        initialCard={editingCard}
        sourceKnowledge={sourceKnowledge}
        collections={collections}
        availableTags={tags}
        defaultCollectionId={preferences?.defaultCollectionId || 'uncategorized'}
        onSubmit={(payload) => {
          if (editingCard) {
            return onEditFlashcard(editingCard.id, payload);
          }
          return onCreateFlashcard(payload);
        }}
      />

      {/* Pick Knowledge Item to Convert Modal */}
      <Modal
        open={knowledgePickerOpen}
        onClose={() => setKnowledgePickerOpen(false)}
        title="Convert Knowledge to Flashcard"
        subtitle="Select a saved knowledge item to write a flashcard from"
      >
        <div className="space-y-3">
          <div className="relative">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2"
              style={{ color: 'var(--text-muted)' }}
            />
            <input
              type="text"
              value={knowledgeSearch}
              onChange={(e) => setKnowledgeSearch(e.target.value)}
              placeholder="Filter your saved knowledge..."
              className="rt-input w-full pl-8 pr-3 py-1.5 text-xs"
            />
          </div>

          <div className="space-y-1.5 max-h-72 overflow-y-auto">
            {filteredKnowledgeChoices.length === 0 ? (
              <div className="py-6 text-center text-xs" style={{ color: 'var(--text-secondary)' }}>
                No matching knowledge items found.
              </div>
            ) : (
              filteredKnowledgeChoices.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setKnowledgePickerOpen(false);
                    setEditingCard(null);
                    setSourceKnowledge(item);
                    setFormOpen(true);
                  }}
                  className="w-full text-left p-2.5 rounded-lg border transition-colors hover:bg-[var(--bg-hover)]"
                  style={{ borderColor: 'var(--border-color)' }}
                >
                  <div className="text-xs font-semibold truncate" style={{ color: 'var(--text-main)' }}>
                    {item.title}
                  </div>
                  <div className="text-[11px] line-clamp-2 mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                    {item.content}
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      </Modal>

      {/* Delete Flashcard Confirmation */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Flashcard"
        maxWidth="max-w-sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className="rt-btn-secondary px-3 py-1.5 rounded-lg text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={async () => {
                if (deleteTarget) {
                  await onDeleteFlashcard(deleteTarget.id);
                  setDeleteTarget(null);
                }
              }}
              className="px-3 py-1.5 rounded-lg text-xs font-medium text-white"
              style={{ backgroundColor: 'var(--danger)' }}
            >
              Delete
            </button>
          </>
        }
      >
        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          Delete this flashcard (<strong style={{ color: 'var(--text-main)' }}>“{deleteTarget?.question}”</strong>)? This action cannot be undone.
        </p>
      </Modal>
    </div>
  );
}
