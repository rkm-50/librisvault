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
  Table,
  TableContainer,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  Avatar,
  Alert,
  LinearProgress,
  Divider,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from '@mui/material';
import BookmarksOutlinedIcon from '@mui/icons-material/BookmarksOutlined';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import CurrencyRupeeIcon from '@mui/icons-material/CurrencyRupee';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import HistoryIcon from '@mui/icons-material/History';
import RefreshIcon from '@mui/icons-material/Refresh';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import CancelOutlinedIcon from '@mui/icons-material/CancelOutlined';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import SaveOutlinedIcon from '@mui/icons-material/SaveOutlined';
import SmartphoneIcon from '@mui/icons-material/Smartphone';
import DownloadIcon from '@mui/icons-material/Download';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import BarChartIcon from '@mui/icons-material/BarChart';
import ChatOutlinedIcon from '@mui/icons-material/ChatOutlined';
import MailOutlineIcon from '@mui/icons-material/MailOutlined';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import StorageIcon from '@mui/icons-material/Storage';
import PrintOutlinedIcon from '@mui/icons-material/PrintOutlined';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import AddIcon from '@mui/icons-material/Add';
import { api } from '../lib/api';

function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function downloadCsv(filename, rows) {
  if (!rows || rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const esc = (v) => {
    const s = String(v ?? '');
    const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const csv = [headers.join(','), ...rows.map((r) => headers.map((h) => esc(r[h])).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function normalizePhoneForWa(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  if (digits.length >= 11 && digits.length <= 15) return digits;
  return '';
}

function formatDueShort(iso) {
  if (!iso) return 'soon';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'soon';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function buildReminderMessage(loan, payeeName) {
  const lib = payeeName || 'LibrisVault Library';
  const name = loan.borrowerName || 'Reader';
  const dueStr = formatDueShort(loan.dueDate);
  const fine = Number(loan.fineAmount || 0);
  if (loan.status === 'overdue') {
    return `Hello ${name}, reminder from ${lib}: "${loan.bookTitle}" was due on ${dueStr}${fine > 0 ? ` (current fine: ₹${fine})` : ''}. Please return or renew it at https://librisvault.cloud.run`;
  }
  if (!loan.finePaid && fine > 0) {
    return `Hello ${name}, friendly reminder from ${lib}: a pending library fine of ₹${fine} for "${loan.bookTitle}" can be paid online at https://librisvault.cloud.run`;
  }
  return `Hello ${name}, reminder from ${lib}: "${loan.bookTitle}" is due soon on ${dueStr}. Renew or check in anytime at https://librisvault.cloud.run`;
}

export default function AdminDeskView({
  overview,
  loading,
  isSuperAdmin = false,
  libraries = [],
  activeLibraryId = 'lib-default',
  onSwitchLibrary,
  onLibrariesChanged,
  onRefresh,
  onOpenAddBook,
  onOpenCsvImport,
  onVerifyPayment,
  onSaveSettings,
  onNotify,
}) {
  const [memberSearch, setMemberSearch] = useState('');
  const [memberFilter, setMemberFilter] = useState('all');
  const [busyPayId, setBusyPayId] = useState(null);
  const [roleBusyUid, setRoleBusyUid] = useState(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);
  const [snapshotBusy, setSnapshotBusy] = useState(false);
  const [creatingLib, setCreatingLib] = useState(false);
  const [newLib, setNewLib] = useState({ name: '', code: '', institutionType: 'College', upiId: '', libraryAddress: '' });
  const [copiedLoanId, setCopiedLoanId] = useState(null);
  const [inquiries, setInquiries] = useState([]);
  const [inquiriesLoading, setInquiriesLoading] = useState(false);
  const [settingsForm, setSettingsForm] = useState({
    upiId: 'librisvault@upi',
    payeeName: 'LibrisVault Library',
    finePerDay: '10',
    loanDurationDays: '14',
    maxActiveLoans: '5',
    supportEmail: '',
    supportPhone: '',
    libraryAddress: '',
    gstin: '',
  });

  async function refreshInquiries() {
    if (!isSuperAdmin) return;
    setInquiriesLoading(true);
    try {
      const res = await api.getSaasInquiries();
      setInquiries(Array.isArray(res?.inquiries) ? res.inquiries : []);
    } catch {
      // silent if unavailable
    } finally {
      setInquiriesLoading(false);
    }
  }

  useEffect(() => {
    if (isSuperAdmin) refreshInquiries();
  }, [isSuperAdmin]);

  useEffect(() => {
    if (overview?.settings) {
      setSettingsForm({
        upiId: overview.settings.upiId || 'librisvault@upi',
        payeeName: overview.settings.payeeName || 'LibrisVault Library',
        finePerDay: String(overview.settings.finePerDay || 10),
        loanDurationDays: String(overview.settings.loanDurationDays || 14),
        maxActiveLoans: String(overview.settings.maxActiveLoans || 5),
        supportEmail: overview.settings.supportEmail || '',
        supportPhone: overview.settings.supportPhone || '',
        libraryAddress: overview.settings.libraryAddress || '',
        gstin: overview.settings.gstin || '',
      });
    }
  }, [overview?.settings]);

  async function handleRoleToggle(m) {
    const nextRole = m.role === 'librarian' ? 'student' : 'librarian';
    setRoleBusyUid(m.uid);
    try {
      await api.setUserRole(m.uid, nextRole);
      onNotify?.(`Updated ${m.displayName} to ${nextRole}.`);
      onRefresh?.();
    } catch (err) {
      onNotify?.(err.message || 'Could not update role.', 'error');
    } finally {
      setRoleBusyUid(null);
    }
  }

  async function handleCreateLibrary(e) {
    e.preventDefault();
    if (!newLib.name.trim() || !newLib.code.trim()) return;
    setCreatingLib(true);
    try {
      const res = await api.createLibrary({
        name: newLib.name.trim(),
        code: newLib.code.trim().toUpperCase(),
        institutionType: newLib.institutionType,
        upiId: newLib.upiId.trim() || settingsForm.upiId,
        libraryAddress: newLib.libraryAddress.trim(),
      });
      setNewLib({ name: '', code: '', institutionType: 'College', upiId: '', libraryAddress: '' });
      onNotify?.(`Created library "${res.library?.name}"!`);
      onLibrariesChanged?.();
    } catch (err) {
      onNotify?.(err.message || 'Could not create library.', 'error');
    } finally {
      setCreatingLib(false);
    }
  }

  async function handleRecordSnapshot() {
    setSnapshotBusy(true);
    try {
      const res = await api.runBackupSnapshot();
      onNotify?.(`Verified snapshot recorded (${res.backup?.totalDocs || 0} docs).`);
      onRefresh?.();
    } catch (err) {
      onNotify?.(err.message || 'Could not record snapshot.', 'error');
    } finally {
      setSnapshotBusy(false);
    }
  }

  async function handleDownloadBackup() {
    setBackupBusy(true);
    try {
      const filename = await api.downloadBackup();
      onNotify?.(`Backup downloaded: ${filename}`);
    } catch (err) {
      onNotify?.(err.message || 'Could not generate backup.', 'error');
    } finally {
      setBackupBusy(false);
    }
  }

  async function handleCopyReminder(loan) {
    const msg = buildReminderMessage(loan, overview?.settings?.payeeName);
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedLoanId(loan.id);
      onNotify?.('Reminder message copied!');
      setTimeout(() => setCopiedLoanId(null), 1800);
    } catch {
      onNotify?.('Could not copy automatically.', 'error');
    }
  }

  const [rejectTargetId, setRejectTargetId] = useState(null);
  const [rejectReason, setRejectReason] = useState('UTR not found in bank statement');

  async function handleVerify(paymentId, decision) {
    if (decision === 'reject') {
      setRejectReason('UTR not found in bank statement');
      setRejectTargetId(paymentId);
      return;
    }
    setBusyPayId(paymentId);
    try {
      await onVerifyPayment(paymentId, decision, '');
    } finally {
      setBusyPayId(null);
    }
  }

  async function handleConfirmReject(e) {
    e.preventDefault();
    if (!rejectTargetId) return;
    const pid = rejectTargetId;
    setRejectTargetId(null);
    setBusyPayId(pid);
    try {
      await onVerifyPayment(pid, 'reject', rejectReason.trim());
    } finally {
      setBusyPayId(null);
    }
  }

  async function handleSettingsSubmit(e) {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await onSaveSettings({
        upiId: settingsForm.upiId.trim(),
        payeeName: settingsForm.payeeName.trim(),
        finePerDay: Number(settingsForm.finePerDay),
        loanDurationDays: Number(settingsForm.loanDurationDays),
        maxActiveLoans: Number(settingsForm.maxActiveLoans),
        supportEmail: settingsForm.supportEmail.trim(),
        supportPhone: settingsForm.supportPhone.trim(),
        libraryAddress: settingsForm.libraryAddress.trim(),
        gstin: settingsForm.gstin.trim().toUpperCase(),
      });
    } finally {
      setSavingSettings(false);
    }
  }

  function handlePrintAuditReport() {
    document.body.classList.add('printing-audit');
    const cleanup = () => {
      document.body.classList.remove('printing-audit');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
    setTimeout(cleanup, 1500);
  }

  const metrics = overview?.metrics || {
    totalTitles: 0, totalCopies: 0, availableCopies: 0, activeLoans: 0, overdueLoans: 0,
    activeHolds: 0, totalMembers: 0, unpaidFines: 0, collectedFines: 0, pendingPaymentsCount: 0,
  };
  const analytics = overview?.analytics || { categoryBreakdown: [], topBooks: [] };
  const maxCatCopies = Math.max(1, ...analytics.categoryBreakdown.map((c) => c.copies));
  const maxBorrowed = Math.max(1, ...analytics.topBooks.map((b) => b.borrowedCount));
  const payments = overview?.payments || [];
  const pendingPayments = payments.filter((p) => p.status === 'pending_verification');
  const members = (overview?.members || []).filter((m) => {
    if (memberFilter === 'active' && Number(m.activeLoansCount || 0) <= 0) return false;
    if (memberFilter === 'withPhone' && !m.phone) return false;
    const q = memberSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      (m.displayName || '').toLowerCase().includes(q) ||
      (m.email || '').toLowerCase().includes(q) ||
      (m.phone || '').toLowerCase().includes(q) ||
      (m.membershipCode || '').toLowerCase().includes(q)
    );
  });
  const logs = overview?.recentLogs || [];

  const kpis = [
    { label: 'Catalog Stock', value: `${metrics.availableCopies}/${metrics.totalCopies}`, note: `${metrics.totalTitles} unique titles`, icon: <BookmarksOutlinedIcon color="primary" fontSize="small" /> },
    { label: 'Active Loans', value: metrics.activeLoans, note: `${metrics.activeHolds} holds waiting`, icon: <AccessTimeIcon color="info" fontSize="small" /> },
    { label: 'Overdue Returns', value: metrics.overdueLoans, note: 'Flagged for follow-up', icon: <WarningAmberIcon color="error" fontSize="small" />, danger: metrics.overdueLoans > 0 },
    { label: 'UPI Verifications', value: pendingPayments.length, note: 'Pending review', icon: <SmartphoneIcon color="secondary" fontSize="small" /> },
    { label: 'Dues & Coupons', value: `₹${metrics.unpaidFines}`, note: `₹${metrics.collectedFines} collected · ${metrics.couponsIssued || 0} WELCOME10`, icon: <CurrencyRupeeIcon color="success" fontSize="small" /> },
  ];

  return (
    <Stack spacing={3} className="admin-print-area">
      <Stack direction={{ xs: 'column', sm: 'row' }}   spacing={2} sx={{justifyContent: 'space-between', alignItems: { sm: 'center' }}}>
        <Box>
          <Typography variant="h4" sx={{ fontSize: { xs: '1.5rem', md: '1.85rem' } }}>
            Librarian Overview &amp; Analytics
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Collection charts, CSV import/export, UPI verification queue, members, and policy settings.
          </Typography>
        </Box>
        <Stack direction="row" spacing={1}  useFlexGap className="no-print" sx={{flexWrap: 'wrap'}}>
          <Button variant="outlined" size="small" startIcon={<RefreshIcon />} onClick={onRefresh} disabled={loading}>Refresh</Button>
          <Button variant="outlined" size="small" startIcon={<UploadFileIcon />} onClick={onOpenCsvImport}>Import CSV</Button>
          <Button variant="contained" size="small" startIcon={<AddIcon />} onClick={onOpenAddBook}>Add Book</Button>
        </Stack>
      </Stack>

      {!overview?.settings?.upiConfigured && (
        <Alert
          severity="warning"
          action={
            <Button size="small" color="inherit" onClick={() => document.getElementById('set-upi')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}>
              Set UPI ID
            </Button>
          }
        >
          <strong>Before going live:</strong> Set your real Receiver UPI ID (e.g., <code>library@okicici</code>) in Library &amp; Payment Settings below.
        </Alert>
      )}

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(3, 1fr)', xl: 'repeat(5, 1fr)' }, gap: 2 }}>
        {kpis.map((k) => (
          <Paper key={k.label} variant="outlined" sx={{ p: 2 }}>
            <Stack direction="row" sx={{justifyContent: 'space-between', alignItems: 'center', mb: 1}}>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                {k.label}
              </Typography>
              {k.icon}
            </Stack>
            <Typography variant="h4" color={k.danger ? 'error' : 'text.primary'} sx={{ fontWeight: 700, fontSize: '1.6rem' }}>
              {k.value}
            </Typography>
            <Typography variant="caption" color="text.secondary">{k.note}</Typography>
          </Paper>
        ))}
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2.5 }}>
        <Paper variant="outlined" sx={{ p: 2.5 }}>
          <Stack direction="row" spacing={1} sx={{alignItems: 'center', mb: 2}}>
            <BarChartIcon color="primary" fontSize="small" />
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Copies by Category</Typography>
          </Stack>
          <Stack spacing={1.5}>
            {analytics.categoryBreakdown.length === 0 ? (
              <Typography variant="body2" color="text.secondary">No catalog data yet.</Typography>
            ) : (
              analytics.categoryBreakdown.map((item) => (
                <Box key={item.category}>
                  <Stack direction="row" sx={{justifyContent: 'space-between', mb: 0.5}}>
                    <Typography variant="caption" sx={{ fontWeight: 600 }}>{item.category}</Typography>
                    <Typography variant="caption" sx={{ fontWeight: 700 }}>{item.copies}</Typography>
                  </Stack>
                  <LinearProgress variant="determinate" value={Math.round((item.copies / maxCatCopies) * 100)} sx={{ height: 8, borderRadius: 4 }} />
                </Box>
              ))
            )}
          </Stack>
        </Paper>

        <Paper variant="outlined" sx={{ p: 2.5 }}>
          <Stack direction="row" spacing={1} sx={{alignItems: 'center', mb: 2}}>
            <BookmarksOutlinedIcon color="secondary" fontSize="small" />
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Most Borrowed Titles</Typography>
          </Stack>
          <Stack spacing={1.5}>
            {analytics.topBooks.length === 0 ? (
              <Typography variant="body2" color="text.secondary">No borrowing history yet.</Typography>
            ) : (
              analytics.topBooks.map((item) => (
                <Box key={item.id}>
                  <Stack direction="row" sx={{justifyContent: 'space-between', mb: 0.5}}>
                    <Typography variant="caption" noWrap sx={{ fontWeight: 600, maxWidth: 240 }}>{item.title}</Typography>
                    <Typography variant="caption" sx={{ fontWeight: 700 }}>{item.borrowedCount}</Typography>
                  </Stack>
                  <LinearProgress color="secondary" variant="determinate" value={Math.round((item.borrowedCount / maxBorrowed) * 100)} sx={{ height: 8, borderRadius: 4 }} />
                </Box>
              ))
            )}
          </Stack>
        </Paper>
      </Box>

      <Paper variant="outlined" sx={{ p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
        <Box>
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Export Reports &amp; Backups</Typography>
          <Typography variant="caption" color="text.secondary">Download CSV spreadsheets, print PDF audit reports, or export a secure JSON snapshot.</Typography>
        </Box>
        <Stack direction="row" spacing={1}  useFlexGap className="no-print" sx={{flexWrap: 'wrap'}}>
          <Button size="small" variant="outlined" startIcon={<DownloadIcon />} onClick={() => downloadCsv('librisvault-books.csv', overview?.exportBooks || [])}>Books CSV</Button>
          <Button size="small" variant="outlined" startIcon={<DownloadIcon />} onClick={() => downloadCsv('librisvault-loans.csv', overview?.exportLoans || [])}>Loans CSV</Button>
          <Button size="small" variant="outlined" startIcon={<DownloadIcon />} onClick={() => downloadCsv('librisvault-members.csv', overview?.members || [])}>Members CSV</Button>
          <Button
            size="small"
            variant="outlined"
            startIcon={<DownloadIcon />}
            onClick={() => downloadCsv('librisvault-defaulters.csv', (overview?.exportLoans || []).filter((l) => l.status === 'overdue' || (!l.finePaid && Number(l.fineAmount || 0) > 0)))}
          >
            Defaulters CSV
          </Button>
          <Button size="small" variant="outlined" startIcon={<PrintOutlinedIcon />} onClick={handlePrintAuditReport}>Print Audit Report (PDF)</Button>
          <Button size="small" variant="contained" startIcon={<StorageIcon />} disabled={backupBusy} onClick={handleDownloadBackup}>
            {backupBusy ? 'Exporting…' : 'Full JSON Backup'}
          </Button>
        </Stack>
      </Paper>

      <Paper variant="outlined">
        <Stack direction="row" sx={{justifyContent: 'space-between', alignItems: 'center', px: 2.5, py: 1.75, borderBottom: 1, borderColor: 'divider'}}>
          <Stack direction="row" spacing={1} sx={{alignItems: 'center'}}>
            <ChatOutlinedIcon color="success" fontSize="small" />
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Due &amp; Overdue Reminders</Typography>
          </Stack>
          <Chip size="small" color={(overview?.reminderLoans || []).length > 0 ? 'warning' : 'success'} label={`${(overview?.reminderLoans || []).length} to notify`} />
        </Stack>
        {(overview?.reminderLoans || []).length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ p: 3, textAlign: 'center' }}>
            All borrowed books are on schedule with no overdue fines pending.
          </Typography>
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Member</TableCell>
                  <TableCell>Book</TableCell>
                  <TableCell>Due / Status</TableCell>
                  <TableCell>Fine</TableCell>
                  <TableCell align="right">Send Reminder</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(overview?.reminderLoans || []).map((loan) => {
                  const msg = buildReminderMessage(loan, overview?.settings?.payeeName);
                  const waDigits = normalizePhoneForWa(loan.borrowerPhone);
                  const waUrl = waDigits ? `https://wa.me/${waDigits}?text=${encodeURIComponent(msg)}` : '';
                  const mailUrl = loan.borrowerEmail
                    ? `mailto:${encodeURIComponent(loan.borrowerEmail)}?subject=${encodeURIComponent(`Library Reminder: ${loan.bookTitle}`)}&body=${encodeURIComponent(msg)}`
                    : '';
                  return (
                    <TableRow key={loan.id} hover>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>{loan.borrowerName}</Typography>
                        <Typography variant="caption" color="text.secondary">{loan.borrowerPhone || loan.borrowerEmail || 'No contact saved'}</Typography>
                      </TableCell>
                      <TableCell>{loan.bookTitle}</TableCell>
                      <TableCell>
                        <Chip size="small" color={loan.status === 'overdue' ? 'error' : 'warning'} label={loan.status === 'overdue' ? 'Overdue' : !loan.finePaid && loan.fineAmount > 0 ? 'Unpaid Fine' : 'Due Soon'} />
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>{formatDueShort(loan.dueDate)}</Typography>
                      </TableCell>
                      <TableCell><strong>{loan.fineAmount > 0 ? `₹${loan.fineAmount}` : '—'}</strong></TableCell>
                      <TableCell align="right">
                        <Stack direction="row" spacing={0.75}   useFlexGap sx={{justifyContent: 'flex-end', flexWrap: 'wrap'}}>
                          {waUrl && <Button component="a" href={waUrl} target="_blank" rel="noopener noreferrer" size="small" variant="contained" startIcon={<ChatOutlinedIcon />}>WhatsApp</Button>}
                          {mailUrl && <Button component="a" href={mailUrl} size="small" variant="outlined" startIcon={<MailOutlineIcon />}>Email</Button>}
                          <Button size="small" variant="outlined" startIcon={<ContentCopyIcon />} onClick={() => handleCopyReminder(loan)}>
                            {copiedLoanId === loan.id ? 'Copied' : 'Copy'}
                          </Button>
                        </Stack>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>

      <Paper variant="outlined">
        <Stack direction="row" sx={{justifyContent: 'space-between', alignItems: 'center', px: 2.5, py: 1.75, borderBottom: 1, borderColor: 'divider'}}>
          <Stack direction="row" spacing={1} sx={{alignItems: 'center'}}>
            <SmartphoneIcon color="secondary" fontSize="small" />
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>UPI &amp; Fine Payments Queue</Typography>
          </Stack>
          <Chip size="small" color={pendingPayments.length > 0 ? 'warning' : 'success'} label={`${pendingPayments.length} pending`} />
        </Stack>
        {payments.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ p: 3, textAlign: 'center' }}>
            No payment submissions yet. Members can pay fines via Razorpay or UPI QR.
          </Typography>
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Member</TableCell>
                  <TableCell>Book</TableCell>
                  <TableCell>Amount</TableCell>
                  <TableCell>Method / UTR Ref</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right">Verify</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {payments.map((p) => (
                  <TableRow key={p.id} hover>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>{p.payerName}</Typography>
                      <Typography variant="caption" color="text.secondary">{formatDateTime(p.createdAt)}</Typography>
                    </TableCell>
                    <TableCell>{p.bookTitle}</TableCell>
                    <TableCell><strong>₹{p.amount}</strong></TableCell>
                    <TableCell>
                      <Chip label={p.method.toUpperCase()} size="small" variant="outlined" sx={{ mr: 0.75 }} />
                      <Typography component="span" variant="caption" sx={{ fontFamily: 'monospace' }}>{p.utrRef}</Typography>
                    </TableCell>
                    <TableCell>
                      {p.status === 'verified' && <Chip size="small" color="success" label="Verified" />}
                      {p.status === 'pending_verification' && <Chip size="small" color="warning" label="Pending" />}
                      {p.status === 'pending_gateway' && <Chip size="small" label="Awaiting Gateway" />}
                      {p.status === 'rejected' && <Chip size="small" color="error" label="Rejected" />}
                    </TableCell>
                    <TableCell align="right">
                      {p.status === 'pending_verification' ? (
                        <Stack direction="row" spacing={0.75} sx={{justifyContent: 'flex-end'}}>
                          <Button size="small" variant="contained" startIcon={<CheckCircleOutlineIcon />} disabled={busyPayId === p.id} onClick={() => handleVerify(p.id, 'verify')}>Approve</Button>
                          <Button size="small" variant="outlined" color="error" startIcon={<CancelOutlinedIcon />} disabled={busyPayId === p.id} onClick={() => handleVerify(p.id, 'reject')}>Reject</Button>
                        </Stack>
                      ) : (
                        <Typography variant="caption" color="text.secondary">{p.verifiedAt ? formatDateTime(p.verifiedAt) : '—'}</Typography>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>

      <Paper variant="outlined">
        <Stack direction="row"    useFlexGap sx={{justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', px: 2.5, py: 1.75, borderBottom: 1, borderColor: 'divider'}}>
          <Stack direction="row" spacing={1} sx={{alignItems: 'center'}}>
            <SettingsOutlinedIcon color="primary" fontSize="small" />
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Library &amp; Payment Settings</Typography>
          </Stack>
          <Stack direction="row" spacing={1}>
            <Chip size="small" color={overview?.settings?.razorpayEnabled ? 'success' : 'default'} label={overview?.settings?.razorpayEnabled ? 'Razorpay Live' : 'Razorpay Keys Pending'} />
            <Chip size="small" color={overview?.settings?.upiConfigured ? 'success' : 'warning'} label={overview?.settings?.upiConfigured ? 'Live UPI Active' : 'Demo UPI ID'} />
          </Stack>
        </Stack>
        <Box component="form" onSubmit={handleSettingsSubmit} sx={{ p: 2.5 }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
            <TextField id="set-upi" label="Receiver UPI ID (VPA)" required size="small" fullWidth value={settingsForm.upiId} onChange={(e) => setSettingsForm((s) => ({ ...s, upiId: e.target.value }))} placeholder="yourlibrary@okicici" slotProps={{ htmlInput: { maxLength: 100, style: { fontFamily: 'monospace' } } }} />
            <TextField id="set-payee" label="Payee Display Name" required size="small" fullWidth value={settingsForm.payeeName} onChange={(e) => setSettingsForm((s) => ({ ...s, payeeName: e.target.value }))} slotProps={{ htmlInput: { maxLength: 120 } }} />
            <TextField id="set-fine" label="Overdue Fine (₹ / day)" type="number" required size="small" fullWidth value={settingsForm.finePerDay} onChange={(e) => setSettingsForm((s) => ({ ...s, finePerDay: e.target.value }))} slotProps={{ htmlInput: { min: 1, max: 500 } }} />
            <TextField id="set-days" label="Standard Loan Term (days)" type="number" required size="small" fullWidth value={settingsForm.loanDurationDays} onChange={(e) => setSettingsForm((s) => ({ ...s, loanDurationDays: e.target.value }))} slotProps={{ htmlInput: { min: 1, max: 90 } }} />
            <TextField id="set-max" label="Max Active Books per Member" type="number" required size="small" fullWidth value={settingsForm.maxActiveLoans} onChange={(e) => setSettingsForm((s) => ({ ...s, maxActiveLoans: e.target.value }))} slotProps={{ htmlInput: { min: 1, max: 20 } }} />
            <TextField id="set-email" label="Support Email" type="email" size="small" fullWidth value={settingsForm.supportEmail} onChange={(e) => setSettingsForm((s) => ({ ...s, supportEmail: e.target.value }))} placeholder="desk@yourlibrary.in" />
            <TextField id="set-phone" label="Support Phone" type="tel" size="small" fullWidth value={settingsForm.supportPhone} onChange={(e) => setSettingsForm((s) => ({ ...s, supportPhone: e.target.value }))} placeholder="+91 98765 43210" />
            <TextField id="set-gstin" label="GSTIN (Optional)" size="small" fullWidth value={settingsForm.gstin} onChange={(e) => setSettingsForm((s) => ({ ...s, gstin: e.target.value.toUpperCase() }))} placeholder="22AAAAA0000A1Z5" slotProps={{ htmlInput: { maxLength: 15, style: { fontFamily: 'monospace' } } }} />
            <TextField id="set-addr" label="Library Address (Printed on Receipts)" size="small" fullWidth sx={{ gridColumn: { sm: 'span 2' } }} value={settingsForm.libraryAddress} onChange={(e) => setSettingsForm((s) => ({ ...s, libraryAddress: e.target.value }))} placeholder="e.g., 2nd Floor, Knowledge Hub, MG Road, Jaipur" />
          </Box>
          <Stack direction="row"    useFlexGap sx={{justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', mt: 2}}>
            <Typography variant="caption" color="text.secondary">Every UPI QR code and printable receipt updates immediately.</Typography>
            <Button type="submit" variant="contained" startIcon={<SaveOutlinedIcon />} disabled={savingSettings}>
              {savingSettings ? 'Saving…' : 'Save Settings'}
            </Button>
          </Stack>
        </Box>
      </Paper>

      <Paper variant="outlined">
        <Stack direction={{ xs: 'column', sm: 'row' }}   spacing={1.5} sx={{justifyContent: 'space-between', alignItems: { sm: 'center' }, px: 2.5, py: 1.75, borderBottom: 1, borderColor: 'divider'}}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Registered Members ({metrics.totalMembers})</Typography>
          <Stack direction="row" spacing={1}  useFlexGap sx={{flexWrap: 'wrap', alignItems: 'center'}}>
            <Button component="label" size="small" variant="outlined" startIcon={<UploadFileIcon />}>
              Import Members CSV
              <input
                type="file"
                accept=".csv,text/csv"
                hidden
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  try {
                    const text = await file.text();
                    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
                    if (lines.length < 2) return onNotify?.('CSV needs a header row and at least 1 member row.', 'error');
                    const parseRow = (line) => {
                      const out = []; let cur = ''; let q = false;
                      for (let i = 0; i < line.length; i += 1) {
                        const ch = line[i];
                        if (ch === '"') { if (q && line[i + 1] === '"') { cur += '"'; i += 1; } else q = !q; }
                        else if (ch === ',' && !q) { out.push(cur.trim()); cur = ''; }
                        else cur += ch;
                      }
                      out.push(cur.trim()); return out;
                    };
                    const hdr = parseRow(lines[0]).map((h) => h.toLowerCase());
                    const rows = lines.slice(1, 101).map((line) => {
                      const cols = parseRow(line);
                      const obj = {}; hdr.forEach((h, idx) => { obj[h] = cols[idx] || ''; });
                      return obj;
                    });
                    const res = await api.bulkImportMembers(rows);
                    onNotify?.(`Imported ${res.imported} member(s) (${res.skipped} skipped).`);
                    onRefresh?.();
                  } catch (err) {
                    onNotify?.(err.message || 'Member CSV import failed.', 'error');
                  }
                }}
              />
            </Button>
            <TextField select size="small" value={memberFilter} onChange={(e) => setMemberFilter(e.target.value)} sx={{ minWidth: 140 }}>
              <MenuItem value="all">All Members</MenuItem>
              <MenuItem value="active">Active Loans</MenuItem>
              <MenuItem value="withPhone">With Phone</MenuItem>
            </TextField>
            <TextField size="small" placeholder="Search members…" value={memberSearch} onChange={(e) => setMemberSearch(e.target.value)} sx={{ minWidth: 190 }} />
          </Stack>
        </Stack>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Member</TableCell>
                <TableCell>Card ID</TableCell>
                <TableCell>Role</TableCell>
                <TableCell>Active Loans</TableCell>
                <TableCell>Borrowed</TableCell>
                <TableCell>Contact</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {members.length === 0 ? (
                <TableRow><TableCell colSpan={6} align="center" sx={{ py: 4 }}>No members match your search.</TableCell></TableRow>
              ) : (
                members.map((m) => (
                  <TableRow key={m.uid} hover>
                    <TableCell>
                      <Stack direction="row" spacing={1.25} sx={{alignItems: 'center'}}>
                        <Avatar src={m.photoURL || undefined} sx={{ width: 32, height: 32, bgcolor: 'primary.main', fontSize: '0.8rem' }}>
                          {(m.displayName || 'R')[0].toUpperCase()}
                        </Avatar>
                        <Box>
                          <Typography variant="body2" sx={{ fontWeight: 600 }}>{m.displayName}</Typography>
                          <Typography variant="caption" color="text.secondary">{m.email}</Typography>
                        </Box>
                      </Stack>
                    </TableCell>
                    <TableCell><Chip size="small" variant="outlined" label={m.membershipCode || '—'} sx={{ fontFamily: 'monospace' }} /></TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={0.75} sx={{alignItems: 'center'}}>
                        <Chip
                          size="small"
                          color={m.role === 'admin' ? 'warning' : m.role === 'librarian' ? 'success' : 'default'}
                          label={m.role === 'admin' ? 'Admin' : m.role === 'librarian' ? 'Librarian' : 'Student'}
                        />
                        {isSuperAdmin && m.role !== 'admin' && (
                          <Button size="small" variant="outlined" sx={{ py: 0.15, px: 1, fontSize: '0.7rem' }} disabled={roleBusyUid === m.uid} onClick={() => handleRoleToggle(m)}>
                            {roleBusyUid === m.uid ? '…' : m.role === 'librarian' ? 'Set Student' : 'Make Librarian'}
                          </Button>
                        )}
                      </Stack>
                    </TableCell>
                    <TableCell>{m.activeLoansCount} / {settingsForm.maxActiveLoans}</TableCell>
                    <TableCell>{m.totalBorrowed}</TableCell>
                    <TableCell><Typography variant="caption" color="text.secondary">{m.phone || '—'}</Typography></TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      {isSuperAdmin && (
        <Paper variant="outlined" sx={{ p: 2.5 }}>
          <Stack direction="row"    useFlexGap sx={{justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', mb: 2}}>
            <Stack direction="row" spacing={1} sx={{alignItems: 'center'}}>
              <BookmarksOutlinedIcon color="primary" fontSize="small" />
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Multi-Library Branches ({libraries.length || 1})</Typography>
            </Stack>
            <Button size="small" variant="outlined" startIcon={<CheckCircleOutlineIcon />} disabled={snapshotBusy} onClick={handleRecordSnapshot}>
              {snapshotBusy ? 'Recording…' : 'Record Verified Backup Snapshot'}
            </Button>
          </Stack>

          {libraries.length > 0 && (
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 1.5, mb: 2.5 }}>
              {libraries.map((lib) => {
                const isCurrent = lib.id === activeLibraryId;
                return (
                  <Paper key={lib.id} variant="outlined" sx={{ p: 1.75, borderColor: isCurrent ? 'primary.main' : 'divider', bgcolor: isCurrent ? 'action.hover' : undefined }}>
                    <Stack direction="row" sx={{justifyContent: 'space-between', alignItems: 'center'}}>
                      <Chip size="small" variant="outlined" label={lib.code} sx={{ fontFamily: 'monospace' }} />
                      <Chip size="small" label={lib.institutionType} />
                    </Stack>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700, mt: 1 }}>{lib.name}</Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>UPI: {lib.upiId}</Typography>
                    <Button size="small" variant={isCurrent ? 'contained' : 'outlined'} disabled={isCurrent} onClick={() => onSwitchLibrary?.(lib.id)}>
                      {isCurrent ? 'Active Branch' : 'Switch Branch'}
                    </Button>
                  </Paper>
                );
              })}
            </Box>
          )}

          <Divider sx={{ my: 2 }} />
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5 }}>Add New College / School Library Branch</Typography>
          <Box component="form" onSubmit={handleCreateLibrary}>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
              <TextField label="Library Name" required size="small" fullWidth value={newLib.name} onChange={(e) => setNewLib((s) => ({ ...s, name: e.target.value }))} placeholder="e.g., St. Xavier College Library" />
              <TextField label="Short Code" required size="small" fullWidth value={newLib.code} onChange={(e) => setNewLib((s) => ({ ...s, code: e.target.value.toUpperCase() }))} placeholder="e.g., SXC-01" />
              <TextField select label="Institution Type" size="small" fullWidth value={newLib.institutionType} onChange={(e) => setNewLib((s) => ({ ...s, institutionType: e.target.value }))}>
                <MenuItem value="College">College</MenuItem>
                <MenuItem value="School">School</MenuItem>
                <MenuItem value="University">University</MenuItem>
              </TextField>
              <TextField label="Branch UPI ID" size="small" fullWidth value={newLib.upiId} onChange={(e) => setNewLib((s) => ({ ...s, upiId: e.target.value }))} placeholder={settingsForm.upiId} />
            </Box>
            <Box sx={{ mt: 1.5, display: 'flex', justifyContent: 'flex-end' }}>
              <Button type="submit" size="small" variant="contained" startIcon={<AddIcon />} disabled={creatingLib}>
                {creatingLib ? 'Creating…' : 'Create Library Branch'}
              </Button>
            </Box>
          </Box>
        </Paper>
      )}

      {isSuperAdmin && (
        <Paper variant="outlined">
          <Stack direction="row" sx={{justifyContent: 'space-between', alignItems: 'center', px: 2.5, py: 1.75, borderBottom: 1, borderColor: 'divider'}}>
            <Stack direction="row" spacing={1} sx={{alignItems: 'center'}}>
              <AutoAwesomeIcon color="primary" fontSize="small" />
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>SaaS Pilot Inquiries ({inquiries.length})</Typography>
            </Stack>
            <Button size="small" variant="outlined" startIcon={<RefreshIcon />} onClick={refreshInquiries} disabled={inquiriesLoading}>
              Refresh
            </Button>
          </Stack>
          {inquiries.length === 0 ? (
            <Typography variant="body2" color="text.secondary" sx={{ p: 3, textAlign: 'center' }}>
              No institution pilot requests yet. Leads submitted on the Plans &amp; Pricing page appear here.
            </Typography>
          ) : (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Institution</TableCell>
                    <TableCell>Contact</TableCell>
                    <TableCell>Plan &amp; Size</TableCell>
                    <TableCell>Notes</TableCell>
                    <TableCell>Submitted</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {inquiries.map((inq) => (
                    <TableRow key={inq.id} hover>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>{inq.institutionName}</Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>{inq.id}</Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">{inq.contactName}</Typography>
                        <Typography variant="caption" color="text.secondary">{inq.email}{inq.phone ? ` · ${inq.phone}` : ''}</Typography>
                      </TableCell>
                      <TableCell>
                        <Chip size="small" label={inq.plan || inq.planInterest || 'Free Trial'} />
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>{inq.memberCount}</Typography>
                      </TableCell>
                      <TableCell sx={{ maxWidth: 260, fontSize: '0.82rem' }}>{inq.notes || '—'}</TableCell>
                      <TableCell><Typography variant="caption" color="text.secondary">{formatDateTime(inq.createdAt)}</Typography></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Paper>
      )}

      <Paper variant="outlined">
        <Stack direction="row" spacing={1} sx={{alignItems: 'center', px: 2.5, py: 1.75, borderBottom: 1, borderColor: 'divider'}}>
          <HistoryIcon color="primary" fontSize="small" />
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Recent Desk Activity</Typography>
        </Stack>
        {logs.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ p: 3, textAlign: 'center' }}>No recorded activity yet.</Typography>
        ) : (
          <Stack divider={<Divider />} sx={{ maxHeight: 360, overflowY: 'auto' }}>
            {logs.map((g) => (
              <Box key={g.id} sx={{ px: 2.5, py: 1.25 }}>
                <Typography variant="body2">{g.summary}</Typography>
                <Typography variant="caption" color="text.secondary">{g.actorName} · {formatDateTime(g.createdAt)}</Typography>
              </Box>
            ))}
          </Stack>
        )}
      </Paper>

      <Dialog open={Boolean(rejectTargetId)} onClose={() => setRejectTargetId(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontFamily: "'Fraunces', Georgia, serif" }}>
          Reject UPI Reference
        </DialogTitle>
        <form onSubmit={handleConfirmReject}>
          <DialogContent dividers>
            <TextField
              label="Rejection Reason (Optional)"
              fullWidth
              size="small"
              autoFocus
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g., UTR not found in bank statement"
              slotProps={{ htmlInput: { maxLength: 200 } }}
            />
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2 }}>
            <Button onClick={() => setRejectTargetId(null)}>Cancel</Button>
            <Button type="submit" variant="contained" color="error">
              Reject Payment
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Stack>
  );
}
