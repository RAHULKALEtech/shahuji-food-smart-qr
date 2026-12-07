import React, { useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Lock,
  MessageCircle,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { FIXED_WHATSAPP_NUMBER } from '../../data/shahujiMenuSeed';
import {
  buildManualWhatsAppClickToChatUrl,
  retryWhatsAppNotification,
} from '../../services/whatsappFormatter';
import { NotificationLog } from '../../types/restaurant';

interface WhatsAppTabProps {
  logs: NotificationLog[];
}

export const WhatsAppTab: React.FC<WhatsAppTabProps> = ({ logs }) => {
  const [retryingId, setRetryingId] = useState<string | null>(null);

  const sortedLogs = [...logs].sort((a, b) => b.createdAt - a.createdAt);

  const handleRetry = async (logId: string) => {
    setRetryingId(logId);
    try {
      await retryWhatsAppNotification(logId);
    } finally {
      setRetryingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Fixed Recipient Banner */}
      <div className="bg-white rounded-2xl p-5 border border-forest-100 shadow-card space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
              <MessageCircle className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-display text-lg font-bold text-forest-900">
                  Fixed WhatsApp Notification Recipient
                </h3>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-forest-100 text-forest-900 text-[11px] font-bold">
                  <Lock className="w-3 h-3" />
                  Locked by System Policy
                </span>
              </div>
              <p className="text-sm font-extrabold text-emerald-800 mt-1">
                India (+91) · {FIXED_WHATSAPP_NUMBER}
              </p>
            </div>
          </div>

          <a
            href={buildManualWhatsAppClickToChatUrl(
              '🔔 SHAHUJI FOOD – Test manual WhatsApp shortcut from Owner Dashboard.'
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-1.5 self-start shrink-0"
          >
            Manual Click-to-Chat Test
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-xs leading-relaxed flex items-start gap-2.5">
          <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <strong>How Automatic Delivery Works:</strong> Browser-only prototype storage cannot hold Meta API secrets safely. In production, the self-hosted Node.js backend (`server/whatsappService.js`) dispatches genuine automated notifications to <strong>{FIXED_WHATSAPP_NUMBER}</strong> via the <strong>Meta WhatsApp Business Cloud API</strong> using server-side environment credentials (`WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`). Orders are always saved even if WhatsApp delivery is queued or offline.
          </div>
        </div>
      </div>

      {/* Notification Delivery History */}
      <div className="bg-white rounded-2xl p-5 border border-forest-100 shadow-card space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-bold text-forest-900">
            Notification Delivery History ({sortedLogs.length})
          </h3>
        </div>

        {sortedLogs.length === 0 ? (
          <p className="text-sm text-charcoal-muted py-8 text-center">
            No WhatsApp notifications triggered yet. Place an order or submit an assistance request to inspect payloads &amp; delivery status.
          </p>
        ) : (
          <div className="space-y-3">
            {sortedLogs.map((log) => (
              <div
                key={log.id}
                className="rounded-2xl border border-cream-300 bg-cream-50 p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="px-2.5 py-0.5 rounded-full bg-forest-800 text-cream-100 font-bold uppercase">
                      {log.eventType}
                    </span>
                    <span className="font-bold text-charcoal">
                      Ref #{log.referenceId} · Table {log.tableNumber}
                    </span>
                    <span className="text-charcoal-light">
                      → {log.recipient}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                        log.status === 'sent'
                          ? 'bg-emerald-100 text-emerald-800'
                          : log.status === 'queued_backend_required'
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {log.status === 'sent' && <CheckCircle2 className="w-3.5 h-3.5" />}
                      {log.status === 'sent'
                        ? 'Delivered via Cloud API'
                        : log.status === 'queued_backend_required'
                        ? 'Queued (Backend Cloud API)'
                        : 'Failed'}
                    </span>

                    {log.status !== 'sent' && (
                      <button
                        type="button"
                        disabled={retryingId === log.id}
                        onClick={() => handleRetry(log.id)}
                        className="px-2.5 py-1 rounded-lg bg-white border border-forest-200 hover:bg-forest-50 text-xs font-bold text-forest-800 flex items-center gap-1"
                      >
                        <RefreshCw
                          className={`w-3 h-3 ${
                            retryingId === log.id ? 'animate-spin' : ''
                          }`}
                        />
                        Retry
                      </button>
                    )}
                  </div>
                </div>

                <pre className="whitespace-pre-wrap font-sans text-xs bg-white border border-cream-200 rounded-xl p-3 text-charcoal leading-relaxed">
                  {log.message}
                </pre>

                {log.errorDetail && (
                  <p className="text-[11px] text-amber-900">{log.errorDetail}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
