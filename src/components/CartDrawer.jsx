import React, { useState, useMemo } from 'react';
import {
  X,
  ShoppingBag,
  Trash2,
  Tag,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import BookCover from './BookCover';

const DURATION_OPTIONS = [
  { days: 7, fee: 10, label: '7 Days' },
  { days: 14, fee: 20, label: '14 Days' },
  { days: 21, fee: 30, label: '21 Days' },
  { days: 30, fee: 40, label: '30 Days' },
];

export default function CartDrawer({
  open,
  items,
  coupon,
  user,
  activeLoansCount,
  maxActiveLoans = 5,
  onClose,
  onRemoveItem,
  onClearCart,
  onCheckout,
  onSignIn,
}) {
  const [durationDays, setDurationDays] = useState(14);
  const [applyCoupon, setApplyCoupon] = useState(true);
  const [couponInput, setCouponInput] = useState('WELCOME10');
  const [couponError, setCouponError] = useState('');
  const [busy, setBusy] = useState(false);

  const selectedDuration = DURATION_OPTIONS.find((d) => d.days === durationDays) || DURATION_OPTIONS[1];
  const couponBalance = user
    ? Math.max(0, Number(coupon?.balance ?? 10))
    : 10; // Preview welcome ₹10 offer for signed-out visitors
  const couponCode = coupon?.code || 'WELCOME10';

  const summary = useMemo(() => {
    const subtotal = items.length * selectedDuration.fee;
    const discount = applyCoupon && couponBalance > 0 ? Math.min(subtotal, couponBalance) : 0;
    const total = Math.max(0, subtotal - discount);
    const remainingWallet = Math.max(0, couponBalance - discount);
    return { subtotal, discount, total, remainingWallet };
  }, [items.length, selectedDuration.fee, applyCoupon, couponBalance]);

  const remainingQuota = Math.max(0, maxActiveLoans - activeLoansCount);
  const overQuota = user && items.length > remainingQuota;
  const outOfStockItems = items.filter((b) => Number(b.availableCopies ?? 1) <= 0);
  const hasOutOfStock = outOfStockItems.length > 0;

  if (!open) return null;

  function handleApplyCode(e) {
    e.preventDefault();
    setCouponError('');
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      setApplyCoupon(false);
      return;
    }
    if (code !== 'WELCOME10') {
      setCouponError('Invalid code. New members get WELCOME10 (₹10 fee discount).');
      return;
    }
    if (couponBalance <= 0) {
      setCouponError('Your WELCOME10 balance has already been used.');
      return;
    }
    setApplyCoupon(true);
  }

  async function handleCheckoutClick() {
    if (!user) {
      onSignIn?.();
      return;
    }
    if (items.length === 0 || overQuota || hasOutOfStock) return;
    setBusy(true);
    try {
      await onCheckout({
        bookIds: items.map((b) => b.id),
        durationDays,
        applyCoupon: applyCoupon && couponBalance > 0,
        couponCode: 'WELCOME10',
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="drawer-overlay" role="dialog" aria-modal="true" aria-label="Library Cart" onClick={onClose}>
      <aside className="drawer cart-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="cart-drawer-head">
          <div style={{ minWidth: 0 }}>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0, fontSize: '1.2rem' }}>
              <ShoppingBag size={19} color="#1e4d3b" />
              Your Cart
              <span className="badge badge-neutral" style={{ marginLeft: 2 }}>
                {items.length} {items.length === 1 ? 'book' : 'books'}
              </span>
            </h2>
            <p className="table-secondary" style={{ margin: '3px 0 0', fontSize: '0.78rem' }}>
              {user
                ? `Quota left: ${remainingQuota} of ${maxActiveLoans} active books`
                : 'Sign in to claim your ₹10 welcome coupon & checkout'}
            </p>
          </div>
          <button type="button" className="close-icon-btn" style={{ flexShrink: 0 }} onClick={onClose} aria-label="Close cart">
            <X size={20} />
          </button>
        </div>

        <div className="cart-drawer-body">
          {items.length === 0 ? (
            <div className="empty-state" style={{ padding: '48px 18px', border: 'none', background: 'transparent' }}>
              <div className="empty-icon"><ShoppingBag size={24} /></div>
              <h3>Your cart is empty</h3>
              <p>Add books from the catalog to borrow multiple titles in one quick checkout.</p>
              <div className="cart-welcome-hint">
                <Sparkles size={15} color="#b47b2b" />
                <span>
                  Use <strong>WELCOME10</strong> for <strong>₹{couponBalance} off</strong> reading fees!
                </span>
              </div>
              <button type="button" className="btn btn-primary" style={{ marginTop: 14 }} onClick={onClose}>
                Browse 1,000+ Books
              </button>
            </div>
          ) : (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  Cart Items ({items.length})
                </span>
                <button
                  type="button"
                  onClick={onClearCart}
                  style={{ background: 'none', border: 'none', color: '#9b2c2c', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer' }}
                >
                  Clear All
                </button>
              </div>

              <div className="cart-items-list">
                {items.map((book) => (
                  <div key={book.id} className="cart-item-row">
                    <div className="cart-item-thumb" style={{ overflow: 'hidden', flexShrink: 0 }}>
                      <BookCover
                        src={book.coverUrl}
                        alt={book.title}
                        category={book.category}
                        size="sm"
                      />
                    </div>
                    <div className="cart-item-info">
                      <div className="cart-item-title">{book.title}</div>
                      <div className="cart-item-author">{book.author}</div>
                      <div className="cart-item-meta">
                        <span className="cover-shelf">{book.shelfLocation}</span>
                        <span className="cart-item-price">₹{selectedDuration.fee}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="cart-remove-btn"
                      onClick={() => onRemoveItem(book.id)}
                      aria-label={`Remove ${book.title} from cart`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>

              {/* Loan Duration Selector */}
              <div className="cart-section">
                <div className="cart-section-label">Borrow Duration</div>
                <div className="cart-duration-grid">
                  {DURATION_OPTIONS.map((opt) => (
                    <button
                      key={opt.days}
                      type="button"
                      className={`cart-duration-chip ${durationDays === opt.days ? 'active' : ''}`}
                      onClick={() => setDurationDays(opt.days)}
                    >
                      <strong>{opt.label}</strong>
                      <span>₹{opt.fee}/book</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Coupon Wallet Box */}
              <div className="cart-coupon-card">
                <div className="cart-coupon-top">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Tag size={16} color="#b47b2b" />
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.88rem', letterSpacing: '0.02em' }}>
                        {couponCode}
                        {!user && <span className="badge badge-warn" style={{ marginLeft: 6 }}>New Member Gift</span>}
                      </div>
                      <div className="table-secondary" style={{ fontSize: '0.76rem' }}>
                        {couponBalance > 0
                          ? `₹${couponBalance} fee discount available in your wallet`
                          : 'Welcome coupon balance fully used'}
                      </div>
                    </div>
                  </div>
                  {couponBalance > 0 && (
                    <button
                      type="button"
                      className={`btn btn-sm ${applyCoupon ? 'btn-brass' : 'btn-secondary'}`}
                      onClick={() => setApplyCoupon((v) => !v)}
                    >
                      {applyCoupon ? 'Applied ✓' : 'Apply'}
                    </button>
                  )}
                </div>

                <form onSubmit={handleApplyCode} className="cart-coupon-form">
                  <input
                    className="mono"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="Enter coupon code"
                    maxLength={32}
                    aria-label="Coupon code"
                  />
                  <button type="submit" className="btn btn-secondary btn-sm">
                    Check
                  </button>
                </form>

                {couponError && (
                  <div style={{ fontSize: '0.76rem', color: '#9b2c2c', marginTop: 6, display: 'flex', gap: 4, alignItems: 'center' }}>
                    <AlertCircle size={13} /> {couponError}
                  </div>
                )}

                {summary.discount > 0 && (
                  <div className="cart-savings-pill">
                    <CheckCircle2 size={14} />
                    You save <strong>₹{summary.discount}</strong> with {couponCode}!
                  </div>
                )}
              </div>

              {/* Price Summary */}
              <div className="cart-summary-card">
                <div className="cart-summary-row">
                  <span>Reading Fee ({items.length} × ₹{selectedDuration.fee})</span>
                  <span>₹{summary.subtotal}</span>
                </div>
                <div className="cart-summary-row discount">
                  <span>Coupon Discount ({applyCoupon && summary.discount > 0 ? couponCode : 'none'})</span>
                  <span>−₹{summary.discount}</span>
                </div>
                <div className="cart-summary-divider" />
                <div className="cart-summary-row total">
                  <span>Total Payable</span>
                  <span>₹{summary.total}</span>
                </div>
                {user && couponBalance > 0 && (
                  <div className="cart-summary-note">
                    Wallet balance after this order: <strong>₹{summary.remainingWallet}</strong>
                  </div>
                )}
              </div>

              {hasOutOfStock && (
                <div className="inline-banner" role="alert" style={{ background: '#fbeaea', color: '#9b2c2c', borderColor: 'rgba(155,44,44,0.25)', marginTop: 10 }}>
                  {outOfStockItems.length === 1
                    ? `“${outOfStockItems[0].title}” just went out of stock. Remove it to continue.`
                    : `${outOfStockItems.length} books in your cart are out of stock. Remove them to continue.`}
                </div>
              )}

              {overQuota && (
                <div className="inline-banner" role="alert" style={{ background: '#fbeaea', color: '#9b2c2c', borderColor: 'rgba(155,44,44,0.25)', marginTop: 10 }}>
                  Remove {items.length - remainingQuota} book(s) to stay within your {maxActiveLoans}-book borrowing limit.
                </div>
              )}
            </>
          )}
        </div>

        {items.length > 0 && (
          <div className="drawer-footer" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
            <button
              type="button"
              className="btn btn-primary"
              style={{ width: '100%', height: 44, justifyContent: 'space-between', padding: '0 18px' }}
              disabled={busy || overQuota || hasOutOfStock}
              onClick={handleCheckoutClick}
            >
              <span>
                {!user
                  ? 'Sign In & Claim ₹10 Off'
                  : busy
                    ? 'Processing Order…'
                    : summary.total === 0
                      ? 'Place Free Order'
                      : 'Place Order & Pay'}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <strong>₹{summary.total}</strong>
                <ArrowRight size={16} />
              </span>
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
