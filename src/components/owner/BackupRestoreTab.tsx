import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  BackupPayload,
  clearAndResetDatabase,
  exportDatabaseBackup,
  importDatabaseBackup,
} from '../../db/shahujiDb';
import { broadcastSyncEvent } from '../../services/realtimeSync';

export const BackupRestoreTab: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const handleExport = async () => {
    setBusy(true);
    setStatus(null);
    try {
      const payload = await exportDatabaseBackup();
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `SHAHUJI-FOOD-Backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setStatus({
        ok: true,
        text: `Exported ${payload.menuItems.length} menu items, ${payload.tables.length} tables, ${payload.orders.length} orders & uploaded images.`,
      });
    } catch (err) {
      setStatus({
        ok: false,
        text: err instanceof Error ? err.message : 'Export failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setStatus(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupPayload;
      await importDatabaseBackup(parsed);
      broadcastSyncEvent({ type: 'MENU_UPDATED' });
      broadcastSyncEvent({ type: 'TABLES_UPDATED' });
      setStatus({
        ok: true,
        text: `Backup restored cleanly (${parsed.menuItems.length} menu items, ${parsed.orders?.length ?? 0} orders).`,
      });
    } catch (err) {
      setStatus({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to import JSON backup.',
      });
    } finally {
      setBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleClear = async (mode: 'orders_only' | 'factory_reset') => {
    const msg =
      mode === 'orders_only'
        ? 'Clear all saved Orders, Customer Assistance Requests & Notification Logs? Your Menu & Tables will stay intact.'
        : 'FACTORY RESET: Erase all Orders, Requests, Custom Menu Edits, and Tables, and restore the original SHAHUJI FOOD menu?';

    if (!window.confirm(msg)) return;
    setBusy(true);
    setStatus(null);
    try {
      await clearAndResetDatabase(mode);
      broadcastSyncEvent({ type: 'MENU_UPDATED' });
      broadcastSyncEvent({ type: 'TABLES_UPDATED' });
      setStatus({
        ok: true,
        text:
          mode === 'orders_only'
            ? 'All orders, assistance requests & notification logs cleared.'
            : 'Database reset to the original SHAHUJI FOOD menu and default tables.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5 max-w-3xl">
      {status && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
            status.ok
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {status.text}
        </div>
      )}

      {/* Export / Import */}
      <div className="bg-white rounded-2xl p-5 border border-forest-100 shadow-card space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-forest-50 text-forest-800 flex items-center justify-center">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-forest-900">
              Export &amp; Restore Restaurant Data (JSON)
            </h3>
            <p className="text-xs text-charcoal-muted">
              Zero cloud database used. All data persists locally in IndexedDB (Dexie.js).
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={handleExport}
            className="p-4 rounded-2xl bg-forest-800 hover:bg-forest-900 text-cream-100 text-left transition-all flex items-center gap-3"
          >
            <Download className="w-5 h-5 text-gold shrink-0" />
            <div>
              <div className="font-bold text-sm">Export &amp; Download JSON Backup</div>
              <div className="text-[11px] text-forest-200">
                Menu, tables, orders, analytics &amp; images
              </div>
            </div>
          </button>

          <label className="cursor-pointer p-4 rounded-2xl bg-cream-50 hover:bg-forest-50 border border-forest-200 text-left transition-all flex items-center gap-3">
            <Upload className="w-5 h-5 text-forest-700 shrink-0" />
            <div>
              <div className="font-bold text-sm text-charcoal">
                Import &amp; Restore JSON Backup
              </div>
              <div className="text-[11px] text-charcoal-light">
                Select a previously exported .json file
              </div>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {/* Multi-device architecture notice */}
      <div className="bg-sky-50 rounded-2xl p-4 border border-sky-200 text-xs text-sky-950 space-y-1.5 leading-relaxed">
        <div className="font-bold text-sm">
          Local IndexedDB Prototype vs. Multi-Device Restaurant Deployment
        </div>
        <p>
          IndexedDB stores data permanently inside this browser/device across refreshes and restarts, and syncs live across tabs on this device via BroadcastChannel. However, IndexedDB cannot sync orders between separate customer smartphones and the owner&apos;s laptop.
        </p>
        <p>
          For live multi-device ordering across customer phones and the owner counter, run the included self-hosted <strong>Node.js + Express + PostgreSQL + Socket.IO</strong> backend in the <code className="bg-white/70 px-1.5 py-0.5 rounded">server/</code> directory (zero cloud database required).
        </p>
      </div>

      {/* Clear / Reset */}
      <div className="bg-white rounded-2xl p-5 border border-red-200 shadow-card space-y-3">
        <div className="flex items-center gap-2 text-red-800 font-bold text-sm">
          <AlertTriangle className="w-4 h-4" />
          Clear Data &amp; Factory Reset
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => handleClear('orders_only')}
            className="px-4 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-950 text-xs font-bold flex items-center gap-1.5"
          >
            <Trash2 className="w-4 h-4" />
            Clear Orders &amp; Requests Only
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => handleClear('factory_reset')}
            className="px-4 py-2.5 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-800 text-xs font-bold flex items-center gap-1.5"
          >
            <RotateCcw className="w-4 h-4" />
            Factory Reset to Default Menu
          </button>
        </div>
      </div>
    </div>
  );
};
