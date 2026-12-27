import React, { useState, useEffect, useMemo } from 'react';
import {
  Globe,
  Headphones,
  FileText,
  BookOpen,
  ExternalLink,
  Plus,
  Trash2,
  X,
  Eye,
} from 'lucide-react';
import { api } from '../lib/api';

const TYPES = ['All', 'E-Book', 'Journal', 'Audiobook', 'Reference'];

function typeIcon(type) {
  if (type === 'Audiobook') return <Headphones size={18} />;
  if (type === 'Journal') return <FileText size={18} />;
  if (type === 'Reference') return <Globe size={18} />;
  return <BookOpen size={18} />;
}

export default function DigitalVaultView({ isAdmin, onNotify }) {
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: '',
    author: '',
    type: 'E-Book',
    category: 'Technology',
    format: 'PDF / Web',
    url: '',
    description: '',
  });

  async function load() {
    setLoading(true);
    try {
      const data = await api.getDigitalResources();
      setResources(data.resources || []);
    } catch (err) {
      onNotify?.(err.message || 'Unable to load digital vault', 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return resources.filter((r) => {
      if (typeFilter !== 'All' && r.type !== typeFilter) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.author.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q)
      );
    });
  }, [resources, typeFilter, search]);

  async function handleOpen(res) {
    api.trackDigitalOpen(res.id).catch(() => {});
    setResources((prev) =>
      prev.map((item) =>
        item.id === res.id ? { ...item, accessCount: Number(item.accessCount || 0) + 1 } : item
      )
    );
  }

  async function handleAdd(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.addDigitalResource(form);
      onNotify?.(`Added "${form.title}" to Digital Vault.`);
      setShowAdd(false);
      setForm({ title: '', author: '', type: 'E-Book', category: 'Technology', format: 'PDF / Web', url: '', description: '' });
      await load();
    } catch (err) {
      onNotify?.(err.message || 'Could not add resource', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(res) {
    if (!window.confirm(`Remove "${res.title}" from Digital Vault?`)) return;
    try {
      await api.deleteDigitalResource(res.id);
      onNotify?.('Resource removed.');
      await load();
    } catch (err) {
      onNotify?.(err.message, 'error');
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Digital Vault</h1>
          <p className="page-subtitle">
            Open-access e-books, peer-reviewed journals, audiobooks, and university reference archives.
          </p>
        </div>
        {isAdmin && (
          <button type="button" className="btn btn-primary" onClick={() => setShowAdd(true)}>
            <Plus size={16} /> Add Digital Resource
          </button>
        )}
      </div>

      <div className="filter-bar">
        <div className="category-chips">
          {TYPES.map((t) => (
            <button
              key={t}
              type="button"
              className={`chip ${typeFilter === t ? 'active' : ''}`}
              onClick={() => setTypeFilter(t)}
            >
              {t}
            </button>
          ))}
        </div>
        <input
          type="search"
          placeholder="Search e-books & journals…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="select-input"
          style={{ minWidth: 220, borderRadius: 99 }}
        />
      </div>

      {loading ? (
        <div className="skeleton-grid">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skeleton-card" style={{ height: 190 }} />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div className="empty-state">
          <h3>No digital resources match</h3>
          <p>Try another category or clear your search term.</p>
        </div>
      ) : (
        <div className="digital-grid">
          {visible.map((r) => (
            <article key={r.id} className="panel digital-card" style={{ marginBottom: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                <div className="digital-icon-box">{typeIcon(r.type)}</div>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <span className="badge badge-neutral">{r.format}</span>
                  {isAdmin && (
                    <button
                      type="button"
                      className="close-icon-btn"
                      aria-label="Delete resource"
                      onClick={() => handleDelete(r)}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
              <div className="book-category-label" style={{ marginTop: 12 }}>
                {r.type} · {r.category}
              </div>
              <h3 style={{ fontSize: '1.12rem', marginBottom: 4 }}>{r.title}</h3>
              <p className="table-secondary" style={{ marginBottom: 10 }}>{r.author}</p>
              <p style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)', lineHeight: 1.55, flex: 1 }}>
                {r.description}
              </p>
              <div className="book-card-footer" style={{ marginTop: 14 }}>
                <span className="table-secondary" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Eye size={13} /> {r.accessCount || 0} opens
                </span>
                <a
                  href={r.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary btn-sm"
                  style={{ textDecoration: 'none' }}
                  onClick={() => handleOpen(r)}
                >
                  Open <ExternalLink size={13} />
                </a>
              </div>
            </article>
          ))}
        </div>
      )}

      {showAdd && (
        <div className="overlay" role="dialog" aria-modal="true" aria-label="Add digital resource">
          <div className="modal" style={{ maxWidth: 540 }}>
            <div className="modal-header">
              <h2>Add Digital Resource</h2>
              <button type="button" className="close-icon-btn" onClick={() => setShowAdd(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleAdd}>
              <div className="modal-body">
                <div className="form-grid">
                  <div className="form-field full">
                    <label htmlFor="dig-title">Title *</label>
                    <input id="dig-title" required value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
                  </div>
                  <div className="form-field">
                    <label htmlFor="dig-author">Author / Publisher *</label>
                    <input id="dig-author" required value={form.author} onChange={(e) => setForm((f) => ({ ...f, author: e.target.value }))} />
                  </div>
                  <div className="form-field">
                    <label htmlFor="dig-type">Resource Type</label>
                    <select id="dig-type" value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}>
                      <option>E-Book</option>
                      <option>Journal</option>
                      <option>Audiobook</option>
                      <option>Reference</option>
                    </select>
                  </div>
                  <div className="form-field">
                    <label htmlFor="dig-cat">Category</label>
                    <input id="dig-cat" value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} />
                  </div>
                  <div className="form-field">
                    <label htmlFor="dig-fmt">Format</label>
                    <input id="dig-fmt" value={form.format} onChange={(e) => setForm((f) => ({ ...f, format: e.target.value }))} placeholder="PDF / EPUB / Web" />
                  </div>
                  <div className="form-field full">
                    <label htmlFor="dig-url">HTTPS URL *</label>
                    <input id="dig-url" type="url" required placeholder="https://..." value={form.url} onChange={(e) => setForm((f) => ({ ...f, url: e.target.value }))} />
                  </div>
                  <div className="form-field full">
                    <label htmlFor="dig-desc">Description</label>
                    <textarea id="dig-desc" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowAdd(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Adding…' : 'Add Resource'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
