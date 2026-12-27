import React, { useState, useMemo } from 'react';
import {
  RotateCcw,
  CalendarPlus,
  CheckCircle2,
  AlertTriangle,
  IndianRupee,
  BookOpen,
  Smartphone,
  Clock,
} from 'lucide-react';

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
      <div className="empty-state">
        <div className="empty-icon"><BookOpen size={24} /></div>
        <h3>Sign in to view your loans</h3>
        <p>Track due dates, renew borrowed books, and pay overdue fines or reading fees instantly via UPI.</p>
        <button type="button" className="btn btn-primary" onClick={onSignIn}>
          Sign In
        </button>
      </div>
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

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>{isAdmin ? 'Issue & Return Ledger' : 'My Borrowed Books'}</h1>
          <p className="page-subtitle">
            {isAdmin
              ? `All loan records, renewals, condition logs, and UPI fine settlements (₹${finePerDay}/day).`
              : `Standard loan term is ${loanDurationDays} days (up to 2 renewals). Overdue fines (₹${finePerDay}/day) can be paid via UPI.`}
          </p>
        </div>
        {onOpenKiosk && (
          <button type="button" className="btn btn-primary" onClick={onOpenKiosk}>
            Open Check-In / Out Kiosk
          </button>
        )}
      </div>

      <div className="metrics-grid">
        <div className="metric-card">
          <div className="metric-label">Active Loans <BookOpen size={16} color="#1e4d3b" /></div>
          <div className="metric-value">{counts.active}</div>
          <div className="metric-note">{isAdmin ? 'Across all members' : `Limit: ${maxActiveLoans} books`}</div>
        </div>
        <div className="metric-card">
          <div className="metric-label">Overdue <AlertTriangle size={16} color="#9b2c2c" /></div>
          <div className="metric-value" style={{ color: counts.overdue > 0 ? '#9b2c2c' : undefined }}>
            {counts.overdue}
          </div>
          <div className="metric-note">₹{finePerDay} charged per late day</div>
        </div>
        <div className="metric-card">
          <div className="metric-label">Returned <CheckCircle2 size={16} color="#1e6047" /></div>
          <div className="metric-value">{counts.returned}</div>
          <div className="metric-note">Completed reading history</div>
        </div>
        <div className="metric-card">
          <div className="metric-label">Pending Fines <IndianRupee size={16} color="#b47b2b" /></div>
          <div className="metric-value">₹{counts.unpaid}</div>
          <div className="metric-note">{counts.unpaid === 0 ? 'All clear' : 'Pay instantly via UPI'}</div>
        </div>
      </div>

      <div className="filter-bar">
        <div className="category-chips">
          {[
            { id: 'active', label: `Active (${counts.active})` },
            { id: 'overdue', label: `Overdue (${counts.overdue})` },
            { id: 'fines', label: `Unpaid Fines (${counts.finesCount})` },
            { id: 'returned', label: `Returned (${counts.returned})` },
            { id: 'all', label: `All (${enriched.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`chip ${filter === tab.id ? 'active' : ''}`}
              onClick={() => setFilter(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="panel">
        {visible.length === 0 ? (
          <div style={{ padding: '44px 20px', textAlign: 'center', color: 'var(--ink-secondary)' }}>
            No loans match this filter right now.
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Book</th>
                  {isAdmin && <th>Borrower</th>}
                  <th>Issued / Slip</th>
                  <th>Due Date</th>
                  <th>Status</th>
                  <th>Fine / UPI</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((loan) => {
                  const isBusy = busyId === loan.id;
                  const canPayUpi =
                    loan.effectiveFine > 0 &&
                    !loan.finePaid &&
                    loan.paymentStatus !== 'pending_verification';
                  return (
                    <tr key={loan.id}>
                      <td>
                        <div className="table-book-cell">
                          <img
                            className="table-thumb"
                            src={loan.bookCoverUrl || '/images/cover-fiction.jpg'}
                            alt={loan.bookTitle}
                          />
                          <div>
                            <div className="table-primary">{loan.bookTitle}</div>
                            <div className="table-secondary">{loan.bookAuthor}</div>
                          </div>
                        </div>
                      </td>
                      {isAdmin && (
                        <td>
                          <div className="table-primary">{loan.borrowerName}</div>
                          <div className="table-secondary mono">{loan.borrowerUid.slice(0, 8)}…</div>
                        </td>
                      )}
                      <td>
                        <div>{formatDate(loan.issuedAt)}</div>
                        {loan.receiptCode && (
                          <div className="table-secondary mono" style={{ fontSize: '0.72rem' }}>
                            {loan.receiptCode}
                          </div>
                        )}
                      </td>
                      <td>
                        <div style={{ fontWeight: loan.effectiveStatus === 'overdue' ? 700 : 500, color: loan.effectiveStatus === 'overdue' ? '#9b2c2c' : undefined }}>
                          {formatDate(loan.dueDate)}
                        </div>
                        {loan.renewCount > 0 && (
                          <div className="table-secondary">Renewed {loan.renewCount}/2</div>
                        )}
                      </td>
                      <td>
                        {loan.effectiveStatus === 'returned' && (
                          <span className="badge badge-ok">
                            Returned{loan.conditionOnReturn && loan.conditionOnReturn !== 'good' ? ` · ${loan.conditionOnReturn.replace('_', ' ')}` : ''}
                          </span>
                        )}
                        {loan.effectiveStatus === 'issued' && (
                          <span className="badge badge-info">Issued</span>
                        )}
                        {loan.effectiveStatus === 'overdue' && (
                          <span className="badge badge-danger">Overdue</span>
                        )}
                      </td>
                      <td>
                        {loan.effectiveFine > 0 ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start' }}>
                            {loan.finePaid ? (
                              <span className="badge badge-ok">
                                ₹{loan.effectiveFine} Paid{loan.paymentMethod ? ` (${loan.paymentMethod.toUpperCase()})` : ''}
                              </span>
                            ) : loan.paymentStatus === 'pending_verification' ? (
                              <span className="badge badge-info">
                                <Clock size={11} /> ₹{loan.effectiveFine} Verifying
                              </span>
                            ) : loan.paymentStatus === 'rejected' ? (
                              <span className="badge badge-danger">
                                ₹{loan.effectiveFine} Ref Rejected
                              </span>
                            ) : (
                              <span className="badge badge-warn">
                                ₹{loan.effectiveFine} Due
                              </span>
                            )}
                            {loan.paymentRef && (
                              <span className="mono" style={{ fontSize: '0.68rem', color: 'var(--ink-muted)' }}>
                                {loan.paymentRef}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="table-secondary">—</span>
                        )}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                          {loan.effectiveStatus === 'issued' && loan.renewCount < 2 && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              disabled={isBusy}
                              onClick={() => runRow(loan.id, () => onRenew(loan))}
                            >
                              <CalendarPlus size={14} /> Renew
                            </button>
                          )}
                          {(loan.effectiveStatus === 'issued' || loan.effectiveStatus === 'overdue') && (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={isBusy}
                              onClick={() => runRow(loan.id, () => onReturn(loan))}
                            >
                              <RotateCcw size={14} /> Return
                            </button>
                          )}
                          {canPayUpi && onOpenUpi && (
                            <button
                              type="button"
                              className="btn btn-brass btn-sm"
                              disabled={isBusy}
                              onClick={() => onOpenUpi(loan)}
                            >
                              <Smartphone size={14} /> Pay UPI
                            </button>
                          )}
                          {isAdmin && loan.effectiveFine > 0 && !loan.finePaid && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              disabled={isBusy}
                              onClick={() => runRow(loan.id, () => onPayFine(loan))}
                            >
                              Cash Paid
                            </button>
                          )}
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
    </div>
  );
}
