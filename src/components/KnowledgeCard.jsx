import {
  Check,
  Copy,
  Edit3,
  ExternalLink,
  Layers,
  Star,
  Trash2,
} from 'lucide-react';
import React, { useState } from 'react';
import { openUrlInNewTab } from '../services/messagingService.js';
import { formatDueStatus, formatShortDate } from '../utils/dateUtils.js';
import { extractHostname } from '../utils/searchUtils.js';
import { HighlightedText } from './HighlightedText.jsx';

export function KnowledgeCard({
  item,
  collection,
  viewMode = 'grid',
  searchQuery = '',
  onEdit,
  onDelete,
  onToggleFavorite,
  onConvertToFlashcard,
  onTagClick,
  onCollectionClick,
}) {
  const [copied, setCopied] = useState(false);

  const host = extractHostname(item.sourceUrl) || item.sourceTitle;
  const dueInfo = formatDueStatus(item.review?.nextReviewAt);

  const handleCopy = async (e) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(item.content || item.title);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard failures cleanly.
    }
  };

  const duePillStyle =
    dueInfo.status === 'overdue'
      ? { backgroundColor: 'var(--warning-soft)', color: 'var(--warning)' }
      : dueInfo.status === 'due'
        ? { backgroundColor: 'var(--primary-soft)', color: 'var(--primary)' }
        : { backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)' };

  if (viewMode === 'list') {
    return (
      <article className="rt-surface rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors hover:border-[var(--border-strong)]">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            {collection && (
              <button
                type="button"
                onClick={() => onCollectionClick?.(collection.id)}
                className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-full hover:opacity-80"
                style={{
                  backgroundColor: `${collection.color}18`,
                  color: collection.color,
                }}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: collection.color }}
                />
                {collection.name}
              </button>
            )}
            <span
              className="text-[11px] font-medium px-2 py-0.5 rounded-full"
              style={duePillStyle}
            >
              {dueInfo.label}
            </span>
            {host && (
              <span className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                {host}
              </span>
            )}
            <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              • {formatShortDate(item.createdAt)}
            </span>
          </div>

          <h3 className="text-sm font-semibold truncate" style={{ color: 'var(--text-main)' }}>
            <HighlightedText text={item.title} query={searchQuery} />
          </h3>

          <p
            className="text-xs line-clamp-2 leading-relaxed"
            style={{ color: 'var(--text-secondary)' }}
          >
            <HighlightedText text={item.content} query={searchQuery} />
          </p>

          {item.tags?.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-0.5">
              {item.tags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => onTagClick?.(tag)}
                  className="text-[11px] px-1.5 py-0.5 rounded hover:opacity-80"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  #<HighlightedText text={tag} query={searchQuery} />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0 self-end sm:self-center">
          <button
            type="button"
            onClick={() => onToggleFavorite?.(item.id)}
            className="p-1.5 rounded-lg hover:bg-[var(--bg-hover)] transition-colors"
            style={{ color: item.isFavorite ? 'var(--warning)' : 'var(--text-muted)' }}
            title={item.isFavorite ? 'Remove favorite' : 'Mark favorite'}
            aria-label={item.isFavorite ? 'Remove favorite' : 'Mark favorite'}
          >
            <Star size={14} fill={item.isFavorite ? 'currentColor' : 'none'} />
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="p-1.5 rounded-lg hover:bg-[var(--bg-hover)] transition-colors"
            style={{ color: copied ? 'var(--success)' : 'var(--text-secondary)' }}
            title="Copy content"
            aria-label="Copy content"
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
          </button>
          {item.sourceUrl && (
            <button
              type="button"
              onClick={() => openUrlInNewTab(item.sourceUrl)}
              className="p-1.5 rounded-lg hover:bg-[var(--bg-hover)] transition-colors"
              style={{ color: 'var(--text-secondary)' }}
              title="Open source in new tab"
              aria-label="Open source in new tab"
            >
              <ExternalLink size={14} />
            </button>
          )}
          <button
            type="button"
            onClick={() => onConvertToFlashcard?.(item)}
            className="p-1.5 rounded-lg hover:bg-[var(--bg-hover)] transition-colors"
            style={{ color: 'var(--text-secondary)' }}
            title="Create flashcard from item"
            aria-label="Create flashcard from item"
          >
            <Layers size={14} />
          </button>
          <button
            type="button"
            onClick={() => onEdit?.(item)}
            className="p-1.5 rounded-lg hover:bg-[var(--bg-hover)] transition-colors"
            style={{ color: 'var(--text-secondary)' }}
            title="Edit item"
            aria-label="Edit item"
          >
            <Edit3 size={14} />
          </button>
          <button
            type="button"
            onClick={() => onDelete?.(item)}
            className="p-1.5 rounded-lg hover:bg-[var(--danger-soft)] transition-colors"
            style={{ color: 'var(--danger)' }}
            title="Delete item"
            aria-label="Delete item"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </article>
    );
  }

  return (
    <article className="rt-surface rounded-xl p-4 flex flex-col justify-between gap-3 transition-colors hover:border-[var(--border-strong)]">
      <div className="space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap min-w-0">
            {collection && (
              <button
                type="button"
                onClick={() => onCollectionClick?.(collection.id)}
                className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-full hover:opacity-80 max-w-full truncate"
                style={{
                  backgroundColor: `${collection.color}18`,
                  color: collection.color,
                }}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: collection.color }}
                />
                <span className="truncate">{collection.name}</span>
              </button>
            )}
            <span
              className="text-[11px] font-medium px-2 py-0.5 rounded-full"
              style={duePillStyle}
            >
              {dueInfo.label}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onToggleFavorite?.(item.id)}
            className="p-1 rounded-md hover:bg-[var(--bg-hover)] transition-colors shrink-0"
            style={{ color: item.isFavorite ? 'var(--warning)' : 'var(--text-muted)' }}
            title={item.isFavorite ? 'Remove favorite' : 'Mark favorite'}
            aria-label={item.isFavorite ? 'Remove favorite' : 'Mark favorite'}
          >
            <Star size={14} fill={item.isFavorite ? 'currentColor' : 'none'} />
          </button>
        </div>

        <div>
          <h3
            className="text-sm font-semibold leading-snug line-clamp-2"
            style={{ color: 'var(--text-main)' }}
          >
            <HighlightedText text={item.title} query={searchQuery} />
          </h3>

          <p
            className="text-xs mt-1.5 line-clamp-3 leading-relaxed whitespace-pre-line"
            style={{ color: 'var(--text-secondary)' }}
          >
            <HighlightedText text={item.content} query={searchQuery} />
          </p>
        </div>

        {item.notes && (
          <div
            className="px-2.5 py-1.5 rounded-lg text-[11px] line-clamp-2"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <span className="font-medium" style={{ color: 'var(--text-main)' }}>
              Note:{' '}
            </span>
            <HighlightedText text={item.notes} query={searchQuery} />
          </div>
        )}

        {item.tags?.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {item.tags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => onTagClick?.(tag)}
                className="text-[11px] px-2 py-0.5 rounded-md hover:opacity-80"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                #<HighlightedText text={tag} query={searchQuery} />
              </button>
            ))}
          </div>
        )}
      </div>

      <div
        className="pt-2.5 border-t flex items-center justify-between gap-2"
        style={{ borderColor: 'var(--border-color)' }}
      >
        <div className="min-w-0 flex items-center gap-1.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
          {host ? (
            item.sourceUrl ? (
              <button
                type="button"
                onClick={() => openUrlInNewTab(item.sourceUrl)}
                className="inline-flex items-center gap-1 truncate hover:underline"
                style={{ color: 'var(--text-secondary)' }}
                title={item.sourceUrl}
              >
                <span className="truncate">{host}</span>
                <ExternalLink size={10} className="shrink-0" />
              </button>
            ) : (
              <span className="truncate">{host}</span>
            )
          ) : (
            <span>Saved note</span>
          )}
          <span className="shrink-0">• {formatShortDate(item.createdAt)}</span>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className="p-1.5 rounded-md hover:bg-[var(--bg-hover)] transition-colors"
            style={{ color: copied ? 'var(--success)' : 'var(--text-secondary)' }}
            title="Copy content"
            aria-label="Copy content"
          >
            {copied ? <Check size={13} /> : <Copy size={13} />}
          </button>
          <button
            type="button"
            onClick={() => onConvertToFlashcard?.(item)}
            className="p-1.5 rounded-md hover:bg-[var(--bg-hover)] transition-colors"
            style={{ color: 'var(--text-secondary)' }}
            title="Convert to flashcard"
            aria-label="Convert to flashcard"
          >
            <Layers size={13} />
          </button>
          <button
            type="button"
            onClick={() => onEdit?.(item)}
            className="p-1.5 rounded-md hover:bg-[var(--bg-hover)] transition-colors"
            style={{ color: 'var(--text-secondary)' }}
            title="Edit knowledge"
            aria-label="Edit knowledge"
          >
            <Edit3 size={13} />
          </button>
          <button
            type="button"
            onClick={() => onDelete?.(item)}
            className="p-1.5 rounded-md hover:bg-[var(--danger-soft)] transition-colors"
            style={{ color: 'var(--danger)' }}
            title="Delete knowledge"
            aria-label="Delete knowledge"
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>
    </article>
  );
}
