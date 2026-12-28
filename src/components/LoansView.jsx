import React, { useState, useMemo } from 'react';
import {
  Box,
  Paper,
  Typography,
  Button,
  Chip,
  Stack,
  Table,
  TableContainer,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  Avatar,
} from '@mui/material';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import EventRepeatIcon from '@mui/icons-material/EventRepeat';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import CurrencyRupeeIcon from '@mui/icons-material/CurrencyRupee';
import MenuBookIcon from '@mui/icons-material/MenuBook';
import SmartphoneIcon from '@mui/icons-material/Smartphone';
import AccessTimeIcon from '@mui/icons-material/AccessTime';

function formatDate(val) {
  if (!val) return '—';
  const d = typeof val?.toDate === 'function' ? val.toDate() : new Date(val);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function getEffectiveLoan(loan, finePerDay = 10) {
  const due = typeof loan.dueDate?.toDate === 'function' ? loan.dueDate.toDate() : new Date(loan.dueDate);
  let status = loan.status;
  const hasCheckoutFee = typeof loan.checkoutFeeDue === 'number';
  const unpaidCheckoutFee = hasCheckoutFee && !loan.finePaid ? Math.max(0, Number(loan.checkoutFeeDue || 0)) : 0;
  let fineAmount = Number(loan.fineAmount || 0);
  if (status === 'issued' && !Number.isNaN(due.getTime()) && due.getTime() < Date.now()) {
    status = 'overdue';
    const overdueDays = Math.ceil((Date.now() - due.getTime()) / (1000 * 60 * 60 * 24));
    const overdueFine = overdueDays * finePerDay;
    fineAmount = loan.finePaid ? fineAmount : (hasCheckoutFee ? unpaidCheckoutFee + overdueFine : overdueFine);
  }
  const paymentStatus = loan.paymentStatus || (fineAmount > 0 ? (loan.finePaid ? 'paid' : 'due') : 'none');
  return { ...loan, effectiveStatus: status, effectiveFine: fineAmount, paymentStatus, dueObj: due };
}

export default function LoansView({
  loans,
  isAdmin,
  user,
  finePerDay = 10,
  loanDurationDays = 14,
  maxActiveLoans = 5,
  onSignIn,
  onReturn,
  onRenew,
  onPayFine,
  onOpenUpi,
  onOpenKiosk,
}) {
  const [filter, setFilter] = useState('active');
  const [busyId, setBusyId] = useState(null);

  const enriched = useMemo(() => {
    return loans
      .map((l) => getEffectiveLoan(l, finePerDay))
      .sort((a, b) => {
        const aMs = typeof a.issuedAt?.toMillis === 'function' ? a.issuedAt.toMillis() : new Date(a.issuedAt || 0).getTime();
        const bMs = typeof b.issuedAt?.toMillis === 'function' ? b.issuedAt.toMillis() : new Date(b.issuedAt || 0).getTime();
        return bMs - aMs;
      });
  }, [loans, finePerDay]);

  const counts = useMemo(() => {
    return enriched.reduce(
      (acc, l) => {
        if (l.effectiveStatus === 'issued') acc.active += 1;
        else if (l.effectiveStatus === 'overdue') {
          acc.active += 1;
          acc.overdue += 1;
        } else if (l.effectiveStatus === 'returned') acc.returned += 1;
        if (l.effectiveFine > 0 && !l.finePaid) {
          acc.unpaid += l.effectiveFine;
          acc.finesCount += 1;
        }
        return acc;
      },
      { active: 0, overdue: 0, returned: 0, unpaid: 0, finesCount: 0 }
    );
  }, [enriched]);

  const visible = enriched.filter((l) => {
    if (filter === 'active') return l.effectiveStatus === 'issued' || l.effectiveStatus === 'overdue';
    if (filter === 'overdue') return l.effectiveStatus === 'overdue';
    if (filter === 'fines') return l.effectiveFine > 0 && !l.finePaid;
    if (filter === 'returned') return l.effectiveStatus === 'returned';
    return true;
  });

  if (!user) {
    return (
      <Paper variant="outlined" sx={{ p: 6, textAlign: 'center', borderRadius: 4 }}>
        <MenuBookIcon color="primary" sx={{ fontSize: 40, mb: 1 }} />
        <Typography variant="h5" sx={{ mb: 1 }}>Sign in to view your loans</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3, maxWidth: 420, mx: 'auto' }}>
          Track due dates, renew borrowed books, and pay overdue fines or reading fees instantly via UPI / Razorpay.
        </Typography>
        <Button variant="contained" onClick={onSignIn}>Sign In</Button>
      </Paper>
    );
  }

  async function runRow(id, fn) {
    setBusyId(id);
    try {
      await fn();
    } finally {
      setBusyId(null);
    }
  }

  const statCards = [
    { label: 'Active Loans', value: counts.active, note: isAdmin ? 'Across all members' : `Limit: ${maxActiveLoans} books`, icon: <MenuBookIcon color="primary" fontSize="small" /> },
    { label: 'Overdue', value: counts.overdue, note: `₹${finePerDay} charged per late day`, icon: <WarningAmberIcon color="error" fontSize="small" />, danger: counts.overdue > 0 },
    { label: 'Returned', value: counts.returned, note: 'Completed reading history', icon: <CheckCircleOutlineIcon color="success" fontSize="small" /> },
    { label: 'Pending Fines', value: `₹${counts.unpaid}`, note: counts.unpaid === 0 ? 'All clear' : 'Pay instantly via UPI', icon: <CurrencyRupeeIcon color="secondary" fontSize="small" /> },
  ];

  return (
    <Stack spacing={3}>
      <Stack direction={{ xs: 'column', sm: 'row' }}   spacing={2} sx={{justifyContent: 'space-between', alignItems: { sm: 'center' }}}>
        <Box>
          <Typography variant="h4" sx={{ fontSize: { xs: '1.5rem', md: '1.85rem' } }}>
            {isAdmin ? 'Issue & Return Ledger' : 'My Borrowed Books'}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {isAdmin
              ? `All loan records, renewals, condition logs, and UPI fine settlements (₹${finePerDay}/day).`
              : `Standard loan term is ${loanDurationDays} days (up to 2 renewals). Overdue fines (₹${finePerDay}/day) can be paid via UPI.`}
          </Typography>
        </Box>
        {onOpenKiosk && (
          <Button variant="contained" onClick={onOpenKiosk} sx={{ alignSelf: { xs: 'flex-start', sm: 'auto' } }}>
            Open Check-In / Out Kiosk
          </Button>
        )}
      </Stack>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', lg: 'repeat(4, 1fr)' }, gap: 2 }}>
        {statCards.map((c) => (
          <Paper key={c.label} variant="outlined" sx={{ p: 2.25 }}>
            <Stack direction="row" sx={{justifyContent: 'space-between', alignItems: 'center', mb: 1}}>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                {c.label}
              </Typography>
              {c.icon}
            </Stack>
            <Typography variant="h4" color={c.danger ? 'error' : 'text.primary'} sx={{ fontWeight: 700 }}>
              {c.value}
            </Typography>
            <Typography variant="caption" color="text.secondary">{c.note}</Typography>
          </Paper>
        ))}
      </Box>

      <Stack direction="row" spacing={1}  useFlexGap sx={{flexWrap: 'wrap'}}>
        {[
          { id: 'active', label: `Active (${counts.active})` },
          { id: 'overdue', label: `Overdue (${counts.overdue})` },
          { id: 'fines', label: `Unpaid Fines (${counts.finesCount})` },
          { id: 'returned', label: `Returned (${counts.returned})` },
          { id: 'all', label: `All (${enriched.length})` },
        ].map((tab) => (
          <Chip
            key={tab.id}
            label={tab.label}
            color={filter === tab.id ? 'primary' : 'default'}
            variant={filter === tab.id ? 'filled' : 'outlined'}
            onClick={() => setFilter(tab.id)}
          />
        ))}
      </Stack>

      <TableContainer component={Paper} variant="outlined">
        {visible.length === 0 ? (
          <Box sx={{ py: 6, textAlign: 'center' }}>
            <Typography variant="body2" color="text.secondary">
              No loans match this filter right now.
            </Typography>
          </Box>
        ) : (
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Book</TableCell>
                {isAdmin && <TableCell>Borrower</TableCell>}
                <TableCell>Issued / Slip</TableCell>
                <TableCell>Due Date</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Fine / UPI</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {visible.map((loan) => {
                const isBusy = busyId === loan.id;
                const canPayUpi = loan.effectiveFine > 0 && !loan.finePaid && loan.paymentStatus !== 'pending_verification';
                return (
                  <TableRow key={loan.id} hover>
                    <TableCell>
                      <Stack direction="row" spacing={1.5} sx={{alignItems: 'center'}}>
                        <Avatar variant="rounded" src={loan.bookCoverUrl || '/images/cover-fiction.jpg'} alt={loan.bookTitle} sx={{ width: 34, height: 46 }} />
                        <Box>
                          <Typography variant="body2" sx={{ fontWeight: 700 }}>{loan.bookTitle}</Typography>
                          <Typography variant="caption" color="text.secondary">{loan.bookAuthor}</Typography>
                        </Box>
                      </Stack>
                    </TableCell>
                    {isAdmin && (
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>{loan.borrowerName}</Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>{loan.borrowerUid.slice(0, 8)}…</Typography>
                      </TableCell>
                    )}
                    <TableCell>
                      <Typography variant="body2">{formatDate(loan.issuedAt)}</Typography>
                      {loan.receiptCode && (
                        <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace', fontSize: '0.7rem' }}>
                          {loan.receiptCode}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" color={loan.effectiveStatus === 'overdue' ? 'error' : 'text.primary'} sx={{ fontWeight: loan.effectiveStatus === 'overdue' ? 700 : 500 }}>
                        {formatDate(loan.dueDate)}
                      </Typography>
                      {Number(loan.renewCount || 0) > 0 && (
                        <Typography variant="caption" color="text.secondary">Renewed {Number(loan.renewCount || 0)}/2</Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      {loan.effectiveStatus === 'returned' && (
                        <Chip size="small" color="success" label={`Returned${loan.conditionOnReturn && loan.conditionOnReturn !== 'good' ? ` · ${loan.conditionOnReturn.replace('_', ' ')}` : ''}`} />
                      )}
                      {loan.effectiveStatus === 'issued' && <Chip size="small" color="info" label="Issued" />}
                      {loan.effectiveStatus === 'overdue' && <Chip size="small" color="error" label="Overdue" />}
                    </TableCell>
                    <TableCell>
                      {loan.effectiveFine > 0 ? (
                        <Stack spacing={0.5} sx={{alignItems: 'flex-start'}}>
                          {loan.finePaid ? (
                            <Chip size="small" color="success" label={`₹${loan.effectiveFine} Paid${loan.paymentMethod ? ` (${loan.paymentMethod.toUpperCase()})` : ''}`} />
                          ) : loan.paymentStatus === 'pending_verification' ? (
                            <Chip size="small" color="info" icon={<AccessTimeIcon />} label={`₹${loan.effectiveFine} Verifying`} />
                          ) : loan.paymentStatus === 'rejected' ? (
                            <Chip size="small" color="error" label={`₹${loan.effectiveFine} Ref Rejected`} />
                          ) : (
                            <Chip size="small" color="warning" label={`₹${loan.effectiveFine} Due`} />
                          )}
                          {loan.paymentRef && (
                            <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace', fontSize: '0.68rem' }}>
                              {loan.paymentRef}
                            </Typography>
                          )}
                        </Stack>
                      ) : (
                        <Typography variant="caption" color="text.secondary">—</Typography>
                      )}
                    </TableCell>
                    <TableCell align="right">
                      <Stack direction="row" spacing={0.75}   useFlexGap sx={{justifyContent: 'flex-end', flexWrap: 'wrap'}}>
                        {loan.effectiveStatus === 'issued' && Number(loan.renewCount || 0) < 2 && (
                          <Button
                            size="small"
                            variant="outlined"
                            startIcon={<EventRepeatIcon />}
                            disabled={isBusy || (loan.effectiveFine > 0 && !loan.finePaid)}
                            title={loan.effectiveFine > 0 && !loan.finePaid ? 'Settle unpaid fee/fine before renewing' : 'Extend due date by 7 days'}
                            onClick={() => runRow(loan.id, () => onRenew(loan))}
                          >
                            Renew
                          </Button>
                        )}
                        {(loan.effectiveStatus === 'issued' || loan.effectiveStatus === 'overdue') && (
                          <Button size="small" variant="contained" startIcon={<RestartAltIcon />} disabled={isBusy} onClick={() => runRow(loan.id, () => onReturn(loan))}>
                            Return
                          </Button>
                        )}
                        {canPayUpi && onOpenUpi && (
                          <Button size="small" variant="contained" color="secondary" startIcon={<SmartphoneIcon />} disabled={isBusy} onClick={() => onOpenUpi(loan)}>
                            Pay UPI
                          </Button>
                        )}
                        {isAdmin && loan.effectiveFine > 0 && !loan.finePaid && (
                          <Button size="small" variant="outlined" disabled={isBusy} onClick={() => runRow(loan.id, () => onPayFine(loan))}>
                            Cash Paid
                          </Button>
                        )}
                      </Stack>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </TableContainer>
    </Stack>
  );
}
