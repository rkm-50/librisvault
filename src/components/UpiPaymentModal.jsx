import React, { useState, useEffect, useMemo } from 'react';
import QRCode from 'qrcode';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  IconButton,
  Button,
  Typography,
  Stack,
  Paper,
  Alert,
  TextField,
  Divider,
  Box,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import CheckIcon from '@mui/icons-material/Check';
import SmartphoneIcon from '@mui/icons-material/Smartphone';
import VerifiedUserOutlinedIcon from '@mui/icons-material/VerifiedUserOutlined';
import CurrencyRupeeIcon from '@mui/icons-material/CurrencyRupee';
import CreditCardIcon from '@mui/icons-material/CreditCard';
import LocalOfferOutlinedIcon from '@mui/icons-material/LocalOfferOutlined';
import { api } from '../lib/api';

function loadRazorpaySdk() {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(true));
      existing.addEventListener('error', () => resolve(false));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function UpiPaymentModal({ loan, settings, coupon, onClose, onSubmitUtr, onRazorpaySuccess, onCouponApplied }) {
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [utrRef, setUtrRef] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [rzpLoading, setRzpLoading] = useState(false);
  const [couponLoading, setCouponLoading] = useState(false);
  const [error, setError] = useState('');

  const upiId = settings?.upiId || 'librisvault@upi';
  const payeeName = settings?.payeeName || 'LibrisVault Library';
  const isDemoUpi = !settings?.upiConfigured;
  const razorpayEnabled = Boolean(settings?.razorpayEnabled);
  const amount = Math.max(0, Number(loan?.effectiveFine ?? loan?.fineAmount ?? 0));
  const couponBalance = Math.max(0, Number(coupon?.balance || 0));
  const couponApplicable = couponBalance > 0 && amount > 0 ? Math.min(amount, couponBalance) : 0;

  const upiUri = useMemo(() => {
    const cleanPayee = String(payeeName || 'LibrisVault').replace(/[^a-zA-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 25) || 'LibrisVault';
    const cleanNote = `LibrisVault ${String(loan?.id || '').replace(/[^a-zA-Z0-9]/g, '').slice(0, 12)}`.trim().slice(0, 30);
    return `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(cleanPayee)}&am=${amount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(cleanNote)}`;
  }, [upiId, payeeName, amount, loan?.id]);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(upiUri, {
      width: 220,
      margin: 2,
      color: { dark: '#1a2420', light: '#ffffff' },
      errorCorrectionLevel: 'M',
    })
      .then((url) => { if (active) setQrDataUrl(url); })
      .catch(() => { if (active) setQrDataUrl(''); });
    return () => { active = false; };
  }, [upiUri]);

  if (!loan) return null;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(upiId);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError('Could not copy automatically. Please copy the UPI ID manually.');
    }
  }

  async function handleRazorpayPay() {
    setError('');
    setRzpLoading(true);
    try {
      const sdkReady = await loadRazorpaySdk();
      if (!sdkReady) {
        throw new Error('Could not load Razorpay Checkout. Please use the UPI QR option below.');
      }
      const order = await api.createRazorpayOrder(loan.id);
      const rzp = new window.Razorpay({
        key: order.keyId,
        amount: order.amountPaise,
        currency: order.currency,
        name: order.payeeName,
        description: `Fine: ${order.bookTitle}`,
        order_id: order.orderId,
        theme: { color: '#1b3a30' },
        handler: async (response) => {
          try {
            const verifyRes = await api.verifyRazorpayPayment({
              loanId: loan.id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            onRazorpaySuccess?.(loan, order.amountInr, verifyRes?.receipt);
            onClose();
          } catch (verifyErr) {
            setError(verifyErr.message || 'Payment received, verification pending.');
          }
        },
        modal: { ondismiss: () => setRzpLoading(false) },
      });
      rzp.on('payment.failed', (resp) => {
        setError(resp?.error?.description || 'Payment failed. You can retry or use UPI QR below.');
        setRzpLoading(false);
      });
      rzp.open();
    } catch (err) {
      setError(err.message || 'Could not start Razorpay checkout.');
      setRzpLoading(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    const clean = utrRef.replace(/\s+/g, '').toUpperCase();
    if (!/^[A-Z0-9]{8,35}$/.test(clean)) {
      setError('Enter the 12-digit UPI Transaction / UTR Reference ID shown in your UPI app.');
      return;
    }
    setSubmitting(true);
    try {
      await onSubmitUtr(loan.id, clean);
      onClose();
    } catch (err) {
      setError(err.message || 'Could not submit payment reference.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleApplyCoupon() {
    setError('');
    setCouponLoading(true);
    try {
      const res = await api.applyCouponToFine(loan.id);
      onCouponApplied?.(res);
      if (res.paidInFull) onClose();
    } catch (err) {
      setError(err.message || 'Could not apply coupon.');
    } finally {
      setCouponLoading(false);
    }
  }

  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', pb: 1 }}>
        <Box>
          <Stack direction="row" spacing={1} sx={{alignItems: 'center'}}>
            <SmartphoneIcon color="primary" fontSize="small" />
            <Typography variant="h6" sx={{ fontFamily: "'Fraunces', Georgia, serif", fontWeight: 600 }}>
              Pay Fine
            </Typography>
          </Stack>
          <Typography variant="caption" color="text.secondary">
            {razorpayEnabled ? 'Instant Razorpay Checkout or Direct UPI QR' : 'PhonePe · Google Pay · Paytm · BHIM'}
          </Typography>
        </Box>
        <IconButton onClick={onClose} size="small" aria-label="Close payment modal">
          <CloseIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers>
        <Stack spacing={2}>
          {isDemoUpi && !razorpayEnabled && (
            <Alert severity="warning">
              <strong>Demo UPI ID ({upiId}) active:</strong> Admin must set a real UPI ID in Library Settings or connect Razorpay.
            </Alert>
          )}

          <Paper variant="outlined" sx={{ p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', bgcolor: 'action.hover' }}>
            <Box>
              <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Payable Due
              </Typography>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{loan.bookTitle}</Typography>
            </Box>
            <Stack direction="row" sx={{alignItems: 'center'}}>
              <CurrencyRupeeIcon color="primary" />
              <Typography variant="h4" color="primary" sx={{ fontWeight: 700 }}>{amount.toFixed(0)}</Typography>
            </Stack>
          </Paper>

          {couponApplicable > 0 && (
            <Paper variant="outlined" sx={{ p: 1.5, bgcolor: 'rgba(180,123,43,0.08)', borderColor: 'secondary.light' }}>
              <Stack direction="row"   spacing={1} sx={{justifyContent: 'space-between', alignItems: 'center'}}>
                <Stack direction="row" spacing={1} sx={{alignItems: 'center'}}>
                  <LocalOfferOutlinedIcon color="secondary" fontSize="small" />
                  <Box>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>WELCOME10 (₹{couponBalance} left)</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {couponApplicable >= amount ? `Covers full ₹${amount}!` : `Save ₹${couponApplicable} now`}
                    </Typography>
                  </Box>
                </Stack>
                <Button variant="contained" color="secondary" size="small" disabled={couponLoading} onClick={handleApplyCoupon}>
                  {couponLoading ? 'Applying…' : `Apply −₹${couponApplicable}`}
                </Button>
              </Stack>
            </Paper>
          )}

          {razorpayEnabled && (
            <Box>
              <Button variant="contained" fullWidth size="large" startIcon={<CreditCardIcon />} onClick={handleRazorpayPay} disabled={rzpLoading}>
                {rzpLoading ? 'Opening Razorpay…' : `Pay ₹${amount.toFixed(0)} Instantly (Razorpay)`}
              </Button>
              <Typography variant="caption" color="text.secondary" align="center" sx={{ display: 'block', mt: 0.5 }}>
                Auto-verified via UPI, Card, or NetBanking — no UTR needed
              </Typography>
              <Divider sx={{ my: 1.5 }}>
                <Typography variant="caption" color="text.secondary">OR PAY VIA UPI QR</Typography>
              </Divider>
            </Box>
          )}

          <Stack  spacing={1.25} sx={{alignItems: 'center'}}>
            <Paper
              variant="outlined"
              sx={{
                p: 1.5,
                bgcolor: '#fff',
                opacity: isDemoUpi ? 0.45 : 1,
                filter: isDemoUpi ? 'grayscale(1)' : 'none',
              }}
            >
              {qrDataUrl ? (
                <img src={qrDataUrl} alt={`UPI QR Code for ${upiId}`} width={180} height={180} style={{ display: 'block' }} />
              ) : (
                <Box sx={{ width: 180, height: 180, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Typography variant="caption" color="text.secondary">Generating QR…</Typography>
                </Box>
              )}
            </Paper>

            <Stack direction="row" spacing={1} sx={{alignItems: 'center'}}>
              <Typography variant="body2" sx={{ fontFamily: "'JetBrains Mono', monospace", fontWeight: 600 }}>
                {upiId}
              </Typography>
              <Button
                variant="outlined"
                size="small"
                startIcon={copied ? <CheckIcon color="success" /> : <ContentCopyIcon />}
                onClick={handleCopy}
                disabled={isDemoUpi}
              >
                {copied ? 'Copied' : 'Copy'}
              </Button>
            </Stack>

            {!isDemoUpi && (
              <Button component="a" href={upiUri} variant="contained" color="secondary" fullWidth startIcon={<SmartphoneIcon />}>
                Open UPI App to Pay ₹{amount.toFixed(0)}
              </Button>
            )}
          </Stack>

          <Divider />

          <Stack component="form" spacing={1.25} onSubmit={handleSubmit}>
            <Stack direction="row" spacing={0.75} sx={{alignItems: 'center'}}>
              <VerifiedUserOutlinedIcon color="primary" fontSize="small" />
              <Typography variant="caption" sx={{ fontWeight: 600 }}>
                After paying via QR, enter your UTR / Reference ID:
              </Typography>
            </Stack>
            {error && <Alert severity="error">{error}</Alert>}
            <Stack direction="row" spacing={1}>
              <TextField
                id="upi-utr-input"
                size="small"
                fullWidth
                placeholder="e.g., 435612345678"
                value={utrRef}
                onChange={(e) => setUtrRef(e.target.value)}
                required
                slotProps={{ htmlInput: { maxLength: 35, style: { fontFamily: "'JetBrains Mono', monospace" } } }}
              />
              <Button type="submit" variant="contained" disabled={submitting} sx={{ whiteSpace: 'nowrap' }}>
                {submitting ? '…' : 'Submit Ref'}
              </Button>
            </Stack>
            <Typography variant="caption" color="text.secondary">
              Recorded immediately as <strong>Pending Verification</strong> and cleared by the librarian.
            </Typography>
          </Stack>
        </Stack>
      </DialogContent>
    </Dialog>
  );
}
