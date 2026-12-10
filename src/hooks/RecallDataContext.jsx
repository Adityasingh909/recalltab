import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { DEFAULT_PREFERENCES } from '../data/defaultCollections.js';
import * as storage from '../services/storageService.js';

const RecallDataContext = createContext(null);

export function RecallDataProvider({ children }) {
  const [data, setData] = useState({
    knowledge: [],
    flashcards: [],
    collections: [],
    tags: [],
    revisionHistory: [],
    preferences: { ...DEFAULT_PREFERENCES },
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const reload = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const next = await storage.getAllData();
      setData(next);
      setError(null);
    } catch (err) {
      setError(err?.message || 'Failed to load data from storage.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
    const unsubscribe = storage.subscribeToStorageChanges(() => {
      reload({ silent: true });
    });
    return unsubscribe;
  }, [reload]);

  const value = {
    ...data,
    loading,
    error,
    reload,
  };

  return (
    <RecallDataContext.Provider value={value}>
      {children}
    </RecallDataContext.Provider>
  );
}

export function useRecallData() {
  const ctx = useContext(RecallDataContext);
  if (!ctx) {
    throw new Error('useRecallData must be used inside RecallDataProvider.');
  }
  return ctx;
}
