import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  ScanLine,
  ArrowUpFromLine,
  ArrowDownToLine,
  Trash2,
  Camera,
  CheckCircle2,
  AlertTriangle,
  BookOpen,
  UserCheck,
  X,
} from 'lucide-react';

const TERM_PRESETS = [
  { days: 7, label: '7d', sub: 'Express' },
  { days: 14, label: '14d', sub: 'Standard' },
  { days: 21, label: '21d', sub: 'Extended' },
  { days: 30, label: '30d', sub: 'Research' },
];

const CONDITION_OPTIONS = [
  { id: 'good', label: 'Good', tone: 'ok' },
  { id: 'minor_wear', label: 'Minor Wear', tone: 'warn' },
  { id: 'damaged', label: 'Damaged', tone: 'danger' },
  { id: 'lost', label: 'Lost', tone: 'danger' },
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

  useEffect(() => {
    return () => stopCamera();
  }, []);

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
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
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
            // continue scanning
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
    if (Number(book.availableCopies || 0) <= 0) {
      onNotify?.(`"${book.title}" has no copies left on shelf.`, 'error');
      return;
    }
    if (bag.some((item) => item.id === book.id)) {
      onNotify?.(`"${book.title}" is already in the check-out bag.`, 'error');
      return;
    }
    if (currentMemberLoanCount + bag.length >= maxLoans) {
      onNotify?.(`Borrowing limit (${maxLoans} books) reached.`, 'error');
      return;
    }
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
      if (exact) {
        addToBag(exact);
      } else {
        onNotify?.('No exact ISBN/Shelf match — pick from the filtered list below.', 'error');
      }
    }
  }

  function handleScanSubmit(e) {
    e.preventDefault();
    handleScanValue(scanInput);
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
      <div className="empty-state">
        <div className="empty-icon"><ScanLine size={24} /></div>
        <h3>Modern Check-In &amp; Check-Out Kiosk</h3>
        <p>Sign In to scan ISBNs, check out multiple books in one slip, return items, and pay overdue fines via UPI.</p>
        <button type="button" className="btn btn-primary" onClick={onSignIn}>
          Sign In
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Check-In &amp; Check-Out Kiosk</h1>
          <p className="page-subtitle">
            Scan ISBN, shelf call number, or receipt slip for instant circulation &amp; digital receipts.
          </p>
        </div>

        <div className="kiosk-mode-switch" role="tablist" aria-label="Circulation mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'checkout'}
            className={mode === 'checkout' ? 'active' : ''}
            onClick={() => {
              setMode('checkout');
              setScanInput('');
            }}
          >
            <ArrowUpFromLine size={16} /> Check-Out
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'checkin'}
            className={mode === 'checkin' ? 'active' : ''}
            onClick={() => {
              setMode('checkin');
              setScanInput('');
            }}
          >
            <ArrowDownToLine size={16} /> Check-In
          </button>
        </div>
      </div>

      {/* Scanner Bar */}
      <form className="kiosk-scanner-bar" onSubmit={handleScanSubmit}>
        <ScanLine size={20} color="#1e4d3b" />
        <input
          ref={scanInputRef}
          id="kiosk-scan-input"
          type="text"
          value={scanInput}
          onChange={(e) => setScanInput(e.target.value)}
          placeholder={
            mode === 'checkout'
              ? 'Scan ISBN barcode, type shelf (e.g., T-104) or book title… press Enter'
              : 'Scan return ISBN, slip code (OUT-…), member name, or book title…'
          }
          autoComplete="off"
        />
        {scannerSupported && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={startCameraScanner}>
            <Camera size={15} /> Scan Camera
          </button>
        )}
        <button type="submit" className="btn btn-primary btn-sm">
          {mode === 'checkout' ? 'Add' : 'Find'}
        </button>
      </form>

      {scannerOpen && (
        <div className="overlay" role="dialog" aria-modal="true" aria-label="Barcode scanner">
          <div className="modal" style={{ maxWidth: 420 }}>
            <div className="modal-header">
              <h2>Scan Book Barcode / QR</h2>
              <button type="button" className="close-icon-btn" onClick={stopCamera}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body" style={{ padding: 16 }}>
              <video ref={videoRef} style={{ width: '100%', borderRadius: 12, background: '#111' }} playsInline muted />
              <p className="table-secondary" style={{ marginTop: 10, textAlign: 'center' }}>
                Point camera at the ISBN barcode on the back cover or slip QR code.
              </p>
            </div>
          </div>
        </div>
      )}

      {mode === 'checkout' ? (
        <div className="kiosk-grid">
          {/* Left: Quick Add Shelf */}
          <div className="panel" style={{ marginBottom: 0 }}>
            <div className="panel-header">
              <h3>{scanInput ? 'Matching Books' : 'Available on Shelf'}</h3>
              <span className="table-secondary">{matchingCheckoutBooks.length} shown</span>
            </div>
            <div className="kiosk-list">
              {matchingCheckoutBooks.length === 0 ? (
                <div style={{ padding: 32, textAlign: 'center', color: 'var(--ink-muted)' }}>
                  No books match &ldquo;{scanInput}&rdquo;.
                </div>
              ) : (
                matchingCheckoutBooks.map((book) => {
                  const inBag = bag.some((i) => i.id === book.id);
                  const avail = Number(book.availableCopies || 0) > 0;
                  return (
                    <div key={book.id} className="kiosk-book-row">
                      <img src={book.coverUrl || '/images/cover-fiction.jpg'} alt={book.title} className="table-thumb" />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="table-primary" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {book.title}
                        </div>
                        <div className="table-secondary">
                          {book.author} · <span className="mono">{book.isbn}</span> · Shelf {book.shelfLocation}
                        </div>
                      </div>
                      <span className={`badge ${avail ? 'badge-ok' : 'badge-danger'}`}>
                        {avail ? `${book.availableCopies} left` : 'Out'}
                      </span>
                      <button
                        type="button"
                        className={`btn btn-sm ${inBag ? 'btn-secondary' : 'btn-primary'}`}
                        disabled={!avail || inBag}
                        onClick={() => addToBag(book)}
                      >
                        {inBag ? 'In Bag' : '+ Add'}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right: Check-Out Bag */}
          <div className="panel kiosk-bag-panel" style={{ marginBottom: 0 }}>
            <div className="panel-header">
              <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <BookOpen size={18} color="#1e4d3b" /> Check-Out Bag
              </h3>
              <span className="badge badge-info">Quota left: {remainingQuota}</span>
            </div>

            <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 16 }}>
              {isAdmin && (
                <div className="form-field">
                  <label htmlFor="kiosk-member">
                    <UserCheck size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                    Member Card
                  </label>
                  <select
                    id="kiosk-member"
                    value={selectedBorrowerUid}
                    onChange={(e) => {
                      setSelectedBorrowerUid(e.target.value);
                      setBag([]);
                    }}
                  >
                    <option value="">Myself ({user.displayName})</option>
                    {members.map((m) => (
                      <option key={m.uid} value={m.uid}>
                        {m.displayName} ({m.membershipCode || 'CARD'}) — {m.activeLoansCount}/{maxLoans} active
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <div className="meta-item-label" style={{ marginBottom: 8 }}>
                  Loan Term {isAdmin ? '' : '(Standard)'}
                </div>
                <div className="term-chip-row">
                  {TERM_PRESETS.map((t) => {
                    const active = (isAdmin ? durationDays : settings?.loanDurationDays || 14) === t.days;
                    return (
                      <button
                        key={t.days}
                        type="button"
                        disabled={!isAdmin && t.days !== (settings?.loanDurationDays || 14)}
                        className={`term-chip ${active ? 'active' : ''}`}
                        onClick={() => isAdmin && setDurationDays(t.days)}
                      >
                        <strong>{t.label}</strong>
                        <span>{t.sub}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="table-secondary" style={{ marginTop: 8 }}>
                  Due date preview:{' '}
                  <strong style={{ color: 'var(--ink-primary)' }}>
                    {computeDuePreview(isAdmin ? durationDays : settings?.loanDurationDays || 14)}
                  </strong>
                </div>
              </div>

              <div className="kiosk-bag-items">
                {bag.length === 0 ? (
                  <div className="kiosk-bag-empty">
                    Scan or click &ldquo;+ Add&rdquo; on books to queue them for checkout.
                  </div>
                ) : (
                  bag.map((book) => (
                    <div key={book.id} className="kiosk-bag-item">
                      <div style={{ minWidth: 0 }}>
                        <div className="table-primary">{book.title}</div>
                        <div className="table-secondary mono">{book.isbn} · {book.shelfLocation}</div>
                      </div>
                      <button
                        type="button"
                        className="close-icon-btn"
                        aria-label={`Remove ${book.title}`}
                        onClick={() => setBag((prev) => prev.filter((b) => b.id !== book.id))}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))
                )}
              </div>

              <div className="form-field">
                <label htmlFor="kiosk-note">Desk Note (Optional)</label>
                <input
                  id="kiosk-note"
                  maxLength={500}
                  value={checkoutNotes}
                  onChange={(e) => setCheckoutNotes(e.target.value)}
                  placeholder="e.g., Reading room reference, exam prep…"
                />
              </div>

              <button
                type="button"
                className="btn btn-primary"
                style={{ width: '100%', height: 44 }}
                disabled={processing || bag.length === 0}
                onClick={handleCompleteCheckout}
              >
                <CheckCircle2 size={17} />
                {processing
                  ? 'Processing…'
                  : `Complete Check-Out (${bag.length} Book${bag.length === 1 ? '' : 's'})`}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="panel">
          <div className="panel-header">
            <h3>Active Loans Ready for Check-In</h3>
            <span className="table-secondary">{activeLoansList.length} active</span>
          </div>
          {activeLoansList.length === 0 ? (
            <div style={{ padding: 44, textAlign: 'center', color: 'var(--ink-secondary)' }}>
              No matching active loans found. Everything is checked in!
            </div>
          ) : (
            <div className="checkin-list">
              {activeLoansList.map((loan) => {
                const condition = conditionMap[loan.id] || 'good';
                return (
                  <div key={loan.id} className={`checkin-card ${loan.isOverdue ? 'overdue' : ''}`}>
                    <img src={loan.bookCoverUrl || '/images/cover-fiction.jpg'} alt={loan.bookTitle} className="table-thumb" style={{ width: 52, height: 68 }} />
                    <div className="checkin-info">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: '1rem' }}>{loan.bookTitle}</strong>
                        {loan.isOverdue ? (
                          <span className="badge badge-danger">
                            <AlertTriangle size={12} /> {loan.overdueDays}d overdue · ₹{loan.effectiveFine}
                          </span>
                        ) : (
                          <span className="badge badge-ok">On Time</span>
                        )}
                        {loan.receiptCode && (
                          <span className="cover-shelf">{loan.receiptCode}</span>
                        )}
                      </div>
                      <div className="table-secondary" style={{ marginTop: 4 }}>
                        {loan.bookAuthor} · Borrower: <strong>{loan.borrowerName}</strong> · Due{' '}
                        {loan.dueObj && !Number.isNaN(loan.dueObj.getTime())
                          ? loan.dueObj.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
                          : '—'}
                      </div>

                      <div className="checkin-controls">
                        <div className="condition-pills" role="group" aria-label="Book condition">
                          {CONDITION_OPTIONS.map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              className={`cond-pill ${opt.tone} ${condition === opt.id ? 'active' : ''}`}
                              onClick={() => setConditionMap((prev) => ({ ...prev, [loan.id]: opt.id }))}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                        <input
                          type="text"
                          placeholder="Inspection note (optional)…"
                          maxLength={500}
                          value={noteMap[loan.id] || ''}
                          onChange={(e) => setNoteMap((prev) => ({ ...prev, [loan.id]: e.target.value }))}
                          className="checkin-note-input"
                        />
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={processing}
                          onClick={() => handleCompleteCheckIn(loan)}
                        >
                          <ArrowDownToLine size={14} /> Check-In
                          {loan.effectiveFine > 0 ? ` (₹${loan.effectiveFine} due)` : ''}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
