import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { BookMarked, Save, ShieldCheck, Printer, Tag, Copy, Check, ShoppingBag, Lock } from 'lucide-react';
import { api, setSessionToken } from '../lib/api';

export default function ProfileView({
  user,
  profile,
  privateProfile,
  coupon,
  activeLoansCount,
  unpaidFines,
  maxActiveLoans = 5,
  onSignIn,
  onSaveProfile,
  onOpenCart,
  onNotify,
}) {
  const [form, setForm] = useState({
    displayName: '',
    phone: '',
    address: '',
  });
  const [saving, setSaving] = useState(false);
  const [cardQr, setCardQr] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '' });
  const [pwdSaving, setPwdSaving] = useState(false);
  const [phoneError, setPhoneError] = useState('');

  const cardCode = privateProfile?.membershipCode || 'LV-NEW';
  const couponCode = coupon?.code || 'WELCOME10';
  const couponBalance = Math.max(0, Number(coupon?.balance ?? 10));
  const couponUsed = Math.max(0, Number(coupon?.usedAmount ?? 0));

  useEffect(() => {
    setForm({
      displayName: profile?.displayName || user?.displayName || '',
      phone: privateProfile?.phone || '',
      address: privateProfile?.address || '',
    });
    setPhoneError('');
  }, [profile, privateProfile, user]);

  useEffect(() => {
    if (!user || !cardCode) return;
    let active = true;
    QRCode.toDataURL(cardCode, {
      width: 140,
      margin: 1,
      color: { dark: '#1a2420', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setCardQr(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user, cardCode]);

  if (!user) {
    return (
      <div className="empty-state">
        <div className="empty-icon"><BookMarked size={24} /></div>
        <h3>Your Digital Library Card</h3>
        <p>Sign In to receive your scannable QR membership pass, claim your WELCOME10 coupon, and update contact details.</p>
        <button type="button" className="btn btn-primary" onClick={onSignIn}>
          Sign In
        </button>
      </div>
    );
  }

  const quotaPct = Math.min(100, Math.round((activeLoansCount / maxActiveLoans) * 100));

  async function handleSubmit(e) {
    e.preventDefault();
    setPhoneError('');
    if (!form.displayName.trim()) return;
    const rawPhone = form.phone.trim();
    if (rawPhone) {
      const digits = rawPhone.replace(/\D/g, '');
      if (!/^[+\d\s().-]+$/.test(rawPhone) || digits.length < 10 || digits.length > 15) {
        setPhoneError('Enter a valid 10–15 digit contact number (e.g., +91 98765 43210).');
        return;
      }
    }
    setSaving(true);
    try {
      await onSaveProfile({
        displayName: form.displayName.trim(),
        phone: rawPhone,
        address: form.address.trim(),
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Member Profile &amp; QR Card</h1>
          <p className="page-subtitle">Show this scannable QR pass at the desk or kiosk for fast check-out.</p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={() => window.print()}>
          <Printer size={15} /> Print Pass
        </button>
      </div>

      <div className="profile-grid">
        <div className="library-card receipt-print-area">
          <div className="library-card-top">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontFamily: 'var(--font-display)', fontSize: '1.1rem' }}>
              <BookMarked size={18} color="#d9a75c" />
              LibrisVault
            </div>
            <span className="library-card-code">{cardCode}</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14 }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                {user.photoURL ? (
                  <img className="user-avatar" style={{ width: 46, height: 46 }} src={user.photoURL} alt={form.displayName} />
                ) : (
                  <div className="user-avatar" style={{ width: 46, height: 46, fontSize: '1.1rem' }}>
                    {(form.displayName || 'R')[0].toUpperCase()}
                  </div>
                )}
                <div className="badge" style={{ background: 'rgba(217,167,92,0.18)', color: '#f3d49c' }}>
                  <ShieldCheck size={12} />
                  {profile?.role === 'admin' ? 'Head Librarian' : 'Active Member'}
                </div>
              </div>
              <div className="library-card-name" style={{ marginTop: 4 }}>{form.displayName || user.displayName}</div>
              <div className="library-card-email">{privateProfile?.email || user.email}</div>
            </div>
            {cardQr && (
              <div className="card-qr-badge">
                <img src={cardQr} alt={`QR pass ${cardCode}`} width={76} height={76} />
              </div>
            )}
          </div>

          <div className="quota-bar-wrap">
            <div className="quota-bar-labels">
              <span>Borrowing Quota</span>
              <span>{activeLoansCount} / {maxActiveLoans} Books</span>
            </div>
            <div className="quota-track">
              <div className="quota-fill" style={{ width: `${quotaPct}%` }} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 14, fontSize: '0.8rem', color: 'rgba(255,255,255,0.75)' }}>
              <span>Lifetime borrowed: <strong>{profile?.totalBorrowed || 0}</strong></span>
              <span>Pending fines: <strong>₹{unpaidFines}</strong></span>
            </div>
          </div>

          <div className="coupon-wallet-strip">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
              <div className="coupon-wallet-icon"><Tag size={16} /></div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#fff', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span className="mono">{couponCode}</span>
                  <span style={{ fontSize: '0.72rem', fontWeight: 600, background: 'rgba(217,167,92,0.22)', color: '#f3d49c', padding: '1px 7px', borderRadius: 99 }}>
                    ₹{couponBalance} left
                  </span>
                </div>
                <div style={{ fontSize: '0.76rem', color: 'rgba(255,255,255,0.74)', marginTop: 2 }}>
                  Welcome Fee Discount · ₹{couponUsed} used
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
              <button
                type="button"
                className="btn btn-sm"
                style={{ background: 'rgba(255,255,255,0.12)', color: '#fff', borderColor: 'rgba(255,255,255,0.24)' }}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(couponCode);
                    setCopiedCode(true);
                    onNotify?.(`Copied ${couponCode}!`);
                    setTimeout(() => setCopiedCode(false), 1800);
                  } catch {
                    onNotify?.(`Code: ${couponCode}`);
                  }
                }}
              >
                {copiedCode ? <Check size={13} /> : <Copy size={13} />}
                {copiedCode ? 'Copied' : 'Copy'}
              </button>
              {onOpenCart && couponBalance > 0 && (
                <button
                  type="button"
                  className="btn btn-brass btn-sm"
                  onClick={onOpenCart}
                >
                  <ShoppingBag size={13} /> Use in Cart
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="panel">
          <div className="panel-header">
            <h3>Contact Details</h3>
          </div>
          <form onSubmit={handleSubmit} style={{ padding: 24 }}>
            <div className="form-grid">
              <div className="form-field full">
                <label htmlFor="pf-name">Full Name</label>
                <input
                  id="pf-name"
                  maxLength={120}
                  value={form.displayName}
                  onChange={(e) => setForm((p) => ({ ...p, displayName: e.target.value }))}
                  required
                />
              </div>
              <div className="form-field">
                <label htmlFor="pf-email">Email Address</label>
                <input id="pf-email" value={privateProfile?.email || user.email || ''} disabled style={{ background: 'var(--bg-subtle)', color: 'var(--ink-muted)' }} />
              </div>
              <div className="form-field">
                <label htmlFor="pf-phone">Phone Number</label>
                <input
                  id="pf-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  maxLength={30}
                  value={form.phone}
                  onChange={(e) => {
                    setPhoneError('');
                    setForm((p) => ({ ...p, phone: e.target.value }));
                  }}
                  placeholder="+91 98765 43210"
                />
                {phoneError && (
                  <span style={{ fontSize: '0.76rem', color: 'var(--status-danger)', marginTop: 4, display: 'block' }}>
                    {phoneError}
                  </span>
                )}
              </div>
              <div className="form-field full">
                <label htmlFor="pf-addr">Residential / Campus Address</label>
                <textarea
                  id="pf-addr"
                  maxLength={300}
                  value={form.address}
                  onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
                  placeholder="Hostel / Department / Street Address"
                />
              </div>
            </div>
            <div style={{ marginTop: 18, display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                <Save size={15} /> {saving ? 'Saving…' : 'Update Profile'}
              </button>
            </div>
          </form>
        </div>
      </div>

      {user?.authMode === 'password' && (
        <div className="panel" style={{ marginTop: 22 }}>
          <div className="panel-header">
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Lock size={16} color="#1e4d3b" /> Change Password
            </h3>
          </div>
          <form
            style={{ padding: 24 }}
            onSubmit={async (e) => {
              e.preventDefault();
              if (!pwdForm.currentPassword || pwdForm.newPassword.length < 8) {
                onNotify?.('New password must be at least 8 characters.', 'error');
                return;
              }
              setPwdSaving(true);
              try {
                const res = await api.changePassword(pwdForm);
                if (res.token) setSessionToken(res.token);
                setPwdForm({ currentPassword: '', newPassword: '' });
                onNotify?.('Password updated successfully!');
              } catch (err) {
                onNotify?.(err.message || 'Could not update password.', 'error');
              } finally {
                setPwdSaving(false);
              }
            }}
          >
            <div className="form-grid">
              <div className="form-field">
                <label htmlFor="pf-curr-pw">Current Password</label>
                <input
                  id="pf-curr-pw"
                  type="password"
                  autoComplete="current-password"
                  value={pwdForm.currentPassword}
                  onChange={(e) => setPwdForm((p) => ({ ...p, currentPassword: e.target.value }))}
                  required
                />
              </div>
              <div className="form-field">
                <label htmlFor="pf-new-pw">New Password (min 8 chars)</label>
                <input
                  id="pf-new-pw"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={128}
                  value={pwdForm.newPassword}
                  onChange={(e) => setPwdForm((p) => ({ ...p, newPassword: e.target.value }))}
                  required
                />
              </div>
            </div>
            <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="btn btn-secondary" disabled={pwdSaving}>
                <Lock size={14} /> {pwdSaving ? 'Updating…' : 'Update Password'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
