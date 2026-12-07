import React, { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BarChart3,
  BellRing,
  ClipboardList,
  DatabaseBackup,
  ExternalLink,
  History,
  LayoutDashboard,
  Lock,
  Menu,
  MessageCircle,
  QrCode,
  Settings,
  Table2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { db } from '../../db/shahujiDb';
import { DEFAULT_SETTINGS } from '../../data/shahujiMenuSeed';
import { playAlertChime, subscribeSyncEvents } from '../../services/realtimeSync';
import { useBackendSyncState } from '../../services/backendSync';
import { BrandLogo } from '../common/BrandLogo';
import { OverviewTab } from './OverviewTab';
import { MenuManagementTab } from './MenuManagementTab';
import { TableManagementTab } from './TableManagementTab';
import { QrManagementTab } from './QrManagementTab';
import { OrdersTab } from './OrdersTab';
import { CustomerRequestsTab } from './CustomerRequestsTab';
import { AnalyticsTab } from './AnalyticsTab';
import { WhatsAppTab } from './WhatsAppTab';
import { SettingsTab } from './SettingsTab';
import { BackupRestoreTab } from './BackupRestoreTab';

interface OwnerDashboardProps {
  onSimulateScanQr: (qrToken: string) => void;
  onLockDashboard: () => void;
}

export type OwnerTabId =
  | 'overview'
  | 'menu'
  | 'tables'
  | 'qr'
  | 'live-orders'
  | 'requests'
  | 'orders'
  | 'analytics'
  | 'whatsapp'
  | 'settings'
  | 'backup';

export const OwnerDashboard: React.FC<OwnerDashboardProps> = ({
  onSimulateScanQr,
  onLockDashboard,
}) => {
  const [activeTab, setActiveTab] = useState<OwnerTabId>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const syncState = useBackendSyncState();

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
  const orders = useLiveQuery(() => db.orders.toArray(), [], []);
  const requests = useLiveQuery(() => db.assistanceRequests.toArray(), [], []);
  const logs = useLiveQuery(() => db.notificationLogs.toArray(), [], []);

  useEffect(() => {
    return subscribeSyncEvents((event) => {
      if (
        (event.type === 'ORDER_CREATED' || event.type === 'ASSISTANCE_CREATED') &&
        settings.enableSoundAlerts
      ) {
        playAlertChime();
      }
    });
  }, [settings.enableSoundAlerts]);

  const liveOrdersCount = orders.filter(
    (o) => o.status !== 'Served' && o.status !== 'Rejected'
  ).length;
  const pendingRequestsCount = requests.filter(
    (r) => r.status !== 'Completed'
  ).length;

  const navItems: Array<{
    id: OwnerTabId;
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'menu', label: 'Menu Management', icon: UtensilsCrossed },
    { id: 'tables', label: 'Table Management', icon: Table2 },
    { id: 'qr', label: 'QR Code Management', icon: QrCode },
    { id: 'live-orders', label: 'Live Orders', icon: ClipboardList, badge: liveOrdersCount },
    { id: 'requests', label: 'Customer Requests', icon: BellRing, badge: pendingRequestsCount },
    { id: 'orders', label: 'Order History', icon: History },
    { id: 'analytics', label: 'Sales Analytics', icon: BarChart3 },
    { id: 'whatsapp', label: 'WhatsApp Notifications', icon: MessageCircle },
    { id: 'settings', label: 'Settings', icon: Settings },
    { id: 'backup', label: 'Data Backup & Restore', icon: DatabaseBackup },
  ];

  const activeNavLabel =
    navItems.find((n) => n.id === activeTab)?.label ?? 'Owner Dashboard';

  const selectTab = (id: OwnerTabId) => {
    setActiveTab(id);
    setMobileNavOpen(false);
  };

  const firstActiveTable = tables.find((t) => t.active);

  const SidebarContent = (
    <div className="flex flex-col h-full bg-forest-900 text-cream-100">
      <div className="p-4 border-b border-forest-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <BrandLogo logoBlobId={settings.logoBlobId} size="sm" light />
          <div className="min-w-0">
            <div className="font-display font-extrabold text-sm tracking-wide truncate">
              {settings.name}
            </div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-gold">
              Owner Dashboard
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden p-1.5 rounded-lg hover:bg-forest-800"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => selectTab(item.id)}
              className={`w-full px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-between gap-2 transition-all ${
                active
                  ? 'bg-cream-100 text-forest-900 shadow-sm font-bold'
                  : 'text-forest-100 hover:bg-forest-800'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-forest-800' : 'text-gold'}`} />
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge && item.badge > 0 ? (
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${
                    active
                      ? 'bg-forest-800 text-cream-100'
                      : 'bg-gold text-forest-950'
                  }`}
                >
                  {item.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-forest-800 space-y-2">
        <button
          type="button"
          onClick={() => {
            if (firstActiveTable) {
              onSimulateScanQr(firstActiveTable.qrToken);
            } else {
              selectTab('qr');
            }
          }}
          className="w-full py-2.5 px-3 rounded-xl bg-forest-800 hover:bg-forest-700 text-cream-100 text-xs font-bold flex items-center justify-center gap-2 transition-colors"
        >
          <ExternalLink className="w-4 h-4 text-gold" />
          {firstActiveTable
            ? `Preview QR (Table ${firstActiveTable.tableNumber})`
            : 'Create & Preview Table QR'}
        </button>
        <button
          type="button"
          onClick={onLockDashboard}
          className="w-full py-2 px-3 rounded-xl border border-forest-700 hover:bg-forest-800 text-forest-200 text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
        >
          <Lock className="w-3.5 h-3.5" />
          Lock Owner Dashboard
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-cream-100 flex">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Collapsible Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-charcoal/60"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full shadow-2xl">
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Panel */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-forest-100 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open owner navigation"
              className="lg:hidden p-2 rounded-xl bg-forest-50 text-forest-800 hover:bg-forest-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-xl font-extrabold text-forest-900 truncate">
                {activeNavLabel}
              </h1>
              <p className="text-[11px] text-charcoal-light hidden sm:block">
                SHAHUJI FOOD · Direct Management Console · IndexedDB Persistent Storage
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              title={
                syncState === 'connected'
                  ? 'Connected to self-hosted backend for phone-to-laptop live sync'
                  : 'Browser-only mode: orders on another phone need the self-hosted server running'
              }
              className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                syncState === 'connected'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-amber-50 text-amber-900 border-amber-200'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  syncState === 'connected' ? 'bg-emerald-600' : 'bg-amber-500'
                }`}
              />
              {syncState === 'connected' ? 'Multi-Device Live' : 'Single-Device Mode'}
            </span>
            {liveOrdersCount > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab('live-orders')}
                className="px-2.5 py-1.5 rounded-full bg-amber-100 text-amber-900 text-xs font-extrabold"
              >
                {liveOrdersCount} Live Order{liveOrdersCount > 1 ? 's' : ''}
              </button>
            )}
            <button
              type="button"
              onClick={onLockDashboard}
              title="Lock Owner Dashboard"
              className="px-3 py-1.5 rounded-xl border border-forest-200 text-forest-800 hover:bg-forest-50 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Lock</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (firstActiveTable) {
                  onSimulateScanQr(firstActiveTable.qrToken);
                } else {
                  setActiveTab('qr');
                }
              }}
              className="lg:hidden px-3 py-1.5 rounded-xl bg-forest-800 text-cream-100 text-xs font-bold"
            >
              Preview QR
            </button>
          </div>
        </header>

        {/* Active View */}
        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {activeTab === 'overview' && (
            <OverviewTab
              settings={settings}
              orders={orders}
              menuItems={menuItems}
              tables={tables}
              requests={requests}
              onNavigate={(tab) => setActiveTab(tab as OwnerTabId)}
            />
          )}
          {activeTab === 'menu' && (
            <MenuManagementTab
              categories={categories}
              menuItems={menuItems}
              settings={settings}
            />
          )}
          {activeTab === 'tables' && (
            <TableManagementTab
              tables={tables}
              onOpenQrTab={() => setActiveTab('qr')}
            />
          )}
          {activeTab === 'qr' && (
            <QrManagementTab
              tables={tables}
              settings={settings}
              onSimulateScanQr={onSimulateScanQr}
            />
          )}
          {activeTab === 'live-orders' && (
            <OrdersTab
              mode="live"
              orders={orders}
              tables={tables}
              settings={settings}
            />
          )}
          {activeTab === 'requests' && <CustomerRequestsTab requests={requests} />}
          {activeTab === 'orders' && (
            <OrdersTab
              mode="history"
              orders={orders}
              tables={tables}
              settings={settings}
            />
          )}
          {activeTab === 'analytics' && (
            <AnalyticsTab
              orders={orders}
              menuItems={menuItems}
              categories={categories}
              settings={settings}
            />
          )}
          {activeTab === 'whatsapp' && <WhatsAppTab logs={logs} />}
          {activeTab === 'settings' && <SettingsTab settings={settings} />}
          {activeTab === 'backup' && <BackupRestoreTab />}
        </main>
      </div>
    </div>
  );
};
