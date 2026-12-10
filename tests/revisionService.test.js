import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateLearningStreak,
  calculateNextReview,
  classifyKnowledgeReviewState,
  createInitialReviewState,
} from '../src/services/revisionService.js';

test('Good rating progresses through 1, 3, 7, 14, 30 days and scales thereafter', () => {
  const baseDate = new Date('2026-12-01T10:00:00.000Z');
  let review = createInitialReviewState();

  const expectedDays = [1, 3, 7, 14, 30];
  for (let i = 0; i < expectedDays.length; i++) {
    const result = calculateNextReview(review, 'good', baseDate);
    assert.equal(result.newInterval, expectedDays[i]);
    assert.equal(result.review.reviewCount, i + 1);
    assert.equal(result.review.interval, expectedDays[i]);
    review = result.review;
  }

  // 6th review scales from 30 days * easeFactor (2.5 -> 75 days)
  const sixth = calculateNextReview(review, 'good', baseDate);
  assert.equal(sixth.newInterval, 75);
  assert.equal(sixth.review.reviewCount, 6);
});

test('Again rating resets reviewCount and interval and reduces easeFactor with floor 1.3', () => {
  const now = new Date('2026-12-10T12:00:00.000Z');
  const existing = {
    lastReviewedAt: '2026-12-01T12:00:00.000Z',
    nextReviewAt: '2026-12-08T12:00:00.000Z',
    reviewCount: 4,
    interval: 14,
    easeFactor: 1.4,
  };

  const firstAgain = calculateNextReview(existing, 'again', now);
  assert.equal(firstAgain.review.reviewCount, 0);
  assert.equal(firstAgain.review.interval, 0);
  assert.equal(firstAgain.review.easeFactor, 1.3);

  const secondAgain = calculateNextReview(firstAgain.review, 'again', now);
  assert.equal(secondAgain.review.easeFactor, 1.3);
});

test('Hard and Easy ratings adjust intervals and easeFactor', () => {
  const now = new Date('2026-12-10T09:00:00.000Z');
  const start = createInitialReviewState();

  const hardRes = calculateNextReview(start, 'hard', now);
  assert.equal(hardRes.newInterval, 1);
  assert.equal(hardRes.review.easeFactor, 2.35);

  const easyRes = calculateNextReview(start, 'easy', now);
  assert.equal(easyRes.newInterval, 3);
  assert.equal(easyRes.review.easeFactor, 2.65);
});

test('classifyKnowledgeReviewState separates overdue, dueToday, and upcoming accurately', () => {
  const now = new Date(2026, 11, 11, 14, 0, 0); // Dec 11, 2026 2:00 PM local
  const items = [
    { id: 'never', review: { nextReviewAt: null } },
    { id: 'overdue', review: { nextReviewAt: new Date(2026, 11, 9, 10, 0, 0).toISOString() } },
    { id: 'today', review: { nextReviewAt: new Date(2026, 11, 11, 20, 0, 0).toISOString() } },
    { id: 'future', review: { nextReviewAt: new Date(2026, 11, 13, 10, 0, 0).toISOString() } },
  ];

  const classified = classifyKnowledgeReviewState(items, now);
  assert.deepEqual(
    classified.overdue.map((i) => i.id),
    ['overdue']
  );
  assert.deepEqual(
    classified.dueToday.map((i) => i.id).sort(),
    ['never', 'today']
  );
  assert.deepEqual(
    classified.upcoming.map((i) => i.id),
    ['future']
  );
  assert.equal(classified.dueNow.length, 3);
  assert.equal(classified.dueNow[0].id, 'overdue');
});

test('calculateLearningStreak counts consecutive local review days', () => {
  const now = new Date(2026, 11, 11, 15, 0, 0);
  const mk = (day) => ({ reviewedAt: new Date(2026, 11, day, 11, 0, 0).toISOString() });

  // Active streak including today (11, 10, 9 -> 3 days, gap at 8)
  const streak1 = calculateLearningStreak([mk(11), mk(11), mk(10), mk(9), mk(7)], now);
  assert.equal(streak1.streak, 3);
  assert.equal(streak1.reviewedToday, true);

  // Ongoing streak from yesterday before today's review (10, 9 -> 2 days)
  const streak2 = calculateLearningStreak([mk(10), mk(9)], now);
  assert.equal(streak2.streak, 2);
  assert.equal(streak2.reviewedToday, false);

  // Broken streak (only 8th)
  const streak3 = calculateLearningStreak([mk(8)], now);
  assert.equal(streak3.streak, 0);
});
