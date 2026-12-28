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
  ThemeProvider,
  CssBaseline,
  Box,
  Drawer,
  AppBar,
  Toolbar,
  Typography,
  Button,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Badge,
  Avatar,
  Chip,
  Paper,
  Card,
  CardContent,
  Stack,
  TextField,
  MenuItem,
  InputAdornment,
  ToggleButtonGroup,
  ToggleButton,
  Table,
  TableContainer,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  Skeleton,
  Divider,
  Fab,
  Alert,
  Link,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  useMediaQuery,
} from '@mui/material';
import MenuBookIcon from '@mui/icons-material/MenuBook';
import BookmarksOutlinedIcon from '@mui/icons-material/BookmarksOutlined';
import BookmarkBorderIcon from '@mui/icons-material/BookmarkBorder';
import BookmarkIcon from '@mui/icons-material/Bookmark';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import QrCodeScannerIcon from '@mui/icons-material/QrCodeScanner';
import SearchIcon from '@mui/icons-material/Search';
import AddIcon from '@mui/icons-material/Add';
import LogoutIcon from '@mui/icons-material/Logout';
import MenuIcon from '@mui/icons-material/Menu';
import CloseIcon from '@mui/icons-material/Close';
import GridViewIcon from '@mui/icons-material/GridView';
import ViewListIcon from '@mui/icons-material/ViewList';
import StarIcon from '@mui/icons-material/Star';
import PersonOutlineIcon from '@mui/icons-material/PersonOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import MeetingRoomOutlinedIcon from '@mui/icons-material/MeetingRoomOutlined';
import PublicIcon from '@mui/icons-material/Public';
import LightbulbOutlinedIcon from '@mui/icons-material/LightbulbOutlined';
import DarkModeOutlinedIcon from '@mui/icons-material/DarkModeOutlined';
import LightModeOutlinedIcon from '@mui/icons-material/LightModeOutlined';
import ShoppingBagOutlinedIcon from '@mui/icons-material/ShoppingBagOutlined';
import CheckIcon from '@mui/icons-material/Check';
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import { createLibrisTheme } from './theme';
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
import CookieBanner from './components/CookieBanner';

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

const VALID_TABS = new Set([
  'catalog', 'kiosk', 'loans', 'holds', 'rooms', 'digital',
  'requests', 'reading-list', 'admin', 'pricing', 'profile',
]);

function readTabFromHash() {
  try {
    const raw = (window.location.hash || '').replace(/^#\/?/, '').trim();
    return VALID_TABS.has(raw) ? raw : 'catalog';
  } catch {
    return 'catalog';
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState(readTabFromHash);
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
  const muiTheme = useMemo(() => createLibrisTheme(theme), [theme]);
  const isDesktop = useMediaQuery('(min-width:960px)');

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

  const [deleteBookTarget, setDeleteBookTarget] = useState(null);

  function handleDeleteBook(book) {
    setDeleteBookTarget(book);
  }

  async function confirmDeleteBook() {
    if (!deleteBookTarget) return;
    const book = deleteBookTarget;
    setDeleteBookTarget(null);
    try {
      await api.deleteBook(book.id);
      setSelectedBook(null);
      notify(`Deleted "${book.title}"`);
      if (isStaff) refreshAdminOverview();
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
      const res = await api.renewLoan(loan.id);
      if (res?.newDueDate) {
        setLoans((prev) =>
          prev.map((l) =>
            l.id === loan.id
              ? { ...l, dueDate: res.newDueDate, renewCount: res.renewCount ?? Number(l.renewCount || 0) + 1, status: 'issued' }
              : l
          )
        );
      }
      const dueLabel = res?.newDueDate
        ? new Date(res.newDueDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
        : '';
      notify(
        dueLabel
          ? `Renewed "${loan.bookTitle}" until ${dueLabel} (${res.renewCount}/2).`
          : `Renewed "${loan.bookTitle}" for 7 more days.`
      );
      syncAfterMutation();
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

  useEffect(() => {
    const onHashChange = () => {
      const next = readTabFromHash();
      setActiveTab(next);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  function navigateTo(tab) {
    const target = VALID_TABS.has(tab) ? tab : 'catalog';
    setActiveTab(target);
    setMobileMenuOpen(false);
    try {
      const nextHash = `#${target}`;
      if (window.location.hash !== nextHash) {
        window.history.pushState(null, '', nextHash);
      }
    } catch {
      // ignore history errors
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  const pendingPayCount = adminOverview?.metrics?.pendingPaymentsCount || 0;
  const activeLib = libraries.find((l) => l.id === activeLibraryId);

  const libraryNav = [
    { id: 'catalog', label: 'Catalog', icon: MenuBookIcon },
    { id: 'kiosk', label: 'Check-In / Out', icon: QrCodeScannerIcon },
    {
      id: 'loans',
      label: isAdmin ? 'Loans & Fines' : 'My Loans',
      icon: BookmarksOutlinedIcon,
      badge: stats.overdueCount > 0 ? stats.overdueCount : null,
      badgeColor: 'error',
    },
    {
      id: 'holds',
      label: 'Holds Queue',
      icon: AccessTimeIcon,
      badge: stats.readyHolds > 0 ? `${stats.readyHolds} ready` : stats.activeHolds > 0 ? stats.activeHolds : null,
      badgeColor: stats.readyHolds > 0 ? 'success' : 'default',
    },
    { id: 'rooms', label: 'Study Rooms', icon: MeetingRoomOutlinedIcon },
    { id: 'digital', label: 'Digital Vault', icon: PublicIcon },
    { id: 'requests', label: 'Book Requests', icon: LightbulbOutlinedIcon },
    {
      id: 'reading-list',
      label: 'Reading List',
      icon: BookmarkBorderIcon,
      badge: readingList.length > 0 ? readingList.length : null,
      badgeColor: 'default',
    },
  ];

  const DRAWER_WIDTH = 256;

  const drawerContent = (
    <Box
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        bgcolor: theme === 'dark' ? '#0d1411' : '#163529',
        color: '#f4f1ea',
      }}
    >
      <Stack direction="row" spacing={1.5} sx={{alignItems: 'center', px: 2.25, py: 2.25}}>
        <Box
          sx={{
            width: 38,
            height: 38,
            borderRadius: 2.25,
            bgcolor: 'rgba(217, 167, 92, 0.2)',
            border: '1px solid rgba(217, 167, 92, 0.4)',
            color: '#f3d49c',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <MenuBookIcon fontSize="small" />
        </Box>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography variant="subtitle1" noWrap sx={{ fontFamily: "'Fraunces', Georgia, serif", fontWeight: 600, fontSize: '0.95rem', color: '#fff', lineHeight: 1.2 }}>
            {activeLib?.name || 'LibrisVault'}
          </Typography>
          <Typography variant="caption" sx={{ color: 'rgba(244,241,234,0.68)' }}>
            {activeLib?.institutionType || 'College'} Library
          </Typography>
        </Box>
        {!isDesktop && (
          <IconButton
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            size="small"
            sx={{ color: 'rgba(244,241,234,0.8)', '&:hover': { color: '#fff', bgcolor: 'rgba(255,255,255,0.1)' } }}
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        )}
      </Stack>

      {libraries.length > 1 && (
        <Box sx={{ px: 2, pb: 1.25 }}>
          <TextField
            select
            size="small"
            fullWidth
            value={activeLibraryId}
            onChange={(e) => handleSwitchLibrary(e.target.value)}
            aria-label="Switch active library"
            sx={{
              '& .MuiOutlinedInput-root': {
                color: '#fff',
                fontSize: '0.8rem',
                bgcolor: 'rgba(255,255,255,0.08)',
                '& fieldset': { borderColor: 'rgba(255,255,255,0.18)' },
              },
              '& .MuiSvgIcon-root': { color: '#fff' },
            }}
          >
            {libraries.map((lib) => (
              <MenuItem key={lib.id} value={lib.id}>
                {lib.name} ({lib.code})
              </MenuItem>
            ))}
          </TextField>
        </Box>
      )}

      <Divider sx={{ borderColor: 'rgba(255,255,255,0.1)' }} />

      <Box sx={{ flex: 1, overflowY: 'auto', px: 1.25, py: 1.5 }}>
        <Typography variant="overline" sx={{ px: 1.5, color: 'rgba(244,241,234,0.52)', fontWeight: 700, fontSize: '0.68rem', letterSpacing: '0.08em' }}>
          Library
        </Typography>
        <List dense disablePadding sx={{ mt: 0.5, mb: 2 }}>
          {libraryNav.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <ListItemButton
                key={item.id}
                selected={active}
                onClick={() => navigateTo(item.id)}
                sx={{
                  borderRadius: 2.25,
                  mb: 0.35,
                  color: active ? '#ffffff' : 'rgba(244,241,234,0.78)',
                  bgcolor: active ? 'rgba(217, 167, 92, 0.22) !important' : 'transparent',
                  '&:hover': { bgcolor: 'rgba(255,255,255,0.08)' },
                }}
              >
                <ListItemIcon sx={{ minWidth: 34, color: active ? '#f3d49c' : 'rgba(244,241,234,0.68)' }}>
                  <Icon fontSize="small" />
                </ListItemIcon>
                <ListItemText primary={item.label} primaryTypographyProps={{ fontSize: '0.86rem', fontWeight: active ? 600 : 500 }} />
                {item.badge && (
                  <Chip
                    label={item.badge}
                    size="small"
                    color={item.badgeColor === 'default' ? undefined : item.badgeColor}
                    sx={{
                      height: 20,
                      fontSize: '0.68rem',
                      bgcolor: item.badgeColor === 'default' ? 'rgba(255,255,255,0.14)' : undefined,
                      color: item.badgeColor === 'default' ? '#fff' : undefined,
                    }}
                  />
                )}
              </ListItemButton>
            );
          })}
        </List>

        {isStaff && (
          <>
            <Typography variant="overline" sx={{ px: 1.5, color: 'rgba(244,241,234,0.52)', fontWeight: 700, fontSize: '0.68rem', letterSpacing: '0.08em' }}>
              Administration
            </Typography>
            <List dense disablePadding sx={{ mt: 0.5, mb: 2 }}>
              <ListItemButton
                selected={activeTab === 'admin'}
                onClick={() => { navigateTo('admin'); refreshAdminOverview(); }}
                sx={{
                  borderRadius: 2.25,
                  color: activeTab === 'admin' ? '#ffffff' : 'rgba(244,241,234,0.78)',
                  bgcolor: activeTab === 'admin' ? 'rgba(217, 167, 92, 0.22) !important' : 'transparent',
                  '&:hover': { bgcolor: 'rgba(255,255,255,0.08)' },
                }}
              >
                <ListItemIcon sx={{ minWidth: 34, color: activeTab === 'admin' ? '#f3d49c' : 'rgba(244,241,234,0.68)' }}>
                  <DashboardOutlinedIcon fontSize="small" />
                </ListItemIcon>
                <ListItemText primary="Overview & UPI" primaryTypographyProps={{ fontSize: '0.86rem', fontWeight: activeTab === 'admin' ? 600 : 500 }} />
                {pendingPayCount > 0 && <Chip label={pendingPayCount} size="small" color="secondary" sx={{ height: 20, fontSize: '0.68rem' }} />}
              </ListItemButton>
            </List>
          </>
        )}

        <Typography variant="overline" sx={{ px: 1.5, color: 'rgba(244,241,234,0.52)', fontWeight: 700, fontSize: '0.68rem', letterSpacing: '0.08em' }}>
          Account
        </Typography>
        <List dense disablePadding sx={{ mt: 0.5 }}>
          <ListItemButton
            selected={activeTab === 'profile'}
            onClick={() => navigateTo('profile')}
            sx={{
              borderRadius: 2.25,
              mb: 0.35,
              color: activeTab === 'profile' ? '#ffffff' : 'rgba(244,241,234,0.78)',
              bgcolor: activeTab === 'profile' ? 'rgba(217, 167, 92, 0.22) !important' : 'transparent',
              '&:hover': { bgcolor: 'rgba(255,255,255,0.08)' },
            }}
          >
            <ListItemIcon sx={{ minWidth: 34, color: activeTab === 'profile' ? '#f3d49c' : 'rgba(244,241,234,0.68)' }}>
              <PersonOutlineIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText primary="QR Library Card" primaryTypographyProps={{ fontSize: '0.86rem', fontWeight: activeTab === 'profile' ? 600 : 500 }} />
          </ListItemButton>
          <ListItemButton
            selected={activeTab === 'pricing'}
            onClick={() => navigateTo('pricing')}
            sx={{
              borderRadius: 2.25,
              color: activeTab === 'pricing' ? '#ffffff' : 'rgba(244,241,234,0.78)',
              bgcolor: activeTab === 'pricing' ? 'rgba(217, 167, 92, 0.22) !important' : 'transparent',
              '&:hover': { bgcolor: 'rgba(255,255,255,0.08)' },
            }}
          >
            <ListItemIcon sx={{ minWidth: 34, color: activeTab === 'pricing' ? '#f3d49c' : 'rgba(244,241,234,0.68)' }}>
              <AutoAwesomeIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText primary="Plans & Licensing" primaryTypographyProps={{ fontSize: '0.86rem', fontWeight: activeTab === 'pricing' ? 600 : 500 }} />
          </ListItemButton>
        </List>
      </Box>

      <Divider sx={{ borderColor: 'rgba(255,255,255,0.1)' }} />
      <Box sx={{ p: 1.75 }}>
        {user ? (
          <Stack direction="row" spacing={1.25} sx={{alignItems: 'center'}}>
            <Avatar src={user.photoURL || undefined} sx={{ width: 34, height: 34, bgcolor: '#b47b2b', fontSize: '0.85rem' }}>
              {(profile?.displayName || user.displayName || 'R')[0].toUpperCase()}
            </Avatar>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="body2" noWrap sx={{ fontWeight: 600, color: '#fff', fontSize: '0.82rem' }}>
                {profile?.displayName || user.displayName}
              </Typography>
              <Typography variant="caption" sx={{ color: 'rgba(244,241,234,0.65)', fontSize: '0.7rem' }}>
                {isAdmin ? 'Admin' : userRole === 'librarian' ? 'Librarian' : 'Student'}
              </Typography>
            </Box>
            <IconButton onClick={handleSignOut} aria-label="Sign out" size="small" sx={{ color: 'rgba(244,241,234,0.75)', '&:hover': { color: '#fff' } }}>
              <LogoutIcon fontSize="small" />
            </IconButton>
          </Stack>
        ) : (
          <Typography variant="caption" sx={{ display: 'block', textAlign: 'center', color: 'rgba(244,241,234,0.68)', py: 0.25 }}>
            {isHi ? 'नए सदस्यों को ₹10 WELCOME10 छूट' : 'New members get ₹10 off · WELCOME10'}
          </Typography>
        )}
      </Box>
    </Box>
  );

  return (
    <ThemeProvider theme={muiTheme}>
      <CssBaseline />
      <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
        <Drawer
          className="no-print"
          variant={isDesktop ? 'permanent' : 'temporary'}
          open={isDesktop ? true : mobileMenuOpen}
          onClose={() => setMobileMenuOpen(false)}
          sx={{
            width: isDesktop ? DRAWER_WIDTH : 0,
            flexShrink: 0,
            '& .MuiDrawer-paper': {
              width: DRAWER_WIDTH,
              boxSizing: 'border-box',
              borderRight: 'none',
            },
          }}
        >
          {drawerContent}
        </Drawer>

        <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <AppBar position="sticky" elevation={0} className="no-print">
            <Toolbar sx={{ gap: { xs: 1, sm: 1.5 }, minHeight: { xs: 58, sm: 64 }, flexWrap: { xs: 'wrap', sm: 'nowrap' }, py: { xs: 1, sm: 0 } }}>
              {!isDesktop && (
                <IconButton edge="start" onClick={() => setMobileMenuOpen((o) => !o)} aria-label="Toggle menu">
                  {mobileMenuOpen ? <CloseIcon /> : <MenuIcon />}
                </IconButton>
              )}

              <Box sx={{ flex: 1, display: { xs: 'block', sm: 'none' } }} />

              <TextField
                id="global-search"
                size="small"
                placeholder={isHi ? 'किताब, लेखक या ISBN खोजें…' : 'Search books, author, ISBN…'}
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (activeTab !== 'catalog') navigateTo('catalog');
                }}
                sx={{
                  order: { xs: 3, sm: 0 },
                  width: { xs: '100%', sm: 'auto' },
                  flex: { xs: '0 0 100%', sm: 1 },
                  maxWidth: { sm: 460 },
                }}
                slotProps={{
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <SearchIcon fontSize="small" color="action" />
                      </InputAdornment>
                    ),
                    endAdornment: searchQuery ? (
                      <InputAdornment position="end">
                        <IconButton
                          size="small"
                          aria-label="Clear search"
                          onClick={() => setSearchQuery('')}
                          edge="end"
                        >
                          <CloseIcon fontSize="small" />
                        </IconButton>
                      </InputAdornment>
                    ) : (
                      <InputAdornment position="end">
                        <Chip label="/" size="small" variant="outlined" sx={{ height: 20, fontSize: '0.68rem', display: { xs: 'none', sm: 'inline-flex' } }} />
                      </InputAdornment>
                    ),
                  },
                }}
              />

              <Box sx={{ flex: 1, display: { xs: 'none', sm: 'block' } }} />

              <Stack direction="row" spacing={1} sx={{alignItems: 'center'}}>
                <Button
                  size="small"
                  variant="outlined"
                  onClick={() => {
                    const next = lang === 'hi' ? 'en' : 'hi';
                    setLang(next);
                    try { localStorage.setItem('lv_lang', next); } catch {}
                  }}
                  aria-label="Switch language between English and Hindi"
                  sx={{ minWidth: 42, px: 1, py: 0.6, fontSize: '0.76rem', color: 'text.primary', borderColor: 'divider' }}
                >
                  {isHi ? 'EN' : 'हिं'}
                </Button>

                <IconButton
                  onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                  aria-label="Toggle reading theme"
                  size="small"
                  sx={{ border: 1, borderColor: 'divider', borderRadius: 2.5, p: 0.85 }}
                >
                  {theme === 'dark' ? <LightModeOutlinedIcon fontSize="small" /> : <DarkModeOutlinedIcon fontSize="small" />}
                </IconButton>

                {user && <NotificationsBell notifications={notifications} onSelect={(tab) => navigateTo(tab)} />}

                <IconButton
                  onClick={() => setShowCart(true)}
                  aria-label="Open library cart"
                  size="small"
                  sx={{ border: 1, borderColor: 'divider', borderRadius: 2.5, p: 0.85 }}
                >
                  <Badge badgeContent={cartItems.length} color="secondary">
                    <ShoppingBagOutlinedIcon fontSize="small" />
                  </Badge>
                </IconButton>

                {isStaff && (
                  <Button
                    variant="contained"
                    size="small"
                    startIcon={<AddIcon />}
                    onClick={() => { setEditingBook(null); setShowBookModal(true); }}
                    sx={{ display: { xs: 'none', sm: 'inline-flex' } }}
                  >
                    {isHi ? 'किताब जोड़ें' : 'Add Book'}
                  </Button>
                )}

                {!user && authReady && (
                  <Button variant="contained" size="small" onClick={ensureSignedIn}>
                    {isHi ? 'साइन इन' : 'Sign In'}
                  </Button>
                )}
              </Stack>
            </Toolbar>
          </AppBar>

          <Box component="main" sx={{ flex: 1, p: { xs: 2, sm: 3, lg: 3.5 }, maxWidth: 1400, width: '100%', mx: 'auto' }}>
            {activeTab === 'catalog' && (
              <Stack spacing={3}>
                <Paper
                  elevation={0}
                  sx={{
                    position: 'relative',
                    overflow: 'hidden',
                    borderRadius: 4,
                    minHeight: { xs: 290, md: 320 },
                    display: 'flex',
                    alignItems: 'center',
                    color: '#fff',
                  }}
                >
                  <Box
                    component="img"
                    src="/images/hero-library.jpg"
                    alt="Sunlit modern reading room"
                    sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                  <Box
                    sx={{
                      position: 'absolute',
                      inset: 0,
                      background: 'linear-gradient(105deg, rgba(16,42,32,0.94) 0%, rgba(22,53,41,0.84) 55%, rgba(22,53,41,0.48) 100%)',
                    }}
                  />
                  <Box sx={{ position: 'relative', p: { xs: 3, md: 4.5 }, maxWidth: 680 }}>
                    <Chip
                      label={
                        isHi
                          ? `संस्थान डिजिटल लाइब्रेरी · ${Number(stats.totalTitles || 4761).toLocaleString('en-IN')} HD किताबें`
                          : `Institutional Library Portal · ${Number(stats.totalTitles || 4761).toLocaleString('en-IN')} HD Volumes`
                      }
                      size="small"
                      sx={{
                        mb: 1.75,
                        bgcolor: 'rgba(217,167,92,0.2)',
                        color: '#f3d49c',
                        border: '1px solid rgba(217,167,92,0.4)',
                      }}
                    />
                    <Typography variant="h1" sx={{ fontSize: { xs: '1.75rem', md: '2.55rem' }, lineHeight: 1.15, color: '#fff', mb: 1.5 }}>
                      {isHi
                        ? 'स्कूल और कॉलेज लाइब्रेरी के लिए आधुनिक डिजिटल व्यवस्था।'
                        : 'Quiet order for every shelf, loan, and reader.'}
                    </Typography>
                    <Typography variant="body1" sx={{ color: 'rgba(255,255,255,0.86)', mb: 2.5, maxWidth: 560, lineHeight: 1.55 }}>
                      {isHi
                        ? 'सेल्फ-सर्विस कियोस्क से किताबें इश्यू/रिटर्न करें, स्टडी रूम बुक करें और Razorpay या UPI से जुर्माना जमा करें।'
                        : 'Browse curated academic & general collections, check books in and out at the self-service kiosk, reserve study pods, and settle dues via Razorpay or UPI.'}
                    </Typography>

                    <Stack direction="row" spacing={1.25} useFlexGap sx={{flexWrap: 'wrap', mb: 3}}>
                      <Button variant="contained" color="secondary" startIcon={<QrCodeScannerIcon />} onClick={() => navigateTo('kiosk')}>
                        {isHi ? 'कियोस्क खोलें' : 'Check-In / Out Kiosk'}
                      </Button>
                      <Button
                        variant="outlined"
                        startIcon={<MeetingRoomOutlinedIcon />}
                        onClick={() => navigateTo('rooms')}
                        sx={{ color: '#fff', borderColor: 'rgba(255,255,255,0.35)', '&:hover': { borderColor: '#fff', bgcolor: 'rgba(255,255,255,0.1)' } }}
                      >
                        {isHi ? 'स्टडी रूम' : 'Study Rooms'}
                      </Button>
                      {cartItems.length > 0 && (
                        <Button
                          variant="outlined"
                          startIcon={<ShoppingBagOutlinedIcon />}
                          onClick={() => setShowCart(true)}
                          sx={{ color: '#fff', borderColor: 'rgba(255,255,255,0.35)', '&:hover': { borderColor: '#fff', bgcolor: 'rgba(255,255,255,0.1)' } }}
                        >
                          {isHi ? 'बुक बैग' : 'Borrow Bag'} ({cartItems.length})
                        </Button>
                      )}
                    </Stack>

                    <Box
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(4, auto)' },
                        gap: { xs: 2, sm: 4 },
                        width: { xs: '100%', sm: 'fit-content' },
                      }}
                    >
                      {[
                        { val: Number(stats.totalTitles || 0).toLocaleString('en-IN'), lbl: 'Titles' },
                        { val: Number(stats.availableCopies || 0).toLocaleString('en-IN'), lbl: 'Available' },
                        { val: '5', lbl: 'Study Pods' },
                        { val: '8+', lbl: 'E-Archives' },
                      ].map((s) => (
                        <Box key={s.lbl}>
                          <Typography variant="h5" sx={{ color: '#f3d49c', fontWeight: 700, fontFamily: "'Fraunces', Georgia, serif" }}>
                            {s.val}
                          </Typography>
                          <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.72)' }}>
                            {s.lbl}
                          </Typography>
                        </Box>
                      ))}
                    </Box>
                  </Box>
                </Paper>

                <Stack direction={{ xs: 'column', lg: 'row' }} spacing={1.5} sx={{ justifyContent: 'space-between', alignItems: { lg: 'center' } }}>
                  <Stack
                    direction="row"
                    spacing={0.75}
                    role="tablist"
                    aria-label="Filter by category"
                    sx={{
                      flexWrap: 'nowrap',
                      overflowX: 'auto',
                      pb: { xs: 0.5, lg: 0 },
                      '&::-webkit-scrollbar': { display: 'none' },
                      scrollbarWidth: 'none',
                    }}
                  >
                    {CATEGORIES.map((cat) => (
                      <Chip
                        key={cat}
                        label={cat}
                        color={categoryFilter === cat ? 'primary' : 'default'}
                        variant={categoryFilter === cat ? 'filled' : 'outlined'}
                        onClick={() => setCategoryFilter(cat)}
                        sx={{ flexShrink: 0 }}
                      />
                    ))}
                  </Stack>

                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: { xs: 'wrap', sm: 'nowrap' }, flexShrink: 0 }}>
                    <TextField
                      select
                      size="small"
                      value={availabilityFilter}
                      onChange={(e) => setAvailabilityFilter(e.target.value)}
                      sx={{ minWidth: 132 }}
                      slotProps={{ htmlInput: { 'aria-label': 'Availability filter' } }}
                    >
                      <MenuItem value="all">All Status</MenuItem>
                      <MenuItem value="available">Available Now</MenuItem>
                      <MenuItem value="out">Checked Out</MenuItem>
                    </TextField>

                    <TextField
                      select
                      size="small"
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value)}
                      sx={{ minWidth: 142 }}
                      slotProps={{ htmlInput: { 'aria-label': 'Sort books' } }}
                    >
                      <MenuItem value="title">Title (A–Z)</MenuItem>
                      <MenuItem value="popular">Most Borrowed</MenuItem>
                      <MenuItem value="rating">Highest Rated</MenuItem>
                      <MenuItem value="available">Most Available</MenuItem>
                    </TextField>

                    <ToggleButtonGroup
                      size="small"
                      exclusive
                      value={viewMode}
                      onChange={(_e, next) => { if (next) setViewMode(next); }}
                      aria-label="Catalog layout"
                      sx={{ flexShrink: 0 }}
                    >
                      <ToggleButton value="grid" aria-label="Grid view"><GridViewIcon fontSize="small" /></ToggleButton>
                      <ToggleButton value="table" aria-label="Table view"><ViewListIcon fontSize="small" /></ToggleButton>
                    </ToggleButtonGroup>
                  </Stack>
                </Stack>

                {catalogLoading ? (
                  <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(225px, 1fr))', gap: 2.5 }}>
                    {Array.from({ length: 8 }).map((_, i) => (
                      <Skeleton key={i} variant="rounded" height={320} />
                    ))}
                  </Box>
                ) : filteredBooks.length === 0 ? (
                  <Paper variant="outlined" sx={{ p: 6, textAlign: 'center', borderRadius: 4 }}>
                    <SearchIcon color="primary" sx={{ fontSize: 40, mb: 1 }} />
                    <Typography variant="h5" sx={{ mb: 0.75 }}>No matching books found</Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
                      Try clearing your search or suggest this book for acquisition.
                    </Typography>
                    <Stack direction="row" spacing={1.25} sx={{justifyContent: 'center', flexWrap: 'wrap'}}>
                      <Button variant="outlined" onClick={() => { setSearchQuery(''); setCategoryFilter('All'); setAvailabilityFilter('all'); }}>
                        Reset Filters
                      </Button>
                      <Button variant="contained" onClick={() => navigateTo('requests')}>
                        Request This Book
                      </Button>
                    </Stack>
                  </Paper>
                ) : (
                  <>
                    <Stack direction="row" spacing={1.5} sx={{alignItems: 'center', flexWrap: 'wrap'}}>
                      <Typography variant="body2" color="text.secondary">
                        <Box component="strong" sx={{ color: 'text.primary' }}>{filteredBooks.length.toLocaleString('en-IN')}</Box>{' '}
                        {filteredBooks.length === 1 ? 'title' : 'titles'}
                        {categoryFilter !== 'All' ? ` in ${categoryFilter}` : ''}
                        {searchQuery.trim() ? ` matching “${searchQuery.trim()}”` : ''}
                      </Typography>
                      {(searchQuery.trim() || categoryFilter !== 'All' || availabilityFilter !== 'all') && (
                        <Chip
                          size="small"
                          label="Clear filters"
                          onDelete={() => { setSearchQuery(''); setCategoryFilter('All'); setAvailabilityFilter('all'); }}
                          onClick={() => { setSearchQuery(''); setCategoryFilter('All'); setAvailabilityFilter('all'); }}
                        />
                      )}
                    </Stack>

                    {viewMode === 'grid' ? (
                      <>
                        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(225px, 1fr))', gap: 2.5 }}>
                          {visibleBooks.map((book) => {
                            const saved = bookmarkMap.has(book.id);
                            const inCart = cartIdSet.has(book.id);
                            const available = Number(book.availableCopies || 0) > 0;
                            return (
                              <Card
                                key={book.id}
                                variant="outlined"
                                onClick={() => setSelectedBook(book)}
                                sx={{
                                  cursor: 'pointer',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  overflow: 'hidden',
                                  transition: 'transform 160ms ease, box-shadow 160ms ease',
                                  '&:hover': { transform: 'translateY(-3px)', boxShadow: 4 },
                                }}
                              >
                                <Box sx={{ position: 'relative', aspectRatio: '4 / 4.2', overflow: 'hidden', bgcolor: 'action.hover' }}>
                                  <BookCover src={book.coverUrl} alt={book.title} category={book.category} size="md" variant="stage" />
                                  <Box sx={{ position: 'absolute', inset: 0, zIndex: 3, pointerEvents: 'none', background: 'linear-gradient(180deg, rgba(16,24,20,0.22) 0%, transparent 32%)' }} />
                                  <Stack direction="row" sx={{justifyContent: 'space-between', alignItems: 'center', position: 'absolute', zIndex: 4, top: 10, left: 10, right: 10}}>
                                    <Chip label={book.shelfLocation} size="small" sx={{ height: 22, fontSize: '0.68rem', bgcolor: 'rgba(255,255,255,0.92)', color: '#1b2621' }} />
                                    <IconButton
                                      size="small"
                                      onClick={(e) => handleToggleBookmark(book, e)}
                                      aria-label={saved ? 'Remove bookmark' : 'Save bookmark'}
                                      sx={{
                                        bgcolor: saved ? 'secondary.main' : 'rgba(255,255,255,0.9)',
                                        color: saved ? '#fff' : '#1b2621',
                                        '&:hover': { bgcolor: saved ? 'secondary.dark' : '#fff' },
                                      }}
                                    >
                                      {saved ? <BookmarkIcon sx={{ fontSize: 16 }} /> : <BookmarkBorderIcon sx={{ fontSize: 16 }} />}
                                    </IconButton>
                                  </Stack>
                                </Box>

                                <CardContent sx={{ p: 2, flex: 1, display: 'flex', flexDirection: 'column' }}>
                                  <Typography variant="overline" color="secondary" sx={{ fontWeight: 700, fontSize: '0.65rem', lineHeight: 1.2, letterSpacing: '0.07em' }}>
                                    {book.category}
                                  </Typography>
                                  <Typography
                                    variant="subtitle1"
                                    sx={{
                                      fontFamily: "'Fraunces', Georgia, serif",
                                      fontWeight: 600,
                                      fontSize: '1.02rem',
                                      lineHeight: 1.28,
                                      mt: 0.4,
                                      display: '-webkit-box',
                                      WebkitLineClamp: 2,
                                      WebkitBoxOrient: 'vertical',
                                      overflow: 'hidden',
                                    }}
                                  >
                                    {book.title}
                                  </Typography>
                                  <Typography variant="caption" color="text.secondary" noWrap sx={{ mt: 0.25, mb: 1.5, display: 'block' }}>
                                    {book.author}
                                  </Typography>

                                  <Box sx={{ mt: 'auto' }}>
                                    <Divider sx={{ mb: 1 }} />
                                    <Stack direction="row" sx={{justifyContent: 'space-between', alignItems: 'center', mb: 1.25}}>
                                      <Typography variant="caption" color={available ? 'success.main' : 'error.main'} sx={{ fontWeight: 700 }}>
                                        ● {available ? `${book.availableCopies} left` : 'Out of stock'}
                                      </Typography>
                                      <Stack direction="row" spacing={0.35} sx={{alignItems: 'center'}}>
                                        <StarIcon sx={{ fontSize: 14, color: 'secondary.main' }} />
                                        <Typography variant="caption" sx={{ fontWeight: 700 }}>{Number(book.rating || 4.5).toFixed(1)}</Typography>
                                      </Stack>
                                    </Stack>

                                    <Stack direction="row" spacing={1} sx={{justifyContent: 'space-between', alignItems: 'center'}}>
                                      {available ? (
                                        <Button
                                          size="small"
                                          fullWidth
                                          variant={inCart ? 'contained' : 'outlined'}
                                          color={inCart ? 'secondary' : 'primary'}
                                          startIcon={inCart ? <CheckIcon fontSize="small" /> : <ShoppingBagOutlinedIcon fontSize="small" />}
                                          onClick={(e) => handleAddToCart(book, e)}
                                          sx={{ py: 0.55, fontSize: '0.76rem' }}
                                        >
                                          {inCart ? 'In Bag' : 'Add to Bag'}
                                        </Button>
                                      ) : (
                                        <Button
                                          size="small"
                                          fullWidth
                                          variant="outlined"
                                          color="secondary"
                                          startIcon={<AccessTimeIcon fontSize="small" />}
                                          onClick={(e) => { e.stopPropagation(); handleHold(book); }}
                                          sx={{ py: 0.55, fontSize: '0.76rem' }}
                                        >
                                          Place Hold
                                        </Button>
                                      )}
                                    </Stack>
                                  </Box>
                                </CardContent>
                              </Card>
                            );
                          })}
                        </Box>

                        <Stack  spacing={1.25} sx={{alignItems: 'center', pt: 2}}>
                          <Typography variant="caption" color="text.secondary">
                            Showing {visibleBooks.length.toLocaleString('en-IN')} of {filteredBooks.length.toLocaleString('en-IN')} books
                          </Typography>
                          {visibleBooks.length < filteredBooks.length && (
                            <Button variant="outlined" onClick={() => setVisibleCount((c) => c + 24)}>
                              Load More ({(filteredBooks.length - visibleBooks.length).toLocaleString('en-IN')} remaining)
                            </Button>
                          )}
                        </Stack>
                      </>
                    ) : (
                      <>
                        <TableContainer component={Paper} variant="outlined">
                          <Table size="small">
                            <TableHead>
                              <TableRow>
                                <TableCell>Title &amp; Author</TableCell>
                                <TableCell>Category</TableCell>
                                <TableCell>ISBN</TableCell>
                                <TableCell>Shelf</TableCell>
                                <TableCell>Copies</TableCell>
                                <TableCell>Rating</TableCell>
                                <TableCell align="right">Action</TableCell>
                              </TableRow>
                            </TableHead>
                            <TableBody>
                              {visibleBooks.map((book) => {
                                const available = Number(book.availableCopies || 0) > 0;
                                return (
                                  <TableRow key={book.id} hover onClick={() => setSelectedBook(book)} sx={{ cursor: 'pointer' }}>
                                    <TableCell>
                                      <Stack direction="row" spacing={1.5} sx={{alignItems: 'center'}}>
                                        <Box sx={{ position: 'relative', width: 34, height: 46, borderRadius: 1, overflow: 'hidden', flexShrink: 0, bgcolor: 'action.hover' }}>
                                          <BookCover src={book.coverUrl} alt={book.title} category={book.category} size="xs" variant="thumb" />
                                        </Box>
                                        <Box>
                                          <Typography variant="body2" sx={{ fontWeight: 700 }}>{book.title}</Typography>
                                          <Typography variant="caption" color="text.secondary">{book.author}</Typography>
                                        </Box>
                                      </Stack>
                                    </TableCell>
                                    <TableCell>{book.category}</TableCell>
                                    <TableCell sx={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '0.78rem' }}>{book.isbn}</TableCell>
                                    <TableCell><Chip size="small" variant="outlined" label={book.shelfLocation} /></TableCell>
                                    <TableCell><Chip size="small" color={available ? 'success' : 'error'} label={`${book.availableCopies}/${book.totalCopies}`} /></TableCell>
                                    <TableCell>{Number(book.rating || 4.5).toFixed(1)}</TableCell>
                                    <TableCell align="right">
                                      <Button size="small" variant="outlined" onClick={(e) => { e.stopPropagation(); setSelectedBook(book); }}>
                                        View
                                      </Button>
                                    </TableCell>
                                  </TableRow>
                                );
                              })}
                            </TableBody>
                          </Table>
                        </TableContainer>

                        <Stack  spacing={1.25} sx={{alignItems: 'center', pt: 2}}>
                          <Typography variant="caption" color="text.secondary">
                            Showing {visibleBooks.length.toLocaleString('en-IN')} of {filteredBooks.length.toLocaleString('en-IN')} books
                          </Typography>
                          {visibleBooks.length < filteredBooks.length && (
                            <Button variant="outlined" onClick={() => setVisibleCount((c) => c + 40)}>
                              Load More ({(filteredBooks.length - visibleBooks.length).toLocaleString('en-IN')} remaining)
                            </Button>
                          )}
                        </Stack>
                      </>
                    )}
                  </>
                )}
              </Stack>
            )}

            {activeTab === 'kiosk' && (
              <CirculationDeskView
                books={books}
                loans={loans}
                members={adminOverview?.members || []}
                user={user}
                isAdmin={isStaff}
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
                isAdmin={isStaff}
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
              <StudyRoomsView user={user} isAdmin={isStaff} onSignIn={ensureSignedIn} onNotify={notify} />
            )}

            {activeTab === 'digital' && <DigitalVaultView isAdmin={isStaff} onNotify={notify} />}

            {activeTab === 'requests' && (
              <RequestsView user={user} isAdmin={isStaff} onSignIn={ensureSignedIn} onNotify={notify} />
            )}

            {activeTab === 'holds' && (
              <Stack spacing={3}>
                <Box>
                  <Typography variant="h4" sx={{ fontSize: { xs: '1.5rem', md: '1.85rem' } }}>Holds &amp; Reservations</Typography>
                  <Typography variant="body2" color="text.secondary">
                    Waitlisted books automatically move to Ready when a copy is returned.
                  </Typography>
                </Box>

                {!user ? (
                  <Paper variant="outlined" sx={{ p: 6, textAlign: 'center', borderRadius: 4 }}>
                    <AccessTimeIcon color="primary" sx={{ fontSize: 40, mb: 1 }} />
                    <Typography variant="h5" sx={{ mb: 1 }}>Sign in to manage holds</Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
                      Reserve books that are currently checked out and claim them when they return.
                    </Typography>
                    <Button variant="contained" onClick={ensureSignedIn}>Sign In</Button>
                  </Paper>
                ) : (
                  <TableContainer component={Paper} variant="outlined">
                    {reservations.length === 0 ? (
                      <Typography variant="body2" color="text.secondary" sx={{ p: 5, textAlign: 'center' }}>
                        No hold requests yet. Place a hold on any out-of-stock book in the catalog.
                      </Typography>
                    ) : (
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell>Book</TableCell>
                            {isAdmin && <TableCell>Member</TableCell>}
                            <TableCell>Status</TableCell>
                            <TableCell>Requested</TableCell>
                            <TableCell align="right">Actions</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {reservations.map((r) => {
                            const reqDate = typeof r.createdAt?.toDate === 'function'
                              ? r.createdAt.toDate().toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
                              : '—';
                            return (
                              <TableRow key={r.id} hover>
                                <TableCell>
                                  <Typography variant="body2" sx={{ fontWeight: 700 }}>{r.bookTitle}</Typography>
                                  <Typography variant="caption" color="text.secondary">{r.bookAuthor}</Typography>
                                </TableCell>
                                {isAdmin && <TableCell>{r.userName}</TableCell>}
                                <TableCell>
                                  <Chip size="small" color={r.status === 'ready' ? 'success' : r.status === 'waiting' ? 'warning' : 'default'} label={r.status} sx={{ textTransform: 'capitalize' }} />
                                </TableCell>
                                <TableCell>{reqDate}</TableCell>
                                <TableCell align="right">
                                  <Stack direction="row" spacing={0.75} sx={{justifyContent: 'flex-end'}}>
                                    {r.status === 'ready' && (
                                      <Button size="small" variant="contained" onClick={() => handleFulfillHold(r)}>Claim &amp; Borrow</Button>
                                    )}
                                    {(r.status === 'waiting' || r.status === 'ready') && (
                                      <Button size="small" variant="outlined" onClick={() => handleCancelHold(r)}>Cancel</Button>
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
                )}
              </Stack>
            )}

            {activeTab === 'reading-list' && (
              <Stack spacing={3}>
                <Box>
                  <Typography variant="h4" sx={{ fontSize: { xs: '1.5rem', md: '1.85rem' } }}>My Reading List</Typography>
                  <Typography variant="body2" color="text.secondary">Personal bookmarks and private reading notes.</Typography>
                </Box>

                {!user ? (
                  <Paper variant="outlined" sx={{ p: 6, textAlign: 'center', borderRadius: 4 }}>
                    <BookmarkBorderIcon color="primary" sx={{ fontSize: 40, mb: 1 }} />
                    <Typography variant="h5" sx={{ mb: 1 }}>Save books for later</Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
                      Sign In to bookmark favorites and keep private notes across sessions.
                    </Typography>
                    <Button variant="contained" onClick={ensureSignedIn}>Sign In</Button>
                  </Paper>
                ) : readingList.length === 0 ? (
                  <Paper variant="outlined" sx={{ p: 6, textAlign: 'center', borderRadius: 4 }}>
                    <BookmarkBorderIcon color="primary" sx={{ fontSize: 40, mb: 1 }} />
                    <Typography variant="h5" sx={{ mb: 1 }}>Your shelf is empty</Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
                      Click the bookmark button on any catalog book to save it here.
                    </Typography>
                    <Button variant="outlined" onClick={() => navigateTo('catalog')}>Explore Catalog</Button>
                  </Paper>
                ) : (
                  <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' }, gap: 2 }}>
                    {readingList.map((item) => (
                      <Card key={item.id} variant="outlined" sx={{ p: 2, display: 'flex', gap: 2 }}>
                        <Box
                          component="img"
                          src={item.bookCoverUrl || '/images/cover-fiction.jpg'}
                          alt={item.bookTitle}
                          sx={{ width: 68, height: 96, borderRadius: 1.5, objectFit: 'cover', flexShrink: 0 }}
                        />
                        <Stack spacing={1} sx={{ flex: 1, minWidth: 0 }}>
                          <Stack direction="row" sx={{justifyContent: 'space-between', alignItems: 'flex-start'}}>
                            <Box sx={{ minWidth: 0 }}>
                              <Typography variant="overline" color="secondary" sx={{ fontWeight: 700, fontSize: '0.65rem' }}>
                                {item.bookCategory}
                              </Typography>
                              <Typography variant="subtitle2" noWrap sx={{ fontWeight: 700 }}>{item.bookTitle}</Typography>
                              <Typography variant="caption" color="text.secondary">{item.bookAuthor}</Typography>
                            </Box>
                            <IconButton size="small" color="error" onClick={() => handleRemoveBookmark(item)} aria-label="Remove bookmark">
                              <DeleteOutlineIcon fontSize="small" />
                            </IconButton>
                          </Stack>
                          <TextField
                            multiline
                            rows={2}
                            fullWidth
                            size="small"
                            placeholder="Add a personal note…"
                            value={noteDrafts[item.id] ?? item.note ?? ''}
                            onChange={(e) => setNoteDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))}
                            slotProps={{ htmlInput: { maxLength: 500 } }}
                          />
                          <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                            <Button size="small" variant="outlined" onClick={() => handleSaveNote(item)}>Save Note</Button>
                          </Box>
                        </Stack>
                      </Card>
                    ))}
                  </Box>
                )}
              </Stack>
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
                onOpenAddBook={() => { setEditingBook(null); setShowBookModal(true); }}
                onOpenCsvImport={() => setShowCsvImport(true)}
                onVerifyPayment={handleVerifyPayment}
                onSaveSettings={handleSaveSettings}
                onNotify={notify}
              />
            )}

            {activeTab === 'pricing' && (
              <SaasLandingView
                language={lang}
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
                onAccountDeleted={handleSignOut}
              />
            )}

            <Box
              component="footer"
              className="no-print"
              sx={{
                mt: 5,
                pt: 2.5,
                pb: 1.5,
                pr: { xs: 0, sm: 9 },
                borderTop: 1,
                borderColor: 'divider',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 2,
              }}
            >
              <Typography variant="caption" color="text.secondary">
                © {new Date().getFullYear()} {settings?.payeeName || 'LibrisVault Library'}
              </Typography>
              <Stack direction="row" spacing={2} sx={{flexWrap: 'wrap'}}>
                <Link component="button" type="button" variant="caption" color="text.secondary" underline="hover" onClick={() => navigateTo('pricing')}>Plans &amp; Licensing</Link>
                <Link component="button" type="button" variant="caption" color="text.secondary" underline="hover" onClick={() => setLegalSection('privacy')}>Privacy</Link>
                <Link component="button" type="button" variant="caption" color="text.secondary" underline="hover" onClick={() => setLegalSection('terms')}>Borrowing Terms</Link>
                <Link component="button" type="button" variant="caption" color="text.secondary" underline="hover" onClick={() => setLegalSection('aup')}>Acceptable Use</Link>
                <Link component="button" type="button" variant="caption" color="text.secondary" underline="hover" onClick={() => setLegalSection('refund')}>Refund Policy</Link>
                <Link component="button" type="button" variant="caption" color="text.secondary" underline="hover" onClick={() => setLegalSection('help')}>Help &amp; Support</Link>
              </Stack>
            </Box>
          </Box>
        </Box>
      </Box>

      {selectedBook && (
        <BookDetailDrawer
          book={selectedBook}
          user={user}
          isAdmin={isStaff}
          isBookmarked={bookmarkMap.has(selectedBook.id)}
          isInCart={cartIdSet.has(selectedBook.id)}
          members={adminOverview?.members || []}
          onClose={() => setSelectedBook(null)}
          onBorrow={handleBorrow}
          onAddToCart={(b) => handleAddToCart(b)}
          onOpenCart={() => { setSelectedBook(null); setShowCart(true); }}
          onHold={handleHold}
          onToggleBookmark={(b) => handleToggleBookmark(b)}
          onEdit={(b) => { setEditingBook(b); setShowBookModal(true); }}
          onDelete={handleDeleteBook}
          onSignIn={ensureSignedIn}
          onNotify={notify}
        />
      )}

      {showBookModal && (
        <BookModal
          book={editingBook}
          onClose={() => { setShowBookModal(false); setEditingBook(null); }}
          onSave={handleSaveBook}
        />
      )}

      {showCsvImport && (
        <CsvImportModal onClose={() => setShowCsvImport(false)} onImport={handleBulkImport} />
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
            setUpiLoan({ id: firstItem.loanId, bookTitle: firstItem.title, effectiveFine: r.fineAmount, fineAmount: r.fineAmount });
          }}
        />
      )}

      {showScrollTop && (
        <Fab
          color="primary"
          size="small"
          className="no-print"
          aria-label="Back to top"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          sx={{ position: 'fixed', bottom: 24, right: 24, zIndex: 1100 }}
        >
          <KeyboardArrowUpIcon />
        </Fab>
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
            if (res.paidInFull) notify(`Paid in full with WELCOME10! Saved ₹${res.applied}.`);
            else {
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
          onClose={() => { setShowAuthModal(false); setReopenCartAfterAuth(false); }}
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

      <Dialog open={Boolean(deleteBookTarget)} onClose={() => setDeleteBookTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Remove Book from Catalog?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            Remove {deleteBookTarget?.title ? `"${deleteBookTarget.title}"` : 'this book'} permanently from the catalog? Active loans must be returned first.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setDeleteBookTarget(null)}>Cancel</Button>
          <Button onClick={confirmDeleteBook} color="error" variant="contained">
            Remove Book
          </Button>
        </DialogActions>
      </Dialog>

      <CookieBanner onOpenPrivacy={() => setLegalSection('privacy')} />

      {isOffline && (
        <Alert severity="warning" variant="filled" sx={{ position: 'fixed', bottom: 16, left: '50%', transform: 'translateX(-50%)', zIndex: 1400 }}>
          You appear to be offline — changes will resume when your connection returns.
        </Alert>
      )}

      <Stack spacing={1} aria-live="polite" sx={{ position: 'fixed', bottom: 20, right: 20, zIndex: 1500, maxWidth: 380 }}>
        {toasts.map((t) => (
          <Alert
            key={t.id}
            severity={t.type === 'error' ? 'error' : 'success'}
            variant="filled"
            onClose={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
            sx={{ boxShadow: 4, borderRadius: 2.5 }}
          >
            {t.message}
          </Alert>
        ))}
      </Stack>
    </ThemeProvider>
  );
}

