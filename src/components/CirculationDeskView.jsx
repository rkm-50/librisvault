import React, { useState, useMemo, useRef, useEffect } from 'react';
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
  Tabs,
  Tab,
  Dialog,
  DialogTitle,
  DialogContent,
  Avatar,
  Divider,
  InputAdornment,
} from '@mui/material';
import QrCodeScannerIcon from '@mui/icons-material/QrCodeScanner';
import OutboxIcon from '@mui/icons-material/Outbox';
import MoveToInboxIcon from '@mui/icons-material/MoveToInbox';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import PhotoCameraOutlinedIcon from '@mui/icons-material/PhotoCameraOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import MenuBookIcon from '@mui/icons-material/MenuBook';
import PersonOutlineIcon from '@mui/icons-material/PersonOutlined';
import CloseIcon from '@mui/icons-material/Close';

const TERM_PRESETS = [
  { days: 7, label: '7d', sub: 'Express' },
  { days: 14, label: '14d', sub: 'Standard' },
  { days: 21, label: '21d', sub: 'Extended' },
  { days: 30, label: '30d', sub: 'Research' },
];

const CONDITION_OPTIONS = [
  { id: 'good', label: 'Good', color: 'success' },
  { id: 'minor_wear', label: 'Minor Wear', color: 'warning' },
  { id: 'damaged', label: 'Damaged', color: 'error' },
  { id: 'lost', label: 'Lost', color: 'error' },
];

function computeDuePreview(days) {
  const d = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function getEffectiveLoan(loan, finePerDay = 10) {
  const due = typeof loan.dueDate?.toDate === 'function' ? loan.dueDate.toDate() : new Date(loan.dueDate);
  let overdueDays = 0;
  const hasCheckoutFee = typeof loan.checkoutFeeDue === 'number';
  const unpaidCheckoutFee = hasCheckoutFee && !loan.finePaid ? Math.max(0, Number(loan.checkoutFeeDue || 0)) : 0;
  let fineAmount = Number(loan.fineAmount || 0);
  let isOverdue = loan.status === 'overdue';
  if (loan.status === 'issued' && !Number.isNaN(due.getTime()) && due.getTime() < Date.now()) {
    isOverdue = true;
    overdueDays = Math.ceil((Date.now() - due.getTime()) / (1000 * 60 * 60 * 24));
    const overdueFine = overdueDays * finePerDay;
    fineAmount = loan.finePaid ? fineAmount : (hasCheckoutFee ? unpaidCheckoutFee + overdueFine : overdueFine);
  } else if (loan.status === 'overdue' && !Number.isNaN(due.getTime())) {
    overdueDays = Math.max(1, Math.ceil((Date.now() - due.getTime()) / (1000 * 60 * 60 * 24)));
  }
  return { ...loan, isOverdue, overdueDays, effectiveFine: fineAmount, dueObj: due };
}

export default function CirculationDeskView({
  books,
  loans,
  members = [],
  user,
  isAdmin,
  settings,
  onSignIn,
  onBatchCheckout,
  onCheckIn,
  onNotify,
}) {
  const [mode, setMode] = useState('checkout');
  const [scanInput, setScanInput] = useState('');
  const [selectedBorrowerUid, setSelectedBorrowerUid] = useState('');
  const [durationDays, setDurationDays] = useState(settings?.loanDurationDays || 14);
  const [bag, setBag] = useState([]);
  const [checkoutNotes, setCheckoutNotes] = useState('');
  const [processing, setProcessing] = useState(false);

  const [conditionMap, setConditionMap] = useState({});
  const [noteMap, setNoteMap] = useState({});
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerSupported, setScannerSupported] = useState(false);

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const scanInputRef = useRef(null);

  const maxLoans = Number(settings?.maxActiveLoans || 5);
  const finePerDay = Number(settings?.finePerDay || 10);

  useEffect(() => {
    setScannerSupported(typeof window !== 'undefined' && 'BarcodeDetector' in window);
  }, []);

  useEffect(() => () => stopCamera(), []);

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setScannerOpen(false);
  }

  async function startCameraScanner() {
    if (!('BarcodeDetector' in window) || !navigator.mediaDevices?.getUserMedia) {
      onNotify?.('Camera barcode scanning is unavailable on this browser. Type or use a USB scanner.', 'error');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setScannerOpen(true);
      setTimeout(async () => {
        if (!videoRef.current) return;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        const detector = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'code_128', 'qr_code'] });
        const tick = async () => {
          if (!streamRef.current || !videoRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes.length > 0) {
              const value = codes[0].rawValue;
              stopCamera();
              handleScanValue(value);
              return;
            }
          } catch {
            // keep scanning
          }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }, 150);
    } catch {
      stopCamera();
      onNotify?.('Camera permission denied. Please type or paste the ISBN/code instead.', 'error');
    }
  }

  const activeMember = useMemo(() => {
    if (!isAdmin) return null;
    return members.find((m) => m.uid === selectedBorrowerUid) || null;
  }, [isAdmin, members, selectedBorrowerUid]);

  const currentMemberLoanCount = useMemo(() => {
    if (isAdmin && activeMember) return Number(activeMember.activeLoansCount || 0);
    if (!user) return 0;
    return loans.filter((l) => l.borrowerUid === user.uid && (l.status === 'issued' || l.status === 'overdue')).length;
  }, [isAdmin, activeMember, user, loans]);

  const remainingQuota = Math.max(0, maxLoans - currentMemberLoanCount - bag.length);

  const matchingCheckoutBooks = useMemo(() => {
    const q = scanInput.trim().toLowerCase();
    return books
      .filter((b) => {
        if (!q) return Number(b.availableCopies || 0) > 0;
        return (
          (b.isbn || '').toLowerCase().includes(q) ||
          (b.title || '').toLowerCase().includes(q) ||
          (b.author || '').toLowerCase().includes(q) ||
          (b.shelfLocation || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 8);
  }, [books, scanInput]);

  const activeLoansList = useMemo(() => {
    const q = scanInput.trim().toLowerCase();
    return loans
      .filter((l) => l.status === 'issued' || l.status === 'overdue')
      .map((l) => getEffectiveLoan(l, finePerDay))
      .filter((l) => {
        if (!q) return true;
        return (
          (l.bookTitle || '').toLowerCase().includes(q) ||
          (l.bookIsbn || '').toLowerCase().includes(q) ||
          (l.borrowerName || '').toLowerCase().includes(q) ||
          (l.receiptCode || '').toLowerCase().includes(q) ||
          (l.id || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (a.isOverdue === b.isOverdue ? 0 : a.isOverdue ? -1 : 1));
  }, [loans, scanInput, finePerDay]);

  function addToBag(book) {
    if (Number(book.availableCopies || 0) <= 0) return onNotify?.(`"${book.title}" has no copies left on shelf.`, 'error');
    if (bag.some((item) => item.id === book.id)) return onNotify?.(`"${book.title}" is already in the check-out bag.`, 'error');
    if (currentMemberLoanCount + bag.length >= maxLoans) return onNotify?.(`Borrowing limit (${maxLoans} books) reached.`, 'error');
    setBag((prev) => [...prev, book]);
    setScanInput('');
    scanInputRef.current?.focus();
  }

  function handleScanValue(raw) {
    const val = String(raw || '').trim();
    if (!val) return;
    setScanInput(val);
    if (mode === 'checkout') {
      const normalized = val.replace(/-/g, '').toLowerCase();
      const exact = books.find(
        (b) =>
          (b.isbn || '').replace(/-/g, '').toLowerCase() === normalized ||
          (b.shelfLocation || '').toLowerCase() === val.toLowerCase() ||
          b.id.toLowerCase() === val.toLowerCase()
      );
      if (exact) addToBag(exact);
      else onNotify?.('No exact ISBN/Shelf match — pick from the filtered list below.', 'error');
    }
  }

  async function handleCompleteCheckout() {
    if (bag.length === 0) return;
    setProcessing(true);
    try {
      await onBatchCheckout({
        bookIds: bag.map((b) => b.id),
        borrowerUid: isAdmin && selectedBorrowerUid ? selectedBorrowerUid : undefined,
        durationDays: isAdmin ? durationDays : settings?.loanDurationDays || 14,
        notes: checkoutNotes.trim(),
      });
      setBag([]);
      setCheckoutNotes('');
      setScanInput('');
    } finally {
      setProcessing(false);
    }
  }

  async function handleCompleteCheckIn(loan) {
    setProcessing(true);
    try {
      await onCheckIn(loan, {
        condition: conditionMap[loan.id] || 'good',
        notes: noteMap[loan.id] || '',
      });
      setScanInput('');
    } finally {
      setProcessing(false);
    }
  }

  if (!user) {
    return (
      <Paper variant="outlined" sx={{ p: 6, textAlign: 'center', borderRadius: 4 }}>
        <QrCodeScannerIcon color="primary" sx={{ fontSize: 42, mb: 1 }} />
        <Typography variant="h5" sx={{ mb: 1 }}>Modern Check-In &amp; Check-Out Kiosk</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3, maxWidth: 440, mx: 'auto' }}>
          Sign In to scan ISBNs, check out multiple books in one slip, return items, and pay overdue fines via UPI / Razorpay.
        </Typography>
        <Button variant="contained" onClick={onSignIn}>Sign In</Button>
      </Paper>
    );
  }

  return (
    <Stack spacing={3}>
      <Stack direction={{ xs: 'column', sm: 'row' }}   spacing={2} sx={{justifyContent: 'space-between', alignItems: { sm: 'center' }}}>
        <Box>
          <Typography variant="h4" sx={{ fontSize: { xs: '1.5rem', md: '1.85rem' } }}>
            Check-In &amp; Check-Out Kiosk
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Scan ISBN, shelf call number, or receipt slip for instant circulation &amp; digital receipts.
          </Typography>
        </Box>

        <Tabs
          value={mode}
          onChange={(_e, val) => { setMode(val); setScanInput(''); }}
          sx={{ bgcolor: 'action.hover', borderRadius: 2.5, p: 0.5, minHeight: 42, '& .MuiTabs-indicator': { display: 'none' }, '& .MuiTab-root': { minHeight: 36, borderRadius: 2, px: 2 }, '& .Mui-selected': { bgcolor: 'primary.main', color: '#fff !important' } }}
        >
          <Tab value="checkout" icon={<OutboxIcon fontSize="small" />} iconPosition="start" label="Check-Out" />
          <Tab value="checkin" icon={<MoveToInboxIcon fontSize="small" />} iconPosition="start" label="Check-In" />
        </Tabs>
      </Stack>

      <Paper
        component="form"
        variant="outlined"
        onSubmit={(e) => { e.preventDefault(); handleScanValue(scanInput); }}
        sx={{ p: 1.5, display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}
      >
        <TextField
          inputRef={scanInputRef}
          id="kiosk-scan-input"
          fullWidth
          size="small"
          value={scanInput}
          onChange={(e) => setScanInput(e.target.value)}
          autoComplete="off"
          placeholder={
            mode === 'checkout'
              ? 'Scan ISBN barcode, type shelf (e.g., T-104) or book title… press Enter'
              : 'Scan return ISBN, slip code (OUT-…), member name, or book title…'
          }
          sx={{ flex: 1, minWidth: 220 }}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <QrCodeScannerIcon color="primary" fontSize="small" />
                </InputAdornment>
              ),
            },
          }}
        />
        {scannerSupported && (
          <Button variant="outlined" startIcon={<PhotoCameraOutlinedIcon />} onClick={startCameraScanner}>
            Camera
          </Button>
        )}
        <Button type="submit" variant="contained">
          {mode === 'checkout' ? 'Add' : 'Find'}
        </Button>
      </Paper>

      <Dialog open={scannerOpen} onClose={stopCamera} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          Scan Book Barcode / QR
          <IconButton onClick={stopCamera} size="small"><CloseIcon /></IconButton>
        </DialogTitle>
        <DialogContent>
          <video ref={videoRef} style={{ width: '100%', borderRadius: 12, background: '#111' }} playsInline muted />
          <Typography variant="caption" color="text.secondary" align="center" sx={{ display: 'block', mt: 1 }}>
            Point camera at the ISBN barcode on the back cover or slip QR code.
          </Typography>
        </DialogContent>
      </Dialog>

      {mode === 'checkout' ? (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1.35fr 1fr' }, gap: 2.5, alignItems: 'start' }}>
          <Paper variant="outlined">
            <Stack direction="row" sx={{justifyContent: 'space-between', alignItems: 'center', px: 2.5, py: 1.75, borderBottom: 1, borderColor: 'divider'}}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                {scanInput ? 'Matching Books' : 'Available on Shelf'}
              </Typography>
              <Typography variant="caption" color="text.secondary">{matchingCheckoutBooks.length} shown</Typography>
            </Stack>
            <Stack divider={<Divider />}>
              {matchingCheckoutBooks.length === 0 ? (
                <Typography variant="body2" color="text.secondary" sx={{ p: 4, textAlign: 'center' }}>
                  No books match &ldquo;{scanInput}&rdquo;.
                </Typography>
              ) : (
                matchingCheckoutBooks.map((book) => {
                  const inBag = bag.some((i) => i.id === book.id);
                  const avail = Number(book.availableCopies || 0) > 0;
                  return (
                    <Stack key={book.id} direction="row" spacing={1.5} sx={{alignItems: 'center', px: 2, py: 1.5}}>
                      <Avatar variant="rounded" src={book.coverUrl || '/images/cover-fiction.jpg'} alt={book.title} sx={{ width: 38, height: 50 }} />
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography variant="body2" noWrap sx={{ fontWeight: 700 }}>{book.title}</Typography>
                        <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
                          {book.author} · {book.isbn} · Shelf {book.shelfLocation}
                        </Typography>
                      </Box>
                      <Chip size="small" color={avail ? 'success' : 'error'} label={avail ? `${book.availableCopies} left` : 'Out'} />
                      <Button size="small" variant={inBag ? 'outlined' : 'contained'} disabled={!avail || inBag} onClick={() => addToBag(book)}>
                        {inBag ? 'In Bag' : '+ Add'}
                      </Button>
                    </Stack>
                  );
                })
              )}
            </Stack>
          </Paper>

          <Paper variant="outlined">
            <Stack direction="row" sx={{justifyContent: 'space-between', alignItems: 'center', px: 2.5, py: 1.75, borderBottom: 1, borderColor: 'divider'}}>
              <Stack direction="row" spacing={1} sx={{alignItems: 'center'}}>
                <MenuBookIcon color="primary" fontSize="small" />
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Check-Out Bag</Typography>
              </Stack>
              <Chip size="small" color="info" label={`Quota left: ${remainingQuota}`} />
            </Stack>

            <Stack spacing={2} sx={{ p: 2.5 }}>
              {isAdmin && (
                <TextField
                  select
                  label="Member Card"
                  size="small"
                  fullWidth
                  value={selectedBorrowerUid}
                  onChange={(e) => { setSelectedBorrowerUid(e.target.value); setBag([]); }}
                  slotProps={{
                    input: {
                      startAdornment: <InputAdornment position="start"><PersonOutlineIcon fontSize="small" /></InputAdornment>,
                    },
                  }}
                >
                  <MenuItem value="">Myself ({user.displayName})</MenuItem>
                  {members.map((m) => (
                    <MenuItem key={m.uid} value={m.uid}>
                      {m.displayName} ({m.membershipCode || 'CARD'}) — {m.activeLoansCount}/{maxLoans} active
                    </MenuItem>
                  ))}
                </TextField>
              )}

              <Box>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, textTransform: 'uppercase', display: 'block', mb: 1 }}>
                  Loan Term {isAdmin ? '' : '(Standard)'}
                </Typography>
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 1 }}>
                  {TERM_PRESETS.map((t) => {
                    const active = (isAdmin ? durationDays : settings?.loanDurationDays || 14) === t.days;
                    return (
                      <Button
                        key={t.days}
                        size="small"
                        variant={active ? 'contained' : 'outlined'}
                        disabled={!isAdmin && t.days !== (settings?.loanDurationDays || 14)}
                        onClick={() => isAdmin && setDurationDays(t.days)}
                        sx={{ flexDirection: 'column', py: 0.75, lineHeight: 1.2 }}
                      >
                        <strong>{t.label}</strong>
                        <span style={{ fontSize: '0.65rem', opacity: 0.8 }}>{t.sub}</span>
                      </Button>
                    );
                  })}
                </Box>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                  Due date preview: <strong>{computeDuePreview(isAdmin ? durationDays : settings?.loanDurationDays || 14)}</strong>
                </Typography>
              </Box>

              <Paper variant="outlined" sx={{ p: 1.5, bgcolor: 'action.hover', minHeight: 72 }}>
                {bag.length === 0 ? (
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', textAlign: 'center', py: 2 }}>
                    Scan or click &ldquo;+ Add&rdquo; on books to queue them for checkout.
                  </Typography>
                ) : (
                  <Stack spacing={1}>
                    {bag.map((book) => (
                      <Stack key={book.id} direction="row" sx={{justifyContent: 'space-between', alignItems: 'center'}}>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="body2" noWrap sx={{ fontWeight: 700 }}>{book.title}</Typography>
                          <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>
                            {book.isbn} · {book.shelfLocation}
                          </Typography>
                        </Box>
                        <IconButton size="small" color="error" onClick={() => setBag((prev) => prev.filter((b) => b.id !== book.id))}>
                          <DeleteOutlineIcon fontSize="small" />
                        </IconButton>
                      </Stack>
                    ))}
                  </Stack>
                )}
              </Paper>

              <TextField
                label="Desk Note (Optional)"
                size="small"
                fullWidth
                placeholder="e.g., Reading room reference, exam prep…"
                value={checkoutNotes}
                onChange={(e) => setCheckoutNotes(e.target.value)}
                slotProps={{ htmlInput: { maxLength: 500 } }}
              />

              <Button
                variant="contained"
                size="large"
                fullWidth
                startIcon={<CheckCircleOutlineIcon />}
                disabled={processing || bag.length === 0}
                onClick={handleCompleteCheckout}
              >
                {processing ? 'Processing…' : `Complete Check-Out (${bag.length} Book${bag.length === 1 ? '' : 's'})`}
              </Button>
            </Stack>
          </Paper>
        </Box>
      ) : (
        <Paper variant="outlined">
          <Stack direction="row" sx={{justifyContent: 'space-between', alignItems: 'center', px: 2.5, py: 1.75, borderBottom: 1, borderColor: 'divider'}}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Active Loans Ready for Check-In</Typography>
            <Typography variant="caption" color="text.secondary">{activeLoansList.length} active</Typography>
          </Stack>
          {activeLoansList.length === 0 ? (
            <Typography variant="body2" color="text.secondary" sx={{ p: 5, textAlign: 'center' }}>
              No matching active loans found. Everything is checked in!
            </Typography>
          ) : (
            <Stack divider={<Divider />}>
              {activeLoansList.map((loan) => {
                const condition = conditionMap[loan.id] || 'good';
                return (
                  <Stack
                    key={loan.id}
                    direction={{ xs: 'column', sm: 'row' }}
                    spacing={2}
                    sx={{ p: 2.25, bgcolor: loan.isOverdue ? 'rgba(155,44,44,0.04)' : undefined }}
                  >
                    <Avatar variant="rounded" src={loan.bookCoverUrl || '/images/cover-fiction.jpg'} alt={loan.bookTitle} sx={{ width: 48, height: 64 }} />
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Stack direction="row" spacing={1}   useFlexGap sx={{alignItems: 'center', flexWrap: 'wrap'}}>
                        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{loan.bookTitle}</Typography>
                        {loan.isOverdue ? (
                          <Chip size="small" color="error" icon={<WarningAmberIcon />} label={`${loan.overdueDays}d overdue · ₹${loan.effectiveFine}`} />
                        ) : (
                          <Chip size="small" color="success" label="On Time" />
                        )}
                        {loan.receiptCode && <Chip size="small" variant="outlined" label={loan.receiptCode} sx={{ fontFamily: 'monospace' }} />}
                      </Stack>
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', my: 0.5 }}>
                        {loan.bookAuthor} · Borrower: <strong>{loan.borrowerName}</strong> · Due{' '}
                        {loan.dueObj && !Number.isNaN(loan.dueObj.getTime())
                          ? loan.dueObj.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
                          : '—'}
                      </Typography>

                      <Stack direction="row" spacing={1}   useFlexGap sx={{alignItems: 'center', flexWrap: 'wrap', mt: 1}}>
                        {CONDITION_OPTIONS.map((opt) => (
                          <Chip
                            key={opt.id}
                            label={opt.label}
                            size="small"
                            color={condition === opt.id ? opt.color : 'default'}
                            variant={condition === opt.id ? 'filled' : 'outlined'}
                            onClick={() => setConditionMap((prev) => ({ ...prev, [loan.id]: opt.id }))}
                          />
                        ))}
                        <TextField
                          size="small"
                          placeholder="Inspection note…"
                          value={noteMap[loan.id] || ''}
                          onChange={(e) => setNoteMap((prev) => ({ ...prev, [loan.id]: e.target.value }))}
                          sx={{ minWidth: 180, flex: 1 }}
                          slotProps={{ htmlInput: { maxLength: 500 } }}
                        />
                        <Button variant="contained" size="small" startIcon={<MoveToInboxIcon />} disabled={processing} onClick={() => handleCompleteCheckIn(loan)}>
                          Check-In{loan.effectiveFine > 0 ? ` (₹${loan.effectiveFine} due)` : ''}
                        </Button>
                      </Stack>
                    </Box>
                  </Stack>
                );
              })}
            </Stack>
          )}
        </Paper>
      )}
    </Stack>
  );
}
