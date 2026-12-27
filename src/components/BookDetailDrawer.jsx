import React, { useState } from 'react';
import {
  X,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Clock,
  Edit3,
  Trash2,
  Star,
  UserPlus,
  ShoppingBag,
  Check,
} from 'lucide-react';
import BookReviewsSection from './BookReviewsSection';
import BookCover from './BookCover';

export default function BookDetailDrawer({
  book,
  user,
  isAdmin,
  isBookmarked,
  isInCart = false,
  members = [],
  onClose,
  onBorrow,
  onAddToCart,
  onOpenCart,
  onHold,
  onToggleBookmark,
  onEdit,
  onDelete,
  onSignIn,
  onNotify,
}) {
  const [busy, setBusy] = useState(false);
  const [selectedBorrower, setSelectedBorrower] = useState('');
  const [issueDays, setIssueDays] = useState('14');
  const [showAdminIssue, setShowAdminIssue] = useState(false);

  if (!book) return null;

  const available = book.availableCopies > 0;

  async function runAction(fn) {
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="drawer-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label={book.title}>
      <aside className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-cover">
          <BookCover
            src={book.coverUrl}
            alt={book.title}
            category={book.category}
            size="md"
          />
          <div className="book-cover-scrim" />
          <button type="button" className="drawer-close" onClick={onClose} aria-label="Close details">
            <X size={18} />
          </button>
          <div className="book-cover-caption" style={{ bottom: 14, left: 20, right: 20 }}>
            <span className="cover-shelf">Shelf {book.shelfLocation}</span>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                fontSize: '0.82rem',
                fontWeight: 600,
                color: '#fff',
                background: 'rgba(18, 28, 24, 0.72)',
                backdropFilter: 'blur(6px)',
                padding: '3px 9px',
                borderRadius: 99,
              }}
            >
              <Star size={13} fill="#d9a75c" color="#d9a75c" />
              {Number(book.rating || 4.5).toFixed(1)}
            </span>
          </div>
        </div>

        <div className="drawer-content">
          <div className="book-category-label">{book.category}</div>
          <h2 style={{ fontSize: '1.65rem', lineHeight: 1.18, marginBottom: 6 }}>{book.title}</h2>
          <p style={{ color: 'var(--ink-secondary)', fontSize: '0.98rem', marginBottom: 14 }}>
            by <strong style={{ color: 'var(--ink-primary)' }}>{book.author}</strong>
          </p>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className={`badge ${available ? 'badge-ok' : 'badge-danger'}`}>
              {available
                ? `${book.availableCopies} of ${book.totalCopies} available`
                : 'All copies checked out'}
            </span>
            <span className="badge badge-neutral">
              {book.borrowedCount || 0} lifetime loans
            </span>
          </div>

          <div className="meta-list">
            <div>
              <div className="meta-item-label">ISBN</div>
              <div className="meta-item-value mono">{book.isbn}</div>
            </div>
            <div>
              <div className="meta-item-label">Publisher</div>
              <div className="meta-item-value">{book.publisher || 'Standard Edition'}</div>
            </div>
            <div>
              <div className="meta-item-label">Published</div>
              <div className="meta-item-value">{book.publishYear || '—'}</div>
            </div>
            <div>
              <div className="meta-item-label">Language</div>
              <div className="meta-item-value">{book.language || 'English'}</div>
            </div>
          </div>

          <h3 style={{ fontSize: '0.95rem', marginBottom: 8, fontFamily: 'var(--font-sans)' }}>
            About this edition
          </h3>
          <p style={{ color: 'var(--ink-secondary)', fontSize: '0.9rem', lineHeight: 1.65 }}>
            {book.description || 'No synopsis recorded for this title yet.'}
          </p>

          {isAdmin && available && (
            <div style={{ marginTop: 22, paddingTop: 18, borderTop: '1px solid var(--border-light)' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setShowAdminIssue((v) => !v)}
              >
                <UserPlus size={15} />
                {showAdminIssue ? 'Hide Desk Issue' : 'Issue to a Member'}
              </button>

              {showAdminIssue && (
                <div style={{ marginTop: 12, padding: 14, borderRadius: 10, background: '#faf8f4', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div className="form-field">
                    <label htmlFor="issue-member">Select Member</label>
                    <select
                      id="issue-member"
                      value={selectedBorrower}
                      onChange={(e) => setSelectedBorrower(e.target.value)}
                    >
                      <option value="">Choose a member…</option>
                      {members.map((m) => (
                        <option key={m.uid} value={m.uid}>
                          {m.displayName} ({m.membershipCode || m.role}) — {m.activeLoansCount}/5 active
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-field">
                    <label htmlFor="issue-days">Loan Duration (Days)</label>
                    <input
                      id="issue-days"
                      type="number"
                      min={1}
                      max={60}
                      value={issueDays}
                      onChange={(e) => setIssueDays(e.target.value)}
                    />
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={busy || !selectedBorrower}
                    onClick={() =>
                      runAction(async () => {
                        await onBorrow(book, {
                          borrowerUid: selectedBorrower,
                          durationDays: Number(issueDays) || 14,
                        });
                        setShowAdminIssue(false);
                      })
                    }
                  >
                    Confirm Desk Issue
                  </button>
                </div>
              )}
            </div>
          )}

          {isAdmin && (
            <div style={{ marginTop: 22, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={busy}
                onClick={() => onEdit(book)}
              >
                <Edit3 size={14} /> Edit Details
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                disabled={busy}
                onClick={() =>
                  runAction(async () => {
                    await onDelete(book);
                  })
                }
              >
                <Trash2 size={14} /> Delete Book
              </button>
            </div>
          )}

          <BookReviewsSection
            bookId={book.id}
            user={user}
            isAdmin={isAdmin}
            onSignIn={onSignIn}
            onNotify={onNotify}
          />
        </div>

        <div className="drawer-footer">
          {available ? (
            <>
              <button
                type="button"
                className={`btn ${isInCart ? 'btn-brass' : 'btn-primary'}`}
                style={{ flex: 1 }}
                disabled={busy}
                onClick={() => (isInCart ? onOpenCart?.() : onAddToCart?.(book))}
              >
                {isInCart ? <Check size={16} /> : <ShoppingBag size={16} />}
                {isInCart ? 'In Cart · View Cart' : 'Add to Cart'}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={busy}
                onClick={() => runAction(() => onBorrow(book))}
              >
                <BookOpen size={15} />
                {user ? 'Quick Borrow' : 'Sign In'}
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-brass"
              style={{ flex: 1 }}
              disabled={busy}
              onClick={() => runAction(() => onHold(book))}
            >
              <Clock size={16} />
              {user ? 'Place Hold Request' : 'Sign in & Place Hold'}
            </button>
          )}
          <button
            type="button"
            className={`btn ${isBookmarked ? 'btn-brass' : 'btn-secondary'}`}
            disabled={busy}
            onClick={() => runAction(() => onToggleBookmark(book))}
            aria-label={isBookmarked ? 'Remove from reading list' : 'Save to reading list'}
          >
            {isBookmarked ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}
            {isBookmarked ? 'Saved' : 'Save'}
          </button>
        </div>
      </aside>
    </div>
  );
}
