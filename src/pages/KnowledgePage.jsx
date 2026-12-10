import {
  BookOpen,
  LayoutGrid,
  List,
  Plus,
  Search,
  Star,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { EmptyState } from '../components/EmptyState.jsx';
import { FlashcardFormModal } from '../components/FlashcardFormModal.jsx';
import { KnowledgeCard } from '../components/KnowledgeCard.jsx';
import { KnowledgeFormModal } from '../components/KnowledgeFormModal.jsx';
import { Modal } from '../components/Modal.jsx';
import { normalizeText } from '../utils/searchUtils.js';

export function KnowledgePage({
  knowledge = [],
  collections = [],
  tags = [],
  preferences,
  loading,
  initialCollectionFilter = 'all',
  initialTagFilter = 'all',
  initialSearchQuery = '',
  onAddKnowledge,
  onUpdateKnowledge,
  onDeleteKnowledge,
  onToggleFavorite,
  onUpdatePreferences,
  onCreateFlashcard,
}) {
  const [searchQuery, setSearchQuery] = useState(initialSearchQuery);
  const [collectionFilter, setCollectionFilter] = useState(initialCollectionFilter);
  const [tagFilter, setTagFilter] = useState(initialTagFilter);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [sortBy, setSortBy] = useState('newest');

  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [flashcardSource, setFlashcardSource] = useState(null);

  useEffect(() => {
    setCollectionFilter(initialCollectionFilter || 'all');
  }, [initialCollectionFilter]);

  useEffect(() => {
    setTagFilter(initialTagFilter || 'all');
  }, [initialTagFilter]);

  useEffect(() => {
    if (initialSearchQuery !== undefined) {
      setSearchQuery(initialSearchQuery);
    }
  }, [initialSearchQuery]);

  const viewMode = preferences?.knowledgeView || 'grid';

  const collectionMap = useMemo(() => {
    const map = new Map();
    for (const c of collections) map.set(c.id, c);
    return map;
  }, [collections]);

  const filteredItems = useMemo(() => {
    const q = normalizeText(searchQuery);
    const list = knowledge.filter((item) => {
      if (collectionFilter !== 'all' && item.collectionId !== collectionFilter) {
        return false;
      }
      if (
        tagFilter !== 'all' &&
        !(item.tags || []).some((t) => t.toLowerCase() === tagFilter.toLowerCase())
      ) {
        return false;
      }
      if (favoritesOnly && !item.isFavorite) {
        return false;
      }
      if (q) {
        const haystack = [
          item.title,
          item.content,
          item.notes,
          item.sourceTitle,
          item.sourceUrl,
          ...(item.tags || []),
        ]
          .map((s) => normalizeText(s))
          .join(' ');
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === 'newest') {
      sorted.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    } else if (sortBy === 'oldest') {
      sorted.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    } else if (sortBy === 'alpha') {
      sorted.sort((a, b) => a.title.localeCompare(b.title));
    }
    return sorted;
  }, [knowledge, searchQuery, collectionFilter, tagFilter, favoritesOnly, sortBy]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    collectionFilter !== 'all' ||
    tagFilter !== 'all' ||
    favoritesOnly;

  const clearFilters = () => {
    setSearchQuery('');
    setCollectionFilter('all');
    setTagFilter('all');
    setFavoritesOnly(false);
  };

  return (
    <div className="space-y-4">
      {/* Filter & Search Toolbar */}
      <div className="rt-surface rounded-xl p-3 space-y-2.5">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--text-muted)' }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search titles, content, notes, or tags..."
              className="rt-input w-full pl-8 pr-7 py-1.5 text-xs"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded hover:bg-[var(--bg-hover)]"
                style={{ color: 'var(--text-muted)' }}
                aria-label="Clear search"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingItem(null);
              setFormOpen(true);
            }}
            className="rt-btn-primary px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 shrink-0"
          >
            <Plus size={14} />
            <span>Add Knowledge</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={collectionFilter}
              onChange={(e) => setCollectionFilter(e.target.value)}
              aria-label="Filter by collection"
              className="rt-input px-2.5 py-1.5 text-xs"
            >
              <option value="all">All Collections</option>
              {collections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
              aria-label="Filter by tag"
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
              onClick={() => setFavoritesOnly((prev) => !prev)}
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium border inline-flex items-center gap-1 transition-colors"
              style={{
                backgroundColor: favoritesOnly ? 'var(--warning-soft)' : 'var(--bg-surface)',
                borderColor: favoritesOnly ? 'var(--warning)' : 'var(--border-color)',
                color: favoritesOnly ? 'var(--warning)' : 'var(--text-secondary)',
              }}
            >
              <Star size={12} fill={favoritesOnly ? 'currentColor' : 'none'} />
              <span>Favorites</span>
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="text-xs font-medium hover:underline px-1"
                style={{ color: 'var(--primary)' }}
              >
                Reset
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort knowledge items"
              className="rt-input px-2.5 py-1.5 text-xs"
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="alpha">Alphabetical (A–Z)</option>
            </select>

            <div
              className="inline-flex rounded-lg border p-0.5"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-color)',
              }}
            >
              <button
                type="button"
                onClick={() => onUpdatePreferences?.({ knowledgeView: 'grid' })}
                className="p-1.5 rounded-md transition-colors"
                style={{
                  backgroundColor: viewMode === 'grid' ? 'var(--bg-surface)' : 'transparent',
                  color: viewMode === 'grid' ? 'var(--text-main)' : 'var(--text-muted)',
                }}
                title="Grid view"
                aria-label="Grid view"
              >
                <LayoutGrid size={13} />
              </button>
              <button
                type="button"
                onClick={() => onUpdatePreferences?.({ knowledgeView: 'list' })}
                className="p-1.5 rounded-md transition-colors"
                style={{
                  backgroundColor: viewMode === 'list' ? 'var(--bg-surface)' : 'transparent',
                  color: viewMode === 'list' ? 'var(--text-main)' : 'var(--text-muted)',
                }}
                title="List view"
                aria-label="List view"
              >
                <List size={13} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Results Header */}
      <div className="flex items-center justify-between px-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
        <span>
          Showing <strong style={{ color: 'var(--text-main)' }}>{filteredItems.length}</strong> of{' '}
          {knowledge.length} saved {knowledge.length === 1 ? 'item' : 'items'}
        </span>
      </div>

      {/* Content State */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="rt-surface rounded-xl p-4 h-36 animate-pulse"
              style={{ opacity: 0.7 }}
            />
          ))}
        </div>
      ) : knowledge.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="Your knowledge library is empty"
          description="Select text on any webpage and click the RecallTab icon, use the right-click menu, or add a note manually."
          action={
            <button
              type="button"
              onClick={() => {
                setEditingItem(null);
                setFormOpen(true);
              }}
              className="rt-btn-primary px-3.5 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5"
            >
              <Plus size={14} />
              <span>Add First Knowledge Item</span>
            </button>
          }
        />
      ) : filteredItems.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No matching knowledge items"
          description="Try adjusting your search query, collection filter, or selected tag."
          action={
            <button
              type="button"
              onClick={clearFilters}
              className="rt-btn-secondary px-3 py-1.5 rounded-lg text-xs font-medium"
            >
              Clear Filters
            </button>
          }
        />
      ) : viewMode === 'list' ? (
        <div className="space-y-2.5">
          {filteredItems.map((item) => (
            <KnowledgeCard
              key={item.id}
              item={item}
              collection={collectionMap.get(item.collectionId)}
              viewMode="list"
              searchQuery={searchQuery}
              onEdit={(it) => {
                setEditingItem(it);
                setFormOpen(true);
              }}
              onDelete={(it) => setDeleteTarget(it)}
              onToggleFavorite={onToggleFavorite}
              onConvertToFlashcard={(it) => setFlashcardSource(it)}
              onTagClick={(tag) => setTagFilter(tag)}
              onCollectionClick={(colId) => setCollectionFilter(colId)}
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredItems.map((item) => (
            <KnowledgeCard
              key={item.id}
              item={item}
              collection={collectionMap.get(item.collectionId)}
              viewMode="grid"
              searchQuery={searchQuery}
              onEdit={(it) => {
                setEditingItem(it);
                setFormOpen(true);
              }}
              onDelete={(it) => setDeleteTarget(it)}
              onToggleFavorite={onToggleFavorite}
              onConvertToFlashcard={(it) => setFlashcardSource(it)}
              onTagClick={(tag) => setTagFilter(tag)}
              onCollectionClick={(colId) => setCollectionFilter(colId)}
            />
          ))}
        </div>
      )}

      {/* Create / Edit Knowledge Modal */}
      <KnowledgeFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingItem(null);
        }}
        initialItem={editingItem}
        collections={collections}
        availableTags={tags}
        defaultCollectionId={preferences?.defaultCollectionId || 'uncategorized'}
        onSubmit={async (payload, options) => {
          if (editingItem) {
            return onUpdateKnowledge(editingItem.id, payload);
          }
          return onAddKnowledge(payload, options);
        }}
      />

      {/* Convert Knowledge to Flashcard Modal */}
      <FlashcardFormModal
        open={Boolean(flashcardSource)}
        onClose={() => setFlashcardSource(null)}
        sourceKnowledge={flashcardSource}
        collections={collections}
        availableTags={tags}
        defaultCollectionId={preferences?.defaultCollectionId || 'uncategorized'}
        onSubmit={(payload) => onCreateFlashcard(payload)}
      />

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Knowledge Item"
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
                  await onDeleteKnowledge(deleteTarget.id);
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
          Are you sure you want to delete{' '}
          <strong style={{ color: 'var(--text-main)' }}>“{deleteTarget?.title}”</strong>? This action cannot be undone.
        </p>
      </Modal>
    </div>
  );
}
