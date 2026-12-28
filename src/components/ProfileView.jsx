import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import {
  Box,
  Paper,
  Typography,
  Button,
  Chip,
  Stack,
  TextField,
  Avatar,
  LinearProgress,
  Divider,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Alert,
} from '@mui/material';
import BookmarksOutlinedIcon from '@mui/icons-material/BookmarksOutlined';
import SaveOutlinedIcon from '@mui/icons-material/SaveOutlined';
import VerifiedUserOutlinedIcon from '@mui/icons-material/VerifiedUserOutlined';
import PrintOutlinedIcon from '@mui/icons-material/PrintOutlined';
import LocalOfferOutlinedIcon from '@mui/icons-material/LocalOfferOutlined';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import CheckIcon from '@mui/icons-material/Check';
import ShoppingBagOutlinedIcon from '@mui/icons-material/ShoppingBagOutlined';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import DownloadOutlinedIcon from '@mui/icons-material/DownloadOutlined';
import DeleteForeverOutlinedIcon from '@mui/icons-material/DeleteForeverOutlined';
import { api, setSessionToken } from '../lib/api';

export default function ProfileView({
  user,
  profile,
  privateProfile,
  coupon,
  activeLoansCount,
  unpaidFines,
  maxActiveLoans = 5,
  onSignIn,
  onSaveProfile,
  onOpenCart,
  onNotify,
  onAccountDeleted,
}) {
  const [form, setForm] = useState({ displayName: '', phone: '', address: '' });
  const [saving, setSaving] = useState(false);
  const [cardQr, setCardQr] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '' });
  const [pwdSaving, setPwdSaving] = useState(false);
  const [phoneError, setPhoneError] = useState('');
  const [exportingData, setExportingData] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);

  const cardCode = privateProfile?.membershipCode || 'LV-NEW';
  const couponCode = coupon?.code || 'WELCOME10';
  const couponBalance = Math.max(0, Number(coupon?.balance ?? 10));
  const couponUsed = Math.max(0, Number(coupon?.usedAmount ?? 0));

  useEffect(() => {
    setForm({
      displayName: profile?.displayName || user?.displayName || '',
      phone: privateProfile?.phone || '',
      address: privateProfile?.address || '',
    });
    setPhoneError('');
  }, [profile, privateProfile, user]);

  useEffect(() => {
    if (!user || !cardCode) return;
    let active = true;
    QRCode.toDataURL(cardCode, {
      width: 140,
      margin: 1,
      color: { dark: '#1a2420', light: '#ffffff' },
    })
      .then((url) => { if (active) setCardQr(url); })
      .catch(() => {});
    return () => { active = false; };
  }, [user, cardCode]);

  if (!user) {
    return (
      <Paper variant="outlined" sx={{ p: 6, textAlign: 'center', borderRadius: 4 }}>
        <BookmarksOutlinedIcon color="primary" sx={{ fontSize: 40, mb: 1 }} />
        <Typography variant="h5" sx={{ mb: 1 }}>Your Digital Library Card</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3, maxWidth: 420, mx: 'auto' }}>
          Sign In to receive your scannable QR membership pass, claim your WELCOME10 coupon, and update contact details.
        </Typography>
        <Button variant="contained" onClick={onSignIn}>Sign In</Button>
      </Paper>
    );
  }

  const quotaPct = Math.min(100, Math.round((activeLoansCount / maxActiveLoans) * 100));

  async function handleSubmit(e) {
    e.preventDefault();
    setPhoneError('');
    if (!form.displayName.trim()) return;
    const rawPhone = form.phone.trim();
    if (rawPhone) {
      const digits = rawPhone.replace(/\D/g, '');
      if (!/^[+\d\s().-]+$/.test(rawPhone) || digits.length < 10 || digits.length > 15) {
        setPhoneError('Enter a valid 10–15 digit contact number (e.g., +91 98765 43210).');
        return;
      }
    }
    setSaving(true);
    try {
      await onSaveProfile({
        displayName: form.displayName.trim(),
        phone: rawPhone,
        address: form.address.trim(),
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Stack spacing={3}>
      <Stack direction={{ xs: 'column', sm: 'row' }}   spacing={2} sx={{justifyContent: 'space-between', alignItems: { sm: 'center' }}}>
        <Box>
          <Typography variant="h4" sx={{ fontSize: { xs: '1.5rem', md: '1.85rem' } }}>
            Member Profile &amp; QR Card
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Show this scannable QR pass at the desk or kiosk for fast check-out.
          </Typography>
        </Box>
        <Button variant="outlined" startIcon={<PrintOutlinedIcon />} onClick={() => window.print()}>
          Print Pass
        </Button>
      </Stack>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1.15fr' }, gap: 3 }}>
        <Paper
          className="receipt-print-area"
          elevation={0}
          sx={{
            p: 3,
            borderRadius: 4,
            background: 'linear-gradient(145deg, #16392c 0%, #1e4d3b 60%, #245c47 100%)',
            color: '#ffffff',
            display: 'flex',
            flexDirection: 'column',
            gap: 2.5,
          }}
        >
          <Stack direction="row" sx={{justifyContent: 'space-between', alignItems: 'center'}}>
            <Stack direction="row" spacing={1} sx={{alignItems: 'center'}}>
              <BookmarksOutlinedIcon sx={{ color: '#d9a75c' }} />
              <Typography variant="h6" sx={{ fontFamily: "'Fraunces', Georgia, serif", color: '#fff' }}>
                LibrisVault
              </Typography>
            </Stack>
            <Chip label={cardCode} size="small" sx={{ bgcolor: 'rgba(255,255,255,0.14)', color: '#f3d49c', fontFamily: 'monospace' }} />
          </Stack>

          <Stack direction="row"   spacing={2} sx={{justifyContent: 'space-between', alignItems: 'center'}}>
            <Box sx={{ minWidth: 0 }}>
              <Stack direction="row" spacing={1.25} sx={{alignItems: 'center', mb: 1.5}}>
                <Avatar src={user.photoURL || undefined} alt={form.displayName} sx={{ width: 48, height: 48, bgcolor: 'secondary.main' }}>
                  {(form.displayName || 'R')[0].toUpperCase()}
                </Avatar>
                <Chip
                  size="small"
                  icon={<VerifiedUserOutlinedIcon sx={{ color: '#f3d49c !important', fontSize: 15 }} />}
                  label={profile?.role === 'admin' ? 'Head Librarian' : profile?.role === 'librarian' ? 'Librarian' : 'Active Member'}
                  sx={{ bgcolor: 'rgba(217,167,92,0.2)', color: '#f3d49c' }}
                />
              </Stack>
              <Typography variant="h5" sx={{ color: '#fff', fontWeight: 600 }}>
                {form.displayName || user.displayName}
              </Typography>
              <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.75)' }}>
                {privateProfile?.email || user.email}
              </Typography>
            </Box>
            {cardQr && (
              <Paper sx={{ p: 1, bgcolor: '#fff', borderRadius: 2, flexShrink: 0 }}>
                <img src={cardQr} alt={`QR pass ${cardCode}`} width={78} height={78} style={{ display: 'block' }} />
              </Paper>
            )}
          </Stack>

          <Box>
            <Stack direction="row" sx={{justifyContent: 'space-between', mb: 0.75}}>
              <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.8)' }}>Borrowing Quota</Typography>
              <Typography variant="caption" sx={{ color: '#fff', fontWeight: 700 }}>{activeLoansCount} / {maxActiveLoans} Books</Typography>
            </Stack>
            <LinearProgress
              variant="determinate"
              value={quotaPct}
              sx={{ height: 8, borderRadius: 4, bgcolor: 'rgba(255,255,255,0.16)', '& .MuiLinearProgress-bar': { bgcolor: '#d9a75c' } }}
            />
            <Stack direction="row" sx={{justifyContent: 'space-between', mt: 1.5, opacity: 0.85}}>
              <Typography variant="caption">Lifetime borrowed: <strong>{profile?.totalBorrowed || 0}</strong></Typography>
              <Typography variant="caption">Pending fines: <strong>₹{unpaidFines}</strong></Typography>
            </Stack>
          </Box>

          <Paper
            elevation={0}
            sx={{
              p: 1.75,
              borderRadius: 2.5,
              bgcolor: 'rgba(255,255,255,0.1)',
              border: '1px solid rgba(255,255,255,0.18)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 1.5,
              flexWrap: 'wrap',
            }}
          >
            <Stack direction="row" spacing={1.25} sx={{alignItems: 'center'}}>
              <LocalOfferOutlinedIcon sx={{ color: '#f3d49c' }} />
              <Box>
                <Stack direction="row" spacing={1} sx={{alignItems: 'center'}}>
                  <Typography variant="subtitle2" sx={{ fontFamily: 'monospace', color: '#fff', fontWeight: 700 }}>
                    {couponCode}
                  </Typography>
                  <Chip label={`₹${couponBalance} left`} size="small" sx={{ height: 20, bgcolor: 'rgba(217,167,92,0.25)', color: '#f3d49c', fontSize: '0.68rem' }} />
                </Stack>
                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.75)' }}>
                  Welcome Fee Discount · ₹{couponUsed} used
                </Typography>
              </Box>
            </Stack>
            <Stack direction="row" spacing={1}>
              <Button
                size="small"
                variant="outlined"
                startIcon={copiedCode ? <CheckIcon /> : <ContentCopyIcon />}
                sx={{ color: '#fff', borderColor: 'rgba(255,255,255,0.35)' }}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(couponCode);
                    setCopiedCode(true);
                    onNotify?.(`Copied ${couponCode}!`);
                    setTimeout(() => setCopiedCode(false), 1800);
                  } catch {
                    onNotify?.(`Code: ${couponCode}`);
                  }
                }}
              >
                {copiedCode ? 'Copied' : 'Copy'}
              </Button>
              {onOpenCart && couponBalance > 0 && (
                <Button size="small" variant="contained" color="secondary" startIcon={<ShoppingBagOutlinedIcon />} onClick={onOpenCart}>
                  Use in Cart
                </Button>
              )}
            </Stack>
          </Paper>
        </Paper>

        <Paper variant="outlined" sx={{ p: 3 }}>
          <Typography variant="h6" sx={{ mb: 2, fontFamily: "'Fraunces', Georgia, serif" }}>
            Contact Details
          </Typography>
          <Divider sx={{ mb: 2.5 }} />
          <Stack component="form" spacing={2} onSubmit={handleSubmit}>
            <TextField
              label="Full Name"
              required
              fullWidth
              size="small"
              value={form.displayName}
              onChange={(e) => setForm((p) => ({ ...p, displayName: e.target.value }))}
              slotProps={{ htmlInput: { maxLength: 120 } }}
            />
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
              <TextField
                label="Email Address"
                value={privateProfile?.email || user.email || ''}
                disabled
                fullWidth
                size="small"
              />
              <TextField
                label="Phone Number"
                type="tel"
                fullWidth
                size="small"
                value={form.phone}
                error={Boolean(phoneError)}
                helperText={phoneError}
                placeholder="+91 98765 43210"
                onChange={(e) => {
                  setPhoneError('');
                  setForm((p) => ({ ...p, phone: e.target.value }));
                }}
                slotProps={{ htmlInput: { maxLength: 30, inputMode: 'tel', autoComplete: 'tel' } }}
              />
            </Box>
            <TextField
              label="Residential / Campus Address"
              multiline
              rows={3}
              fullWidth
              size="small"
              value={form.address}
              onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
              placeholder="Hostel / Department / Street Address"
              slotProps={{ htmlInput: { maxLength: 300 } }}
            />
            <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Button type="submit" variant="contained" startIcon={<SaveOutlinedIcon />} disabled={saving}>
                {saving ? 'Saving…' : 'Update Profile'}
              </Button>
            </Box>
          </Stack>
        </Paper>
      </Box>

      {user?.authMode === 'password' && (
        <Paper variant="outlined" sx={{ p: 3 }}>
          <Stack direction="row" spacing={1} sx={{alignItems: 'center', mb: 2}}>
            <LockOutlinedIcon color="primary" fontSize="small" />
            <Typography variant="h6" sx={{ fontFamily: "'Fraunces', Georgia, serif" }}>
              Change Password
            </Typography>
          </Stack>
          <Divider sx={{ mb: 2.5 }} />
          <Stack
            component="form"
            spacing={2}
            onSubmit={async (e) => {
              e.preventDefault();
              if (!pwdForm.currentPassword || pwdForm.newPassword.length < 8) {
                onNotify?.('New password must be at least 8 characters.', 'error');
                return;
              }
              setPwdSaving(true);
              try {
                const res = await api.changePassword(pwdForm);
                if (res.token) setSessionToken(res.token);
                setPwdForm({ currentPassword: '', newPassword: '' });
                onNotify?.('Password updated successfully!');
              } catch (err) {
                onNotify?.(err.message || 'Could not update password.', 'error');
              } finally {
                setPwdSaving(false);
              }
            }}
          >
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
              <TextField
                label="Current Password"
                type="password"
                autoComplete="current-password"
                required
                fullWidth
                size="small"
                value={pwdForm.currentPassword}
                onChange={(e) => setPwdForm((p) => ({ ...p, currentPassword: e.target.value }))}
              />
              <TextField
                label="New Password (min 8 chars)"
                type="password"
                autoComplete="new-password"
                required
                fullWidth
                size="small"
                value={pwdForm.newPassword}
                onChange={(e) => setPwdForm((p) => ({ ...p, newPassword: e.target.value }))}
                slotProps={{ htmlInput: { minLength: 8, maxLength: 128 } }}
              />
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Button type="submit" variant="outlined" startIcon={<LockOutlinedIcon />} disabled={pwdSaving}>
                {pwdSaving ? 'Updating…' : 'Update Password'}
              </Button>
            </Box>
          </Stack>
        </Paper>
      )}

      <Paper variant="outlined" sx={{ p: 3, borderColor: 'divider' }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1.5 }}>
          <VerifiedUserOutlinedIcon color="secondary" fontSize="small" />
          <Typography variant="h6" sx={{ fontFamily: "'Fraunces', Georgia, serif" }}>
            Privacy &amp; Data Controls (DPDP Act 2023)
          </Typography>
        </Stack>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Download a complete JSON copy of your library profile, loans, reservations, receipts, and reading list, or permanently delete your account once all active books are returned and fines are settled.
        </Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ flexWrap: 'wrap' }}>
          <Button
            variant="outlined"
            startIcon={<DownloadOutlinedIcon />}
            disabled={exportingData}
            onClick={async () => {
              setExportingData(true);
              try {
                const file = await api.exportMyData();
                onNotify?.(`Downloaded personal data export (${file}).`);
              } catch (err) {
                onNotify?.(err.message || 'Could not export data.', 'error');
              } finally {
                setExportingData(false);
              }
            }}
          >
            {exportingData ? 'Preparing Export…' : 'Download My Data (JSON)'}
          </Button>
          {!user?.isAdmin && (
            <Button
              variant="outlined"
              color="error"
              startIcon={<DeleteForeverOutlinedIcon />}
              onClick={() => {
                setDeleteConfirmText('');
                setShowDeleteDialog(true);
              }}
            >
              Delete My Account
            </Button>
          )}
        </Stack>
      </Paper>

      <Dialog open={showDeleteDialog} onClose={() => setShowDeleteDialog(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Permanently Delete Account?</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 0.5 }}>
            <Alert severity="warning">
              This permanently removes your login credentials, contact details, coupon balance, and reading list. Active borrowed books must be returned and fines paid first.
            </Alert>
            <TextField
              label='Type "DELETE" to confirm'
              size="small"
              fullWidth
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="DELETE"
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setShowDeleteDialog(false)}>Cancel</Button>
          <Button
            color="error"
            variant="contained"
            disabled={deleteConfirmText.trim().toUpperCase() !== 'DELETE' || deletingAccount}
            onClick={async () => {
              setDeletingAccount(true);
              try {
                await api.deleteMyAccount('DELETE');
                setShowDeleteDialog(false);
                onNotify?.('Your account has been permanently deleted.');
                await onAccountDeleted?.();
              } catch (err) {
                onNotify?.(err.message || 'Could not delete account.', 'error');
              } finally {
                setDeletingAccount(false);
              }
            }}
          >
            {deletingAccount ? 'Deleting…' : 'Confirm Delete'}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
