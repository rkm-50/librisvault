import React, { useState, useEffect, useMemo } from 'react';
import QRCode from 'qrcode';
import {
  X,
  Copy,
  Check,
  Smartphone,
  ShieldCheck,
  AlertCircle,
  IndianRupee,
  CreditCard,
  Tag,
} from 'lucide-react';
import { api } from '../lib/api';

function loadRazorpaySdk() {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(true));
      existing.addEventListener('error', () => resolve(false));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function UpiPaymentModal({ loan, settings, coupon, onClose, onSubmitUtr, onRazorpaySuccess, onCouponApplied }) {
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [utrRef, setUtrRef] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [rzpLoading, setRzpLoading] = useState(false);
  const [couponLoading, setCouponLoading] = useState(false);
  const [error, setError] = useState('');

  const upiId = settings?.upiId || 'librisvault@upi';
  const payeeName = settings?.payeeName || 'LibrisVault Library';
  const isDemoUpi = !settings?.upiConfigured;
  const razorpayEnabled = Boolean(settings?.razorpayEnabled);
  const amount = Math.max(0, Number(loan?.effectiveFine ?? loan?.fineAmount ?? 0));
  const couponBalance = Math.max(0, Number(coupon?.balance || 0));
  const couponApplicable = couponBalance > 0 && amount > 0 ? Math.min(amount, couponBalance) : 0;

  const upiUri = useMemo(() => {
    const cleanPayee = String(payeeName || 'LibrisVault')
      .replace(/[^a-zA-Z0-9 ]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 25) || 'LibrisVault';
    const cleanNote = `LibrisVault ${String(loan?.id || '').replace(/[^a-zA-Z0-9]/g, '').slice(0, 12)}`
      .trim()
      .slice(0, 30);
    return (
      `upi://pay?pa=${encodeURIComponent(upiId)}` +
      `&pn=${encodeURIComponent(cleanPayee)}` +
      `&am=${amount.toFixed(2)}` +
      `&cu=INR` +
      `&tn=${encodeURIComponent(cleanNote)}`
    );
  }, [upiId, payeeName, amount, loan?.id]);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(upiUri, {
      width: 220,
      margin: 2,
      color: { dark: '#1a2420', light: '#ffffff' },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [upiUri]);

  if (!loan) return null;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(upiId);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError('Could not copy automatically. Please copy the UPI ID manually.');
    }
  }

  async function handleRazorpayPay() {
    setError('');
    setRzpLoading(true);
    try {
      const sdkReady = await loadRazorpaySdk();
      if (!sdkReady) {
        throw new Error('Could not load Razorpay Checkout. Please use the UPI QR option below.');
      }
      const order = await api.createRazorpayOrder(loan.id);
      const rzp = new window.Razorpay({
        key: order.keyId,
        amount: order.amountPaise,
        currency: order.currency,
        name: order.payeeName,
        description: `Fine: ${order.bookTitle}`,
        order_id: order.orderId,
        theme: { color: '#1b3a30' },
        handler: async (response) => {
          try {
            const verifyRes = await api.verifyRazorpayPayment({
              loanId: loan.id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            onRazorpaySuccess?.(loan, order.amountInr, verifyRes?.receipt);
            onClose();
          } catch (verifyErr) {
            setError(verifyErr.message || 'Payment received, verification pending.');
          }
        },
        modal: {
          ondismiss: () => setRzpLoading(false),
        },
      });
      rzp.on('payment.failed', (resp) => {
        setError(resp?.error?.description || 'Payment failed. You can retry or use UPI QR below.');
        setRzpLoading(false);
      });
      rzp.open();
    } catch (err) {
      setError(err.message || 'Could not start Razorpay checkout.');
      setRzpLoading(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    const clean = utrRef.replace(/\s+/g, '').toUpperCase();
    if (!/^[A-Z0-9]{8,35}$/.test(clean)) {
      setError('Enter the 12-digit UPI Transaction / UTR Reference ID shown in your UPI app.');
      return;
    }
    setSubmitting(true);
    try {
      await onSubmitUtr(loan.id, clean);
      onClose();
    } catch (err) {
      setError(err.message || 'Could not submit payment reference.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleApplyCoupon() {
    setError('');
    setCouponLoading(true);
    try {
      const res = await api.applyCouponToFine(loan.id);
      onCouponApplied?.(res);
      if (res.paidInFull) onClose();
    } catch (err) {
      setError(err.message || 'Could not apply coupon.');
    } finally {
      setCouponLoading(false);
    }
  }

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="upi-modal-title">
      <div className="modal" style={{ maxWidth: 480 }}>
        <div className="modal-header">
          <div>
            <h2 id="upi-modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Smartphone size={20} color="#1e4d3b" /> Pay Fine
            </h2>
            <p className="table-secondary" style={{ marginTop: 2 }}>
              {razorpayEnabled
                ? 'Instant Razorpay Checkout or Direct UPI QR'
                : 'PhonePe · Google Pay · Paytm · BHIM · Any UPI app'}
            </p>
          </div>
          <button type="button" className="close-icon-btn" onClick={onClose} aria-label="Close payment modal">
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          {isDemoUpi && !razorpayEnabled && (
            <div className="inline-banner" style={{ marginBottom: 14, background: '#fff8e6', color: '#8a5a00', borderColor: 'rgba(180,123,43,0.35)' }}>
              <span style={{ display: 'flex', gap: 6, alignItems: 'flex-start' }}>
                <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>
                  <strong>Demo UPI ID ({upiId}) active:</strong> UPI apps will decline placeholder IDs. Admin must set a real UPI ID in <strong>Overview &rarr; Library Settings</strong> (or connect Razorpay).
                </span>
              </span>
            </div>
          )}

          <div className="upi-amount-card">
            <div>
              <div className="meta-item-label">Payable Due</div>
              <div className="upi-book-name">{loan.bookTitle}</div>
            </div>
            <div className="upi-amount">
              <IndianRupee size={22} />
              {amount.toFixed(0)}
            </div>
          </div>

          {couponApplicable > 0 && (
            <div className="cart-coupon-card" style={{ marginBottom: 14 }}>
              <div className="cart-coupon-top">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Tag size={15} color="#b47b2b" />
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>
                      WELCOME10 (₹{couponBalance} left)
                    </div>
                    <div className="table-secondary" style={{ fontSize: '0.75rem' }}>
                      {couponApplicable >= amount
                        ? `Covers full ₹${amount} — pay ₹0 now!`
                        : `Save ₹${couponApplicable} now, pay ₹${amount - couponApplicable} left via UPI`}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-brass btn-sm"
                  disabled={couponLoading}
                  onClick={handleApplyCoupon}
                >
                  {couponLoading ? 'Applying…' : `Apply −₹${couponApplicable}`}
                </button>
              </div>
            </div>
          )}

          {razorpayEnabled && (
            <div style={{ marginBottom: 16 }}>
              <button
                type="button"
                className="btn btn-primary"
                style={{ width: '100%', height: 44 }}
                onClick={handleRazorpayPay}
                disabled={rzpLoading}
              >
                <CreditCard size={16} />
                {rzpLoading ? 'Opening Razorpay…' : `Pay ₹${amount.toFixed(0)} Instantly (Razorpay)`}
              </button>
              <div style={{ textAlign: 'center', fontSize: '0.75rem', color: 'var(--ink-muted)', marginTop: 6 }}>
                Auto-verified via UPI, Card, or NetBanking — no UTR entry needed
              </div>
              <div style={{ borderTop: '1px solid var(--border-light)', margin: '14px 0 6px', textAlign: 'center' }}>
                <span style={{ display: 'inline-block', transform: 'translateY(-10px)', background: 'var(--bg-surface)', padding: '0 10px', fontSize: '0.72rem', color: 'var(--ink-muted)', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                  or pay via direct UPI QR
                </span>
              </div>
            </div>
          )}

          <div className="upi-qr-section">
            <div className="upi-qr-box" style={isDemoUpi ? { opacity: 0.45, filter: 'grayscale(1)' } : undefined}>
              {qrDataUrl ? (
                <img src={qrDataUrl} alt={`UPI QR Code for ${upiId}`} width={196} height={196} />
              ) : (
                <div className="upi-qr-loading">Generating QR…</div>
              )}
            </div>
            <div className="upi-id-row">
              <span className="mono">{upiId}</span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopy} disabled={isDemoUpi}>
                {copied ? <Check size={14} color="#1e6047" /> : <Copy size={14} />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            {isDemoUpi ? (
              <div className="btn btn-secondary" style={{ width: '100%', opacity: 0.7, cursor: 'not-allowed', justifyContent: 'center' }}>
                <Smartphone size={16} /> Set Real UPI ID in Admin Settings to Pay
              </div>
            ) : (
              <>
                <a href={upiUri} className="btn btn-brass" style={{ width: '100%', textDecoration: 'none' }}>
                  <Smartphone size={16} /> Open UPI App to Pay ₹{amount.toFixed(0)}
                </a>
                <p className="table-secondary" style={{ margin: '6px 0 0', textAlign: 'center', fontSize: '0.75rem', lineHeight: 1.4 }}>
                  If PhonePe blocks web UPI links for security, tap <strong>Copy</strong> above, pay ₹{amount.toFixed(0)} via <strong>To Bank / UPI ID</strong> inside PhonePe, and enter the 12-digit UTR below.
                </p>
              </>
            )}
          </div>

          <form onSubmit={handleSubmit} className="upi-utr-form">
            <div className="upi-step-label">
              <ShieldCheck size={15} color="#1e4d3b" />
              After paying via QR, enter your UTR / Transaction Reference ID:
            </div>
            {error && (
              <div className="inline-banner" role="alert" style={{ background: '#fbeaea', color: '#9b2c2c', borderColor: 'rgba(155,44,44,0.25)', marginBottom: 8 }}>
                {error}
              </div>
            )}
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                id="upi-utr-input"
                className="mono"
                maxLength={35}
                value={utrRef}
                onChange={(e) => setUtrRef(e.target.value)}
                placeholder="e.g., 435612345678"
                required
                style={{
                  flex: 1,
                  height: 40,
                  padding: '0 12px',
                  borderRadius: 10,
                  border: '1px solid var(--border-medium)',
                }}
              />
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Submitting…' : 'Submit Ref'}
              </button>
            </div>
            <p className="table-secondary" style={{ marginTop: 6 }}>
              Your receipt is recorded immediately as <strong>Pending Verification</strong> and cleared once confirmed by the librarian.
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
