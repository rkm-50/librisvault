import React from 'react';
import { X, ShieldCheck, FileText, HelpCircle } from 'lucide-react';

export default function LegalModal({
  section,
  onClose,
  payeeName,
  supportEmail,
  finePerDay,
  loanDurationDays,
  maxActiveLoans,
}) {
  if (!section) return null;

  const grievanceContact = supportEmail || 'the library administrator at the circulation desk';

  const meta = {
    privacy: {
      title: 'Privacy & DPDP Act 2023 Compliance',
      icon: ShieldCheck,
      paragraphs: [
        'In accordance with India’s Digital Personal Data Protection (DPDP) Act 2023, LibrisVault collects and processes only the minimum personal data necessary for library membership and circulation: your name, email, member card ID, optional phone/address, loans, holds, and payment references.',
        'Your contact details and payment proofs (UTR / Razorpay transaction IDs) are accessible strictly to you and authorized library staff for fine reconciliation and due-date reminders.',
        `Your Rights (Consent, Correction & Erasure): You may update or clear your optional phone and address anytime under Profile. To request data export or full account erasure, contact ${grievanceContact}.`,
      ],
    },
    terms: {
      title: 'Borrowing Terms & Content Rights',
      icon: FileText,
      paragraphs: [
        `Each active member may borrow up to ${maxActiveLoans || 5} titles concurrently for a standard loan period of ${loanDurationDays || 14} days, with up to two 7-day renewals when no hold queue is waiting.`,
        `Overdue items accrue a late fee of ₹${finePerDay || 10} per day. Reported damaged or lost copies may be assessed replacement charges at the circulation desk.`,
        'Content & Cover Rights: Catalog bibliographic metadata and book covers are sourced for non-commercial educational discovery via the Open Library Covers/Search API (Internet Archive) or uploaded by authorized library administrators. E-Archives link strictly to open-access or institution-licensed materials.',
      ],
    },
    refund: {
      title: 'Refund & Cancellation Policy',
      icon: FileText,
      paragraphs: [
        'Library Fine & Reading Fee Payments: Duplicate or failed UPI/Razorpay transactions where an amount is debited without loan settlement are reconciled within 3–5 business days via your UTR / Razorpay Payment ID.',
        'Institutional SaaS Subscriptions: Every school and college starts with a 14-day free trial (no card required). Annual SaaS plans may be cancelled within 14 days of initial activation for a full refund, or anytime before the next annual renewal.',
        `For billing or refund requests, share your receipt slip number and payment reference with ${grievanceContact}.`,
      ],
    },
    help: {
      title: 'Help & Support',
      icon: HelpCircle,
      paragraphs: [
        `Operated by ${payeeName || 'LibrisVault Library'}${supportEmail ? ` (${supportEmail})` : ''}. Use the Check-In / Out Kiosk tab to scan or type an ISBN/shelf code for fast self check-out and check-in.`,
        'For overdue fines or cart orders, pay instantly via Razorpay (UPI, PhonePe, GPay, Cards, NetBanking) for automatic verified receipts, or scan the UPI QR and submit your 12-digit UTR.',
        'Looking for a title not yet on the shelf? Submit it in Book Requests and upvote requests from fellow readers.',
      ],
    },
  };

  const content = meta[section] || meta.help;
  const Icon = content.icon;

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label={content.title} onClick={onClose}>
      <div className="modal" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Icon size={18} color="#b47b2b" /> {content.title}
          </h2>
          <button type="button" className="close-icon-btn" onClick={onClose} aria-label="Close dialog">
            <X size={20} />
          </button>
        </div>
        <div className="modal-body" style={{ display: 'grid', gap: 14 }}>
          {content.paragraphs.map((p, i) => (
            <p key={i} style={{ margin: 0, fontSize: '0.92rem', lineHeight: 1.6, color: 'var(--ink-secondary)' }}>
              {p}
            </p>
          ))}
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Got It
          </button>
        </div>
      </div>
    </div>
  );
}
