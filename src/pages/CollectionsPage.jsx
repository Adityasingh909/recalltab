import {
  AlertCircle,
  Check,
  Edit3,
  FolderKanban,
  Hash,
  Plus,
  Trash2,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { EmptyState } from '../components/EmptyState.jsx';
import { Modal } from '../components/Modal.jsx';
import {
  COLLECTION_COLORS,
  UNCATEGORIZED_COLLECTION_ID,
} from '../data/defaultCollections.js';

export function CollectionsPage({
  collections = [],
  tags = [],
  knowledge = [],
  flashcards = [],
  onCreateCollection,
  onRenameCollection,
  onDeleteCollection,
  onCreateTag,
  onRenameTag,
  onDeleteTag,
  onOpenCollectionInLibrary,
  onOpenTagInLibrary,
}) {
  const [newColName, setNewColName] = useState('');
  const [newColColor, setNewColColor] = useState(COLLECTION_COLORS[0]);
  const [colError, setColError] = useState('');

  const [editingCol, setEditingCol] = useState(null);
  const [editColName, setEditColName] = useState('');
  const [editColColor, setEditColColor] = useState(COLLECTION_COLORS[0]);
  const [editColError, setEditColError] = useState('');
  const [deleteColTarget, setDeleteColTarget] = useState(null);

  const [newTagName, setNewTagName] = useState('');
  const [tagError, setTagError] = useState('');
  const [editingTag, setEditingTag] = useState(null);
  const [editTagValue, setEditTagValue] = useState('');
  const [deleteTagTarget, setDeleteTagTarget] = useState(null);

  const collectionStats = useMemo(() => {
    const kMap = new Map();
    const fMap = new Map();
    for (const item of knowledge) {
      kMap.set(item.collectionId, (kMap.get(item.collectionId) || 0) + 1);
    }
    for (const card of flashcards) {
      fMap.set(card.collectionId, (fMap.get(card.collectionId) || 0) + 1);
    }
    return collections.map((c) => ({
      ...c,
      knowledgeCount: kMap.get(c.id) || 0,
      flashcardsCount: fMap.get(c.id) || 0,
    }));
  }, [collections, knowledge, flashcards]);

  const tagStats = useMemo(() => {
    const counts = new Map();
    for (const tag of tags) counts.set(tag.toLowerCase(), { name: tag, count: 0 });
    for (const item of knowledge) {
      for (const tag of item.tags || []) {
        const key = tag.toLowerCase();
        const entry = counts.get(key) || { name: tag, count: 0 };
        entry.count += 1;
        counts.set(key, entry);
      }
    }
    for (const card of flashcards) {
      for (const tag of card.tags || []) {
        const key = tag.toLowerCase();
        const entry = counts.get(key) || { name: tag, count: 0 };
        entry.count += 1;
        counts.set(key, entry);
      }
    }
    return Array.from(counts.values()).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [tags, knowledge, flashcards]);

  const handleAddCollection = async (e) => {
    e.preventDefault();
    setColError('');
    const res = await onCreateCollection({ name: newColName, color: newColColor });
    if (!res?.ok) {
      setColError(res?.error || 'Could not create collection.');
      return;
    }
    setNewColName('');
  };

  const handleSaveCollectionEdit = async (e) => {
    e.preventDefault();
    setEditColError('');
    const res = await onRenameCollection(editingCol.id, editColName, editColColor);
    if (!res?.ok) {
      setEditColError(res?.error || 'Could not update collection.');
      return;
    }
    setEditingCol(null);
  };

  const handleAddTag = async (e) => {
    e.preventDefault();
    setTagError('');
    const res = await onCreateTag(newTagName);
    if (!res?.ok) {
      setTagError(res?.error || 'Could not create tag.');
      return;
    }
    setNewTagName('');
  };

  return (
    <div className="space-y-6">
      {/* Collections Section */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold" style={{ color: 'var(--text-main)' }}>
              Collections
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Group saved concepts and flashcards by topic. Deleting a collection safely moves its items to Uncategorized.
            </p>
          </div>
        </div>

        {/* Create Collection Form */}
        <form onSubmit={handleAddCollection} className="rt-surface rounded-xl p-3 space-y-2.5">
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={newColName}
              onChange={(e) => setNewColName(e.target.value)}
              placeholder="New collection name (e.g. System Design)..."
              className="rt-input flex-1 px-3 py-1.5 text-xs"
            />
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {COLLECTION_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setNewColColor(color)}
                    className="w-5 h-5 rounded-full flex items-center justify-center transition-transform"
                    style={{
                      backgroundColor: color,
                      transform: newColColor === color ? 'scale(1.15)' : 'scale(1)',
                      boxShadow: newColColor === color ? '0 0 0 2px var(--bg-surface), 0 0 0 3.5px var(--text-main)' : 'none',
                    }}
                    aria-label={`Select color ${color}`}
                  >
                    {newColColor === color && <Check size={10} color="#fff" />}
                  </button>
                ))}
              </div>
              <button
                type="submit"
                className="rt-btn-primary px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1 shrink-0"
              >
                <Plus size={13} />
                <span>Create</span>
              </button>
            </div>
          </div>

          {colError && (
            <div className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--danger)' }}>
              <AlertCircle size={13} />
              <span>{colError}</span>
            </div>
          )}
        </form>

        {/* Collection Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {collectionStats.map((col) => {
            const isProtected = col.id === UNCATEGORIZED_COLLECTION_ID;
            return (
              <div
                key={col.id}
                className="rt-surface rounded-xl p-3.5 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenCollectionInLibrary?.(col.id)}
                    className="flex items-center gap-2 min-w-0 text-left group"
                  >
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: col.color }}
                    />
                    <span
                      className="text-xs font-semibold truncate group-hover:underline"
                      style={{ color: 'var(--text-main)' }}
                    >
                      {col.name}
                    </span>
                  </button>

                  {!isProtected && (
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCol(col);
                          setEditColName(col.name);
                          setEditColColor(col.color);
                          setEditColError('');
                        }}
                        className="p-1.5 rounded-md hover:bg-[var(--bg-hover)]"
                        style={{ color: 'var(--text-secondary)' }}
                        title="Rename collection"
                        aria-label={`Rename ${col.name}`}
                      >
                        <Edit3 size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteColTarget(col)}
                        className="p-1.5 rounded-md hover:bg-[var(--danger-soft)]"
                        style={{ color: 'var(--danger)' }}
                        title="Delete collection"
                        aria-label={`Delete ${col.name}`}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                  <span className="tabular-nums">
                    {col.knowledgeCount} knowledge • {col.flashcardsCount} cards
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenCollectionInLibrary?.(col.id)}
                    className="font-medium hover:underline"
                    style={{ color: 'var(--primary)' }}
                  >
                    Browse
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Tags Section */}
      <section className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold" style={{ color: 'var(--text-main)' }}>
            Tags
          </h2>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Create reusable labels to cross-reference concepts across collections.
          </p>
        </div>

        <form onSubmit={handleAddTag} className="rt-surface rounded-xl p-3 space-y-2">
          <div className="flex gap-2">
            <input
              type="text"
              value={newTagName}
              onChange={(e) => setNewTagName(e.target.value)}
              placeholder="Create a custom tag (e.g. TypeScript, PostgreSQL, Graphs)..."
              className="rt-input flex-1 px-3 py-1.5 text-xs"
            />
            <button
              type="submit"
              className="rt-btn-primary px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1 shrink-0"
            >
              <Plus size={13} />
              <span>Add Tag</span>
            </button>
          </div>
          {tagError && (
            <div className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--danger)' }}>
              <AlertCircle size={13} />
              <span>{tagError}</span>
            </div>
          )}
        </form>

        {tagStats.length === 0 ? (
          <EmptyState
            icon={Hash}
            title="No tags yet"
            description="Create tags here or add them while saving knowledge snippets."
          />
        ) : (
          <div className="rt-surface rounded-xl p-3.5 flex flex-wrap gap-2">
            {tagStats.map((entry) => (
              <div
                key={entry.name}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-color)',
                }}
              >
                <button
                  type="button"
                  onClick={() => onOpenTagInLibrary?.(entry.name)}
                  className="font-medium hover:underline flex items-center gap-1"
                  style={{ color: 'var(--text-main)' }}
                >
                  <span>#{entry.name}</span>
                  <span className="text-[10px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                    ({entry.count})
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingTag(entry.name);
                    setEditTagValue(entry.name);
                  }}
                  className="p-0.5 rounded hover:bg-[var(--bg-hover)]"
                  style={{ color: 'var(--text-secondary)' }}
                  title="Rename tag"
                >
                  <Edit3 size={11} />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTagTarget(entry.name)}
                  className="p-0.5 rounded hover:bg-[var(--danger-soft)]"
                  style={{ color: 'var(--danger)' }}
                  title="Delete tag"
                >
                  <Trash2 size={11} />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Rename Collection Modal */}
      <Modal
        open={Boolean(editingCol)}
        onClose={() => setEditingCol(null)}
        title="Rename Collection"
        maxWidth="max-w-sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setEditingCol(null)}
              className="rt-btn-secondary px-3 py-1.5 rounded-lg text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="rename-collection-form"
              className="rt-btn-primary px-3 py-1.5 rounded-lg text-xs font-medium"
            >
              Save
            </button>
          </>
        }
      >
        <form id="rename-collection-form" onSubmit={handleSaveCollectionEdit} className="space-y-3">
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-main)' }}>
              Collection Name
            </label>
            <input
              type="text"
              value={editColName}
              onChange={(e) => setEditColName(e.target.value)}
              className="rt-input w-full px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-main)' }}>
              Accent Color
            </label>
            <div className="flex items-center gap-2">
              {COLLECTION_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setEditColColor(color)}
                  className="w-5 h-5 rounded-full flex items-center justify-center"
                  style={{
                    backgroundColor: color,
                    boxShadow:
                      editColColor === color
                        ? '0 0 0 2px var(--bg-surface), 0 0 0 3.5px var(--text-main)'
                        : 'none',
                  }}
                >
                  {editColColor === color && <Check size={10} color="#fff" />}
                </button>
              ))}
            </div>
          </div>
          {editColError && (
            <p className="text-xs" style={{ color: 'var(--danger)' }}>
              {editColError}
            </p>
          )}
        </form>
      </Modal>

      {/* Delete Collection Confirmation */}
      <Modal
        open={Boolean(deleteColTarget)}
        onClose={() => setDeleteColTarget(null)}
        title="Delete Collection"
        maxWidth="max-w-sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setDeleteColTarget(null)}
              className="rt-btn-secondary px-3 py-1.5 rounded-lg text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={async () => {
                if (deleteColTarget) {
                  await onDeleteCollection(deleteColTarget.id);
                  setDeleteColTarget(null);
                }
              }}
              className="px-3 py-1.5 rounded-lg text-xs font-medium text-white"
              style={{ backgroundColor: 'var(--danger)' }}
            >
              Delete Collection
            </button>
          </>
        }
      >
        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          Delete <strong style={{ color: 'var(--text-main)' }}>“{deleteColTarget?.name}”</strong>? Your saved knowledge items and flashcards will{' '}
          <strong style={{ color: 'var(--text-main)' }}>not be deleted</strong> — they will be moved to Uncategorized.
        </p>
      </Modal>

      {/* Rename Tag Modal */}
      <Modal
        open={Boolean(editingTag)}
        onClose={() => setEditingTag(null)}
        title="Rename Tag"
        maxWidth="max-w-sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setEditingTag(null)}
              className="rt-btn-secondary px-3 py-1.5 rounded-lg text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={async () => {
                if (editingTag && editTagValue.trim()) {
                  await onRenameTag(editingTag, editTagValue);
                  setEditingTag(null);
                }
              }}
              className="rt-btn-primary px-3 py-1.5 rounded-lg text-xs font-medium"
            >
              Save
            </button>
          </>
        }
      >
        <div className="space-y-2">
          <label className="block text-xs font-medium" style={{ color: 'var(--text-main)' }}>
            New tag name for #{editingTag}
          </label>
          <input
            type="text"
            value={editTagValue}
            onChange={(e) => setEditTagValue(e.target.value)}
            className="rt-input w-full px-3 py-2 text-xs"
          />
        </div>
      </Modal>

      {/* Delete Tag Confirmation */}
      <Modal
        open={Boolean(deleteTagTarget)}
        onClose={() => setDeleteTagTarget(null)}
        title="Delete Tag"
        maxWidth="max-w-sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setDeleteTagTarget(null)}
              className="rt-btn-secondary px-3 py-1.5 rounded-lg text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={async () => {
                if (deleteTagTarget) {
                  await onDeleteTag(deleteTagTarget);
                  setDeleteTagTarget(null);
                }
              }}
              className="px-3 py-1.5 rounded-lg text-xs font-medium text-white"
              style={{ backgroundColor: 'var(--danger)' }}
            >
              Remove Tag
            </button>
          </>
        }
      >
        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          Remove <strong style={{ color: 'var(--text-main)' }}>#{deleteTagTarget}</strong> from your tags list and from any items currently using it? The items themselves will remain saved.
        </p>
      </Modal>
    </div>
  );
}
