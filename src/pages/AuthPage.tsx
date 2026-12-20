import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Building2, Factory, KeyRound, Sparkles } from 'lucide-react';
import { useSparePulse } from '../context/SparePulseContext';
import { MIDC_ZONE_PRESETS } from '../data/seedData';
import { SyncStatusDot } from '../components/ui/Badges';
import { ThemeToggle } from '../components/ui/ThemeToggle';
import { SparePulseLogo } from '../components/ui/SparePulseLogo';
import type { OrgType, UserRole } from '../types';

export function AuthPage({ role, initialMode }: { role: UserRole; initialMode: 'login' | 'register' }) {
  const navigate = useNavigate();
  const { loginWithEmail, registerWithEmail, loginDemoRole, connectionState, isDemoSession } =
    useSparePulse();

  const isFactory = role === 'factory';
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [submitting, setSubmitting] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const [businessName, setBusinessName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [city, setCity] = useState('Nagpur');
  const [zoneId, setZoneId] = useState(MIDC_ZONE_PRESETS[0].id);
  const [address, setAddress] = useState('');
  const [pin, setPin] = useState('440016');
  const [gateNotes, setGateNotes] = useState('');
  const [orgType, setOrgType] = useState<OrgType>(isFactory ? 'factory' : 'dealer');
  const [gstin, setGstin] = useState('');

  const accent = isFactory ? 'var(--sp-blue)' : 'var(--sp-emerald)';
  const accentSoft = isFactory ? 'var(--sp-blue-soft)' : 'var(--sp-emerald-soft)';
  const accentText = isFactory ? 'var(--sp-blue-text)' : 'var(--sp-emerald-text)';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrMsg(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await loginWithEmail(email, password, role);
      } else {
        const preset = MIDC_ZONE_PRESETS.find((z) => z.id === zoneId) || MIDC_ZONE_PRESETS[0];
        await registerWithEmail({
          role,
          orgType: isFactory ? 'factory' : orgType,
          businessName,
          displayName,
          email,
          password,
          phone,
          city,
          address: address || preset.label,
          structuredAddress: {
            plotStreet: address || preset.label,
            area: preset.zone,
            city,
            pin: pin.trim(),
            gateNotes: gateNotes.trim(),
          },
          zone: preset.zone,
          gstin,
          lat: preset.lat,
          lng: preset.lng,
        });
      }
      navigate('/overview');
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemo = async () => {
    setErrMsg(null);
    setSubmitting(true);
    try {
      await loginDemoRole(role);
      navigate('/overview');
    } finally {
      setSubmitting(false);
    }
  };

  const inputStyle = {
    backgroundColor: 'var(--sp-surface-subtle)',
    borderColor: 'var(--sp-border-strong)',
    color: 'var(--sp-text)',
  };

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--sp-bg)' }}>
      <header className="h-16 px-4 sm:px-8 flex items-center justify-between border-b" style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-border)' }}>
        <Link to="/" className="inline-flex items-center gap-2.5 text-sm font-bold hover:opacity-85">
          <ArrowLeft className="w-4 h-4" />
          <SparePulseLogo size={32} showText subtitle="" />
        </Link>
        <div className="flex items-center gap-2.5">
          <SyncStatusDot state={connectionState} isDemo={isDemoSession} />
          <ThemeToggle compact />
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-lg space-y-4">
          <div className="sp-card rounded-2xl overflow-hidden">
            <div className="px-6 py-5 border-b" style={{ backgroundColor: accentSoft, borderColor: 'var(--sp-border)' }}>
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider mb-1.5" style={{ color: accentText }}>
                {isFactory ? <Factory className="w-4 h-4" /> : <Building2 className="w-4 h-4" />}
                <span>{isFactory ? 'Factory / Manufacturing Unit' : 'Supplier, Dealer & Repair Shop'}</span>
              </div>
              <h1 className="text-xl font-extrabold">
                {mode === 'login' ? 'Sign In to Workspace' : 'Register Your Business'}
              </h1>
              <p className="text-xs mt-1" style={{ color: 'var(--sp-text-secondary)' }}>
                Route-isolated {isFactory ? 'buyer' : 'seller'} portal · Verification status tracked in Firestore
              </p>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 rounded-lg p-1 border" style={{ backgroundColor: 'var(--sp-surface-subtle)', borderColor: 'var(--sp-border)' }}>
                <Link
                  to={`/login/${role}`}
                  onClick={() => { setMode('login'); setErrMsg(null); }}
                  className="py-1.5 rounded-md text-xs font-bold text-center"
                  style={{
                    backgroundColor: mode === 'login' ? 'var(--sp-surface)' : 'transparent',
                    color: mode === 'login' ? 'var(--sp-text)' : 'var(--sp-text-muted)',
                  }}
                >
                  Login
                </Link>
                <Link
                  to={`/register/${role}`}
                  onClick={() => { setMode('register'); setErrMsg(null); }}
                  className="py-1.5 rounded-md text-xs font-bold text-center"
                  style={{
                    backgroundColor: mode === 'register' ? 'var(--sp-surface)' : 'transparent',
                    color: mode === 'register' ? 'var(--sp-text)' : 'var(--sp-text-muted)',
                  }}
                >
                  Register
                </Link>
              </div>

              {errMsg && (
                <div role="alert" className="rounded-xl border p-3 flex items-start gap-2 text-xs" style={{ backgroundColor: 'var(--sp-urgent-soft)', borderColor: 'var(--sp-urgent)', color: 'var(--sp-urgent-text)' }}>
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errMsg}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-3">
                {mode === 'register' && (
                  <>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold mb-1">Business Name *</label>
                        <input required value={businessName} onChange={(e) => setBusinessName(e.target.value)} placeholder="e.g. Nagpur Precision" className="w-full rounded-lg border px-3 py-2 text-sm" style={inputStyle} />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Contact Person *</label>
                        <input required value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Full name" className="w-full rounded-lg border px-3 py-2 text-sm" style={inputStyle} />
                      </div>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold mb-1">Phone Number *</label>
                        <input required type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98XXX XXXXX" className="w-full rounded-lg border px-3 py-2 text-sm" style={inputStyle} />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">City *</label>
                        <input required value={city} onChange={(e) => setCity(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm" style={inputStyle} />
                      </div>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold mb-1">Industrial Area Preset</label>
                        <select value={zoneId} onChange={(e) => setZoneId(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm" style={inputStyle}>
                          {MIDC_ZONE_PRESETS.map((z) => <option key={z.id} value={z.id}>{z.label}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Business Type</label>
                        {isFactory ? (
                          <input disabled value="Factory / Manufacturing Unit" className="w-full rounded-lg border px-3 py-2 text-sm opacity-75" style={inputStyle} />
                        ) : (
                          <select value={orgType} onChange={(e) => setOrgType(e.target.value as OrgType)} className="w-full rounded-lg border px-3 py-2 text-sm" style={inputStyle}>
                            <option value="dealer">Industrial Dealer / Mill Store</option>
                            <option value="repair_shop">Repair Shop / Rewinder</option>
                          </select>
                        )}
                      </div>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold mb-1">Plot / Street Address</label>
                        <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Plot F-22, Industrial Rd" className="w-full rounded-lg border px-3 py-2 text-sm" style={inputStyle} />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">PIN Code</label>
                        <input value={pin} onChange={(e) => setPin(e.target.value)} placeholder="440016" className="w-full rounded-lg border px-3 py-2 text-sm font-mono" style={inputStyle} />
                      </div>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold mb-1">Gate / Dock Notes (optional)</label>
                        <input value={gateNotes} onChange={(e) => setGateNotes(e.target.value)} placeholder="e.g. Gate 2 security desk" className="w-full rounded-lg border px-3 py-2 text-sm" style={inputStyle} />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">GSTIN / Cluster Code (optional)</label>
                        <input value={gstin} onChange={(e) => setGstin(e.target.value)} placeholder="27AAACN..." className="w-full rounded-lg border px-3 py-2 text-sm font-mono uppercase" style={inputStyle} />
                      </div>
                    </div>
                  </>
                )}

                <div className={mode === 'register' ? 'grid sm:grid-cols-2 gap-3' : 'space-y-3'}>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Business Email *</label>
                    <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.in" className="w-full rounded-lg border px-3 py-2 text-sm" style={inputStyle} />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Password *</label>
                    <input required minLength={6} type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Min 6 chars" className="w-full rounded-lg border px-3 py-2 text-sm" style={inputStyle} />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-lg px-4 py-2.5 text-sm font-bold text-white flex items-center justify-center gap-2 cursor-pointer hover:opacity-95 disabled:opacity-60"
                  style={{ backgroundColor: accent }}
                >
                  <KeyRound className="w-4 h-4" />
                  {submitting ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Business Account'}
                </button>
              </form>

              <div className="pt-3 border-t" style={{ borderColor: 'var(--sp-border)' }}>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleDemo}
                  className="w-full rounded-lg border px-4 py-2.5 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer hover:opacity-90"
                  style={{ borderColor: accent, backgroundColor: accentSoft, color: accentText }}
                >
                  <Sparkles className="w-4 h-4" />
                  Enter Demo {isFactory ? 'Factory (Nagpur Precision Gears)' : 'Supplier (Vidarbha Bearings)'}
                </button>
              </div>
            </div>
          </div>

          <p className="text-center text-xs" style={{ color: 'var(--sp-text-muted)' }}>
            Looking for the other portal?{' '}
            <Link to={`/login/${isFactory ? 'supplier' : 'factory'}`} className="font-bold underline" style={{ color: 'var(--sp-blue-text)' }}>
              Go to {isFactory ? 'Supplier / Dealer' : 'Factory Buyer'} Login
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
