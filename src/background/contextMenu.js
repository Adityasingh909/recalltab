import { MSG_TYPES } from '../services/messagingService.js';
import { addKnowledgeItem } from '../services/storageService.js';
import { suggestTitleFromText } from '../utils/searchUtils.js';

export const CONTEXT_MENU_SAVE_ID = 'recalltab-save-selection';

export function showNotification(title, message) {
  if (typeof chrome === 'undefined' || !chrome.notifications?.create) {
    return;
  }
  try {
    const iconUrl = chrome.runtime?.getURL
      ? chrome.runtime.getURL('icons/icon128.png')
      : 'icons/icon128.png';
    chrome.notifications.create(`recalltab-${Date.now()}`, {
      type: 'basic',
      iconUrl,
      title,
      message,
      priority: 1,
    });
  } catch {
    // Notifications may be unavailable or disabled by OS/user settings.
  }
}

export async function notifyTabToast(tabId, message, variant = 'success') {
  if (!tabId || typeof chrome === 'undefined' || !chrome.tabs?.sendMessage) {
    return;
  }
  try {
    await chrome.tabs.sendMessage(tabId, {
      type: MSG_TYPES.SHOW_PAGE_TOAST,
      message,
      variant,
    });
  } catch {
    // Ignore if tab cannot receive content messages.
  }
}

export function registerContextMenu() {
  if (typeof chrome === 'undefined' || !chrome.contextMenus) {
    return;
  }
  try {
    chrome.contextMenus.removeAll(() => {
      if (chrome.runtime?.lastError) {
        // Ignore cleanup warning.
      }
      chrome.contextMenus.create(
        {
          id: CONTEXT_MENU_SAVE_ID,
          title: 'Save to RecallTab',
          contexts: ['selection'],
        },
        () => {
          if (chrome.runtime?.lastError) {
            // Ignore duplicate registration race.
          }
        }
      );
    });
  } catch {
    // Context menus unavailable.
  }
}

export async function handleContextMenuClick(info, tab) {
  if (info?.menuItemId !== CONTEXT_MENU_SAVE_ID) {
    return;
  }

  const selectedText = String(info.selectionText ?? '').trim();
  if (!selectedText) {
    showNotification(
      'No text selected',
      'Highlight some text on the page before saving to RecallTab.'
    );
    return;
  }

  const sourceUrl = info.pageUrl || tab?.url || '';
  const sourceTitle = tab?.title || '';

  try {
    const result = await addKnowledgeItem({
      title: suggestTitleFromText(selectedText, sourceTitle),
      content: selectedText,
      sourceUrl,
      sourceTitle,
    });

    if (result.duplicate) {
      showNotification(
        'Already in RecallTab',
        `"${result.existingItem.title}" from this page is already saved.`
      );
      await notifyTabToast(tab?.id, 'Already saved in RecallTab', 'info');
      return;
    }

    if (result.ok) {
      showNotification('Saved to RecallTab', result.item.title);
      await notifyTabToast(tab?.id, 'Saved to RecallTab', 'success');
      return;
    }

    showNotification('RecallTab', result.error || 'Could not save selection.');
  } catch (err) {
    showNotification('RecallTab Error', err?.message || 'Failed to save selection.');
  }
}
