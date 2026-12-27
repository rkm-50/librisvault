import React, { useState, useEffect, useMemo, useRef, useDeferredValue } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  query,
  where,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp,
} from 'firebase/firestore';
import {
  BookOpen,
  BookMarked,
  Bookmark,
  BookmarkCheck,
  Clock,
  LayoutDashboard,
  ScanLine,
  Search,
  Plus,
  LogOut,
  Menu,
  X,
  Grid,
  List,
  Star,
  User,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Trash2,
  DoorOpen,
  Globe,
  Lightbulb,
  Moon,
  Sun,
  ShoppingBag,
  Check,
  ArrowUp,
  Sparkles,
} from 'lucide-react';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './lib/firebase';
import {
  api,
  getSessionToken,
  setSessionToken,
  clearSessionToken,
  getActiveLibraryId,
  setActiveLibraryId,
} from './lib/api';
import { onCoverImageError } from './lib/covers';
import BookCover from './components/BookCover';
import BookModal from './components/BookModal';
import BookDetailDrawer from './components/BookDetailDrawer';
import LoansView from './components/LoansView';
import AdminDeskView from './components/AdminDeskView';
import ProfileView from './components/ProfileView';
import CirculationDeskView from './components/CirculationDeskView';
import StudyRoomsView from './components/StudyRoomsView';
import DigitalVaultView from './components/DigitalVaultView';
import RequestsView from './components/RequestsView';
import UpiPaymentModal from './components/UpiPaymentModal';
import ReceiptModal from './components/ReceiptModal';
import CsvImportModal from './components/CsvImportModal';
import NotificationsBell from './components/NotificationsBell';
import LegalModal from './components/LegalModal';
import AuthModal from './components/AuthModal';
import CartDrawer from './components/CartDrawer';
import SaasLandingView from './components/SaasLandingView';

const CATEGORIES = ['All', 'Fiction', 'Science', 'History', 'Technology', 'Philosophy', 'Economics'];

const DEFAULT_SETTINGS = {
  upiId: 'librisvault@upi',
  payeeName: 'LibrisVault Library',
  upiConfigured: false,
  finePerDay: 10,
  loanDurationDays: 14,
  maxActiveLoans: 5,
  supportEmail: '',
  supportPhone: '',
  libraryAddress: '',
  gstin: '',
};

export default function App() {
  const [activeTab, setActiveTab] = useState('catalog');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [viewMode, setViewMode] = useState('grid');
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('lv_theme') || 'light';
    } catch {
      return 'light';
    }
  });
  const [lang, setLang] = useState(() => {
    try {
      return localStorage.getItem('lv_lang') || 'en';
    } catch {
      return 'en';
    }
  });
  const isHi = lang === 'hi';

  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState(null);
  const [privateProfile, setPrivateProfile] = useState(null);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [isAdmin, setIsAdmin] = useState(false);
  const [userRole, setUserRole] = useState('student');
  const [libraries, setLibraries] = useState([]);
  const [activeLibraryId, setActiveLibState] = useState(() => getActiveLibraryId());
  const isStaff = isAdmin || userRole === 'librarian';
  const [showBrowserSignInLink, setShowBrowserSignInLink] = useState(false);

  const [books, setBooks] = useState([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [loans, setLoans] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [readingList, setReadingList] = useState([]);
  const [adminOverview, setAdminOverview] = useState(null);
  const [overviewLoading, setOverviewLoading] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [availabilityFilter, setAvailabilityFilter] = useState('all');
  const [sortBy, setSortBy] = useState('popular');
  const [visibleCount, setVisibleCount] = useState(24);

  const [selectedBook, setSelectedBook] = useState(null);
  const [editingBook, setEditingBook] = useState(null);
  const [showBookModal, setShowBookModal] = useState(false);
  const [showCsvImport, setShowCsvImport] = useState(false);
  const [activeReceipt, setActiveReceipt] = useState(null);
  const [upiLoan, setUpiLoan] = useState(null);
  const [noteDrafts, setNoteDrafts] = useState({});
  const [toasts, setToasts] = useState([]);
  const [legalSection, setLegalSection] = useState(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [reopenCartAfterAuth, setReopenCartAfterAuth] = useState(false);
  const [coupon, setCoupon] = useState(null);
  const [showCart, setShowCart] = useState(false);
  const [cartItems, setCartItems] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('lv_cart_v1') || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });
  const [isOffline, setIsOffline] = useState(() => (typeof navigator !== 'undefined' ? !navigator.onLine : false));

  const unsubsRef = useRef([]);

  useEffect(() => {
    try {
      localStorage.setItem('lv_cart_v1', JSON.stringify(cartItems));
    } catch {
      // ignore storage errors
    }
  }, [cartItems]);

  useEffect(() => {
    const onOffline = () => setIsOffline(true);
    const onOnline = () => setIsOffline(false);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('lv_theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const standaloneUrl = useMemo(() => {
    const u = new URL(window.location.href);
    if (u.hostname === '127.0.0.1') u.hostname = 'localhost';
    return u;
  }, []);

  useEffect(() => {
    if (window.location.hostname === '127.0.0.1') {
      window.location.replace(standaloneUrl.toString());
    }
    if (window.self !== window.top) {
      setShowBrowserSignInLink(true);
    }
  }, [standaloneUrl]);

  function notify(message, type = 'success') {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4400);
  }

  function clearListeners() {
    unsubsRef.current.forEach((fn) => {
      try {
        fn();
      } catch {
        // ignore cleanup errors
      }
    });
    unsubsRef.current = [];
  }

  async function refreshPublicCatalog() {
    try {
      const data = await api.getCatalog();
      setBooks(data.books || []);
    } catch (err) {
      notify(err.message || 'Unable to load catalog', 'error');
    } finally {
      setCatalogLoading(false);
    }
  }

  async function refreshLibraries() {
    try {
      const data = await api.getLibraries();
      if (Array.isArray(data?.libraries)) setLibraries(data.libraries);
    } catch {
      // non-fatal
    }
  }

  async function handleSwitchLibrary(libId) {
    setActiveLibraryId(libId);
    setActiveLibState(libId);
    const chosen = libraries.find((l) => l.id === libId);
    if (chosen) {
      setSettings((prev) => ({
        ...prev,
        upiId: chosen.upiId || prev.upiId,
        payeeName: chosen.payeeName || chosen.name || prev.payeeName,
        upiConfigured: Boolean(chosen.upiConfigured),
        finePerDay: chosen.finePerDay || prev.finePerDay,
        loanDurationDays: chosen.loanDurationDays || prev.loanDurationDays,
        maxActiveLoans: chosen.maxActiveLoans || prev.maxActiveLoans,
        supportEmail: chosen.supportEmail || '',
        supportPhone: chosen.supportPhone || '',
        libraryAddress: chosen.libraryAddress || '',
        gstin: chosen.gstin || '',
      }));
      notify(`Switched active library to ${chosen.name}`);
    }
    if (user) {
      refreshMemberState();
      if (isStaff) refreshAdminOverview();
    }
  }

  async function refreshAdminOverview() {
    if (!auth.currentUser && !getSessionToken()) return;
    setOverviewLoading(true);
    try {
      const data = await api.getAdminOverview();
      setAdminOverview(data);
      if (data.settings) setSettings(data.settings);
    } catch (err) {
      console.error('Overview load error:', err.message);
    } finally {
      setOverviewLoading(false);
    }
  }

  useEffect(() => {
    refreshPublicCatalog();
    refreshLibraries();
  }, []);

  async function refreshMemberState() {
    try {
      const state = await api.getMemberState();
      setLoans(state.loans || []);
      setReservations(state.reservations || []);
      setReadingList(state.readingList || []);
      if (state.coupon) setCoupon(state.coupon);
      if (state.settings) setSettings(state.settings);
    } catch (err) {
      console.error('Could not refresh member state:', err.message);
    }
  }

  async function initPasswordSession(sessionUser) {
    setUser(sessionUser);
    setAuthReady(true);
    setIsAdmin(false);
    const boot = await api.bootstrapSession();
    setProfile(boot.profile);
    setPrivateProfile(boot.privateProfile);
    if (boot.coupon) setCoupon(boot.coupon);
    if (boot.settings) setSettings(boot.settings);
    const nextRole = boot.role || sessionUser?.role || 'student';
    setUserRole(nextRole);
    await refreshMemberState();
    if (nextRole === 'librarian') refreshAdminOverview();
  }

  useEffect(() => {
    let active = true;
    const unsubAuth = onAuthStateChanged(auth, async (currentUser) => {
      clearListeners();

      if (!currentUser) {
        const savedToken = getSessionToken();
        if (savedToken) {
          try {
            const me = await api.getMe();
            if (active && me?.user) {
              await initPasswordSession(me.user);
              return;
            }
          } catch (err) {
            if (err?.status === 401) {
              clearSessionToken();
            } else {
              return;
            }
          }
        }
        if (!active) return;
        setUser(null);
        setAuthReady(true);
        setProfile(null);
        setPrivateProfile(null);
        setCoupon(null);
        setSettings(DEFAULT_SETTINGS);
        setIsAdmin(false);
        setLoans([]);
        setReservations([]);
        setReadingList([]);
        setAdminOverview(null);
        refreshPublicCatalog();
        return;
      }

      clearSessionToken();
      const googleUser = {
        uid: currentUser.uid,
        email: currentUser.email || '',
        displayName: currentUser.displayName || 'Reader',
        photoURL: currentUser.photoURL || '',
        emailVerified: Boolean(currentUser.emailVerified),
        authMode: 'google',
      };
      setUser(googleUser);
      setAuthReady(true);

      try {
        const boot = await api.bootstrapSession();
        setProfile(boot.profile);
        setPrivateProfile(boot.privateProfile);
        if (boot.coupon) setCoupon(boot.coupon);
        if (boot.settings) setSettings(boot.settings);
        const adminFlag = Boolean(boot.isAdmin);
        setIsAdmin(adminFlag);

        // Always keep full 1,024-book merged catalog instead of raw Firestore books subset
        refreshPublicCatalog();

        const loansRef = adminFlag
          ? collection(db, 'loans')
          : query(collection(db, 'loans'), where('borrowerUid', '==', currentUser.uid));
        const unsubLoans = onSnapshot(
          loansRef,
          (snap) => setLoans(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
          (err) => handleFirestoreError(err, OperationType.LIST, 'loans')
        );

        const resRef = adminFlag
          ? collection(db, 'reservations')
          : query(collection(db, 'reservations'), where('userUid', '==', currentUser.uid));
        const unsubRes = onSnapshot(
          resRef,
          (snap) => setReservations(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
          (err) => handleFirestoreError(err, OperationType.LIST, 'reservations')
        );

        const rlRef = query(
          collection(db, 'reading_list'),
          where('ownerId', '==', currentUser.uid)
        );
        const unsubRL = onSnapshot(
          rlRef,
          (snap) => setReadingList(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
          (err) => handleFirestoreError(err, OperationType.LIST, 'reading_list')
        );

        const unsubSettings = onSnapshot(
          doc(db, 'settings', 'library'),
          (snap) => {
            if (snap.exists()) setSettings((prev) => ({ ...prev, ...snap.data() }));
          },
          (err) => handleFirestoreError(err, OperationType.GET, 'settings/library')
        );

        unsubsRef.current = [unsubLoans, unsubRes, unsubRL, unsubSettings];

        if (adminFlag) refreshAdminOverview();
      } catch (err) {
        notify(err.message || 'Could not initialize your account session', 'error');
      }
    });

    return () => {
      active = false;
      unsubAuth();
      clearListeners();
    };
  }, []);

  useEffect(() => {
    if (!selectedBook) return;
    const latest = books.find((b) => b.id === selectedBook.id);
    if (latest) setSelectedBook(latest);
  }, [books]);

  useEffect(() => {
    if (!books.length) return;
    const byId = new Map(books.map((b) => [b.id, b]));
    setCartItems((prev) => {
      if (!prev.length) return prev;
      let changed = false;
      const next = prev.map((item) => {
        const live = byId.get(item.id);
        if (!live) return item;
        if (live.availableCopies !== item.availableCopies || live.title !== item.title) {
          changed = true;
          return { ...item, availableCopies: live.availableCopies, title: live.title, author: live.author };
        }
        return item;
      });
      return changed ? next : prev;
    });
  }, [books]);

  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    function onScroll() {
      setShowScrollTop(window.scrollY > 480);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    function onKeyDown(e) {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (document.activeElement?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || document.activeElement?.isContentEditable) return;
      e.preventDefault();
      document.getElementById('global-search')?.focus();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  async function ensureSignedIn() {
    if (auth.currentUser) return auth.currentUser;
    const token = getSessionToken();
    if (user && token) return user;
    if (token) {
      try {
        const me = await api.getMe();
        if (me?.user) {
          await initPasswordSession(me.user);
          return me.user;
        }
      } catch (err) {
        if (err?.status === 401) clearSessionToken();
      }
    }
    setShowAuthModal(true);
    return null;
  }

  async function handleEmailAuth({ mode, name, email, password }) {
    const res =
      mode === 'register'
        ? await api.registerEmail({ name, email, password })
        : await api.loginEmail({ email, password });
    setSessionToken(res.token);
    await initPasswordSession(res.user);
    setShowBrowserSignInLink(false);
    if (reopenCartAfterAuth) {
      setReopenCartAfterAuth(false);
      setShowCart(true);
    }
    notify(
      mode === 'register'
        ? `Account created! Welcome, ${res.user.displayName}!`
        : `Welcome back, ${res.user.displayName}!`
    );
    return res.user;
  }

  async function handleGoogleAuth() {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      setShowBrowserSignInLink(false);
      if (reopenCartAfterAuth) {
        setReopenCartAfterAuth(false);
        setShowCart(true);
      }
      notify(`Welcome, ${result.user.displayName || 'Reader'}!`);
      return result.user;
    } catch (err) {
      const code = err?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        throw new Error('Google sign-in popup was closed before completing.');
      }
      if (code === 'auth/popup-blocked') {
        throw new Error('Pop-up blocked by browser. Please use Email & Password sign-in above instead.');
      }
      throw new Error(err.message || 'Google sign-in failed. Please use Email & Password sign-in above.');
    }
  }

  async function handleSignOut() {
    clearSessionToken();
    clearListeners();
    if (auth.currentUser) {
      await signOut(auth);
    } else {
      setUser(null);
      setProfile(null);
      setPrivateProfile(null);
      setSettings(DEFAULT_SETTINGS);
      setIsAdmin(false);
      setLoans([]);
      setReservations([]);
      setReadingList([]);
      setAdminOverview(null);
      refreshPublicCatalog();
    }
    setActiveTab('catalog');
    notify('Signed out safely.');
  }

  const bookmarkMap = useMemo(() => {
    const map = new Map();
    for (const item of readingList) map.set(item.bookId, item);
    return map;
  }, [readingList]);

  const deferredSearch = useDeferredValue(searchQuery);

  const filteredBooks = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return books
      .filter((b) => {
        if (categoryFilter !== 'All' && b.category !== categoryFilter) return false;
        if (availabilityFilter === 'available' && Number(b.availableCopies || 0) <= 0) return false;
        if (availabilityFilter === 'out' && Number(b.availableCopies || 0) > 0) return false;
        if (!q) return true;
        return (
          (b.title || '').toLowerCase().includes(q) ||
          (b.author || '').toLowerCase().includes(q) ||
          (b.isbn || '').toLowerCase().includes(q) ||
          (b.category || '').toLowerCase().includes(q) ||
          (b.shelfLocation || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'popular') return Number(b.borrowedCount || 0) - Number(a.borrowedCount || 0);
        if (sortBy === 'rating') return Number(b.rating || 0) - Number(a.rating || 0);
        if (sortBy === 'available') return Number(b.availableCopies || 0) - Number(a.availableCopies || 0);
        return (a.title || '').localeCompare(b.title || '');
      });
  }, [books, searchQuery, categoryFilter, availabilityFilter, sortBy]);

  useEffect(() => {
    setVisibleCount(24);
  }, [searchQuery, categoryFilter, availabilityFilter, sortBy]);

  const visibleBooks = useMemo(() => filteredBooks.slice(0, visibleCount), [filteredBooks, visibleCount]);

  const stats = useMemo(() => {
    let totalCopies = 0;
    let availableCopies = 0;
    for (const b of books) {
      totalCopies += Number(b.totalCopies || 0);
      availableCopies += Number(b.availableCopies || 0);
    }
    const myActiveLoans = loans.filter((l) => l.status === 'issued' || l.status === 'overdue');
    const overdueCount = loans.filter((l) => {
      if (l.status === 'overdue') return true;
      if (l.status !== 'issued') return false;
      const due = typeof l.dueDate?.toDate === 'function' ? l.dueDate.toDate() : new Date(l.dueDate);
      return !Number.isNaN(due.getTime()) && due.getTime() < Date.now();
    }).length;
    const readyHolds = reservations.filter((r) => r.status === 'ready').length;
    const activeHolds = reservations.filter((r) => r.status === 'waiting' || r.status === 'ready').length;
    const unpaidFines = loans.reduce((sum, l) => {
      if (l.finePaid) return sum;
      if (Number(l.fineAmount || 0) > 0) return sum + Number(l.fineAmount);
      return sum;
    }, 0);
    return {
      totalTitles: books.length,
      totalCopies,
      availableCopies,
      myActiveLoansCount: myActiveLoans.filter((l) => !user || l.borrowerUid === user.uid).length,
      overdueCount,
      readyHolds,
      activeHolds,
      unpaidFines,
    };
  }, [books, loans, reservations, user]);

  // Smart computed notifications for topbar bell
  const notifications = useMemo(() => {
    const list = [];
    const nowMs = Date.now();
    for (const l of loans) {
      const due = typeof l.dueDate?.toDate === 'function' ? l.dueDate.toDate() : new Date(l.dueDate);
      const dueMs = due.getTime();
      if (l.status === 'overdue' || (l.status === 'issued' && !Number.isNaN(dueMs) && dueMs < nowMs)) {
        list.push({
          id: `od-${l.id}`,
          kind: 'danger',
          title: `Overdue: ${l.bookTitle}`,
          detail: `${l.borrowerName} · Return or pay fine via UPI`,
          targetTab: 'loans',
        });
      } else if (l.status === 'issued' && !Number.isNaN(dueMs) && dueMs - nowMs < 3 * 24 * 60 * 60 * 1000) {
        list.push({
          id: `due-${l.id}`,
          kind: 'clock',
          title: `Due soon: ${l.bookTitle}`,
          detail: `Due ${due.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}`,
          targetTab: 'loans',
        });
      }
      if (!l.finePaid && l.paymentStatus === 'rejected') {
        list.push({
          id: `rej-${l.id}`,
          kind: 'danger',
          title: `UPI ref rejected: ${l.bookTitle}`,
          detail: 'Please resubmit a valid transaction reference',
          targetTab: 'loans',
        });
      }
    }
    for (const r of reservations) {
      if (r.status === 'ready') {
        list.push({
          id: `hold-${r.id}`,
          kind: 'ready',
          title: `Hold Ready: ${r.bookTitle}`,
          detail: 'Claim your copy before the hold expires',
          targetTab: 'holds',
        });
      }
    }
    const pendingPay = adminOverview?.metrics?.pendingPaymentsCount || 0;
    if (isAdmin && pendingPay > 0) {
      list.push({
        id: 'admin-upi',
        kind: 'upi',
        title: `${pendingPay} UPI payment(s) awaiting review`,
        detail: 'Verify UTR references in Overview & UPI',
        targetTab: 'admin',
      });
    }
    return list;
  }, [loans, reservations, isAdmin, adminOverview]);

  // Actions
  async function handleSaveBook(payload) {
    if (editingBook) {
      await api.updateBook(editingBook.id, payload);
      notify(`Updated "${payload.title}"`);
    } else {
      await api.addBook(payload);
      notify(`Added "${payload.title}" to catalog`);
    }
    if (isAdmin) refreshAdminOverview();
  }

  async function handleBulkImport(rows) {
    const res = await api.bulkImportBooks(rows);
    notify(`Imported ${res.imported} book(s) via CSV!`);
    refreshAdminOverview();
    return res;
  }

  async function handleDeleteBook(book) {
    if (!window.confirm(`Remove "${book.title}" from the catalog?`)) return;
    try {
      await api.deleteBook(book.id);
      setSelectedBook(null);
      notify(`Deleted "${book.title}"`);
      if (isAdmin) refreshAdminOverview();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  const cartIdSet = useMemo(() => new Set(cartItems.map((b) => b.id)), [cartItems]);

  function handleAddToCart(book, e) {
    if (e) e.stopPropagation();
    if (Number(book.availableCopies || 0) <= 0) {
      notify(`"${book.title}" is out of stock. Place a hold instead.`, 'error');
      return;
    }
    if (cartIdSet.has(book.id)) {
      setShowCart(true);
      return;
    }
    const maxLoans = Number(settings?.maxActiveLoans || 5);
    if (cartItems.length >= maxLoans) {
      notify(`Cart limit reached (${maxLoans} books max per checkout).`, 'error');
      return;
    }
    setCartItems((prev) => [
      ...prev,
      {
        id: book.id,
        title: book.title,
        author: book.author,
        isbn: book.isbn,
        shelfLocation: book.shelfLocation,
        coverUrl: book.coverUrl || '/images/cover-fiction.jpg',
        availableCopies: book.availableCopies,
      },
    ]);
    notify(`Added "${book.title}" to cart!`);
  }

  function handleRemoveFromCart(bookId) {
    setCartItems((prev) => prev.filter((b) => b.id !== bookId));
  }

  function handleClearCart() {
    setCartItems([]);
  }

  async function handleCartCheckout(payload) {
    const signedIn = await ensureSignedIn();
    if (!signedIn) return;
    try {
      const res = await api.cartCheckout(payload);
      if (res.coupon) setCoupon(res.coupon);
      setCartItems([]);
      setShowCart(false);
      if (res.receipt) setActiveReceipt(res.receipt);
      if (res.payableNow > 0 && res.primaryLoanId) {
        notify(`Order placed! Complete remaining ₹${res.payableNow} via UPI / Razorpay.`);
        setUpiLoan({
          id: res.primaryLoanId,
          bookTitle:
            res.loans.length > 1
              ? `${res.loans[0].bookTitle} (+${res.loans.length - 1} more)`
              : res.loans[0].bookTitle,
          effectiveFine: res.payableNow,
          fineAmount: res.payableNow,
        });
      } else {
        notify(
          res.receipt?.discountApplied > 0
            ? `Order confirmed FREE! Saved ₹${res.receipt.discountApplied} with WELCOME10.`
            : `Order confirmed! ${res.loans.length} book(s) checked out.`
        );
      }
      syncAfterMutation();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  function syncAfterMutation() {
    refreshPublicCatalog();
    if (!auth.currentUser) refreshMemberState();
    if (isAdmin) refreshAdminOverview();
  }

  async function handleBorrow(book, opts = {}) {
    const signedIn = await ensureSignedIn();
    if (!signedIn) return;
    try {
      const res = await api.checkoutBook({
        bookId: book.id,
        borrowerUid: opts.borrowerUid,
        durationDays: opts.durationDays,
      });
      if (res.receipt) setActiveReceipt(res.receipt);
      notify(`Checked out "${book.title}"!`);
      syncAfterMutation();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function handleBatchCheckout(payload) {
    const signedIn = await ensureSignedIn();
    if (!signedIn) return;
    try {
      const res = await api.batchCheckout(payload);
      if (res.receipt) setActiveReceipt(res.receipt);
      notify(`Checked out ${res.loans?.length || 1} book(s) — slip ready!`);
      syncAfterMutation();
    } catch (err) {
      notify(err.message, 'error');
      throw err;
    }
  }

  async function handleReturnLoan(loan, opts = {}) {
    try {
      const res = await api.returnLoan(loan.id, opts);
      if (res.receipt) {
        setActiveReceipt({ ...res.receipt, promotedHold: res.promotedHold || null });
      }
      if (res.fineAmount > 0) {
        notify(`Checked in "${loan.bookTitle}". Fine due: ₹${res.fineAmount}.`);
      } else {
        notify(`Checked in "${loan.bookTitle}" on time!`);
      }
      syncAfterMutation();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function handleRenewLoan(loan) {
    try {
      await api.renewLoan(loan.id);
      notify(`Renewed "${loan.bookTitle}" for 7 more days.`);
      if (!auth.currentUser) refreshMemberState();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function handlePayFineDesk(loan) {
    try {
      await api.payFine(loan.id, { method: 'cash' });
      notify(`Collected fine for "${loan.bookTitle}" (desk payment).`);
      if (isAdmin) refreshAdminOverview();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function handleSubmitUtr(loanId, utrRef) {
    await api.submitUpiPayment(loanId, utrRef);
    notify(`UPI reference ${utrRef} submitted! Awaiting librarian verification.`);
    if (!auth.currentUser) refreshMemberState();
    if (isAdmin) refreshAdminOverview();
  }

  async function handleVerifyPayment(paymentId, decision, reason) {
    try {
      await api.verifyPayment(paymentId, decision, reason);
      notify(decision === 'verify' ? 'UPI payment verified & loan fine cleared!' : 'UPI payment rejected.');
      refreshAdminOverview();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function handleSaveSettings(data) {
    try {
      const res = await api.updateSettings(data);
      if (res.settings) setSettings((prev) => ({ ...prev, ...res.settings }));
      notify('Library & UPI payment settings updated.');
      refreshAdminOverview();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function handleHold(book) {
    const signedIn = await ensureSignedIn();
    if (!signedIn) return;
    try {
      await api.placeHold(book.id);
      notify(`Hold placed for "${book.title}". We'll mark it ready once returned.`);
      if (!auth.currentUser) refreshMemberState();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function handleCancelHold(hold) {
    try {
      await api.cancelHold(hold.id);
      notify(`Cancelled hold for "${hold.bookTitle}".`);
      if (!auth.currentUser) refreshMemberState();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function handleFulfillHold(hold) {
    try {
      await api.fulfillHold(hold.id);
      notify(`"${hold.bookTitle}" checked out from your hold!`);
      syncAfterMutation();
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function handleToggleBookmark(book, e) {
    if (e) e.stopPropagation();
    const signedIn = await ensureSignedIn();
    if (!signedIn) return;
    const existing = bookmarkMap.get(book.id);
    const useApi = !auth.currentUser;
    try {
      if (existing) {
        if (useApi) {
          await api.deleteBookmark(existing.id);
          await refreshMemberState();
        } else {
          await deleteDoc(doc(db, 'reading_list', existing.id));
        }
        notify(`Removed "${book.title}" from reading list`);
      } else {
        if (useApi) {
          await api.addBookmark(book.id);
          await refreshMemberState();
        } else {
          if (String(book.id || '').startsWith('in-')) {
            await api.ensureBook(book.id);
          }
          const rawCover = String(book.coverUrl || '');
          const safeCover =
            rawCover.startsWith('https://') || (rawCover.startsWith('/') && !rawCover.startsWith('//'))
              ? rawCover
              : '/images/cover-fiction.jpg';
          await addDoc(collection(db, 'reading_list'), {
            ownerId: signedIn.uid,
            bookId: book.id,
            bookTitle: book.title,
            bookAuthor: book.author,
            bookCategory: book.category,
            bookCoverUrl: safeCover,
            bookAccentColor: book.accentColor || '#1E4D3B',
            note: '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        notify(`Saved "${book.title}" to reading list`);
      }
    } catch (err) {
      if (useApi) {
        notify(err.message || 'Could not update reading list.', 'error');
      } else {
        handleFirestoreError(err, existing ? OperationType.DELETE : OperationType.CREATE, 'reading_list');
      }
    }
  }

  async function handleSaveNote(item) {
    const note = (noteDrafts[item.id] ?? item.note ?? '').trim().slice(0, 500);
    const useApi = !auth.currentUser;
    try {
      if (useApi) {
        await api.updateBookmarkNote(item.id, note);
        await refreshMemberState();
      } else {
        await updateDoc(doc(db, 'reading_list', item.id), {
          note,
          updatedAt: serverTimestamp(),
        });
      }
      notify('Personal note saved.');
    } catch (err) {
      if (useApi) notify(err.message || 'Could not save note.', 'error');
      else handleFirestoreError(err, OperationType.UPDATE, `reading_list/${item.id}`);
    }
  }

  async function handleRemoveBookmark(item) {
    const useApi = !auth.currentUser;
    try {
      if (useApi) {
        await api.deleteBookmark(item.id);
        await refreshMemberState();
      } else {
        await deleteDoc(doc(db, 'reading_list', item.id));
      }
      notify(`Removed "${item.bookTitle}" from reading list.`);
    } catch (err) {
      if (useApi) notify(err.message || 'Could not remove bookmark.', 'error');
      else handleFirestoreError(err, OperationType.DELETE, `reading_list/${item.id}`);
    }
  }

  async function handleSaveProfile(data) {
    try {
      const res = await api.updateProfile(data);
      const nextName = res?.displayName || data.displayName;
      const nextPhone = res?.phone ?? data.phone;
      const nextAddress = res?.address ?? data.address;
      setUser((u) => (u ? { ...u, displayName: nextName } : u));
      setProfile((p) => ({ ...(p || {}), displayName: nextName }));
      setPrivateProfile((p) => ({ ...(p || {}), phone: nextPhone, address: nextAddress }));
      notify('Profile updated successfully.');
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  function navigateTo(tab) {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  const pendingPayCount = adminOverview?.metrics?.pendingPaymentsCount || 0;

  const libraryNav = [
    { id: 'catalog', label: 'Catalog', icon: BookOpen },
    { id: 'kiosk', label: 'Check-In / Out', icon: ScanLine },
    {
      id: 'loans',
      label: isAdmin ? 'Loans & Fines' : 'My Loans',
      icon: BookMarked,
      badge: stats.overdueCount > 0 ? stats.overdueCount : null,
      badgeType: 'alert',
    },
    {
      id: 'holds',
      label: 'Holds Queue',
      icon: Clock,
      badge: stats.readyHolds > 0 ? `${stats.readyHolds} ready` : stats.activeHolds > 0 ? stats.activeHolds : null,
      badgeType: stats.readyHolds > 0 ? 'ready' : '',
    },
    { id: 'rooms', label: 'Study Rooms', icon: DoorOpen },
    { id: 'digital', label: 'Digital Vault', icon: Globe },
    { id: 'requests', label: 'Book Requests', icon: Lightbulb },
    {
      id: 'reading-list',
      label: 'Reading List',
      icon: Bookmark,
      badge: readingList.length > 0 ? readingList.length : null,
    },
    {
      id: 'pricing',
      label: isHi ? 'प्लान्स व डेमो' : 'Plans & Pricing',
      icon: Sparkles,
    },
  ];

  return (
    <div className="app-shell">
      {mobileMenuOpen && (
        <div className="sidebar-backdrop" onClick={() => setMobileMenuOpen(false)} />
      )}

      <aside className={`sidebar ${mobileMenuOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-mark">
            <BookOpen size={20} />
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div className="brand-name" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {libraries.find((l) => l.id === activeLibraryId)?.name || 'LibrisVault'}
            </div>
            <div className="brand-sub">
              {libraries.find((l) => l.id === activeLibraryId)?.institutionType || 'College'} Library
            </div>
          </div>
        </div>

        {libraries.length > 1 && (
          <div style={{ padding: '8px 12px 0' }}>
            <select
              aria-label="Switch active library"
              className="select-input"
              style={{
                width: '100%',
                background: 'rgba(255,255,255,0.08)',
                color: '#fff',
                borderColor: 'rgba(255,255,255,0.16)',
                fontSize: '0.78rem',
              }}
              value={activeLibraryId}
              onChange={(e) => handleSwitchLibrary(e.target.value)}
            >
              {libraries.map((lib) => (
                <option key={lib.id} value={lib.id} style={{ color: '#1a2420' }}>
                  {lib.name} ({lib.code})
                </option>
              ))}
            </select>
          </div>
        )}

        <nav className="sidebar-nav" aria-label="Primary navigation">
          <div className="nav-section-label">Library</div>
          {libraryNav.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
                onClick={() => navigateTo(item.id)}
              >
                <Icon size={18} />
                <span>{item.label}</span>
                {item.badge && (
                  <span className={`nav-badge ${item.badgeType || ''}`}>{item.badge}</span>
                )}
              </button>
            );
          })}

          {isStaff && (
            <>
              <div className="nav-section-label">Administration</div>
              <button
                type="button"
                className={`nav-item ${activeTab === 'admin' ? 'active' : ''}`}
                onClick={() => {
                  navigateTo('admin');
                  refreshAdminOverview();
                }}
              >
                <LayoutDashboard size={18} />
                <span>Overview &amp; UPI</span>
                {pendingPayCount > 0 && (
                  <span className="nav-badge ready">{pendingPayCount}</span>
                )}
              </button>
            </>
          )}

          <div className="nav-section-label">Account</div>
          <button
            type="button"
            className={`nav-item ${activeTab === 'profile' ? 'active' : ''}`}
            onClick={() => navigateTo('profile')}
          >
            <User size={18} />
            <span>QR Library Card</span>
          </button>
        </nav>

        <div className="sidebar-footer">
          {user ? (
            <div className="sidebar-user">
              {user.photoURL ? (
                <img className="user-avatar" src={user.photoURL} alt={profile?.displayName || user.displayName} />
              ) : (
                <div className="user-avatar">
                  {(profile?.displayName || user.displayName || 'R')[0].toUpperCase()}
                </div>
              )}
              <div className="sidebar-user-meta">
                <div className="sidebar-user-name">{profile?.displayName || user.displayName}</div>
                <div className="sidebar-user-role">
                  {isAdmin ? 'Admin' : userRole === 'librarian' ? 'Librarian' : 'Student'}
                </div>
              </div>
              <button
                type="button"
                className="icon-btn-dark"
                onClick={handleSignOut}
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut size={16} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn btn-brass"
              style={{ width: '100%' }}
              onClick={ensureSignedIn}
            >
              Sign In
            </button>
          )}
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <button
            type="button"
            className="mobile-menu-btn"
            onClick={() => setMobileMenuOpen((o) => !o)}
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>

          <div className="topbar-search">
            <Search size={16} />
            <input
              id="global-search"
              type="search"
              placeholder={isHi ? 'किताब, लेखक या ISBN खोजें…' : 'Search books, author, ISBN…'}
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (activeTab !== 'catalog') setActiveTab('catalog');
              }}
            />
            {!searchQuery && <kbd className="search-kbd" aria-hidden="true">/</kbd>}
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ height: 34, padding: '0 10px', fontSize: '0.76rem' }}
              onClick={() => {
                const next = lang === 'hi' ? 'en' : 'hi';
                setLang(next);
                try { localStorage.setItem('lv_lang', next); } catch {}
              }}
              aria-label="Switch language between English and Hindi"
              title={isHi ? 'Switch to English' : 'हिंदी में देखें'}
            >
              {isHi ? 'EN' : 'हिं'}
            </button>
            <button
              type="button"
              className="icon-btn-light"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              aria-label="Toggle reading theme"
              title={theme === 'dark' ? 'Switch to light paper theme' : 'Switch to night reading mode'}
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            {user && (
              <NotificationsBell
                notifications={notifications}
                onSelect={(tab) => navigateTo(tab)}
              />
            )}
            <button
              type="button"
              className="icon-btn-light cart-topbar-btn"
              onClick={() => setShowCart(true)}
              aria-label="Open library cart"
              title="Open Library Cart"
            >
              <ShoppingBag size={18} />
              {cartItems.length > 0 && (
                <span className="cart-badge-count">{cartItems.length}</span>
              )}
            </button>
            {isStaff && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setEditingBook(null);
                  setShowBookModal(true);
                }}
              >
                <Plus size={16} /> {isHi ? 'किताब जोड़ें' : 'Add Book'}
              </button>
            )}
            {!user && authReady && (
              <button type="button" className="btn btn-primary" onClick={ensureSignedIn}>
                {isHi ? 'साइन इन' : 'Sign In'}
              </button>
            )}
          </div>
        </header>

        <main className="content-container">
          {activeTab === 'catalog' && (
            <>
              <section className="hero-banner">
                <img src="/images/hero-library.jpg" alt="Sunlit modern reading room" />
                <div className="hero-overlay" />
                <div className="hero-content">
                  <div className="hero-kicker">
                    {isHi ? (
                      <>नए सदस्यों को ₹10 फ्री · कोड <span className="mono">WELCOME10</span></>
                    ) : (
                      <>New Members Get ₹10 Free · Code <span className="mono">WELCOME10</span></>
                    )}
                  </div>
                  <h1>
                    {isHi
                      ? 'स्कूल और कॉलेज लाइब्रेरी के लिए आधुनिक डिजिटल व्यवस्था।'
                      : 'Quiet order for every shelf, loan, and reader.'}
                  </h1>
                  <p>
                    {isHi
                      ? 'ऑनलाइन बुकस्टोर की तरह कार्ट में किताबें जोड़ें, ₹10 कूपन लगाएं, स्टडी रूम बुक करें और UPI से पेमेंट करें।'
                      : 'Add books to your cart like an online bookstore, apply your ₹10 welcome discount coupon, or reserve study pods & pay dues via UPI.'}
                  </p>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <button type="button" className="btn btn-brass" onClick={() => setShowCart(true)}>
                      <ShoppingBag size={16} /> {isHi ? 'कार्ट खोलें' : 'Open Cart'}{cartItems.length > 0 ? ` (${cartItems.length})` : ''}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      style={{ background: 'rgba(255,255,255,0.14)', color: '#fff', borderColor: 'rgba(255,255,255,0.28)' }}
                      onClick={() => navigateTo('rooms')}
                    >
                      <DoorOpen size={16} /> {isHi ? 'स्टडी रूम' : 'Study Rooms'}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      style={{ background: 'rgba(255,255,255,0.14)', color: '#fff', borderColor: 'rgba(255,255,255,0.28)' }}
                      onClick={() => navigateTo('pricing')}
                    >
                      <Sparkles size={16} /> {isHi ? 'संस्थान प्लान्स व डेमो' : 'Plans & Pilot'}
                    </button>
                  </div>
                  <div className="hero-stats">
                    <div>
                      <div className="hero-stat-value">{Number(stats.totalTitles || 0).toLocaleString('en-IN')}</div>
                      <div className="hero-stat-label">Titles</div>
                    </div>
                    <div>
                      <div className="hero-stat-value">{Number(stats.availableCopies || 0).toLocaleString('en-IN')}</div>
                      <div className="hero-stat-label">Available</div>
                    </div>
                    <div>
                      <div className="hero-stat-value">5</div>
                      <div className="hero-stat-label">Study Pods</div>
                    </div>
                    <div>
                      <div className="hero-stat-value">8+</div>
                      <div className="hero-stat-label">E-Archives</div>
                    </div>
                  </div>
                </div>
              </section>

              <div className="filter-bar">
                <div className="category-chips" role="tablist" aria-label="Filter by category">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      role="tab"
                      aria-selected={categoryFilter === cat}
                      className={`chip ${categoryFilter === cat ? 'active' : ''}`}
                      onClick={() => setCategoryFilter(cat)}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <div className="filter-controls">
                  <select
                    aria-label="Availability filter"
                    className="select-input"
                    value={availabilityFilter}
                    onChange={(e) => setAvailabilityFilter(e.target.value)}
                  >
                    <option value="all">All Status</option>
                    <option value="available">Available Now</option>
                    <option value="out">Checked Out</option>
                  </select>

                  <select
                    aria-label="Sort books"
                    className="select-input"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                  >
                    <option value="title">Title (A–Z)</option>
                    <option value="popular">Most Borrowed</option>
                    <option value="rating">Highest Rated</option>
                    <option value="available">Most Available</option>
                  </select>

                  <div className="view-toggle" role="group" aria-label="Catalog layout">
                    <button
                      type="button"
                      className={viewMode === 'grid' ? 'active' : ''}
                      onClick={() => setViewMode('grid')}
                      aria-label="Grid view"
                    >
                      <Grid size={15} />
                    </button>
                    <button
                      type="button"
                      className={viewMode === 'table' ? 'active' : ''}
                      onClick={() => setViewMode('table')}
                      aria-label="Table view"
                    >
                      <List size={15} />
                    </button>
                  </div>
                </div>
              </div>

              {catalogLoading ? (
                <div className="skeleton-grid">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div key={i} className="skeleton-card" />
                  ))}
                </div>
              ) : filteredBooks.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon"><Search size={22} /></div>
                  <h3>No matching books found</h3>
                  <p>Try clearing your search or suggest this book for acquisition.</p>
                  <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => {
                        setSearchQuery('');
                        setCategoryFilter('All');
                        setAvailabilityFilter('all');
                      }}
                    >
                      Reset Filters
                    </button>
                    <button type="button" className="btn btn-primary" onClick={() => navigateTo('requests')}>
                      Request This Book
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="catalog-results-meta">
                    <span>
                      <strong>{filteredBooks.length.toLocaleString('en-IN')}</strong>{' '}
                      {filteredBooks.length === 1 ? 'title' : 'titles'}
                      {categoryFilter !== 'All' ? ` in ${categoryFilter}` : ''}
                      {searchQuery.trim() ? ` matching “${searchQuery.trim()}”` : ''}
                    </span>
                    {(searchQuery.trim() || categoryFilter !== 'All' || availabilityFilter !== 'all') && (
                      <button
                        type="button"
                        className="filter-reset-pill"
                        onClick={() => {
                          setSearchQuery('');
                          setCategoryFilter('All');
                          setAvailabilityFilter('all');
                        }}
                      >
                        <X size={12} /> Clear filters
                      </button>
                    )}
                  </div>
                  {viewMode === 'grid' ? (
                <>
                <div className="book-grid">
                  {visibleBooks.map((book) => {
                    const saved = bookmarkMap.has(book.id);
                    const inCart = cartIdSet.has(book.id);
                    const available = Number(book.availableCopies || 0) > 0;
                    return (
                      <article
                        key={book.id}
                        className="book-card"
                        onClick={() => setSelectedBook(book)}
                      >
                        <div className="book-cover-frame">
                          <BookCover
                            src={book.coverUrl}
                            alt={book.title}
                            category={book.category}
                            size="sm"
                          />
                          <div className="book-cover-scrim" />
                          <div className="book-cover-top">
                            <span className="cover-shelf">{book.shelfLocation}</span>
                            <button
                              type="button"
                              className={`bookmark-fab ${saved ? 'saved' : ''}`}
                              onClick={(e) => handleToggleBookmark(book, e)}
                              aria-label={saved ? 'Remove bookmark' : 'Save bookmark'}
                            >
                              {saved ? <BookmarkCheck size={14} /> : <Bookmark size={14} />}
                            </button>
                          </div>
                        </div>

                        <div className="book-card-body">
                          <div className="book-category-label">{book.category}</div>
                          <h3 className="book-title">{book.title}</h3>
                          <p className="book-author">{book.author}</p>
                          <div className="book-card-footer">
                            <span className={`avail-dot ${available ? '' : 'out'}`}>
                              {available ? `${book.availableCopies} left` : 'Out of stock'}
                            </span>
                            <span className="rating-inline">
                              <Star size={12} fill="#d9a75c" color="#d9a75c" />
                              {Number(book.rating || 4.5).toFixed(1)}
                            </span>
                          </div>
                          <div className="book-cart-row">
                            <span className="book-fee-tag">₹20<small>/14d</small></span>
                            {available ? (
                              <button
                                type="button"
                                className={`btn-card-cart ${inCart ? 'in-cart' : ''}`}
                                onClick={(e) => handleAddToCart(book, e)}
                              >
                                {inCart ? <Check size={13} /> : <ShoppingBag size={13} />}
                                {inCart ? 'In Cart' : 'Add to Cart'}
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="btn-card-cart hold"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleHold(book);
                                }}
                              >
                                <Clock size={12} /> Hold
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
                <div className="catalog-pagination">
                  <span className="catalog-pagination-count">
                    Showing {visibleBooks.length.toLocaleString('en-IN')} of {filteredBooks.length.toLocaleString('en-IN')} books
                  </span>
                  {visibleBooks.length < filteredBooks.length && (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setVisibleCount((c) => c + 24)}
                    >
                      Load More ({(filteredBooks.length - visibleBooks.length).toLocaleString('en-IN')} remaining)
                    </button>
                  )}
                </div>
                </>
              ) : (
                <>
                <div className="panel">
                  <div className="table-scroll">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Title &amp; Author</th>
                          <th>Category</th>
                          <th>ISBN</th>
                          <th>Shelf</th>
                          <th>Copies</th>
                          <th>Rating</th>
                          <th style={{ textAlign: 'right' }}>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {visibleBooks.map((book) => {
                          const available = Number(book.availableCopies || 0) > 0;
                          return (
                            <tr key={book.id} onClick={() => setSelectedBook(book)} style={{ cursor: 'pointer' }}>
                              <td>
                                <div className="table-book-cell">
                                  <img
                                    className="table-thumb"
                                    src={book.coverUrl || '/images/cover-fiction.jpg'}
                                    alt={book.title}
                                    loading="lazy"
                                    onError={onCoverImageError(book.category)}
                                  />
                                  <div>
                                    <div className="table-primary">{book.title}</div>
                                    <div className="table-secondary">{book.author}</div>
                                  </div>
                                </div>
                              </td>
                              <td>{book.category}</td>
                              <td className="mono" style={{ fontSize: '0.8rem' }}>{book.isbn}</td>
                              <td><span className="cover-shelf">{book.shelfLocation}</span></td>
                              <td>
                                <span className={`badge ${available ? 'badge-ok' : 'badge-danger'}`}>
                                  {book.availableCopies}/{book.totalCopies}
                                </span>
                              </td>
                              <td>{Number(book.rating || 4.5).toFixed(1)}</td>
                              <td style={{ textAlign: 'right' }}>
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedBook(book);
                                  }}
                                >
                                  View
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
                <div className="catalog-pagination">
                  <span className="catalog-pagination-count">
                    Showing {visibleBooks.length.toLocaleString('en-IN')} of {filteredBooks.length.toLocaleString('en-IN')} books
                  </span>
                  {visibleBooks.length < filteredBooks.length && (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setVisibleCount((c) => c + 40)}
                    >
                      Load More ({(filteredBooks.length - visibleBooks.length).toLocaleString('en-IN')} remaining)
                    </button>
                  )}
                </div>
                </>
              )}
                </>
              )}
            </>
          )}

          {activeTab === 'kiosk' && (
            <CirculationDeskView
              books={books}
              loans={loans}
              members={adminOverview?.members || []}
              user={user}
              isAdmin={isAdmin}
              settings={settings}
              onSignIn={ensureSignedIn}
              onBatchCheckout={handleBatchCheckout}
              onCheckIn={handleReturnLoan}
              onNotify={notify}
            />
          )}

          {activeTab === 'loans' && (
            <LoansView
              loans={loans}
              isAdmin={isAdmin}
              user={user}
              finePerDay={settings?.finePerDay || 10}
              loanDurationDays={settings?.loanDurationDays || 14}
              maxActiveLoans={settings?.maxActiveLoans || 5}
              onSignIn={ensureSignedIn}
              onReturn={handleReturnLoan}
              onRenew={handleRenewLoan}
              onPayFine={handlePayFineDesk}
              onOpenUpi={(loan) => setUpiLoan(loan)}
              onOpenKiosk={() => navigateTo('kiosk')}
            />
          )}

          {activeTab === 'rooms' && (
            <StudyRoomsView
              user={user}
              isAdmin={isAdmin}
              onSignIn={ensureSignedIn}
              onNotify={notify}
            />
          )}

          {activeTab === 'digital' && (
            <DigitalVaultView isAdmin={isAdmin} onNotify={notify} />
          )}

          {activeTab === 'requests' && (
            <RequestsView
              user={user}
              isAdmin={isAdmin}
              onSignIn={ensureSignedIn}
              onNotify={notify}
            />
          )}

          {activeTab === 'holds' && (
            <div>
              <div className="page-header">
                <div>
                  <h1>Holds &amp; Reservations</h1>
                  <p className="page-subtitle">
                    Waitlisted books automatically move to Ready when a copy is returned.
                  </p>
                </div>
              </div>

              {!user ? (
                <div className="empty-state">
                  <div className="empty-icon"><Clock size={24} /></div>
                  <h3>Sign in to manage holds</h3>
                  <p>Reserve books that are currently checked out and claim them when they return.</p>
                  <button type="button" className="btn btn-primary" onClick={ensureSignedIn}>
                    Sign In
                  </button>
                </div>
              ) : (
                <div className="panel">
                  {reservations.length === 0 ? (
                    <div style={{ padding: '44px 20px', textAlign: 'center', color: 'var(--ink-secondary)' }}>
                      No hold requests yet. Place a hold on any out-of-stock book in the catalog.
                    </div>
                  ) : (
                    <div className="table-scroll">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Book</th>
                            {isAdmin && <th>Member</th>}
                            <th>Status</th>
                            <th>Requested</th>
                            <th style={{ textAlign: 'right' }}>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {reservations.map((r) => {
                            const reqDate = typeof r.createdAt?.toDate === 'function'
                              ? r.createdAt.toDate().toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
                              : '—';
                            return (
                              <tr key={r.id}>
                                <td>
                                  <div className="table-primary">{r.bookTitle}</div>
                                  <div className="table-secondary">{r.bookAuthor}</div>
                                </td>
                                {isAdmin && <td>{r.userName}</td>}
                                <td>
                                  <span
                                    className={`badge ${
                                      r.status === 'ready'
                                        ? 'badge-ok'
                                        : r.status === 'waiting'
                                          ? 'badge-warn'
                                          : 'badge-neutral'
                                    }`}
                                  >
                                    {r.status}
                                  </span>
                                </td>
                                <td>{reqDate}</td>
                                <td style={{ textAlign: 'right' }}>
                                  <div style={{ display: 'inline-flex', gap: 6 }}>
                                    {r.status === 'ready' && (
                                      <button
                                        type="button"
                                        className="btn btn-primary btn-sm"
                                        onClick={() => handleFulfillHold(r)}
                                      >
                                        Claim &amp; Borrow
                                      </button>
                                    )}
                                    {(r.status === 'waiting' || r.status === 'ready') && (
                                      <button
                                        type="button"
                                        className="btn btn-secondary btn-sm"
                                        onClick={() => handleCancelHold(r)}
                                      >
                                        Cancel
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
              )}
            </div>
          )}

          {activeTab === 'reading-list' && (
            <div>
              <div className="page-header">
                <div>
                  <h1>My Reading List</h1>
                  <p className="page-subtitle">Personal bookmarks and private reading notes.</p>
                </div>
              </div>

              {!user ? (
                <div className="empty-state">
                  <div className="empty-icon"><Bookmark size={24} /></div>
                  <h3>Save books for later</h3>
                  <p>Sign In to bookmark favorites and keep private notes across sessions.</p>
                  <button type="button" className="btn btn-primary" onClick={ensureSignedIn}>
                    Sign In
                  </button>
                </div>
              ) : readingList.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon"><Bookmark size={24} /></div>
                  <h3>Your shelf is empty</h3>
                  <p>Click the bookmark button on any catalog book to save it here.</p>
                  <button type="button" className="btn btn-secondary" onClick={() => navigateTo('catalog')}>
                    Explore Catalog
                  </button>
                </div>
              ) : (
                <div className="reading-list-grid">
                  {readingList.map((item) => (
                    <div key={item.id} className="reading-card">
                      <img src={item.bookCoverUrl || '/images/cover-fiction.jpg'} alt={item.bookTitle} />
                      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                          <div>
                            <div className="book-category-label" style={{ marginBottom: 2 }}>{item.bookCategory}</div>
                            <h3 style={{ fontSize: '1.05rem', lineHeight: 1.2 }}>{item.bookTitle}</h3>
                            <p className="table-secondary">{item.bookAuthor}</p>
                          </div>
                          <button
                            type="button"
                            className="close-icon-btn"
                            onClick={() => handleRemoveBookmark(item)}
                            aria-label="Remove bookmark"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                        <textarea
                          rows={2}
                          maxLength={500}
                          placeholder="Add a personal note…"
                          value={noteDrafts[item.id] ?? item.note ?? ''}
                          onChange={(e) =>
                            setNoteDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                          }
                          style={{
                            width: '100%',
                            fontSize: '0.82rem',
                            padding: '7px 10px',
                            borderRadius: 8,
                            border: '1px solid var(--border-light)',
                            resize: 'none',
                            background: 'var(--bg-subtle)',
                            color: 'var(--ink-primary)',
                          }}
                        />
                        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleSaveNote(item)}
                          >
                            Save Note
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'admin' && isStaff && (
            <AdminDeskView
              overview={adminOverview}
              loading={overviewLoading}
              isSuperAdmin={isAdmin}
              libraries={libraries}
              activeLibraryId={activeLibraryId}
              onSwitchLibrary={handleSwitchLibrary}
              onLibrariesChanged={refreshLibraries}
              onRefresh={refreshAdminOverview}
              onOpenAddBook={() => {
                setEditingBook(null);
                setShowBookModal(true);
              }}
              onOpenCsvImport={() => setShowCsvImport(true)}
              onVerifyPayment={handleVerifyPayment}
              onSaveSettings={handleSaveSettings}
              onNotify={notify}
            />
          )}

          {activeTab === 'pricing' && (
            <SaasLandingView
              language={language}
              user={user}
              onExploreCatalog={() => navigateTo('catalog')}
              onOpenAuth={ensureSignedIn}
              onOpenLegal={(sec) => setLegalSection(sec)}
              showToast={notify}
            />
          )}

          {activeTab === 'profile' && (
            <ProfileView
              user={user}
              profile={profile}
              privateProfile={privateProfile}
              coupon={coupon}
              activeLoansCount={stats.myActiveLoansCount}
              unpaidFines={stats.unpaidFines}
              maxActiveLoans={settings?.maxActiveLoans || 5}
              onSignIn={ensureSignedIn}
              onSaveProfile={handleSaveProfile}
              onOpenCart={() => setShowCart(true)}
              onNotify={notify}
            />
          )}

          <footer className="site-footer no-print">
            <span>© {new Date().getFullYear()} {settings?.payeeName || 'LibrisVault Library'}</span>
            <nav className="site-footer-links" aria-label="Library policies">
              <button type="button" onClick={() => setLegalSection('privacy')}>Privacy</button>
              <button type="button" onClick={() => setLegalSection('terms')}>Borrowing Terms</button>
              <button type="button" onClick={() => setLegalSection('refund')}>Refund Policy</button>
              <button type="button" onClick={() => setLegalSection('help')}>Help &amp; Support</button>
            </nav>
          </footer>
        </main>
      </div>

      {selectedBook && (
        <BookDetailDrawer
          book={selectedBook}
          user={user}
          isAdmin={isAdmin}
          isBookmarked={bookmarkMap.has(selectedBook.id)}
          isInCart={cartIdSet.has(selectedBook.id)}
          members={adminOverview?.members || []}
          onClose={() => setSelectedBook(null)}
          onBorrow={handleBorrow}
          onAddToCart={(b) => handleAddToCart(b)}
          onOpenCart={() => {
            setSelectedBook(null);
            setShowCart(true);
          }}
          onHold={handleHold}
          onToggleBookmark={(b) => handleToggleBookmark(b)}
          onEdit={(b) => {
            setEditingBook(b);
            setShowBookModal(true);
          }}
          onDelete={handleDeleteBook}
          onSignIn={ensureSignedIn}
          onNotify={notify}
        />
      )}

      {showBookModal && (
        <BookModal
          book={editingBook}
          onClose={() => {
            setShowBookModal(false);
            setEditingBook(null);
          }}
          onSave={handleSaveBook}
        />
      )}

      {showCsvImport && (
        <CsvImportModal
          onClose={() => setShowCsvImport(false)}
          onImport={handleBulkImport}
        />
      )}

      {activeReceipt && (
        <ReceiptModal
          receipt={activeReceipt}
          settings={settings}
          onClose={() => setActiveReceipt(null)}
          onPayFineUpi={(r) => {
            const firstItem = r.items?.[0];
            if (!firstItem?.loanId) return;
            setActiveReceipt(null);
            setUpiLoan({
              id: firstItem.loanId,
              bookTitle: firstItem.title,
              effectiveFine: r.fineAmount,
              fineAmount: r.fineAmount,
            });
          }}
        />
      )}

      {showScrollTop && (
        <button
          type="button"
          className="scroll-top-fab no-print"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Back to top"
          title="Back to top"
        >
          <ArrowUp size={18} />
        </button>
      )}

      {upiLoan && (
        <UpiPaymentModal
          loan={upiLoan}
          settings={settings}
          coupon={coupon}
          onClose={() => setUpiLoan(null)}
          onSubmitUtr={handleSubmitUtr}
          onRazorpaySuccess={(loan, amt, receipt) => {
            notify(`Razorpay payment of ₹${amt} verified for "${loan.bookTitle}"!`);
            if (receipt) setActiveReceipt(receipt);
            if (!auth.currentUser) refreshMemberState();
            if (isStaff) refreshAdminOverview();
          }}
          onCouponApplied={(res) => {
            if (res.coupon) setCoupon(res.coupon);
            if (res.paidInFull) {
              notify(`Paid in full with WELCOME10! Saved ₹${res.applied}.`);
            } else {
              notify(`Applied ₹${res.applied} WELCOME10 discount! ₹${res.remainingDue} remaining.`);
              setUpiLoan((prev) => (prev ? { ...prev, effectiveFine: res.remainingDue, fineAmount: res.remainingDue } : prev));
            }
            if (!auth.currentUser) refreshMemberState();
            if (isAdmin) refreshAdminOverview();
          }}
        />
      )}

      <CartDrawer
        open={showCart}
        items={cartItems}
        coupon={coupon}
        user={user}
        activeLoansCount={stats.myActiveLoansCount}
        maxActiveLoans={settings?.maxActiveLoans || 5}
        onClose={() => setShowCart(false)}
        onRemoveItem={handleRemoveFromCart}
        onClearCart={handleClearCart}
        onCheckout={handleCartCheckout}
        onSignIn={() => {
          setShowCart(false);
          setReopenCartAfterAuth(true);
          setShowAuthModal(true);
        }}
      />

      {showAuthModal && (
        <AuthModal
          onClose={() => {
            setShowAuthModal(false);
            setReopenCartAfterAuth(false);
          }}
          onEmailAuth={handleEmailAuth}
          onGoogleAuth={handleGoogleAuth}
        />
      )}

      {legalSection && (
        <LegalModal
          section={legalSection}
          onClose={() => setLegalSection(null)}
          payeeName={settings?.payeeName}
          supportEmail={settings?.supportEmail}
          finePerDay={settings?.finePerDay}
          loanDurationDays={settings?.loanDurationDays}
          maxActiveLoans={settings?.maxActiveLoans}
        />
      )}

      {isOffline && (
        <div className="offline-banner" role="status" aria-live="polite">
          You appear to be offline — changes will resume when your connection returns.
        </div>
      )}

      <div className="toast-container" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.type === 'error' ? 'error' : ''}`}>
            {t.type === 'error' ? <AlertCircle size={17} /> : <CheckCircle2 size={17} color="#d9a75c" />}
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
