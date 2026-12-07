import React, { useEffect, useState } from 'react';
import { CheckCircle2, ImagePlus, Lock, Save, ShieldCheck } from 'lucide-react';
import { FIXED_WHATSAPP_NUMBER } from '../../data/shahujiMenuSeed';
import { db, saveImageBlob } from '../../db/shahujiDb';
import { broadcastSyncEvent } from '../../services/realtimeSync';
import { pushSettingsToBackend } from '../../services/backendSync';
import { RestaurantSettings } from '../../types/restaurant';
import { BrandLogo } from '../common/BrandLogo';

interface SettingsTabProps {
  settings: RestaurantSettings;
}

export const SettingsTab: React.FC<SettingsTabProps> = ({ settings }) => {
  const [name, setName] = useState(settings.name);
  const [tagline, setTagline] = useState(settings.tagline);
  const [address, setAddress] = useState(settings.address);
  const [contactPhone, setContactPhone] = useState(settings.contactPhone);
  const [taxPercent, setTaxPercent] = useState(settings.taxPercent);
  const [taxLabel, setTaxLabel] = useState(settings.taxLabel);
  const [enableWhatsApp, setEnableWhatsApp] = useState(
    settings.enableWhatsAppNotifications
  );
  const [enableSound, setEnableSound] = useState(settings.enableSoundAlerts);
  const [showUnavailable, setShowUnavailable] = useState(
    settings.showUnavailableItems
  );
  const [logoBlobId, setLogoBlobId] = useState(settings.logoBlobId);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setName(settings.name);
    setTagline(settings.tagline);
    setAddress(settings.address);
    setContactPhone(settings.contactPhone);
    setTaxPercent(settings.taxPercent);
    setTaxLabel(settings.taxLabel);
    setEnableWhatsApp(settings.enableWhatsAppNotifications);
    setEnableSound(settings.enableSoundAlerts);
    setShowUnavailable(settings.showUnavailableItems);
    setLogoBlobId(settings.logoBlobId);
  }, [settings]);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const id = await saveImageBlob(file);
      setLogoBlobId(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload logo.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedNotice(null);

    const updated: RestaurantSettings = {
      ...settings,
      id: 'primary',
      name: name.trim() || 'SHAHUJI FOOD',
      tagline: tagline.trim(),
      address: address.trim(),
      contactPhone: contactPhone.trim(),
      fixedWhatsAppNumber: FIXED_WHATSAPP_NUMBER,
      taxPercent: Math.min(30, Math.max(0, Number(taxPercent) || 0)),
      taxLabel: taxLabel.trim() || 'GST',
      currencySymbol: '₹',
      enableWhatsAppNotifications: enableWhatsApp,
      enableSoundAlerts: enableSound,
      showUnavailableItems: showUnavailable,
      logoBlobId,
      updatedAt: Date.now(),
    };

    await db.settings.put(updated);
    pushSettingsToBackend();
    broadcastSyncEvent({ type: 'MENU_UPDATED' });
    setSavedNotice('Settings saved permanently to IndexedDB.');
  };

  return (
    <form onSubmit={handleSave} className="space-y-5 max-w-3xl">
      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-semibold">
          {error}
        </div>
      )}
      {savedNotice && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          {savedNotice}
        </div>
      )}

      {/* Restaurant Profile */}
      <div className="bg-white rounded-2xl p-5 border border-forest-100 shadow-card space-y-4">
        <h3 className="font-display text-lg font-bold text-forest-900">
          Restaurant Branding &amp; Profile
        </h3>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-3.5 rounded-2xl bg-cream-50 border border-cream-200">
          <div className="flex items-center gap-3">
            <BrandLogo logoBlobId={logoBlobId} size="lg" />
            <div>
              <div className="text-sm font-bold text-charcoal">Restaurant Logo</div>
              <div className="text-xs text-charcoal-light">
                Stored permanently in IndexedDB Blob storage
              </div>
            </div>
          </div>
          <label className="cursor-pointer px-4 py-2 rounded-xl bg-forest-800 text-cream-100 text-xs font-bold inline-flex items-center gap-1.5 self-start sm:self-center">
            <ImagePlus className="w-4 h-4" />
            Upload Logo
            <input
              type="file"
              accept="image/*"
              onChange={handleLogoUpload}
              className="hidden"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-bold text-charcoal mb-1">
              Restaurant Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-cream-300 bg-cream-50 px-3.5 py-2.5 text-sm focus:border-forest-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-charcoal mb-1">
              Contact Phone
            </label>
            <input
              type="text"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              className="w-full rounded-xl border border-cream-300 bg-cream-50 px-3.5 py-2.5 text-sm focus:border-forest-600 focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-charcoal mb-1">
              Tagline
            </label>
            <input
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="w-full rounded-xl border border-cream-300 bg-cream-50 px-3.5 py-2.5 text-sm focus:border-forest-600 focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-charcoal mb-1">
              Restaurant Address
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full rounded-xl border border-cream-300 bg-cream-50 px-3.5 py-2.5 text-sm focus:border-forest-600 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Tax, Currency & Fixed WhatsApp */}
      <div className="bg-white rounded-2xl p-5 border border-forest-100 shadow-card space-y-4">
        <h3 className="font-display text-lg font-bold text-forest-900">
          Billing, Currency &amp; Notification Settings
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div>
            <label className="block text-xs font-bold text-charcoal mb-1">
              Currency
            </label>
            <input
              type="text"
              readOnly
              value="INR (₹)"
              className="w-full rounded-xl border border-cream-300 bg-stone-100 px-3.5 py-2.5 text-sm font-bold text-charcoal-muted cursor-not-allowed"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-charcoal mb-1">
              Tax Label
            </label>
            <input
              type="text"
              value={taxLabel}
              onChange={(e) => setTaxLabel(e.target.value)}
              className="w-full rounded-xl border border-cream-300 bg-cream-50 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-charcoal mb-1">
              Tax Rate (%)
            </label>
            <input
              type="number"
              min={0}
              max={30}
              step={0.5}
              value={taxPercent}
              onChange={(e) => setTaxPercent(Number(e.target.value))}
              className="w-full rounded-xl border border-cream-300 bg-cream-50 px-3.5 py-2.5 text-sm font-bold"
            />
          </div>
        </div>

        {/* Fixed Non-Editable WhatsApp */}
        <div className="p-3.5 rounded-xl bg-forest-50 border border-forest-200 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-forest-900 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" />
              Fixed WhatsApp Alert Number (Non-Editable)
            </div>
            <div className="text-sm font-extrabold text-forest-800 mt-0.5">
              {FIXED_WHATSAPP_NUMBER}
            </div>
          </div>
          <span className="text-[11px] font-bold text-forest-700 bg-white px-2.5 py-1 rounded-full border border-forest-200">
            Locked
          </span>
        </div>

        <div className="space-y-2.5 pt-1 text-sm">
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={enableWhatsApp}
              onChange={(e) => setEnableWhatsApp(e.target.checked)}
              className="rounded text-forest-700"
            />
            <span className="font-medium text-charcoal">
              Enable automatic WhatsApp notifications for orders &amp; assistance requests
            </span>
          </label>
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={enableSound}
              onChange={(e) => setEnableSound(e.target.checked)}
              className="rounded text-forest-700"
            />
            <span className="font-medium text-charcoal">
              Play dashboard chime alert on incoming orders &amp; assistance requests
            </span>
          </label>
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={showUnavailable}
              onChange={(e) => setShowUnavailable(e.target.checked)}
              className="rounded text-forest-700"
            />
            <span className="font-medium text-charcoal">
              Display &quot;Currently Unavailable&quot; dishes on customer menu (ordering disabled)
            </span>
          </label>
        </div>
      </div>

      {/* Security Note */}
      <div className="bg-amber-50 rounded-2xl p-4 border border-amber-200 text-xs text-amber-950 flex items-start gap-2.5">
        <ShieldCheck className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
        <div>
          <strong>Owner Access Note:</strong> Customers on the QR menu have zero visibility or access to the Owner Dashboard. Only the <code className="bg-white/70 px-1 rounded">/owner</code> route accesses this dashboard and is protected by the owner password (configure <code className="bg-white/70 px-1 rounded">VITE_OWNER_PASSWORD</code> or network allowlisting in production).
        </div>
      </div>

      <button
        type="submit"
        className="px-6 py-3 rounded-xl bg-forest-800 hover:bg-forest-900 text-cream-100 text-sm font-bold inline-flex items-center gap-2 shadow-sm"
      >
        <Save className="w-4 h-4 text-gold" />
        Save Restaurant Settings
      </button>
    </form>
  );
};
