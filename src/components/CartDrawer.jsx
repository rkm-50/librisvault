import React, { useState, useMemo } from 'react';
import {
  Drawer,
  Box,
  Typography,
  IconButton,
  Button,
  Stack,
  Chip,
  Paper,
  TextField,
  Alert,
  Divider,
  Card,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import ShoppingBagOutlinedIcon from '@mui/icons-material/ShoppingBagOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import LocalOfferOutlinedIcon from '@mui/icons-material/LocalOfferOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import AutoAwesomeOutlinedIcon from '@mui/icons-material/AutoAwesomeOutlined';
import BookCover from './BookCover';

const DURATION_OPTIONS = [
  { days: 7, fee: 10, label: '7 Days' },
  { days: 14, fee: 20, label: '14 Days' },
  { days: 21, fee: 30, label: '21 Days' },
  { days: 30, fee: 40, label: '30 Days' },
];

export default function CartDrawer({
  open,
  items,
  coupon,
  user,
  activeLoansCount,
  maxActiveLoans = 5,
  onClose,
  onRemoveItem,
  onClearCart,
  onCheckout,
  onSignIn,
}) {
  const [durationDays, setDurationDays] = useState(14);
  const [applyCoupon, setApplyCoupon] = useState(true);
  const [couponInput, setCouponInput] = useState('WELCOME10');
  const [couponError, setCouponError] = useState('');
  const [busy, setBusy] = useState(false);

  const selectedDuration = DURATION_OPTIONS.find((d) => d.days === durationDays) || DURATION_OPTIONS[1];
  const couponBalance = user ? Math.max(0, Number(coupon?.balance ?? 10)) : 10;
  const couponCode = coupon?.code || 'WELCOME10';

  const summary = useMemo(() => {
    const subtotal = items.length * selectedDuration.fee;
    const discount = applyCoupon && couponBalance > 0 ? Math.min(subtotal, couponBalance) : 0;
    const total = Math.max(0, subtotal - discount);
    const remainingWallet = Math.max(0, couponBalance - discount);
    return { subtotal, discount, total, remainingWallet };
  }, [items.length, selectedDuration.fee, applyCoupon, couponBalance]);

  const remainingQuota = Math.max(0, maxActiveLoans - activeLoansCount);
  const overQuota = user && items.length > remainingQuota;
  const outOfStockItems = items.filter((b) => Number(b.availableCopies ?? 1) <= 0);
  const hasOutOfStock = outOfStockItems.length > 0;

  function handleApplyCode(e) {
    e.preventDefault();
    setCouponError('');
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      setApplyCoupon(false);
      return;
    }
    if (code !== 'WELCOME10') {
      setCouponError('Invalid code. New members get WELCOME10 (₹10 fee discount).');
      return;
    }
    if (couponBalance <= 0) {
      setCouponError('Your WELCOME10 balance has already been used.');
      return;
    }
    setApplyCoupon(true);
  }

  async function handleCheckoutClick() {
    if (!user) {
      onSignIn?.();
      return;
    }
    if (items.length === 0 || overQuota || hasOutOfStock) return;
    setBusy(true);
    try {
      await onCheckout({
        bookIds: items.map((b) => b.id),
        durationDays,
        applyCoupon: applyCoupon && couponBalance > 0,
        couponCode: 'WELCOME10',
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Drawer
      anchor="right"
      open={Boolean(open)}
      onClose={onClose}
      slotProps={{
        paper: {
          sx: {
            width: { xs: '100vw', sm: 420 },
            display: 'flex',
            flexDirection: 'column',
          },
        },
      }}
    >
      <Box sx={{ px: 2.5, py: 2, borderBottom: 1, borderColor: 'divider', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
        <Box sx={{ minWidth: 0 }}>
          <Stack direction="row" spacing={1} sx={{alignItems: 'center'}}>
            <ShoppingBagOutlinedIcon color="primary" fontSize="small" />
            <Typography variant="h6" sx={{ fontFamily: "'Fraunces', Georgia, serif", fontWeight: 600 }}>
              Your Cart
            </Typography>
            <Chip label={`${items.length} ${items.length === 1 ? 'book' : 'books'}`} size="small" />
          </Stack>
          <Typography variant="caption" color="text.secondary">
            {user
              ? `Quota left: ${remainingQuota} of ${maxActiveLoans} active books`
              : 'Sign in to claim your ₹10 welcome coupon & checkout'}
          </Typography>
        </Box>
        <IconButton onClick={onClose} aria-label="Close cart" size="small">
          <CloseIcon />
        </IconButton>
      </Box>

      <Box sx={{ flex: 1, overflowY: 'auto', p: 2.5 }}>
        {items.length === 0 ? (
          <Stack   spacing={1.5} sx={{alignItems: 'center', textAlign: 'center', py: 6, px: 2}}>
            <Box
              sx={{
                width: 56,
                height: 56,
                borderRadius: 3,
                bgcolor: 'action.hover',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ShoppingBagOutlinedIcon color="primary" />
            </Box>
            <Typography variant="h6" sx={{ fontFamily: "'Fraunces', Georgia, serif" }}>
              Your cart is empty
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Add books from the catalog to borrow multiple titles in one quick checkout.
            </Typography>
            <Paper
              variant="outlined"
              sx={{ px: 2, py: 1, display: 'inline-flex', alignItems: 'center', gap: 1, bgcolor: 'rgba(180,123,43,0.08)' }}
            >
              <AutoAwesomeOutlinedIcon fontSize="small" color="secondary" />
              <Typography variant="caption">
                Use <strong>WELCOME10</strong> for <strong>₹{couponBalance} off</strong> reading fees!
              </Typography>
            </Paper>
            <Button variant="contained" onClick={onClose} sx={{ mt: 1 }}>
              Browse 5,000+ Books
            </Button>
          </Stack>
        ) : (
          <Stack spacing={2.5}>
            <Box>
              <Stack direction="row" sx={{justifyContent: 'space-between', alignItems: 'center', mb: 1.25}}>
                <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700, letterSpacing: '0.06em' }}>
                  Cart Items ({items.length})
                </Typography>
                <Button size="small" color="error" onClick={onClearCart}>
                  Clear All
                </Button>
              </Stack>

              <Stack spacing={1.25}>
                {items.map((book) => (
                  <Card key={book.id} variant="outlined" sx={{ p: 1.25, display: 'flex', gap: 1.5, alignItems: 'center' }}>
                    <Box sx={{ width: 52, height: 68, borderRadius: 1.5, overflow: 'hidden', position: 'relative', flexShrink: 0 }}>
                      <BookCover src={book.coverUrl} alt={book.title} category={book.category} size="sm" />
                    </Box>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography variant="subtitle2" noWrap sx={{ fontWeight: 700 }}>
                        {book.title}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block', mb: 0.75 }}>
                        {book.author}
                      </Typography>
                      <Stack direction="row" sx={{justifyContent: 'space-between', alignItems: 'center'}}>
                        <Chip label={book.shelfLocation} size="small" variant="outlined" sx={{ height: 22, fontSize: '0.68rem' }} />
                        <Typography variant="subtitle2" color="primary" sx={{ fontWeight: 700 }}>
                          ₹{selectedDuration.fee}
                        </Typography>
                      </Stack>
                    </Box>
                    <IconButton
                      size="small"
                      color="error"
                      onClick={() => onRemoveItem(book.id)}
                      aria-label={`Remove ${book.title} from cart`}
                    >
                      <DeleteOutlineIcon fontSize="small" />
                    </IconButton>
                  </Card>
                ))}
              </Stack>
            </Box>

            <Box>
              <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700, display: 'block', mb: 1 }}>
                Borrow Duration
              </Typography>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 1 }}>
                {DURATION_OPTIONS.map((opt) => {
                  const active = durationDays === opt.days;
                  return (
                    <Paper
                      key={opt.days}
                      component="button"
                      type="button"
                      variant="outlined"
                      onClick={() => setDurationDays(opt.days)}
                      sx={{
                        p: 1,
                        cursor: 'pointer',
                        textAlign: 'center',
                        borderColor: active ? 'primary.main' : 'divider',
                        bgcolor: active ? 'primary.main' : 'background.paper',
                        color: active ? '#ffffff' : 'text.primary',
                        transition: 'all 150ms ease',
                      }}
                    >
                      <Typography variant="caption" sx={{ fontWeight: 700, display: 'block' }}>
                        {opt.label}
                      </Typography>
                      <Typography variant="caption" sx={{ opacity: active ? 0.9 : 0.7, fontSize: '0.68rem' }}>
                        ₹{opt.fee}/book
                      </Typography>
                    </Paper>
                  );
                })}
              </Box>
            </Box>

            <Paper variant="outlined" sx={{ p: 1.75, bgcolor: 'rgba(180,123,43,0.06)', borderColor: 'rgba(180,123,43,0.35)' }}>
              <Stack direction="row"   spacing={1} sx={{justifyContent: 'space-between', alignItems: 'center', mb: 1.25}}>
                <Stack direction="row" spacing={1} sx={{alignItems: 'center'}}>
                  <LocalOfferOutlinedIcon color="secondary" fontSize="small" />
                  <Box>
                    <Stack direction="row" spacing={0.75} sx={{alignItems: 'center'}}>
                      <Typography variant="subtitle2" sx={{ fontWeight: 700, fontFamily: 'monospace' }}>
                        {couponCode}
                      </Typography>
                      {!user && <Chip label="Gift" size="small" color="secondary" sx={{ height: 18, fontSize: '0.65rem' }} />}
                    </Stack>
                    <Typography variant="caption" color="text.secondary">
                      {couponBalance > 0
                        ? `₹${couponBalance} fee discount available`
                        : 'Welcome coupon balance used'}
                    </Typography>
                  </Box>
                </Stack>
                {couponBalance > 0 && (
                  <Button
                    size="small"
                    variant={applyCoupon ? 'contained' : 'outlined'}
                    color="secondary"
                    onClick={() => setApplyCoupon((v) => !v)}
                  >
                    {applyCoupon ? 'Applied ✓' : 'Apply'}
                  </Button>
                )}
              </Stack>

              <Stack component="form" direction="row" spacing={1} onSubmit={handleApplyCode}>
                <TextField
                  size="small"
                  fullWidth
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Enter coupon code"
                  slotProps={{ htmlInput: { maxLength: 32, 'aria-label': 'Coupon code' } }}
                />
                <Button type="submit" variant="outlined" size="small">
                  Check
                </Button>
              </Stack>

              {couponError && (
                <Alert severity="error" sx={{ mt: 1, py: 0 }}>
                  {couponError}
                </Alert>
              )}

              {summary.discount > 0 && (
                <Chip
                  icon={<CheckCircleOutlineIcon />}
                  label={`You save ₹${summary.discount} with ${couponCode}!`}
                  color="success"
                  size="small"
                  variant="outlined"
                  sx={{ mt: 1.25, width: '100%', justifyContent: 'flex-start' }}
                />
              )}
            </Paper>

            <Paper variant="outlined" sx={{ p: 2 }}>
              <Stack spacing={1}>
                <Stack direction="row" sx={{justifyContent: 'space-between'}}>
                  <Typography variant="body2" color="text.secondary">
                    Reading Fee ({items.length} × ₹{selectedDuration.fee})
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>₹{summary.subtotal}</Typography>
                </Stack>
                <Stack direction="row" sx={{justifyContent: 'space-between'}}>
                  <Typography variant="body2" color="success.main">
                    Coupon Discount ({applyCoupon && summary.discount > 0 ? couponCode : 'none'})
                  </Typography>
                  <Typography variant="body2" color="success.main" sx={{ fontWeight: 600 }}>
                    −₹{summary.discount}
                  </Typography>
                </Stack>
                <Divider />
                <Stack direction="row" sx={{justifyContent: 'space-between', alignItems: 'center'}}>
                  <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Total Payable</Typography>
                  <Typography variant="h6" color="primary" sx={{ fontWeight: 700 }}>₹{summary.total}</Typography>
                </Stack>
                {user && couponBalance > 0 && (
                  <Typography variant="caption" color="text.secondary">
                    Wallet balance after this order: <strong>₹{summary.remainingWallet}</strong>
                  </Typography>
                )}
              </Stack>
            </Paper>

            {hasOutOfStock && (
              <Alert severity="error">
                {outOfStockItems.length === 1
                  ? `“${outOfStockItems[0].title}” just went out of stock. Remove it to continue.`
                  : `${outOfStockItems.length} books in your cart are out of stock. Remove them to continue.`}
              </Alert>
            )}

            {overQuota && (
              <Alert severity="error">
                Remove {items.length - remainingQuota} book(s) to stay within your {maxActiveLoans}-book limit.
              </Alert>
            )}
          </Stack>
        )}
      </Box>

      {items.length > 0 && (
        <Box sx={{ p: 2, borderTop: 1, borderColor: 'divider' }}>
          <Button
            variant="contained"
            size="large"
            fullWidth
            disabled={busy || overQuota || hasOutOfStock}
            onClick={handleCheckoutClick}
            sx={{ justifyContent: 'space-between', py: 1.4, px: 2.25 }}
          >
            <span>
              {!user
                ? 'Sign In & Claim ₹10 Off'
                : busy
                  ? 'Processing Order…'
                  : summary.total === 0
                    ? 'Place Free Order'
                    : 'Place Order & Pay'}
            </span>
            <Stack direction="row" spacing={0.75} sx={{alignItems: 'center'}}>
              <strong>₹{summary.total}</strong>
              <ArrowForwardIcon fontSize="small" />
            </Stack>
          </Button>
        </Box>
      )}
    </Drawer>
  );
}
