import React, { useEffect, useState } from 'react';
import {
  Download,
  ExternalLink,
  FileDown,
  Printer,
  RefreshCw,
} from 'lucide-react';
import { db } from '../../db/shahujiDb';
import { generateQrToken } from '../../data/shahujiMenuSeed';
import {
  downloadAllTablesQrPdf,
  downloadSingleTableQrCardPng,
  generateQrDataUrl,
  getTableQrUrl,
} from '../../services/qrAndPdf';
import { broadcastSyncEvent } from '../../services/realtimeSync';
import { pushTablesToBackend } from '../../services/backendSync';
import { DiningTable, RestaurantSettings } from '../../types/restaurant';

interface QrManagementTabProps {
  tables: DiningTable[];
  settings: RestaurantSettings;
  onSimulateScanQr: (qrToken: string) => void;
}

const QrCardPreview: React.FC<{
  table: DiningTable;
  restaurantName: string;
  onSimulateScanQr: (qrToken: string) => void;
  onRegenerate: (table: DiningTable) => void;
}> = ({ table, restaurantName, onSimulateScanQr, onRegenerate }) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  useEffect(() => {
    let mounted = true;
    generateQrDataUrl(table.qrToken, 280).then((url) => {
      if (mounted) setQrDataUrl(url);
    });
    return () => {
      mounted = false;
    };
  }, [table.qrToken]);

  const qrUrl = getTableQrUrl(table.qrToken);

  return (
    <div className="bg-cream-100 rounded-3xl border-2 border-forest-800 overflow-hidden shadow-card flex flex-col justify-between break-inside-avoid">
      {/* Branded Header */}
      <div className="bg-forest-800 text-cream-100 px-4 py-3 text-center">
        <div className="font-display font-extrabold text-base tracking-wide">
          {restaurantName}
        </div>
        <div className="text-[10px] font-bold tracking-widest text-gold uppercase">
          Scan To Order · Smart QR Dining
        </div>
      </div>

      {/* Card Body */}
      <div className="p-4 flex flex-col items-center text-center gap-3">
        <div className="px-4 py-1 rounded-full bg-forest-50 border border-forest-300 text-forest-900 font-extrabold text-sm">
          TABLE NO. {table.tableNumber}
        </div>

        <div className="bg-white p-3 rounded-2xl border border-forest-100 shadow-sm">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`QR Code for Table ${table.tableNumber}`}
              className="w-40 h-40 object-contain"
            />
          ) : (
            <div className="w-40 h-40 bg-cream-200 animate-pulse rounded-xl" />
          )}
        </div>

        <div className="space-y-0.5">
          <div className="text-xs font-bold text-charcoal">{table.label}</div>
          <div className="text-[10px] font-mono text-charcoal-light">
            ID: {table.qrToken}
          </div>
          <div
            className={`text-[10px] font-bold ${
              table.active ? 'text-emerald-700' : 'text-red-600'
            }`}
          >
            {table.active ? '● Active & Accepting Orders' : '○ Inactive Table'}
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="no-print bg-white border-t border-forest-100 p-3 grid grid-cols-3 gap-1.5">
        <button
          type="button"
          onClick={() => downloadSingleTableQrCardPng(table)}
          className="px-2 py-2 rounded-xl bg-forest-50 hover:bg-forest-100 text-forest-800 text-[11px] font-bold flex items-center justify-center gap-1"
          title="Download branded QR PNG"
        >
          <Download className="w-3.5 h-3.5" />
          PNG
        </button>
        <button
          type="button"
          onClick={() => onSimulateScanQr(table.qrToken)}
          className="px-2 py-2 rounded-xl bg-forest-800 hover:bg-forest-900 text-cream-100 text-[11px] font-bold flex items-center justify-center gap-1"
          title={`Open Customer View as Table ${table.tableNumber}: ${qrUrl}`}
        >
          <ExternalLink className="w-3.5 h-3.5" />
          Test Scan
        </button>
        <button
          type="button"
          onClick={() => onRegenerate(table)}
          className="px-2 py-2 rounded-xl bg-cream-100 hover:bg-cream-200 text-charcoal text-[11px] font-bold flex items-center justify-center gap-1"
          title="Regenerate QR identifier"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Regen
        </button>
      </div>
    </div>
  );
};

export const QrManagementTab: React.FC<QrManagementTabProps> = ({
  tables,
  settings,
  onSimulateScanQr,
}) => {
  const [exportingPdf, setExportingPdf] = useState(false);

  const sortedTables = [...tables].sort((a, b) =>
    a.tableNumber.localeCompare(b.tableNumber, undefined, { numeric: true })
  );

  const handleDownloadPdf = async () => {
    setExportingPdf(true);
    try {
      await downloadAllTablesQrPdf(sortedTables);
    } finally {
      setExportingPdf(false);
    }
  };

  const handleRegenerate = async (table: DiningTable) => {
    if (
      !window.confirm(
        `Regenerate QR code for Table No. ${table.tableNumber}? Previously printed QR cards for this table will stop working.`
      )
    ) {
      return;
    }
    await db.diningTables.update(table.id, {
      qrToken: generateQrToken(table.tableNumber),
      updatedAt: Date.now(),
    });
    pushTablesToBackend();
    broadcastSyncEvent({ type: 'TABLES_UPDATED' });
  };

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="no-print bg-white rounded-2xl p-4 border border-forest-100 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-bold text-forest-900">
            SHAHUJI FOOD · Table QR Cards
          </h3>
          <p className="text-xs text-charcoal-muted">
            QR codes remain permanent across menu updates. Print or download a combined A4 PDF for table stands.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2.5 rounded-xl border border-forest-300 text-forest-800 hover:bg-forest-50 text-xs font-bold flex items-center gap-1.5"
          >
            <Printer className="w-4 h-4" />
            Print Cards
          </button>
          <button
            type="button"
            disabled={exportingPdf || sortedTables.length === 0}
            onClick={handleDownloadPdf}
            className="px-4 py-2.5 rounded-xl bg-forest-800 hover:bg-forest-900 disabled:opacity-60 text-cream-100 text-xs font-bold flex items-center gap-1.5 shadow-sm"
          >
            <FileDown className="w-4 h-4 text-gold" />
            {exportingPdf ? 'Generating PDF...' : 'Download All QR PDF'}
          </button>
        </div>
      </div>

      {/* Table-wise QR Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {sortedTables.map((tbl) => (
          <QrCardPreview
            key={tbl.id}
            table={tbl}
            restaurantName={settings.name}
            onSimulateScanQr={onSimulateScanQr}
            onRegenerate={handleRegenerate}
          />
        ))}
      </div>
    </div>
  );
};
