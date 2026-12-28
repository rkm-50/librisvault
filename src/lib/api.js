import { auth } from './firebase';

const SESSION_KEY = 'lv_session_token';
const LIBRARY_KEY = 'lv_library_id';
let memorySessionToken = '';

export function getActiveLibraryId() {
  try {
    return localStorage.getItem(LIBRARY_KEY) || 'lib-default';
  } catch {
    return 'lib-default';
  }
}

export function setActiveLibraryId(libId) {
  try {
    if (libId) localStorage.setItem(LIBRARY_KEY, libId);
    else localStorage.removeItem(LIBRARY_KEY);
  } catch {
    // ignore storage errors
  }
}

export function getSessionToken() {
  if (memorySessionToken) return memorySessionToken;
  try {
    const stored = localStorage.getItem(SESSION_KEY) || '';
    if (stored) memorySessionToken = stored;
    return stored;
  } catch {
    return memorySessionToken;
  }
}

export function setSessionToken(token) {
  memorySessionToken = token || '';
  try {
    if (token) localStorage.setItem(SESSION_KEY, token);
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore storage errors; memorySessionToken remains active
  }
}

export function clearSessionToken() {
  setSessionToken('');
}

async function getAuthHeaders() {
  const libId = getActiveLibraryId();
  const user = auth.currentUser;
  if (user) {
    const token = await user.getIdToken();
    return {
      'Content-Type': 'application/json',
      'X-Library-Id': libId,
      Authorization: `Bearer ${token}`,
    };
  }
  const sessToken = getSessionToken();
  if (sessToken) {
    return {
      'Content-Type': 'application/json',
      'X-Library-Id': libId,
      Authorization: `Bearer ${sessToken}`,
    };
  }
  return { 'Content-Type': 'application/json', 'X-Library-Id': libId };
}

async function request(url, options = {}) {
  const headers = await getAuthHeaders();
  const res = await fetch(url, {
    ...options,
    headers: { ...headers, ...(options.headers || {}) },
  });
  let payload = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }
  if (!res.ok) {
    const err = new Error(payload?.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return payload;
}

export const api = {
  getCatalog: () => request('/api/catalog', { method: 'GET' }),
  getSettings: () => request('/api/settings', { method: 'GET' }),
  updateSettings: (data) =>
    request('/api/admin/settings', { method: 'PUT', body: JSON.stringify(data) }),
  registerEmail: (data) =>
    request('/api/auth/register', { method: 'POST', body: JSON.stringify(data) }),
  loginEmail: (data) =>
    request('/api/auth/login', { method: 'POST', body: JSON.stringify(data) }),
  changePassword: (data) =>
    request('/api/auth/change-password', { method: 'POST', body: JSON.stringify(data) }),
  getMe: () => request('/api/auth/me', { method: 'GET' }),
  getMemberState: () => request('/api/me/state', { method: 'GET' }),
  addBookmark: (bookId) =>
    request('/api/me/reading-list', { method: 'POST', body: JSON.stringify({ bookId }) }),
  updateBookmarkNote: (id, note) =>
    request(`/api/me/reading-list/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ note }),
    }),
  deleteBookmark: (id) =>
    request(`/api/me/reading-list/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  bootstrapSession: () => request('/api/session/bootstrap', { method: 'POST' }),
  updateProfile: (data) =>
    request('/api/profile', { method: 'PUT', body: JSON.stringify(data) }),
  exportMyData: async () => {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/me/export', { method: 'GET', headers });
    if (!res.ok) {
      const payload = await res.json().catch(() => null);
      throw new Error(payload?.error || `Export failed (${res.status})`);
    }
    const blob = await res.blob();
    const dispo = res.headers.get('content-disposition') || '';
    const match = dispo.match(/filename="([^"]+)"/);
    const filename = match ? match[1] : `librisvault-my-data-${new Date().toISOString().slice(0, 10)}.json`;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    return filename;
  },
  deleteMyAccount: (confirmText = 'DELETE') =>
    request('/api/me/delete', { method: 'POST', body: JSON.stringify({ confirm: confirmText }) }),
  addBook: (data) =>
    request('/api/books', { method: 'POST', body: JSON.stringify(data) }),
  bulkImportBooks: (books) =>
    request('/api/books/bulk-import', { method: 'POST', body: JSON.stringify({ books }) }),
  bulkImportMembers: (members) =>
    request('/api/members/bulk-import', { method: 'POST', body: JSON.stringify({ members }) }),
  updateBook: (id, data) =>
    request(`/api/books/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteBook: (id) =>
    request(`/api/books/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  ensureBook: (id) =>
    request(`/api/books/${encodeURIComponent(id)}/ensure`, { method: 'POST' }),
  getBookReviews: (bookId) =>
    request(`/api/books/${encodeURIComponent(bookId)}/reviews`, { method: 'GET' }),
  addBookReview: (bookId, data) =>
    request(`/api/books/${encodeURIComponent(bookId)}/reviews`, { method: 'POST', body: JSON.stringify(data) }),
  deleteReview: (reviewId) =>
    request(`/api/reviews/${encodeURIComponent(reviewId)}`, { method: 'DELETE' }),
  getRooms: (date) =>
    request(`/api/rooms?date=${encodeURIComponent(date)}`, { method: 'GET' }),
  bookRoom: (roomId, data) =>
    request(`/api/rooms/${encodeURIComponent(roomId)}/book`, { method: 'POST', body: JSON.stringify(data) }),
  cancelRoomBooking: (bookingId) =>
    request(`/api/room-bookings/${encodeURIComponent(bookingId)}/cancel`, { method: 'POST' }),
  getDigitalResources: () => request('/api/digital-resources', { method: 'GET' }),
  addDigitalResource: (data) =>
    request('/api/digital-resources', { method: 'POST', body: JSON.stringify(data) }),
  trackDigitalOpen: (id) =>
    request(`/api/digital-resources/${encodeURIComponent(id)}/open`, { method: 'POST' }),
  deleteDigitalResource: (id) =>
    request(`/api/digital-resources/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  getRequests: () => request('/api/requests', { method: 'GET' }),
  createRequest: (data) =>
    request('/api/requests', { method: 'POST', body: JSON.stringify(data) }),
  toggleUpvoteRequest: (id) =>
    request(`/api/requests/${encodeURIComponent(id)}/upvote`, { method: 'POST' }),
  updateRequestStatus: (id, status, adminNote = '') =>
    request(`/api/requests/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, adminNote }),
    }),
  deleteRequest: (id) =>
    request(`/api/requests/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  checkoutBook: (data) =>
    request('/api/loans/checkout', { method: 'POST', body: JSON.stringify(data) }),
  batchCheckout: (data) =>
    request('/api/loans/batch-checkout', { method: 'POST', body: JSON.stringify(data) }),
  getMyCoupon: () => request('/api/coupons/me', { method: 'GET' }),
  cartCheckout: (data) =>
    request('/api/cart/checkout', { method: 'POST', body: JSON.stringify(data) }),
  applyCouponToFine: (loanId) =>
    request('/api/coupons/apply-fine', { method: 'POST', body: JSON.stringify({ loanId }) }),
  returnLoan: (id, payload = {}) =>
    request(`/api/loans/${encodeURIComponent(id)}/return`, { method: 'POST', body: JSON.stringify(payload) }),
  renewLoan: (id) =>
    request(`/api/loans/${encodeURIComponent(id)}/renew`, { method: 'POST' }),
  payFine: (id, payload = { method: 'cash' }) =>
    request(`/api/loans/${encodeURIComponent(id)}/pay-fine`, { method: 'POST', body: JSON.stringify(payload) }),
  submitUpiPayment: (loanId, utrRef) =>
    request('/api/payments/upi-submit', { method: 'POST', body: JSON.stringify({ loanId, utrRef }) }),
  createRazorpayOrder: (loanId) =>
    request('/api/payments/razorpay/order', { method: 'POST', body: JSON.stringify({ loanId }) }),
  verifyRazorpayPayment: (payload) =>
    request('/api/payments/razorpay/verify', { method: 'POST', body: JSON.stringify(payload) }),
  verifyPayment: (paymentId, decision, reason = '') =>
    request(`/api/payments/${encodeURIComponent(paymentId)}/verify`, {
      method: 'POST',
      body: JSON.stringify({ decision, reason }),
    }),
  placeHold: (bookId) =>
    request('/api/reservations', { method: 'POST', body: JSON.stringify({ bookId }) }),
  cancelHold: (id) =>
    request(`/api/reservations/${encodeURIComponent(id)}/cancel`, { method: 'POST' }),
  fulfillHold: (id) =>
    request(`/api/reservations/${encodeURIComponent(id)}/fulfill`, { method: 'POST' }),
  getAdminOverview: () => request('/api/admin/overview', { method: 'GET' }),
  getLibraries: () => request('/api/libraries', { method: 'GET' }),
  createLibrary: (data) =>
    request('/api/libraries', { method: 'POST', body: JSON.stringify(data) }),
  setUserRole: (uid, role) =>
    request(`/api/admin/users/${encodeURIComponent(uid)}/role`, {
      method: 'POST',
      body: JSON.stringify({ role }),
    }),
  getAuditLogs: (limit = 80) =>
    request(`/api/admin/audit-logs?limit=${Number(limit) || 80}`, { method: 'GET' }),
  getBackups: () => request('/api/admin/backups', { method: 'GET' }),
  runBackupSnapshot: () => request('/api/admin/backups/run', { method: 'POST' }),
  submitSaasInquiry: (data) =>
    request('/api/saas/inquiries', { method: 'POST', body: JSON.stringify(data) }),
  getSaasInquiries: () => request('/api/admin/inquiries', { method: 'GET' }),
  downloadBackup: async () => {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/admin/backup', { method: 'GET', headers });
    if (!res.ok) {
      const payload = await res.json().catch(() => null);
      throw new Error(payload?.error || `Backup failed (${res.status})`);
    }
    const blob = await res.blob();
    const dispo = res.headers.get('content-disposition') || '';
    const match = dispo.match(/filename="([^"]+)"/);
    const filename = match ? match[1] : `librisvault-backup-${new Date().toISOString().slice(0, 10)}.json`;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    return filename;
  },
};
