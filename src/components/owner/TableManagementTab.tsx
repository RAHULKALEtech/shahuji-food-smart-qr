import React, { useState } from 'react';
import { CheckCircle2, Plus, Power, Trash2, Users } from 'lucide-react';
import { db } from '../../db/shahujiDb';
import { generateQrToken } from '../../data/shahujiMenuSeed';
import { broadcastSyncEvent } from '../../services/realtimeSync';
import { pushTablesToBackend } from '../../services/backendSync';
import { DiningTable } from '../../types/restaurant';

interface TableManagementTabProps {
  tables: DiningTable[];
  onOpenQrTab: () => void;
}

export const TableManagementTab: React.FC<TableManagementTabProps> = ({
  tables,
  onOpenQrTab,
}) => {
  const [tableNumber, setTableNumber] = useState('');
  const [label, setLabel] = useState('');
  const [capacity, setCapacity] = useState(4);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const sortedTables = [...tables].sort((a, b) =>
    a.tableNumber.localeCompare(b.tableNumber, undefined, { numeric: true })
  );

  const handleAddTable = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const normalized = tableNumber.trim().padStart(2, '0');
    if (!normalized || normalized === '00') {
      setError('Enter a valid table number (e.g., 07, 12, VIP-1).');
      return;
    }

    const exists = tables.some(
      (t) => t.tableNumber.toLowerCase() === normalized.toLowerCase()
    );
    if (exists) {
      setError(`Table No. ${normalized} already exists. Use a unique table number.`);
      return;
    }

    const now = Date.now();
    const newTable: DiningTable = {
      id: `tbl-${normalized.toLowerCase()}-${now.toString(36)}`,
      tableNumber: normalized,
      label: label.trim() || `Dining Table ${normalized}`,
      capacity: Math.max(1, Number(capacity) || 4),
      qrToken: generateQrToken(normalized),
      active: true,
      createdAt: now,
      updatedAt: now,
    };

    await db.diningTables.put(newTable);
    pushTablesToBackend();
    broadcastSyncEvent({ type: 'TABLES_UPDATED' });
    setTableNumber('');
    setLabel('');
    setCapacity(4);
    setSuccess(`Table No. ${normalized} added with unique QR ID: ${newTable.qrToken}`);
  };

  const handleToggleActive = async (table: DiningTable) => {
    await db.diningTables.update(table.id, {
      active: !table.active,
      updatedAt: Date.now(),
    });
    pushTablesToBackend();
    broadcastSyncEvent({ type: 'TABLES_UPDATED' });
  };

  const handleDeleteTable = async (table: DiningTable) => {
    if (
      !window.confirm(
        `Remove Table No. ${table.tableNumber}? Existing historical orders will retain their table number.`
      )
    ) {
      return;
    }
    await db.diningTables.delete(table.id);
    pushTablesToBackend();
    broadcastSyncEvent({ type: 'TABLES_UPDATED' });
  };

  return (
    <div className="space-y-5">
      {/* Add Table Form */}
      <form
        onSubmit={handleAddTable}
        className="bg-white rounded-2xl p-5 border border-forest-100 shadow-card space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-bold text-forest-900">
              Add Restaurant Table
            </h3>
            <p className="text-xs text-charcoal-muted">
              Every new table automatically receives a permanent, unique QR identifier.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenQrTab}
            className="text-xs font-bold text-forest-700 hover:underline self-start"
          >
            Go to QR Code Cards →
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-semibold">
            {error}
          </div>
        )}
        {success && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {success}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-xs font-bold text-charcoal mb-1">
              Table Number *
            </label>
            <input
              type="text"
              required
              placeholder="E.g., 07"
              value={tableNumber}
              onChange={(e) => setTableNumber(e.target.value)}
              className="w-full rounded-xl border border-cream-300 bg-cream-50 px-3.5 py-2.5 text-sm focus:border-forest-600 focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-charcoal mb-1">
              Table Name / Zone
            </label>
            <input
              type="text"
              placeholder="E.g., Family Corner 07"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="w-full rounded-xl border border-cream-300 bg-cream-50 px-3.5 py-2.5 text-sm focus:border-forest-600 focus:outline-none"
            />
          </div>
          <div className="flex gap-2">
            <div className="w-24">
              <label className="block text-xs font-bold text-charcoal mb-1">
                Seats
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value))}
                className="w-full rounded-xl border border-cream-300 bg-cream-50 px-3 py-2.5 text-sm"
              />
            </div>
            <button
              type="submit"
              className="flex-1 py-2.5 px-4 rounded-xl bg-forest-800 hover:bg-forest-900 text-cream-100 text-sm font-bold flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Add
            </button>
          </div>
        </div>
      </form>

      {/* Table List */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {sortedTables.map((tbl) => (
          <div
            key={tbl.id}
            className={`bg-white rounded-2xl p-4 border shadow-card flex flex-col justify-between gap-3 ${
              tbl.active ? 'border-forest-100' : 'border-stone-200 opacity-75'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-display text-xl font-extrabold text-forest-900">
                    Table {tbl.tableNumber}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      tbl.active
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-stone-200 text-stone-700'
                    }`}
                  >
                    {tbl.active ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <p className="text-xs text-charcoal-muted mt-0.5">{tbl.label}</p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-charcoal-light bg-cream-100 px-2.5 py-1 rounded-lg">
                <Users className="w-3.5 h-3.5" />
                {tbl.capacity}
              </span>
            </div>

            <div className="p-2.5 rounded-xl bg-cream-50 border border-cream-200 font-mono text-[11px] text-charcoal-muted break-all">
              QR ID: {tbl.qrToken}
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleToggleActive(tbl)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${
                  tbl.active
                    ? 'bg-amber-50 text-amber-900 hover:bg-amber-100'
                    : 'bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                }`}
              >
                <Power className="w-3.5 h-3.5" />
                {tbl.active ? 'Deactivate' : 'Activate'}
              </button>

              <button
                type="button"
                onClick={() => handleDeleteTable(tbl)}
                className="p-2 rounded-xl text-red-600 hover:bg-red-50"
                aria-label={`Delete Table ${tbl.tableNumber}`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
