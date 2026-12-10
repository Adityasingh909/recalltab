export const APP_VERSION = '1.0.0';
export const SCHEMA_VERSION = 1;
export const UNCATEGORIZED_COLLECTION_ID = 'uncategorized';

export const COLLECTION_COLORS = [
  '#635BFF',
  '#0EA5E9',
  '#10B981',
  '#8B5CF6',
  '#F59E0B',
  '#EC4899',
  '#14B8A6',
  '#64748B',
];

export function createDefaultCollections(timestamp = new Date().toISOString()) {
  return [
    { id: 'programming', name: 'Programming', color: '#635BFF', createdAt: timestamp },
    { id: 'dsa', name: 'DSA', color: '#0EA5E9', createdAt: timestamp },
    { id: 'backend', name: 'Backend Development', color: '#10B981', createdAt: timestamp },
    { id: 'frontend', name: 'Frontend Development', color: '#8B5CF6', createdAt: timestamp },
    { id: 'database', name: 'Database', color: '#F59E0B', createdAt: timestamp },
    { id: 'personal', name: 'Personal Learning', color: '#EC4899', createdAt: timestamp },
    { id: 'research', name: 'Research', color: '#14B8A6', createdAt: timestamp },
    { id: UNCATEGORIZED_COLLECTION_ID, name: 'Uncategorized', color: '#64748B', createdAt: timestamp },
  ];
}

export const DEFAULT_PREFERENCES = {
  theme: 'system',
  knowledgeView: 'grid',
  defaultCollectionId: UNCATEGORIZED_COLLECTION_ID,
};
