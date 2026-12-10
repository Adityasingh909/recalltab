export const MSG_TYPES = {
  GET_PAGE_CONTEXT: 'RECALLTAB_GET_PAGE_CONTEXT',
  SAVE_KNOWLEDGE: 'RECALLTAB_SAVE_KNOWLEDGE',
  OPEN_SIDE_PANEL: 'RECALLTAB_OPEN_SIDE_PANEL',
  NAVIGATE_SECTION: 'RECALLTAB_NAVIGATE_SECTION',
  STORAGE_UPDATED: 'RECALLTAB_STORAGE_UPDATED',
  SHOW_PAGE_TOAST: 'RECALLTAB_SHOW_PAGE_TOAST',
};

export const PENDING_SECTION_KEY = 'recalltab_pending_section';

export function isExtensionContext() {
  return typeof chrome !== 'undefined' && Boolean(chrome?.runtime?.id);
}

export function isRestrictedUrl(url = '') {
  if (!url) return true;
  return (
    url.startsWith('chrome://') ||
    url.startsWith('chrome-extension://') ||
    url.startsWith('edge://') ||
    url.startsWith('about:') ||
    url.startsWith('view-source:') ||
    url.startsWith('https://chrome.google.com/webstore') ||
    url.startsWith('https://chromewebstore.google.com')
  );
}

export async function sendRuntimeMessage(message) {
  if (!isExtensionContext() || !chrome.runtime?.sendMessage) {
    return null;
  }
  try {
    return await chrome.runtime.sendMessage(message);
  } catch {
    // Gracefully ignore when no background/receiver is active.
    return null;
  }
}

export function onRuntimeMessage(handler) {
  if (!isExtensionContext() || !chrome.runtime?.onMessage) {
    return () => {};
  }
  const listener = (message, sender, sendResponse) => {
    return handler(message, sender, sendResponse);
  };
  chrome.runtime.onMessage.addListener(listener);
  return () => {
    try {
      chrome.runtime.onMessage.removeListener(listener);
    } catch {
      // Ignore cleanup errors on context teardown.
    }
  };
}

export async function getActiveTab() {
  if (!isExtensionContext() || !chrome.tabs?.query) {
    return null;
  }
  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    return tabs?.[0] || null;
  } catch {
    return null;
  }
}

/**
 * Reads selected text, title, and URL from the active tab via content script,
 * falling back to scripting.executeScript on already-open tabs when needed.
 */
export async function getActiveTabContext() {
  if (!isExtensionContext()) {
    return {
      available: false,
      restricted: false,
      selectedText: '',
      title: '',
      url: '',
    };
  }

  const tab = await getActiveTab();
  if (!tab?.id) {
    return {
      available: false,
      restricted: true,
      selectedText: '',
      title: '',
      url: '',
    };
  }

  const tabUrl = tab.url || '';
  const tabTitle = tab.title || '';
  const restricted = isRestrictedUrl(tabUrl);

  if (restricted) {
    return {
      available: true,
      restricted: true,
      selectedText: '',
      title: tabTitle,
      url: tabUrl,
      tabId: tab.id,
      windowId: tab.windowId,
    };
  }

  try {
    const response = await chrome.tabs.sendMessage(tab.id, {
      type: MSG_TYPES.GET_PAGE_CONTEXT,
    });
    if (response) {
      return {
        available: true,
        restricted: false,
        selectedText: String(response.selectedText || '').trim(),
        title: response.title || tabTitle,
        url: response.url || tabUrl,
        tabId: tab.id,
        windowId: tab.windowId,
      };
    }
  } catch {
    // Content script may not be loaded on tabs that were open before extension install.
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
      const result = results?.[0]?.result;
      if (result) {
        return {
          available: true,
          restricted: false,
          selectedText: String(result.selectedText || '').trim(),
          title: result.title || tabTitle,
          url: result.url || tabUrl,
          tabId: tab.id,
          windowId: tab.windowId,
        };
      }
    } catch {
      // Tab may disallow script injection (e.g., PDF viewer or restricted origin).
    }
  }

  return {
    available: true,
    restricted: false,
    selectedText: '',
    title: tabTitle,
    url: tabUrl,
    tabId: tab.id,
    windowId: tab.windowId,
  };
}

export async function openSidePanelWorkspace(section = 'dashboard') {
  if (!isExtensionContext()) {
    return { ok: false, fallback: true };
  }

  try {
    if (chrome.storage?.local) {
      await chrome.storage.local.set({ [PENDING_SECTION_KEY]: section });
    }
  } catch {
    // Non-fatal.
  }

  try {
    const tab = await getActiveTab();
    if (chrome.sidePanel?.open && tab?.windowId !== undefined) {
      await chrome.sidePanel.open({ windowId: tab.windowId });
      setTimeout(() => {
        sendRuntimeMessage({ type: MSG_TYPES.NAVIGATE_SECTION, section });
      }, 120);
      return { ok: true, mode: 'sidePanel' };
    }
  } catch {
    // Fall back to opening sidepanel.html in a tab if sidePanel.open fails.
  }

  try {
    if (chrome.tabs?.create && chrome.runtime?.getURL) {
      const url = chrome.runtime.getURL(`sidepanel.html#${section}`);
      await chrome.tabs.create({ url });
      return { ok: true, mode: 'tab' };
    }
  } catch {
    return { ok: false };
  }

  return { ok: false };
}

export async function openUrlInNewTab(url) {
  if (!url) return false;
  const safe = /^https?:\/\//i.test(url);
  if (!safe) return false;

  if (isExtensionContext() && chrome.tabs?.create) {
    try {
      await chrome.tabs.create({ url });
      return true;
    } catch {
      // Fallback to window.open below.
    }
  }

  if (typeof window !== 'undefined') {
    window.open(url, '_blank', 'noopener,noreferrer');
    return true;
  }
  return false;
}

export async function getExtensionCommands() {
  const defaults = [
    {
      name: '_execute_action',
      shortcut: 'Alt+Shift+R',
      description: 'Open RecallTab Quick Save popup',
    },
    {
      name: 'quick-save-selection',
      shortcut: 'Alt+Shift+S',
      description: 'Quick save selected text directly to RecallTab',
    },
    {
      name: 'open-side-panel',
      shortcut: 'Alt+Shift+O',
      description: 'Open RecallTab workspace in side panel',
    },
  ];

  if (!isExtensionContext() || !chrome.commands?.getAll) {
    return { commands: defaults, live: false };
  }

  try {
    const registered = await chrome.commands.getAll();
    if (!Array.isArray(registered) || registered.length === 0) {
      return { commands: defaults, live: false };
    }
    return {
      commands: registered.map((cmd) => ({
        name: cmd.name,
        shortcut: cmd.shortcut || 'Not assigned',
        description:
          cmd.description ||
          (cmd.name === '_execute_action' ? 'Open RecallTab Quick Save popup' : cmd.name),
      })),
      live: true,
    };
  } catch {
    return { commands: defaults, live: false };
  }
}
