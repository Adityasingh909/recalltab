import assert from 'node:assert/strict';
import test from 'node:test';
import { UNCATEGORIZED_COLLECTION_ID } from '../src/data/defaultCollections.js';
import {
  addCollection,
  addFlashcard,
  addKnowledgeItem,
  addTag,
  clearAllData,
  deleteCollection,
  deleteFlashcard,
  deleteKnowledgeItem,
  deleteTag,
  ensureInitialized,
  getAllData,
  recordKnowledgeReview,
  renameCollection,
  renameTag,
  resetStorageAdapter,
  setStorageAdapter,
  toggleFlashcardDifficult,
  toggleKnowledgeFavorite,
  updateFlashcard,
  updateKnowledgeItem,
} from '../src/services/storageService.js';

function installFreshMemoryStorage() {
  const map = new Map();
  setStorageAdapter({
    async get(keys) {
      const list = Array.isArray(keys) ? keys : [keys];
      const out = {};
      for (const k of list) {
        if (map.has(k)) out[k] = structuredClone(map.get(k));
      }
      return out;
    },
    async set(obj) {
      for (const [k, v] of Object.entries(obj)) {
        map.set(k, structuredClone(v));
      }
    },
    async remove(keys) {
      const list = Array.isArray(keys) ? keys : [keys];
      for (const k of list) map.delete(k);
    },
    async getBytesInUse() {
      return 0;
    },
  });
}

test('Storage initializes default collections cleanly', async () => {
  installFreshMemoryStorage();
  const data = await ensureInitialized();
  assert.equal(data.collections.length, 8);
  assert.ok(data.collections.some((c) => c.id === UNCATEGORIZED_COLLECTION_ID));
  assert.deepEqual(data.knowledge, []);
  assert.deepEqual(data.flashcards, []);
  resetStorageAdapter();
});

test('Knowledge CRUD, duplicate prevention, and review recording work cleanly', async () => {
  installFreshMemoryStorage();
  await ensureInitialized();

  const emptySave = await addKnowledgeItem({ content: '   ', title: '' });
  assert.equal(emptySave.ok, false);

  const first = await addKnowledgeItem({
    content: 'B-trees keep data sorted and allow searches in logarithmic time.',
    sourceUrl: 'https://postgresql.org/docs/indexes',
    sourceTitle: 'PostgreSQL Docs',
    tags: ['PostgreSQL', 'postgresql', 'Database'],
    collectionId: 'database',
  });
  assert.equal(first.ok, true);
  assert.deepEqual(first.item.tags, ['PostgreSQL', 'Database']);
  assert.equal(first.item.review.reviewCount, 0);

  // Duplicate check
  const dup = await addKnowledgeItem({
    content: '  B-trees keep data sorted   and allow searches in logarithmic time. ',
    sourceUrl: 'https://postgresql.org/docs/indexes',
  });
  assert.equal(dup.ok, false);
  assert.equal(dup.duplicate, true);
  assert.equal(dup.existingItem.id, first.item.id);

  // Update & favorite
  const updated = await updateKnowledgeItem(first.item.id, {
    title: 'B-Tree Indexing',
    notes: 'Key interview concept',
  });
  assert.equal(updated.ok, true);
  assert.equal(updated.item.title, 'B-Tree Indexing');

  const fav = await toggleKnowledgeFavorite(first.item.id);
  assert.equal(fav.item.isFavorite, true);

  // Record review
  const reviewed = await recordKnowledgeReview(first.item.id, 'good', new Date('2026-12-11T10:00:00Z'));
  assert.equal(reviewed.ok, true);
  assert.equal(reviewed.item.review.reviewCount, 1);
  assert.equal(reviewed.item.review.interval, 1);

  const snapshot = await getAllData();
  assert.equal(snapshot.revisionHistory.length, 1);
  assert.equal(snapshot.revisionHistory[0].rating, 'good');

  // Delete
  const del = await deleteKnowledgeItem(first.item.id);
  assert.equal(del.ok, true);
  assert.equal((await getAllData()).knowledge.length, 0);
  resetStorageAdapter();
});

test('Deleting a collection moves knowledge items and flashcards to Uncategorized', async () => {
  installFreshMemoryStorage();
  await ensureInitialized();

  const colRes = await addCollection({ name: 'System Design', color: '#635BFF' });
  assert.equal(colRes.ok, true);

  const kRes = await addKnowledgeItem({
    title: 'Consistent Hashing',
    content: 'Minimizes key remapping when nodes join or leave.',
    collectionId: colRes.collection.id,
  });
  const fRes = await addFlashcard({
    question: 'Why use consistent hashing?',
    answer: 'To minimize cache invalidation during node scaling.',
    collectionId: colRes.collection.id,
    sourceKnowledgeId: kRes.item.id,
  });

  // Protected collection check
  const protectedDel = await deleteCollection(UNCATEGORIZED_COLLECTION_ID);
  assert.equal(protectedDel.ok, false);
  const protectedRename = await renameCollection(UNCATEGORIZED_COLLECTION_ID, 'Other');
  assert.equal(protectedRename.ok, false);

  // Delete custom collection
  const delRes = await deleteCollection(colRes.collection.id);
  assert.equal(delRes.ok, true);

  const data = await getAllData();
  assert.equal(data.knowledge.length, 1);
  assert.equal(data.knowledge[0].collectionId, UNCATEGORIZED_COLLECTION_ID);
  assert.equal(data.flashcards.length, 1);
  assert.equal(data.flashcards[0].collectionId, UNCATEGORIZED_COLLECTION_ID);
  resetStorageAdapter();
});

test('Flashcards and Tags CRUD propagate cleanly', async () => {
  installFreshMemoryStorage();
  await ensureInitialized();

  const cardRes = await addFlashcard({
    question: 'What is CAP theorem?',
    answer: 'Consistency, Availability, Partition Tolerance.',
    tags: ['DistributedSystems'],
    collectionId: 'backend',
  });
  assert.equal(cardRes.ok, true);

  const diff = await toggleFlashcardDifficult(cardRes.card.id);
  assert.equal(diff.card.isDifficult, true);

  const edit = await updateFlashcard(cardRes.card.id, { explanation: 'Choose CP or AP during partition.' });
  assert.equal(edit.card.explanation, 'Choose CP or AP during partition.');

  await addTag('CustomTag');
  await renameTag('DistributedSystems', 'DistSys');
  let data = await getAllData();
  assert.ok(data.flashcards[0].tags.includes('DistSys'));
  assert.ok(data.tags.includes('CustomTag'));

  await deleteTag('DistSys');
  data = await getAllData();
  assert.equal(data.flashcards[0].tags.length, 0);

  await deleteFlashcard(cardRes.card.id);
  assert.equal((await getAllData()).flashcards.length, 0);

  await clearAllData();
  data = await getAllData();
  assert.equal(data.collections.length, 8);
  assert.equal(data.tags.length, 0);
  resetStorageAdapter();
});
