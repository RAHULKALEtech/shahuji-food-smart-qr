import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { MenuCategory, MenuItem, Order, RestaurantSettings } from '../../types/restaurant';

interface AnalyticsTabProps {
  orders: Order[];
  menuItems: MenuItem[];
  categories: MenuCategory[];
  settings: RestaurantSettings;
}

const CHART_COLORS = ['#143D2B', '#2E7D5B', '#C59B4E', '#529674', '#184A35', '#7FB498'];

export const AnalyticsTab: React.FC<AnalyticsTabProps> = ({
  orders,
  menuItems,
  categories,
  settings,
}) => {
  const metrics = useMemo(() => {
    const now = Date.now();
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const todayTs = startOfToday.getTime();
    const weekAgoTs = now - 7 * 24 * 60 * 60 * 1000;
    const monthAgoTs = now - 30 * 24 * 60 * 60 * 1000;

    const validOrders = orders.filter((o) => o.status !== 'Rejected');
    const cancelledOrders = orders.filter((o) => o.status === 'Rejected').length;

    const dailyRevenue = validOrders
      .filter((o) => o.createdAt >= todayTs)
      .reduce((s, o) => s + o.finalAmount, 0);

    const weeklyRevenue = validOrders
      .filter((o) => o.createdAt >= weekAgoTs)
      .reduce((s, o) => s + o.finalAmount, 0);

    const monthlyRevenue = validOrders
      .filter((o) => o.createdAt >= monthAgoTs)
      .reduce((s, o) => s + o.finalAmount, 0);

    const avgOrderValue =
      validOrders.length > 0
        ? Math.round(
            validOrders.reduce((s, o) => s + o.finalAmount, 0) / validOrders.length
          )
        : 0;

    // 7-day daily revenue chart
    const dayBuckets: Array<{ day: string; revenue: number; orders: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      const start = d.getTime();
      const end = start + 24 * 60 * 60 * 1000;
      const dayOrders = validOrders.filter((o) => o.createdAt >= start && o.createdAt < end);
      dayBuckets.push({
        day: d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' }),
        revenue: dayOrders.reduce((s, o) => s + o.finalAmount, 0),
        orders: dayOrders.length,
      });
    }

    // Item counts (including 0-count items for least ordered)
    const itemQtyMap = new Map<string, number>();
    const itemRevMap = new Map<string, number>();
    for (const mi of menuItems) {
      itemQtyMap.set(mi.id, 0);
      itemRevMap.set(mi.id, 0);
    }
    for (const o of validOrders) {
      for (const it of o.items) {
        itemQtyMap.set(it.menuItemId, (itemQtyMap.get(it.menuItemId) ?? 0) + it.quantity);
        itemRevMap.set(it.menuItemId, (itemRevMap.get(it.menuItemId) ?? 0) + it.lineTotal);
      }
    }

    const itemStats = menuItems.map((mi) => ({
      name: mi.name,
      categoryId: mi.categoryId,
      qty: itemQtyMap.get(mi.id) ?? 0,
      revenue: itemRevMap.get(mi.id) ?? 0,
    }));

    const mostOrdered = [...itemStats]
      .filter((i) => i.qty > 0)
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 6);

    const leastOrdered = [...itemStats]
      .sort((a, b) => a.qty - b.qty)
      .slice(0, 6);

    // Popular food categories
    const catTotals = new Map<string, number>();
    for (const st of itemStats) {
      if (st.qty > 0) {
        catTotals.set(st.categoryId, (catTotals.get(st.categoryId) ?? 0) + st.qty);
      }
    }
    const categoryStats = Array.from(catTotals.entries())
      .map(([catId, qty]) => ({
        name: categories.find((c) => c.id === catId)?.name ?? 'Other',
        qty,
      }))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 6);

    // Table-wise orders
    const tableMap = new Map<string, { table: string; orders: number; revenue: number }>();
    for (const o of validOrders) {
      const key = `Table ${o.tableNumber}`;
      const prev = tableMap.get(key) ?? { table: key, orders: 0, revenue: 0 };
      prev.orders += 1;
      prev.revenue += o.finalAmount;
      tableMap.set(key, prev);
    }
    const tableStats = Array.from(tableMap.values()).sort((a, b) =>
      a.table.localeCompare(b.table, undefined, { numeric: true })
    );

    return {
      totalOrders: orders.length,
      dailyRevenue,
      weeklyRevenue,
      monthlyRevenue,
      avgOrderValue,
      cancelledOrders,
      dayBuckets,
      mostOrdered,
      leastOrdered,
      categoryStats,
      tableStats,
    };
  }, [orders, menuItems, categories]);

  const kpis = [
    { label: 'Total Orders', value: metrics.totalOrders },
    {
      label: 'Daily Revenue',
      value: `${settings.currencySymbol}${metrics.dailyRevenue.toLocaleString('en-IN')}`,
    },
    {
      label: 'Weekly Revenue',
      value: `${settings.currencySymbol}${metrics.weeklyRevenue.toLocaleString('en-IN')}`,
    },
    {
      label: 'Monthly Revenue',
      value: `${settings.currencySymbol}${metrics.monthlyRevenue.toLocaleString('en-IN')}`,
    },
    {
      label: 'Avg Order Value',
      value: `${settings.currencySymbol}${metrics.avgOrderValue.toLocaleString('en-IN')}`,
    },
    { label: 'Cancelled / Rejected', value: metrics.cancelledOrders },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {kpis.map((k) => (
          <div
            key={k.label}
            className="bg-white rounded-2xl p-4 border border-forest-100 shadow-card"
          >
            <div className="text-[11px] font-semibold text-charcoal-light">{k.label}</div>
            <div className="font-display text-xl sm:text-2xl font-extrabold text-forest-900 mt-1">
              {k.value}
            </div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 7-day Revenue */}
        <div className="bg-white rounded-2xl p-5 border border-forest-100 shadow-card space-y-3">
          <h3 className="font-display text-lg font-bold text-forest-900">
            Last 7 Days Revenue ({settings.currencySymbol})
          </h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.dayBuckets}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E7DEC9" />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#525B56' }} />
                <YAxis tick={{ fontSize: 11, fill: '#525B56' }} />
                <Tooltip />
                <Bar dataKey="revenue" fill="#143D2B" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Table-wise Orders */}
        <div className="bg-white rounded-2xl p-5 border border-forest-100 shadow-card space-y-3">
          <h3 className="font-display text-lg font-bold text-forest-900">
            Table-Wise Orders &amp; Revenue
          </h3>
          {metrics.tableStats.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-charcoal-muted">
              Place orders from table QR codes to see table-wise performance.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.tableStats}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E7DEC9" />
                  <XAxis dataKey="table" tick={{ fontSize: 11, fill: '#525B56' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#525B56' }} />
                  <Tooltip />
                  <Bar dataKey="revenue" fill="#2E7D5B" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Item & Category Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Popular Categories */}
        <div className="bg-white rounded-2xl p-5 border border-forest-100 shadow-card space-y-3">
          <h3 className="font-display text-lg font-bold text-forest-900">
            Popular Categories
          </h3>
          {metrics.categoryStats.length === 0 ? (
            <p className="text-sm text-charcoal-muted py-8 text-center">
              No category order data yet.
            </p>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={metrics.categoryStats}
                    dataKey="qty"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    label={({ name }) => name}
                  >
                    {metrics.categoryStats.map((_, idx) => (
                      <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Most Ordered */}
        <div className="bg-white rounded-2xl p-5 border border-forest-100 shadow-card space-y-3">
          <h3 className="font-display text-lg font-bold text-forest-900">
            Most Ordered Items
          </h3>
          {metrics.mostOrdered.length === 0 ? (
            <p className="text-sm text-charcoal-muted py-6">No completed item sales yet.</p>
          ) : (
            <div className="space-y-2.5">
              {metrics.mostOrdered.map((it) => (
                <div
                  key={it.name}
                  className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-cream-50"
                >
                  <span className="font-bold text-charcoal">{it.name}</span>
                  <span className="font-bold text-forest-800">
                    {it.qty} sold · {settings.currencySymbol}
                    {it.revenue}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Least Ordered */}
        <div className="bg-white rounded-2xl p-5 border border-forest-100 shadow-card space-y-3">
          <h3 className="font-display text-lg font-bold text-forest-900">
            Least Ordered Items
          </h3>
          <div className="space-y-2.5">
            {metrics.leastOrdered.map((it) => (
              <div
                key={it.name}
                className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-cream-50"
              >
                <span className="font-semibold text-charcoal">{it.name}</span>
                <span className="text-charcoal-light font-bold">{it.qty} orders</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
