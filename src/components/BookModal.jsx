import React, { useState, useEffect } from 'react';
import { X, Search, Sparkles } from 'lucide-react';
import { searchInternetCover, lookupBookByIsbn } from '../lib/covers';

const CATEGORIES = ['Fiction', 'Science', 'History', 'Technology', 'Philosophy', 'Economics'];

const COVER_PRESETS = [
  { label: 'Botanical Forest (Fiction)', value: '/images/cover-fiction.jpg' },
  { label: 'Celestial Brass (Science)', value: '/images/cover-science.jpg' },
  { label: 'Classical Arches (History)', value: '/images/cover-history.jpg' },
  { label: 'Swiss Grid (Technology)', value: '/images/cover-tech.jpg' },
  { label: 'Balance Scales (Philosophy)', value: '/images/cover-philosophy.jpg' },
  { label: 'Ascending Steps (Economics)', value: '/images/cover-business.jpg' },
];

export default function BookModal({ book, onClose, onSave }) {
  const isEditing = Boolean(book);
  const [form, setForm] = useState({
    title: '',
    author: '',
    isbn: '',
    category: 'Fiction',
    publisher: '',
    publishYear: String(new Date().getFullYear()),
    language: 'English',
    shelfLocation: '',
    totalCopies: '3',
    rating: '4.6',
    coverUrl: '/images/cover-fiction.jpg',
    description: '',
  });
  const [saving, setSaving] = useState(false);
  const [searchingCover, setSearchingCover] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (book) {
      setForm({
        title: book.title || '',
        author: book.author || '',
        isbn: book.isbn || '',
        category: book.category || 'Fiction',
        publisher: book.publisher || '',
        publishYear: String(book.publishYear || new Date().getFullYear()),
        language: book.language || 'English',
        shelfLocation: book.shelfLocation || '',
        totalCopies: String(book.totalCopies ?? 1),
        rating: String(book.rating ?? 4.5),
        coverUrl: book.coverUrl || '/images/cover-fiction.jpg',
        description: book.description || '',
      });
    }
  }, [book]);

  function handleChange(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (!form.title.trim() || !form.author.trim() || !form.isbn.trim() || !form.shelfLocation.trim()) {
      setError('Please fill in Title, Author, ISBN, and Shelf Location.');
      return;
    }
    setSaving(true);
    try {
      await onSave({
        ...form,
        title: form.title.trim(),
        author: form.author.trim(),
        isbn: form.isbn.trim(),
        publisher: form.publisher.trim(),
        language: form.language.trim() || 'English',
        shelfLocation: form.shelfLocation.trim().toUpperCase(),
        publishYear: Number(form.publishYear) || new Date().getFullYear(),
        totalCopies: Math.max(1, Number(form.totalCopies) || 1),
        rating: Math.min(5, Math.max(1, Number(form.rating) || 4.5)),
        description: form.description.trim(),
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Could not save book.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="book-modal-title">
      <div className="modal">
        <div className="modal-header">
          <h2 id="book-modal-title">{isEditing ? 'Edit Catalog Book' : 'Add New Book'}</h2>
          <button type="button" className="close-icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={20} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {error && (
              <div className="inline-banner" role="alert" style={{ background: '#fbeaea', color: '#9b2c2c', borderColor: 'rgba(155,44,44,0.25)' }}>
                {error}
              </div>
            )}
            <div className="form-grid">
              <div className="form-field full">
                <label htmlFor="bk-title">Book Title *</label>
                <input
                  id="bk-title"
                  maxLength={200}
                  value={form.title}
                  onChange={(e) => handleChange('title', e.target.value)}
                  placeholder="e.g., The Discovery of India"
                  required
                />
              </div>
              <div className="form-field">
                <label htmlFor="bk-author">Author *</label>
                <input
                  id="bk-author"
                  maxLength={150}
                  value={form.author}
                  onChange={(e) => handleChange('author', e.target.value)}
                  placeholder="e.g., Jawaharlal Nehru"
                  required
                />
              </div>
              <div className="form-field">
                <label htmlFor="bk-isbn">ISBN * (Smart Add)</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    id="bk-isbn"
                    className="mono"
                    maxLength={32}
                    value={form.isbn}
                    onChange={(e) => handleChange('isbn', e.target.value)}
                    placeholder="978-0143031031"
                    required
                    style={{ flex: 1, minWidth: 0 }}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={searchingCover || form.isbn.replace(/[^0-9Xx]/g, '').length < 10}
                    title="Auto-fill book details & cover from ISBN"
                    onClick={async () => {
                      setError('');
                      setSearchingCover(true);
                      try {
                        const info = await lookupBookByIsbn(form.isbn);
                        if (!info) {
                          setError('No metadata found for this ISBN.');
                        } else {
                          setForm((prev) => ({
                            ...prev,
                            title: info.title || prev.title,
                            author: info.author || prev.author,
                            publisher: info.publisher || prev.publisher,
                            publishYear: info.publishYear || prev.publishYear,
                            coverUrl: info.coverUrl || prev.coverUrl,
                            description: info.description || prev.description,
                          }));
                        }
                      } catch {
                        setError('Could not fetch ISBN metadata right now.');
                      } finally {
                        setSearchingCover(false);
                      }
                    }}
                  >
                    <Sparkles size={13} /> {searchingCover ? '…' : 'Fetch'}
                  </button>
                </div>
              </div>
              <div className="form-field">
                <label htmlFor="bk-cat">Category *</label>
                <select
                  id="bk-cat"
                  value={form.category}
                  onChange={(e) => handleChange('category', e.target.value)}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="bk-shelf">Shelf Call Number *</label>
                <input
                  id="bk-shelf"
                  className="mono"
                  maxLength={40}
                  value={form.shelfLocation}
                  onChange={(e) => handleChange('shelfLocation', e.target.value)}
                  placeholder="H-315"
                  required
                />
              </div>
              <div className="form-field">
                <label htmlFor="bk-copies">Total Copies *</label>
                <input
                  id="bk-copies"
                  type="number"
                  min={1}
                  max={500}
                  value={form.totalCopies}
                  onChange={(e) => handleChange('totalCopies', e.target.value)}
                  required
                />
              </div>
              <div className="form-field">
                <label htmlFor="bk-year">Publish Year</label>
                <input
                  id="bk-year"
                  type="number"
                  min={100}
                  max={2100}
                  value={form.publishYear}
                  onChange={(e) => handleChange('publishYear', e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="bk-pub">Publisher</label>
                <input
                  id="bk-pub"
                  maxLength={120}
                  value={form.publisher}
                  onChange={(e) => handleChange('publisher', e.target.value)}
                  placeholder="Penguin Classics"
                />
              </div>
              <div className="form-field">
                <label htmlFor="bk-lang">Language</label>
                <input
                  id="bk-lang"
                  maxLength={60}
                  value={form.language}
                  onChange={(e) => handleChange('language', e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="bk-rating">Rating (1–5)</label>
                <input
                  id="bk-rating"
                  type="number"
                  step="0.1"
                  min={1}
                  max={5}
                  value={form.rating}
                  onChange={(e) => handleChange('rating', e.target.value)}
                />
              </div>
              <div className="form-field full">
                <label htmlFor="bk-cover">Cover Image URL (or search from internet)</label>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <input
                    id="bk-cover"
                    maxLength={2048}
                    value={form.coverUrl}
                    onChange={(e) => handleChange('coverUrl', e.target.value)}
                    placeholder="https://covers.openlibrary.org/..."
                    style={{ flex: 1, minWidth: 200 }}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={searchingCover || (!form.title.trim() && !form.isbn.trim())}
                    onClick={async () => {
                      setError('');
                      setSearchingCover(true);
                      try {
                        const found = await searchInternetCover({
                          title: form.title,
                          author: form.author,
                          isbn: form.isbn,
                        });
                        if (found) handleChange('coverUrl', found);
                        else setError('No cover found online for this title/ISBN. You can pick a preset below.');
                      } catch {
                        setError('Could not reach cover search right now.');
                      } finally {
                        setSearchingCover(false);
                      }
                    }}
                  >
                    <Search size={14} /> {searchingCover ? 'Searching…' : 'Find Cover'}
                  </button>
                  <select
                    aria-label="Fallback cover preset"
                    value={COVER_PRESETS.some((p) => p.value === form.coverUrl) ? form.coverUrl : ''}
                    onChange={(e) => {
                      if (e.target.value) handleChange('coverUrl', e.target.value);
                    }}
                    style={{ maxWidth: 190 }}
                  >
                    <option value="">Or pick preset…</option>
                    {COVER_PRESETS.map((p) => (
                      <option key={p.value} value={p.value}>{p.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="form-field full">
                <label htmlFor="bk-desc">Synopsis / Notes</label>
                <textarea
                  id="bk-desc"
                  maxLength={2000}
                  value={form.description}
                  onChange={(e) => handleChange('description', e.target.value)}
                  placeholder="Brief overview of this edition for readers..."
                />
              </div>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : isEditing ? 'Save Changes' : 'Add to Catalog'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
