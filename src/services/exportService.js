import { APP_VERSION, SCHEMA_VERSION } from '../data/defaultCollections.js';
import { nowISO, toLocalDateKey } from '../utils/dateUtils.js';
import { normalizeText } from '../utils/searchUtils.js';
import {
  ensureUncategorizedCollection,
  mergeKnownTags,
  normalizeCollection,
  normalizeFlashcard,
  normalizeKnowledgeItem,
  normalizePreferences,
  normalizeRevisionLog,
  normalizeTagList,
} from './storageService.js';

export function buildExportPayload(data) {
  return {
    app: 'RecallTab',
    appVersion: APP_VERSION,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: nowISO(),
    data: {
      knowledge: data.knowledge || [],
      flashcards: data.flashcards || [],
      collections: data.collections || [],
      tags: data.tags || [],
      revisionHistory: data.revisionHistory || [],
      preferences: data.preferences || {},
    },
  };
}

/**
 * Validates and normalizes an imported JSON string or parsed object.
 * Supports both wrapped { app: 'RecallTab', data: { ... } } and direct { knowledge, ... } shapes.
 */
export function validateImportPayload(rawInput) {
  let parsed = rawInput;
  if (typeof rawInput === 'string') {
    try {
      parsed = JSON.parse(rawInput);
    } catch {
      return { valid: false, error: 'Invalid JSON file. Could not parse file contents.' };
    }
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { valid: false, error: 'Invalid backup format. Expected a JSON object.' };
  }

  const root =
    parsed.data && typeof parsed.data === 'object' && !Array.isArray(parsed.data)
      ? parsed.data
      : parsed;

  const hasRecognizedKey =
    'knowledge' in root ||
    'flashcards' in root ||
    'collections' in root ||
    'revisionHistory' in root;

  if (!hasRecognizedKey) {
    return {
      valid: false,
      error: 'Unrecognized backup structure. Missing RecallTab data fields.',
    };
  }

  if (root.knowledge !== undefined && !Array.isArray(root.knowledge)) {
    return { valid: false, error: 'Invalid backup: "knowledge" must be an array.' };
  }
  if (root.flashcards !== undefined && !Array.isArray(root.flashcards)) {
    return { valid: false, error: 'Invalid backup: "flashcards" must be an array.' };
  }
  if (root.collections !== undefined && !Array.isArray(root.collections)) {
    return { valid: false, error: 'Invalid backup: "collections" must be an array.' };
  }
  if (root.tags !== undefined && !Array.isArray(root.tags)) {
    return { valid: false, error: 'Invalid backup: "tags" must be an array.' };
  }
  if (root.revisionHistory !== undefined && !Array.isArray(root.revisionHistory)) {
    return { valid: false, error: 'Invalid backup: "revisionHistory" must be an array.' };
  }
  if (
    root.preferences !== undefined &&
    (typeof root.preferences !== 'object' || Array.isArray(root.preferences) || root.preferences === null)
  ) {
    return { valid: false, error: 'Invalid backup: "preferences" must be an object.' };
  }

  const rawCollections = (root.collections || []).map((c) => normalizeCollection(c)).filter(Boolean);
  const collections = ensureUncategorizedCollection(rawCollections);
  const validCollectionIds = new Set(collections.map((c) => c.id));

  const knowledge = [];
  for (const item of root.knowledge || []) {
    if (!item || typeof item !== 'object') {
      return { valid: false, error: 'Invalid knowledge entry found in backup.' };
    }
    if (!String(item.content ?? '').trim() && !String(item.title ?? '').trim()) {
      return {
        valid: false,
        error: 'One or more knowledge items are missing both title and content.',
      };
    }
    const normalized = normalizeKnowledgeItem(item, validCollectionIds);
    if (normalized) knowledge.push(normalized);
  }

  const flashcards = [];
  for (const card of root.flashcards || []) {
    if (!card || typeof card !== 'object') {
      return { valid: false, error: 'Invalid flashcard entry found in backup.' };
    }
    const normalized = normalizeFlashcard(card, validCollectionIds);
    if (!normalized) {
      return {
        valid: false,
        error: 'One or more flashcards are missing a question or answer.',
      };
    }
    flashcards.push(normalized);
  }

  const revisionHistory = (root.revisionHistory || [])
    .map(normalizeRevisionLog)
    .filter(Boolean);

  const tags = mergeKnownTags(normalizeTagList(root.tags || []), knowledge, flashcards);
  const preferences = normalizePreferences(root.preferences || {}, validCollectionIds);

  const normalizedData = {
    knowledge,
    flashcards,
    collections,
    tags,
    revisionHistory,
    preferences,
  };

  return {
    valid: true,
    normalizedData,
    summary: {
      knowledgeCount: knowledge.length,
      flashcardsCount: flashcards.length,
      collectionsCount: collections.length,
      tagsCount: tags.length,
      revisionHistoryCount: revisionHistory.length,
      exportedAt: parsed.exportedAt || null,
    },
  };
}

export function mergeImportData(existingData, importedData) {
  const existingCollections = ensureUncategorizedCollection(existingData.collections || []);
  const collectionIds = new Set(existingCollections.map((c) => c.id));
  const collectionNames = new Set(existingCollections.map((c) => c.name.toLowerCase()));
  const mergedCollections = [...existingCollections];

  for (const col of importedData.collections || []) {
    if (!collectionIds.has(col.id) && !collectionNames.has(col.name.toLowerCase())) {
      collectionIds.add(col.id);
      collectionNames.add(col.name.toLowerCase());
      mergedCollections.push(col);
    }
  }

  const mergedKnowledge = [...(existingData.knowledge || [])];
  const knowledgeIds = new Set(mergedKnowledge.map((k) => k.id));
  const knowledgeFingerprints = new Set(
    mergedKnowledge.map((k) => `${normalizeText(k.content)}::${(k.sourceUrl || '').toLowerCase()}`)
  );

  for (const item of importedData.knowledge || []) {
    const fingerprint = `${normalizeText(item.content)}::${(item.sourceUrl || '').toLowerCase()}`;
    if (!knowledgeIds.has(item.id) && !knowledgeFingerprints.has(fingerprint)) {
      knowledgeIds.add(item.id);
      knowledgeFingerprints.add(fingerprint);
      const validCol = collectionIds.has(item.collectionId) ? item.collectionId : 'uncategorized';
      mergedKnowledge.push({ ...item, collectionId: validCol });
    }
  }

  const mergedFlashcards = [...(existingData.flashcards || [])];
  const cardIds = new Set(mergedFlashcards.map((c) => c.id));
  const cardFingerprints = new Set(
    mergedFlashcards.map((c) => `${normalizeText(c.question)}::${normalizeText(c.answer)}`)
  );

  for (const card of importedData.flashcards || []) {
    const fingerprint = `${normalizeText(card.question)}::${normalizeText(card.answer)}`;
    if (!cardIds.has(card.id) && !cardFingerprints.has(fingerprint)) {
      cardIds.add(card.id);
      cardFingerprints.add(fingerprint);
      const validCol = collectionIds.has(card.collectionId) ? card.collectionId : 'uncategorized';
      mergedFlashcards.push({ ...card, collectionId: validCol });
    }
  }

  const mergedHistory = [...(existingData.revisionHistory || [])];
  const historyIds = new Set(mergedHistory.map((h) => h.id));
  for (const entry of importedData.revisionHistory || []) {
    if (!historyIds.has(entry.id)) {
      historyIds.add(entry.id);
      mergedHistory.push(entry);
    }
  }
  mergedHistory.sort((a, b) => new Date(b.reviewedAt) - new Date(a.reviewedAt));

  const mergedTags = mergeKnownTags(
    existingData.tags || [],
    importedData.tags ? [{ tags: importedData.tags }] : [],
    mergedKnowledge,
    mergedFlashcards
  );

  return {
    collections: ensureUncategorizedCollection(mergedCollections),
    knowledge: mergedKnowledge,
    flashcards: mergedFlashcards,
    revisionHistory: mergedHistory,
    tags: mergedTags,
    preferences: existingData.preferences || importedData.preferences,
  };
}

export function downloadJsonBackup(payload, date = new Date()) {
  if (typeof document === 'undefined') return false;
  const dateKey = toLocalDateKey(date) || 'backup';
  const filename = `recalltab-backup-${dateKey}.json`;
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
