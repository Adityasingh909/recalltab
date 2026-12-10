import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  ExternalLink,
  Flame,
  FolderKanban,
  Layers,
  Plus,
  RotateCw,
} from 'lucide-react';
import React, { useMemo } from 'react';
import { EmptyState } from '../components/EmptyState.jsx';
import { StatCard } from '../components/StatCard.jsx';
import { openUrlInNewTab } from '../services/messagingService.js';
import {
  calculateLearningStreak,
  classifyKnowledgeReviewState,
} from '../services/revisionService.js';
import { formatRelativeTime, getTimeOfDayGreeting } from '../utils/dateUtils.js';
import { extractHostname } from '../utils/searchUtils.js';

export function Dashboard({
  knowledge = [],
  flashcards = [],
  collections = [],
  revisionHistory = [],
  onNavigate,
  onQuickAdd,
  onSelectCollection,
}) {
  const greeting = getTimeOfDayGreeting();

  const reviewStats = useMemo(
    () => classifyKnowledgeReviewState(knowledge),
    [knowledge]
  );

  const streakInfo = useMemo(
    () => calculateLearningStreak(revisionHistory),
    [revisionHistory]
  );

  const collectionMap = useMemo(() => {
    const map = new Map();
    for (const c of collections) map.set(c.id, c);
    return map;
  }, [collections]);

  const recentlySaved = useMemo(() => knowledge.slice(0, 5), [knowledge]);

  const recentActivity = useMemo(() => {
    const events = [];

    for (const item of knowledge) {
      events.push({
        id: `save-${item.id}`,
        type: 'saved',
        title: item.title,
        meta: collectionMap.get(item.collectionId)?.name || 'Uncategorized',
        timestamp: item.createdAt,
      });
    }

    for (const card of flashcards) {
      events.push({
        id: `card-${card.id}`,
        type: 'flashcard',
        title: card.question,
        meta: collectionMap.get(card.collectionId)?.name || 'Uncategorized',
        timestamp: card.createdAt,
      });
    }

    for (const log of revisionHistory) {
      events.push({
        id: `rev-${log.id}`,
        type: 'reviewed',
        title: log.itemTitle,
        meta: `Rated ${log.rating}`,
        timestamp: log.reviewedAt,
      });
    }

    events.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    return events.slice(0, 7);
  }, [knowledge, flashcards, revisionHistory, collectionMap]);

  const collectionCounts = useMemo(() => {
    const kCounts = new Map();
    const fCounts = new Map();
    for (const item of knowledge) {
      kCounts.set(item.collectionId, (kCounts.get(item.collectionId) || 0) + 1);
    }
    for (const card of flashcards) {
      fCounts.set(card.collectionId, (fCounts.get(card.collectionId) || 0) + 1);
    }
    return collections.map((col) => ({
      ...col,
      knowledgeCount: kCounts.get(col.id) || 0,
      flashcardsCount: fCounts.get(col.id) || 0,
    }));
  }, [collections, knowledge, flashcards]);

  const dueNowCount = reviewStats.dueNow.length;

  return (
    <div className="space-y-5">
      {/* A. Welcome Section & B. Daily Revision Callout */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="rt-surface rounded-xl p-5 lg:col-span-2 flex flex-col justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium"
                style={{
                  backgroundColor: streakInfo.streak > 0 ? 'var(--warning-soft)' : 'var(--bg-subtle)',
                  color: streakInfo.streak > 0 ? 'var(--warning)' : 'var(--text-secondary)',
                }}
              >
                <Flame size={12} />
                {streakInfo.streak > 0
                  ? `${streakInfo.streak}-day learning streak`
                  : 'Start your learning streak'}
              </span>
              {streakInfo.reviewedToday && (
                <span
                  className="inline-flex items-center gap-1 text-[11px] font-medium"
                  style={{ color: 'var(--success)' }}
                >
                  <CheckCircle2 size={12} />
                  Reviewed today
                </span>
              )}
            </div>

            <h2 className="text-lg font-semibold tracking-tight pt-1" style={{ color: 'var(--text-main)' }}>
              {greeting}. Ready to learn something new?
            </h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Capture insights as you browse and reinforce them with spaced repetition and active recall flashcards.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={onQuickAdd}
              className="rt-btn-primary px-3.5 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5"
            >
              <Plus size={14} />
              <span>Add Knowledge</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('flashcards')}
              className="rt-btn-secondary px-3.5 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5"
            >
              <Layers size={14} />
              <span>Practice Flashcards</span>
            </button>
          </div>
        </div>

        {/* Daily Revision Card */}
        <div
          className="rt-surface rounded-xl p-5 flex flex-col justify-between gap-4"
          style={{
            borderColor: dueNowCount > 0 ? 'var(--primary)' : 'var(--border-color)',
          }}
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--text-secondary)' }}
              >
                Daily Revision
              </span>
              <RotateCw size={15} style={{ color: 'var(--primary)' }} />
            </div>

            <div className="flex items-baseline gap-2">
              <span
                className="text-3xl font-semibold tabular-nums tracking-tight"
                style={{ color: 'var(--text-main)' }}
              >
                {dueNowCount}
              </span>
              <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                {dueNowCount === 1 ? 'item due today' : 'items due today'}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1 text-[11px]">
              <div className="px-2 py-1.5 rounded-lg" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                <div style={{ color: 'var(--text-muted)' }}>Overdue</div>
                <div className="font-semibold tabular-nums" style={{ color: reviewStats.overdue.length > 0 ? 'var(--warning)' : 'var(--text-main)' }}>
                  {reviewStats.overdue.length}
                </div>
              </div>
              <div className="px-2 py-1.5 rounded-lg" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                <div style={{ color: 'var(--text-muted)' }}>Upcoming</div>
                <div className="font-semibold tabular-nums" style={{ color: 'var(--text-main)' }}>
                  {reviewStats.upcoming.length}
                </div>
              </div>
              <div className="px-2 py-1.5 rounded-lg" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                <div style={{ color: 'var(--text-muted)' }}>Reviewed</div>
                <div className="font-semibold tabular-nums" style={{ color: 'var(--text-main)' }}>
                  {revisionHistory.length}
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('revision')}
            className="rt-btn-primary w-full py-2 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5"
          >
            <span>{dueNowCount > 0 ? 'Start Revision' : 'Open Revision'}</span>
            <ArrowRight size={13} />
          </button>
        </div>
      </section>

      {/* C. Learning Statistics */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <StatCard
          label="Knowledge Saved"
          value={knowledge.length}
          subtext="Total snippets & notes"
          icon={BookOpen}
          accentColor="#635BFF"
          onClick={() => onNavigate('knowledge')}
        />
        <StatCard
          label="Items Reviewed"
          value={revisionHistory.length}
          subtext={`${reviewStats.upcoming.length} scheduled ahead`}
          icon={CheckCircle2}
          accentColor="#16A34A"
          onClick={() => onNavigate('revision')}
        />
        <StatCard
          label="Due Today"
          value={dueNowCount}
          subtext={reviewStats.overdue.length > 0 ? `${reviewStats.overdue.length} overdue` : 'Ready to review'}
          icon={Clock}
          accentColor="#F59E0B"
          onClick={() => onNavigate('revision')}
        />
        <StatCard
          label="Flashcards"
          value={flashcards.length}
          subtext={`${flashcards.filter((c) => c.isDifficult).length} marked difficult`}
          icon={Layers}
          accentColor="#0EA5E9"
          onClick={() => onNavigate('flashcards')}
        />
        <StatCard
          label="Learning Streak"
          value={`${streakInfo.streak}d`}
          subtext={streakInfo.reviewedToday ? 'Goal met today' : 'Complete 1 review today'}
          icon={Flame}
          accentColor="#EC4899"
          onClick={() => onNavigate('revision')}
        />
      </section>

      {/* D. Recently Saved & E. Recent Activity */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Recently Saved */}
        <div className="rt-surface rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
              Recently Saved
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('knowledge')}
              className="text-xs font-medium hover:underline"
              style={{ color: 'var(--primary)' }}
            >
              View library
            </button>
          </div>

          {recentlySaved.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="No knowledge saved yet"
              description="Highlight text on any site and click RecallTab, or add your first concept manually."
              action={
                <button
                  type="button"
                  onClick={onQuickAdd}
                  className="rt-btn-primary px-3 py-1.5 rounded-lg text-xs font-medium"
                >
                  Save First Item
                </button>
              }
            />
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--border-color)' }}>
              {recentlySaved.map((item) => {
                const col = collectionMap.get(item.collectionId);
                const host = extractHostname(item.sourceUrl);
                return (
                  <div key={item.id} className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-2.5">
                    <button
                      type="button"
                      onClick={() => onNavigate('knowledge')}
                      className="min-w-0 flex-1 text-left group"
                    >
                      <div className="text-xs font-medium truncate group-hover:underline" style={{ color: 'var(--text-main)' }}>
                        {item.title}
                      </div>
                      <div className="text-[11px] truncate mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                        {item.content}
                      </div>
                      <div className="flex items-center gap-2 mt-1 text-[10px]" style={{ color: 'var(--text-muted)' }}>
                        {col && (
                          <span className="inline-flex items-center gap-1" style={{ color: 'var(--text-secondary)' }}>
                            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: col.color }} />
                            {col.name}
                          </span>
                        )}
                        {host && <span>{host}</span>}
                        <span>• {formatRelativeTime(item.createdAt)}</span>
                      </div>
                    </button>
                    {item.sourceUrl && (
                      <button
                        type="button"
                        onClick={() => openUrlInNewTab(item.sourceUrl)}
                        className="p-1.5 rounded-md hover:bg-[var(--bg-hover)] shrink-0"
                        style={{ color: 'var(--text-secondary)' }}
                        title="Open source URL"
                        aria-label="Open source URL"
                      >
                        <ExternalLink size={13} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Recent Activity */}
        <div className="rt-surface rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
              Recent Activity
            </h3>
            <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              Saves & reviews
            </span>
          </div>

          {recentActivity.length === 0 ? (
            <EmptyState
              icon={Clock}
              title="No activity yet"
              description="Your saved snippets, flashcard additions, and spaced repetition reviews will appear here."
            />
          ) : (
            <div className="space-y-2.5">
              {recentActivity.map((event) => {
                const badgeConfig =
                  event.type === 'reviewed'
                    ? { bg: 'var(--success-soft)', color: 'var(--success)', label: 'Reviewed' }
                    : event.type === 'flashcard'
                      ? { bg: 'var(--warning-soft)', color: 'var(--warning)', label: 'Flashcard' }
                      : { bg: 'var(--primary-soft)', color: 'var(--primary)', label: 'Saved' };

                return (
                  <div
                    key={event.id}
                    className="flex items-center justify-between gap-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="px-2 py-0.5 rounded-md text-[10px] font-semibold shrink-0"
                        style={{ backgroundColor: badgeConfig.bg, color: badgeConfig.color }}
                      >
                        {badgeConfig.label}
                      </span>
                      <div className="min-w-0">
                        <div className="font-medium truncate" style={{ color: 'var(--text-main)' }}>
                          {event.title}
                        </div>
                        <div className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                          {event.meta}
                        </div>
                      </div>
                    </div>
                    <span className="text-[11px] shrink-0" style={{ color: 'var(--text-muted)' }}>
                      {formatRelativeTime(event.timestamp)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* F. Collections Overview */}
      <section className="rt-surface rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FolderKanban size={14} style={{ color: 'var(--primary)' }} />
            <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
              Collections Overview
            </h3>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('collections')}
            className="text-xs font-medium hover:underline"
            style={{ color: 'var(--primary)' }}
          >
            Manage collections
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
          {collectionCounts.map((col) => (
            <button
              key={col.id}
              type="button"
              onClick={() => onSelectCollection?.(col.id)}
              className="p-3 rounded-lg border text-left transition-colors hover:bg-[var(--bg-hover)]"
              style={{ borderColor: 'var(--border-color)' }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: col.color }}
                />
                <span className="text-xs font-medium truncate" style={{ color: 'var(--text-main)' }}>
                  {col.name}
                </span>
              </div>
              <div className="mt-1.5 text-[11px] tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                {col.knowledgeCount} {col.knowledgeCount === 1 ? 'item' : 'items'} • {col.flashcardsCount} cards
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
