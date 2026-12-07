import React, { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertTriangle,
  ArrowUpDown,
  BellRing,
  CheckCircle2,
  ChefHat,
  Clock,
  LayoutDashboard,
  MapPin,
  MessageCircle,
  Phone,
  QrCode,
  Search,
  ShoppingBag,
  Sparkles,
  ThumbsUp,
  Utensils,
} from 'lucide-react';
import { db } from '../../db/shahujiDb';
import { DEFAULT_SETTINGS, FIXED_WHATSAPP_NUMBER } from '../../data/shahujiMenuSeed';
import {
  CartItem,
  DiningTable,
  MenuItem,
  PortionType,
} from '../../types/restaurant';
import { buildManualWhatsAppClickToChatUrl } from '../../services/whatsappFormatter';
import { BrandLogo } from '../common/BrandLogo';
import { FoodItemCard } from './FoodItemCard';
import { CartDrawer } from './CartDrawer';
import { AssistanceModal, ASSISTANCE_OPTIONS } from './AssistanceModal';
import { OrderStatusModal } from './OrderStatusModal';

interface CustomerViewProps {
  qrTokenFromUrl: string | null;
  onSwitchToOwner: () => void;
  onSelectQrToken: (qrToken: string) => void;
}

const CART_STORAGE_KEY = 'shahuji_customer_cart_v1';
const CONFIRMED_QR_STORAGE_KEY = 'shahuji_confirmed_qr_v1';

export const CustomerView: React.FC<CustomerViewProps> = ({
  qrTokenFromUrl,
  onSwitchToOwner,
  onSelectQrToken,
}) => {
  const settings =
    useLiveQuery(() => db.settings.get('primary'), [], DEFAULT_SETTINGS) ??
    DEFAULT_SETTINGS;
  const categories = useLiveQuery(
    () => db.categories.orderBy('sortOrder').toArray(),
    [],
    []
  );
  const menuItems = useLiveQuery(() => db.menuItems.toArray(), [], []);
  const tables = useLiveQuery(() => db.diningTables.toArray(), [], []);

  const [confirmedQrToken, setConfirmedQrToken] = useState<string | null>(() => {
    try {
      return localStorage.getItem(CONFIRMED_QR_STORAGE_KEY);
    } catch {
      return null;
    }
  });

  const [cartItems, setCartItems] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
    } catch {
      // Ignore storage quota errors
    }
  }, [cartItems]);

  const effectiveQrToken = qrTokenFromUrl || confirmedQrToken;

  const matchedTable: DiningTable | null = useMemo(() => {
    if (!effectiveQrToken || !tables.length) return null;
    return tables.find((t) => t.qrToken === effectiveQrToken) ?? null;
  }, [effectiveQrToken, tables]);

  const tableConfirmed = Boolean(
    matchedTable &&
      matchedTable.active &&
      confirmedQrToken === matchedTable.qrToken &&
      (!qrTokenFromUrl || qrTokenFromUrl === confirmedQrToken)
  );

  // Filters & navigation state
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'default' | 'price-asc' | 'price-desc'>('default');
  const [onlyAvailable, setOnlyAvailable] = useState(false);

  // Modals
  const [cartOpen, setCartOpen] = useState(false);
  const [assistanceOpen, setAssistanceOpen] = useState(false);
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [highlightedOrderId, setHighlightedOrderId] = useState<string | null>(null);
  const [showQrPickerModal, setShowQrPickerModal] = useState(false);

  const activeTableOrdersCount = useLiveQuery(
    async () => {
      if (!matchedTable) return 0;
      const list = await db.orders.where('tableId').equals(matchedTable.id).toArray();
      return list.filter((o) => o.status !== 'Served' && o.status !== 'Rejected').length;
    },
    [matchedTable?.id],
    0
  );

  const handleConfirmTable = (table: DiningTable) => {
    if (!table.active) return;
    setConfirmedQrToken(table.qrToken);
    try {
      localStorage.setItem(CONFIRMED_QR_STORAGE_KEY, table.qrToken);
    } catch {
      // Ignore
    }
    onSelectQrToken(table.qrToken);
    setShowQrPickerModal(false);
  };

  const handleAddToCart = (item: MenuItem, portion: PortionType, unitPrice: number) => {
    if (!item.available) return;
    const cartKey = `${item.id}::${portion}`;
    setCartItems((prev) => {
      const existing = prev.find((c) => c.cartKey === cartKey);
      if (existing) {
        return prev.map((c) =>
          c.cartKey === cartKey ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      return [
        ...prev,
        {
          cartKey,
          menuItemId: item.id,
          name: item.name,
          portion,
          quantity: 1,
          unitPrice,
          dietary: item.dietary,
          discountPercent: item.discountPercent,
        },
      ];
    });
  };

  const handleUpdateQty = (cartKey: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((c) => (c.cartKey === cartKey ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0)
    );
  };

  const handleRemoveCartItem = (cartKey: string) => {
    setCartItems((prev) => prev.filter((c) => c.cartKey !== cartKey));
  };

  const cartSummary = useMemo(() => {
    let count = 0;
    let total = 0;
    for (const item of cartItems) {
      count += item.quantity;
      const disc = item.discountPercent ? Math.round((item.unitPrice * item.discountPercent) / 100) : 0;
      total += (item.unitPrice - disc) * item.quantity;
    }
    if (settings.taxPercent > 0) {
      total += Math.round((total * settings.taxPercent) / 100);
    }
    return { count, total };
  }, [cartItems, settings.taxPercent]);

  const activeCategories = useMemo(
    () => categories.filter((c) => c.active),
    [categories]
  );

  const visibleItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = menuItems.filter((item) => {
      if (!settings.showUnavailableItems && !item.available) return false;
      if (onlyAvailable && !item.available) return false;
      if (selectedCategoryId !== 'all' && item.categoryId !== selectedCategoryId) {
        return false;
      }
      if (q) {
        const matchesName = item.name.toLowerCase().includes(q);
        const matchesDesc = item.description.toLowerCase().includes(q);
        if (!matchesName && !matchesDesc) return false;
      }
      return true;
    });

    if (sortBy === 'price-asc') {
      return [...filtered].sort(
        (a, b) =>
          Math.min(...a.portions.map((p) => p.price)) -
          Math.min(...b.portions.map((p) => p.price))
      );
    }
    if (sortBy === 'price-desc') {
      return [...filtered].sort(
        (a, b) =>
          Math.min(...b.portions.map((p) => p.price)) -
          Math.min(...a.portions.map((p) => p.price))
      );
    }
    return filtered;
  }, [menuItems, selectedCategoryId, searchQuery, sortBy, onlyAvailable, settings.showUnavailableItems]);

  const popularDishes = useMemo(
    () => menuItems.filter((m) => m.popular && m.available).slice(0, 6),
    [menuItems]
  );

  const recommendedDishes = useMemo(
    () => menuItems.filter((m) => m.recommended && m.available).slice(0, 6),
    [menuItems]
  );

  // If URL carries a QR token that hasn't been confirmed yet OR is invalid/inactive, show the dedicated QR Gate Screen
  const showQrGateScreen = Boolean(
    qrTokenFromUrl && (!matchedTable || !matchedTable.active || !tableConfirmed)
  );

  if (showQrGateScreen) {
    const isUnknown = Boolean(qrTokenFromUrl && tables.length > 0 && !matchedTable);
    const isInactive = Boolean(matchedTable && !matchedTable.active);

    return (
      <div className="min-h-screen bg-cream-100 flex flex-col items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md bg-white rounded-3xl shadow-elevated border border-forest-100 overflow-hidden">
          <div className="bg-forest-800 text-cream-100 px-6 py-8 text-center relative overflow-hidden">
            <div className="absolute -right-8 -top-8 w-32 h-32 rounded-full bg-forest-700/50" />
            <div className="absolute -left-8 -bottom-8 w-28 h-28 rounded-full bg-gold/15" />
            <div className="relative z-10 flex flex-col items-center gap-3">
              <BrandLogo logoBlobId={settings.logoBlobId} size="lg" light />
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-wide">
                {settings.name}
              </h1>
              <p className="text-xs text-forest-200 max-w-xs">{settings.tagline}</p>
            </div>
          </div>

          <div className="p-6 sm:p-8 text-center space-y-5">
            {isUnknown ? (
              <>
                <div className="w-14 h-14 rounded-2xl bg-red-50 text-red-600 mx-auto flex items-center justify-center">
                  <AlertTriangle className="w-7 h-7" />
                </div>
                <div className="space-y-2">
                  <h2 className="font-display text-xl font-bold text-charcoal">
                    Invalid Table QR Code
                  </h2>
                  <p className="text-sm text-charcoal-muted">
                    This QR identifier (<code className="font-mono text-xs bg-cream-200 px-1.5 py-0.5 rounded">{qrTokenFromUrl}</code>) was not recognized. Please scan the official QR card placed on your table.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectQrToken('')}
                  className="w-full py-3 rounded-xl border border-forest-300 text-forest-800 font-bold text-sm hover:bg-forest-50"
                >
                  Browse Menu Without Table
                </button>
              </>
            ) : isInactive && matchedTable ? (
              <>
                <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 mx-auto flex items-center justify-center">
                  <AlertTriangle className="w-7 h-7" />
                </div>
                <div className="space-y-2">
                  <h2 className="font-display text-xl font-bold text-charcoal">
                    Table No. {matchedTable.tableNumber} is Inactive
                  </h2>
                  <p className="text-sm text-charcoal-muted">
                    This table QR code is currently deactivated and cannot accept orders. Please speak with our staff or scan an active table QR.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectQrToken('')}
                  className="w-full py-3 rounded-xl border border-forest-300 text-forest-800 font-bold text-sm hover:bg-forest-50"
                >
                  Return to Restaurant Homepage
                </button>
              </>
            ) : matchedTable ? (
              <>
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-forest-50 text-forest-800 text-xs font-bold border border-forest-200">
                  <QrCode className="w-4 h-4 text-forest-600" />
                  QR Verified · {settings.restaurantId}
                </div>
                <div className="space-y-2">
                  <h2 className="font-display text-2xl font-extrabold text-forest-900">
                    Welcome to SHAHUJI FOOD!
                  </h2>
                  <p className="text-base sm:text-lg font-semibold text-charcoal">
                    You are ordering from{' '}
                    <span className="text-forest-800 font-extrabold underline decoration-gold decoration-2 underline-offset-4">
                      Table No. {matchedTable.tableNumber}
                    </span>
                    .
                  </p>
                  <p className="text-xs text-charcoal-light">
                    {matchedTable.label} · Table ID: {matchedTable.id}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleConfirmTable(matchedTable)}
                  className="w-full py-4 px-6 rounded-2xl bg-forest-800 hover:bg-forest-900 active:scale-95 text-cream-100 font-extrabold text-base tracking-wide shadow-elevated transition-all flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-5 h-5 text-gold" />
                  CONFIRM TABLE
                </button>
              </>
            ) : (
              <div className="py-8 text-sm text-charcoal-muted">
                Verifying your table QR code...
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cream-100 pb-28 sm:pb-16">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-forest-800/95 backdrop-blur-md text-cream-100 border-b border-forest-700 shadow-sm">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <BrandLogo logoBlobId={settings.logoBlobId} size="sm" light />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-display font-extrabold text-base sm:text-xl tracking-wide truncate">
                  {settings.name}
                </span>
                {matchedTable && tableConfirmed && (
                  <span className="px-2 py-0.5 rounded-full bg-gold text-forest-950 text-[11px] font-extrabold shrink-0">
                    Table {matchedTable.tableNumber}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-forest-200 truncate hidden sm:block">
                {settings.tagline}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {matchedTable && tableConfirmed ? (
              <button
                type="button"
                onClick={() => setOrdersOpen(true)}
                className="relative px-2.5 sm:px-3 py-2 rounded-xl bg-forest-700 hover:bg-forest-600 text-xs font-bold flex items-center gap-1.5 transition-colors"
              >
                <Utensils className="w-4 h-4 text-gold" />
                <span className="hidden sm:inline">My Orders</span>
                {activeTableOrdersCount > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-gold text-forest-950 text-[10px] font-extrabold">
                    {activeTableOrdersCount}
                  </span>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowQrPickerModal(true)}
                className="px-2.5 sm:px-3 py-2 rounded-xl bg-gold text-forest-950 text-xs font-extrabold flex items-center gap-1.5 hover:brightness-95"
              >
                <QrCode className="w-4 h-4" />
                <span>Select Table QR</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setAssistanceOpen(true)}
              className="px-2.5 sm:px-3 py-2 rounded-xl bg-forest-700 hover:bg-forest-600 text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              <BellRing className="w-4 h-4 text-gold" />
              <span className="hidden md:inline">Need Assistance?</span>
            </button>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="hidden sm:flex px-3.5 py-2 rounded-xl bg-cream-100 text-forest-900 hover:bg-white text-xs font-extrabold items-center gap-2 shadow-sm transition-colors"
            >
              <ShoppingBag className="w-4 h-4 text-forest-700" />
              <span>Cart ({cartSummary.count})</span>
              {cartSummary.total > 0 && (
                <span className="text-forest-700">
                  {settings.currencySymbol}
                  {cartSummary.total}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onSwitchToOwner}
              title="Open Owner Dashboard"
              className="px-2.5 sm:px-3 py-2 rounded-xl border border-forest-500/70 hover:bg-forest-700 text-xs font-semibold flex items-center gap-1.5 transition-colors"
            >
              <LayoutDashboard className="w-4 h-4" />
              <span className="hidden lg:inline">Owner Dashboard</span>
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="bg-gradient-to-br from-forest-800 via-forest-800 to-forest-900 text-cream-100 relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-7 sm:py-10 relative z-10">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-forest-700/80 border border-forest-500/40 text-xs font-semibold text-gold-light">
                <ChefHat className="w-3.5 h-3.5 text-gold" />
                100% Freshly Prepared · South Indian &amp; Indo-Chinese Kitchen
              </div>
              <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight">
                {settings.name}
              </h1>
              <p className="text-sm sm:text-base text-forest-100/90 leading-relaxed">
                {settings.tagline}. Crispy dosas, hot uttapams, sizzling wok noodles, fried rice, Manchurian &amp; specials — freshly made to order at your table.
              </p>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs text-forest-200">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-gold" />
                  {settings.address}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-gold" />
                  {settings.contactPhone}
                </span>
                <a
                  href={buildManualWhatsAppClickToChatUrl(
                    `Hello SHAHUJI FOOD! Query regarding ${
                      matchedTable ? `Table No. ${matchedTable.tableNumber}` : 'menu'
                    }.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-emerald-300 hover:text-emerald-200 font-semibold underline underline-offset-2"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  WhatsApp Chat ({FIXED_WHATSAPP_NUMBER})
                </a>
              </div>
            </div>

            {/* Active Table Status Card */}
            <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-4 sm:p-5 min-w-[260px] max-w-sm">
              {matchedTable && tableConfirmed ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-gold">
                      Verified Dining Table
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200 text-[11px] font-bold">
                      Active QR
                    </span>
                  </div>
                  <div className="font-display text-2xl font-extrabold">
                    Table No. {matchedTable.tableNumber}
                  </div>
                  <p className="text-xs text-forest-200">
                    {matchedTable.label} · Up to {matchedTable.capacity} guests
                  </p>
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setAssistanceOpen(true)}
                      className="flex-1 py-2 px-3 rounded-xl bg-gold text-forest-950 text-xs font-extrabold hover:brightness-95 transition-all"
                    >
                      Need Assistance?
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowQrPickerModal(true)}
                      className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold"
                    >
                      Switch
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-gold">
                    Table QR Not Linked Yet
                  </div>
                  <p className="text-xs text-forest-100 leading-relaxed">
                    Scan the QR card on your table—or choose an active table QR session below to test ordering &amp; assistance.
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowQrPickerModal(true)}
                    className="w-full py-2.5 px-4 rounded-xl bg-gold text-forest-950 text-xs font-extrabold hover:brightness-95 transition-all flex items-center justify-center gap-2"
                  >
                    <QrCode className="w-4 h-4" />
                    Simulate / Confirm Table QR
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <main className="max-w-7xl mx-auto px-3 sm:px-6 py-6 space-y-8">
        {/* Popular & Recommended Strip (only when not filtering) */}
        {selectedCategoryId === 'all' && !searchQuery && (
          <div className="space-y-6">
            {popularDishes.length > 0 && (
              <section aria-label="Popular Dishes">
                <div className="flex items-center gap-2 mb-3">
                  <Sparkles className="w-5 h-5 text-gold" />
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-forest-900">
                    Popular Dishes
                  </h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
                  {popularDishes.map((item) => (
                    <FoodItemCard
                      key={`pop-${item.id}`}
                      item={item}
                      cartItems={cartItems}
                      currencySymbol={settings.currencySymbol}
                      onAdd={handleAddToCart}
                      onUpdateQty={handleUpdateQty}
                    />
                  ))}
                </div>
              </section>
            )}

            {recommendedDishes.length > 0 && (
              <section aria-label="Recommended Items">
                <div className="flex items-center gap-2 mb-3">
                  <ThumbsUp className="w-5 h-5 text-forest-600" />
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-forest-900">
                    Chef&apos;s Recommended
                  </h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
                  {recommendedDishes.map((item) => (
                    <FoodItemCard
                      key={`rec-${item.id}`}
                      item={item}
                      cartItems={cartItems}
                      currencySymbol={settings.currencySymbol}
                      onAdd={handleAddToCart}
                      onUpdateQty={handleUpdateQty}
                    />
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        {/* Search, Sort & Category Navigation */}
        <section className="space-y-4">
          <div className="bg-white rounded-2xl p-3.5 sm:p-4 border border-forest-100 shadow-card space-y-3">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-charcoal-light absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search Masala Dosa, Paneer, Noodles, Pulao..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-cream-300 bg-cream-50 text-sm focus:border-forest-600 focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-2">
                <div className="relative flex-1 sm:flex-initial">
                  <ArrowUpDown className="w-4 h-4 text-charcoal-light absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    value={sortBy}
                    onChange={(e) =>
                      setSortBy(e.target.value as 'default' | 'price-asc' | 'price-desc')
                    }
                    aria-label="Sort food items by price"
                    className="w-full sm:w-auto pl-9 pr-8 py-2.5 rounded-xl border border-cream-300 bg-cream-50 text-xs sm:text-sm font-semibold text-charcoal focus:border-forest-600 focus:outline-none"
                  >
                    <option value="default">Sort: Menu Order</option>
                    <option value="price-asc">Price: Low to High</option>
                    <option value="price-desc">Price: High to Low</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => setOnlyAvailable((v) => !v)}
                  className={`px-3 py-2.5 rounded-xl text-xs font-bold border transition-colors shrink-0 ${
                    onlyAvailable
                      ? 'bg-forest-800 text-cream-100 border-forest-800'
                      : 'bg-cream-50 text-charcoal border-cream-300 hover:border-forest-400'
                  }`}
                >
                  Available Only
                </button>
              </div>
            </div>

            {/* Category Horizontal Nav */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              <button
                type="button"
                onClick={() => setSelectedCategoryId('all')}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
                  selectedCategoryId === 'all'
                    ? 'bg-forest-800 text-cream-100 shadow-sm'
                    : 'bg-cream-100 text-charcoal hover:bg-forest-50'
                }`}
              >
                All Categories ({menuItems.length})
              </button>
              {activeCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategoryId(cat.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
                    selectedCategoryId === cat.id
                      ? 'bg-forest-800 text-cream-100 shadow-sm'
                      : 'bg-cream-100 text-charcoal hover:bg-forest-50'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          {/* Categorized Menu Grid */}
          {selectedCategoryId === 'all' && !searchQuery && sortBy === 'default' ? (
            <div className="space-y-8">
              {activeCategories.map((cat) => {
                const catItems = visibleItems.filter((m) => m.categoryId === cat.id);
                if (!catItems.length) return null;
                return (
                  <section key={cat.id} id={cat.slug} className="space-y-3">
                    <div className="flex items-baseline justify-between border-b border-forest-200/70 pb-2">
                      <div>
                        <h2 className="font-display text-xl sm:text-2xl font-extrabold text-forest-900">
                          {cat.name}
                        </h2>
                        <p className="text-xs text-charcoal-muted">{cat.description}</p>
                      </div>
                      <span className="text-xs font-bold text-forest-700 bg-forest-50 px-2.5 py-1 rounded-full border border-forest-100">
                        {catItems.length} items
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
                      {catItems.map((item) => (
                        <FoodItemCard
                          key={item.id}
                          item={item}
                          cartItems={cartItems}
                          currencySymbol={settings.currencySymbol}
                          onAdd={handleAddToCart}
                          onUpdateQty={handleUpdateQty}
                        />
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-forest-900">
                  {selectedCategoryId === 'all'
                    ? 'Matching Dishes'
                    : activeCategories.find((c) => c.id === selectedCategoryId)?.name ??
                      'Menu'}
                </h2>
                <span className="text-xs font-semibold text-charcoal-light">
                  {visibleItems.length} items found
                </span>
              </div>
              {visibleItems.length === 0 ? (
                <div className="bg-white rounded-2xl p-10 text-center border border-forest-100">
                  <p className="text-sm text-charcoal-muted">
                    No food items matched your filter. Try clearing the search or selecting All Categories.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
                  {visibleItems.map((item) => (
                    <FoodItemCard
                      key={item.id}
                      item={item}
                      cartItems={cartItems}
                      currencySymbol={settings.currencySymbol}
                      onAdd={handleAddToCart}
                      onUpdateQty={handleUpdateQty}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Dedicated Need Assistance? Section */}
        <section
          id="assistance-section"
          className="bg-white rounded-3xl p-5 sm:p-7 border border-forest-100 shadow-card space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-forest-900">
                Need Assistance?
              </h2>
              <p className="text-xs sm:text-sm text-charcoal-muted">
                Tap any option to alert the SHAHUJI FOOD team right at your table.
              </p>
            </div>
            {matchedTable && tableConfirmed && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-forest-50 text-forest-800 text-xs font-bold border border-forest-200 self-start">
                <Clock className="w-3.5 h-3.5" />
                Active: Table No. {matchedTable.tableNumber}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {ASSISTANCE_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              return (
                <button
                  key={opt.type}
                  type="button"
                  onClick={() => setAssistanceOpen(true)}
                  className="p-3.5 rounded-2xl bg-cream-50 hover:bg-forest-50 border border-cream-300 hover:border-forest-500 text-left transition-all flex flex-col gap-2"
                >
                  <div className="w-8 h-8 rounded-xl bg-forest-800 text-cream-100 flex items-center justify-center">
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className="font-bold text-xs sm:text-sm text-charcoal">
                    {opt.label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </main>

      {/* Sticky Bottom Mobile Cart Bar */}
      {cartSummary.count > 0 && (
        <div className="fixed bottom-3 inset-x-3 z-40 sm:hidden">
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="w-full py-3.5 px-4 rounded-2xl bg-forest-800 text-cream-100 shadow-elevated flex items-center justify-between border border-forest-600"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gold text-forest-950 flex items-center justify-center font-extrabold text-sm">
                {cartSummary.count}
              </div>
              <div className="text-left">
                <div className="text-xs text-forest-200 font-medium">
                  {matchedTable && tableConfirmed
                    ? `Table No. ${matchedTable.tableNumber}`
                    : 'View Live Bill'}
                </div>
                <div className="font-extrabold text-base">
                  {settings.currencySymbol}
                  {cartSummary.total}
                </div>
              </div>
            </div>
            <span className="font-bold text-sm bg-forest-700 px-3.5 py-2 rounded-xl">
              View Cart →
            </span>
          </button>
        </div>
      )}

      {/* QR Table Picker Modal for direct browser testing */}
      {showQrPickerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/55 p-4">
          <div
            className="fixed inset-0"
            onClick={() => setShowQrPickerModal(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-md bg-cream-100 rounded-3xl shadow-2xl border border-forest-100 overflow-hidden">
            <div className="bg-forest-800 text-cream-100 px-5 py-4 flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-bold">
                  Test / Confirm Table QR Session
                </h3>
                <p className="text-xs text-forest-200">
                  Select an active table QR identifier to simulate scanning
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowQrPickerModal(false)}
                className="text-xs font-bold px-2.5 py-1 rounded-lg bg-forest-700"
              >
                Close
              </button>
            </div>
            <div className="p-4 max-h-80 overflow-y-auto space-y-2">
              {tables.map((tbl) => (
                <button
                  key={tbl.id}
                  type="button"
                  disabled={!tbl.active}
                  onClick={() => onSelectQrToken(tbl.qrToken)}
                  className="w-full p-3 rounded-xl bg-white border border-forest-100 hover:border-forest-500 disabled:opacity-50 flex items-center justify-between text-left transition-all"
                >
                  <div>
                    <div className="font-bold text-sm text-charcoal">
                      Table No. {tbl.tableNumber} · {tbl.label}
                    </div>
                    <div className="text-[11px] font-mono text-charcoal-light">
                      QR ID: {tbl.qrToken}
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                      tbl.active
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-stone-200 text-stone-600'
                    }`}
                  >
                    {tbl.active ? 'Scan QR →' : 'Inactive'}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modals & Drawers */}
      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        cartItems={cartItems}
        activeTable={matchedTable}
        tableConfirmed={tableConfirmed}
        settings={settings}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveCartItem}
        onClearCart={() => setCartItems([])}
        onOrderPlaced={(order) => {
          setCartOpen(false);
          setHighlightedOrderId(order.id);
          setOrdersOpen(true);
        }}
        onRequestTableConfirm={() => {
          setCartOpen(false);
          setShowQrPickerModal(true);
        }}
      />

      <AssistanceModal
        open={assistanceOpen}
        onClose={() => setAssistanceOpen(false)}
        activeTable={matchedTable}
        tableConfirmed={tableConfirmed}
        onRequestTableConfirm={() => {
          setAssistanceOpen(false);
          setShowQrPickerModal(true);
        }}
      />

      <OrderStatusModal
        open={ordersOpen}
        onClose={() => setOrdersOpen(false)}
        activeTable={matchedTable}
        currencySymbol={settings.currencySymbol}
        highlightedOrderId={highlightedOrderId}
      />
    </div>
  );
};
