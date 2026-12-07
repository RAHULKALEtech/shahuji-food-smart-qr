import React, { useEffect, useState } from 'react';
import { ensureDatabaseSeeded } from './db/shahujiDb';
import { CustomerView } from './components/customer/CustomerView';
import { OwnerDashboard } from './components/owner/OwnerDashboard';
import { BrandLogo } from './components/common/BrandLogo';

function parseRouteFromLocation(): {
  interfaceMode: 'customer' | 'owner';
  qrToken: string | null;
} {
  if (typeof window === 'undefined') {
    return { interfaceMode: 'customer', qrToken: null };
  }
  const url = new URL(window.location.href);
  const viewParam = url.searchParams.get('view');
  const qrParam = url.searchParams.get('qr');
  const isOwnerPath =
    url.pathname.toLowerCase().startsWith('/owner') || viewParam === 'owner';

  return {
    interfaceMode: isOwnerPath ? 'owner' : 'customer',
    qrToken: qrParam ? qrParam.trim() : null,
  };
}

export function App() {
  const [dbReady, setDbReady] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);
  const [route, setRoute] = useState(parseRouteFromLocation);

  useEffect(() => {
    ensureDatabaseSeeded()
      .then(() => setDbReady(true))
      .catch((err) => {
        setDbError(
          err instanceof Error
            ? err.message
            : 'Unable to initialize IndexedDB storage.'
        );
      });
  }, []);

  useEffect(() => {
    const onPopState = () => setRoute(parseRouteFromLocation());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateToOwner = () => {
    const url = new URL(window.location.href);
    url.pathname = '/owner';
    url.searchParams.delete('qr');
    url.searchParams.delete('view');
    window.history.pushState({}, '', url.toString());
    setRoute({ interfaceMode: 'owner', qrToken: null });
  };

  const navigateToCustomer = (qrToken?: string) => {
    const url = new URL(window.location.href);
    url.pathname = '/';
    url.searchParams.delete('view');
    if (qrToken) {
      url.searchParams.set('qr', qrToken);
    } else {
      url.searchParams.delete('qr');
    }
    window.history.pushState({}, '', url.toString());
    setRoute({ interfaceMode: 'customer', qrToken: qrToken || null });
  };

  if (dbError) {
    return (
      <div className="min-h-screen bg-cream-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-3xl p-6 border border-red-200 shadow-card text-center space-y-3">
          <h1 className="font-display text-xl font-bold text-red-800">
            Local Storage Initialization Error
          </h1>
          <p className="text-sm text-charcoal-muted">{dbError}</p>
        </div>
      </div>
    );
  }

  if (!dbReady) {
    return (
      <div className="min-h-screen bg-cream-100 flex flex-col items-center justify-center p-6 gap-3">
        <BrandLogo size="lg" />
        <div className="font-display text-xl font-extrabold text-forest-900">
          SHAHUJI FOOD
        </div>
        <p className="text-xs text-charcoal-light">
          Loading menu &amp; table records from IndexedDB...
        </p>
      </div>
    );
  }

  if (route.interfaceMode === 'owner') {
    return (
      <OwnerDashboard
        onSwitchToCustomer={() => navigateToCustomer()}
        onSimulateScanQr={(qrToken) => navigateToCustomer(qrToken)}
      />
    );
  }

  return (
    <CustomerView
      qrTokenFromUrl={route.qrToken}
      onSwitchToOwner={navigateToOwner}
      onSelectQrToken={(qrToken) => navigateToCustomer(qrToken || undefined)}
    />
  );
}

export default App;
