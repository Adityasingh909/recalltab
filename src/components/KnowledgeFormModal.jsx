import { AlertCircle } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { suggestTitleFromText } from '../utils/searchUtils.js';
import { Modal } from './Modal.jsx';
import { TagInput } from './TagInput.jsx';

export function KnowledgeFormModal({
  open,
  onClose,
  initialItem = null,
  collections = [],
  availableTags = [],
  defaultCollectionId = 'uncategorized',
  onSubmit,
}) {
  const isEditing = Boolean(initialItem?.id);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [notes, setNotes] = useState('');
  const [sourceTitle, setSourceTitle] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [collectionId, setCollectionId] = useState(defaultCollectionId);
  const [tags, setTags] = useState([]);
  const [isFavorite, setIsFavorite] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    if (initialItem) {
      setTitle(initialItem.title || '');
      setContent(initialItem.content || '');
      setNotes(initialItem.notes || '');
      setSourceTitle(initialItem.sourceTitle || '');
      setSourceUrl(initialItem.sourceUrl || '');
      setCollectionId(initialItem.collectionId || defaultCollectionId);
      setTags(initialItem.tags || []);
      setIsFavorite(Boolean(initialItem.isFavorite));
    } else {
      setTitle('');
      setContent('');
      setNotes('');
      setSourceTitle('');
      setSourceUrl('');
      setCollectionId(defaultCollectionId);
      setTags([]);
      setIsFavorite(false);
    }
  }, [open, initialItem, defaultCollectionId]);

  const handleSave = async (e, allowDuplicate = false) => {
    e?.preventDefault();
    setError('');

    if (!content.trim() && !title.trim()) {
      setError('Please enter content or a title.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title: title.trim() || suggestTitleFromText(content, sourceTitle),
        content: content.trim() || title.trim(),
        notes: notes.trim(),
        sourceTitle: sourceTitle.trim(),
        sourceUrl: sourceUrl.trim(),
        collectionId,
        tags,
        isFavorite,
      };
      const res = await onSubmit(payload, { allowDuplicate });
      if (res?.duplicate) {
        setError(
          `A matching snippet ("${res.existingItem?.title}") already exists. Edit the content or save anyway.`
        );
        return;
      }
      if (res && !res.ok) {
        setError(res.error || 'Could not save knowledge item.');
        return;
      }
      onClose?.();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Edit Knowledge' : 'Add Knowledge'}
      subtitle={isEditing ? 'Update saved content, notes, and tags' : 'Save a concept, snippet, or note to your library'}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="rt-btn-secondary px-3 py-1.5 rounded-lg text-xs font-medium"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="knowledge-form"
            disabled={submitting}
            className="rt-btn-primary px-3.5 py-1.5 rounded-lg text-xs font-medium disabled:opacity-60"
          >
            {submitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Save Knowledge'}
          </button>
        </>
      }
    >
      <form id="knowledge-form" onSubmit={(e) => handleSave(e, false)} className="space-y-3">
        <div>
          <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-main)' }}>
            Title
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Understanding B-Tree Database Indexing"
            className="rt-input w-full px-3 py-2 text-xs"
          />
        </div>

        <div>
          <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-main)' }}>
            Content / Snippet
          </label>
          <textarea
            rows={4}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Paste or write the key concept, code snippet, or insight..."
            className="rt-input w-full px-3 py-2 text-xs leading-relaxed resize-y"
          />
        </div>

        <div>
          <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-main)' }}>
            Personal Notes
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Your own takeaway, mental model, or interview reminder..."
            className="rt-input w-full px-3 py-2 text-xs resize-y"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-main)' }}>
              Collection
            </label>
            <select
              value={collectionId}
              onChange={(e) => setCollectionId(e.target.value)}
              className="rt-input w-full px-3 py-2 text-xs"
            >
              {collections.map((col) => (
                <option key={col.id} value={col.id}>
                  {col.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end pb-1">
            <label className="inline-flex items-center gap-2 text-xs cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isFavorite}
                onChange={(e) => setIsFavorite(e.target.checked)}
                className="rounded accent-[#635BFF]"
              />
              <span style={{ color: 'var(--text-main)' }}>Mark as favorite</span>
            </label>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-main)' }}>
            Tags
          </label>
          <TagInput
            tags={tags}
            onChange={setTags}
            availableTags={availableTags}
            placeholder="Add tags (e.g. PostgreSQL, DSA)..."
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
              Source Website Title (optional)
            </label>
            <input
              type="text"
              value={sourceTitle}
              onChange={(e) => setSourceTitle(e.target.value)}
              placeholder="e.g. MDN Web Docs"
              className="rt-input w-full px-3 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
              Source URL (optional)
            </label>
            <input
              type="url"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://..."
              className="rt-input w-full px-3 py-1.5 text-xs"
            />
          </div>
        </div>

        {error && (
          <div
            className="p-2.5 rounded-lg text-xs flex items-start gap-2"
            style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
          >
            <AlertCircle size={14} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
      </form>
    </Modal>
  );
}
