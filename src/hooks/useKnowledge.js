import { useCallback } from 'react';
import * as storage from '../services/storageService.js';
import { useRecallData } from './RecallDataContext.jsx';

export function useKnowledge() {
  const {
    knowledge,
    collections,
    tags,
    revisionHistory,
    preferences,
    loading,
    error,
    reload,
  } = useRecallData();

  const addKnowledge = useCallback(async (input, options) => {
    const res = await storage.addKnowledgeItem(input, options);
    if (res.ok) await reload({ silent: true });
    return res;
  }, [reload]);

  const updateKnowledge = useCallback(async (id, updates) => {
    const res = await storage.updateKnowledgeItem(id, updates);
    if (res.ok) await reload({ silent: true });
    return res;
  }, [reload]);

  const deleteKnowledge = useCallback(async (id) => {
    const res = await storage.deleteKnowledgeItem(id);
    if (res.ok) await reload({ silent: true });
    return res;
  }, [reload]);

  const toggleFavorite = useCallback(async (id) => {
    const res = await storage.toggleKnowledgeFavorite(id);
    if (res.ok) await reload({ silent: true });
    return res;
  }, [reload]);

  const recordReview = useCallback(async (id, rating) => {
    const res = await storage.recordKnowledgeReview(id, rating);
    if (res.ok) await reload({ silent: true });
    return res;
  }, [reload]);

  const createCollection = useCallback(async (payload) => {
    const res = await storage.addCollection(payload);
    if (res.ok) await reload({ silent: true });
    return res;
  }, [reload]);

  const renameCollection = useCallback(async (id, name, color) => {
    const res = await storage.renameCollection(id, name, color);
    if (res.ok) await reload({ silent: true });
    return res;
  }, [reload]);

  const removeCollection = useCallback(async (id) => {
    const res = await storage.deleteCollection(id);
    if (res.ok) await reload({ silent: true });
    return res;
  }, [reload]);

  const createTag = useCallback(async (name) => {
    const res = await storage.addTag(name);
    if (res.ok) await reload({ silent: true });
    return res;
  }, [reload]);

  const renameTag = useCallback(async (oldTag, newTag) => {
    const res = await storage.renameTag(oldTag, newTag);
    if (res.ok) await reload({ silent: true });
    return res;
  }, [reload]);

  const deleteTag = useCallback(async (name) => {
    const res = await storage.deleteTag(name);
    if (res.ok) await reload({ silent: true });
    return res;
  }, [reload]);

  const updatePreferences = useCallback(async (updates) => {
    const res = await storage.updatePreferences(updates);
    if (res.ok) await reload({ silent: true });
    return res;
  }, [reload]);

  const replaceAllData = useCallback(async (payload) => {
    const res = await storage.replaceAllData(payload);
    if (res.ok) await reload({ silent: true });
    return res;
  }, [reload]);

  const clearAllData = useCallback(async () => {
    const res = await storage.clearAllData();
    if (res.ok) await reload({ silent: true });
    return res;
  }, [reload]);

  return {
    knowledge,
    collections,
    tags,
    revisionHistory,
    preferences,
    loading,
    error,
    reload,
    addKnowledge,
    updateKnowledge,
    deleteKnowledge,
    toggleFavorite,
    recordReview,
    createCollection,
    renameCollection,
    removeCollection,
    createTag,
    renameTag,
    deleteTag,
    updatePreferences,
    replaceAllData,
    clearAllData,
  };
}
