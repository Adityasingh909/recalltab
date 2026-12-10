import { useCallback } from 'react';
import * as storage from '../services/storageService.js';
import { useRecallData } from './RecallDataContext.jsx';

export function useFlashcards() {
  const { flashcards, collections, tags, loading, error, reload } = useRecallData();

  const createFlashcard = useCallback(async (input) => {
    const res = await storage.addFlashcard(input);
    if (res.ok) await reload({ silent: true });
    return res;
  }, [reload]);

  const editFlashcard = useCallback(async (id, updates) => {
    const res = await storage.updateFlashcard(id, updates);
    if (res.ok) await reload({ silent: true });
    return res;
  }, [reload]);

  const removeFlashcard = useCallback(async (id) => {
    const res = await storage.deleteFlashcard(id);
    if (res.ok) await reload({ silent: true });
    return res;
  }, [reload]);

  const toggleDifficult = useCallback(async (id) => {
    const res = await storage.toggleFlashcardDifficult(id);
    if (res.ok) await reload({ silent: true });
    return res;
  }, [reload]);

  return {
    flashcards,
    collections,
    tags,
    loading,
    error,
    reload,
    createFlashcard,
    editFlashcard,
    removeFlashcard,
    toggleDifficult,
  };
}
