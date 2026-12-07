import React from 'react';
import { CheckCircle2, ChefHat, Clock, ExternalLink, MessageCircle, PackageCheck, Utensils, X, XCircle } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/shahujiDb';
import { DiningTable, Order, OrderStatus } from '../../types/restaurant';

interface OrderStatusModalProps {
  open: boolean;
  onClose: () => void;
  activeTable: DiningTable | null;
  currencySymbol: string;
  highlightedOrderId?: string | null;
  directWhatsAppUrl?: string | null;
}

const STATUS_STEPS: OrderStatus[] = ['Pending', 'Accepted', 'Preparing', 'Ready', 'Served'];

function StatusBadge({ status }: { status: OrderStatus }) {
  const styles: Record<OrderStatus, string> = {
    Pending: 'bg-amber-100 text-amber-900 border-amber-200',
    Accepted: 'bg-sky-100 text-sky-900 border-sky-200',
    Preparing: 'bg-orange-100 text-orange-900 border-orange-200',
    Ready: 'bg-emerald-100 text-emerald-900 border-emerald-200',
    Served: 'bg-forest-100 text-forest-900 border-forest-200',
    Rejected: 'bg-red-100 text-red-900 border-red-200',
  };
  return (
    <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${styles[status]}`}>
      {status}
    </span>
  );
}

export const OrderStatusModal: React.FC<OrderStatusModalProps> = ({
  open,
  onClose,
  activeTable,
  currencySymbol,
  highlightedOrderId,
  directWhatsAppUrl,
}) => {
  const orders = useLiveQuery(
    async () => {
      if (!activeTable) return [];
      const rows = await db.orders.where('tableId').equals(activeTable.id).toArray();
      return rows.sort((a, b) => b.createdAt - a.createdAt).slice(0, 12);
    },
    [activeTable?.id],
    []
  );

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-charcoal/55 p-0 sm:p-4">
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div className="relative z-10 w-full max-w-xl bg-cream-100 rounded-t-3xl sm:rounded-3xl shadow-2xl border border-forest-100 max-h-[90vh] flex flex-col overflow-hidden">
        <div className="bg-forest-800 text-cream-100 px-5 py-4 flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold">
              Live Order Status {activeTable ? `· Table No. ${activeTable.tableNumber}` : ''}
            </h2>
            <p className="text-xs text-forest-200">
              Updates automatically as our kitchen prepares your dishes
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-forest-700"
            aria-label="Close order tracker"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {highlightedOrderId && (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-3">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-bold text-emerald-950 text-sm">
                    Order {highlightedOrderId} Placed Successfully!
                  </h3>
                  <p className="text-xs text-emerald-800 mt-0.5">
                    {directWhatsAppUrl
                      ? 'WhatsApp has been opened with your order details. Tap Send inside WhatsApp to deliver directly to SHAHUJI FOOD (+91 99605 09135).'
                      : 'Your order has been sent to the SHAHUJI FOOD dashboard and delivered to WhatsApp (+91 99605 09135).'}
                  </p>
                </div>
              </div>
              {directWhatsAppUrl && (
                <a
                  href={directWhatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  Send Order on WhatsApp (+91 99605 09135)
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          )}

          {orders.length === 0 ? (
            <div className="py-12 text-center text-sm text-charcoal-muted">
              No orders placed from this table yet.
            </div>
          ) : (
            orders.map((order: Order) => {
              const currentIdx = STATUS_STEPS.indexOf(order.status);
              return (
                <div
                  key={order.id}
                  className={`bg-white rounded-2xl p-4 border shadow-sm space-y-3 ${
                    order.id === highlightedOrderId
                      ? 'border-forest-500 ring-2 ring-forest-200'
                      : 'border-forest-100'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="font-display font-bold text-base text-charcoal">
                        Order #{order.id}
                      </span>
                      <span className="ml-2 text-xs text-charcoal-light">
                        {new Date(order.createdAt).toLocaleTimeString('en-IN', {
                          hour: 'numeric',
                          minute: '2-digit',
                          hour12: true,
                        })}
                      </span>
                    </div>
                    <StatusBadge status={order.status} />
                  </div>

                  {/* Progress Tracker */}
                  {order.status === 'Rejected' ? (
                    <div className="p-2.5 rounded-xl bg-red-50 text-red-800 text-xs flex items-center gap-2">
                      <XCircle className="w-4 h-4 shrink-0" />
                      Order was rejected by kitchen. Please call waiter for assistance.
                    </div>
                  ) : (
                    <div className="grid grid-cols-5 gap-1 pt-1">
                      {STATUS_STEPS.map((step, idx) => {
                        const reached = idx <= currentIdx;
                        const Icon =
                          idx === 0
                            ? Clock
                            : idx === 1
                            ? CheckCircle2
                            : idx === 2
                            ? ChefHat
                            : idx === 3
                            ? PackageCheck
                            : Utensils;
                        return (
                          <div key={step} className="flex flex-col items-center text-center gap-1">
                            <div
                              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs ${
                                reached
                                  ? 'bg-forest-700 text-white'
                                  : 'bg-cream-200 text-charcoal-light'
                              }`}
                            >
                              <Icon className="w-3.5 h-3.5" />
                            </div>
                            <span
                              className={`text-[10px] font-semibold ${
                                reached ? 'text-forest-900' : 'text-charcoal-light'
                              }`}
                            >
                              {step}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="border-t border-cream-200 pt-2.5 space-y-1 text-xs">
                    {order.items.map((it, idx) => (
                      <div key={idx} className="flex justify-between text-charcoal-muted">
                        <span>
                          {it.quantity} × {it.name}{' '}
                          {it.portion !== 'Regular' ? `(${it.portion})` : ''}
                        </span>
                        <span className="font-semibold text-charcoal">
                          {currencySymbol}
                          {it.lineTotal}
                        </span>
                      </div>
                    ))}
                    <div className="pt-1.5 border-t border-dashed border-cream-300 flex justify-between font-bold text-sm text-forest-800">
                      <span>Total Paid / Payable</span>
                      <span>
                        {currencySymbol}
                        {order.finalAmount}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
