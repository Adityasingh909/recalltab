import { isRestrictedUrl, MSG_TYPES, PENDING_SECTION_KEY } from '../services/messagingService.js';
import { addKnowledgeItem, ensureInitialized } from '../services/storageService.js';
import { suggestTitleFromText } from '../utils/searchUtils.js';
import {
  handleContextMenuClick,
  notifyTabToast,
  registerContextMenu,
  showNotification,
} from './contextMenu.js';

async function getActiveTabSelection() {
  if (!chrome.tabs?.query) return null;
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  const tab = tabs?.[0];
  if (!tab?.id) return null;

  if (isRestrictedUrl(tab.url || '')) {
    return { tab, selectedText: '', restricted: true };
  }

  try {
    const response = await chrome.tabs.sendMessage(tab.id, {
      type: MSG_TYPES.GET_PAGE_CONTEXT,
    });
    if (response) {
      return {
        tab,
        selectedText: String(response.selectedText || '').trim(),
        title: response.title || tab.title || '',
        url: response.url || tab.url || '',
      };
    }
  } catch {
    // Content script might not be loaded yet on an older tab.
  }

  if (chrome.scripting?.executeScript) {
    try {
      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => ({
          selectedText: window.getSelection()?.toString()?.trim() || '',
          title: document.title || '',
          url: window.location.href || '',
        }),
      });
      const res = results?.[0]?.result;
      if (res) {
        return {
          tab,
          selectedText: String(res.selectedText || '').trim(),
          title: res.title || tab.title || '',
          url: res.url || tab.url || '',
        };
      }
    } catch {
      // Restricted page or script execution disallowed.
    }
  }

  return { tab, selectedText: '', title: tab.title || '', url: tab.url || '' };
}

async function handleQuickSaveCommand() {
  const ctx = await getActiveTabSelection();
  if (!ctx || ctx.restricted) {
    showNotification(
      'RecallTab Quick Save',
      'Cannot read selection on browser internal pages. Click the RecallTab icon to add manually.'
    );
    return;
  }

  if (!ctx.selectedText) {
    showNotification(
      'No text selected',
      'Select text on the page first, or open RecallTab popup (Alt+Shift+R) to type a note.'
    );
    return;
  }

  const res = await addKnowledgeItem({
    title: suggestTitleFromText(ctx.selectedText, ctx.title),
    content: ctx.selectedText,
    sourceUrl: ctx.url,
    sourceTitle: ctx.title,
  });

  if (res.duplicate) {
    showNotification('Already in RecallTab', `"${res.existingItem.title}" is already saved.`);
    await notifyTabToast(ctx.tab.id, 'Already saved in RecallTab', 'info');
    return;
  }

  if (res.ok) {
    showNotification('Saved to RecallTab', res.item.title);
    await notifyTabToast(ctx.tab.id, 'Saved to RecallTab', 'success');
  } else {
    showNotification('RecallTab', res.error || 'Could not save selection.');
  }
}

async function handleOpenSidePanel(section = 'dashboard', windowIdOverride = null) {
  try {
    if (chrome.storage?.local && section) {
      await chrome.storage.local.set({ [PENDING_SECTION_KEY]: section });
    }
  } catch {
    // Non-fatal.
  }

  let windowId = windowIdOverride;
  if (windowId === null && chrome.tabs?.query) {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    windowId = tabs?.[0]?.windowId ?? null;
  }

  if (chrome.sidePanel?.open && windowId !== null) {
    try {
      await chrome.sidePanel.open({ windowId });
      return;
    } catch {
      // Fall back to opening a tab below.
    }
  }

  if (chrome.tabs?.create && chrome.runtime?.getURL) {
    await chrome.tabs.create({ url: chrome.runtime.getURL(`sidepanel.html#${section}`) });
  }
}

if (typeof chrome !== 'undefined' && chrome.runtime) {
  chrome.runtime.onInstalled.addListener(async () => {
    await ensureInitialized();
    registerContextMenu();
    if (chrome.sidePanel?.setPanelBehavior) {
      try {
        await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: false });
      } catch {
        // Ignore if unsupported in browser version.
      }
    }
  });

  chrome.runtime.onStartup?.addListener(async () => {
    await ensureInitialized();
    registerContextMenu();
  });

  chrome.contextMenus?.onClicked.addListener((info, tab) => {
    handleContextMenuClick(info, tab);
  });

  chrome.commands?.onCommand.addListener((command) => {
    if (command === 'quick-save-selection') {
      handleQuickSaveCommand();
    } else if (command === 'open-side-panel') {
      handleOpenSidePanel('dashboard');
    }
  });

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (!message?.type) return false;

    if (message.type === MSG_TYPES.SAVE_KNOWLEDGE) {
      addKnowledgeItem(message.payload)
        .then((res) => sendResponse(res))
        .catch((err) => sendResponse({ ok: false, error: err?.message || 'Save failed.' }));
      return true;
    }

    if (message.type === MSG_TYPES.OPEN_SIDE_PANEL) {
      handleOpenSidePanel(message.section || 'dashboard', sender?.tab?.windowId ?? null)
        .then(() => sendResponse({ ok: true }))
        .catch(() => sendResponse({ ok: false }));
      return true;
    }

    return false;
  });
}
