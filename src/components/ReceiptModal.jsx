import React from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  IconButton,
  Paper,
  Stack,
  Typography,
  Divider,
  Alert,
  Box,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import PrintOutlinedIcon from '@mui/icons-material/PrintOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import SmartphoneIcon from '@mui/icons-material/Smartphone';

function renderBarcodeBars(code) {
  const str = String(code || 'LV-000000');
  const bars = [];
  let x = 0;
  for (let i = 0; i < str.length; i += 1) {
    const ch = str.charCodeAt(i);
    const w1 = (ch % 3) + 1.5;
    const g1 = ((ch >> 2) % 2) + 1;
    const w2 = ((ch >> 3) % 2) + 1;
    const g2 = 1.5;
    bars.push(<rect key={`${i}-a`} x={x} y={0} width={w1} height={42} fill="#1a2420" />);
    x += w1 + g1;
    bars.push(<rect key={`${i}-b`} x={x} y={0} width={w2} height={42} fill="#1a2420" />);
    x += w2 + g2;
  }
  return { bars, width: Math.max(x, 120) };
}

function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function ReceiptModal({ receipt, settings, onClose, onPayFineUpi }) {
  if (!receipt) return null;

  const isOut = receipt.type === 'CHECK_OUT';
  const isPayReceipt = receipt.type === 'PAYMENT_RECEIPT';
  const { bars, width } = renderBarcodeBars(receipt.receiptCode);
  const hasFine = !isOut && !isPayReceipt && Number(receipt.fineAmount || 0) > 0;
  const brandName = settings?.payeeName || 'LibrisVault Library';

  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle className="no-print" sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontFamily: "'Fraunces', Georgia, serif" }}>
        {isPayReceipt ? 'Payment Receipt' : isOut ? 'Check-Out Slip' : 'Check-In Receipt'}
        <IconButton onClick={onClose} size="small" aria-label="Close receipt">
          <CloseIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent className="receipt-print-area" sx={{ pt: 1 }}>
        <Paper variant="outlined" sx={{ p: 2.5, bgcolor: '#fffdf8', color: '#1b2621', borderStyle: 'dashed', borderColor: '#c9bfb0' }}>
          <Typography variant="h6" align="center" sx={{ fontFamily: "'Fraunces', Georgia, serif", fontWeight: 700, color: '#1e4d3b' }}>
            {brandName}
          </Typography>
          {(settings?.libraryAddress || settings?.supportPhone || settings?.gstin) && (
            <Typography variant="caption" align="center" sx={{ display: 'block', color: '#53625b', mb: 1 }}>
              {settings.libraryAddress && <span>{settings.libraryAddress}<br /></span>}
              {settings.supportPhone ? `Tel: ${settings.supportPhone}` : ''}
              {settings.supportPhone && settings.gstin ? ' · ' : ''}
              {settings.gstin ? `GSTIN: ${settings.gstin}` : ''}
            </Typography>
          )}
          <Stack direction="row" spacing={0.75} sx={{justifyContent: 'center', alignItems: 'center', mb: 2, color: '#1e6047'}}>
            <CheckCircleOutlineIcon sx={{ fontSize: 16 }} />
            <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: '0.06em' }}>
              {isPayReceipt ? 'UPI / GATEWAY PAYMENT VERIFIED' : isOut ? 'CHECK-OUT CONFIRMATION' : 'CHECK-IN CONFIRMATION'}
            </Typography>
          </Stack>

          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.25, mb: 2, fontSize: '0.78rem' }}>
            <Box><Typography variant="caption" sx={{ color: '#6b7280', display: 'block' }}>Slip No.</Typography><strong style={{ fontFamily: 'monospace' }}>{receipt.receiptCode}</strong></Box>
            <Box><Typography variant="caption" sx={{ color: '#6b7280', display: 'block' }}>Date &amp; Time</Typography><strong>{formatDateTime(receipt.timestamp)}</strong></Box>
            <Box><Typography variant="caption" sx={{ color: '#6b7280', display: 'block' }}>Member</Typography><strong>{receipt.borrowerName}</strong></Box>
            {receipt.membershipCode && (
              <Box><Typography variant="caption" sx={{ color: '#6b7280', display: 'block' }}>Card ID</Typography><strong style={{ fontFamily: 'monospace' }}>{receipt.membershipCode}</strong></Box>
            )}
            {isOut && receipt.dueDate && (
              <Box><Typography variant="caption" sx={{ color: '#6b7280', display: 'block' }}>Due Date</Typography><strong style={{ color: '#1e4d3b' }}>{formatDate(receipt.dueDate)} ({receipt.durationDays}d)</strong></Box>
            )}
            {!isOut && receipt.condition && (
              <Box><Typography variant="caption" sx={{ color: '#6b7280', display: 'block' }}>Condition</Typography><strong style={{ textTransform: 'capitalize' }}>{receipt.condition.replace('_', ' ')}</strong></Box>
            )}
          </Box>

          <Divider sx={{ my: 1.5, borderStyle: 'dashed' }} />

          <Stack spacing={1} sx={{ mb: 1.5 }}>
            {receipt.items.map((item, idx) => (
              <Stack key={item.loanId || idx} direction="row"  spacing={1} sx={{justifyContent: 'space-between'}}>
                <Box>
                  <Typography variant="body2" sx={{ fontWeight: 700, fontSize: '0.84rem' }}>{item.title}</Typography>
                  <Typography variant="caption" sx={{ color: '#53625b' }}>
                    {item.author}{item.shelfLocation ? ` · Shelf ${item.shelfLocation}` : ''}
                  </Typography>
                </Box>
                {item.isbn && <Typography variant="caption" sx={{ fontFamily: 'monospace', color: '#53625b' }}>{item.isbn}</Typography>}
              </Stack>
            ))}
          </Stack>

          {typeof receipt.subtotal === 'number' && receipt.subtotal > 0 && (
            <Paper variant="outlined" sx={{ p: 1.5, bgcolor: '#f6f3ed', mb: 1.5 }}>
              <Stack spacing={0.5}>
                <Stack direction="row" sx={{justifyContent: 'space-between'}}><Typography variant="caption">Reading Fee Subtotal</Typography><Typography variant="caption">₹{receipt.subtotal}</Typography></Stack>
                {Number(receipt.discountApplied || 0) > 0 && (
                  <Stack direction="row" sx={{justifyContent: 'space-between', color: '#1e6047'}}>
                    <Typography variant="caption">Coupon ({receipt.couponCode || 'WELCOME10'})</Typography>
                    <Typography variant="caption">−₹{receipt.discountApplied}</Typography>
                  </Stack>
                )}
                <Divider />
                <Stack direction="row" sx={{justifyContent: 'space-between'}}><Typography variant="body2" sx={{ fontWeight: 700 }}>Total Payable</Typography><Typography variant="body2" sx={{ fontWeight: 700 }}>₹{Number(receipt.netPayable ?? 0)}</Typography></Stack>
              </Stack>
            </Paper>
          )}

          {hasFine && (
            <Alert severity="warning" icon={<WarningAmberIcon fontSize="small" />} sx={{ mb: 1.5 }}>
              <strong>Overdue Fine Due:</strong> {receipt.overdueDays} day(s) late — <strong>₹{receipt.fineAmount}</strong>
            </Alert>
          )}

          {receipt.promotedHold && (
            <Alert severity="info" sx={{ mb: 1.5 }}>
              <strong>Hold Alert:</strong> Keep copy aside for <strong>{receipt.promotedHold.userName}</strong>.
            </Alert>
          )}

          <Box sx={{ textAlign: 'center', mt: 2 }}>
            <svg viewBox={`0 0 ${width} 42`} width="100%" height="44" preserveAspectRatio="xMidYMid meet">
              {bars}
            </svg>
            <Typography variant="caption" sx={{ fontFamily: 'monospace', letterSpacing: '0.14em', display: 'block', mt: 0.5 }}>
              {receipt.receiptCode}
            </Typography>
          </Box>
        </Paper>
      </DialogContent>

      <DialogActions className="no-print" sx={{ px: 3, py: 2, justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
        <Button variant="outlined" size="small" startIcon={<PrintOutlinedIcon />} onClick={() => window.print()}>
          Print Slip
        </Button>
        <Stack direction="row" spacing={1}>
          {hasFine && onPayFineUpi && (
            <Button variant="contained" color="secondary" size="small" startIcon={<SmartphoneIcon />} onClick={() => onPayFineUpi(receipt)}>
              Pay ₹{receipt.fineAmount} via UPI
            </Button>
          )}
          <Button variant="contained" size="small" onClick={onClose}>Done</Button>
        </Stack>
      </DialogActions>
    </Dialog>
  );
}
