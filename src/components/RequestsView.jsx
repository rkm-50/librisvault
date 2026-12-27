import React, { useState, useEffect } from 'react';
import { ThumbsUp, Plus, Lightbulb, Trash2, X } from 'lucide-react';
import { api } from '../lib/api';

const CATEGORIES = ['Fiction', 'Science', 'History', 'Technology', 'Philosophy', 'Economics'];

const STATUS_BADGE = {
  pending: 'badge-warn',
  approved: 'badge-info',
  ordered: 'badge-info',
  available: 'badge-ok',
  declined: 'badge-danger',
};

export default function RequestsView({ user, isAdmin, onSignIn, onNotify }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: '',
    author: '',
    isbn: '',
    category: 'Fiction',
    reason: '',
  });

  async function load() {
    setLoading(true);
    try {
      const data = await api.getRequests();
      setItems(data.requests || []);
    } catch (err) {
      onNotify?.(err.message || 'Unable to load requests', 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.createRequest(form);
      onNotify?.(`Suggested "${form.title}" for acquisition!`);
      setShowModal(false);
      setForm({ title: '', author: '', isbn: '', category: 'Fiction', reason: '' });
      await load();
    } catch (err) {
      onNotify?.(err.message || 'Could not submit request', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleUpvote(item) {
    if (!user) {
      onSignIn();
      return;
    }
    try {
      const res = await api.toggleUpvoteRequest(item.id);
      setItems((prev) =>
        prev
          .map((r) => {
            if (r.id !== item.id) return r;
            const nextList = new Set(r.upvoterUids || []);
            if (res.voted) nextList.add(user.uid);
            else nextList.delete(user.uid);
            return { ...r, upvoterUids: [...nextList], upvoteCount: res.upvoteCount };
          })
          .sort((a, b) => b.upvoteCount - a.upvoteCount)
      );
    } catch (err) {
      onNotify?.(err.message, 'error');
    }
  }

  async function handleStatusChange(item, nextStatus) {
    try {
      await api.updateRequestStatus(item.id, nextStatus, '');
      setItems((prev) =>
        prev.map((r) => (r.id === item.id ? { ...r, status: nextStatus } : r))
      );
      onNotify?.(`Updated "${item.title}" → ${nextStatus}`);
    } catch (err) {
      onNotify?.(err.message, 'error');
    }
  }

  async function handleDelete(item) {
    if (!window.confirm(`Remove suggestion for "${item.title}"?`)) return;
    try {
      await api.deleteRequest(item.id);
      setItems((prev) => prev.filter((r) => r.id !== item.id));
      onNotify?.('Request deleted.');
    } catch (err) {
      onNotify?.(err.message, 'error');
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Book Requests &amp; Wishlist</h1>
          <p className="page-subtitle">
            Suggest titles for the library to purchase and upvote requests from fellow readers.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => (user ? setShowModal(true) : onSignIn())}
        >
          <Plus size={16} /> Suggest a Book
        </button>
      </div>

      {loading ? (
        <div className="skeleton-grid">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="skeleton-card" style={{ height: 120 }} />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon"><Lightbulb size={22} /></div>
          <h3>No book suggestions yet</h3>
          <p>Be the first to recommend a book for the next library order.</p>
          <button type="button" className="btn btn-primary" onClick={() => (user ? setShowModal(true) : onSignIn())}>
            Suggest a Book
          </button>
        </div>
      ) : (
        <div className="panel">
          <div className="requests-list">
            {items.map((item) => {
              const voted = user && (item.upvoterUids || []).includes(user.uid);
              return (
                <div key={item.id} className="request-row">
                  <button
                    type="button"
                    className={`upvote-btn ${voted ? 'voted' : ''}`}
                    onClick={() => handleUpvote(item)}
                    aria-label="Upvote book request"
                  >
                    <ThumbsUp size={15} />
                    <strong>{item.upvoteCount}</strong>
                  </button>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: '1.02rem' }}>{item.title}</strong>
                      <span className={`badge ${STATUS_BADGE[item.status] || 'badge-neutral'}`}>
                        {item.status}
                      </span>
                      <span className="badge badge-neutral">{item.category}</span>
                    </div>
                    <div className="table-secondary" style={{ marginTop: 2 }}>
                      by {item.author} · Suggested by {item.requestedByName}
                    </div>
                    {item.reason && (
                      <p style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)', marginTop: 6 }}>
                        &ldquo;{item.reason}&rdquo;
                      </p>
                    )}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                    {isAdmin && (
                      <select
                        className="select-input"
                        value={item.status}
                        aria-label="Moderation status"
                        onChange={(e) => handleStatusChange(item, e.target.value)}
                      >
                        <option value="pending">Pending</option>
                        <option value="approved">Approved</option>
                        <option value="ordered">Ordered</option>
                        <option value="available">Available</option>
                        <option value="declined">Declined</option>
                      </select>
                    )}
                    {(isAdmin || (user && item.requestedByUid === user.uid)) && (
                      <button
                        type="button"
                        className="close-icon-btn"
                        aria-label="Delete request"
                        onClick={() => handleDelete(item)}
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {showModal && (
        <div className="overlay" role="dialog" aria-modal="true" aria-label="Suggest a book">
          <div className="modal" style={{ maxWidth: 480 }}>
            <div className="modal-header">
              <h2>Suggest a Book</h2>
              <button type="button" className="close-icon-btn" onClick={() => setShowModal(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                <div className="form-grid">
                  <div className="form-field full">
                    <label htmlFor="rq-title">Book Title *</label>
                    <input id="rq-title" required maxLength={200} value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
                  </div>
                  <div className="form-field">
                    <label htmlFor="rq-author">Author *</label>
                    <input id="rq-author" required maxLength={150} value={form.author} onChange={(e) => setForm((f) => ({ ...f, author: e.target.value }))} />
                  </div>
                  <div className="form-field">
                    <label htmlFor="rq-cat">Category</label>
                    <select id="rq-cat" value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}>
                      {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="form-field full">
                    <label htmlFor="rq-isbn">ISBN (Optional)</label>
                    <input id="rq-isbn" className="mono" maxLength={32} value={form.isbn} onChange={(e) => setForm((f) => ({ ...f, isbn: e.target.value }))} />
                  </div>
                  <div className="form-field full">
                    <label htmlFor="rq-reason">Why should the library add this book?</label>
                    <textarea id="rq-reason" maxLength={500} value={form.reason} onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))} placeholder="Course reading, popular demand, reference value…" />
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Submitting…' : 'Submit Suggestion'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
