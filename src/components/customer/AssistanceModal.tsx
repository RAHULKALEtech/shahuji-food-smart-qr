import React, { useEffect, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  Droplets,
  ExternalLink,
  HelpCircle,
  MessageCircle,
  ReceiptText,
  Utensils,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/shahujiDb';
import { submitAssistanceRequest } from '../../services/orderService';
import {
  buildAssistanceWhatsAppUrl,
  checkBackendWhatsAppActive,
} from '../../services/whatsappFormatter';
import { AssistanceType, DiningTable } from '../../types/restaurant';

interface AssistanceModalProps {
  open: boolean;
  onClose: () => void;
  activeTable: DiningTable | null;
  tableConfirmed: boolean;
  onRequestTableConfirm: () => void;
}

export const ASSISTANCE_OPTIONS: Array<{
  type: AssistanceType;
  label: string;
  subtitle: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { type: 'Call Waiter', label: 'Call Waiter', subtitle: 'Send a server to your table', icon: BellRing },
  { type: 'Request Water', label: 'Request Water', subtitle: 'Fresh drinking water', icon: Droplets },
  { type: 'Request Extra Plates', label: 'Request Extra Plates', subtitle: 'Additional serving plates', icon: Utensils },
  { type: 'Request Spoon / Fork', label: 'Request Spoon / Fork', subtitle: 'Clean cutlery set', icon: UtensilsCrossed },
  { type: 'Request Bill', label: 'Request Bill', subtitle: 'Bring final bill to table', icon: ReceiptText },
  { type: 'General Assistance', label: 'General Assistance', subtitle: 'Any other help needed', icon: HelpCircle },
];

export const AssistanceModal: React.FC<AssistanceModalProps> = ({
  open,
  onClose,
  activeTable,
  tableConfirmed,
  onRequestTableConfirm,
}) => {
  const [selectedType, setSelectedType] = useState<AssistanceType | null>(null);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [cloudApiActive, setCloudApiActive] = useState(false);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    text: string;
    waUrl?: string;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    checkBackendWhatsAppActive().then(setCloudApiActive);
  }, [open]);

  const tableRequests = useLiveQuery(
    async () => {
      if (!activeTable) return [];
      const rows = await db.assistanceRequests
        .where('tableId')
        .equals(activeTable.id)
        .toArray();
      return rows.sort((a, b) => b.createdAt - a.createdAt).slice(0, 6);
    },
    [activeTable?.id],
    []
  );

  if (!open) return null;

  const handleConfirmRequest = async () => {
    if (!activeTable || !tableConfirmed) {
      onRequestTableConfirm();
      return;
    }
    if (!selectedType || submitting) return;

    setSubmitting(true);
    setFeedback(null);
    const waWindow = !cloudApiActive ? window.open('', '_blank') : null;
    try {
      const res = await submitAssistanceRequest({
        qrToken: activeTable.qrToken,
        requestType: selectedType,
        note,
      });
      const waUrl = buildAssistanceWhatsAppUrl(res.request);
      if (res.notification.status === 'sent') {
        waWindow?.close();
      } else if (waWindow && !waWindow.closed) {
        waWindow.location.href = waUrl;
      }

      setFeedback({
        ok: true,
        text: res.deduplicated
          ? `Your "${selectedType}" request (${res.request.id}) is already active and with our team.`
          : `Request ${res.request.id} (${selectedType}) sent to SHAHUJI FOOD for Table No. ${activeTable.tableNumber}!`,
        waUrl: res.notification.status === 'sent' ? undefined : waUrl,
      });
      setSelectedType(null);
      setNote('');
    } catch (err) {
      waWindow?.close();
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to send assistance request.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-charcoal/55 p-0 sm:p-4">
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div className="relative z-10 w-full max-w-lg bg-cream-100 rounded-t-3xl sm:rounded-3xl shadow-2xl border border-forest-100 max-h-[90vh] flex flex-col overflow-hidden">
        <div className="bg-forest-800 text-cream-100 px-5 py-4 flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold">Need Assistance?</h2>
            <p className="text-xs text-forest-200">
              {activeTable && tableConfirmed
                ? `Instant alert for Table No. ${activeTable.tableNumber}`
                : 'Confirm your table QR code first'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-forest-700"
            aria-label="Close assistance panel"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {feedback && (
            <div
              className={`p-3.5 rounded-xl text-sm space-y-2.5 border ${
                feedback.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                <span>{feedback.text}</span>
              </div>
              {feedback.waUrl && (
                <a
                  href={feedback.waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs flex items-center justify-center gap-1.5"
                >
                  <MessageCircle className="w-4 h-4" />
                  Send Request on WhatsApp (+91 99605 09135)
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          )}

          {!activeTable || !tableConfirmed ? (
            <div className="bg-white rounded-2xl p-5 border border-forest-100 text-center space-y-3">
              <p className="text-sm text-charcoal-muted">
                Please confirm your table QR code before requesting table assistance.
              </p>
              <button
                type="button"
                onClick={onRequestTableConfirm}
                className="px-5 py-2.5 rounded-xl bg-forest-800 text-cream-100 text-sm font-bold"
              >
                Confirm Table Now
              </button>
            </div>
          ) : selectedType ? (
            <div className="bg-white rounded-2xl p-5 border-2 border-forest-600 space-y-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-forest-600">
                  Confirm Assistance Request
                </span>
                <h3 className="font-display text-xl font-bold text-charcoal mt-1">
                  {selectedType}
                </h3>
                <p className="text-sm text-charcoal-muted mt-0.5">
                  For Table No. {activeTable.tableNumber} ({activeTable.label})
                </p>
              </div>
              <div>
                <label className="block text-xs font-semibold text-charcoal-light mb-1">
                  Additional Note (Optional)
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="E.g., 2 glasses of regular water..."
                  className="w-full rounded-xl border border-cream-300 bg-cream-50 px-3.5 py-2.5 text-sm focus:border-forest-600 focus:outline-none"
                />
              </div>
              <div className="flex gap-2.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setSelectedType(null)}
                  className="px-4 py-2.5 rounded-xl border border-forest-200 text-charcoal font-semibold text-sm hover:bg-cream-100"
                >
                  Change
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleConfirmRequest}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-forest-800 hover:bg-forest-900 text-cream-100 font-bold text-sm disabled:opacity-60"
                >
                  {submitting ? 'Sending Alert...' : 'Confirm & Notify Staff'}
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              {ASSISTANCE_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                return (
                  <button
                    key={opt.type}
                    type="button"
                    onClick={() => {
                      setFeedback(null);
                      setSelectedType(opt.type);
                    }}
                    className="p-3.5 rounded-2xl bg-white border border-forest-100 hover:border-forest-500 hover:shadow-card text-left transition-all active:scale-95 flex flex-col gap-2"
                  >
                    <div className="w-9 h-9 rounded-xl bg-forest-50 text-forest-700 flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="font-bold text-sm text-charcoal leading-tight">
                        {opt.label}
                      </div>
                      <div className="text-[11px] text-charcoal-light mt-0.5">
                        {opt.subtitle}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Recent Table Requests */}
          {tableRequests.length > 0 && (
            <div className="pt-2 space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-charcoal-light">
                Recent Requests for Table No. {activeTable?.tableNumber}
              </h4>
              <div className="space-y-2">
                {tableRequests.map((req) => (
                  <div
                    key={req.id}
                    className="bg-white rounded-xl px-3.5 py-2.5 border border-forest-100 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <span className="font-bold text-charcoal">{req.requestType}</span>
                      <span className="text-charcoal-light ml-2">#{req.id}</span>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full font-bold ${
                        req.status === 'Completed'
                          ? 'bg-emerald-100 text-emerald-800'
                          : req.status === 'In Progress' || req.status === 'Accepted'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-forest-100 text-forest-800'
                      }`}
                    >
                      {req.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
