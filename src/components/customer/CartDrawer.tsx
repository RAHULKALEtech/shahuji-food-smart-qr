import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  MessageCircle,
  Minus,
  Plus,
  Receipt,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { CartItem, DiningTable, Order, RestaurantSettings } from '../../types/restaurant';
import { validateAndPlaceOrder } from '../../services/orderService';
import {
  buildOrderWhatsAppUrl,
  checkBackendWhatsAppActive,
} from '../../services/whatsappFormatter';
import { DietaryBadge } from './FoodItemCard';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  cartItems: CartItem[];
  activeTable: DiningTable | null;
  tableConfirmed: boolean;
  settings: RestaurantSettings;
  onUpdateQty: (cartKey: string, delta: number) => void;
  onRemoveItem: (cartKey: string) => void;
  onClearCart: () => void;
  onOrderPlaced: (order: Order, directWhatsAppUrl?: string) => void;
  onRequestTableConfirm: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  onClose,
  cartItems,
  activeTable,
  tableConfirmed,
  settings,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onOrderPlaced,
  onRequestTableConfirm,
}) => {
  const [notes, setNotes] = useState('');
  const [reviewingSummary, setReviewingSummary] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [cloudApiActive, setCloudApiActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() =>
    `ord-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  );

  React.useEffect(() => {
    if (!open) return;
    checkBackendWhatsAppActive().then(setCloudApiActive);
  }, [open]);

  const bill = useMemo(() => {
    let subtotal = 0;
    let discountAmount = 0;

    for (const item of cartItems) {
      const line = item.unitPrice * item.quantity;
      subtotal += line;
      if (item.discountPercent && item.discountPercent > 0) {
        discountAmount += Math.round((line * item.discountPercent) / 100);
      }
    }

    const taxable = Math.max(0, subtotal - discountAmount);
    const taxAmount = Math.round((taxable * (settings.taxPercent ?? 0)) / 100);
    const finalAmount = taxable + taxAmount;

    return { subtotal, discountAmount, taxAmount, finalAmount };
  }, [cartItems, settings.taxPercent]);

  if (!open) return null;

  const handlePlaceOrder = async () => {
    if (!activeTable || !tableConfirmed) {
      onRequestTableConfirm();
      return;
    }
    if (submitting) return;
    setError(null);
    setSubmitting(true);

    // Open a tab synchronously inside the tap gesture so WhatsApp launches directly
    // when Cloud API is not active on a backend server.
    const waWindow = !cloudApiActive ? window.open('', '_blank') : null;

    try {
      const result = await validateAndPlaceOrder({
        qrToken: activeTable.qrToken,
        cartItems,
        notes,
        idempotencyKey,
      });
      const waUrl = buildOrderWhatsAppUrl(result.order);
      if (result.notification.status === 'sent') {
        waWindow?.close();
      } else if (waWindow && !waWindow.closed) {
        waWindow.location.href = waUrl;
      }

      onClearCart();
      setNotes('');
      setReviewingSummary(false);
      setIdempotencyKey(`ord-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
      onOrderPlaced(
        result.order,
        result.notification.status === 'sent' ? undefined : waUrl
      );
    } catch (err) {
      waWindow?.close();
      setError(err instanceof Error ? err.message : 'Unable to place order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-charcoal/55 backdrop-blur-sm">
      <div
        className="fixed inset-0"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative z-10 w-full max-w-md bg-cream-100 h-full flex flex-col shadow-2xl border-l border-forest-100">
        {/* Header */}
        <div className="bg-forest-800 text-cream-100 px-5 py-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-forest-700 flex items-center justify-center text-gold">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold leading-tight">
                {reviewingSummary ? 'Confirm Order Summary' : 'Your Order Cart'}
              </h2>
              <p className="text-xs text-forest-200">
                {activeTable && tableConfirmed
                  ? `Table No. ${activeTable.tableNumber} · ${activeTable.label}`
                  : 'Scan & confirm table QR to place order'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart"
            className="p-2 rounded-xl hover:bg-forest-700 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {cartItems.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <div className="w-16 h-16 rounded-2xl bg-forest-50 text-forest-700 mx-auto flex items-center justify-center">
                <ShoppingBag className="w-8 h-8" />
              </div>
              <h3 className="font-display text-lg font-bold text-charcoal">
                Your cart is empty
              </h3>
              <p className="text-sm text-charcoal-muted max-w-xs mx-auto">
                Explore SHAHUJI FOOD&apos;s fresh dosas, noodles, fried rice &amp; specials to build your meal.
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-charcoal-light">
                  {cartItems.reduce((s, i) => s + i.quantity, 0)} Items Selected
                </span>
                {!reviewingSummary && (
                  <button
                    type="button"
                    onClick={onClearCart}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:text-red-700"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Clear Cart
                  </button>
                )}
              </div>

              <div className="space-y-2.5">
                {cartItems.map((item) => {
                  const lineTotal = item.unitPrice * item.quantity;
                  return (
                    <div
                      key={item.cartKey}
                      className="bg-white rounded-xl p-3.5 border border-forest-100 shadow-sm flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <DietaryBadge dietary={item.dietary} />
                          <h4 className="font-semibold text-sm text-charcoal truncate">
                            {item.name}
                          </h4>
                        </div>
                        <p className="mt-0.5 text-xs text-charcoal-light">
                          {item.portion} · {settings.currencySymbol}
                          {item.unitPrice} each
                        </p>
                        {!reviewingSummary && (
                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.cartKey)}
                            className="mt-1.5 text-[11px] font-semibold text-red-600 hover:underline"
                          >
                            Remove
                          </button>
                        )}
                      </div>

                      <div className="flex flex-col items-end gap-2 shrink-0">
                        {reviewingSummary ? (
                          <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-cream-200 text-charcoal">
                            × {item.quantity}
                          </span>
                        ) : (
                          <div className="inline-flex items-center rounded-lg border border-forest-200 bg-cream-50">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.cartKey, -1)}
                              className="p-1.5 text-forest-800 hover:bg-forest-100 rounded-l-lg"
                              aria-label="Decrease quantity"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="px-2.5 text-xs font-bold text-charcoal">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.cartKey, 1)}
                              className="p-1.5 text-forest-800 hover:bg-forest-100 rounded-r-lg"
                              aria-label="Increase quantity"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                        <span className="font-bold text-sm text-forest-800">
                          {settings.currencySymbol}
                          {lineTotal}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Cooking instructions */}
              <div className="bg-white rounded-xl p-3.5 border border-forest-100">
                <label
                  htmlFor="order-notes"
                  className="block text-xs font-bold uppercase tracking-wider text-charcoal-light mb-1.5"
                >
                  Kitchen Instructions (Optional)
                </label>
                <textarea
                  id="order-notes"
                  rows={2}
                  maxLength={200}
                  disabled={reviewingSummary}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="E.g., Make dosa extra crisp, less spicy Schezwan..."
                  className="w-full rounded-lg border border-cream-300 bg-cream-50 px-3 py-2 text-sm focus:border-forest-600 focus:outline-none disabled:opacity-70"
                />
              </div>

              {/* Live Bill Summary */}
              <div className="bg-white rounded-xl p-4 border border-forest-200 space-y-2.5">
                <div className="flex items-center gap-2 text-sm font-bold text-forest-900 border-b border-cream-200 pb-2">
                  <Receipt className="w-4 h-4 text-forest-600" />
                  Live Bill Details
                </div>
                <div className="flex justify-between text-sm text-charcoal-muted">
                  <span>Item Subtotal</span>
                  <span className="font-semibold text-charcoal">
                    {settings.currencySymbol}
                    {bill.subtotal}
                  </span>
                </div>
                {bill.discountAmount > 0 && (
                  <div className="flex justify-between text-sm text-emerald-700">
                    <span>Offer Discount</span>
                    <span className="font-semibold">
                      -{settings.currencySymbol}
                      {bill.discountAmount}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-sm text-charcoal-muted">
                  <span>
                    {settings.taxLabel} ({settings.taxPercent}%)
                  </span>
                  <span className="font-semibold text-charcoal">
                    {settings.currencySymbol}
                    {bill.taxAmount}
                  </span>
                </div>
                <div className="pt-2 border-t border-dashed border-cream-300 flex justify-between items-center">
                  <span className="font-bold text-base text-charcoal">
                    Final Payable Amount
                  </span>
                  <span className="font-display text-xl font-extrabold text-forest-800">
                    {settings.currencySymbol}
                    {bill.finalAmount}
                  </span>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer Actions */}
        {cartItems.length > 0 && (
          <div className="p-4 bg-white border-t border-forest-100 shrink-0 space-y-2">
            {!activeTable || !tableConfirmed ? (
              <button
                type="button"
                onClick={onRequestTableConfirm}
                className="w-full py-3.5 px-4 rounded-xl bg-gold text-forest-950 font-bold text-sm shadow-sm hover:brightness-95 transition-all"
              >
                Confirm Your Table QR to Place Order
              </button>
            ) : !reviewingSummary ? (
              <button
                type="button"
                onClick={() => setReviewingSummary(true)}
                className="w-full py-3.5 px-4 rounded-xl bg-forest-800 hover:bg-forest-900 text-cream-100 font-bold text-sm shadow-md transition-all flex items-center justify-between"
              >
                <span>Review Order Summary</span>
                <span>
                  {settings.currencySymbol}
                  {bill.finalAmount} →
                </span>
              </button>
            ) : (
              <div className="flex gap-2.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setReviewingSummary(false)}
                  className="px-4 py-3.5 rounded-xl border border-forest-300 text-forest-800 font-bold text-sm hover:bg-forest-50 transition-all"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handlePlaceOrder}
                  className="flex-1 py-3.5 px-4 rounded-xl bg-forest-800 hover:bg-forest-900 disabled:opacity-60 text-cream-100 font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 text-gold" />
                  {submitting
                    ? 'Placing Order...'
                    : `Place Order · ${settings.currencySymbol}${bill.finalAmount}`}
                </button>
              </div>
            )}
          </div>
        )}
      </aside>
    </div>
  );
};
