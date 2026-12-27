import React, { useState, useEffect } from 'react';
import {
  Users,
  BookMarked,
  AlertTriangle,
  IndianRupee,
  Clock,
  Activity,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Settings,
  Save,
  Smartphone,
  Download,
  Upload,
  BarChart3,
  MessageCircle,
  Mail,
  Copy,
  Database,
  Printer,
  Sparkles,
} from 'lucide-react';
import { api } from '../lib/api';

function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function downloadCsv(filename, rows) {
  if (!rows || rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const esc = (v) => {
    const s = String(v ?? '');
    const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const csv = [
    headers.join(','),
    ...rows.map((r) => headers.map((h) => esc(r[h])).join(',')),
  ].join('\n');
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
  const [newLib, setNewLib] = useState({
    name: '',
    code: '',
    institutionType: 'College',
    upiId: '',
    libraryAddress: '',
  });
  const [copiedLoanId, setCopiedLoanId] = useState(null);
  const [inquiries, setInquiries] = useState([]);
  const [inquiriesLoading, setInquiriesLoading] = useState(false);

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
    if (isSuperAdmin) {
      refreshInquiries();
    }
  }, [isSuperAdmin]);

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

  const metrics = overview?.metrics || {
    totalTitles: 0,
    totalCopies: 0,
    availableCopies: 0,
    activeLoans: 0,
    overdueLoans: 0,
    activeHolds: 0,
    totalMembers: 0,
    unpaidFines: 0,
    collectedFines: 0,
    pendingPaymentsCount: 0,
  };

  const analytics = overview?.analytics || {
    categoryBreakdown: [],
    topBooks: [],
    loanBreakdown: { issued: 0, overdue: 0, returned: 0 },
  };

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

  async function handleVerify(paymentId, decision) {
    setBusyPayId(paymentId);
    try {
      let reason = '';
      if (decision === 'reject') {
        reason = window.prompt('Reason for rejecting this UPI reference (optional):', 'UTR not found in bank statement') || '';
      }
      await onVerifyPayment(paymentId, decision, reason);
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

  return (
    <div className="admin-print-area">
      <div className="page-header">
        <div>
          <h1>Librarian Overview &amp; Analytics</h1>
          <p className="page-subtitle">
            Collection charts, CSV import/export, UPI verification queue, members, and policy settings.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onRefresh} disabled={loading}>
            <RefreshCw size={14} /> Refresh
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onOpenCsvImport}>
            <Upload size={14} /> Import CSV
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={onOpenAddBook}>
            + Add Book
          </button>
        </div>
      </div>

      {!overview?.settings?.upiConfigured && (
        <div className="inline-banner" style={{ marginBottom: 18 }}>
          <span>
            <strong>Before going live:</strong> Set your real Receiver UPI ID (e.g., <span className="mono">library@okicici</span>) in Library &amp; Payment Settings below.
          </span>
          <a
            href="#set-upi"
            onClick={(e) => {
              e.preventDefault();
              document.getElementById('set-upi')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              document.getElementById('set-upi')?.focus();
            }}
          >
            Set UPI ID &rarr;
          </a>
        </div>
      )}

      {/* KPI Metrics */}
      <div className="metrics-grid">
        <div className="metric-card">
          <div className="metric-label">Catalog Stock <BookMarked size={16} color="#1e4d3b" /></div>
          <div className="metric-value">{metrics.availableCopies}/{metrics.totalCopies}</div>
          <div className="metric-note">{metrics.totalTitles} unique titles</div>
        </div>
        <div className="metric-card">
          <div className="metric-label">Active Loans <Clock size={16} color="#284b70" /></div>
          <div className="metric-value">{metrics.activeLoans}</div>
          <div className="metric-note">{metrics.activeHolds} active holds waiting</div>
        </div>
        <div className="metric-card">
          <div className="metric-label">Overdue Returns <AlertTriangle size={16} color="#9b2c2c" /></div>
          <div className="metric-value" style={{ color: metrics.overdueLoans > 0 ? '#9b2c2c' : undefined }}>
            {metrics.overdueLoans}
          </div>
          <div className="metric-note">Flagged for follow-up</div>
        </div>
        <div className="metric-card">
          <div className="metric-label">UPI Verifications <Smartphone size={16} color="#b47b2b" /></div>
          <div className="metric-value" style={{ color: pendingPayments.length > 0 ? '#9a6318' : undefined }}>
            {pendingPayments.length}
          </div>
          <div className="metric-note">Pending review</div>
        </div>
        <div className="metric-card">
          <div className="metric-label">Dues &amp; Coupons <IndianRupee size={16} color="#1e6047" /></div>
          <div className="metric-value">₹{metrics.unpaidFines}</div>
          <div className="metric-note">
            ₹{metrics.collectedFines} collected · {metrics.couponsIssued || 0} WELCOME10 (₹{metrics.couponDiscountUsed || 0} used)
          </div>
        </div>
      </div>

      {/* Visual Analytics Charts */}
      <div className="analytics-grid">
        <div className="panel" style={{ marginBottom: 0 }}>
          <div className="panel-header">
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <BarChart3 size={17} color="#1e4d3b" /> Copies by Category
            </h3>
          </div>
          <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
            {analytics.categoryBreakdown.length === 0 ? (
              <p className="table-secondary">No catalog data yet.</p>
            ) : (
              analytics.categoryBreakdown.map((item) => (
                <div key={item.category} className="chart-bar-row">
                  <div className="chart-bar-label">
                    <span>{item.category}</span>
                    <strong>{item.copies}</strong>
                  </div>
                  <div className="chart-bar-track">
                    <div
                      className="chart-bar-fill"
                      style={{ width: `${Math.round((item.copies / maxCatCopies) * 100)}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="panel" style={{ marginBottom: 0 }}>
          <div className="panel-header">
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <BookMarked size={17} color="#b47b2b" /> Most Borrowed Titles
            </h3>
          </div>
          <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
            {analytics.topBooks.length === 0 ? (
              <p className="table-secondary">No borrowing history yet.</p>
            ) : (
              analytics.topBooks.map((item) => (
                <div key={item.id} className="chart-bar-row">
                  <div className="chart-bar-label">
                    <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 220 }}>
                      {item.title}
                    </span>
                    <strong>{item.borrowedCount}</strong>
                  </div>
                  <div className="chart-bar-track">
                    <div
                      className="chart-bar-fill brass"
                      style={{ width: `${Math.round((item.borrowedCount / maxBorrowed) * 100)}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Data Export Strip */}
      <div className="panel" style={{ marginTop: 22, padding: '14px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <strong style={{ fontSize: '0.92rem' }}>Export Reports (CSV)</strong>
          <div className="table-secondary">Download instant spreadsheet backups for audits &amp; reporting.</div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => downloadCsv('librisvault-books.csv', overview?.exportBooks || [])}
          >
            <Download size={14} /> Books CSV
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => downloadCsv('librisvault-loans.csv', overview?.exportLoans || [])}
          >
            <Download size={14} /> Loans CSV
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => downloadCsv('librisvault-members.csv', overview?.members || [])}
          >
            <Download size={14} /> Members CSV
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() =>
              downloadCsv(
                'librisvault-defaulters.csv',
                (overview?.exportLoans || []).filter(
                  (l) => l.status === 'overdue' || (!l.finePaid && Number(l.fineAmount || 0) > 0)
                )
              )
            }
          >
            <Download size={14} /> Defaulters CSV
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm no-print"
            onClick={handlePrintAuditReport}
          >
            <Printer size={14} /> Print Audit Report (PDF)
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={backupBusy}
            onClick={handleDownloadBackup}
          >
            <Database size={14} /> {backupBusy ? 'Exporting…' : 'Full JSON Backup'}
          </button>
        </div>
      </div>

      {/* Due & Overdue Reminders (One-Click WhatsApp / Email) */}
      <div className="panel">
        <div className="panel-header">
          <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <MessageCircle size={18} color="#1e6047" /> Due &amp; Overdue Reminders
          </h3>
          <span className={`badge ${(overview?.reminderLoans || []).length > 0 ? 'badge-warn' : 'badge-ok'}`}>
            {(overview?.reminderLoans || []).length} to notify
          </span>
        </div>
        {(overview?.reminderLoans || []).length === 0 ? (
          <div style={{ padding: 24, textAlign: 'center', color: 'var(--ink-muted)' }}>
            All borrowed books are on schedule with no overdue fines pending.
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Book</th>
                  <th>Due / Status</th>
                  <th>Fine</th>
                  <th style={{ textAlign: 'right' }}>Send Reminder</th>
                </tr>
              </thead>
              <tbody>
                {(overview?.reminderLoans || []).map((loan) => {
                  const msg = buildReminderMessage(loan, overview?.settings?.payeeName);
                  const waDigits = normalizePhoneForWa(loan.borrowerPhone);
                  const waUrl = waDigits ? `https://wa.me/${waDigits}?text=${encodeURIComponent(msg)}` : '';
                  const mailUrl = loan.borrowerEmail
                    ? `mailto:${encodeURIComponent(loan.borrowerEmail)}?subject=${encodeURIComponent(`Library Reminder: ${loan.bookTitle}`)}&body=${encodeURIComponent(msg)}`
                    : '';
                  return (
                    <tr key={loan.id}>
                      <td>
                        <div className="table-primary">{loan.borrowerName}</div>
                        <div className="table-secondary">{loan.borrowerPhone || loan.borrowerEmail || 'No contact saved'}</div>
                      </td>
                      <td>{loan.bookTitle}</td>
                      <td>
                        <span className={`badge ${loan.status === 'overdue' ? 'badge-danger' : 'badge-warn'}`}>
                          {loan.status === 'overdue' ? 'Overdue' : !loan.finePaid && loan.fineAmount > 0 ? 'Unpaid Fine' : 'Due Soon'}
                        </span>
                        <div className="table-secondary" style={{ marginTop: 2 }}>{formatDueShort(loan.dueDate)}</div>
                      </td>
                      <td><strong>{loan.fineAmount > 0 ? `₹${loan.fineAmount}` : '—'}</strong></td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                          {waUrl && (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn btn-primary btn-sm"
                              style={{ textDecoration: 'none' }}
                            >
                              <MessageCircle size={13} /> WhatsApp
                            </a>
                          )}
                          {mailUrl && (
                            <a
                              href={mailUrl}
                              className="btn btn-secondary btn-sm"
                              style={{ textDecoration: 'none' }}
                            >
                              <Mail size={13} /> Email
                            </a>
                          )}
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleCopyReminder(loan)}
                          >
                            <Copy size={13} /> {copiedLoanId === loan.id ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* UPI Payments Verification Queue */}
      <div className="panel">
        <div className="panel-header">
          <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Smartphone size={18} color="#b47b2b" /> UPI &amp; Fine Payments Queue
          </h3>
          <span className={`badge ${pendingPayments.length > 0 ? 'badge-warn' : 'badge-ok'}`}>
            {pendingPayments.length} pending
          </span>
        </div>
        {payments.length === 0 ? (
          <div style={{ padding: 28, textAlign: 'center', color: 'var(--ink-muted)' }}>
            No payment submissions yet. Members can pay overdue fines using the UPI QR modal.
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Book</th>
                  <th>Amount</th>
                  <th>Method / UTR Ref</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Verify</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <div className="table-primary">{p.payerName}</div>
                      <div className="table-secondary">{formatDateTime(p.createdAt)}</div>
                    </td>
                    <td>{p.bookTitle}</td>
                    <td><strong>₹{p.amount}</strong></td>
                    <td>
                      <span className="badge badge-neutral" style={{ marginRight: 6 }}>
                        {p.method.toUpperCase()}
                      </span>
                      <span className="mono" style={{ fontSize: '0.78rem' }}>{p.utrRef}</span>
                    </td>
                    <td>
                      {p.status === 'verified' && <span className="badge badge-ok">Verified</span>}
                      {p.status === 'pending_verification' && <span className="badge badge-warn">Pending</span>}
                      {p.status === 'pending_gateway' && <span className="badge badge-neutral">Awaiting Gateway</span>}
                      {p.status === 'rejected' && <span className="badge badge-danger">Rejected</span>}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      {p.status === 'pending_verification' ? (
                        <div style={{ display: 'inline-flex', gap: 6 }}>
                          <button type="button" className="btn btn-primary btn-sm" disabled={busyPayId === p.id} onClick={() => handleVerify(p.id, 'verify')}>
                            <CheckCircle2 size={14} /> Approve
                          </button>
                          <button type="button" className="btn btn-danger btn-sm" disabled={busyPayId === p.id} onClick={() => handleVerify(p.id, 'reject')}>
                            <XCircle size={14} /> Reject
                          </button>
                        </div>
                      ) : (
                        <span className="table-secondary">{p.verifiedAt ? formatDateTime(p.verifiedAt) : '—'}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Library & UPI Settings */}
      <div className="panel">
        <div className="panel-header">
          <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Settings size={18} color="#1e4d3b" /> Library &amp; Payment Settings
          </h3>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <span className={`badge ${overview?.settings?.razorpayEnabled ? 'badge-ok' : 'badge-neutral'}`}>
              {overview?.settings?.razorpayEnabled ? 'Razorpay Live' : 'Razorpay Keys Pending'}
            </span>
            <span className={`badge ${overview?.settings?.upiConfigured ? 'badge-ok' : 'badge-warn'}`}>
              {overview?.settings?.upiConfigured ? 'Live UPI Active' : 'Demo UPI ID'}
            </span>
          </div>
        </div>
        <form onSubmit={handleSettingsSubmit} style={{ padding: 22 }}>
          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="set-upi">Receiver UPI ID (VPA) *</label>
              <input id="set-upi" className="mono" maxLength={100} value={settingsForm.upiId} onChange={(e) => setSettingsForm((s) => ({ ...s, upiId: e.target.value }))} placeholder="yourlibrary@okicici" required />
            </div>
            <div className="form-field">
              <label htmlFor="set-payee">Payee Display Name *</label>
              <input id="set-payee" maxLength={120} value={settingsForm.payeeName} onChange={(e) => setSettingsForm((s) => ({ ...s, payeeName: e.target.value }))} required />
            </div>
            <div className="form-field">
              <label htmlFor="set-fine">Overdue Fine (₹ / day)</label>
              <input id="set-fine" type="number" min={1} max={500} value={settingsForm.finePerDay} onChange={(e) => setSettingsForm((s) => ({ ...s, finePerDay: e.target.value }))} required />
            </div>
            <div className="form-field">
              <label htmlFor="set-days">Standard Loan Term (days)</label>
              <input id="set-days" type="number" min={1} max={90} value={settingsForm.loanDurationDays} onChange={(e) => setSettingsForm((s) => ({ ...s, loanDurationDays: e.target.value }))} required />
            </div>
            <div className="form-field">
              <label htmlFor="set-max">Max Active Books per Member</label>
              <input id="set-max" type="number" min={1} max={20} value={settingsForm.maxActiveLoans} onChange={(e) => setSettingsForm((s) => ({ ...s, maxActiveLoans: e.target.value }))} required />
            </div>
            <div className="form-field">
              <label htmlFor="set-email">Support Email (Receipts &amp; Help)</label>
              <input id="set-email" type="email" maxLength={160} value={settingsForm.supportEmail} onChange={(e) => setSettingsForm((s) => ({ ...s, supportEmail: e.target.value }))} placeholder="desk@yourlibrary.in" />
            </div>
            <div className="form-field">
              <label htmlFor="set-phone">Support Phone</label>
              <input id="set-phone" type="tel" maxLength={30} value={settingsForm.supportPhone} onChange={(e) => setSettingsForm((s) => ({ ...s, supportPhone: e.target.value }))} placeholder="+91 98765 43210" />
            </div>
            <div className="form-field">
              <label htmlFor="set-gstin">GSTIN (Optional, for Receipts)</label>
              <input id="set-gstin" className="mono" maxLength={15} value={settingsForm.gstin} onChange={(e) => setSettingsForm((s) => ({ ...s, gstin: e.target.value.toUpperCase() }))} placeholder="22AAAAA0000A1Z5" />
            </div>
            <div className="form-field full">
              <label htmlFor="set-addr">Library Address (Printed on Receipts)</label>
              <input id="set-addr" maxLength={240} value={settingsForm.libraryAddress} onChange={(e) => setSettingsForm((s) => ({ ...s, libraryAddress: e.target.value }))} placeholder="e.g., 2nd Floor, Knowledge Hub, MG Road, Jaipur" />
            </div>
          </div>
          <div style={{ marginTop: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <span className="table-secondary">Every UPI QR code, deep link, and printable receipt updates immediately.</span>
            <button type="submit" className="btn btn-primary" disabled={savingSettings}>
              <Save size={15} /> {savingSettings ? 'Saving…' : 'Save Settings'}
            </button>
          </div>
        </form>
      </div>

      {/* Members Directory */}
      <div className="panel">
        <div className="panel-header" style={{ gap: 10, flexWrap: 'wrap' }}>
          <h3>Registered Members ({metrics.totalMembers})</h3>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <label
              className="btn btn-secondary btn-sm"
              style={{ cursor: 'pointer', margin: 0 }}
              title="Upload CSV with columns: name,email,phone,address,role"
            >
              <Upload size={14} /> Import Members CSV
              <input
                type="file"
                accept=".csv,text/csv"
                style={{ display: 'none' }}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  try {
                    const text = await file.text();
                    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
                    if (lines.length < 2) {
                      onNotify?.('CSV needs a header row and at least 1 member row.', 'error');
                      return;
                    }
                    const parseRow = (line) => {
                      const out = [];
                      let cur = '';
                      let q = false;
                      for (let i = 0; i < line.length; i += 1) {
                        const ch = line[i];
                        if (ch === '"') {
                          if (q && line[i + 1] === '"') { cur += '"'; i += 1; }
                          else q = !q;
                        } else if (ch === ',' && !q) {
                          out.push(cur.trim());
                          cur = '';
                        } else cur += ch;
                      }
                      out.push(cur.trim());
                      return out;
                    };
                    const hdr = parseRow(lines[0]).map((h) => h.toLowerCase());
                    const rows = lines.slice(1, 101).map((line) => {
                      const cols = parseRow(line);
                      const obj = {};
                      hdr.forEach((h, idx) => { obj[h] = cols[idx] || ''; });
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
            </label>
            <select
              aria-label="Filter members"
              className="select-input"
              value={memberFilter}
              onChange={(e) => setMemberFilter(e.target.value)}
            >
              <option value="all">All Members</option>
              <option value="active">With Active Loans</option>
              <option value="withPhone">With Phone Saved</option>
            </select>
            <input
              type="search"
              placeholder="Search name, email, phone, ID…"
              value={memberSearch}
              onChange={(e) => setMemberSearch(e.target.value)}
              className="select-input"
              style={{ minWidth: 220, borderRadius: 99 }}
            />
          </div>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Member</th>
                <th>Card ID</th>
                <th>Role</th>
                <th>Active Loans</th>
                <th>Total Borrowed</th>
                <th>Contact</th>
              </tr>
            </thead>
            <tbody>
              {members.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: 28, color: 'var(--ink-muted)' }}>
                    No members match your search.
                  </td>
                </tr>
              ) : (
                members.map((m) => (
                  <tr key={m.uid}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        {m.photoURL ? (
                          <img className="user-avatar" src={m.photoURL} alt={m.displayName} />
                        ) : (
                          <div className="user-avatar">{(m.displayName || 'R')[0].toUpperCase()}</div>
                        )}
                        <div>
                          <div className="table-primary">{m.displayName}</div>
                          <div className="table-secondary">{m.email}</div>
                        </div>
                      </div>
                    </td>
                    <td><span className="cover-shelf">{m.membershipCode || '—'}</span></td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <span className={`badge ${m.role === 'admin' ? 'badge-warn' : m.role === 'librarian' ? 'badge-ok' : 'badge-neutral'}`}>
                          {m.role === 'admin' ? 'Admin' : m.role === 'librarian' ? 'Librarian' : 'Student'}
                        </span>
                        {isSuperAdmin && m.role !== 'admin' && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            style={{ height: 24, padding: '0 8px', fontSize: '0.72rem' }}
                            disabled={roleBusyUid === m.uid}
                            onClick={() => handleRoleToggle(m)}
                          >
                            {roleBusyUid === m.uid
                              ? '…'
                              : m.role === 'librarian'
                                ? 'Set Student'
                                : 'Make Librarian'}
                          </button>
                        )}
                      </div>
                    </td>
                    <td>{m.activeLoansCount} / {settingsForm.maxActiveLoans}</td>
                    <td>{m.totalBorrowed}</td>
                    <td><div className="table-secondary">{m.phone || 'No phone saved'}</div></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Multi-Library Tenancy (College & School Branches) */}
      {isSuperAdmin && (
        <div className="panel" style={{ marginBottom: 24 }}>
          <div className="panel-header" style={{ flexWrap: 'wrap', gap: 8 }}>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <BookMarked size={18} color="#1e4d3b" /> Multi-Library Branches ({libraries.length || 1})
            </h3>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={snapshotBusy}
              onClick={handleRecordSnapshot}
            >
              <CheckCircle2 size={14} /> {snapshotBusy ? 'Recording…' : 'Record Verified Backup Snapshot'}
            </button>
          </div>
          <div style={{ padding: 22, display: 'grid', gap: 18 }}>
            {libraries.length > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 12 }}>
                {libraries.map((lib) => {
                  const isCurrent = lib.id === activeLibraryId;
                  return (
                    <div
                      key={lib.id}
                      style={{
                        border: isCurrent ? '1.5px solid var(--accent-forest)' : '1px solid var(--border-light)',
                        borderRadius: 12,
                        padding: 14,
                        background: isCurrent ? 'var(--accent-forest-soft)' : 'var(--bg-canvas)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <span className="cover-shelf">{lib.code}</span>
                        <span className="badge badge-neutral">{lib.institutionType}</span>
                      </div>
                      <div style={{ fontWeight: 700, marginTop: 8 }}>{lib.name}</div>
                      <div className="table-secondary" style={{ fontSize: '0.76rem', marginTop: 2 }}>
                        UPI: <span className="mono">{lib.upiId}</span>
                      </div>
                      <div style={{ marginTop: 10 }}>
                        <button
                          type="button"
                          className={`btn btn-sm ${isCurrent ? 'btn-primary' : 'btn-secondary'}`}
                          disabled={isCurrent}
                          onClick={() => onSwitchLibrary?.(lib.id)}
                        >
                          {isCurrent ? 'Active Branch' : 'Switch to Branch'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <form onSubmit={handleCreateLibrary} style={{ borderTop: '1px solid var(--border-light)', paddingTop: 16 }}>
              <div style={{ fontWeight: 700, fontSize: '0.9rem', marginBottom: 10 }}>Add New College / School Library Branch</div>
              <div className="form-grid">
                <div className="form-field">
                  <label htmlFor="lib-name">Library Name *</label>
                  <input
                    id="lib-name"
                    maxLength={120}
                    value={newLib.name}
                    onChange={(e) => setNewLib((s) => ({ ...s, name: e.target.value }))}
                    placeholder="e.g., St. Xavier College Library"
                    required
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="lib-code">Short Code *</label>
                  <input
                    id="lib-code"
                    className="mono"
                    maxLength={24}
                    value={newLib.code}
                    onChange={(e) => setNewLib((s) => ({ ...s, code: e.target.value.toUpperCase() }))}
                    placeholder="e.g., SXC-01"
                    required
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="lib-type">Institution Type</label>
                  <select
                    id="lib-type"
                    value={newLib.institutionType}
                    onChange={(e) => setNewLib((s) => ({ ...s, institutionType: e.target.value }))}
                  >
                    <option value="College">College</option>
                    <option value="School">School</option>
                    <option value="University">University</option>
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="lib-upi">Branch UPI ID</label>
                  <input
                    id="lib-upi"
                    className="mono"
                    maxLength={100}
                    value={newLib.upiId}
                    onChange={(e) => setNewLib((s) => ({ ...s, upiId: e.target.value }))}
                    placeholder={settingsForm.upiId}
                  />
                </div>
              </div>
              <div style={{ marginTop: 12, display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" className="btn btn-primary btn-sm" disabled={creatingLib}>
                  <Plus size={14} /> {creatingLib ? 'Creating…' : 'Create Library Branch'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isSuperAdmin && (
        <div className="panel" style={{ marginBottom: 22 }}>
          <div className="panel-header">
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={18} color="#1e4d3b" /> SaaS Pilot Inquiries ({inquiries.length})
            </h3>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={refreshInquiries}
              disabled={inquiriesLoading}
            >
              <RefreshCw size={14} className={inquiriesLoading ? 'spin' : ''} /> Refresh
            </button>
          </div>
          {inquiries.length === 0 ? (
            <div style={{ padding: 22, textAlign: 'center', color: 'var(--ink-muted)' }}>
              No institution pilot requests yet. Leads submitted on the Plans &amp; Pricing page appear here.
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Institution</th>
                    <th>Contact</th>
                    <th>Plan &amp; Size</th>
                    <th>Notes</th>
                    <th>Submitted</th>
                  </tr>
                </thead>
                <tbody>
                  {inquiries.map((inq) => (
                    <tr key={inq.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{inq.institutionName}</div>
                        <div className="table-secondary mono">{inq.id}</div>
                      </td>
                      <td>
                        <div>{inq.contactName}</div>
                        <div className="table-secondary">{inq.email}{inq.phone ? ` · ${inq.phone}` : ''}</div>
                      </td>
                      <td>
                        <span className="badge badge-neutral">{inq.plan || inq.planInterest || 'Free Trial'}</span>
                        <div className="table-secondary">{inq.memberCount}</div>
                      </td>
                      <td style={{ maxWidth: 260, fontSize: '0.82rem' }}>{inq.notes || '—'}</td>
                      <td className="table-secondary">{formatDateTime(inq.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Audit Activity */}
      <div className="panel">
        <div className="panel-header">
          <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Activity size={18} color="#1e4d3b" /> Recent Desk Activity
          </h3>
        </div>
        {logs.length === 0 ? (
          <div style={{ padding: 28, textAlign: 'center', color: 'var(--ink-muted)' }}>No recorded activity yet.</div>
        ) : (
          <ul className="activity-list">
            {logs.map((g) => (
              <li key={g.id} className="activity-item">
                <span className="activity-dot" />
                <div>
                  <div className="activity-summary">{g.summary}</div>
                  <div className="activity-meta">{g.actorName} · {formatDateTime(g.createdAt)}</div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
