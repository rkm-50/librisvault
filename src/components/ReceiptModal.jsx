import React from 'react';
import { X, Printer, CheckCircle2, AlertTriangle, Smartphone } from 'lucide-react';

function renderBarcodeBars(code) {
  const str = String(code || 'LV-000000');
  const bars = [];
  let x = 0;
  for (let i = 0; i < str.length; i += 1) {
    const ch = str.charCodeAt(i);
    const w1 = (ch % 3) + 1.5;
    const g1 = ((ch >> 2) % 2) + 1;
    const w2 = ((ch >> 3) % 2) + 1;
    const g2 = 1.5;
    bars.push(<rect key={`${i}-a`} x={x} y={0} width={w1} height={42} fill="#1a2420" />);
    x += w1 + g1;
    bars.push(<rect key={`${i}-b`} x={x} y={0} width={w2} height={42} fill="#1a2420" />);
    x += w2 + g2;
  }
  return { bars, width: Math.max(x, 120) };
}

function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function ReceiptModal({ receipt, settings, onClose, onPayFineUpi }) {
  if (!receipt) return null;

  const isOut = receipt.type === 'CHECK_OUT';
  const isPayReceipt = receipt.type === 'PAYMENT_RECEIPT';
  const { bars, width } = renderBarcodeBars(receipt.receiptCode);
  const hasFine = !isOut && !isPayReceipt && Number(receipt.fineAmount || 0) > 0;
  const brandName = settings?.payeeName || 'LibrisVault Library';

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="Library circulation slip">
      <div className="modal receipt-modal" style={{ maxWidth: 460 }}>
        <div className="modal-header no-print">
          <h2>{isPayReceipt ? 'Payment Receipt' : isOut ? 'Check-Out Slip' : 'Check-In Receipt'}</h2>
          <button type="button" className="close-icon-btn" onClick={onClose} aria-label="Close receipt">
            <X size={20} />
          </button>
        </div>

        <div className="modal-body receipt-print-area">
          <div className="receipt-paper">
            <div className="receipt-brand">{brandName}</div>
            {(settings?.libraryAddress || settings?.supportPhone || settings?.gstin) && (
              <div style={{ textAlign: 'center', fontSize: '0.72rem', color: 'var(--ink-secondary)', marginBottom: 6, lineHeight: 1.35 }}>
                {settings.libraryAddress && <div>{settings.libraryAddress}</div>}
                <div>
                  {settings.supportPhone ? `Tel: ${settings.supportPhone}` : ''}
                  {settings.supportPhone && settings.gstin ? ' · ' : ''}
                  {settings.gstin ? `GSTIN: ${settings.gstin}` : ''}
                </div>
              </div>
            )}
            <div className="receipt-type">
              <CheckCircle2 size={15} color="#1e6047" />
              {isPayReceipt ? 'UPI / GATEWAY PAYMENT VERIFIED' : isOut ? 'CHECK-OUT CONFIRMATION' : 'CHECK-IN CONFIRMATION'}
            </div>

            <div className="receipt-meta">
              <div>
                <span>Slip No.</span>
                <strong className="mono">{receipt.receiptCode}</strong>
              </div>
              <div>
                <span>Date &amp; Time</span>
                <strong>{formatDateTime(receipt.timestamp)}</strong>
              </div>
              <div>
                <span>Member</span>
                <strong>{receipt.borrowerName}</strong>
              </div>
              {receipt.membershipCode && (
                <div>
                  <span>Card ID</span>
                  <strong className="mono">{receipt.membershipCode}</strong>
                </div>
              )}
              {isOut && receipt.dueDate && (
                <div>
                  <span>Due Date</span>
                  <strong style={{ color: '#1e4d3b' }}>{formatDate(receipt.dueDate)} ({receipt.durationDays}d)</strong>
                </div>
              )}
              {!isOut && receipt.condition && (
                <div>
                  <span>Condition</span>
                  <strong style={{ textTransform: 'capitalize' }}>
                    {receipt.condition.replace('_', ' ')}
                  </strong>
                </div>
              )}
            </div>

            <div className="receipt-divider" />

            <div className="receipt-items">
              {receipt.items.map((item, idx) => (
                <div key={item.loanId || idx} className="receipt-item">
                  <div>
                    <div className="receipt-item-title">{item.title}</div>
                    <div className="receipt-item-sub">
                      {item.author}
                      {item.shelfLocation ? ` · Shelf ${item.shelfLocation}` : ''}
                    </div>
                  </div>
                  {item.isbn && <span className="mono receipt-item-isbn">{item.isbn}</span>}
                </div>
              ))}
            </div>

            {typeof receipt.subtotal === 'number' && receipt.subtotal > 0 && (
              <div className="receipt-order-summary">
                <div className="receipt-summary-row">
                  <span>Reading Fee Subtotal</span>
                  <span>₹{receipt.subtotal}</span>
                </div>
                {Number(receipt.discountApplied || 0) > 0 && (
                  <div className="receipt-summary-row discount">
                    <span>Coupon ({receipt.couponCode || 'WELCOME10'})</span>
                    <span>−₹{receipt.discountApplied}</span>
                  </div>
                )}
                <div className="receipt-summary-row total">
                  <span>Total Payable</span>
                  <span>₹{Number(receipt.netPayable ?? 0)}</span>
                </div>
              </div>
            )}

            {hasFine && (
              <div className="receipt-fine-box">
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700 }}>
                  <AlertTriangle size={15} /> Overdue Fine Due
                </div>
                <div>
                  {receipt.overdueDays} day(s) late — <strong>₹{receipt.fineAmount}</strong>
                </div>
              </div>
            )}

            {receipt.promotedHold && (
              <div className="receipt-hold-alert">
                <strong>Hold Alert:</strong> Keep copy aside for{' '}
                <strong>{receipt.promotedHold.userName}</strong> (next in queue).
              </div>
            )}

            <div className="receipt-barcode">
              <svg viewBox={`0 0 ${width} 42`} width="100%" height="44" preserveAspectRatio="xMidYMid meet">
                {bars}
              </svg>
              <div className="mono" style={{ fontSize: '0.72rem', letterSpacing: '0.14em', marginTop: 4 }}>
                {receipt.receiptCode}
              </div>
            </div>
          </div>
        </div>

        <div className="modal-footer no-print" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => window.print()}>
            <Printer size={15} /> Print Slip
          </button>
          <div style={{ display: 'flex', gap: 8 }}>
            {hasFine && onPayFineUpi && (
              <button
                type="button"
                className="btn btn-brass btn-sm"
                onClick={() => onPayFineUpi(receipt)}
              >
                <Smartphone size={15} /> Pay ₹{receipt.fineAmount} via UPI
              </button>
            )}
            <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
