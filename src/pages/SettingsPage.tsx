import React, { useState } from 'react';
import { Bell, Lock, Palette, Save, ShieldCheck } from 'lucide-react';
import { useSparePulse } from '../context/SparePulseContext';
import { MIDC_ZONE_PRESETS } from '../data/seedData';
import { MapPinPicker } from '../components/map/MapPinPicker';
import { ThemeToggle } from '../components/ui/ThemeToggle';
import { VerificationBadge } from '../components/ui/Badges';

export function SettingsPage() {
  const { user, organisation, updateOrganisationSettings, isLiveFirestore } = useSparePulse();

  const [name, setName] = useState(organisation?.name || '');
  const [city, setCity] = useState(organisation?.city || 'Nagpur');
  const [zone, setZone] = useState(organisation?.zone || 'Hingna MIDC');
  const [address, setAddress] = useState(organisation?.address || '');
  const [gstin, setGstin] = useState(organisation?.gstin || '');
  const [lat, setLat] = useState(organisation?.lat ?? MIDC_ZONE_PRESETS[0].lat);
  const [lng, setLng] = useState(organisation?.lng ?? MIDC_ZONE_PRESETS[0].lng);
  const [inApp, setInApp] = useState(organisation?.notifications?.inApp ?? true);
  const [emailNotif, setEmailNotif] = useState(organisation?.notifications?.email ?? true);
  const [whatsapp, setWhatsapp] = useState(organisation?.notifications?.whatsapp ?? true);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateOrganisationSettings({
        name,
        city,
        zone,
        address,
        gstin,
        lat,
        lng,
        notifications: { inApp, email: emailNotif, whatsapp },
      });
    } finally {
      setSaving(false);
    }
  };

  const inputStyle = {
    backgroundColor: 'var(--sp-surface-subtle)',
    borderColor: 'var(--sp-border-strong)',
    color: 'var(--sp-text)',
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight">Settings &amp; Business Profile</h1>
          <p className="text-xs mt-1" style={{ color: 'var(--sp-text-muted)' }}>
            Manage location pin, GSTIN verification status, notifications, and workspace theme.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white cursor-pointer"
          style={{ backgroundColor: 'var(--sp-blue)' }}
        >
          <Save className="w-4 h-4" />
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </div>

      {/* Business Profile */}
      <section className="sp-card rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold flex items-center gap-2">
            <ShieldCheck className="w-4 h-4" style={{ color: 'var(--sp-emerald)' }} />
            Organisation Profile
          </h2>
          {organisation && <VerificationBadge status={organisation.verificationStatus} />}
        </div>

        <div className="grid sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-semibold mb-1">Business Name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm" style={inputStyle} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">GSTIN / Cluster Verification Code</label>
            <input value={gstin} onChange={(e) => setGstin(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm font-mono uppercase" style={inputStyle} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">City</label>
            <input value={city} onChange={(e) => setCity(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm" style={inputStyle} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Industrial Zone</label>
            <input value={zone} onChange={(e) => setZone(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm" style={inputStyle} />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold mb-1">Street / Plot Address</label>
            <input value={address} onChange={(e) => setAddress(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm" style={inputStyle} />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold">Map Pin Location (click or drag marker)</span>
            <span className="font-mono" style={{ color: 'var(--sp-text-muted)' }}>
              {lat.toFixed(5)}, {lng.toFixed(5)}
            </span>
          </div>
          <MapPinPicker lat={lat} lng={lng} onChange={(a, b) => { setLat(a); setLng(b); }} />
        </div>
      </section>

      {/* Theme & Notifications */}
      <div className="grid md:grid-cols-2 gap-5">
        <section className="sp-card rounded-2xl p-5 space-y-3">
          <h2 className="text-sm font-extrabold flex items-center gap-2">
            <Palette className="w-4 h-4" style={{ color: 'var(--sp-blue)' }} />
            Theme Preference
          </h2>
          <p className="text-xs" style={{ color: 'var(--sp-text-muted)' }}>
            Choose Light, Dark, or High-Contrast mode for bright shop floors or night-shift ops.
          </p>
          <ThemeToggle />
        </section>

        <section className="sp-card rounded-2xl p-5 space-y-3">
          <h2 className="text-sm font-extrabold flex items-center gap-2">
            <Bell className="w-4 h-4" style={{ color: 'var(--sp-orange)' }} />
            Notification Channels
          </h2>
          <div className="space-y-2 text-xs">
            <label className="flex items-center gap-2 font-semibold cursor-pointer">
              <input type="checkbox" checked={inApp} onChange={(e) => setInApp(e.target.checked)} className="accent-blue-600" />
              In-App Emergency Alerts
            </label>
            <label className="flex items-center gap-2 font-semibold cursor-pointer">
              <input type="checkbox" checked={emailNotif} onChange={(e) => setEmailNotif(e.target.checked)} className="accent-blue-600" />
              Email Digest &amp; Confirmations
            </label>
            <label className="flex items-center gap-2 font-semibold cursor-pointer">
              <input type="checkbox" checked={whatsapp} onChange={(e) => setWhatsapp(e.target.checked)} className="accent-emerald-600" />
              WhatsApp Direct Handshake Fallback
            </label>
          </div>
        </section>
      </div>

      {/* Security summary */}
      <section className="sp-card rounded-2xl p-5 space-y-2 text-xs">
        <h2 className="text-sm font-extrabold flex items-center gap-2">
          <Lock className="w-4 h-4" style={{ color: 'var(--sp-text)' }} />
          Account Security &amp; Role Scope
        </h2>
        <p style={{ color: 'var(--sp-text-secondary)' }}>
          Signed in as <strong>{user?.email}</strong> · Role locked to{' '}
          <strong className="uppercase">{user?.role}</strong> · Data backend:{' '}
          <strong>{isLiveFirestore ? 'Live Cloud Firestore' : 'Demo Mode (BroadcastChannel Sync)'}</strong>
        </p>
      </section>
    </form>
  );
}
