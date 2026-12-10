import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import {
  CONTEXT_MENU_SAVE_ID,
  handleContextMenuClick,
} from '../src/background/contextMenu.js';
import {
  ensureInitialized,
  getAllData,
  resetStorageAdapter,
  setStorageAdapter,
} from '../src/services/storageService.js';

function createMemoryAdapter() {
  const map = new Map();
  return {
    async get(keys) {
      const list = Array.isArray(keys) ? keys : [keys];
      const out = {};
      for (const k of list) if (map.has(k)) out[k] = structuredClone(map.get(k));
      return out;
    },
    async set(obj) {
      for (const [k, v] of Object.entries(obj)) map.set(k, structuredClone(v));
    },
    async remove(keys) {
      const list = Array.isArray(keys) ? keys : [keys];
      for (const k of list) map.delete(k);
    },
    async getBytesInUse() {
      return 0;
    },
  };
}

test('Context menu handler captures selection, prevents duplicates, and handles empty selection', async () => {
  setStorageAdapter(createMemoryAdapter());
  await ensureInitialized();

  const notifications = [];
  const originalChrome = globalThis.chrome;
  globalThis.chrome = {
    notifications: {
      create(_id, opts) {
        notifications.push(opts);
      },
    },
    runtime: {
      getURL: (p) => `chrome-extension://test/${p}`,
    },
    tabs: {
      async sendMessage() {
        return { ok: true };
      },
    },
  };

  try {
    // 1. Empty selection
    await handleContextMenuClick(
      { menuItemId: CONTEXT_MENU_SAVE_ID, selectionText: '   ', pageUrl: 'https://example.com' },
      { id: 1, title: 'Example' }
    );
    assert.equal((await getAllData()).knowledge.length, 0);
    assert.equal(notifications[0].title, 'No text selected');

    // 2. Valid selection
    await handleContextMenuClick(
      {
        menuItemId: CONTEXT_MENU_SAVE_ID,
        selectionText: 'Closures capture variables from their lexical scope.',
        pageUrl: 'https://developer.mozilla.org/closures',
      },
      { id: 1, title: 'Closures - MDN' }
    );
    let data = await getAllData();
    assert.equal(data.knowledge.length, 1);
    assert.equal(data.knowledge[0].sourceTitle, 'Closures - MDN');
    assert.equal(notifications[1].title, 'Saved to RecallTab');

    // 3. Duplicate save prevented
    await handleContextMenuClick(
      {
        menuItemId: CONTEXT_MENU_SAVE_ID,
        selectionText: 'Closures capture variables from their lexical scope.',
        pageUrl: 'https://developer.mozilla.org/closures',
      },
      { id: 1, title: 'Closures - MDN' }
    );
    data = await getAllData();
    assert.equal(data.knowledge.length, 1);
    assert.equal(notifications[2].title, 'Already in RecallTab');
  } finally {
    globalThis.chrome = originalChrome;
    resetStorageAdapter();
  }
});

test('Built dist/ extension manifest and required entry assets are valid', () => {
  const distDir = resolve(process.cwd(), 'dist');
  const manifestPath = resolve(distDir, 'manifest.json');
  assert.equal(existsSync(manifestPath), true, 'dist/manifest.json must exist');

  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.name, 'RecallTab');
  assert.equal(existsSync(resolve(distDir, manifest.action.default_popup)), true);
  assert.equal(existsSync(resolve(distDir, manifest.side_panel.default_path)), true);
  assert.equal(existsSync(resolve(distDir, manifest.background.service_worker)), true);

  for (const cs of manifest.content_scripts) {
    for (const jsFile of cs.js) {
      assert.equal(existsSync(resolve(distDir, jsFile)), true, `Missing ${jsFile}`);
    }
  }

  for (const iconPath of Object.values(manifest.icons)) {
    assert.equal(existsSync(resolve(distDir, iconPath)), true, `Missing icon ${iconPath}`);
  }
});
