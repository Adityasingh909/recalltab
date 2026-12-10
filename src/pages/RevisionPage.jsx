import {
  Calendar,
  CheckCircle2,
  ExternalLink,
  Eye,
  RotateCw,
  SkipForward,
  Sparkles,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { EmptyState } from '../components/EmptyState.jsx';
import { openUrlInNewTab } from '../services/messagingService.js';
import {
  classifyKnowledgeReviewState,
  previewReviewOptions,
} from '../services/revisionService.js';
import { formatDueStatus, formatShortDate } from '../utils/dateUtils.js';
import { extractHostname } from '../utils/searchUtils.js';

export function RevisionPage({
  knowledge = [],
  collections = [],
  revisionHistory = [],
  onRecordReview,
  onNavigateKnowledge,
}) {
  const [sessionQueueIds, setSessionQueueIds] = useState([]);
  const [missedIds, setMissedIds] = useState(new Set());
  const [revealed, setRevealed] = useState(false);
  const [completedInSession, setCompletedInSession] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const reviewState = useMemo(
    () => classifyKnowledgeReviewState(knowledge),
    [knowledge]
  );

  const knowledgeMap = useMemo(() => {
    const map = new Map();
    for (const item of knowledge) map.set(item.id, item);
    return map;
  }, [knowledge]);

  const collectionMap = useMemo(() => {
    const map = new Map();
    for (const c of collections) map.set(c.id, c);
    return map;
  }, [collections]);

  // Synchronize queue with due items while preserving in-session ordering & re-queued "Again" items.
  useEffect(() => {
    const dueIds = reviewState.dueNow.map((item) => item.id);
    setSessionQueueIds((prev) => {
      const stillDueSet = new Set(dueIds);
      const preserved = prev.filter((id) => stillDueSet.has(id));
      const preservedSet = new Set(preserved);
      const newlyDue = dueIds.filter((id) => !preservedSet.has(id));
      return [...preserved, ...newlyDue];
    });
  }, [reviewState.dueNow]);

  const currentItem = useMemo(() => {
    for (const id of sessionQueueIds) {
      const found = knowledgeMap.get(id);
      if (found) return found;
    }
    return null;
  }, [sessionQueueIds, knowledgeMap]);

  const ratingPreviews = useMemo(
    () => (currentItem ? previewReviewOptions(currentItem.review) : null),
    [currentItem]
  );

  const handleRate = async (rating) => {
    if (!currentItem || submitting) return;
    setSubmitting(true);
    try {
      const res = await onRecordReview(currentItem.id, rating);
      if (res?.ok) {
        setCompletedInSession((c) => c + 1);
        setRevealed(false);

        if (rating === 'again') {
          // Move missed item to the back of today's queue for another recall pass.
          setMissedIds((prev) => new Set(prev).add(currentItem.id));
          setSessionQueueIds((prev) => {
            const rest = prev.filter((id) => id !== currentItem.id);
            return [...rest, currentItem.id];
          });
        } else {
          setMissedIds((prev) => {
            const next = new Set(prev);
            next.delete(currentItem.id);
            return next;
          });
          setSessionQueueIds((prev) => prev.filter((id) => id !== currentItem.id));
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSkipForNow = () => {
    if (!currentItem) return;
    setRevealed(false);
    setSessionQueueIds((prev) => {
      const rest = prev.filter((id) => id !== currentItem.id);
      return [...rest, currentItem.id];
    });
  };

  const currentCollection = currentItem ? collectionMap.get(currentItem.collectionId) : null;
  const currentDueStatus = currentItem ? formatDueStatus(currentItem.review?.nextReviewAt) : null;
  const isRetryCard = currentItem ? missedIds.has(currentItem.id) : false;

  return (
    <div className="space-y-4">
      {/* Status Breakdown Header */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="rt-surface rounded-xl px-3.5 py-2.5">
          <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            Due today
          </div>
          <div className="text-lg font-semibold tabular-nums" style={{ color: 'var(--primary)' }}>
            {reviewState.dueToday.length}
          </div>
        </div>
        <div className="rt-surface rounded-xl px-3.5 py-2.5">
          <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            Overdue
          </div>
          <div
            className="text-lg font-semibold tabular-nums"
            style={{ color: reviewState.overdue.length > 0 ? 'var(--warning)' : 'var(--text-main)' }}
          >
            {reviewState.overdue.length}
          </div>
        </div>
        <div className="rt-surface rounded-xl px-3.5 py-2.5">
          <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            Upcoming
          </div>
          <div className="text-lg font-semibold tabular-nums" style={{ color: 'var(--text-main)' }}>
            {reviewState.upcoming.length}
          </div>
        </div>
        <div className="rt-surface rounded-xl px-3.5 py-2.5">
          <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            Total reviewed
          </div>
          <div className="text-lg font-semibold tabular-nums" style={{ color: 'var(--success)' }}>
            {revisionHistory.length}
          </div>
        </div>
      </div>

      {/* Main Active Revision Card */}
      {!currentItem ? (
        <div className="space-y-4">
          <EmptyState
            icon={knowledge.length === 0 ? Sparkles : CheckCircle2}
            title={
              knowledge.length === 0
                ? 'Nothing saved to revise yet'
                : completedInSession > 0
                  ? 'Daily revision complete!'
                  : 'All caught up for today'
            }
            description={
              knowledge.length === 0
                ? 'Save concepts from websites you read and come back here for spaced repetition reviews.'
                : completedInSession > 0
                  ? `Great work — you completed ${completedInSession} ${completedInSession === 1 ? 'review' : 'reviews'} this session.`
                  : 'You have no overdue or due items today. Check your upcoming schedule below.'
            }
            action={
              knowledge.length === 0 ? (
                <button
                  type="button"
                  onClick={onNavigateKnowledge}
                  className="rt-btn-primary px-3.5 py-2 rounded-lg text-xs font-medium"
                >
                  Go to My Knowledge
                </button>
              ) : null
            }
          />

          {reviewState.upcoming.length > 0 && (
            <div className="rt-surface rounded-xl p-4 space-y-2.5">
              <div className="flex items-center gap-2">
                <Calendar size={14} style={{ color: 'var(--primary)' }} />
                <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                  Upcoming Reviews ({reviewState.upcoming.length})
                </h3>
              </div>
              <div className="divide-y" style={{ borderColor: 'var(--border-color)' }}>
                {reviewState.upcoming.slice(0, 8).map((item) => {
                  const status = formatDueStatus(item.review?.nextReviewAt);
                  return (
                    <div key={item.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-medium" style={{ color: 'var(--text-main)' }}>
                        {item.title}
                      </span>
                      <span className="text-[11px] shrink-0" style={{ color: 'var(--text-secondary)' }}>
                        {status.label} ({formatShortDate(item.review?.nextReviewAt)})
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="rt-surface rounded-2xl p-5 sm:p-6 space-y-5" style={{ boxShadow: 'var(--shadow-sm)' }}>
          {/* Queue Progress & Metadata */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full tabular-nums"
                style={{ backgroundColor: 'var(--primary-soft)', color: 'var(--primary)' }}
              >
                {sessionQueueIds.length} remaining
              </span>

              {currentCollection && (
                <span
                  className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-0.5 rounded-full"
                  style={{
                    backgroundColor: `${currentCollection.color}18`,
                    color: currentCollection.color,
                  }}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: currentCollection.color }}
                  />
                  {currentCollection.name}
                </span>
              )}

              {currentDueStatus && (
                <span
                  className="text-[11px] font-medium px-2 py-0.5 rounded-full"
                  style={{
                    backgroundColor:
                      currentDueStatus.status === 'overdue'
                        ? 'var(--warning-soft)'
                        : 'var(--bg-subtle)',
                    color:
                      currentDueStatus.status === 'overdue'
                        ? 'var(--warning)'
                        : 'var(--text-secondary)',
                  }}
                >
                  {isRetryCard ? 'Re-queued in session' : currentDueStatus.label}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 text-[11px]" style={{ color: 'var(--text-muted)' }}>
              <span>Reviews: {currentItem.review?.reviewCount || 0}</span>
              <span>• Ease: {(currentItem.review?.easeFactor || 2.5).toFixed(2)}</span>
              {sessionQueueIds.length > 1 && (
                <button
                  type="button"
                  onClick={handleSkipForNow}
                  className="rt-btn-secondary px-2 py-1 rounded-md text-[11px] inline-flex items-center gap-1"
                  title="Move to end of queue without marking reviewed"
                >
                  <SkipForward size={11} />
                  <span>Later</span>
                </button>
              )}
            </div>
          </div>

          {/* Prompt / Title */}
          <div className="space-y-2 py-2">
            <div className="text-[11px] uppercase tracking-wider font-semibold" style={{ color: 'var(--text-muted)' }}>
              Recall this knowledge
            </div>
            <h2 className="text-lg font-semibold leading-snug" style={{ color: 'var(--text-main)' }}>
              {currentItem.title}
            </h2>

            {currentItem.tags?.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-1">
                {currentItem.tags.map((tag) => (
                  <span
                    key={tag}
                    className="text-[11px] px-2 py-0.5 rounded-md"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Reveal Gate */}
          {!revealed ? (
            <div
              className="rounded-xl p-6 text-center border space-y-3"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-color)',
                borderStyle: 'dashed',
              }}
            >
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Try recalling the key points and personal notes before revealing.
              </p>
              <button
                type="button"
                onClick={() => setRevealed(true)}
                className="rt-btn-primary px-4 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5"
              >
                <Eye size={14} />
                <span>Show Content & Notes</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div
                className="rounded-xl p-4 border space-y-3"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-color)',
                }}
              >
                <p
                  className="text-sm leading-relaxed whitespace-pre-wrap"
                  style={{ color: 'var(--text-main)' }}
                >
                  {currentItem.content}
                </p>

                {currentItem.notes && (
                  <div
                    className="pt-3 border-t text-xs leading-relaxed"
                    style={{ borderColor: 'var(--border-color)', color: 'var(--text-secondary)' }}
                  >
                    <span className="font-semibold" style={{ color: 'var(--text-main)' }}>
                      Personal notes:{' '}
                    </span>
                    {currentItem.notes}
                  </div>
                )}

                {currentItem.sourceUrl && (
                  <div className="pt-1 flex items-center justify-between text-[11px]">
                    <span style={{ color: 'var(--text-muted)' }}>
                      Source: {currentItem.sourceTitle || extractHostname(currentItem.sourceUrl)}
                    </span>
                    <button
                      type="button"
                      onClick={() => openUrlInNewTab(currentItem.sourceUrl)}
                      className="inline-flex items-center gap-1 font-medium hover:underline"
                      style={{ color: 'var(--primary)' }}
                    >
                      <span>Open original</span>
                      <ExternalLink size={11} />
                    </button>
                  </div>
                )}
              </div>

              {/* Rating Actions */}
              {ratingPreviews && (
                <div className="space-y-2">
                  <div className="text-xs font-medium text-center" style={{ color: 'var(--text-secondary)' }}>
                    How well did you recall this?
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      {
                        key: 'again',
                        label: 'Again',
                        color: 'var(--danger)',
                        bg: 'var(--danger-soft)',
                      },
                      {
                        key: 'hard',
                        label: 'Hard',
                        color: 'var(--warning)',
                        bg: 'var(--warning-soft)',
                      },
                      {
                        key: 'good',
                        label: 'Good',
                        color: 'var(--primary)',
                        bg: 'var(--primary-soft)',
                      },
                      {
                        key: 'easy',
                        label: 'Easy',
                        color: 'var(--success)',
                        bg: 'var(--success-soft)',
                      },
                    ].map(({ key, label, color, bg }) => (
                      <button
                        key={key}
                        type="button"
                        disabled={submitting}
                        onClick={() => handleRate(key)}
                        className="p-2.5 rounded-xl border text-center transition-transform active:scale-[0.99] disabled:opacity-60"
                        style={{
                          backgroundColor: bg,
                          borderColor: `${color}40`,
                        }}
                      >
                        <div className="text-xs font-semibold" style={{ color }}>
                          {label}
                        </div>
                        <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                          {ratingPreviews[key].intervalLabel}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Spaced Repetition Schedule Explainer */}
      <div
        className="rt-surface rounded-xl px-4 py-3 flex items-center justify-between gap-3 flex-wrap text-xs"
        style={{ color: 'var(--text-secondary)' }}
      >
        <div className="flex items-center gap-2">
          <RotateCw size={13} style={{ color: 'var(--primary)' }} />
          <span>SM-2 Schedule: 1 day → 3 days → 7 days → 14 days → 30 days</span>
        </div>
        {completedInSession > 0 && (
          <span className="font-medium" style={{ color: 'var(--success)' }}>
            {completedInSession} reviewed this session
          </span>
        )}
      </div>
    </div>
  );
}
