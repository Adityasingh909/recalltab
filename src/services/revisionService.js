import {
  addDays,
  addMinutes,
  endOfLocalDay,
  parseDateSafe,
  startOfLocalDay,
  toLocalDateKey,
} from '../utils/dateUtils.js';

export const MILESTONE_INTERVALS = [1, 3, 7, 14, 30];
export const REVIEW_RATINGS = ['again', 'hard', 'good', 'easy'];

export function createInitialReviewState() {
  return {
    lastReviewedAt: null,
    nextReviewAt: null,
    reviewCount: 0,
    interval: 0,
    easeFactor: 2.5,
  };
}

export function formatIntervalDays(days) {
  if (!days || days <= 0) return 'Today';
  if (days === 1) return '1 day';
  return `${days} days`;
}

/**
 * Computes the next SM-2-inspired review state for a given rating.
 * First 5 successful "Good" reviews follow: 1, 3, 7, 14, 30 days.
 */
export function calculateNextReview(currentReview = {}, rating = 'good', now = new Date()) {
  const reviewCount = Math.max(0, Number(currentReview?.reviewCount) || 0);
  const currentInterval = Math.max(0, Number(currentReview?.interval) || 0);
  const easeFactor = Math.min(3.0, Math.max(1.3, Number(currentReview?.easeFactor) || 2.5));
  const lastReviewedAt = now.toISOString();

  if (!REVIEW_RATINGS.includes(rating)) {
    throw new Error(`Unsupported review rating: ${rating}`);
  }

  if (rating === 'again') {
    const nextEase = Math.max(1.3, Number((easeFactor - 0.2).toFixed(2)));
    const nextReviewDate = addMinutes(now, 10);
    return {
      review: {
        lastReviewedAt,
        nextReviewAt: nextReviewDate.toISOString(),
        reviewCount: 0,
        interval: 0,
        easeFactor: nextEase,
      },
      intervalLabel: '10m (Re-queue)',
      previousInterval: currentInterval,
      newInterval: 0,
    };
  }

  const goodInterval =
    reviewCount < MILESTONE_INTERVALS.length
      ? MILESTONE_INTERVALS[reviewCount]
      : Math.min(365, Math.max(31, Math.round(Math.max(30, currentInterval) * easeFactor)));

  if (rating === 'hard') {
    const nextEase = Math.max(1.3, Number((easeFactor - 0.15).toFixed(2)));
    const newInterval =
      reviewCount === 0 ? 1 : Math.max(1, Math.round(goodInterval * 0.6));
    const nextReviewDate = addDays(now, newInterval);
    return {
      review: {
        lastReviewedAt,
        nextReviewAt: nextReviewDate.toISOString(),
        reviewCount: reviewCount + 1,
        interval: newInterval,
        easeFactor: nextEase,
      },
      intervalLabel: formatIntervalDays(newInterval),
      previousInterval: currentInterval,
      newInterval,
    };
  }

  if (rating === 'good') {
    const nextReviewDate = addDays(now, goodInterval);
    return {
      review: {
        lastReviewedAt,
        nextReviewAt: nextReviewDate.toISOString(),
        reviewCount: reviewCount + 1,
        interval: goodInterval,
        easeFactor: Number(easeFactor.toFixed(2)),
      },
      intervalLabel: formatIntervalDays(goodInterval),
      previousInterval: currentInterval,
      newInterval: goodInterval,
    };
  }

  // Easy rating advances faster and nudges easeFactor upward.
  const nextEase = Math.min(3.0, Number((easeFactor + 0.15).toFixed(2)));
  const easyInterval =
    reviewCount + 1 < MILESTONE_INTERVALS.length
      ? MILESTONE_INTERVALS[reviewCount + 1]
      : Math.min(365, Math.max(35, Math.round(Math.max(30, currentInterval) * nextEase)));
  const nextReviewDate = addDays(now, easyInterval);

  return {
    review: {
      lastReviewedAt,
      nextReviewAt: nextReviewDate.toISOString(),
      reviewCount: reviewCount + 1,
      interval: easyInterval,
      easeFactor: nextEase,
    },
    intervalLabel: formatIntervalDays(easyInterval),
    previousInterval: currentInterval,
    newInterval: easyInterval,
  };
}

export function previewReviewOptions(currentReview = {}, now = new Date()) {
  return {
    again: calculateNextReview(currentReview, 'again', now),
    hard: calculateNextReview(currentReview, 'hard', now),
    good: calculateNextReview(currentReview, 'good', now),
    easy: calculateNextReview(currentReview, 'easy', now),
  };
}

export function classifyKnowledgeReviewState(knowledgeItems = [], now = new Date()) {
  const todayStart = startOfLocalDay(now);
  const todayEnd = endOfLocalDay(now);

  const overdue = [];
  const dueToday = [];
  const upcoming = [];

  for (const item of knowledgeItems) {
    const nextAt = item?.review?.nextReviewAt;
    if (!nextAt) {
      dueToday.push(item);
      continue;
    }

    const parsed = parseDateSafe(nextAt);
    if (!parsed) {
      dueToday.push(item);
      continue;
    }

    if (parsed < todayStart) {
      overdue.push(item);
    } else if (parsed <= todayEnd) {
      dueToday.push(item);
    } else {
      upcoming.push(item);
    }
  }

  overdue.sort((a, b) => new Date(a.review.nextReviewAt) - new Date(b.review.nextReviewAt));
  dueToday.sort((a, b) => {
    const aTime = a?.review?.nextReviewAt ? new Date(a.review.nextReviewAt).getTime() : 0;
    const bTime = b?.review?.nextReviewAt ? new Date(b.review.nextReviewAt).getTime() : 0;
    return aTime - bTime;
  });
  upcoming.sort((a, b) => new Date(a.review.nextReviewAt) - new Date(b.review.nextReviewAt));

  return {
    overdue,
    dueToday,
    dueNow: [...overdue, ...dueToday],
    upcoming,
  };
}

export function calculateLearningStreak(revisionHistory = [], now = new Date()) {
  const dayKeys = new Set();
  for (const entry of revisionHistory) {
    const key = toLocalDateKey(entry?.reviewedAt);
    if (key) dayKeys.add(key);
  }

  const todayKey = toLocalDateKey(now);
  const yesterdayKey = toLocalDateKey(addDays(now, -1));
  const reviewedToday = dayKeys.has(todayKey);

  if (!reviewedToday && !dayKeys.has(yesterdayKey)) {
    return {
      streak: 0,
      reviewedToday: false,
      activeDaysCount: dayKeys.size,
    };
  }

  let streak = 0;
  let cursor = reviewedToday ? startOfLocalDay(now) : startOfLocalDay(addDays(now, -1));

  while (true) {
    const key = toLocalDateKey(cursor);
    if (!key || !dayKeys.has(key)) {
      break;
    }
    streak += 1;
    cursor = addDays(cursor, -1);
  }

  return {
    streak,
    reviewedToday,
    activeDaysCount: dayKeys.size,
  };
}
