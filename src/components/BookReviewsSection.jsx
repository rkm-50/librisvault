import React, { useState, useEffect } from 'react';
import { Star, Trash2, MessageSquare } from 'lucide-react';
import { api } from '../lib/api';

export default function BookReviewsSection({ bookId, user, isAdmin, onSignIn, onNotify }) {
  const [reviews, setReviews] = useState([]);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function load() {
    if (!bookId) return;
    try {
      const data = await api.getBookReviews(bookId);
      setReviews(data.reviews || []);
    } catch {
      // silent
    }
  }

  useEffect(() => {
    load();
  }, [bookId]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!user) {
      onSignIn();
      return;
    }
    if (!comment.trim()) return;
    setSubmitting(true);
    try {
      await api.addBookReview(bookId, { rating, comment: comment.trim() });
      setComment('');
      onNotify?.('Review posted! Thank you for sharing.');
      await load();
    } catch (err) {
      onNotify?.(err.message || 'Could not post review', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(revId) {
    try {
      await api.deleteReview(revId);
      setReviews((prev) => prev.filter((r) => r.id !== revId));
      onNotify?.('Review deleted.');
    } catch (err) {
      onNotify?.(err.message, 'error');
    }
  }

  return (
    <div style={{ marginTop: 22, paddingTop: 18, borderTop: '1px solid var(--border-light)' }}>
      <h3 style={{ fontSize: '0.95rem', marginBottom: 12, fontFamily: 'var(--font-sans)', display: 'flex', alignItems: 'center', gap: 6 }}>
        <MessageSquare size={15} color="#1e4d3b" /> Reader Reviews ({reviews.length})
      </h3>

      <form onSubmit={handleSubmit} className="review-form">
        <div className="star-picker" role="group" aria-label="Rate this book">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              className="star-btn"
              onClick={() => setRating(n)}
              aria-label={`${n} star`}
            >
              <Star
                size={18}
                fill={n <= rating ? '#d9a75c' : 'transparent'}
                color={n <= rating ? '#d9a75c' : '#b7b0a2'}
              />
            </button>
          ))}
          <span className="table-secondary" style={{ marginLeft: 6 }}>{rating}/5</span>
        </div>
        <textarea
          rows={2}
          maxLength={1000}
          placeholder={user ? 'Write a short review for fellow readers…' : 'Sign in to leave a review…'}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          className="review-textarea"
        />
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button type="submit" className="btn btn-primary btn-sm" disabled={submitting}>
            {submitting ? 'Posting…' : user ? 'Post Review' : 'Sign in & Review'}
          </button>
        </div>
      </form>

      <div className="reviews-list">
        {reviews.length === 0 ? (
          <p className="table-secondary" style={{ padding: '8px 0' }}>No reviews yet — be the first to rate this edition.</p>
        ) : (
          reviews.map((r) => (
            <div key={r.id} className="review-item">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <strong style={{ fontSize: '0.84rem' }}>{r.userName}</strong>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, fontSize: '0.76rem', color: '#b47b2b', fontWeight: 700 }}>
                    <Star size={12} fill="#d9a75c" color="#d9a75c" /> {r.rating}
                  </span>
                </div>
                {(isAdmin || (user && r.userUid === user.uid)) && (
                  <button type="button" className="close-icon-btn" style={{ width: 24, height: 24 }} onClick={() => handleDelete(r.id)}>
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
              <p style={{ fontSize: '0.83rem', color: 'var(--ink-secondary)', marginTop: 4, lineHeight: 1.5 }}>{r.comment}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
