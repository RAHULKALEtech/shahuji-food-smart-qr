import React from 'react';
import { BellRing, Clock } from 'lucide-react';
import { updateAssistanceStatus } from '../../services/orderService';
import { AssistanceRequest, AssistanceStatus } from '../../types/restaurant';

interface CustomerRequestsTabProps {
  requests: AssistanceRequest[];
}

const REQUEST_STATUSES: AssistanceStatus[] = [
  'Pending',
  'Accepted',
  'In Progress',
  'Completed',
];

export const CustomerRequestsTab: React.FC<CustomerRequestsTabProps> = ({
  requests,
}) => {
  const sorted = [...requests].sort((a, b) => b.createdAt - a.createdAt);

  return (
    <div className="space-y-4">
      {sorted.length === 0 ? (
        <div className="bg-white rounded-2xl p-10 text-center border border-forest-100 text-sm text-charcoal-muted">
          No customer assistance requests yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {sorted.map((req) => (
            <div
              key={req.id}
              className={`bg-white rounded-2xl p-4 border shadow-card flex flex-col justify-between gap-3 ${
                req.status === 'Pending'
                  ? 'border-amber-400 ring-2 ring-amber-100'
                  : 'border-forest-100'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-forest-800 text-cream-100 text-xs font-bold">
                    Table {req.tableNumber}
                  </span>
                  <span className="text-xs font-mono text-charcoal-light">
                    #{req.id}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-forest-50 text-forest-700 flex items-center justify-center shrink-0">
                    <BellRing className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="font-display font-bold text-base text-charcoal">
                      {req.requestType}
                    </div>
                    <div className="text-[11px] text-charcoal-light flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(req.createdAt).toLocaleString('en-IN', {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })}
                    </div>
                  </div>
                </div>

                {req.note && (
                  <p className="text-xs bg-cream-50 border border-cream-200 rounded-xl p-2.5 text-charcoal-muted">
                    Note: {req.note}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5 pt-2 border-t border-cream-200">
                {REQUEST_STATUSES.map((st) => (
                  <button
                    key={st}
                    type="button"
                    disabled={req.status === st}
                    onClick={() => updateAssistanceStatus(req.id, st)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      req.status === st
                        ? 'bg-forest-800 text-cream-100'
                        : 'bg-cream-100 text-charcoal hover:bg-forest-50 border border-cream-300'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
