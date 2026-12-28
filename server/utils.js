import crypto from 'node:crypto';
import { CURATED_COVERS, getAdminEmail } from './config.js';

export function cleanString(value, maxLen) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

export function isSafeUrl(url) {
  if (!url) return true;
  if (url.length > 2048) return false;
  return (
    url.startsWith('https://') ||
    (url.startsWith('/') && !url.startsWith('//'))
  );
}

export function serializeTs(ts) {
  if (!ts) return null;
  if (typeof ts.toDate === 'function') return ts.toDate().toISOString();
  return ts;
}

export function makeReceiptCode(prefix = 'RCP') {
  const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  const randPart = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `${prefix}-${datePart}-${randPart}`;
}

export function isAdminUser(decoded) {
  const adminEmail = getAdminEmail();
  return Boolean(
    adminEmail &&
      decoded &&
      String(decoded.email || '').trim().toLowerCase() === adminEmail &&
      decoded.email_verified === true
  );
}

export function computeOverdueFine(dueDateTs, finePerDay = 10, endTs = { toMillis: () => Date.now() }) {
  const dueMs = typeof dueDateTs?.toMillis === 'function' ? dueDateTs.toMillis() : Number(dueDateTs || 0);
  const endMs = typeof endTs?.toMillis === 'function' ? endTs.toMillis() : Date.now();
  if (endMs <= dueMs) return { overdueDays: 0, fineAmount: 0 };
  const overdueDays = Math.ceil((endMs - dueMs) / (1000 * 60 * 60 * 24));
  return { overdueDays, fineAmount: overdueDays * finePerDay };
}

export function serializeBook(doc) {
  const d = doc.data();
  return {
    id: doc.id,
    title: d.title,
    author: d.author,
    isbn: d.isbn,
    category: d.category,
    publisher: d.publisher || '',
    publishYear: d.publishYear || null,
    language: d.language || 'English',
    shelfLocation: d.shelfLocation,
    description: d.description || '',
    coverUrl:
      (!d.coverUrl || String(d.coverUrl).startsWith('/images/cover-')) && CURATED_COVERS[doc.id]
        ? CURATED_COVERS[doc.id]
        : d.coverUrl || '/images/cover-fiction.jpg',
    accentColor: d.accentColor || '#1E4D3B',
    totalCopies: Number(d.totalCopies || 0),
    availableCopies: Number(d.availableCopies || 0),
    borrowedCount: Number(d.borrowedCount || 0),
    rating: Number(d.rating || 4.5),
    createdAt: serializeTs(d.createdAt),
    updatedAt: serializeTs(d.updatedAt),
  };
}

export function serializeLoan(doc, finePerDay = 10) {
  const d = doc.data();
  let status = d.status;
  let overdueFine = Number(d.overdueFine || 0);
  const hasCheckoutFee = typeof d.checkoutFeeDue === 'number';
  const unpaidCheckoutFee = hasCheckoutFee && !d.finePaid ? Math.max(0, Number(d.checkoutFeeDue || 0)) : 0;
  let fineAmount = Number(d.fineAmount || 0);

  if (status === 'issued' && d.dueDate && d.dueDate.toMillis() < Date.now()) {
    status = 'overdue';
    overdueFine = computeOverdueFine(d.dueDate, finePerDay).fineAmount;
    fineAmount = d.finePaid ? fineAmount : (hasCheckoutFee ? unpaidCheckoutFee + overdueFine : overdueFine);
  } else if (status === 'returned' && hasCheckoutFee && !d.finePaid) {
    fineAmount = Math.max(fineAmount, unpaidCheckoutFee + overdueFine);
  }
  return {
    id: doc.id,
    bookId: d.bookId,
    bookTitle: d.bookTitle,
    bookAuthor: d.bookAuthor,
    bookIsbn: d.bookIsbn || '',
    bookShelf: d.bookShelf || '',
    bookCoverUrl: d.bookCoverUrl || '/images/cover-fiction.jpg',
    bookAccentColor: d.bookAccentColor || '#1E4D3B',
    borrowerUid: d.borrowerUid,
    borrowerName: d.borrowerName,
    issuedByUid: d.issuedByUid,
    receiptCode: d.receiptCode || '',
    issuedAt: serializeTs(d.issuedAt),
    dueDate: serializeTs(d.dueDate),
    returnedAt: serializeTs(d.returnedAt),
    conditionOnReturn: d.conditionOnReturn || '',
    renewCount: Number(d.renewCount || 0),
    status,
    checkoutFeeDue: unpaidCheckoutFee,
    overdueFine,
    fineAmount,
    effectiveFine: d.finePaid ? 0 : fineAmount,
    finePaid: Boolean(d.finePaid),
    paymentStatus: d.paymentStatus || 'none',
    paymentRef: d.paymentRef || '',
    paymentId: d.paymentId || '',
    paymentMethod: d.paymentMethod || '',
    notes: d.notes || '',
    updatedAt: serializeTs(d.updatedAt),
  };
}

export function serializePayment(doc) {
  const d = doc.data();
  return {
    id: doc.id,
    loanId: d.loanId,
    bookId: d.bookId,
    bookTitle: d.bookTitle,
    payerUid: d.payerUid,
    payerName: d.payerName,
    amount: Number(d.amount || 0),
    method: d.method || 'upi',
    upiId: d.upiId || '',
    utrRef: d.utrRef || '',
    status: d.status || 'pending_verification',
    rejectionReason: d.rejectionReason || '',
    verifiedByUid: d.verifiedByUid || '',
    verifiedAt: serializeTs(d.verifiedAt),
    createdAt: serializeTs(d.createdAt),
    updatedAt: serializeTs(d.updatedAt),
  };
}

export const WELCOME_COUPON_CODE = 'WELCOME10';
export const WELCOME_COUPON_VALUE = 10;

export function makeWelcomeCouponDoc(uid, now) {
  return {
    uid,
    code: WELCOME_COUPON_CODE,
    label: 'Welcome Member Fee Discount',
    initialAmount: WELCOME_COUPON_VALUE,
    balance: WELCOME_COUPON_VALUE,
    usedAmount: 0,
    active: true,
    status: 'active',
    createdAt: now,
    updatedAt: now,
  };
}

export function normalizeCouponData(d, uid) {
  if (!d) return null;
  const usedAmount = Math.min(WELCOME_COUPON_VALUE, Math.max(0, Number(d.usedAmount || 0)));
  const balance = Math.min(Math.max(0, WELCOME_COUPON_VALUE - usedAmount), Math.max(0, Number(d.balance ?? WELCOME_COUPON_VALUE)));
  return {
    ...d,
    uid: d.uid || uid,
    code: WELCOME_COUPON_CODE,
    label: d.label || 'Welcome Member Fee Discount',
    initialAmount: WELCOME_COUPON_VALUE,
    balance,
    usedAmount,
    active: balance > 0,
    status: balance > 0 ? 'active' : 'exhausted',
  };
}

export function serializeCoupon(d, uid) {
  const norm = normalizeCouponData(d, uid);
  if (!norm) return null;
  return {
    uid: norm.uid,
    code: norm.code,
    label: norm.label,
    initialAmount: norm.initialAmount,
    balance: norm.balance,
    usedAmount: norm.usedAmount,
    active: norm.active,
    status: norm.status,
    createdAt: serializeTs(norm.createdAt),
    updatedAt: serializeTs(norm.updatedAt),
  };
}

export function getRazorpayConfig() {
  const keyId = cleanString(process.env.RAZORPAY_KEY_ID || '', 128);
  const keySecret = cleanString(process.env.RAZORPAY_KEY_SECRET || '', 128);
  const webhookSecret = cleanString(process.env.RAZORPAY_WEBHOOK_SECRET || '', 128);
  return {
    keyId,
    keySecret,
    webhookSecret,
    enabled: Boolean(keyId && keySecret),
    webhookEnabled: Boolean(webhookSecret),
  };
}

export function safeTimingEqualHex(expectedHex, actualHex) {
  try {
    const a = Buffer.from(String(expectedHex || '').toLowerCase(), 'utf8');
    const b = Buffer.from(String(actualHex || '').toLowerCase(), 'utf8');
    return a.length > 0 && a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

export function verifyPassword(password, salt, expectedHex) {
  try {
    if (!salt || !expectedHex) return false;
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}
