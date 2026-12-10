import {
  AlertTriangle,
  Check,
  Download,
  Info,
  Keyboard,
  Palette,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { Modal } from '../components/Modal.jsx';
import { ThemeToggle } from '../components/ThemeToggle.jsx';
import { APP_VERSION, SCHEMA_VERSION } from '../data/defaultCollections.js';
import {
  buildExportPayload,
  downloadJsonBackup,
  mergeImportData,
  validateImportPayload,
} from '../services/exportService.js';
import { getExtensionCommands } from '../services/messagingService.js';
import { getAllData, getStorageUsageBytes } from '../services/storageService.js';

export function SettingsPage({
  collections = [],
  preferences,
  onUpdatePreferences,
  onReplaceAllData,
  onClearAllData,
}) {
  const [commands, setCommands] = useState([]);
  const [storageBytes, setStorageBytes] = useState(0);
  const [statusMessage, setStatusMessage] = useState(null);

  const [pendingImport, setPendingImport] = useState(null);
  const [importing, setImporting] = useState(false);

  const [clearModalOpen, setClearModalOpen] = useState(false);
  const [clearConfirmText, setClearConfirmText] = useState('');

  const fileInputRef = useRef(null);

  useEffect(() => {
    getExtensionCommands().then((res) => setCommands(res.commands || []));
    getStorageUsageBytes().then(setStorageBytes);
  }, []);

  const refreshUsage = async () => {
    const bytes = await getStorageUsageBytes();
    setStorageBytes(bytes);
  };

  const handleExport = async () => {
    try {
      const fullData = await getAllData();
      const payload = buildExportPayload(fullData);
      downloadJsonBackup(payload);
      setStatusMessage({
        type: 'success',
        text: `Exported ${fullData.knowledge.length} knowledge items, ${fullData.flashcards.length} flashcards, and ${fullData.collections.length} collections.`,
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err?.message || 'Failed to export backup.',
      });
    }
  };

  const handleFileSelected = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const validation = validateImportPayload(text);
      if (!validation.valid) {
        setStatusMessage({ type: 'error', text: validation.error });
        return;
      }
      setPendingImport({
        fileName: file.name,
        ...validation,
      });
    } catch {
      setStatusMessage({ type: 'error', text: 'Could not read the selected file.' });
    }
  };

  const handleConfirmImport = async (mode) => {
    if (!pendingImport) return;
    setImporting(true);
    try {
      if (mode === 'merge') {
        const current = await getAllData();
        const merged = mergeImportData(current, pendingImport.normalizedData);
        await onReplaceAllData(merged);
        setStatusMessage({
          type: 'success',
          text: `Merged backup "${pendingImport.fileName}" with your existing library.`,
        });
      } else {
        await onReplaceAllData(pendingImport.normalizedData);
        setStatusMessage({
          type: 'success',
          text: `Imported backup "${pendingImport.fileName}" cleanly.`,
        });
      }
      setPendingImport(null);
      await refreshUsage();
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err?.message || 'Import failed.',
      });
    } finally {
      setImporting(false);
    }
  };

  const handleClearAll = async () => {
    await onClearAllData();
    setClearModalOpen(false);
    setClearConfirmText('');
    await refreshUsage();
    setStatusMessage({
      type: 'success',
      text: 'All local data cleared. Default collections restored.',
    });
  };

  const formatBytes = (bytes) => {
    if (!bytes) return '0 KB';
    if (bytes < 1024) return `${bytes} B`;
    return `${(bytes / 1024).toFixed(1)} KB`;
  };

  return (
    <div className="space-y-4 max-w-3xl">
      {statusMessage && (
        <div
          className="px-3.5 py-2.5 rounded-xl border text-xs flex items-center gap-2"
          style={{
            backgroundColor:
              statusMessage.type === 'success' ? 'var(--success-soft)' : 'var(--danger-soft)',
            borderColor:
              statusMessage.type === 'success' ? 'var(--success)' : 'var(--danger)',
            color: statusMessage.type === 'success' ? 'var(--success)' : 'var(--danger)',
          }}
        >
          {statusMessage.type === 'success' ? <Check size={14} /> : <AlertTriangle size={14} />}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* Appearance & Defaults */}
      <section className="rt-surface rounded-xl p-4 space-y-4">
        <div className="flex items-center gap-2">
          <Palette size={15} style={{ color: 'var(--primary)' }} />
          <h2 className="text-sm font-semibold" style={{ color: 'var(--text-main)' }}>
            Appearance & Preferences
          </h2>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="text-xs font-medium" style={{ color: 'var(--text-main)' }}>
              Theme
            </div>
            <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              Choose light, dark, or match your system appearance
            </div>
          </div>
          <ThemeToggle mode="segmented" />
        </div>

        <div
          className="pt-3 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-2"
          style={{ borderColor: 'var(--border-color)' }}
        >
          <div>
            <div className="text-xs font-medium" style={{ color: 'var(--text-main)' }}>
              Default Save Collection
            </div>
            <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              Pre-selected collection when quick-saving new snippets
            </div>
          </div>
          <select
            value={preferences?.defaultCollectionId || 'uncategorized'}
            onChange={(e) => onUpdatePreferences({ defaultCollectionId: e.target.value })}
            className="rt-input px-3 py-1.5 text-xs"
          >
            {collections.map((col) => (
              <option key={col.id} value={col.id}>
                {col.name}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Keyboard Shortcuts */}
      <section className="rt-surface rounded-xl p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Keyboard size={15} style={{ color: 'var(--primary)' }} />
          <h2 className="text-sm font-semibold" style={{ color: 'var(--text-main)' }}>
            Keyboard Shortcuts
          </h2>
        </div>

        <div className="space-y-2">
          {commands.map((cmd) => (
            <div
              key={cmd.name}
              className="flex items-center justify-between gap-2 py-1.5 text-xs border-b last:border-b-0"
              style={{ borderColor: 'var(--border-color)' }}
            >
              <span style={{ color: 'var(--text-main)' }}>{cmd.description}</span>
              <kbd
                className="px-2 py-0.5 rounded border text-[11px] font-mono shrink-0"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-color)',
                  color: 'var(--text-secondary)',
                }}
              >
                {cmd.shortcut}
              </kbd>
            </div>
          ))}

          <div
            className="flex items-center justify-between gap-2 py-1.5 text-xs border-b"
            style={{ borderColor: 'var(--border-color)' }}
          >
            <span style={{ color: 'var(--text-main)' }}>Open Global Search (inside RecallTab)</span>
            <kbd
              className="px-2 py-0.5 rounded border text-[11px] font-mono shrink-0"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-color)',
                color: 'var(--text-secondary)',
              }}
            >
              Cmd / Ctrl + K
            </kbd>
          </div>

          <div className="flex items-center justify-between gap-2 py-1.5 text-xs">
            <span style={{ color: 'var(--text-main)' }}>Flip & Navigate Flashcards</span>
            <kbd
              className="px-2 py-0.5 rounded border text-[11px] font-mono shrink-0"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-color)',
                color: 'var(--text-secondary)',
              }}
            >
              Space / ← / →
            </kbd>
          </div>
        </div>

        <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
          Customize extension shortcuts anytime at <code>chrome://extensions/shortcuts</code>.
        </p>
      </section>

      {/* Data Export / Import / Clear */}
      <section className="rt-surface rounded-xl p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck size={15} style={{ color: 'var(--primary)' }} />
            <h2 className="text-sm font-semibold" style={{ color: 'var(--text-main)' }}>
              Backup & Local Data
            </h2>
          </div>
          <span className="text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
            Storage used: {formatBytes(storageBytes)}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div
            className="p-3 rounded-xl border space-y-2"
            style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
          >
            <div className="text-xs font-semibold" style={{ color: 'var(--text-main)' }}>
              Export Data (JSON)
            </div>
            <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              Downloads knowledge items, flashcards, collections, tags, revision history, and preferences.
            </p>
            <button
              type="button"
              onClick={handleExport}
              className="rt-btn-secondary px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5"
            >
              <Download size={13} />
              <span>Export JSON Backup</span>
            </button>
          </div>

          <div
            className="p-3 rounded-xl border space-y-2"
            style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
          >
            <div className="text-xs font-semibold" style={{ color: 'var(--text-main)' }}>
              Import Data (JSON)
            </div>
            <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              Validates JSON backups before asking whether to merge or replace existing records.
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileSelected}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="rt-btn-secondary px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5"
            >
              <Upload size={13} />
              <span>Select JSON File</span>
            </button>
          </div>
        </div>

        <div
          className="pt-3 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-2"
          style={{ borderColor: 'var(--border-color)' }}
        >
          <div>
            <div className="text-xs font-medium" style={{ color: 'var(--danger)' }}>
              Clear All Local Data
            </div>
            <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              Permanently remove all saved knowledge, flashcards, and revision history.
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setClearConfirmText('');
              setClearModalOpen(true);
            }}
            className="px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border shrink-0"
            style={{
              backgroundColor: 'var(--danger-soft)',
              borderColor: 'var(--danger)',
              color: 'var(--danger)',
            }}
          >
            <Trash2 size={13} />
            <span>Clear All Data</span>
          </button>
        </div>
      </section>

      {/* About RecallTab */}
      <section className="rt-surface rounded-xl p-4 space-y-2">
        <div className="flex items-center gap-2">
          <Info size={15} style={{ color: 'var(--primary)' }} />
          <h2 className="text-sm font-semibold" style={{ color: 'var(--text-main)' }}>
            About RecallTab
          </h2>
        </div>
        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          <strong style={{ color: 'var(--text-main)' }}>RecallTab</strong> — Never forget what you learn online.
          All knowledge items, flashcards, and spaced repetition schedules are stored privately in your local Chrome storage and work offline without any external servers.
        </p>
        <div className="flex flex-wrap gap-4 pt-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
          <span>Version: {APP_VERSION}</span>
          <span>Storage Schema: v{SCHEMA_VERSION}</span>
          <span>Manifest: V3</span>
        </div>
      </section>

      {/* Import Confirmation Modal */}
      <Modal
        open={Boolean(pendingImport)}
        onClose={() => setPendingImport(null)}
        title="Confirm JSON Import"
        subtitle={`File: ${pendingImport?.fileName || ''}`}
      >
        {pendingImport && (
          <div className="space-y-4">
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Backup validated cleanly. Choose how you would like to apply this data without losing existing work unintentionally:
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
              <div className="p-2.5 rounded-lg" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                <div style={{ color: 'var(--text-muted)' }}>Knowledge</div>
                <div className="font-semibold tabular-nums" style={{ color: 'var(--text-main)' }}>
                  {pendingImport.summary.knowledgeCount}
                </div>
              </div>
              <div className="p-2.5 rounded-lg" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                <div style={{ color: 'var(--text-muted)' }}>Flashcards</div>
                <div className="font-semibold tabular-nums" style={{ color: 'var(--text-main)' }}>
                  {pendingImport.summary.flashcardsCount}
                </div>
              </div>
              <div className="p-2.5 rounded-lg" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                <div style={{ color: 'var(--text-muted)' }}>Collections</div>
                <div className="font-semibold tabular-nums" style={{ color: 'var(--text-main)' }}>
                  {pendingImport.summary.collectionsCount}
                </div>
              </div>
              <div className="p-2.5 rounded-lg" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                <div style={{ color: 'var(--text-muted)' }}>Tags</div>
                <div className="font-semibold tabular-nums" style={{ color: 'var(--text-main)' }}>
                  {pendingImport.summary.tagsCount}
                </div>
              </div>
              <div className="p-2.5 rounded-lg" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                <div style={{ color: 'var(--text-muted)' }}>Revision Logs</div>
                <div className="font-semibold tabular-nums" style={{ color: 'var(--text-main)' }}>
                  {pendingImport.summary.revisionHistoryCount}
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingImport(null)}
                className="rt-btn-secondary px-3 py-1.5 rounded-lg text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={importing}
                onClick={() => handleConfirmImport('replace')}
                className="px-3 py-1.5 rounded-lg text-xs font-medium border"
                style={{
                  backgroundColor: 'var(--danger-soft)',
                  borderColor: 'var(--danger)',
                  color: 'var(--danger)',
                }}
              >
                Replace Existing Data
              </button>
              <button
                type="button"
                disabled={importing}
                onClick={() => handleConfirmImport('merge')}
                className="rt-btn-primary px-3.5 py-1.5 rounded-lg text-xs font-medium"
              >
                Merge with Existing
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Clear All Data Confirmation Modal */}
      <Modal
        open={clearModalOpen}
        onClose={() => setClearModalOpen(false)}
        title="Clear All RecallTab Data?"
        maxWidth="max-w-sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setClearModalOpen(false)}
              className="rt-btn-secondary px-3 py-1.5 rounded-lg text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={clearConfirmText.trim().toUpperCase() !== 'DELETE'}
              onClick={handleClearAll}
              className="px-3 py-1.5 rounded-lg text-xs font-medium text-white disabled:opacity-40"
              style={{ backgroundColor: 'var(--danger)' }}
            >
              Confirm Clear All
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            This permanently deletes all saved knowledge, flashcards, custom collections, tags, and revision history. Export a JSON backup first if you want to keep a copy.
          </p>
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-main)' }}>
              Type <code>DELETE</code> to confirm
            </label>
            <input
              type="text"
              value={clearConfirmText}
              onChange={(e) => setClearConfirmText(e.target.value)}
              placeholder="DELETE"
              className="rt-input w-full px-3 py-2 text-xs"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
