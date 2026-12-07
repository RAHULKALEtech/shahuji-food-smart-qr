import React, { useEffect, useState } from 'react';
import { Clock, Minus, Plus, Sparkles, Tag } from 'lucide-react';
import { useBlobUrl } from '../../hooks/useBlobUrl';
import { CartItem, MenuItem, PortionType } from '../../types/restaurant';

interface FoodItemCardProps {
  item: MenuItem;
  cartItems: CartItem[];
  currencySymbol: string;
  onAdd: (item: MenuItem, portion: PortionType, unitPrice: number) => void;
  onUpdateQty: (cartKey: string, delta: number) => void;
}

export const DietaryBadge: React.FC<{ dietary: 'veg' | 'non-veg' }> = ({ dietary }) => {
  const isVeg = dietary === 'veg';
  return (
    <span
      title={isVeg ? 'Pure Vegetarian' : 'Non-Vegetarian'}
      className={`inline-flex items-center justify-center w-4 h-4 rounded-[3px] border-[1.5px] shrink-0 ${
        isVeg ? 'border-emerald-700' : 'border-red-700'
      }`}
    >
      <span
        className={`w-2 h-2 rounded-full ${isVeg ? 'bg-emerald-700' : 'bg-red-700'}`}
      />
    </span>
  );
};

export const FoodItemCard: React.FC<FoodItemCardProps> = ({
  item,
  cartItems,
  currencySymbol,
  onAdd,
  onUpdateQty,
}) => {
  const imageUrl = useBlobUrl(item.imageBlobId);
  const [selectedPortion, setSelectedPortion] = useState<PortionType>(
    item.portions[0]?.portion ?? 'Regular'
  );

  useEffect(() => {
    if (!item.portions.some((p) => p.portion === selectedPortion)) {
      setSelectedPortion(item.portions[0]?.portion ?? 'Regular');
    }
  }, [item.portions, selectedPortion]);

  const activePortionObj =
    item.portions.find((p) => p.portion === selectedPortion) ?? item.portions[0];
  const unitPrice = activePortionObj?.price ?? 0;
  const discountPct = item.discountPercent && item.discountPercent > 0 ? item.discountPercent : 0;
  const discountedPrice =
    discountPct > 0 ? Math.round(unitPrice * (1 - discountPct / 100)) : unitPrice;

  const cartKey = `${item.id}::${selectedPortion}`;
  const inCart = cartItems.find((c) => c.cartKey === cartKey);
  const totalForItem = cartItems
    .filter((c) => c.menuItemId === item.id)
    .reduce((sum, c) => sum + c.quantity, 0);

  return (
    <article
      className={`group relative bg-white rounded-2xl border transition-all duration-200 flex flex-col justify-between overflow-hidden ${
        item.available
          ? 'border-forest-100/80 shadow-card hover:shadow-elevated hover:border-forest-200'
          : 'border-stone-200 bg-stone-50/80 opacity-75'
      }`}
    >
      {/* Image / visual banner if image exists, else compact header strip */}
      {(imageUrl || item.imageUrl) && (
        <div className="relative h-40 w-full overflow-hidden bg-cream-200">
          <img
            src={imageUrl || item.imageUrl}
            alt={item.name}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
          {!item.available && (
            <div className="absolute inset-0 bg-charcoal/55 flex items-center justify-center">
              <span className="px-3 py-1 rounded-full bg-white text-charcoal text-xs font-bold uppercase tracking-wider">
                Currently Unavailable
              </span>
            </div>
          )}
        </div>
      )}

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div>
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <DietaryBadge dietary={item.dietary} />
              {item.popular && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gold-light text-forest-900 text-[11px] font-bold">
                  <Sparkles className="w-3 h-3 text-gold" />
                  Bestseller
                </span>
              )}
              {item.offerTag && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-forest-50 text-forest-700 text-[11px] font-bold border border-forest-200">
                  <Tag className="w-3 h-3" />
                  {item.offerTag}
                </span>
              )}
              {discountPct > 0 && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[11px] font-bold">
                  {discountPct}% OFF
                </span>
              )}
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] text-charcoal-light font-medium shrink-0">
              <Clock className="w-3 h-3" />
              {item.prepTimeMinutes}m
            </span>
          </div>

          <h3 className="mt-2 font-display text-lg font-bold text-charcoal leading-snug">
            {item.name}
          </h3>
          {item.description && (
            <p className="mt-1 text-xs sm:text-sm text-charcoal-muted line-clamp-2 leading-relaxed">
              {item.description}
            </p>
          )}
        </div>

        <div className="pt-2 border-t border-cream-200 space-y-3">
          {/* Portion selector */}
          {item.portions.length > 1 ? (
            <div className="flex flex-wrap gap-1.5" role="group" aria-label={`Portions for ${item.name}`}>
              {item.portions.map((p) => {
                const active = p.portion === selectedPortion;
                const pQty = cartItems.find(
                  (c) => c.cartKey === `${item.id}::${p.portion}`
                )?.quantity;
                return (
                  <button
                    key={p.portion}
                    type="button"
                    onClick={() => setSelectedPortion(p.portion)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all border flex items-center gap-1.5 ${
                      active
                        ? 'bg-forest-800 text-cream-100 border-forest-800 shadow-sm'
                        : 'bg-cream-100 text-charcoal border-cream-300 hover:border-forest-400'
                    }`}
                  >
                    <span>{p.portion.replace(' Plate', '')}</span>
                    <span className={active ? 'text-gold-light' : 'text-forest-700'}>
                      {currencySymbol}
                      {p.price}
                    </span>
                    {pQty ? (
                      <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-gold text-forest-950 text-[10px] font-extrabold">
                        {pQty}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="text-xs font-medium text-charcoal-light">
              Portion: <span className="text-charcoal font-semibold">{selectedPortion}</span>
            </div>
          )}

          {/* Price + Add button */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-baseline gap-2">
              <span className="text-lg font-extrabold text-forest-800">
                {currencySymbol}
                {discountedPrice}
              </span>
              {discountPct > 0 && (
                <span className="text-xs line-through text-charcoal-light">
                  {currencySymbol}
                  {unitPrice}
                </span>
              )}
              {totalForItem > 0 && item.portions.length > 1 && (
                <span className="text-[11px] text-forest-600 font-semibold">
                  ({totalForItem} in cart)
                </span>
              )}
            </div>

            {!item.available ? (
              <span className="px-3 py-2 rounded-xl bg-stone-200 text-stone-600 text-xs font-bold">
                Unavailable
              </span>
            ) : inCart ? (
              <div className="inline-flex items-center rounded-xl bg-forest-800 text-cream-100 shadow-sm overflow-hidden">
                <button
                  type="button"
                  onClick={() => onUpdateQty(cartKey, -1)}
                  aria-label={`Decrease quantity of ${item.name}`}
                  className="px-3 py-2.5 hover:bg-forest-700 active:bg-forest-900 transition-colors"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="px-2.5 text-sm font-bold min-w-[28px] text-center">
                  {inCart.quantity}
                </span>
                <button
                  type="button"
                  onClick={() => onUpdateQty(cartKey, 1)}
                  aria-label={`Increase quantity of ${item.name}`}
                  className="px-3 py-2.5 hover:bg-forest-700 active:bg-forest-900 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onAdd(item, selectedPortion, unitPrice)}
                className="px-4 py-2.5 rounded-xl bg-forest-50 hover:bg-forest-800 text-forest-800 hover:text-cream-100 border border-forest-300 hover:border-forest-800 text-sm font-bold transition-all active:scale-95 flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Add
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
};
