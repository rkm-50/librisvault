import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  MenuItem,
  Button,
  IconButton,
  Alert,
  Box,
  Stack,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import SearchIcon from '@mui/icons-material/Search';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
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
    <Dialog open onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontFamily: "'Fraunces', Georgia, serif" }}>
        {isEditing ? 'Edit Catalog Book' : 'Add New Book'}
        <IconButton onClick={onClose} aria-label="Close modal" size="small">
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <form onSubmit={handleSubmit}>
        <DialogContent dividers>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
            <TextField
              label="Book Title"
              required
              fullWidth
              size="small"
              sx={{ gridColumn: { sm: 'span 2' } }}
              value={form.title}
              onChange={(e) => handleChange('title', e.target.value)}
              placeholder="e.g., The Discovery of India"
              slotProps={{ htmlInput: { maxLength: 200 } }}
            />
            <TextField
              label="Author"
              required
              fullWidth
              size="small"
              value={form.author}
              onChange={(e) => handleChange('author', e.target.value)}
              placeholder="e.g., Jawaharlal Nehru"
              slotProps={{ htmlInput: { maxLength: 150 } }}
            />
            <Stack direction="row" spacing={1}>
              <TextField
                label="ISBN (Smart Add)"
                required
                fullWidth
                size="small"
                value={form.isbn}
                onChange={(e) => handleChange('isbn', e.target.value)}
                placeholder="978-0143031031"
                slotProps={{ htmlInput: { maxLength: 32, style: { fontFamily: "'JetBrains Mono', monospace" } } }}
              />
              <Button
                variant="outlined"
                size="small"
                startIcon={<AutoAwesomeIcon />}
                disabled={searchingCover || form.isbn.replace(/[^0-9Xx]/g, '').length < 10}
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
                sx={{ whiteSpace: 'nowrap' }}
              >
                {searchingCover ? '…' : 'Fetch'}
              </Button>
            </Stack>

            <TextField select label="Category" required fullWidth size="small" value={form.category} onChange={(e) => handleChange('category', e.target.value)}>
              {CATEGORIES.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
            </TextField>
            <TextField
              label="Shelf Call Number"
              required
              fullWidth
              size="small"
              value={form.shelfLocation}
              onChange={(e) => handleChange('shelfLocation', e.target.value)}
              placeholder="H-315"
              slotProps={{ htmlInput: { maxLength: 40, style: { fontFamily: "'JetBrains Mono', monospace" } } }}
            />
            <TextField
              label="Total Copies"
              type="number"
              required
              fullWidth
              size="small"
              value={form.totalCopies}
              onChange={(e) => handleChange('totalCopies', e.target.value)}
              slotProps={{ htmlInput: { min: 1, max: 500 } }}
            />
            <TextField
              label="Publish Year"
              type="number"
              fullWidth
              size="small"
              value={form.publishYear}
              onChange={(e) => handleChange('publishYear', e.target.value)}
              slotProps={{ htmlInput: { min: 100, max: 2100 } }}
            />
            <TextField
              label="Publisher"
              fullWidth
              size="small"
              value={form.publisher}
              onChange={(e) => handleChange('publisher', e.target.value)}
              placeholder="Penguin Classics"
              slotProps={{ htmlInput: { maxLength: 120 } }}
            />
            <TextField
              label="Language"
              fullWidth
              size="small"
              value={form.language}
              onChange={(e) => handleChange('language', e.target.value)}
              slotProps={{ htmlInput: { maxLength: 60 } }}
            />
            <TextField
              label="Rating (1–5)"
              type="number"
              fullWidth
              size="small"
              value={form.rating}
              onChange={(e) => handleChange('rating', e.target.value)}
              slotProps={{ htmlInput: { step: 0.1, min: 1, max: 5 } }}
            />

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ gridColumn: { sm: 'span 2' } }}>
              <TextField
                label="Cover Image URL"
                fullWidth
                size="small"
                value={form.coverUrl}
                onChange={(e) => handleChange('coverUrl', e.target.value)}
                placeholder="https://covers.openlibrary.org/..."
                slotProps={{ htmlInput: { maxLength: 2048 } }}
              />
              <Button
                variant="outlined"
                startIcon={<SearchIcon />}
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
                    else setError('No cover found online for this title/ISBN. You can pick a preset.');
                  } catch {
                    setError('Could not reach cover search right now.');
                  } finally {
                    setSearchingCover(false);
                  }
                }}
                sx={{ whiteSpace: 'nowrap' }}
              >
                {searchingCover ? 'Searching…' : 'Find Cover'}
              </Button>
              <TextField
                select
                label="Preset"
                size="small"
                value={COVER_PRESETS.some((p) => p.value === form.coverUrl) ? form.coverUrl : ''}
                onChange={(e) => {
                  if (e.target.value) handleChange('coverUrl', e.target.value);
                }}
                sx={{ minWidth: 180 }}
              >
                <MenuItem value="">Pick preset…</MenuItem>
                {COVER_PRESETS.map((p) => <MenuItem key={p.value} value={p.value}>{p.label}</MenuItem>)}
              </TextField>
            </Stack>

            <TextField
              label="Synopsis / Notes"
              multiline
              rows={3}
              fullWidth
              size="small"
              sx={{ gridColumn: { sm: 'span 2' } }}
              value={form.description}
              onChange={(e) => handleChange('description', e.target.value)}
              placeholder="Brief overview of this edition for readers..."
              slotProps={{ htmlInput: { maxLength: 2000 } }}
            />
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={saving}>
            {saving ? 'Saving…' : isEditing ? 'Save Changes' : 'Add to Catalog'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
