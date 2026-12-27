import React from 'react';
import { X, ShieldCheck, FileText, HelpCircle } from 'lucide-react';

export default function LegalModal({ section, onClose, payeeName, finePerDay, loanDurationDays, maxActiveLoans }) {
  if (!section) return null;

  const meta = {
    privacy: {
      title: 'Privacy Notice',
      icon: ShieldCheck,
      paragraphs: [
        'LibrisVault stores only the account details required to operate your library membership: your display name, profile photo, member code, optional contact phone/address, loans, holds, room reservations, reviews, and reading list.',
        'Contact details and payment references are accessible strictly to you and authorized library administrators. Fine payment proofs (UTR numbers) are used solely for reconciling dues.',
        'You can update or clear your optional phone and address anytime under Profile. To request full account deletion, contact the circulation desk administrator.',
      ],
    },
    terms: {
      title: 'Borrowing Terms',
      icon: FileText,
      paragraphs: [
        `Each active member may borrow up to ${maxActiveLoans || 5} titles concurrently for a standard loan period of ${loanDurationDays || 14} days, with up to two 7-day renewals when no hold queue is waiting.`,
        `Overdue items accrue a late fee of ₹${finePerDay || 10} per day. Reported damaged or lost copies may be assessed replacement charges at the circulation desk.`,
        'Study rooms are reserved in hourly blocks. Please cancel unused slots early so other readers can book them.',
      ],
    },
    help: {
      title: 'Help & Support',
      icon: HelpCircle,
      paragraphs: [
        `Operated by ${payeeName || 'LibrisVault Library'}. Use the Kiosk tab to scan or type an ISBN/shelf code for fast self check-out and check-in.`,
        'For overdue fines, scan the UPI QR code in My Loans or the Kiosk, pay via any UPI app (GPay, PhonePe, Paytm, BHIM), and submit your 12-digit UTR for instant desk verification.',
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
