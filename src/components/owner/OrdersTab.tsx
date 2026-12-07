import React, { useMemo, useState } from 'react';
import { Clock, Search } from 'lucide-react';
import { updateOrderStatus } from '../../services/orderService';
import {
  DiningTable,
  Order,
  OrderStatus,
  RestaurantSettings,
} from '../../types/restaurant';

interface OrdersTabProps {
  mode: 'live' | 'history';
  orders: Order[];
  tables: DiningTable[];
  settings: RestaurantSettings;
}

const ALL_STATUSES: OrderStatus[] = [
  'Pending',
  'Accepted',
  'Preparing',
  'Ready',
  'Served',
  'Rejected',
];

const STATUS_BADGE: Record<OrderStatus, string> = {
  Pending: 'bg-amber-100 text-amber-900 border-amber-200',
  Accepted: 'bg-sky-100 text-sky-900 border-sky-200',
  Preparing: 'bg-orange-100 text-orange-900 border-orange-200',
  Ready: 'bg-emerald-100 text-emerald-900 border-emerald-200',
  Served: 'bg-forest-100 text-forest-900 border-forest-200',
  Rejected: 'bg-red-100 text-red-900 border-red-200',
};

export const OrdersTab: React.FC<OrdersTabProps> = ({
  mode,
  orders,
  tables,
  settings,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [tableFilter, setTableFilter] = useState<string>('all');

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...orders]
      .sort((a, b) => b.createdAt - a.createdAt)
      .filter((o) => {
        if (mode === 'live' && (o.status === 'Served' || o.status === 'Rejected')) {
          return false;
        }
        if (statusFilter !== 'all' && o.status !== statusFilter) return false;
        if (tableFilter !== 'all' && o.tableNumber !== tableFilter) return false;
        if (q) {
          const matchesId = o.id.toLowerCase().includes(q);
          const matchesTable = o.tableNumber.toLowerCase().includes(q);
          const matchesItems = o.items.some((i) => i.name.toLowerCase().includes(q));
          if (!matchesId && !matchesTable && !matchesItems) return false;
        }
        return true;
      });
  }, [orders, mode, search, statusFilter, tableFilter]);

  const sortedTableNums = useMemo(
    () =>
      Array.from(
        new Set([
          ...tables.map((t) => t.tableNumber),
          ...orders.map((o) => o.tableNumber),
        ])
      ).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })),
    [tables, orders]
  );

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="bg-white rounded-2xl p-4 border border-forest-100 shadow-card flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-charcoal-light absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Order ID (SD1001), Table No, or Dish..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-cream-300 bg-cream-50 text-sm focus:border-forest-600 focus:outline-none"
          />
        </div>
        <select
          value={tableFilter}
          onChange={(e) => setTableFilter(e.target.value)}
          className="px-3.5 py-2.5 rounded-xl border border-cream-300 bg-cream-50 text-sm font-semibold"
        >
          <option value="all">All Tables</option>
          {sortedTableNums.map((num) => (
            <option key={num} value={num}>
              Table {num}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3.5 py-2.5 rounded-xl border border-cream-300 bg-cream-50 text-sm font-semibold"
        >
          <option value="all">All Statuses</option>
          {ALL_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </div>

      {/* Orders Grid */}
      {filteredOrders.length === 0 ? (
        <div className="bg-white rounded-2xl p-10 text-center border border-forest-100 text-sm text-charcoal-muted">
          {mode === 'live'
            ? 'No active live orders right now.'
            : 'No orders found matching your filters.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredOrders.map((order) => (
            <div
              key={order.id}
              className="bg-white rounded-2xl p-4 sm:p-5 border border-forest-100 shadow-card flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-display text-lg font-extrabold text-charcoal">
                        #{order.id}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-forest-800 text-cream-100 text-xs font-bold">
                        Table {order.tableNumber}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 text-xs text-charcoal-light">
                      <Clock className="w-3.5 h-3.5" />
                      {new Date(order.createdAt).toLocaleString('en-IN', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </div>
                  </div>

                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold border ${STATUS_BADGE[order.status]}`}
                  >
                    {order.status}
                  </span>
                </div>

                {/* Items */}
                <div className="bg-cream-50 rounded-xl p-3 border border-cream-200 space-y-1.5 text-xs sm:text-sm">
                  {order.items.map((it, idx) => (
                    <div key={idx} className="flex justify-between gap-2">
                      <span className="text-charcoal font-medium">
                        <strong className="text-forest-900">{it.quantity} ×</strong>{' '}
                        {it.name}{' '}
                        {it.portion !== 'Regular' && (
                          <span className="text-xs text-charcoal-light">
                            ({it.portion})
                          </span>
                        )}
                        <span className="text-xs text-charcoal-light ml-1.5">
                          @{settings.currencySymbol}
                          {it.unitPrice}
                        </span>
                      </span>
                      <span className="font-bold text-charcoal shrink-0">
                        {settings.currencySymbol}
                        {it.lineTotal}
                      </span>
                    </div>
                  ))}

                  {order.notes && (
                    <div className="pt-1.5 mt-1.5 border-t border-cream-300 text-xs text-amber-900 bg-amber-50/70 p-2 rounded-lg">
                      <strong>Kitchen Note:</strong> {order.notes}
                    </div>
                  )}

                  <div className="pt-2 mt-1.5 border-t border-dashed border-cream-300 flex justify-between items-center font-extrabold text-forest-900">
                    <span>Total Amount</span>
                    <span className="text-base">
                      {settings.currencySymbol}
                      {order.finalAmount}
                    </span>
                  </div>
                </div>
              </div>

              {/* Status Transition Buttons */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {ALL_STATUSES.map((st) => {
                  const active = order.status === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      disabled={active}
                      onClick={() => updateOrderStatus(order.id, st)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                        active
                          ? 'bg-forest-800 text-cream-100 cursor-default'
                          : st === 'Rejected'
                          ? 'bg-red-50 text-red-700 hover:bg-red-100'
                          : 'bg-cream-100 text-charcoal hover:bg-forest-50 border border-cream-300'
                      }`}
                    >
                      {st}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
