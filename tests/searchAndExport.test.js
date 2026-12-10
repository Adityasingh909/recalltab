import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildExportPayload,
  mergeImportData,
  validateImportPayload,
} from '../src/services/exportService.js';
import { getSearchSegments, searchAll } from '../src/utils/searchUtils.js';

test('searchAll searches knowledge and flashcards and ranks title/question matches', () => {
  const knowledge = [
    {
      id: 'k1',
      title: 'Binary Search Tree',
      content: 'Left subtree values are smaller.',
      notes: 'O(log n) average lookup',
      tags: ['DSA'],
    },
    {
      id: 'k2',
      title: 'Hash Tables',
      content: 'Use a binary array bucket under the hood sometimes.',
      notes: '',
      tags: ['Backend'],
    },
  ];
  const flashcards = [
    {
      id: 'f1',
      question: 'What is the time complexity of Binary Search?',
      answer: 'O(log n)',
      explanation: '',
      tags: ['DSA'],
    },
  ];

  const results = searchAll({ knowledge, flashcards, query: 'binary' });
  assert.equal(results.total, 3);
  assert.equal(results.knowledgeMatches[0].item.id, 'k1');
  assert.equal(results.flashcardMatches[0].card.id, 'f1');

  const segments = getSearchSegments('Binary Search Tree', 'binary');
  assert.deepEqual(segments, [
    { text: 'Binary', match: true },
    { text: ' Search Tree', match: false },
  ]);
});

test('Export and Import validation protects against invalid JSON and supports safe merge', () => {
  const sampleData = {
    knowledge: [
      {
        id: 'k1',
        title: 'Event Loop',
        content: 'Microtasks run before macrotasks.',
        sourceUrl: 'https://javascript.info',
        tags: ['JS'],
        collectionId: 'frontend',
      },
    ],
    flashcards: [
      {
        id: 'f1',
        question: 'Which runs first: Promise.then or setTimeout?',
        answer: 'Promise.then (microtask queue)',
        tags: ['JS'],
        collectionId: 'frontend',
      },
    ],
    collections: [{ id: 'frontend', name: 'Frontend Development', color: '#8B5CF6' }],
    tags: ['JS'],
    revisionHistory: [],
    preferences: { theme: 'dark', knowledgeView: 'grid', defaultCollectionId: 'uncategorized' },
  };

  const payload = buildExportPayload(sampleData);
  assert.equal(payload.app, 'RecallTab');
  assert.ok(payload.exportedAt);

  const json = JSON.stringify(payload);
  const validated = validateImportPayload(json);
  assert.equal(validated.valid, true);
  assert.equal(validated.summary.knowledgeCount, 1);
  assert.equal(validated.summary.flashcardsCount, 1);

  // Invalid payloads rejected cleanly
  assert.equal(validateImportPayload('{bad json').valid, false);
  assert.equal(validateImportPayload('{}').valid, false);
  assert.equal(
    validateImportPayload(JSON.stringify({ knowledge: 'not-array' })).valid,
    false
  );
  assert.equal(
    validateImportPayload(
      JSON.stringify({ flashcards: [{ question: 'Missing answer' }] })
    ).valid,
    false
  );

  // Merge avoids duplicates while keeping existing and new entries
  const existing = {
    ...validated.normalizedData,
    knowledge: [
      ...validated.normalizedData.knowledge,
      {
        id: 'k-existing',
        title: 'Existing Item',
        content: 'Keep me!',
        sourceUrl: '',
        tags: [],
        collectionId: 'uncategorized',
      },
    ],
  };

  const incoming = {
    ...validated.normalizedData,
    knowledge: [
      ...validated.normalizedData.knowledge,
      {
        id: 'k-new',
        title: 'New Imported Item',
        content: 'Brand new note',
        sourceUrl: '',
        tags: ['Imported'],
        collectionId: 'uncategorized',
      },
    ],
  };

  const merged = mergeImportData(existing, incoming);
  assert.equal(merged.knowledge.length, 3);
  assert.ok(merged.tags.includes('Imported'));
});
