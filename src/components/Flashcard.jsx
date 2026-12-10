import { AlertTriangle, Edit3, RotateCw, Trash2 } from 'lucide-react';
import React from 'react';

export function Flashcard({
  card,
  collection,
  flipped,
  onFlip,
  onToggleDifficult,
  onEdit,
  onDelete,
}) {
  return (
    <div className="rt-flip-scene w-full">
      <div
        role="button"
        tabIndex={0}
        onClick={onFlip}
        onKeyDown={(e) => {
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            onFlip?.();
          }
        }}
        aria-pressed={flipped}
        aria-label={flipped ? 'Flashcard answer side. Click to flip to question.' : 'Flashcard question side. Click to reveal answer.'}
        className={`rt-flip-card min-h-[260px] sm:min-h-[290px] cursor-pointer focus:outline-none ${
          flipped ? 'is-flipped' : ''
        }`}
      >
        {/* Front (Question) */}
        <div
          className="rt-flip-face rt-surface absolute inset-0 rounded-2xl p-5 sm:p-6 flex flex-col justify-between"
          style={{ boxShadow: 'var(--shadow-sm)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md"
                style={{
                  backgroundColor: 'var(--primary-soft)',
                  color: 'var(--primary)',
                }}
              >
                Question
              </span>
              {collection && (
                <span
                  className="inline-flex items-center gap-1.5 text-[11px] font-medium truncate"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: collection.color }}
                  />
                  {collection.name}
                </span>
              )}
            </div>

            <div
              className="flex items-center gap-1"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => onToggleDifficult?.(card.id)}
                className="px-2 py-1 rounded-md text-[11px] font-medium flex items-center gap-1 transition-colors"
                style={{
                  backgroundColor: card.isDifficult ? 'var(--warning-soft)' : 'var(--bg-subtle)',
                  color: card.isDifficult ? 'var(--warning)' : 'var(--text-secondary)',
                }}
                title="Mark as difficult"
              >
                <AlertTriangle size={11} />
                <span>{card.isDifficult ? 'Difficult' : 'Mark hard'}</span>
              </button>
              <button
                type="button"
                onClick={() => onEdit?.(card)}
                className="p-1.5 rounded-md hover:bg-[var(--bg-hover)]"
                style={{ color: 'var(--text-secondary)' }}
                title="Edit flashcard"
                aria-label="Edit flashcard"
              >
                <Edit3 size={13} />
              </button>
              <button
                type="button"
                onClick={() => onDelete?.(card)}
                className="p-1.5 rounded-md hover:bg-[var(--danger-soft)]"
                style={{ color: 'var(--danger)' }}
                title="Delete flashcard"
                aria-label="Delete flashcard"
              >
                <Trash2 size={13} />
              </button>
            </div>
          </div>

          <div className="my-auto py-4 text-center">
            <p
              className="text-base sm:text-lg font-medium leading-relaxed whitespace-pre-wrap"
              style={{ color: 'var(--text-main)' }}
            >
              {card.question}
            </p>
          </div>

          <div className="flex items-center justify-between gap-2 text-[11px]" style={{ color: 'var(--text-muted)' }}>
            <div className="flex flex-wrap gap-1">
              {card.tags?.map((tag) => (
                <span
                  key={tag}
                  className="px-1.5 py-0.5 rounded"
                  style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)' }}
                >
                  #{tag}
                </span>
              ))}
            </div>
            <span className="inline-flex items-center gap-1 shrink-0">
              <RotateCw size={11} />
              Click or Space to flip
            </span>
          </div>
        </div>

        {/* Back (Answer & Explanation) */}
        <div
          className="rt-flip-face rt-flip-back rt-surface absolute inset-0 rounded-2xl p-5 sm:p-6 flex flex-col justify-between"
          style={{
            boxShadow: 'var(--shadow-sm)',
            borderColor: 'var(--primary)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className="text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md"
              style={{
                backgroundColor: 'var(--success-soft)',
                color: 'var(--success)',
              }}
            >
              Answer
            </span>

            <div
              className="flex items-center gap-1"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => onToggleDifficult?.(card.id)}
                className="px-2 py-1 rounded-md text-[11px] font-medium flex items-center gap-1 transition-colors"
                style={{
                  backgroundColor: card.isDifficult ? 'var(--warning-soft)' : 'var(--bg-subtle)',
                  color: card.isDifficult ? 'var(--warning)' : 'var(--text-secondary)',
                }}
              >
                <AlertTriangle size={11} />
                <span>{card.isDifficult ? 'Difficult' : 'Mark hard'}</span>
              </button>
              <button
                type="button"
                onClick={() => onEdit?.(card)}
                className="p-1.5 rounded-md hover:bg-[var(--bg-hover)]"
                style={{ color: 'var(--text-secondary)' }}
                aria-label="Edit flashcard"
              >
                <Edit3 size={13} />
              </button>
              <button
                type="button"
                onClick={() => onDelete?.(card)}
                className="p-1.5 rounded-md hover:bg-[var(--danger-soft)]"
                style={{ color: 'var(--danger)' }}
                aria-label="Delete flashcard"
              >
                <Trash2 size={13} />
              </button>
            </div>
          </div>

          <div className="my-auto py-3 space-y-3 overflow-y-auto max-h-[175px]">
            <p
              className="text-base font-medium leading-relaxed text-center whitespace-pre-wrap"
              style={{ color: 'var(--text-main)' }}
            >
              {card.answer}
            </p>
            {card.explanation && (
              <div
                className="p-3 rounded-xl text-xs leading-relaxed"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <span className="font-semibold" style={{ color: 'var(--text-main)' }}>
                  Explanation:{' '}
                </span>
                {card.explanation}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end text-[11px]" style={{ color: 'var(--text-muted)' }}>
            <span className="inline-flex items-center gap-1">
              <RotateCw size={11} />
              Click or Space to flip back
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
