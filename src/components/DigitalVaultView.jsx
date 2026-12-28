import React, { useState, useEffect, useMemo } from 'react';
import {
  Box,
  Paper,
  Card,
  CardContent,
  CardActions,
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
  Skeleton,
  InputAdornment,
} from '@mui/material';
import PublicIcon from '@mui/icons-material/Public';
import HeadphonesIcon from '@mui/icons-material/Headphones';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import MenuBookIcon from '@mui/icons-material/MenuBook';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import CloseIcon from '@mui/icons-material/Close';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import SearchIcon from '@mui/icons-material/Search';
import { api } from '../lib/api';

const TYPES = ['All', 'E-Book', 'Journal', 'Audiobook', 'Reference'];

function typeIcon(type) {
  if (type === 'Audiobook') return <HeadphonesIcon color="primary" />;
  if (type === 'Journal') return <DescriptionOutlinedIcon color="primary" />;
  if (type === 'Reference') return <PublicIcon color="primary" />;
  return <MenuBookIcon color="primary" />;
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

  useEffect(() => { load(); }, []);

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
      prev.map((item) => (item.id === res.id ? { ...item, accessCount: Number(item.accessCount || 0) + 1 } : item))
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

  const [deleteTarget, setDeleteTarget] = useState(null);

  function handleDelete(res) {
    setDeleteTarget(res);
  }

  async function confirmDeleteResource() {
    if (!deleteTarget) return;
    const res = deleteTarget;
    setDeleteTarget(null);
    try {
      await api.deleteDigitalResource(res.id);
      onNotify?.('Resource removed.');
      await load();
    } catch (err) {
      onNotify?.(err.message, 'error');
    }
  }

  return (
    <Stack spacing={3}>
      <Stack direction={{ xs: 'column', sm: 'row' }}   spacing={2} sx={{justifyContent: 'space-between', alignItems: { sm: 'center' }}}>
        <Box>
          <Typography variant="h4" sx={{ fontSize: { xs: '1.5rem', md: '1.85rem' } }}>Digital Vault</Typography>
          <Typography variant="body2" color="text.secondary">
            Open-access e-books, peer-reviewed journals, audiobooks, and university reference archives.
          </Typography>
        </Box>
        {isAdmin && (
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setShowAdd(true)}>
            Add Digital Resource
          </Button>
        )}
      </Stack>

      <Stack direction={{ xs: 'column', sm: 'row' }}   spacing={2} sx={{justifyContent: 'space-between', alignItems: { sm: 'center' }}}>
        <Stack direction="row" spacing={1}  useFlexGap sx={{flexWrap: 'wrap'}}>
          {TYPES.map((t) => (
            <Chip
              key={t}
              label={t}
              color={typeFilter === t ? 'primary' : 'default'}
              variant={typeFilter === t ? 'filled' : 'outlined'}
              onClick={() => setTypeFilter(t)}
            />
          ))}
        </Stack>
        <TextField
          size="small"
          placeholder="Search e-books & journals…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          sx={{ minWidth: 230 }}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" color="action" />
                </InputAdornment>
              ),
            },
          }}
        />
      </Stack>

      {loading ? (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(3, 1fr)' }, gap: 2 }}>
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} variant="rounded" height={200} />)}
        </Box>
      ) : visible.length === 0 ? (
        <Paper variant="outlined" sx={{ p: 5, textAlign: 'center' }}>
          <Typography variant="h6" sx={{ mb: 0.5 }}>No digital resources match</Typography>
          <Typography variant="body2" color="text.secondary">Try another category or clear your search term.</Typography>
        </Paper>
      ) : (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(3, 1fr)' }, gap: 2 }}>
          {visible.map((r) => (
            <Card key={r.id} variant="outlined" sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
              <CardContent sx={{ flex: 1 }}>
                <Stack direction="row" sx={{justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.5}}>
                  <Box sx={{ p: 1, borderRadius: 2, bgcolor: 'action.hover', display: 'inline-flex' }}>
                    {typeIcon(r.type)}
                  </Box>
                  <Stack direction="row" spacing={0.5} sx={{alignItems: 'center'}}>
                    <Chip label={r.format} size="small" variant="outlined" />
                    {isAdmin && (
                      <IconButton size="small" color="error" aria-label="Delete resource" onClick={() => handleDelete(r)}>
                        <DeleteOutlineIcon fontSize="small" />
                      </IconButton>
                    )}
                  </Stack>
                </Stack>
                <Typography variant="overline" color="secondary" sx={{ fontWeight: 700, letterSpacing: '0.06em' }}>
                  {r.type} · {r.category}
                </Typography>
                <Typography variant="h6" sx={{ fontFamily: "'Fraunces', Georgia, serif", fontSize: '1.1rem', mb: 0.25 }}>
                  {r.title}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
                  {r.author}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.84rem', lineHeight: 1.55 }}>
                  {r.description}
                </Typography>
              </CardContent>
              <CardActions sx={{ px: 2, py: 1.5, borderTop: 1, borderColor: 'divider', justifyContent: 'space-between' }}>
                <Stack direction="row" spacing={0.5} sx={{alignItems: 'center'}}>
                  <VisibilityOutlinedIcon sx={{ fontSize: 15, color: 'text.secondary' }} />
                  <Typography variant="caption" color="text.secondary">{r.accessCount || 0} opens</Typography>
                </Stack>
                <Button
                  component="a"
                  href={r.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  variant="contained"
                  size="small"
                  endIcon={<OpenInNewIcon fontSize="small" />}
                  onClick={() => handleOpen(r)}
                >
                  Open
                </Button>
              </CardActions>
            </Card>
          ))}
        </Box>
      )}

      <Dialog open={showAdd} onClose={() => setShowAdd(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontFamily: "'Fraunces', Georgia, serif" }}>
          Add Digital Resource
          <IconButton onClick={() => setShowAdd(false)} size="small"><CloseIcon /></IconButton>
        </DialogTitle>
        <form onSubmit={handleAdd}>
          <DialogContent dividers>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
              <TextField label="Title" required fullWidth size="small" sx={{ gridColumn: { sm: 'span 2' } }} value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
              <TextField label="Author / Publisher" required fullWidth size="small" value={form.author} onChange={(e) => setForm((f) => ({ ...f, author: e.target.value }))} />
              <TextField select label="Resource Type" fullWidth size="small" value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}>
                {['E-Book', 'Journal', 'Audiobook', 'Reference'].map((opt) => <MenuItem key={opt} value={opt}>{opt}</MenuItem>)}
              </TextField>
              <TextField label="Category" fullWidth size="small" value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} />
              <TextField label="Format" fullWidth size="small" value={form.format} onChange={(e) => setForm((f) => ({ ...f, format: e.target.value }))} placeholder="PDF / EPUB / Web" />
              <TextField label="HTTPS URL" type="url" required fullWidth size="small" sx={{ gridColumn: { sm: 'span 2' } }} placeholder="https://..." value={form.url} onChange={(e) => setForm((f) => ({ ...f, url: e.target.value }))} />
              <TextField label="Description" multiline rows={3} fullWidth size="small" sx={{ gridColumn: { sm: 'span 2' } }} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
            </Box>
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2 }}>
            <Button onClick={() => setShowAdd(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={saving}>{saving ? 'Adding…' : 'Add Resource'}</Button>
          </DialogActions>
        </form>
      </Dialog>

      <Dialog open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Delete Digital Resource?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            Permanently remove {deleteTarget?.title ? `"${deleteTarget.title}"` : 'this resource'} from the Digital Vault?
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setDeleteTarget(null)}>Cancel</Button>
          <Button onClick={confirmDeleteResource} color="error" variant="contained" disabled={saving}>
            {saving ? 'Deleting…' : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
