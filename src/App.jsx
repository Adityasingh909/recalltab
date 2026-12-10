import { AlertCircle } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { Header } from './components/Header.jsx';
import { KnowledgeFormModal } from './components/KnowledgeFormModal.jsx';
import { GlobalSearchModal } from './components/SearchBar.jsx';
import { Sidebar } from './components/Sidebar.jsx';
import { RecallDataProvider } from './hooks/RecallDataContext.jsx';
import { useFlashcards } from './hooks/useFlashcards.js';
import { useKnowledge } from './hooks/useKnowledge.js';
import { useTheme } from './hooks/useTheme.js';
import { CollectionsPage } from './pages/CollectionsPage.jsx';
import { Dashboard } from './pages/Dashboard.jsx';
import { FlashcardsPage } from './pages/FlashcardsPage.jsx';
import { KnowledgePage } from './pages/KnowledgePage.jsx';
import { RevisionPage } from './pages/RevisionPage.jsx';
import { SettingsPage } from './pages/SettingsPage.jsx';
import {
  isExtensionContext,
  MSG_TYPES,
  onRuntimeMessage,
  PENDING_SECTION_KEY,
} from './services/messagingService.js';
import { classifyKnowledgeReviewState } from './services/revisionService.js';

const SECTION_META = {
  dashboard: {
    title: 'Dashboard',
    subtitle: 'Overview of your learning memory and daily revision queue',
  },
  knowledge: {
    title: 'My Knowledge',
    subtitle: 'Search, filter, organize, and edit saved snippets and notes',
  },
  revision: {
    title: 'Daily Revision',
    subtitle: 'Spaced repetition active recall',
  },
  flashcards: {
    title: 'Flashcards',
    subtitle: 'Study cards with flip animations and difficulty tracking',
  },
  collections: {
    title: 'Collections & Tags',
    subtitle: 'Organize topics and custom labels',
  },
  settings: {
    title: 'Settings',
    subtitle: 'Theme, shortcuts, JSON backup, and app info',
  },
};

const VALID_SECTIONS = new Set(Object.keys(SECTION_META));

function getHashSection() {
  if (typeof window === 'undefined') return null;
  const raw = window.location.hash.replace(/^#/, '').trim();
  return VALID_SECTIONS.has(raw) ? raw : null;
}

function WorkspaceShell() {
  useTheme();

  const {
    knowledge,
    collections,
    tags,
    revisionHistory,
    preferences,
    loading,
    error,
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
  } = useKnowledge();

  const {
    flashcards,
    createFlashcard,
    editFlashcard,
    removeFlashcard,
    toggleDifficult,
  } = useFlashcards();

  const [activeSection, setActiveSection] = useState(() => getHashSection() || 'dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);

  const [knowledgeColFilter, setKnowledgeColFilter] = useState('all');
  const [knowledgeTagFilter, setKnowledgeTagFilter] = useState('all');
  const [knowledgeSearchInit, setKnowledgeSearchInit] = useState('');
  const [selectedFlashcardId, setSelectedFlashcardId] = useState(null);

  // Check pending navigation intent from popup / background.
  useEffect(() => {
    if (isExtensionContext() && chrome.storage?.local) {
      chrome.storage.local.get([PENDING_SECTION_KEY]).then((res) => {
        const pending = res?.[PENDING_SECTION_KEY];
        if (pending && VALID_SECTIONS.has(pending)) {
          setActiveSection(pending);
          chrome.storage.local.remove([PENDING_SECTION_KEY]).catch(() => {});
        }
      }).catch(() => {});
    }

    const unsubscribe = onRuntimeMessage((message) => {
      if (message?.type === MSG_TYPES.NAVIGATE_SECTION && VALID_SECTIONS.has(message.section)) {
        setActiveSection(message.section);
      }
    });

    return unsubscribe;
  }, []);

  // Global Cmd/Ctrl + K shortcut for Search.
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const dueCount = useMemo(
    () => classifyKnowledgeReviewState(knowledge).dueNow.length,
    [knowledge]
  );

  const handleNavigate = (section) => {
    if (!VALID_SECTIONS.has(section)) return;
    if (section === 'knowledge') {
      // Preserve explicit filter only when triggered via collection/tag helpers.
    }
    setActiveSection(section);
  };

  const handleOpenCollectionInLibrary = (collectionId) => {
    setKnowledgeColFilter(collectionId);
    setKnowledgeTagFilter('all');
    setKnowledgeSearchInit('');
    setActiveSection('knowledge');
  };

  const handleOpenTagInLibrary = (tagName) => {
    setKnowledgeTagFilter(tagName);
    setKnowledgeColFilter('all');
    setKnowledgeSearchInit('');
    setActiveSection('knowledge');
  };

  const meta = SECTION_META[activeSection] || SECTION_META.dashboard;

  return (
    <div className="min-h-screen flex" style={{ backgroundColor: 'var(--bg-app)', color: 'var(--text-main)' }}>
      <Sidebar
        activeSection={activeSection}
        onNavigate={(sec) => {
          if (sec === 'knowledge') {
            setKnowledgeColFilter('all');
            setKnowledgeTagFilter('all');
            setKnowledgeSearchInit('');
          }
          handleNavigate(sec);
        }}
        onOpenSearch={() => setSearchOpen(true)}
        dueCount={dueCount}
        knowledgeCount={knowledge.length}
        flashcardsCount={flashcards.length}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <Header
          title={meta.title}
          subtitle={meta.subtitle}
          onOpenMenu={() => setMobileMenuOpen(true)}
          onOpenSearch={() => setSearchOpen(true)}
          onQuickAdd={() => setQuickAddOpen(true)}
          dueCount={dueCount}
          onStartRevision={() => handleNavigate('revision')}
        />

        <main className="flex-1 p-4 sm:p-6 max-w-5xl w-full mx-auto">
          {error && (
            <div
              className="mb-4 p-3 rounded-xl border text-xs flex items-center gap-2"
              style={{
                backgroundColor: 'var(--danger-soft)',
                borderColor: 'var(--danger)',
                color: 'var(--danger)',
              }}
            >
              <AlertCircle size={15} />
              <span>{error}</span>
            </div>
          )}

          {activeSection === 'dashboard' && (
            <Dashboard
              knowledge={knowledge}
              flashcards={flashcards}
              collections={collections}
              revisionHistory={revisionHistory}
              onNavigate={handleNavigate}
              onQuickAdd={() => setQuickAddOpen(true)}
              onSelectCollection={handleOpenCollectionInLibrary}
            />
          )}

          {activeSection === 'knowledge' && (
            <KnowledgePage
              knowledge={knowledge}
              collections={collections}
              tags={tags}
              preferences={preferences}
              loading={loading}
              initialCollectionFilter={knowledgeColFilter}
              initialTagFilter={knowledgeTagFilter}
              initialSearchQuery={knowledgeSearchInit}
              onAddKnowledge={addKnowledge}
              onUpdateKnowledge={updateKnowledge}
              onDeleteKnowledge={deleteKnowledge}
              onToggleFavorite={toggleFavorite}
              onUpdatePreferences={updatePreferences}
              onCreateFlashcard={createFlashcard}
            />
          )}

          {activeSection === 'revision' && (
            <RevisionPage
              knowledge={knowledge}
              collections={collections}
              revisionHistory={revisionHistory}
              onRecordReview={recordReview}
              onNavigateKnowledge={() => handleNavigate('knowledge')}
            />
          )}

          {activeSection === 'flashcards' && (
            <FlashcardsPage
              flashcards={flashcards}
              knowledge={knowledge}
              collections={collections}
              tags={tags}
              preferences={preferences}
              initialSelectedCardId={selectedFlashcardId}
              onCreateFlashcard={createFlashcard}
              onEditFlashcard={editFlashcard}
              onDeleteFlashcard={removeFlashcard}
              onToggleDifficult={toggleDifficult}
            />
          )}

          {activeSection === 'collections' && (
            <CollectionsPage
              collections={collections}
              tags={tags}
              knowledge={knowledge}
              flashcards={flashcards}
              onCreateCollection={createCollection}
              onRenameCollection={renameCollection}
              onDeleteCollection={removeCollection}
              onCreateTag={createTag}
              onRenameTag={renameTag}
              onDeleteTag={deleteTag}
              onOpenCollectionInLibrary={handleOpenCollectionInLibrary}
              onOpenTagInLibrary={handleOpenTagInLibrary}
            />
          )}

          {activeSection === 'settings' && (
            <SettingsPage
              collections={collections}
              preferences={preferences}
              onUpdatePreferences={updatePreferences}
              onReplaceAllData={replaceAllData}
              onClearAllData={clearAllData}
            />
          )}
        </main>
      </div>

      {/* Global Search Modal */}
      <GlobalSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        knowledge={knowledge}
        flashcards={flashcards}
        collections={collections}
        onSelectKnowledge={(_item, query) => {
          setKnowledgeColFilter('all');
          setKnowledgeTagFilter('all');
          setKnowledgeSearchInit(query);
          setActiveSection('knowledge');
        }}
        onSelectFlashcard={(card) => {
          setSelectedFlashcardId(card.id);
          setActiveSection('flashcards');
        }}
      />

      {/* Global Quick Add Knowledge Modal */}
      <KnowledgeFormModal
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        collections={collections}
        availableTags={tags}
        defaultCollectionId={preferences?.defaultCollectionId || 'uncategorized'}
        onSubmit={addKnowledge}
      />
    </div>
  );
}

export function App() {
  return (
    <RecallDataProvider>
      <WorkspaceShell />
    </RecallDataProvider>
  );
}

export default App;
