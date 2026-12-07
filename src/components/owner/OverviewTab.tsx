import React, { useMemo } from 'react';
import {
  AlertCircle,
  BellRing,
  CheckCircle2,
  ClipboardList,
  IndianRupee,
  QrCode,
  ShoppingBag,
  TrendingUp,
  UtensilsCrossed,
} from 'lucide-react';
import {
  AssistanceRequest,
  DiningTable,
  MenuItem,
  Order,
  RestaurantSettings,
} from '../../types/restaurant';

interface OverviewTabProps {
  settings: RestaurantSettings;
  orders: Order[];
  menuItems: MenuItem[];
  tables: DiningTable[];
  requests: AssistanceRequest[];
  onNavigate: (tab: string) => void;
}

export const OverviewTab: React.FC<OverviewTabProps> = ({
  settings,
  orders,
  menuItems,
  tables,
  requests,
  onNavigate,
}) => {
  const stats = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const todayTs = startOfToday.getTime();

    const todaysOrders = orders.filter((o) => o.createdAt >= todayTs);
    const nonRejectedToday = todaysOrders.filter((o) => o.status !== 'Rejected');
    const todaysRevenue = nonRejectedToday.reduce((sum, o) => sum + o.finalAmount, 0);
    const totalRevenue = orders
      .filter((o) => o.status !== 'Rejected')
      .reduce((sum, o) => sum + o.finalAmount, 0);

    const pendingOrders = orders.filter(
      (o) => o.status === 'Pending' || o.status === 'Accepted' || o.status === 'Preparing'
    ).length;

    const pendingRequests = requests.filter((r) => r.status !== 'Completed').length;

    // Popular food items from saved orders
    const itemCounts = new Map<string, { name: string; qty: number; rev: number }>();
    for (const o of orders) {
      if (o.status === 'Rejected') continue;
      for (const it of o.items) {
        const prev = itemCounts.get(it.menuItemId) ?? {
          name: it.name,
          qty: 0,
          rev: 0,
        };
        prev.qty += it.quantity;
        prev.rev += it.lineTotal;
        itemCounts.set(it.menuItemId, prev);
      }
    }
    const topOrdered = Array.from(itemCounts.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);

    return {
      totalOrders: orders.length,
      todaysOrdersCount: todaysOrders.length,
      todaysRevenue,
      totalRevenue,
      totalMenuItems: menuItems.length,
      totalTables: tables.length,
      pendingOrders,
      pendingRequests,
      topOrdered,
    };
  }, [orders, menuItems, tables, requests]);

  const cards = [
    {
      label: 'Total Orders',
      value: stats.totalOrders,
      icon: ShoppingBag,
      tone: 'bg-forest-50 text-forest-800',
      tab: 'orders',
    },
    {
      label: "Today's Orders",
      value: stats.todaysOrdersCount,
      icon: ClipboardList,
      tone: 'bg-emerald-50 text-emerald-800',
      tab: 'live-orders',
    },
    {
      label: "Today's Revenue",
      value: `${settings.currencySymbol}${stats.todaysRevenue.toLocaleString('en-IN')}`,
      icon: IndianRupee,
      tone: 'bg-gold-light text-forest-900',
      tab: 'analytics',
    },
    {
      label: 'Total Menu Items',
      value: stats.totalMenuItems,
      icon: UtensilsCrossed,
      tone: 'bg-cream-200 text-charcoal',
      tab: 'menu',
    },
    {
      label: 'Total Tables',
      value: stats.totalTables,
      icon: QrCode,
      tone: 'bg-sky-50 text-sky-900',
      tab: 'tables',
    },
    {
      label: 'Pending Orders',
      value: stats.pendingOrders,
      icon: AlertCircle,
      tone: stats.pendingOrders > 0 ? 'bg-amber-100 text-amber-900' : 'bg-stone-100 text-stone-700',
      tab: 'live-orders',
    },
    {
      label: 'Pending Requests',
      value: stats.pendingRequests,
      icon: BellRing,
      tone: stats.pendingRequests > 0 ? 'bg-red-100 text-red-900' : 'bg-stone-100 text-stone-700',
      tab: 'requests',
    },
  ];

  const recentOrders = useMemo(
    () => [...orders].sort((a, b) => b.createdAt - a.createdAt).slice(0, 5),
    [orders]
  );

  const recentRequests = useMemo(
    () => [...requests].sort((a, b) => b.createdAt - a.createdAt).slice(0, 5),
    [requests]
  );

  return (
    <div className="space-y-6">
      {/* Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <button
              key={c.label}
              type="button"
              onClick={() => onNavigate(c.tab)}
              className="bg-white rounded-2xl p-4 border border-forest-100 shadow-card hover:border-forest-400 transition-all text-left flex flex-col justify-between gap-3"
            >
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${c.tone}`}>
                <Icon className="w-4 h-4" />
              </div>
              <div>
                <div className="font-display text-xl sm:text-2xl font-extrabold text-charcoal">
                  {c.value}
                </div>
                <div className="text-[11px] font-semibold text-charcoal-light mt-0.5">
                  {c.label}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Revenue Summary Banner */}
      <div className="bg-gradient-to-r from-forest-800 to-forest-700 text-cream-100 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-card">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gold">
            <TrendingUp className="w-4 h-4" />
            Revenue Summary
          </div>
          <h3 className="font-display text-2xl font-extrabold">
            {settings.currencySymbol}
            {stats.totalRevenue.toLocaleString('en-IN')}{' '}
            <span className="text-sm font-normal text-forest-200">
              All-Time Confirmed Sales
            </span>
          </h3>
          <p className="text-xs text-forest-200">
            Today: {settings.currencySymbol}
            {stats.todaysRevenue.toLocaleString('en-IN')} across {stats.todaysOrdersCount} orders · Fixed WhatsApp Alerts: {settings.fixedWhatsAppNumber}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('analytics')}
          className="px-4 py-2.5 rounded-xl bg-gold text-forest-950 font-bold text-xs sm:text-sm hover:brightness-95 self-start sm:self-center shrink-0"
        >
          View Sales Analytics →
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Recent Orders */}
        <div className="lg:col-span-2 bg-white rounded-2xl p-5 border border-forest-100 shadow-card space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-forest-900">
              Recent Orders
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('live-orders')}
              className="text-xs font-bold text-forest-700 hover:underline"
            >
              Manage Live Orders →
            </button>
          </div>
          {recentOrders.length === 0 ? (
            <p className="text-sm text-charcoal-muted py-6 text-center">
              No orders placed yet. Scan a table QR code in Customer View to place a test order!
            </p>
          ) : (
            <div className="divide-y divide-cream-200">
              {recentOrders.map((o) => (
                <div
                  key={o.id}
                  className="py-3 flex items-center justify-between gap-3 text-sm"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-charcoal">
                      #{o.id} · Table {o.tableNumber}
                    </div>
                    <div className="text-xs text-charcoal-light truncate">
                      {o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-extrabold text-forest-800">
                      {settings.currencySymbol}
                      {o.finalAmount}
                    </div>
                    <div className="text-[11px] font-semibold text-charcoal-muted">
                      {o.status}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Popular Food Items & Recent Requests */}
        <div className="space-y-5">
          <div className="bg-white rounded-2xl p-5 border border-forest-100 shadow-card space-y-3">
            <h3 className="font-display text-lg font-bold text-forest-900">
              Popular Food Items
            </h3>
            {stats.topOrdered.length === 0 ? (
              <p className="text-xs text-charcoal-muted py-3">
                Order trends appear here automatically as orders arrive.
              </p>
            ) : (
              <div className="space-y-2.5">
                {stats.topOrdered.map((item, idx) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-5 h-5 rounded-full bg-forest-100 text-forest-800 font-bold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <span className="font-semibold text-charcoal truncate">
                        {item.name}
                      </span>
                    </div>
                    <span className="font-bold text-forest-800 shrink-0">
                      {item.qty} sold · {settings.currencySymbol}
                      {item.rev}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl p-5 border border-forest-100 shadow-card space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-forest-900">
                Recent Customer Requests
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('requests')}
                className="text-xs font-bold text-forest-700 hover:underline"
              >
                View All →
              </button>
            </div>
            {recentRequests.length === 0 ? (
              <p className="text-xs text-charcoal-muted py-3 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                No assistance requests right now.
              </p>
            ) : (
              <div className="space-y-2">
                {recentRequests.map((req) => (
                  <div
                    key={req.id}
                    className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-cream-50 border border-cream-200"
                  >
                    <div>
                      <span className="font-bold text-charcoal">
                        Table {req.tableNumber}
                      </span>
                      <span className="text-charcoal-muted ml-1.5">
                        · {req.requestType}
                      </span>
                    </div>
                    <span className="font-bold text-forest-800">{req.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
