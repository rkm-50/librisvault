import React, { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  Button,
  Chip,
  Stack,
  TextField,
  MenuItem,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Divider,
  Skeleton,
} from '@mui/material';
import ThumbUpOffAltIcon from '@mui/icons-material/ThumbUpOffAlt';
import ThumbUpAltIcon from '@mui/icons-material/ThumbUpAlt';
import AddIcon from '@mui/icons-material/Add';
import LightbulbOutlinedIcon from '@mui/icons-material/LightbulbOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import CloseIcon from '@mui/icons-material/Close';
import { api } from '../lib/api';

const CATEGORIES = ['Fiction', 'Science', 'History', 'Technology', 'Philosophy', 'Economics'];

const STATUS_COLOR = {
  pending: 'warning',
  approved: 'info',
  ordered: 'info',
  available: 'success',
  declined: 'error',
};

export default function RequestsView({ user, isAdmin, onSignIn, onNotify }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ title: '', author: '', isbn: '', category: 'Fiction', reason: '' });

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

  useEffect(() => { load(); }, []);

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
    if (!user) return onSignIn();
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
      setItems((prev) => prev.map((r) => (r.id === item.id ? { ...r, status: nextStatus } : r)));
      onNotify?.(`Updated "${item.title}" → ${nextStatus}`);
    } catch (err) {
      onNotify?.(err.message, 'error');
    }
  }

  const [deleteTarget, setDeleteTarget] = useState(null);

  function handleDelete(item) {
    setDeleteTarget(item);
  }

  async function confirmDeleteRequest() {
    if (!deleteTarget) return;
    const item = deleteTarget;
    setDeleteTarget(null);
    try {
      await api.deleteRequest(item.id);
      setItems((prev) => prev.filter((r) => r.id !== item.id));
      onNotify?.('Request deleted.');
    } catch (err) {
      onNotify?.(err.message, 'error');
    }
  }

  return (
    <Stack spacing={3}>
      <Stack direction={{ xs: 'column', sm: 'row' }}   spacing={2} sx={{justifyContent: 'space-between', alignItems: { sm: 'center' }}}>
        <Box>
          <Typography variant="h4" sx={{ fontSize: { xs: '1.5rem', md: '1.85rem' } }}>
            Book Requests &amp; Wishlist
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Suggest titles for the library to purchase and upvote requests from fellow readers.
          </Typography>
        </Box>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => (user ? setShowModal(true) : onSignIn())}>
          Suggest a Book
        </Button>
      </Stack>

      {loading ? (
        <Stack spacing={1.5}>
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} variant="rounded" height={96} />)}
        </Stack>
      ) : items.length === 0 ? (
        <Paper variant="outlined" sx={{ p: 6, textAlign: 'center', borderRadius: 4 }}>
          <LightbulbOutlinedIcon color="secondary" sx={{ fontSize: 40, mb: 1 }} />
          <Typography variant="h5" sx={{ mb: 0.75 }}>No book suggestions yet</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
            Be the first to recommend a book for the next library order.
          </Typography>
          <Button variant="contained" onClick={() => (user ? setShowModal(true) : onSignIn())}>
            Suggest a Book
          </Button>
        </Paper>
      ) : (
        <Paper variant="outlined">
          <Stack divider={<Divider />}>
            {items.map((item) => {
              const voted = user && (item.upvoterUids || []).includes(user.uid);
              return (
                <Stack key={item.id} direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{alignItems: { sm: 'center' }, p: 2.25}}>
                  <Button
                    variant={voted ? 'contained' : 'outlined'}
                    size="small"
                    onClick={() => handleUpvote(item)}
                    aria-label="Upvote book request"
                    sx={{ minWidth: 64, flexDirection: 'column', py: 0.75, lineHeight: 1.2 }}
                  >
                    {voted ? <ThumbUpAltIcon fontSize="small" /> : <ThumbUpOffAltIcon fontSize="small" />}
                    <strong>{item.upvoteCount}</strong>
                  </Button>

                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Stack direction="row" spacing={1}   useFlexGap sx={{alignItems: 'center', flexWrap: 'wrap'}}>
                      <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{item.title}</Typography>
                      <Chip label={item.status} size="small" color={STATUS_COLOR[item.status] || 'default'} sx={{ textTransform: 'capitalize' }} />
                      <Chip label={item.category} size="small" variant="outlined" />
                    </Stack>
                    <Typography variant="caption" color="text.secondary">
                      by {item.author} · Suggested by {item.requestedByName}
                    </Typography>
                    {item.reason && (
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75, fontStyle: 'italic' }}>
                        &ldquo;{item.reason}&rdquo;
                      </Typography>
                    )}
                  </Box>

                  <Stack direction="row" spacing={1} sx={{alignItems: 'center'}}>
                    {isAdmin && (
                      <TextField
                        select
                        size="small"
                        value={item.status}
                        onChange={(e) => handleStatusChange(item, e.target.value)}
                        sx={{ minWidth: 130 }}
                      >
                        {['pending', 'approved', 'ordered', 'available', 'declined'].map((st) => (
                          <MenuItem key={st} value={st} sx={{ textTransform: 'capitalize' }}>{st}</MenuItem>
                        ))}
                      </TextField>
                    )}
                    {(isAdmin || (user && item.requestedByUid === user.uid)) && (
                      <IconButton size="small" color="error" aria-label="Delete request" onClick={() => handleDelete(item)}>
                        <DeleteOutlineIcon fontSize="small" />
                      </IconButton>
                    )}
                  </Stack>
                </Stack>
              );
            })}
          </Stack>
        </Paper>
      )}

      <Dialog open={showModal} onClose={() => setShowModal(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontFamily: "'Fraunces', Georgia, serif" }}>
          Suggest a Book
          <IconButton onClick={() => setShowModal(false)} size="small"><CloseIcon /></IconButton>
        </DialogTitle>
        <form onSubmit={handleSubmit}>
          <DialogContent dividers>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
              <TextField label="Book Title" required fullWidth size="small" sx={{ gridColumn: { sm: 'span 2' } }} value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} slotProps={{ htmlInput: { maxLength: 200 } }} />
              <TextField label="Author" required fullWidth size="small" value={form.author} onChange={(e) => setForm((f) => ({ ...f, author: e.target.value }))} slotProps={{ htmlInput: { maxLength: 150 } }} />
              <TextField select label="Category" fullWidth size="small" value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}>
                {CATEGORIES.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
              </TextField>
              <TextField label="ISBN (Optional)" fullWidth size="small" sx={{ gridColumn: { sm: 'span 2' } }} value={form.isbn} onChange={(e) => setForm((f) => ({ ...f, isbn: e.target.value }))} slotProps={{ htmlInput: { maxLength: 32, style: { fontFamily: 'monospace' } } }} />
              <TextField label="Why should the library add this book?" multiline rows={3} fullWidth size="small" sx={{ gridColumn: { sm: 'span 2' } }} placeholder="Course reading, popular demand, reference value…" value={form.reason} onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))} slotProps={{ htmlInput: { maxLength: 500 } }} />
            </Box>
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2 }}>
            <Button onClick={() => setShowModal(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={saving}>{saving ? 'Submitting…' : 'Submit Suggestion'}</Button>
          </DialogActions>
        </form>
      </Dialog>

      <Dialog open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Delete Suggestion?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            Remove {deleteTarget?.title ? `"${deleteTarget.title}"` : 'this suggestion'} from the acquisition queue?
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setDeleteTarget(null)}>Cancel</Button>
          <Button onClick={confirmDeleteRequest} color="error" variant="contained" disabled={saving}>
            {saving ? 'Deleting…' : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
