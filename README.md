# RecallTab

> **Never forget what you learn online.**

RecallTab is a personal learning memory Chrome Extension (Manifest V3) built with React 19, Vite, Tailwind CSS, and local Chrome storage. Save key snippets, code, documentation excerpts, and personal notes from any webpage, organize them by collection and tag, study active-recall flashcards, and retain what you learn through SM-2-inspired spaced repetition.

---

## Features

- **Quick Save (Popup, Context Menu & Keyboard Shortcut)**
  - Automatically captures highlighted text, website title, source URL, and timestamp from the active tab.
  - Add a custom title, personal explanation/notes, collection, and tags.
  - Right-click context menu: **Save to RecallTab** with confirmation notifications and duplicate protection.
  - Keyboard shortcuts (`Alt+Shift+R` popup, `Alt+Shift+S` instant save, `Alt+Shift+O` side panel).
- **Knowledge Library**
  - Search by title, snippet content, personal notes, and tags.
  - Filter by collection, tag, or favorites; sort by newest, oldest, or alphabetical order.
  - Grid and List views, copy content, open original URL in a new tab, edit, delete, and convert items into flashcards.
- **Daily Revision (Spaced Repetition)**
  - SM-2-inspired intervals: **1 day → 3 days → 7 days → 14 days → 30 days** (scaling dynamically thereafter).
  - Reveal-gated review flow (items are never marked reviewed just by opening them).
  - Four recall ratings (**Again**, **Hard**, **Good**, **Easy**) updating ease factor, interval, next review date, and revision history.
- **Flashcards**
  - Create, edit, and delete manual flashcards with Question, Answer, and optional Explanation.
  - Convert any saved knowledge item into a flashcard by entering your own Question and Answer.
  - 3D flip animation, Previous/Next navigation, Shuffle, Mark Difficult filter, and session progress tracking.
- **Collections & Tags**
  - Pre-configured with 8 default collections: *Programming*, *DSA*, *Backend Development*, *Frontend Development*, *Database*, *Personal Learning*, *Research*, and *Uncategorized*.
  - Create, rename, and delete custom collections (deleting a collection safely moves items to *Uncategorized* without deleting knowledge).
  - Create, rename, and remove custom tags across knowledge items and flashcards.
- **Dashboard & Global Search**
  - Real-time statistics from local storage: total saved, reviewed count, due today, overdue, upcoming, flashcards, and consecutive-day learning streak.
  - Global search (`Cmd/Ctrl + K`) across knowledge items and flashcards with highlighted matching terms.
- **Settings & Portable Backups**
  - Light, Dark, and System themes using CSS variables.
  - Full JSON export (knowledge, flashcards, collections, tags, revision history, preferences).
  - Validated JSON import with safe **Merge** or **Replace** confirmation before changing data.
  - Two-step confirmation to clear local data.

---

## Technology Stack

- **React 19** (`react`, `react-dom`)
- **Vite** (multi-page UI + standalone MV3 service worker & content script bundling)
- **JavaScript** (ESM, no TypeScript)
- **Tailwind CSS v4** (`@tailwindcss/vite` + CSS custom property themes)
- **Chrome Extension Manifest V3** (`storage`, `contextMenus`, `sidePanel`, `activeTab`, `scripting`, `notifications`, `commands`)
- **Lucide React** icons

---

## Project Structure

```text
recalltab/
  public/
    icons/
      icon16.png
      icon32.png
      icon48.png
      icon128.png
  src/
    background/
      contextMenu.js         # Context menu registration, click save & notifications
      serviceWorker.js       # MV3 lifecycle, commands, and runtime messaging
    content/
      content.js             # Selection capture & isolated Shadow DOM toast feedback
    popup/
      Popup.jsx              # Compact Quick Save & Recent Saves popup UI
      popup.css
      main.jsx
    sidepanel/
      SidePanel.jsx          # Side Panel entry wrapper
      main.jsx
    components/
      BrandLogo.jsx
      EmptyState.jsx
      Flashcard.jsx
      FlashcardFormModal.jsx
      Header.jsx
      HighlightedText.jsx
      KnowledgeCard.jsx
      KnowledgeFormModal.jsx
      Modal.jsx
      SearchBar.jsx
      Sidebar.jsx
      StatCard.jsx
      TagInput.jsx
      ThemeToggle.jsx
    pages/
      CollectionsPage.jsx
      Dashboard.jsx
      FlashcardsPage.jsx
      KnowledgePage.jsx
      RevisionPage.jsx
      SettingsPage.jsx
    hooks/
      RecallDataContext.jsx
      useFlashcards.js
      useKnowledge.js
      useTheme.js
    services/
      exportService.js       # JSON export, schema validation, and safe merge
      messagingService.js    # Chrome runtime/tabs/sidePanel/commands helpers
      revisionService.js     # SM-2 scheduling, due classification & streak logic
      storageService.js      # Centralized chrome.storage.local layer & migrations
    utils/
      dateUtils.js
      idUtils.js
      searchUtils.js
    styles/
      index.css
      theme.css
    data/
      defaultCollections.js
    App.jsx
    main.jsx
  tests/
    extensionHandlers.test.js
    revisionService.test.js
    searchAndExport.test.js
    storageAndCollections.test.js
  index.html
  popup.html
  sidepanel.html
  manifest.json
  package.json
  vite.config.js
  README.md
```

---

## Installation & How to Load in Chrome

1. Run `npm install`
2. Run `npm run build`
3. Open `chrome://extensions` in Google Chrome.
4. Enable **Developer mode** (toggle in the top-right corner).
5. Click **Load unpacked**.
6. Select the generated `dist` folder inside this project (`recalltab/dist`).

---

## Development Commands

```bash
# Install dependencies
npm install

# Start Vite development server for rapid UI preview (uses localStorage fallback outside Chrome)
npm run dev

# Build the complete Chrome Extension into dist/
npm run build

# Preview the built production UI locally
npm run preview

# Run unit & integration tests (Node test runner)
npm test
```

---

## How to Test Extension Features in Chrome

### 1. How to Test Quick Save (Popup & Keyboard Shortcuts)
1. Open any standard webpage (`https://developer.mozilla.org`, Wikipedia, GitHub, etc.).
2. Highlight a paragraph or code snippet.
3. Click the **RecallTab** icon in the Chrome toolbar (or press `Alt+Shift+R`).
4. Verify the selected text, page title, and URL appear automatically in the Quick Save form.
5. Add optional custom title, personal notes, tags, and collection, then click **Save Knowledge**.
6. Alternatively, highlight text and press `Alt+Shift+S` to save immediately in the background with a confirmation notification.

### 2. How to Test the Context Menu
1. Highlight any text on a standard `http://` or `https://` webpage.
2. Right-click the selected text and choose **Save to RecallTab**.
3. Verify you receive a desktop confirmation notification (*Saved to RecallTab*) and an in-page toast pill.
4. Open the RecallTab Popup or Side Panel (`Alt+Shift+O` or **Open RecallTab**) and verify the snippet appears in **Recent Saves** and **My Knowledge** with its source title and URL.
5. Right-click and save the exact same selection on the same page again to verify duplicate prevention (*Already in RecallTab*).

### 3. How to Test Persistence, Revision, Flashcards & Backups
1. Open the Side Panel (**Open RecallTab**), switch to **Daily Revision**, click **Show Content & Notes**, and rate an item (**Again**, **Hard**, **Good**, or **Easy**).
2. Restart Chrome or close and reopen the Side Panel to confirm `chrome.storage.local` data and learning streak persist.
3. In **Settings**, click **Export JSON Backup** to save a `.json` file, clear or edit data, and import it back to test **Merge** and **Replace** validation.

---

## Known Limitations

- **Restricted Browser Pages:** Chrome restricts content scripts and `chrome.scripting` on internal browser URLs (`chrome://`, `chrome-extension://`, `about:`, Chrome Web Store) and certain built-in PDF viewers. On these pages, RecallTab gracefully lets you type or paste content manually in the Quick Save popup.
- **Already-Open Tabs Before Extension Install:** Tabs that were already open prior to loading/reloading the unpacked extension may not have the content script running until refreshed; RecallTab falls back to `chrome.scripting.executeScript` via `activeTab` when opening the popup or pressing `Alt+Shift+S`, or manual entry if blocked.
- **Offline Storage Scope:** Data is stored locally in `chrome.storage.local` on your device with no external backend or cross-device cloud sync; use **Settings → Export Data (JSON)** to back up or move your library across devices.
- **Browser Shortcut Conflicts:** Default shortcuts (`Alt+Shift+R`, `Alt+Shift+S`, `Alt+Shift+O`) can be customized or reassigned if another extension or OS shortcut uses them at `chrome://extensions/shortcuts`.
