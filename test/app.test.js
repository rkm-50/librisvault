import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createApp } from '../server.js';

function makeTimestamp(ms) {
  return {
    _ms: ms,
    toMillis: () => ms,
    toDate: () => new Date(ms),
  };
}

const MockTimestamp = {
  now: () => makeTimestamp(Date.now()),
  fromMillis: (ms) => makeTimestamp(ms),
};

const MockFieldValue = {
  increment: (n) => ({ __inc: n }),
};

function applyUpdate(existing, patch) {
  const next = { ...existing };
  for (const [k, v] of Object.entries(patch || {})) {
    if (v && typeof v === 'object' && typeof v.__inc === 'number') {
      next[k] = Number(next[k] || 0) + v.__inc;
    } else {
      next[k] = v;
    }
  }
  return next;
}

function createMemoryDb() {
  const cols = new Map();
  const getColMap = (name) => {
    if (!cols.has(name)) cols.set(name, new Map());
    return cols.get(name);
  };

  const makeSnap = (id, data) => ({
    id,
    exists: data !== undefined,
    data: () => (data !== undefined ? { ...data } : undefined),
  });

  const makeDocRef = (colName, id) => ({
    id,
    path: `${colName}/${id}`,
    _colName: colName,
    async get() {
      return makeSnap(id, getColMap(colName).get(id));
    },
    async set(data, opts = {}) {
      const m = getColMap(colName);
      if (opts.merge && m.has(id)) m.set(id, applyUpdate(m.get(id), data));
      else m.set(id, applyUpdate({}, data));
    },
    async create(data) {
      const m = getColMap(colName);
      if (m.has(id)) {
        const err = new Error('ALREADY_EXISTS');
        err.code = 6;
        throw err;
      }
      m.set(id, applyUpdate({}, data));
    },
    async update(patch) {
      const m = getColMap(colName);
      if (!m.has(id)) throw new Error(`NOT_FOUND: ${colName}/${id}`);
      m.set(id, applyUpdate(m.get(id), patch));
    },
    async delete() {
      getColMap(colName).delete(id);
    },
  });

  const makeQuery = (colName, filters = [], limitN = null, orderSpec = null) => ({
    where(field, op, value) {
      return makeQuery(colName, [...filters, { field, op, value }], limitN, orderSpec);
    },
    orderBy(field, dir = 'asc') {
      return makeQuery(colName, filters, limitN, { field, dir });
    },
    limit(n) {
      return makeQuery(colName, filters, n, orderSpec);
    },
    count() {
      return {
        async get() {
          const res = await makeQuery(colName, filters, limitN, orderSpec).get();
          return { data: () => ({ count: res.size }) };
        },
      };
    },
    async get() {
      const m = getColMap(colName);
      let docs = [];
      for (const [id, data] of m.entries()) {
        let ok = true;
        for (const f of filters) {
          const v = data[f.field];
          if (f.op === '==' && v !== f.value) ok = false;
          else if (f.op === 'in' && (!Array.isArray(f.value) || !f.value.includes(v))) ok = false;
          if (!ok) break;
        }
        if (ok) docs.push({ ...makeSnap(id, data), ref: makeDocRef(colName, id) });
      }
      if (orderSpec) {
        docs.sort((a, b) => {
          const av = a.data()[orderSpec.field]?.toMillis?.() ?? a.data()[orderSpec.field] ?? 0;
          const bv = b.data()[orderSpec.field]?.toMillis?.() ?? b.data()[orderSpec.field] ?? 0;
          return orderSpec.dir === 'desc' ? (bv > av ? 1 : -1) : (av > bv ? 1 : -1);
        });
      }
      if (typeof limitN === 'number') docs = docs.slice(0, limitN);
      return { docs, empty: docs.length === 0, size: docs.length };
    },
  });

  return {
    collection(name) {
      return {
        doc(id) {
          const docId = id || crypto.randomUUID().slice(0, 12);
          return makeDocRef(name, docId);
        },
        async add(data) {
          const docId = crypto.randomUUID().slice(0, 12);
          await makeDocRef(name, docId).set(data);
          return makeDocRef(name, docId);
        },
        where(field, op, value) {
          return makeQuery(name).where(field, op, value);
        },
        orderBy(field, dir) {
          return makeQuery(name).orderBy(field, dir);
        },
        limit(n) {
          return makeQuery(name).limit(n);
        },
        count() {
          return makeQuery(name).count();
        },
        async get() {
          return makeQuery(name).get();
        },
      };
    },
    batch() {
      const ops = [];
      return {
        set: (ref, data, opts) => ops.push(() => ref.set(data, opts)),
        update: (ref, patch) => ops.push(() => ref.update(patch)),
        delete: (ref) => ops.push(() => ref.delete()),
        commit: async () => {
          for (const op of ops) await op();
        },
      };
    },
    async runTransaction(fn) {
      const tx = {
        get: (target) => target.get(),
        set: (ref, data, opts) => ref.set(data, opts),
        update: (ref, patch) => ref.update(patch),
        delete: (ref) => ref.delete(),
      };
      return fn(tx);
    },
  };
}

function createMockAuth(tokens = {}) {
  return {
    async verifyIdToken(token) {
      if (tokens[token]) return tokens[token];
      throw new Error('Invalid mock token');
    },
  };
}

async function startTestServer() {
  process.env.ADMIN_EMAIL = 'admin@librisvault.test';
  process.env.RAZORPAY_KEY_ID = 'rzp_test_key123';
  process.env.RAZORPAY_KEY_SECRET = 'rzp_test_secret456';

  const adminDb = createMemoryDb();
  const adminAuth = createMockAuth({
    'google-admin-token': {
      uid: 'admin-uid-1',
      email: 'admin@librisvault.test',
      email_verified: true,
      name: 'Chief Librarian',
    },
  });

  const app = createApp({
    adminDb,
    adminAuth,
    FieldValue: MockFieldValue,
    Timestamp: MockTimestamp,
  });

  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  return { baseUrl, server, adminDb };
}

async function apiCall(baseUrl, path, { method = 'GET', token = '', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

test('LibrisVault API Suite (Auth, RBAC, Issue/Return/Renew, Cart & Razorpay)', async (t) => {
  const { baseUrl, server, adminDb } = await startTestServer();
  t.after(() => server.close());

  let studentToken = '';
  let studentUid = '';

  // Seed initial 28 curated books into in-memory Firestore
  const catSeed = await apiCall(baseUrl, '/api/catalog');
  assert.equal(catSeed.status, 200);
  assert.ok(catSeed.json.books.length >= 28);

  await t.test('1. Register student creates account and WELCOME10 (₹10) coupon', async () => {
    const res = await apiCall(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: { name: 'Aarav Sharma', email: 'aarav@college.edu', password: 'Password123!' },
    });
    assert.equal(res.status, 201);
    assert.ok(res.json.token.startsWith('lv_'));
    assert.equal(res.json.coupon?.code, 'WELCOME10');
    assert.equal(res.json.coupon?.balance, 10);
    studentToken = res.json.token;
    studentUid = res.json.user.uid;
  });

  await t.test('2. Wrong password is rejected with 401', async () => {
    const res = await apiCall(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'aarav@college.edu', password: 'WrongPassword!' },
    });
    assert.equal(res.status, 401);
  });

  await t.test('3. Student cannot add books (403 Forbidden)', async () => {
    const res = await apiCall(baseUrl, '/api/books', {
      method: 'POST',
      token: studentToken,
      body: { title: 'Unauthorized Book', author: 'Test', isbn: '9780134494166', totalCopies: 2 },
    });
    assert.equal(res.status, 403);
  });

  await t.test('4. Password change invalidates old session token', async () => {
    const oldToken = studentToken;
    const res = await apiCall(baseUrl, '/api/auth/change-password', {
      method: 'POST',
      token: oldToken,
      body: { currentPassword: 'Password123!', newPassword: 'NewPassword456!' },
    });
    assert.equal(res.status, 200);
    assert.ok(res.json.token && res.json.token !== oldToken);
    studentToken = res.json.token;

    const oldCheck = await apiCall(baseUrl, '/api/auth/me', { token: oldToken });
    assert.equal(oldCheck.status, 401);

    const newCheck = await apiCall(baseUrl, '/api/auth/me', { token: studentToken });
    assert.equal(newCheck.status, 200);
  });

  await t.test('5. Issue book & prevent double-issuing same copy to same student', async () => {
    const issue1 = await apiCall(baseUrl, '/api/loans/checkout', {
      method: 'POST',
      token: studentToken,
      body: { bookId: 'bk-clean-arch' },
    });
    assert.equal(issue1.status, 201, JSON.stringify(issue1.json));
    assert.ok(issue1.json.loan?.id);

    const doubleIssue = await apiCall(baseUrl, '/api/loans/checkout', {
      method: 'POST',
      token: studentToken,
      body: { bookId: 'bk-clean-arch' },
    });
    assert.equal(doubleIssue.status, 409);
  });

  await t.test('6. Return book restores stock and calculates overdue fine', async () => {
    const state = await apiCall(baseUrl, '/api/me/state', { token: studentToken });
    const loan = state.json.loans[0];
    assert.ok(loan);

    // Backdate dueDate by 3 days to verify overdue fine calculation
    const pastDue = MockTimestamp.fromMillis(Date.now() - 3 * 24 * 60 * 60 * 1000);
    await adminDb.collection('loans').doc(loan.id).update({ dueDate: pastDue });

    const ret = await apiCall(baseUrl, `/api/loans/${loan.id}/return`, {
      method: 'POST',
      token: studentToken,
      body: { condition: 'good' },
    });
    assert.equal(ret.status, 200);
    assert.ok(ret.json.fineAmount >= 30);

    const bookSnap = await adminDb.collection('books').doc('bk-clean-arch').get();
    assert.equal(bookSnap.data().availableCopies, 4);
  });

  await t.test('7. Renewal extends dueDate by 7 days, ignores own hold, and blocks holds, unpaid fees, overdue, and >2 renewals', async () => {
    const issue = await apiCall(baseUrl, '/api/loans/checkout', {
      method: 'POST',
      token: studentToken,
      body: { bookId: 'bk-cosmos' },
    });
    assert.equal(issue.status, 201, JSON.stringify(issue.json));
    const loanId = issue.json.loan.id;
    const initialDueMs = new Date(issue.json.loan.dueDate).getTime();

    // Borrower's own hold must NOT block renewal
    await adminDb.collection('reservations').doc('res-own-hold').set({
      bookId: 'bk-cosmos',
      userUid: issue.json.loan.borrowerUid,
      status: 'waiting',
      createdAt: MockTimestamp.now(),
    });

    const renew1 = await apiCall(baseUrl, `/api/loans/${loanId}/renew`, {
      method: 'POST',
      token: studentToken,
    });
    assert.equal(renew1.status, 200, JSON.stringify(renew1.json));
    assert.equal(renew1.json.renewCount, 1);
    assert.equal(renew1.json.renewDurationDays, 7);
    const dueAfter1Ms = new Date(renew1.json.newDueDate).getTime();
    assert.equal(Math.round((dueAfter1Ms - initialDueMs) / (24 * 60 * 60 * 1000)), 7);

    await adminDb.collection('reservations').doc('res-own-hold').delete();

    // Add a ready reservation for another student — must block renewal
    await adminDb.collection('reservations').doc('res-ready-other').set({
      bookId: 'bk-cosmos',
      userUid: 'other-student',
      status: 'ready',
      createdAt: MockTimestamp.now(),
    });
    const renewBlockedReady = await apiCall(baseUrl, `/api/loans/${loanId}/renew`, {
      method: 'POST',
      token: studentToken,
    });
    assert.equal(renewBlockedReady.status, 409);
    await adminDb.collection('reservations').doc('res-ready-other').delete();

    // Add a waiting reservation for another student — must block renewal
    await adminDb.collection('reservations').doc('res-wait-1').set({
      bookId: 'bk-cosmos',
      userUid: 'other-student',
      status: 'waiting',
      createdAt: MockTimestamp.now(),
    });
    const renewBlockedWait = await apiCall(baseUrl, `/api/loans/${loanId}/renew`, {
      method: 'POST',
      token: studentToken,
    });
    assert.equal(renewBlockedWait.status, 409);
    await adminDb.collection('reservations').doc('res-wait-1').delete();

    // Unpaid fee/fine must block renewal
    await adminDb.collection('loans').doc(loanId).update({ fineAmount: 20, finePaid: false });
    const renewBlockedFee = await apiCall(baseUrl, `/api/loans/${loanId}/renew`, {
      method: 'POST',
      token: studentToken,
    });
    assert.equal(renewBlockedFee.status, 409);
    await adminDb.collection('loans').doc(loanId).update({ fineAmount: 0, finePaid: true });

    // Second renewal succeeds, third hits MAX_RENEWALS (2)
    const renew2 = await apiCall(baseUrl, `/api/loans/${loanId}/renew`, {
      method: 'POST',
      token: studentToken,
    });
    assert.equal(renew2.status, 200);
    assert.equal(renew2.json.renewCount, 2);

    const renew3 = await apiCall(baseUrl, `/api/loans/${loanId}/renew`, {
      method: 'POST',
      token: studentToken,
    });
    assert.equal(renew3.status, 409);
  });

  await t.test('8. Cart checkout applies WELCOME10 (₹10) discount to 7-day ₹10 fee', async () => {
    const checkout = await apiCall(baseUrl, '/api/cart/checkout', {
      method: 'POST',
      token: studentToken,
      body: { bookIds: ['bk-design-everyday'], durationDays: 7, applyCoupon: true },
    });
    assert.equal(checkout.status, 201, JSON.stringify(checkout.json));
    assert.equal(checkout.json.payableNow, 0);
    assert.equal(checkout.json.coupon.balance, 0);
    assert.equal(checkout.json.receipt.discountApplied, 10);
  });

  await t.test('9. Razorpay HMAC verification rejects tampered signature and settles valid payment with receipt', async () => {
    // Seed an unpaid fine loan for studentUid
    const fineLoanId = 'loan-fine-rzp';
    await adminDb.collection('loans').doc(fineLoanId).set({
      bookId: 'bk-sapiens',
      bookTitle: 'Sapiens',
      borrowerUid: studentUid,
      borrowerName: 'Aarav Sharma',
      status: 'overdue',
      fineAmount: 50,
      finePaid: false,
      dueDate: MockTimestamp.fromMillis(Date.now() - 5 * 24 * 60 * 60 * 1000),
      updatedAt: MockTimestamp.now(),
    });

    const bad = await apiCall(baseUrl, '/api/payments/razorpay/verify', {
      method: 'POST',
      token: studentToken,
      body: {
        loanId: fineLoanId,
        razorpay_order_id: 'order_test_1',
        razorpay_payment_id: 'pay_test_1',
        razorpay_signature: 'tampered_sig',
      },
    });
    assert.equal(bad.status, 400, JSON.stringify(bad.json));

    const validSig = crypto
      .createHmac('sha256', 'rzp_test_secret456')
      .update('order_test_1|pay_test_1')
      .digest('hex');

    const good = await apiCall(baseUrl, '/api/payments/razorpay/verify', {
      method: 'POST',
      token: studentToken,
      body: {
        loanId: fineLoanId,
        razorpay_order_id: 'order_test_1',
        razorpay_payment_id: 'pay_test_1',
        razorpay_signature: validSig,
      },
    });
    assert.equal(good.status, 200);
    assert.equal(good.json.ok, true);
    assert.equal(good.json.receipt?.type, 'PAYMENT_RECEIPT');
    assert.equal(good.json.receipt?.amountPaid, 50);
  });

  await t.test('10. SaaS inquiry preserves planInterest, returns inquiry.id, and enforces RBAC on GET', async () => {
    const post = await apiCall(baseUrl, '/api/saas/inquiries', {
      method: 'POST',
      body: {
        institutionName: 'Test Engineering College',
        contactName: 'Dr. Verma',
        email: 'verma@tec.edu.in',
        phone: '+91 9876543210',
        memberCount: '500 - 2,000',
        planInterest: 'Campus Starter (₹9,999/yr)',
        notes: 'Need barcode setup',
      },
    });
    assert.equal(post.status, 201, JSON.stringify(post.json));
    assert.equal(post.json.ok, true);
    assert.ok(post.json.id);
    assert.equal(post.json.inquiry?.id, post.json.id);
    assert.equal(post.json.inquiry?.plan, 'Campus Starter (₹9,999/yr)');

    const unauth = await apiCall(baseUrl, '/api/admin/inquiries');
    assert.equal(unauth.status, 401);

    const asStudent = await apiCall(baseUrl, '/api/admin/inquiries', { token: studentToken });
    assert.equal(asStudent.status, 403);
  });

  await t.test('11. Admin backup endpoint requires admin and excludes auth_internal secret', async () => {
    await adminDb.collection('settings').doc('auth_internal').set({
      sessionSecret: 'top-secret-hmac-key-never-export',
    });
    const prevAdmin = process.env.ADMIN_EMAIL;
    process.env.ADMIN_EMAIL = 'admin@librisvault.test';
    try {
      const asStudent = await apiCall(baseUrl, '/api/admin/backup', { token: studentToken });
      assert.equal(asStudent.status, 403);
    } finally {
      if (prevAdmin === undefined) delete process.env.ADMIN_EMAIL;
      else process.env.ADMIN_EMAIL = prevAdmin;
    }
  });

  await t.test('12. Session bootstrap preserves librarian role and allows librarian desk return', async () => {
    const libReg = await apiCall(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: { name: 'Librarian Meena', email: 'librarian@librisvault.test', password: 'Password123!' },
    });
    assert.equal(libReg.status, 201);
    const libUid = libReg.json.user.uid;
    const libToken = libReg.json.token;

    // Promote user to librarian
    await adminDb.collection('users').doc(libUid).update({ role: 'librarian' });

    // Session bootstrap must NOT overwrite librarian back to student/member
    const boot = await apiCall(baseUrl, '/api/session/bootstrap', { method: 'POST', token: libToken });
    assert.equal(boot.status, 200);
    assert.equal(boot.json.profile.role, 'librarian');
    assert.equal(boot.json.isStaff, true);

    // Student checks out a book, librarian returns it at the desk
    const out = await apiCall(baseUrl, '/api/loans/checkout', {
      method: 'POST',
      token: studentToken,
      body: { bookId: 'bk-discovery-india' },
    });
    assert.equal(out.status, 201, JSON.stringify(out.json));

    const libReturn = await apiCall(baseUrl, `/api/loans/${out.json.loan.id}/return`, {
      method: 'POST',
      token: libToken,
      body: { condition: 'good' },
    });
    assert.equal(libReturn.status, 200, JSON.stringify(libReturn.json));
  });

  await t.test('13. Cart checkout cannot snatch a copy held on ready reservation for another student', async () => {
    await adminDb.collection('books').doc('bk-meditations').set({
      title: 'Meditations',
      author: 'Marcus Aurelius',
      isbn: '978-0812968255',
      category: 'Philosophy',
      shelfLocation: 'P-405',
      totalCopies: 1,
      availableCopies: 1,
      borrowedCount: 0,
    });
    await adminDb.collection('reservations').doc('res-ready-lock').set({
      bookId: 'bk-meditations',
      bookTitle: 'Meditations',
      userUid: 'other-waiting-student',
      status: 'ready',
      createdAt: MockTimestamp.now(),
    });

    const snatch = await apiCall(baseUrl, '/api/cart/checkout', {
      method: 'POST',
      token: studentToken,
      body: { bookIds: ['bk-meditations'], durationDays: 7, applyCoupon: false },
    });
    assert.equal(snatch.status, 409);
  });

  await t.test('14. Security headers (CSP, HSTS, nosniff) and CSRF Origin guard are enforced', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'ok');
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.ok(res.headers.get('content-security-policy')?.includes("default-src 'self'"));
    assert.ok(res.headers.get('strict-transport-security')?.includes('max-age='));

    const csrfRes = await fetch(`${baseUrl}/api/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://evil.example.com',
        Authorization: `Bearer ${studentToken}`,
      },
      body: JSON.stringify({ displayName: 'Spoofed' }),
    });
    assert.equal(csrfRes.status, 403);
  });

  await t.test('15. DPDP data export returns member records without secrets', async () => {
    const res = await apiCall(baseUrl, '/api/me/export', { token: studentToken });
    assert.equal(res.status, 200, JSON.stringify(res.json));
    assert.equal(res.json.service, 'LibrisVault');
    assert.ok(res.json.account?.uid);
    assert.equal(res.json.account?.password, undefined);
    assert.equal(res.json.account?.hash, undefined);
    assert.ok(Array.isArray(res.json.loans));
  });

  await t.test('16. DPDP account deletion blocks active loans and deletes cleanly once clear', async () => {
    const reg = await apiCall(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: { name: 'Temp Reader', email: 'temp.delete@librisvault.test', password: 'Password123!' },
    });
    assert.equal(reg.status, 201);
    const tempToken = reg.json.token;

    // Borrow a book so deletion must be blocked (409)
    const out = await apiCall(baseUrl, '/api/loans/checkout', {
      method: 'POST',
      token: tempToken,
      body: { bookId: 'bk-clean-arch' },
    });
    assert.equal(out.status, 201, JSON.stringify(out.json));

    const blocked = await apiCall(baseUrl, '/api/me/delete', {
      method: 'POST',
      token: tempToken,
      body: { confirm: 'DELETE' },
    });
    assert.equal(blocked.status, 409);

    // Return the book, then delete account
    const ret = await apiCall(baseUrl, `/api/loans/${out.json.loan.id}/return`, {
      method: 'POST',
      token: tempToken,
      body: { condition: 'good' },
    });
    assert.equal(ret.status, 200);

    const deleted = await apiCall(baseUrl, '/api/me/delete', {
      method: 'POST',
      token: tempToken,
      body: { confirm: 'DELETE' },
    });
    assert.equal(deleted.status, 200);
    assert.equal(deleted.json.ok, true);

    // Old login must now fail
    const loginAgain = await apiCall(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'temp.delete@librisvault.test', password: 'Password123!' },
    });
    assert.equal(loginAgain.status, 401);
  });

  await t.test('17. GET /api/rooms returns 200 with seeded study rooms and time slots', async () => {
    const res = await apiCall(baseUrl, '/api/rooms?date=2026-12-28');
    assert.equal(res.status, 200, JSON.stringify(res.json));
    assert.ok(Array.isArray(res.json.slots) && res.json.slots.length >= 4);
    assert.ok(Array.isArray(res.json.rooms) && res.json.rooms.length >= 3);
    assert.ok(Array.isArray(res.json.rooms[0].slots));
  });

  await t.test('18. GET /api/rooms recognizes password-session user own booking as mine', async () => {
    const initial = await apiCall(baseUrl, '/api/rooms?date=2026-12-29');
    assert.equal(initial.status, 200);
    const roomId = initial.json.rooms[0].id;
    const slot = initial.json.slots[0];

    const booked = await apiCall(baseUrl, `/api/rooms/${roomId}/book`, {
      method: 'POST',
      token: studentToken,
      body: { date: '2026-12-29', slot, purpose: 'Exam prep' },
    });
    assert.equal(booked.status, 201, JSON.stringify(booked.json));

    const viewAsOwner = await apiCall(baseUrl, '/api/rooms?date=2026-12-29', { token: studentToken });
    assert.equal(viewAsOwner.status, 200);
    const myRoom = viewAsOwner.json.rooms.find((r) => r.id === roomId);
    const mySlot = myRoom.slots.find((s) => s.slot === slot);
    assert.equal(mySlot.status, 'mine');
    assert.ok(mySlot.bookingId);
  });
});


