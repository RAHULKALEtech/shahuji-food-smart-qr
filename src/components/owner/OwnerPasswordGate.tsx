import React, { useState } from 'react';
import { AlertCircle, Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { BrandLogo } from '../common/BrandLogo';

const OWNER_PASSWORD = import.meta.env.VITE_OWNER_PASSWORD || 'shahuji55555';
export const OWNER_SESSION_KEY = 'shahuji_owner_unlocked_v1';

interface OwnerPasswordGateProps {
  children: (lockDashboard: () => void) => React.ReactNode;
  onBackToMenu: () => void;
}

export const OwnerPasswordGate: React.FC<OwnerPasswordGateProps> = ({
  children,
  onBackToMenu,
}) => {
  const [unlocked, setUnlocked] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(OWNER_SESSION_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (password === OWNER_PASSWORD) {
      setError(null);
      setPassword('');
      try {
        sessionStorage.setItem(OWNER_SESSION_KEY, '1');
      } catch {
        // Ignore storage restrictions
      }
      setUnlocked(true);
      return;
    }
    setError('Incorrect owner password. Access denied.');
  };

  const handleLock = () => {
    try {
      sessionStorage.removeItem(OWNER_SESSION_KEY);
    } catch {
      // Ignore
    }
    setUnlocked(false);
    setPassword('');
    setError(null);
  };

  if (unlocked) {
    return <>{children(handleLock)}</>;
  }

  return (
    <div className="min-h-screen bg-cream-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-elevated border border-forest-100 overflow-hidden">
        <div className="bg-forest-800 text-cream-100 px-6 py-7 text-center space-y-2">
          <div className="flex justify-center">
            <BrandLogo size="lg" light />
          </div>
          <h1 className="font-display text-2xl font-extrabold tracking-wide">
            SHAHUJI FOOD
          </h1>
          <p className="text-xs font-semibold uppercase tracking-widest text-gold">
            Owner Dashboard Access
          </p>
        </div>

        <form onSubmit={handleUnlock} className="p-6 sm:p-7 space-y-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-charcoal-muted bg-forest-50 border border-forest-100 rounded-xl p-3">
            <ShieldCheck className="w-4 h-4 text-forest-700 shrink-0" />
            <span>
              Restricted to restaurant owner. Enter owner password to manage menu, QR tables, orders &amp; analytics.
            </span>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="owner-password"
              className="block text-xs font-bold text-charcoal mb-1.5"
            >
              Owner Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-charcoal-light absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="owner-password"
                type={showPassword ? 'text' : 'password'}
                required
                autoFocus
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter owner password"
                className="w-full pl-10 pr-11 py-3 rounded-xl border border-cream-300 bg-cream-50 text-sm font-medium focus:border-forest-700 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-charcoal-light hover:text-charcoal"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3.5 px-4 rounded-xl bg-forest-800 hover:bg-forest-900 text-cream-100 font-bold text-sm shadow-sm transition-all"
          >
            Unlock Owner Dashboard
          </button>

          <button
            type="button"
            onClick={onBackToMenu}
            className="w-full py-2.5 px-4 rounded-xl border border-forest-200 text-forest-800 hover:bg-forest-50 font-semibold text-xs transition-all"
          >
            Return to Customer Menu
          </button>
        </form>
      </div>
    </div>
  );
};
