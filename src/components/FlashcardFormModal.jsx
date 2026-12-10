import { AlertCircle, BookOpen } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { Modal } from './Modal.jsx';
import { TagInput } from './TagInput.jsx';

export function FlashcardFormModal({
  open,
  onClose,
  initialCard = null,
  sourceKnowledge = null,
  collections = [],
  availableTags = [],
  defaultCollectionId = 'uncategorized',
  onSubmit,
}) {
  const isEditing = Boolean(initialCard?.id);

  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [explanation, setExplanation] = useState('');
  const [collectionId, setCollectionId] = useState(defaultCollectionId);
  const [tags, setTags] = useState([]);
  const [isDifficult, setIsDifficult] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');

    if (initialCard) {
      setQuestion(initialCard.question || '');
      setAnswer(initialCard.answer || '');
      setExplanation(initialCard.explanation || '');
      setCollectionId(initialCard.collectionId || defaultCollectionId);
      setTags(initialCard.tags || []);
      setIsDifficult(Boolean(initialCard.isDifficult));
    } else if (sourceKnowledge) {
      setQuestion('');
      setAnswer('');
      setExplanation(sourceKnowledge.notes || '');
      setCollectionId(sourceKnowledge.collectionId || defaultCollectionId);
      setTags(sourceKnowledge.tags || []);
      setIsDifficult(false);
    } else {
      setQuestion('');
      setAnswer('');
      setExplanation('');
      setCollectionId(defaultCollectionId);
      setTags([]);
      setIsDifficult(false);
    }
  }, [open, initialCard, sourceKnowledge, defaultCollectionId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!question.trim() || !answer.trim()) {
      setError('Please provide both a question and an answer.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await onSubmit({
        question: question.trim(),
        answer: answer.trim(),
        explanation: explanation.trim(),
        collectionId,
        tags,
        isDifficult,
        sourceKnowledgeId: sourceKnowledge?.id || initialCard?.sourceKnowledgeId || null,
      });

      if (res && !res.ok) {
        setError(res.error || 'Could not save flashcard.');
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
      title={
        isEditing
          ? 'Edit Flashcard'
          : sourceKnowledge
            ? 'Convert Knowledge to Flashcard'
            : 'Create Flashcard'
      }
      subtitle={
        sourceKnowledge
          ? 'Write your own question and answer based on your saved snippet'
          : 'Create an active recall flashcard'
      }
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
            form="flashcard-form"
            disabled={submitting}
            className="rt-btn-primary px-3.5 py-1.5 rounded-lg text-xs font-medium disabled:opacity-60"
          >
            {submitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Flashcard'}
          </button>
        </>
      }
    >
      <form id="flashcard-form" onSubmit={handleSubmit} className="space-y-3">
        {sourceKnowledge && (
          <div
            className="p-3 rounded-xl border space-y-1"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-color)',
            }}
          >
            <div className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: 'var(--primary)' }}>
              <BookOpen size={12} />
              <span>Reference Knowledge Item</span>
            </div>
            <div className="text-xs font-medium" style={{ color: 'var(--text-main)' }}>
              {sourceKnowledge.title}
            </div>
            <p
              className="text-[11px] leading-relaxed max-h-24 overflow-y-auto whitespace-pre-wrap"
              style={{ color: 'var(--text-secondary)' }}
            >
              {sourceKnowledge.content}
            </p>
          </div>
        )}

        <div>
          <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-main)' }}>
            Question
          </label>
          <textarea
            rows={2}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="e.g. What is a database index and what trade-off does it introduce?"
            className="rt-input w-full px-3 py-2 text-xs resize-y"
          />
        </div>

        <div>
          <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-main)' }}>
            Answer
          </label>
          <textarea
            rows={3}
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder="Write the concise answer you want to recall..."
            className="rt-input w-full px-3 py-2 text-xs resize-y"
          />
        </div>

        <div>
          <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-secondary)' }}>
            Explanation (optional)
          </label>
          <textarea
            rows={2}
            value={explanation}
            onChange={(e) => setExplanation(e.target.value)}
            placeholder="Extra context, complexity, or edge cases..."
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
                checked={isDifficult}
                onChange={(e) => setIsDifficult(e.target.checked)}
                className="rounded accent-[#635BFF]"
              />
              <span style={{ color: 'var(--text-main)' }}>Mark as difficult</span>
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
            placeholder="Add tags..."
          />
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
