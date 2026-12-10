import {
  COLLECTION_COLORS,
  createDefaultCollections,
  DEFAULT_PREFERENCES,
  SCHEMA_VERSION,
  UNCATEGORIZED_COLLECTION_ID,
} from '../data/defaultCollections.js';
import { nowISO } from '../utils/dateUtils.js';
import { generateId } from '../utils/idUtils.js';
import { extractHostname, normalizeText, suggestTitleFromText } from '../utils/searchUtils.js';
import { isExtensionContext, MSG_TYPES, sendRuntimeMessage } from './messagingService.js';
import { calculateNextReview, createInitialReviewState } from './revisionService.js';

export const STORAGE_KEYS = {
  SCHEMA_VERSION: 'recalltab_schema_version',
  KNOWLEDGE: 'recalltab_knowledge',
  FLASHCARDS: 'recalltab_flashcards',
  COLLECTIONS: 'recalltab_collections',
  TAGS: 'recalltab_tags',
  REVISION_HISTORY: 'recalltab_revision_history',
  PREFERENCES: 'recalltab_preferences',
};

const ALL_STORAGE_KEYS = Object.values(STORAGE_KEYS);

function createMemoryAdapter() {
  const store = new Map();
  return {
    async get(keys) {
      const list = Array.isArray(keys) ? keys : [keys];
      const result = {};
      for (const k of list) {
        if (store.has(k)) {
          result[k] = structuredClone(store.get(k));
        }
      }
      return result;
    },
    async set(obj) {
      for (const [k, v] of Object.entries(obj)) {
        store.set(k, structuredClone(v));
      }
    },
    async remove(keys) {
      const list = Array.isArray(keys) ? keys : [keys];
      for (const k of list) {
        store.delete(k);
      }
    },
    async getBytesInUse() {
      let bytes = 0;
      for (const [k, v] of store.entries()) {
        bytes += k.length + JSON.stringify(v).length;
      }
      return bytes;
    },
  };
}

function createLocalStorageAdapter() {
  return {
    async get(keys) {
      const list = Array.isArray(keys) ? keys : [keys];
      const result = {};
      for (const k of list) {
        const raw = globalThis.localStorage.getItem(k);
        if (raw !== null) {
          try {
            result[k] = JSON.parse(raw);
          } catch {
            // Corrupted JSON entry ignored; defaults will repair it.
          }
        }
      }
      return result;
    },
    async set(obj) {
      for (const [k, v] of Object.entries(obj)) {
        globalThis.localStorage.setItem(k, JSON.stringify(v));
      }
    },
    async remove(keys) {
      const list = Array.isArray(keys) ? keys : [keys];
      for (const k of list) {
        globalThis.localStorage.removeItem(k);
      }
    },
    async getBytesInUse() {
      let total = 0;
      for (const k of ALL_STORAGE_KEYS) {
        const raw = globalThis.localStorage.getItem(k);
        if (raw) total += k.length + raw.length;
      }
      return total;
    },
  };
}

function createChromeStorageAdapter() {
  return {
    async get(keys) {
      return chrome.storage.local.get(keys);
    },
    async set(obj) {
      await chrome.storage.local.set(obj);
    },
    async remove(keys) {
      await chrome.storage.local.remove(keys);
    },
    async getBytesInUse() {
      if (typeof chrome.storage.local.getBytesInUse === 'function') {
        return chrome.storage.local.getBytesInUse(ALL_STORAGE_KEYS);
      }
      const data = await chrome.storage.local.get(ALL_STORAGE_KEYS);
      return JSON.stringify(data).length;
    },
  };
}

function resolveDefaultAdapter() {
  if (typeof chrome !== 'undefined' && chrome?.storage?.local) {
    return createChromeStorageAdapter();
  }
  if (typeof globalThis.localStorage !== 'undefined') {
    return createLocalStorageAdapter();
  }
  return createMemoryAdapter();
}

let activeAdapter = null;
const localListeners = new Set();
let writeLock = Promise.resolve();

function getAdapter() {
  if (!activeAdapter) {
    activeAdapter = resolveDefaultAdapter();
  }
  return activeAdapter;
}

export function setStorageAdapter(adapter) {
  activeAdapter = adapter;
}

export function resetStorageAdapter() {
  activeAdapter = null;
}

function withWriteLock(fn) {
  const next = writeLock.then(fn, fn);
  writeLock = next.catch(() => {});
  return next;
}

function notifyChange() {
  for (const listener of localListeners) {
    try {
      listener();
    } catch {
      // Ignore individual subscriber errors.
    }
  }
  if (isExtensionContext()) {
    sendRuntimeMessage({ type: MSG_TYPES.STORAGE_UPDATED });
  }
}

export function subscribeToStorageChanges(callback) {
  localListeners.add(callback);

  let chromeListener = null;
  if (typeof chrome !== 'undefined' && chrome?.storage?.onChanged) {
    chromeListener = (changes, areaName) => {
      if (areaName !== 'local') return;
      const relevant = Object.keys(changes).some((k) => ALL_STORAGE_KEYS.includes(k));
      if (relevant) callback();
    };
    chrome.storage.onChanged.addListener(chromeListener);
  }

  let runtimeListener = null;
  if (isExtensionContext() && chrome.runtime?.onMessage) {
    runtimeListener = (message) => {
      if (message?.type === MSG_TYPES.STORAGE_UPDATED) {
        callback();
      }
    };
    chrome.runtime.onMessage.addListener(runtimeListener);
  }

  let windowListener = null;
  if (typeof window !== 'undefined' && window.addEventListener) {
    windowListener = (event) => {
      if (!event.key || ALL_STORAGE_KEYS.includes(event.key)) {
        callback();
      }
    };
    window.addEventListener('storage', windowListener);
  }

  return () => {
    localListeners.delete(callback);
    if (chromeListener && chrome?.storage?.onChanged) {
      chrome.storage.onChanged.removeListener(chromeListener);
    }
    if (runtimeListener && chrome?.runtime?.onMessage) {
      chrome.runtime.onMessage.removeListener(runtimeListener);
    }
    if (windowListener && typeof window !== 'undefined') {
      window.removeEventListener('storage', windowListener);
    }
  };
}

export function normalizeTagList(tags = []) {
  if (!Array.isArray(tags)) return [];
  const seen = new Set();
  const clean = [];
  for (const raw of tags) {
    const trimmed = String(raw ?? '').trim().replace(/^#/, '');
    if (!trimmed) continue;
    const lower = trimmed.toLowerCase();
    if (!seen.has(lower)) {
      seen.add(lower);
      clean.push(trimmed);
    }
  }
  return clean;
}

export function normalizeCollection(col, fallbackTime = nowISO()) {
  if (!col || typeof col !== 'object') return null;
  const name = String(col.name ?? '').trim();
  if (!name) return null;
  const id = String(col.id ?? '').trim() || generateId();
  return {
    id,
    name,
    color: String(col.color ?? COLLECTION_COLORS[0]),
    createdAt: col.createdAt || fallbackTime,
  };
}

export function ensureUncategorizedCollection(collections = []) {
  const valid = [];
  const seenIds = new Set();
  for (const c of collections) {
    const norm = normalizeCollection(c);
    if (norm && !seenIds.has(norm.id)) {
      seenIds.add(norm.id);
      valid.push(norm);
    }
  }

  if (!seenIds.has(UNCATEGORIZED_COLLECTION_ID)) {
    const fallback = createDefaultCollections().find((c) => c.id === UNCATEGORIZED_COLLECTION_ID);
    valid.push(fallback);
  }
  return valid;
}

export function normalizeKnowledgeItem(raw, validCollectionIds = null) {
  if (!raw || typeof raw !== 'object') return null;
  const createdAt = raw.createdAt || nowISO();
  const content = String(raw.content ?? '').trim();
  const title = String(raw.title ?? '').trim() || suggestTitleFromText(content, raw.sourceTitle);
  const collectionId =
    validCollectionIds && validCollectionIds.has(raw.collectionId)
      ? raw.collectionId
      : raw.collectionId || UNCATEGORIZED_COLLECTION_ID;

  const baseReview = createInitialReviewState();
  const rawReview = raw.review && typeof raw.review === 'object' ? raw.review : {};

  return {
    id: String(raw.id || generateId()),
    title,
    content,
    notes: String(raw.notes ?? '').trim(),
    sourceUrl: String(raw.sourceUrl ?? '').trim(),
    sourceTitle:
      String(raw.sourceTitle ?? '').trim() || extractHostname(raw.sourceUrl) || '',
    createdAt,
    updatedAt: raw.updatedAt || createdAt,
    tags: normalizeTagList(raw.tags),
    collectionId:
      validCollectionIds && !validCollectionIds.has(collectionId)
        ? UNCATEGORIZED_COLLECTION_ID
        : collectionId,
    isFavorite: Boolean(raw.isFavorite),
    review: {
      lastReviewedAt: rawReview.lastReviewedAt || baseReview.lastReviewedAt,
      nextReviewAt: rawReview.nextReviewAt || baseReview.nextReviewAt,
      reviewCount: Math.max(0, Number(rawReview.reviewCount) || 0),
      interval: Math.max(0, Number(rawReview.interval) || 0),
      easeFactor: Math.min(
        3.0,
        Math.max(1.3, Number(rawReview.easeFactor) || baseReview.easeFactor)
      ),
    },
  };
}

export function normalizeFlashcard(raw, validCollectionIds = null) {
  if (!raw || typeof raw !== 'object') return null;
  const question = String(raw.question ?? '').trim();
  const answer = String(raw.answer ?? '').trim();
  if (!question || !answer) return null;

  const createdAt = raw.createdAt || nowISO();
  const collectionId =
    validCollectionIds && validCollectionIds.has(raw.collectionId)
      ? raw.collectionId
      : raw.collectionId || UNCATEGORIZED_COLLECTION_ID;

  return {
    id: String(raw.id || generateId()),
    question,
    answer,
    explanation: String(raw.explanation ?? '').trim(),
    tags: normalizeTagList(raw.tags),
    collectionId:
      validCollectionIds && !validCollectionIds.has(collectionId)
        ? UNCATEGORIZED_COLLECTION_ID
        : collectionId,
    sourceKnowledgeId: raw.sourceKnowledgeId ? String(raw.sourceKnowledgeId) : null,
    createdAt,
    updatedAt: raw.updatedAt || createdAt,
    isDifficult: Boolean(raw.isDifficult),
  };
}

export function normalizeRevisionLog(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (!raw.itemId || !raw.reviewedAt) return null;
  return {
    id: String(raw.id || generateId()),
    itemId: String(raw.itemId),
    itemTitle: String(raw.itemTitle ?? 'Untitled'),
    rating: String(raw.rating ?? 'good'),
    reviewedAt: String(raw.reviewedAt),
    previousInterval: Math.max(0, Number(raw.previousInterval) || 0),
    newInterval: Math.max(0, Number(raw.newInterval) || 0),
  };
}

export function normalizePreferences(raw = {}, validCollectionIds = null) {
  const theme = ['light', 'dark', 'system'].includes(raw?.theme)
    ? raw.theme
    : DEFAULT_PREFERENCES.theme;
  const knowledgeView = ['grid', 'list'].includes(raw?.knowledgeView)
    ? raw.knowledgeView
    : DEFAULT_PREFERENCES.knowledgeView;
  const defaultCollectionId =
    validCollectionIds && validCollectionIds.has(raw?.defaultCollectionId)
      ? raw.defaultCollectionId
      : UNCATEGORIZED_COLLECTION_ID;

  return {
    theme,
    knowledgeView,
    defaultCollectionId,
  };
}

export function mergeKnownTags(existingTags = [], ...itemGroups) {
  const collected = [...existingTags];
  for (const group of itemGroups) {
    if (!Array.isArray(group)) continue;
    for (const item of group) {
      if (Array.isArray(item?.tags)) {
        collected.push(...item.tags);
      }
    }
  }
  return normalizeTagList(collected);
}

export function findDuplicateKnowledge(knowledgeItems = [], { content = '', sourceUrl = '', title = '' }) {
  const normContent = normalizeText(content);
  const normUrl = String(sourceUrl ?? '').trim().toLowerCase();
  const normTitle = normalizeText(title);

  return (
    knowledgeItems.find((item) => {
      const existingContent = normalizeText(item.content);
      const existingUrl = String(item.sourceUrl ?? '').trim().toLowerCase();
      if (normContent && existingContent === normContent) {
        if (normUrl && existingUrl) {
          return normUrl === existingUrl;
        }
        if (!normUrl && !existingUrl) {
          return true;
        }
      }
      if (!normContent && normTitle && normalizeText(item.title) === normTitle && normUrl && existingUrl === normUrl) {
        return true;
      }
      return false;
    }) || null
  );
}

async function readAndInitializeUnsafe() {
  const adapter = getAdapter();
  const raw = await adapter.get(ALL_STORAGE_KEYS);

  const hasCollections = Array.isArray(raw[STORAGE_KEYS.COLLECTIONS]) && raw[STORAGE_KEYS.COLLECTIONS].length > 0;
  const collections = hasCollections
    ? ensureUncategorizedCollection(raw[STORAGE_KEYS.COLLECTIONS])
    : createDefaultCollections();

  const validCollectionIds = new Set(collections.map((c) => c.id));

  const rawKnowledge = Array.isArray(raw[STORAGE_KEYS.KNOWLEDGE]) ? raw[STORAGE_KEYS.KNOWLEDGE] : [];
  const knowledge = rawKnowledge
    .map((item) => normalizeKnowledgeItem(item, validCollectionIds))
    .filter(Boolean);

  const rawFlashcards = Array.isArray(raw[STORAGE_KEYS.FLASHCARDS]) ? raw[STORAGE_KEYS.FLASHCARDS] : [];
  const flashcards = rawFlashcards
    .map((card) => normalizeFlashcard(card, validCollectionIds))
    .filter(Boolean);

  const rawHistory = Array.isArray(raw[STORAGE_KEYS.REVISION_HISTORY])
    ? raw[STORAGE_KEYS.REVISION_HISTORY]
    : [];
  const revisionHistory = rawHistory.map(normalizeRevisionLog).filter(Boolean);

  const rawTags = Array.isArray(raw[STORAGE_KEYS.TAGS]) ? raw[STORAGE_KEYS.TAGS] : [];
  const tags = mergeKnownTags(rawTags, knowledge, flashcards);

  const preferences = normalizePreferences(raw[STORAGE_KEYS.PREFERENCES], validCollectionIds);

  const storedVersion = Number(raw[STORAGE_KEYS.SCHEMA_VERSION]) || 0;
  const needsWrite =
    storedVersion !== SCHEMA_VERSION ||
    !hasCollections ||
    !Array.isArray(raw[STORAGE_KEYS.KNOWLEDGE]) ||
    !Array.isArray(raw[STORAGE_KEYS.FLASHCARDS]) ||
    !Array.isArray(raw[STORAGE_KEYS.TAGS]) ||
    !Array.isArray(raw[STORAGE_KEYS.REVISION_HISTORY]) ||
    !raw[STORAGE_KEYS.PREFERENCES];

  if (needsWrite) {
    await adapter.set({
      [STORAGE_KEYS.SCHEMA_VERSION]: SCHEMA_VERSION,
      [STORAGE_KEYS.COLLECTIONS]: collections,
      [STORAGE_KEYS.KNOWLEDGE]: knowledge,
      [STORAGE_KEYS.FLASHCARDS]: flashcards,
      [STORAGE_KEYS.TAGS]: tags,
      [STORAGE_KEYS.REVISION_HISTORY]: revisionHistory,
      [STORAGE_KEYS.PREFERENCES]: preferences,
    });
  }

  return {
    schemaVersion: SCHEMA_VERSION,
    knowledge,
    flashcards,
    collections,
    tags,
    revisionHistory,
    preferences,
  };
}

export async function ensureInitialized() {
  return withWriteLock(() => readAndInitializeUnsafe());
}

export async function getAllData() {
  return readAndInitializeUnsafe();
}

export async function getKnowledgeItems() {
  const data = await readAndInitializeUnsafe();
  return data.knowledge;
}

export async function addKnowledgeItem(input, { allowDuplicate = false } = {}) {
  return withWriteLock(async () => {
    const data = await readAndInitializeUnsafe();
    const content = String(input?.content ?? '').trim();
    const rawTitle = String(input?.title ?? '').trim();
    const notes = String(input?.notes ?? '').trim();

    if (!content && !rawTitle && !notes) {
      return { ok: false, error: 'Please add text content or a title before saving.' };
    }

    if (!allowDuplicate) {
      const existingItem = findDuplicateKnowledge(data.knowledge, {
        content,
        sourceUrl: input?.sourceUrl,
        title: rawTitle,
      });
      if (existingItem) {
        return { ok: false, duplicate: true, existingItem };
      }
    }

    const validIds = new Set(data.collections.map((c) => c.id));
    const timestamp = nowISO();
    const newItem = normalizeKnowledgeItem(
      {
        id: generateId(),
        title: rawTitle || suggestTitleFromText(content || notes, input?.sourceTitle),
        content: content || notes || rawTitle,
        notes,
        sourceUrl: input?.sourceUrl || '',
        sourceTitle: input?.sourceTitle || '',
        createdAt: timestamp,
        updatedAt: timestamp,
        tags: input?.tags || [],
        collectionId: input?.collectionId || data.preferences.defaultCollectionId,
        isFavorite: Boolean(input?.isFavorite),
        review: createInitialReviewState(),
      },
      validIds
    );

    const nextKnowledge = [newItem, ...data.knowledge];
    const nextTags = mergeKnownTags(data.tags, [newItem]);

    await getAdapter().set({
      [STORAGE_KEYS.KNOWLEDGE]: nextKnowledge,
      [STORAGE_KEYS.TAGS]: nextTags,
    });

    notifyChange();
    return { ok: true, item: newItem };
  });
}

export async function updateKnowledgeItem(id, updates) {
  return withWriteLock(async () => {
    const data = await readAndInitializeUnsafe();
    const idx = data.knowledge.findIndex((item) => item.id === id);
    if (idx === -1) {
      return { ok: false, error: 'Knowledge item not found.' };
    }

    const validIds = new Set(data.collections.map((c) => c.id));
    const current = data.knowledge[idx];
    const merged = normalizeKnowledgeItem(
      {
        ...current,
        ...updates,
        id: current.id,
        createdAt: current.createdAt,
        updatedAt: nowISO(),
      },
      validIds
    );

    const nextKnowledge = [...data.knowledge];
    nextKnowledge[idx] = merged;
    const nextTags = mergeKnownTags(data.tags, [merged]);

    await getAdapter().set({
      [STORAGE_KEYS.KNOWLEDGE]: nextKnowledge,
      [STORAGE_KEYS.TAGS]: nextTags,
    });

    notifyChange();
    return { ok: true, item: merged };
  });
}

export async function deleteKnowledgeItem(id) {
  return withWriteLock(async () => {
    const data = await readAndInitializeUnsafe();
    const nextKnowledge = data.knowledge.filter((item) => item.id !== id);
    if (nextKnowledge.length === data.knowledge.length) {
      return { ok: false, error: 'Knowledge item not found.' };
    }

    await getAdapter().set({
      [STORAGE_KEYS.KNOWLEDGE]: nextKnowledge,
    });

    notifyChange();
    return { ok: true };
  });
}

export async function toggleKnowledgeFavorite(id) {
  return withWriteLock(async () => {
    const data = await readAndInitializeUnsafe();
    const idx = data.knowledge.findIndex((item) => item.id === id);
    if (idx === -1) return { ok: false, error: 'Item not found.' };

    const updated = {
      ...data.knowledge[idx],
      isFavorite: !data.knowledge[idx].isFavorite,
      updatedAt: nowISO(),
    };
    const nextKnowledge = [...data.knowledge];
    nextKnowledge[idx] = updated;

    await getAdapter().set({ [STORAGE_KEYS.KNOWLEDGE]: nextKnowledge });
    notifyChange();
    return { ok: true, item: updated };
  });
}

export async function recordKnowledgeReview(id, rating, now = new Date()) {
  return withWriteLock(async () => {
    const data = await readAndInitializeUnsafe();
    const idx = data.knowledge.findIndex((item) => item.id === id);
    if (idx === -1) {
      return { ok: false, error: 'Knowledge item not found.' };
    }

    const current = data.knowledge[idx];
    const outcome = calculateNextReview(current.review, rating, now);

    const updatedItem = {
      ...current,
      updatedAt: now.toISOString(),
      review: outcome.review,
    };

    const logEntry = normalizeRevisionLog({
      id: generateId(),
      itemId: current.id,
      itemTitle: current.title,
      rating,
      reviewedAt: outcome.review.lastReviewedAt,
      previousInterval: outcome.previousInterval,
      newInterval: outcome.newInterval,
    });

    const nextKnowledge = [...data.knowledge];
    nextKnowledge[idx] = updatedItem;
    const nextHistory = [logEntry, ...data.revisionHistory];

    await getAdapter().set({
      [STORAGE_KEYS.KNOWLEDGE]: nextKnowledge,
      [STORAGE_KEYS.REVISION_HISTORY]: nextHistory,
    });

    notifyChange();
    return { ok: true, item: updatedItem, logEntry, outcome };
  });
}

export async function addFlashcard(input) {
  return withWriteLock(async () => {
    const data = await readAndInitializeUnsafe();
    const question = String(input?.question ?? '').trim();
    const answer = String(input?.answer ?? '').trim();

    if (!question || !answer) {
      return { ok: false, error: 'Both question and answer are required.' };
    }

    const validIds = new Set(data.collections.map((c) => c.id));
    const timestamp = nowISO();
    const card = normalizeFlashcard(
      {
        id: generateId(),
        question,
        answer,
        explanation: input?.explanation || '',
        tags: input?.tags || [],
        collectionId: input?.collectionId || data.preferences.defaultCollectionId,
        sourceKnowledgeId: input?.sourceKnowledgeId || null,
        createdAt: timestamp,
        updatedAt: timestamp,
        isDifficult: Boolean(input?.isDifficult),
      },
      validIds
    );

    const nextFlashcards = [card, ...data.flashcards];
    const nextTags = mergeKnownTags(data.tags, [card]);

    await getAdapter().set({
      [STORAGE_KEYS.FLASHCARDS]: nextFlashcards,
      [STORAGE_KEYS.TAGS]: nextTags,
    });

    notifyChange();
    return { ok: true, card };
  });
}

export async function updateFlashcard(id, updates) {
  return withWriteLock(async () => {
    const data = await readAndInitializeUnsafe();
    const idx = data.flashcards.findIndex((c) => c.id === id);
    if (idx === -1) return { ok: false, error: 'Flashcard not found.' };

    const validIds = new Set(data.collections.map((c) => c.id));
    const current = data.flashcards[idx];
    const updated = normalizeFlashcard(
      {
        ...current,
        ...updates,
        id: current.id,
        createdAt: current.createdAt,
        updatedAt: nowISO(),
      },
      validIds
    );

    if (!updated) {
      return { ok: false, error: 'Both question and answer are required.' };
    }

    const nextFlashcards = [...data.flashcards];
    nextFlashcards[idx] = updated;
    const nextTags = mergeKnownTags(data.tags, [updated]);

    await getAdapter().set({
      [STORAGE_KEYS.FLASHCARDS]: nextFlashcards,
      [STORAGE_KEYS.TAGS]: nextTags,
    });

    notifyChange();
    return { ok: true, card: updated };
  });
}

export async function deleteFlashcard(id) {
  return withWriteLock(async () => {
    const data = await readAndInitializeUnsafe();
    const nextFlashcards = data.flashcards.filter((c) => c.id !== id);
    if (nextFlashcards.length === data.flashcards.length) {
      return { ok: false, error: 'Flashcard not found.' };
    }

    await getAdapter().set({ [STORAGE_KEYS.FLASHCARDS]: nextFlashcards });
    notifyChange();
    return { ok: true };
  });
}

export async function toggleFlashcardDifficult(id) {
  return withWriteLock(async () => {
    const data = await readAndInitializeUnsafe();
    const idx = data.flashcards.findIndex((c) => c.id === id);
    if (idx === -1) return { ok: false, error: 'Flashcard not found.' };

    const updated = {
      ...data.flashcards[idx],
      isDifficult: !data.flashcards[idx].isDifficult,
      updatedAt: nowISO(),
    };
    const nextFlashcards = [...data.flashcards];
    nextFlashcards[idx] = updated;

    await getAdapter().set({ [STORAGE_KEYS.FLASHCARDS]: nextFlashcards });
    notifyChange();
    return { ok: true, card: updated };
  });
}

export async function addCollection({ name, color = COLLECTION_COLORS[0] }) {
  return withWriteLock(async () => {
    const data = await readAndInitializeUnsafe();
    const trimmed = String(name ?? '').trim();
    if (!trimmed) {
      return { ok: false, error: 'Collection name is required.' };
    }

    const exists = data.collections.some(
      (c) => c.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) {
      return { ok: false, error: 'A collection with this name already exists.' };
    }

    const collection = normalizeCollection({
      id: generateId(),
      name: trimmed,
      color,
      createdAt: nowISO(),
    });

    const uncatIndex = data.collections.findIndex(
      (c) => c.id === UNCATEGORIZED_COLLECTION_ID
    );
    const nextCollections = [...data.collections];
    if (uncatIndex >= 0) {
      nextCollections.splice(uncatIndex, 0, collection);
    } else {
      nextCollections.push(collection);
    }

    await getAdapter().set({ [STORAGE_KEYS.COLLECTIONS]: nextCollections });
    notifyChange();
    return { ok: true, collection };
  });
}

export async function renameCollection(id, name, color) {
  return withWriteLock(async () => {
    if (id === UNCATEGORIZED_COLLECTION_ID) {
      return { ok: false, error: 'The Uncategorized collection cannot be renamed.' };
    }

    const data = await readAndInitializeUnsafe();
    const idx = data.collections.findIndex((c) => c.id === id);
    if (idx === -1) return { ok: false, error: 'Collection not found.' };

    const trimmed = String(name ?? '').trim();
    if (!trimmed) return { ok: false, error: 'Collection name is required.' };

    const duplicate = data.collections.some(
      (c) => c.id !== id && c.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      return { ok: false, error: 'Another collection already uses this name.' };
    }

    const updated = {
      ...data.collections[idx],
      name: trimmed,
      color: color || data.collections[idx].color,
    };

    const nextCollections = [...data.collections];
    nextCollections[idx] = updated;

    await getAdapter().set({ [STORAGE_KEYS.COLLECTIONS]: nextCollections });
    notifyChange();
    return { ok: true, collection: updated };
  });
}

/**
 * Deletes a collection while preserving all knowledge items and flashcards
 * by moving them into Uncategorized.
 */
export async function deleteCollection(id) {
  return withWriteLock(async () => {
    if (id === UNCATEGORIZED_COLLECTION_ID) {
      return { ok: false, error: 'The Uncategorized collection cannot be deleted.' };
    }

    const data = await readAndInitializeUnsafe();
    const nextCollections = data.collections.filter((c) => c.id !== id);
    if (nextCollections.length === data.collections.length) {
      return { ok: false, error: 'Collection not found.' };
    }

    const timestamp = nowISO();
    const nextKnowledge = data.knowledge.map((item) =>
      item.collectionId === id
        ? { ...item, collectionId: UNCATEGORIZED_COLLECTION_ID, updatedAt: timestamp }
        : item
    );
    const nextFlashcards = data.flashcards.map((card) =>
      card.collectionId === id
        ? { ...card, collectionId: UNCATEGORIZED_COLLECTION_ID, updatedAt: timestamp }
        : card
    );

    const nextPreferences =
      data.preferences.defaultCollectionId === id
        ? { ...data.preferences, defaultCollectionId: UNCATEGORIZED_COLLECTION_ID }
        : data.preferences;

    await getAdapter().set({
      [STORAGE_KEYS.COLLECTIONS]: ensureUncategorizedCollection(nextCollections),
      [STORAGE_KEYS.KNOWLEDGE]: nextKnowledge,
      [STORAGE_KEYS.FLASHCARDS]: nextFlashcards,
      [STORAGE_KEYS.PREFERENCES]: nextPreferences,
    });

    notifyChange();
    return { ok: true };
  });
}

export async function addTag(tagName) {
  return withWriteLock(async () => {
    const data = await readAndInitializeUnsafe();
    const cleaned = String(tagName ?? '').trim().replace(/^#/, '');
    if (!cleaned) return { ok: false, error: 'Tag name is required.' };

    const exists = data.tags.some((t) => t.toLowerCase() === cleaned.toLowerCase());
    if (exists) return { ok: false, error: 'Tag already exists.' };

    const nextTags = normalizeTagList([...data.tags, cleaned]);
    await getAdapter().set({ [STORAGE_KEYS.TAGS]: nextTags });
    notifyChange();
    return { ok: true, tag: cleaned, tags: nextTags };
  });
}

export async function renameTag(oldTag, newTag) {
  return withWriteLock(async () => {
    const data = await readAndInitializeUnsafe();
    const cleanNew = String(newTag ?? '').trim().replace(/^#/, '');
    if (!cleanNew) return { ok: false, error: 'New tag name is required.' };

    const oldLower = String(oldTag ?? '').toLowerCase();
    const timestamp = nowISO();

    const replaceInList = (list = []) =>
      normalizeTagList(list.map((t) => (t.toLowerCase() === oldLower ? cleanNew : t)));

    const nextKnowledge = data.knowledge.map((item) =>
      item.tags.some((t) => t.toLowerCase() === oldLower)
        ? { ...item, tags: replaceInList(item.tags), updatedAt: timestamp }
        : item
    );
    const nextFlashcards = data.flashcards.map((card) =>
      card.tags.some((t) => t.toLowerCase() === oldLower)
        ? { ...card, tags: replaceInList(card.tags), updatedAt: timestamp }
        : card
    );
    const nextTags = replaceInList(data.tags);

    await getAdapter().set({
      [STORAGE_KEYS.KNOWLEDGE]: nextKnowledge,
      [STORAGE_KEYS.FLASHCARDS]: nextFlashcards,
      [STORAGE_KEYS.TAGS]: nextTags,
    });

    notifyChange();
    return { ok: true, tags: nextTags };
  });
}

export async function deleteTag(tagName) {
  return withWriteLock(async () => {
    const data = await readAndInitializeUnsafe();
    const lower = String(tagName ?? '').toLowerCase();
    const timestamp = nowISO();

    const filterList = (list = []) => list.filter((t) => t.toLowerCase() !== lower);

    const nextKnowledge = data.knowledge.map((item) =>
      item.tags.some((t) => t.toLowerCase() === lower)
        ? { ...item, tags: filterList(item.tags), updatedAt: timestamp }
        : item
    );
    const nextFlashcards = data.flashcards.map((card) =>
      card.tags.some((t) => t.toLowerCase() === lower)
        ? { ...card, tags: filterList(card.tags), updatedAt: timestamp }
        : card
    );
    const nextTags = filterList(data.tags);

    await getAdapter().set({
      [STORAGE_KEYS.KNOWLEDGE]: nextKnowledge,
      [STORAGE_KEYS.FLASHCARDS]: nextFlashcards,
      [STORAGE_KEYS.TAGS]: nextTags,
    });

    notifyChange();
    return { ok: true, tags: nextTags };
  });
}

export async function updatePreferences(updates) {
  return withWriteLock(async () => {
    const data = await readAndInitializeUnsafe();
    const validIds = new Set(data.collections.map((c) => c.id));
    const nextPrefs = normalizePreferences(
      { ...data.preferences, ...updates },
      validIds
    );
    await getAdapter().set({ [STORAGE_KEYS.PREFERENCES]: nextPrefs });
    notifyChange();
    return { ok: true, preferences: nextPrefs };
  });
}

export async function replaceAllData(normalizedPayload) {
  return withWriteLock(async () => {
    const collections = ensureUncategorizedCollection(normalizedPayload.collections);
    const validIds = new Set(collections.map((c) => c.id));

    const knowledge = normalizedPayload.knowledge
      .map((item) => normalizeKnowledgeItem(item, validIds))
      .filter(Boolean);
    const flashcards = normalizedPayload.flashcards
      .map((card) => normalizeFlashcard(card, validIds))
      .filter(Boolean);
    const revisionHistory = normalizedPayload.revisionHistory
      .map(normalizeRevisionLog)
      .filter(Boolean);
    const tags = mergeKnownTags(normalizedPayload.tags, knowledge, flashcards);
    const preferences = normalizePreferences(normalizedPayload.preferences, validIds);

    await getAdapter().set({
      [STORAGE_KEYS.SCHEMA_VERSION]: SCHEMA_VERSION,
      [STORAGE_KEYS.COLLECTIONS]: collections,
      [STORAGE_KEYS.KNOWLEDGE]: knowledge,
      [STORAGE_KEYS.FLASHCARDS]: flashcards,
      [STORAGE_KEYS.TAGS]: tags,
      [STORAGE_KEYS.REVISION_HISTORY]: revisionHistory,
      [STORAGE_KEYS.PREFERENCES]: preferences,
    });

    notifyChange();
    return {
      ok: true,
      data: {
        schemaVersion: SCHEMA_VERSION,
        collections,
        knowledge,
        flashcards,
        tags,
        revisionHistory,
        preferences,
      },
    };
  });
}

export async function clearAllData() {
  return withWriteLock(async () => {
    const adapter = getAdapter();
    await adapter.remove(ALL_STORAGE_KEYS);
    const fresh = {
      [STORAGE_KEYS.SCHEMA_VERSION]: SCHEMA_VERSION,
      [STORAGE_KEYS.COLLECTIONS]: createDefaultCollections(),
      [STORAGE_KEYS.KNOWLEDGE]: [],
      [STORAGE_KEYS.FLASHCARDS]: [],
      [STORAGE_KEYS.TAGS]: [],
      [STORAGE_KEYS.REVISION_HISTORY]: [],
      [STORAGE_KEYS.PREFERENCES]: { ...DEFAULT_PREFERENCES },
    };
    await adapter.set(fresh);
    notifyChange();
    return { ok: true };
  });
}

export async function getStorageUsageBytes() {
  try {
    return await getAdapter().getBytesInUse();
  } catch {
    return 0;
  }
}
