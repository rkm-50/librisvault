import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import express from 'express';
import admin from 'firebase-admin';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, Timestamp, getFirestore } from 'firebase-admin/firestore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const firebaseConfigPath = path.join(__dirname, 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8'));

const ADMIN_EMAIL = 'rkumarmeena96@gmail.com';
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
const RENEW_DURATION_DAYS = 7;
const MAX_RENEWALS = 2;

const adminApp = admin.apps.length
  ? admin.apps[0]
  : admin.initializeApp({
      projectId: firebaseConfig.projectId,
    });

const adminDb = getFirestore(adminApp, firebaseConfig.firestoreDatabaseId);
const adminAuth = getAuth(adminApp);

const INITIAL_BOOKS = [
  {
    id: 'bk-clean-arch',
    title: 'Clean Architecture',
    author: 'Robert C. Martin',
    isbn: '978-0134494166',
    category: 'Technology',
    publisher: 'Pearson',
    publishYear: 2017,
    language: 'English',
    shelfLocation: 'T-104',
    description:
      'A practical guide to software structure and design principles that keep systems adaptable, testable, and resilient over decades of change.',
    coverUrl: '/images/cover-tech.jpg',
    accentColor: '#2D4F5C',
    totalCopies: 5,
    availableCopies: 4,
    borrowedCount: 18,
    rating: 4.8,
  },
  {
    id: 'bk-design-everyday',
    title: 'The Design of Everyday Things',
    author: 'Don Norman',
    isbn: '978-0465050659',
    category: 'Technology',
    publisher: 'Basic Books',
    publishYear: 2013,
    language: 'English',
    shelfLocation: 'T-118',
    description:
      'The foundational classic on human-centered design, affordances, signifiers, and how thoughtful interfaces eliminate everyday frustration.',
    coverUrl: '/images/cover-tech.jpg',
    accentColor: '#355C69',
    totalCopies: 4,
    availableCopies: 3,
    borrowedCount: 24,
    rating: 4.9,
  },
  {
    id: 'bk-cosmos',
    title: 'Cosmos',
    author: 'Carl Sagan',
    isbn: '978-0345539434',
    category: 'Science',
    publisher: 'Ballantine Books',
    publishYear: 1980,
    language: 'English',
    shelfLocation: 'S-201',
    description:
      'A lyrical journey through fourteen billion years of cosmic evolution, tracing how science and imagination illuminate our place among the stars.',
    coverUrl: '/images/cover-science.jpg',
    accentColor: '#1E3246',
    totalCopies: 4,
    availableCopies: 2,
    borrowedCount: 31,
    rating: 4.9,
  },
  {
    id: 'bk-brief-history-time',
    title: 'A Brief History of Time',
    author: 'Stephen Hawking',
    isbn: '978-0553380163',
    category: 'Science',
    publisher: 'Bantam Books',
    publishYear: 1988,
    language: 'English',
    shelfLocation: 'S-214',
    description:
      'From the Big Bang to black holes, Hawking unpacks the deepest questions of space, time, gravity, and quantum mechanics for curious readers.',
    coverUrl: '/images/cover-science.jpg',
    accentColor: '#243A52',
    totalCopies: 3,
    availableCopies: 0,
    borrowedCount: 42,
    rating: 4.7,
  },
  {
    id: 'bk-sapiens',
    title: 'Sapiens: A Brief History of Humankind',
    author: 'Yuval Noah Harari',
    isbn: '978-0062316097',
    category: 'History',
    publisher: 'Harper Perennial',
    publishYear: 2015,
    language: 'English',
    shelfLocation: 'H-302',
    description:
      'An expansive chronicle of how shared myths, institutions, agriculture, and science transformed Homo sapiens into the architects of modern civilization.',
    coverUrl: '/images/cover-history.jpg',
    accentColor: '#8B4A2B',
    totalCopies: 6,
    availableCopies: 4,
    borrowedCount: 51,
    rating: 4.8,
  },
  {
    id: 'bk-discovery-india',
    title: 'The Discovery of India',
    author: 'Jawaharlal Nehru',
    isbn: '978-0143031031',
    category: 'History',
    publisher: 'Penguin India',
    publishYear: 1946,
    language: 'English',
    shelfLocation: 'H-315',
    description:
      'A sweeping reflection on India’s philosophical traditions, literature, plural heritage, and cultural evolution across five millennia.',
    coverUrl: '/images/cover-history.jpg',
    accentColor: '#9A5434',
    totalCopies: 4,
    availableCopies: 3,
    borrowedCount: 29,
    rating: 4.8,
  },
  {
    id: 'bk-godaan',
    title: 'Godaan (The Gift of a Cow)',
    author: 'Munshi Premchand',
    isbn: '978-0143104124',
    category: 'Fiction',
    publisher: 'Penguin Classics',
    publishYear: 1936,
    language: 'Hindi / English',
    shelfLocation: 'F-108',
    description:
      'Premchand’s monumental novel of rural Indian life, dignity, agrarian hardship, and enduring human hope centered around Hori and his family.',
    coverUrl: '/images/cover-fiction.jpg',
    accentColor: '#1E4D3B',
    totalCopies: 5,
    availableCopies: 3,
    borrowedCount: 37,
    rating: 4.9,
  },
  {
    id: 'bk-midnight-children',
    title: 'The Shadow Lines',
    author: 'Amitav Ghosh',
    isbn: '978-0143066569',
    category: 'Fiction',
    publisher: 'Penguin Books',
    publishYear: 1988,
    language: 'English',
    shelfLocation: 'F-122',
    description:
      'A richly woven portrait of memory, borders, and family across Calcutta, Dhaka, and London, exploring how history echoes through private lives.',
    coverUrl: '/images/cover-fiction.jpg',
    accentColor: '#245844',
    totalCopies: 3,
    availableCopies: 2,
    borrowedCount: 16,
    rating: 4.6,
  },
  {
    id: 'bk-meditations',
    title: 'Meditations',
    author: 'Marcus Aurelius',
    isbn: '978-0812968255',
    category: 'Philosophy',
    publisher: 'Modern Library',
    publishYear: 180,
    language: 'English',
    shelfLocation: 'P-405',
    description:
      'Private reflections on duty, equanimity, humility, and self-governance written by a Roman emperor as a timeless guide to living with clarity.',
    coverUrl: '/images/cover-philosophy.jpg',
    accentColor: '#5B2A3A',
    totalCopies: 4,
    availableCopies: 3,
    borrowedCount: 33,
    rating: 4.8,
  },
  {
    id: 'bk-gita-essays',
    title: 'Essays on the Gita',
    author: 'Sri Aurobindo',
    isbn: '978-8170586128',
    category: 'Philosophy',
    publisher: 'Sri Aurobindo Ashram',
    publishYear: 1922,
    language: 'English',
    shelfLocation: 'P-419',
    description:
      'An incisive literary and philosophical reading of action, inner balance, and ethical purpose drawn from one of world literature’s enduring dialogues.',
    coverUrl: '/images/cover-philosophy.jpg',
    accentColor: '#6B3345',
    totalCopies: 3,
    availableCopies: 0,
    borrowedCount: 22,
    rating: 4.9,
  },
  {
    id: 'bk-psychology-money',
    title: 'The Psychology of Money',
    author: 'Morgan Housel',
    isbn: '978-0857197689',
    category: 'Economics',
    publisher: 'Harriman House',
    publishYear: 2020,
    language: 'English',
    shelfLocation: 'E-503',
    description:
      'Nineteen crisp stories examining how patience, behavior, compounding, and temperament shape financial decisions far more than spreadsheets.',
    coverUrl: '/images/cover-business.jpg',
    accentColor: '#2E4C3E',
    totalCopies: 5,
    availableCopies: 4,
    borrowedCount: 46,
    rating: 4.8,
  },
  {
    id: 'bk-wings-of-fire',
    title: 'Wings of Fire',
    author: 'A. P. J. Abdul Kalam',
    isbn: '978-8173711466',
    category: 'Economics',
    publisher: 'Universities Press',
    publishYear: 1999,
    language: 'English',
    shelfLocation: 'E-517',
    description:
      'An inspiring autobiography chronicling resilience, scientific teamwork, and India’s space and aerospace journey from Rameswaram onward.',
    coverUrl: '/images/cover-business.jpg',
    accentColor: '#375A49',
    totalCopies: 6,
    availableCopies: 5,
    borrowedCount: 64,
    rating: 4.9,
  },
  // ---- Top Indian Collection (verified ISBN-13) ----
  {
    id: 'bk-god-of-small-things',
    title: 'The God of Small Things',
    author: 'Arundhati Roy',
    isbn: '978-9794614020',
    category: 'Fiction',
    publisher: 'Penguin India',
    publishYear: 1997,
    language: 'English',
    shelfLocation: 'F-130',
    description:
      'Winner of the 1997 Booker Prize. Set in 1960s Kerala, this luminous family saga follows twins Estha and Rahel as love, memory, and social rules collide.',
    coverUrl: '/images/cover-fiction.jpg',
    accentColor: '#1E4D3B',
    totalCopies: 5,
    availableCopies: 4,
    borrowedCount: 58,
    rating: 4.8,
  },
  {
    id: 'bk-white-tiger',
    title: 'The White Tiger',
    author: 'Aravind Adiga',
    isbn: '978-1416562733',
    category: 'Fiction',
    publisher: 'HarperCollins India',
    publishYear: 2008,
    language: 'English',
    shelfLocation: 'F-134',
    description:
      'Winner of the 2008 Booker Prize. A sharp, darkly witty portrait of ambition, class, and transformation in modern India told by Balram Halwai.',
    coverUrl: '/images/cover-fiction.jpg',
    accentColor: '#245844',
    totalCopies: 4,
    availableCopies: 3,
    borrowedCount: 49,
    rating: 4.7,
  },
  {
    id: 'bk-train-to-pakistan',
    title: 'Train to Pakistan',
    author: 'Khushwant Singh',
    isbn: '978-0143065883',
    category: 'Fiction',
    publisher: 'Penguin India',
    publishYear: 1956,
    language: 'English',
    shelfLocation: 'F-140',
    description:
      'A deeply moving classic set in the quiet border village of Mano Majra during the summer of 1947, exploring humanity and love amid Partition.',
    coverUrl: '/images/cover-fiction.jpg',
    accentColor: '#1D4435',
    totalCopies: 5,
    availableCopies: 4,
    borrowedCount: 53,
    rating: 4.9,
  },
  {
    id: 'bk-malgudi-days',
    title: 'Malgudi Days',
    author: 'R. K. Narayan',
    isbn: '978-8185986173',
    category: 'Fiction',
    publisher: 'Indian Thought Publications',
    publishYear: 1943,
    language: 'English',
    shelfLocation: 'F-144',
    description:
      'Thirty-two beloved short stories capturing the gentle humor, innocence, and quiet wisdom of everyday life in the iconic fictional town of Malgudi.',
    coverUrl: '/images/cover-fiction.jpg',
    accentColor: '#2B614B',
    totalCopies: 6,
    availableCopies: 5,
    borrowedCount: 72,
    rating: 4.9,
  },
  {
    id: 'bk-the-guide',
    title: 'The Guide',
    author: 'R. K. Narayan',
    isbn: '978-0143414988',
    category: 'Fiction',
    publisher: 'Penguin India',
    publishYear: 1958,
    language: 'English',
    shelfLocation: 'F-148',
    description:
      'Sahitya Akademi Award-winning novel tracing Raju’s unforgettable journey from charming tourist guide to unlikely spiritual figure.',
    coverUrl: '/images/cover-fiction.jpg',
    accentColor: '#1A4031',
    totalCopies: 4,
    availableCopies: 3,
    borrowedCount: 38,
    rating: 4.8,
  },
  {
    id: 'bk-palace-of-illusions',
    title: 'The Palace of Illusions',
    author: 'Chitra Banerjee Divakaruni',
    isbn: '978-9386215963',
    category: 'Fiction',
    publisher: 'Picador India',
    publishYear: 2008,
    language: 'English',
    shelfLocation: 'F-152',
    description:
      'A spellbinding retelling of the Mahabharata narrated through the fiercely intelligent and human eyes of Panchaali (Draupadi).',
    coverUrl: '/images/cover-fiction.jpg',
    accentColor: '#2A5948',
    totalCopies: 5,
    availableCopies: 4,
    borrowedCount: 61,
    rating: 4.8,
  },
  {
    id: 'bk-gitanjali',
    title: 'Gitanjali',
    author: 'Rabindranath Tagore',
    isbn: '978-0143419563',
    category: 'Philosophy',
    publisher: 'Penguin Random House',
    publishYear: 1912,
    language: 'English / Bengali',
    shelfLocation: 'P-426',
    description:
      'The Nobel Prize-winning collection of luminous song offerings celebrating nature, quiet devotion, freedom of mind, and human grace.',
    coverUrl: '/images/cover-philosophy.jpg',
    accentColor: '#5B2A3A',
    totalCopies: 5,
    availableCopies: 5,
    borrowedCount: 44,
    rating: 4.9,
  },
  {
    id: 'bk-india-after-gandhi',
    title: 'India After Gandhi',
    author: 'Ramachandra Guha',
    isbn: '978-0330505543',
    category: 'History',
    publisher: 'Picador India',
    publishYear: 2007,
    language: 'English',
    shelfLocation: 'H-324',
    description:
      'A magisterial narrative chronicle of the world’s largest democracy, tracing India’s remarkable political, social, and cultural journey since 1947.',
    coverUrl: '/images/cover-history.jpg',
    accentColor: '#8B4A2B',
    totalCopies: 4,
    availableCopies: 3,
    borrowedCount: 55,
    rating: 4.9,
  },
  {
    id: 'bk-era-of-darkness',
    title: 'An Era of Darkness',
    author: 'Shashi Tharoor',
    isbn: '978-9383064656',
    category: 'History',
    publisher: 'Aleph Book Company',
    publishYear: 2016,
    language: 'English',
    shelfLocation: 'H-330',
    description:
      'Sahitya Akademi Award-winning examination of the economic, institutional, and cultural consequences of British colonial rule in India.',
    coverUrl: '/images/cover-history.jpg',
    accentColor: '#965031',
    totalCopies: 4,
    availableCopies: 2,
    borrowedCount: 47,
    rating: 4.8,
  },
  {
    id: 'bk-land-seven-rivers',
    title: 'Land of the Seven Rivers',
    author: 'Sanjeev Sanyal',
    isbn: '978-0143420934',
    category: 'History',
    publisher: 'Penguin Books',
    publishYear: 2012,
    language: 'English',
    shelfLocation: 'H-336',
    description:
      'A lively tour of India’s geography—lost rivers, ancient trade ports, mountains, and shifting landscapes that shaped millennia of civilization.',
    coverUrl: '/images/cover-history.jpg',
    accentColor: '#7D4226',
    totalCopies: 4,
    availableCopies: 3,
    borrowedCount: 36,
    rating: 4.7,
  },
  {
    id: 'bk-argumentative-indian',
    title: 'The Argumentative Indian',
    author: 'Amartya Sen',
    isbn: '978-0141012117',
    category: 'Philosophy',
    publisher: 'Penguin Books',
    publishYear: 2005,
    language: 'English',
    shelfLocation: 'P-432',
    description:
      'Sixteen linked essays by the Nobel Laureate celebrating India’s centuries-old heritage of public debate, pluralism, science, and reasoned inquiry.',
    coverUrl: '/images/cover-philosophy.jpg',
    accentColor: '#632E40',
    totalCopies: 4,
    availableCopies: 3,
    borrowedCount: 41,
    rating: 4.8,
  },
  {
    id: 'bk-annihilation-caste',
    title: 'Annihilation of Caste',
    author: 'B. R. Ambedkar',
    isbn: '978-8189059637',
    category: 'Philosophy',
    publisher: 'Navayana',
    publishYear: 1936,
    language: 'English',
    shelfLocation: 'P-438',
    description:
      'One of modern India’s most consequential essays on social justice, equality, human dignity, and the moral foundations of a democratic society.',
    coverUrl: '/images/cover-philosophy.jpg',
    accentColor: '#4F2433',
    totalCopies: 5,
    availableCopies: 4,
    borrowedCount: 52,
    rating: 4.9,
  },
  {
    id: 'bk-difficulty-being-good',
    title: 'The Difficulty of Being Good',
    author: 'Gurcharan Das',
    isbn: '978-0199754410',
    category: 'Philosophy',
    publisher: 'Allen Lane / Penguin',
    publishYear: 2009,
    language: 'English',
    shelfLocation: 'P-444',
    description:
      'An illuminating exploration of Dharma and everyday ethical dilemmas drawn through the nuanced characters of the Mahabharata.',
    coverUrl: '/images/cover-philosophy.jpg',
    accentColor: '#6E3548',
    totalCopies: 3,
    availableCopies: 3,
    borrowedCount: 28,
    rating: 4.7,
  },
  {
    id: 'bk-imagining-india',
    title: 'Imagining India',
    author: 'Nandan Nilekani',
    isbn: '978-0143067078',
    category: 'Technology',
    publisher: 'Penguin Press',
    publishYear: 2009,
    language: 'English',
    shelfLocation: 'T-130',
    description:
      'Infosys co-founder Nandan Nilekani examines how digital infrastructure, demographics, education, and entrepreneurship can renew modern India.',
    coverUrl: '/images/cover-tech.jpg',
    accentColor: '#2D4F5C',
    totalCopies: 4,
    availableCopies: 3,
    borrowedCount: 34,
    rating: 4.7,
  },
  {
    id: 'bk-india-unbound',
    title: 'India Unbound',
    author: 'Gurcharan Das',
    isbn: '978-0143419259',
    category: 'Economics',
    publisher: 'Penguin Books',
    publishYear: 2000,
    language: 'English',
    shelfLocation: 'E-524',
    description:
      'A classic chronicle of India’s economic transformation from 1947 through the 1991 reforms and the rise of the global knowledge economy.',
    coverUrl: '/images/cover-business.jpg',
    accentColor: '#2E4C3E',
    totalCopies: 4,
    availableCopies: 4,
    borrowedCount: 39,
    rating: 4.8,
  },
  {
    id: 'bk-ignited-minds',
    title: 'Ignited Minds',
    author: 'A. P. J. Abdul Kalam',
    isbn: '978-0143424123',
    category: 'Science',
    publisher: 'Penguin Books',
    publishYear: 2002,
    language: 'English',
    shelfLocation: 'S-228',
    description:
      'India’s Missile Man invites students and young thinkers to unleash imagination, scientific curiosity, and purposeful action for the nation’s future.',
    coverUrl: '/images/cover-science.jpg',
    accentColor: '#1E3246',
    totalCopies: 6,
    availableCopies: 5,
    borrowedCount: 68,
    rating: 4.9,
  },
];

const ROOM_SLOTS = [
  '09:00–11:00',
  '11:00–13:00',
  '14:00–16:00',
  '16:00–18:00',
  '18:00–20:00',
];

const INITIAL_ROOMS = [
  {
    id: 'rm-pod-a',
    name: 'Quiet Reading Pod A',
    type: 'Solo Pod',
    floor: 'Level 1 · North Wing',
    capacity: 1,
    amenities: ['Power Outlet', 'Warm Lamp', 'Acoustic Walls', 'High-Speed Wi-Fi'],
    description: 'Sound-insulated individual pod designed for deep focus, thesis writing, and exam preparation.',
  },
  {
    id: 'rm-group-201',
    name: 'Collaboration Room 201',
    type: 'Group Study',
    floor: 'Level 2 · East Wing',
    capacity: 6,
    amenities: ['4K Display', 'Glass Whiteboard', 'HDMI Dock', 'Power Outlets'],
    description: 'Bright glass-walled meeting room ideal for project teams, book clubs, and peer study sessions.',
  },
  {
    id: 'rm-media-booth',
    name: 'Digital Media & Audio Booth',
    type: 'Media Booth',
    floor: 'Level 2 · West Wing',
    capacity: 2,
    amenities: ['Studio Headphones', 'Dual Monitor', 'USB-C Hub', 'Quiet HVAC'],
    description: 'Equipped workstation for audiobooks, research lectures, podcast editing, and archival video viewing.',
  },
  {
    id: 'rm-focus-b04',
    name: 'Window Focus Desk B-04',
    type: 'Solo Desk',
    floor: 'Level 1 · Courtyard',
    capacity: 1,
    amenities: ['Natural Daylight', 'Ergonomic Chair', 'Reading Lamp', 'USB Charging'],
    description: 'Minimal sunlit oak desk overlooking the courtyard gardens with zero foot-traffic noise.',
  },
  {
    id: 'rm-seminar-alcove',
    name: 'Seminar & Discussion Alcove',
    type: 'Seminar Room',
    floor: 'Level 3 · Archive Hall',
    capacity: 10,
    amenities: ['Projector', 'Conference Mic', 'Large Table', 'Marker Board'],
    description: 'Spacious archival hall suite for reading circles, workshops, faculty talks, and study cohorts.',
  },
];

const INITIAL_DIGITAL_RESOURCES = [
  {
    id: 'dig-openstax-cs',
    title: 'Introduction to Computer Science',
    author: 'OpenStax · Rice University',
    type: 'E-Book',
    category: 'Technology',
    format: 'PDF / Web',
    url: 'https://openstax.org/subjects/computer-science',
    description: 'Peer-reviewed open-access computer science and programming textbooks free for students and readers.',
    accessCount: 142,
  },
  {
    id: 'dig-gutenberg-classics',
    title: 'Project Gutenberg Literary Archive',
    author: 'World Literature Collection',
    type: 'E-Book',
    category: 'Fiction',
    format: 'EPUB / HTML',
    url: 'https://www.gutenberg.org/',
    description: 'Over 70,000 timeless public-domain novels, poetry volumes, and philosophical classics.',
    accessCount: 289,
  },
  {
    id: 'dig-arxiv-physics',
    title: 'arXiv Physics & AI Preprints',
    author: 'Cornell University',
    type: 'Journal',
    category: 'Science',
    format: 'PDF',
    url: 'https://arxiv.org/',
    description: 'Latest peer-reviewed and preprint research papers across physics, mathematics, and machine learning.',
    accessCount: 196,
  },
  {
    id: 'dig-doaj',
    title: 'Directory of Open Access Journals',
    author: 'DOAJ Editorial Network',
    type: 'Journal',
    category: 'History',
    format: 'Web / PDF',
    url: 'https://doaj.org/',
    description: 'Curated index of independent, high-quality open-access scholarly journals across humanities and science.',
    accessCount: 118,
  },
  {
    id: 'dig-librivox',
    title: 'LibriVox Free Public Audiobooks',
    author: 'Global Volunteer Readers',
    type: 'Audiobook',
    category: 'Fiction',
    format: 'MP3 Stream',
    url: 'https://librivox.org/',
    description: 'Unabridged spoken-word editions of classic world literature recorded by volunteers worldwide.',
    accessCount: 164,
  },
  {
    id: 'dig-mit-ocw',
    title: 'MIT OpenCourseWare Library',
    author: 'Massachusetts Institute of Technology',
    type: 'Reference',
    category: 'Economics',
    format: 'Lecture Notes',
    url: 'https://ocw.mit.edu/',
    description: 'Free university lecture notes, syllabi, problem sets, and exams spanning economics, engineering, and philosophy.',
    accessCount: 231,
  },
  {
    id: 'dig-sep',
    title: 'Stanford Encyclopedia of Philosophy',
    author: 'Stanford University',
    type: 'Reference',
    category: 'Philosophy',
    format: 'Web Archive',
    url: 'https://plato.stanford.edu/',
    description: 'Scholarly, continuously maintained reference articles covering Eastern and Western philosophical traditions.',
    accessCount: 109,
  },
  {
    id: 'dig-ndl-india',
    title: 'National Digital Library of India',
    author: 'IIT Kharagpur & Ministry of Education',
    type: 'Reference',
    category: 'History',
    format: 'Multi-Format',
    url: 'https://ndl.iitkgp.ac.in/',
    description: 'India’s virtual repository of textbooks, theses, rare manuscripts, and multilingual learning materials.',
    accessCount: 274,
  },
];

let seedPromise = null;

async function ensureCatalogSeeded() {
  if (!seedPromise) {
    seedPromise = (async () => {
      try {
        const [booksSnap, settingsSnap, roomsSnap, digSnap] = await Promise.all([
          adminDb.collection('books').select().get(),
          adminDb.collection('settings').doc('library').get(),
          adminDb.collection('rooms').limit(1).get(),
          adminDb.collection('digital_resources').limit(1).get(),
        ]);
        const batch = adminDb.batch();
        let hasWrites = false;
        const now = Timestamp.now();
        const existingBookIds = new Set(booksSnap.docs.map((d) => d.id));

        for (const book of INITIAL_BOOKS) {
          if (existingBookIds.has(book.id)) continue;
          const ref = adminDb.collection('books').doc(book.id);
          batch.set(ref, {
            ...book,
            reviewCount: 0,
            createdByUid: 'system-seed',
            createdAt: now,
            updatedAt: now,
          });
          hasWrites = true;
        }
        if (roomsSnap.empty) {
          for (const room of INITIAL_ROOMS) {
            batch.set(adminDb.collection('rooms').doc(room.id), room);
          }
          hasWrites = true;
        }
        if (digSnap.empty) {
          for (const res of INITIAL_DIGITAL_RESOURCES) {
            batch.set(adminDb.collection('digital_resources').doc(res.id), {
              ...res,
              createdAt: now,
              updatedAt: now,
            });
          }
          hasWrites = true;
        }
        if (!settingsSnap.exists) {
          batch.set(adminDb.collection('settings').doc('library'), {
            ...DEFAULT_SETTINGS,
            updatedAt: now,
          });
          hasWrites = true;
        }
        if (hasWrites) await batch.commit();
      } catch (err) {
        seedPromise = null;
        console.error('Initial seeding failed:', err.message);
      }
    })();
  }
  return seedPromise;
}

const bundledBooksPath = path.join(__dirname, 'data', 'top-indian-books-1000.json');
let BUNDLED_BOOKS = [];
try {
  const raw = JSON.parse(fs.readFileSync(bundledBooksPath, 'utf8'));
  if (Array.isArray(raw)) {
    BUNDLED_BOOKS = raw.map((b) => ({
      id: b.id,
      title: b.title,
      author: b.author,
      isbn: b.isbn,
      category: b.category,
      publisher: b.publisher || '',
      publishYear: Number(b.publishYear || b.year) || null,
      language: b.language || 'English',
      shelfLocation: b.shelfLocation || 'G-101',
      description: b.description || '',
      coverUrl: b.coverUrl || '/images/cover-fiction.jpg',
      accentColor: b.accentColor || '#1E4D3B',
      totalCopies: Number(b.totalCopies || 4),
      availableCopies: Number(b.availableCopies ?? b.totalCopies ?? 4),
      borrowedCount: Number(b.borrowedCount || b.borrowCount || 0),
      rating: Number(b.rating || 4.4),
      reviewCount: Number(b.reviewCount || 0),
    }));
  }
} catch (err) {
  console.warn('Could not load bundled 1000-book catalog:', err.message);
}
const BUNDLED_BOOKS_MAP = new Map(BUNDLED_BOOKS.map((b) => [b.id, b]));

let CURATED_COVERS = {};
try {
  const ccPath = path.join(__dirname, 'data', 'curated-covers.json');
  if (fs.existsSync(ccPath)) {
    CURATED_COVERS = JSON.parse(fs.readFileSync(ccPath, 'utf8')) || {};
  }
} catch {
  CURATED_COVERS = {};
}

const CATALOG_CACHE_TTL_MS = 5 * 60 * 1000;
let catalogCache = null;

function invalidateCatalogCache() {
  catalogCache = null;
}

async function getMergedCatalog() {
  if (catalogCache && Date.now() - catalogCache.builtAt < CATALOG_CACHE_TTL_MS) {
    return catalogCache;
  }
  await ensureCatalogSeeded();
  const snap = await adminDb.collection('books').get();
  const merged = new Map();

  for (const b of BUNDLED_BOOKS) {
    merged.set(b.id, b);
  }
  for (const doc of snap.docs) {
    const d = doc.data();
    if (d && d.deleted === true) {
      merged.delete(doc.id);
      continue;
    }
    merged.set(doc.id, serializeBook(doc));
  }

  const books = [...merged.values()].sort((a, b) =>
    String(a.title || '').localeCompare(String(b.title || ''))
  );
  const jsonBuffer = Buffer.from(JSON.stringify({ books }), 'utf8');
  const gzipBuffer = zlib.gzipSync(jsonBuffer);
  const etag = `"lv-${crypto.createHash('sha256').update(jsonBuffer).digest('hex').slice(0, 20)}"`;
  catalogCache = { books, jsonBuffer, gzipBuffer, etag, builtAt: Date.now() };
  return catalogCache;
}

async function ensureBookExistsInFirestore(bookId) {
  const id = cleanString(bookId, 128);
  if (!id) return false;
  const bookRef = adminDb.collection('books').doc(id);
  const snap = await bookRef.get();
  if (snap.exists) {
    return snap.data()?.deleted !== true;
  }
  const bundled = BUNDLED_BOOKS_MAP.get(id);
  if (!bundled) return false;
  const now = Timestamp.now();
  try {
    await bookRef.create({
      ...bundled,
      reviewCount: Number(bundled.reviewCount || 0),
      createdByUid: 'system-bundled',
      createdAt: now,
      updatedAt: now,
    });
    invalidateCatalogCache();
  } catch (err) {
    if (err.code !== 6 && !String(err.message || '').includes('ALREADY_EXISTS')) {
      throw err;
    }
  }
  return true;
}

const DEFAULT_LIBRARY_ID = 'lib-default';
const settingsCacheByLib = new Map();
const SETTINGS_CACHE_TTL_MS = 60 * 1000;
let defaultLibraryEnsured = false;

function getLibraryId(req) {
  const raw = cleanString(req?.headers?.['x-library-id'] || req?.query?.libraryId || DEFAULT_LIBRARY_ID, 64);
  return raw && /^[a-zA-Z0-9_-]{2,64}$/.test(raw) ? raw : DEFAULT_LIBRARY_ID;
}

function invalidateSettingsCache(libraryId = '') {
  if (libraryId) settingsCacheByLib.delete(libraryId);
  else settingsCacheByLib.clear();
}

async function ensureDefaultLibrary() {
  if (defaultLibraryEnsured) return;
  try {
    const ref = adminDb.collection('libraries').doc(DEFAULT_LIBRARY_ID);
    const snap = await ref.get();
    if (!snap.exists) {
      const base = await getLibrarySettings(DEFAULT_LIBRARY_ID);
      await ref.set({
        name: base.payeeName || 'LibrisVault Campus Library',
        code: 'LV-MAIN',
        institutionType: 'College',
        logoUrl: '/favicon.svg',
        upiId: base.upiId,
        payeeName: base.payeeName,
        upiConfigured: base.upiConfigured,
        finePerDay: base.finePerDay,
        loanDurationDays: base.loanDurationDays,
        maxActiveLoans: base.maxActiveLoans,
        supportEmail: base.supportEmail || '',
        supportPhone: base.supportPhone || '',
        libraryAddress: base.libraryAddress || '',
        gstin: base.gstin || '',
        active: true,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });
    }
    defaultLibraryEnsured = true;
  } catch (err) {
    console.warn('ensureDefaultLibrary warning:', err.message);
  }
}

async function getLibrarySettings(libraryId = DEFAULT_LIBRARY_ID) {
  const libId = libraryId || DEFAULT_LIBRARY_ID;
  const now = Date.now();
  const cached = settingsCacheByLib.get(libId);
  if (cached && now - cached.at < SETTINGS_CACHE_TTL_MS) {
    return cached.data;
  }
  const snap =
    libId === DEFAULT_LIBRARY_ID
      ? await adminDb.collection('settings').doc('library').get()
      : await adminDb.collection('libraries').doc(libId).get();
  if (!snap.exists) {
    const fallback = { ...DEFAULT_SETTINGS, libraryId: libId };
    settingsCacheByLib.set(libId, { data: fallback, at: now });
    return fallback;
  }
  const d = snap.data();
  const data = {
    libraryId: libId,
    upiId: d.upiId || DEFAULT_SETTINGS.upiId,
    payeeName: d.payeeName || d.name || DEFAULT_SETTINGS.payeeName,
    upiConfigured: Boolean(d.upiConfigured),
    finePerDay: Math.max(1, Number(d.finePerDay || DEFAULT_SETTINGS.finePerDay)),
    loanDurationDays: Math.max(1, Number(d.loanDurationDays || DEFAULT_SETTINGS.loanDurationDays)),
    maxActiveLoans: Math.max(1, Number(d.maxActiveLoans || DEFAULT_SETTINGS.maxActiveLoans)),
    supportEmail: cleanString(d.supportEmail || '', 160),
    supportPhone: cleanString(d.supportPhone || '', 30),
    libraryAddress: cleanString(d.libraryAddress || '', 240),
    gstin: cleanString(d.gstin || '', 20),
    updatedAt: serializeTs(d.updatedAt),
  };
  settingsCacheByLib.set(libId, { data, at: now });
  return data;
}

function isAdminUser(decoded) {
  return Boolean(
    decoded &&
      decoded.email === ADMIN_EMAIL &&
      decoded.email_verified === true
  );
}

function cleanString(value, maxLen) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function isSafeUrl(url) {
  if (!url) return true;
  if (url.length > 2048) return false;
  return (
    url.startsWith('https://') ||
    (url.startsWith('/') && !url.startsWith('//'))
  );
}

function makeReceiptCode(prefix = 'RCP') {
  const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  const randPart = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `${prefix}-${datePart}-${randPart}`;
}

function computeOverdueFine(dueDateTs, finePerDay = 10, endTs = Timestamp.now()) {
  const dueMs = dueDateTs.toMillis();
  const endMs = endTs.toMillis();
  if (endMs <= dueMs) return { overdueDays: 0, fineAmount: 0 };
  const overdueDays = Math.ceil((endMs - dueMs) / (1000 * 60 * 60 * 24));
  return { overdueDays, fineAmount: overdueDays * finePerDay };
}

function serializeTs(ts) {
  if (!ts) return null;
  if (typeof ts.toDate === 'function') return ts.toDate().toISOString();
  return ts;
}

function serializeBook(doc) {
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

function serializeLoan(doc, finePerDay = 10) {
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
    finePaid: Boolean(d.finePaid),
    paymentStatus: d.paymentStatus || (fineAmount > 0 ? (d.finePaid ? 'paid' : 'due') : 'none'),
    paymentRef: d.paymentRef || '',
    paymentId: d.paymentId || '',
    paymentMethod: d.paymentMethod || '',
    notes: d.notes || '',
    updatedAt: serializeTs(d.updatedAt),
  };
}

function serializePayment(doc) {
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

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
let cachedSessionSecret = null;

async function getSessionSecret() {
  if (cachedSessionSecret) return cachedSessionSecret;
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 32) {
    cachedSessionSecret = process.env.SESSION_SECRET;
    return cachedSessionSecret;
  }
  const ref = adminDb.collection('settings').doc('auth_internal');
  const snap = await ref.get();
  if (snap.exists && snap.data()?.sessionSecret) {
    cachedSessionSecret = String(snap.data().sessionSecret);
    return cachedSessionSecret;
  }
  const generated = crypto.randomBytes(32).toString('hex');
  try {
    await ref.create({ sessionSecret: generated, createdAt: Timestamp.now() });
    cachedSessionSecret = generated;
  } catch {
    const reread = await ref.get();
    cachedSessionSecret = reread.data()?.sessionSecret || generated;
  }
  return cachedSessionSecret;
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(password, salt, storedHash) {
  try {
    const derived = crypto.scryptSync(String(password), String(salt), 64);
    const expected = Buffer.from(String(storedHash), 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function emailKeyHash(email) {
  return crypto.createHash('sha256').update(String(email || '').trim().toLowerCase()).digest('hex');
}

async function signSessionToken({ uid, email, name }) {
  const secret = await getSessionSecret();
  const payload = {
    uid,
    email,
    name,
    authMode: 'password',
    exp: Date.now() + SESSION_TTL_MS,
  };
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  return `lv_${body}.${sig}`;
}

async function verifySessionToken(token) {
  if (!String(token || '').startsWith('lv_')) return null;
  const raw = String(token).slice(3);
  const dot = raw.indexOf('.');
  if (dot <= 0) return null;
  const body = raw.slice(0, dot);
  const sig = raw.slice(dot + 1);
  const secret = await getSessionSecret();
  const expected = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length === 0 || a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  if (!payload?.uid || !payload?.exp || Date.now() > Number(payload.exp)) return null;
  return payload;
}

const userRoleCache = new Map();
const ROLE_CACHE_TTL_MS = 30 * 1000;

function invalidateUserRoleCache(uid) {
  if (uid) userRoleCache.delete(uid);
}

async function resolveUserRole(uid, isSuperAdmin) {
  if (isSuperAdmin) return 'admin';
  const now = Date.now();
  const cached = userRoleCache.get(uid);
  if (cached && now - cached.at < ROLE_CACHE_TTL_MS) return cached.role;
  try {
    const snap = await adminDb.collection('users').doc(uid).get();
    const rawRole = snap.exists ? String(snap.data()?.role || '').toLowerCase() : '';
    const role = rawRole === 'librarian' ? 'librarian' : 'student';
    if (userRoleCache.size > 5000) userRoleCache.clear();
    userRoleCache.set(uid, { role, at: now });
    return role;
  } catch {
    return 'student';
  }
}

async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({ error: 'Missing authentication token' });
    }
    if (token.startsWith('lv_')) {
      const sess = await verifySessionToken(token);
      if (!sess) {
        return res.status(401).json({ error: 'Your session expired. Please sign in again.' });
      }
      const role = await resolveUserRole(sess.uid, false);
      req.user = {
        uid: sess.uid,
        email: sess.email || '',
        emailVerified: false,
        name: cleanString(sess.name || sess.email?.split('@')[0] || 'Reader', 120),
        picture: '',
        role,
        isAdmin: false, // Super-admin privileges strictly require verified Google Sign-In
        isStaff: role === 'librarian',
        authMode: 'password',
      };
      return next();
    }
    const decoded = await adminAuth.verifyIdToken(token);
    const superAdmin = isAdminUser(decoded);
    const role = await resolveUserRole(decoded.uid, superAdmin);
    req.user = {
      uid: decoded.uid,
      email: decoded.email || '',
      emailVerified: Boolean(decoded.email_verified),
      name: cleanString(decoded.name || decoded.email?.split('@')[0] || 'Reader', 120),
      picture: cleanString(decoded.picture || '', 2048),
      role,
      isAdmin: superAdmin,
      isStaff: superAdmin || role === 'librarian',
      authMode: 'google',
    };
    return next();
  } catch (err) {
    console.error('Auth verification failed:', err.message);
    return res.status(401).json({ error: 'Invalid or expired authentication token' });
  }
}

function requireStaff(req, res, next) {
  if (!req.user?.isStaff && !req.user?.isAdmin) {
    return res.status(403).json({ error: 'Librarian or admin privileges required' });
  }
  return next();
}

function requireAdmin(req, res, next) {
  if (!req.user?.isAdmin) {
    return res.status(403).json({ error: 'Library admin privileges required' });
  }
  return next();
}

async function logActivity({ actorUid, actorName, action, entityType, entityId, summary }) {
  try {
    await adminDb.collection('activity_logs').add({
      actorUid: cleanString(actorUid, 128),
      actorName: cleanString(actorName, 120),
      action: cleanString(action, 80),
      entityType: cleanString(entityType, 40),
      entityId: cleanString(entityId, 128),
      summary: cleanString(summary, 400),
      createdAt: Timestamp.now(),
    });
  } catch (err) {
    console.error('Activity log write failed:', err.message);
  }
}

function makeMembershipCode(uid) {
  const hash = uid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toUpperCase();
  return `LV-${hash || 'MEMBER'}`;
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

const FIREBASE_AUTH_ORIGIN = `https://${firebaseConfig.authDomain}`;
app.use(['/__/auth', '/__/firebase'], async (req, res) => {
  try {
    const targetUrl = `${FIREBASE_AUTH_ORIGIN}${req.originalUrl}`;
    const fwdHeaders = {};
    for (const key of ['accept', 'accept-language', 'content-type', 'cookie', 'user-agent']) {
      if (req.headers[key]) fwdHeaders[key] = req.headers[key];
    }
    let body;
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      if (chunks.length) body = Buffer.concat(chunks);
    }
    const upstream = await fetch(targetUrl, {
      method: req.method,
      headers: fwdHeaders,
      body,
      redirect: 'manual',
    });
    res.status(upstream.status);
    upstream.headers.forEach((value, key) => {
      const lower = key.toLowerCase();
      if (
        lower === 'content-encoding' ||
        lower === 'content-length' ||
        lower === 'transfer-encoding' ||
        lower === 'connection' ||
        lower === 'set-cookie'
      ) {
        return;
      }
      res.setHeader(key, value);
    });
    const setCookies = typeof upstream.headers.getSetCookie === 'function' ? upstream.headers.getSetCookie() : [];
    if (setCookies.length) {
      res.setHeader(
        'set-cookie',
        setCookies.map((c) => c.replace(/;\s*domain=[^;]+/gi, ''))
      );
    }
    const buf = Buffer.from(await upstream.arrayBuffer());
    res.send(buf);
  } catch (err) {
    console.error('Firebase auth proxy error:', err);
    res.status(502).json({ error: 'Authentication proxy temporarily unavailable.' });
  }
});

app.use(
  express.json({
    limit: '512kb',
    verify: (req, _res, buf) => {
      if (req.originalUrl && req.originalUrl.startsWith('/api/payments/razorpay/webhook')) {
        req.rawBody = buf;
      }
    },
  })
);

// Hardened production HTTP headers & correlation request ID
app.use((req, res, next) => {
  const reqId = cleanString(req.headers['x-request-id'] || '', 64) || crypto.randomUUID().slice(0, 12);
  req.requestId = reqId;
  res.setHeader('X-Request-Id', reqId);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), payment=(self "https://checkout.razorpay.com"), camera=(self)');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  next();
});

// Lightweight per-IP sliding-window rate limiter (memory-bounded)
const RATE_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_READ = 180;
const RATE_LIMIT_WRITE = 60;
const rateBuckets = new Map();

function checkRateLimit(req, res, next) {
  if (!req.path.startsWith('/api/') || req.path === '/api/health') return next();
  const isAuth = req.path.startsWith('/api/auth/');
  const isWrite = req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS';
  const limit = isAuth ? 15 : isWrite ? RATE_LIMIT_WRITE : RATE_LIMIT_READ;
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  const key = `${isAuth ? 'a' : isWrite ? 'w' : 'r'}:${ip}`;
  const now = Date.now();

  if (rateBuckets.size > 5000) {
    for (const [k, v] of rateBuckets) {
      if (now > v.resetAt) rateBuckets.delete(k);
    }
  }

  let bucket = rateBuckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    bucket = { count: 0, resetAt: now + RATE_WINDOW_MS };
    rateBuckets.set(key, bucket);
  }
  bucket.count += 1;

  res.setHeader('X-RateLimit-Limit', String(limit));
  res.setHeader('X-RateLimit-Remaining', String(Math.max(0, limit - bucket.count)));
  if (bucket.count > limit) {
    const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
    res.setHeader('Retry-After', String(retryAfter));
    return res.status(429).json({
      error: 'Too many requests. Please wait a moment and try again.',
    });
  }
  return next();
}
app.use(checkRateLimit);

const SERVER_STARTED_AT = Date.now();
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'librisvault',
    uptimeSec: Math.floor((Date.now() - SERVER_STARTED_AT) / 1000),
    catalogTitles: catalogCache ? catalogCache.books.length : BUNDLED_BOOKS.length,
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/catalog', async (req, res) => {
  try {
    const { jsonBuffer, gzipBuffer, etag } = await getMergedCatalog();
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Vary', 'Accept-Encoding');
    res.setHeader('ETag', etag);
    if (req.headers['if-none-match'] === etag) {
      return res.status(304).end();
    }
    const acceptEnc = String(req.headers['accept-encoding'] || '');
    if (acceptEnc.includes('gzip')) {
      res.setHeader('Content-Encoding', 'gzip');
      res.send(gzipBuffer);
    } else {
      res.send(jsonBuffer);
    }
  } catch (err) {
    console.error('GET /api/catalog failed:', err.message);
    res.status(500).json({ error: 'Unable to load catalog right now' });
  }
});

// Lazy-materialize bundled catalog books into Firestore before client-side reading_list writes
app.post('/api/books/:id/ensure', requireAuth, async (req, res) => {
  try {
    const bookId = cleanString(req.params.id, 128);
    const exists = await ensureBookExistsInFirestore(bookId);
    if (!exists) return res.status(404).json({ error: 'Book not found' });
    res.json({ ok: true, id: bookId });
  } catch (err) {
    console.error('POST /api/books/:id/ensure failed:', err.message);
    res.status(500).json({ error: 'Unable to prepare book record' });
  }
});

const WELCOME_COUPON_CODE = 'WELCOME10';
const WELCOME_COUPON_AMOUNT = 10;
const DURATION_FEES = { 7: 10, 14: 20, 21: 30, 30: 40 };

function normalizeCouponData(data, uid) {
  if (!data) return null;
  const usedAmount = Math.max(0, Number(data.usedAmount || 0));
  const rawBalance = Math.max(0, Number(data.balance || 0));
  const cappedBalance = Math.max(0, Math.min(rawBalance, WELCOME_COUPON_AMOUNT - usedAmount));
  return {
    ...data,
    uid: data.uid || uid,
    code: WELCOME_COUPON_CODE,
    label: data.label || 'Welcome Member Fee Discount',
    initialAmount: WELCOME_COUPON_AMOUNT,
    balance: cappedBalance,
    usedAmount,
    status: cappedBalance > 0 ? 'active' : 'exhausted',
  };
}

function serializeCoupon(data, uid) {
  const norm = normalizeCouponData(data, uid);
  if (!norm) return null;
  return {
    uid: norm.uid,
    code: norm.code,
    label: norm.label,
    initialAmount: norm.initialAmount,
    balance: norm.balance,
    usedAmount: norm.usedAmount,
    status: norm.status,
    createdAt: serializeTs(norm.createdAt),
    updatedAt: serializeTs(norm.updatedAt),
  };
}

function makeWelcomeCouponDoc(uid, now) {
  return {
    uid,
    code: WELCOME_COUPON_CODE,
    label: 'Welcome Member Fee Discount',
    initialAmount: WELCOME_COUPON_AMOUNT,
    balance: WELCOME_COUPON_AMOUNT,
    usedAmount: 0,
    status: 'active',
    createdAt: now,
    updatedAt: now,
  };
}

// ==================== DIRECT IN-APP EMAIL / PASSWORD AUTH ====================
app.post('/api/auth/register', async (req, res) => {
  try {
    const name = cleanString(req.body?.name, 100);
    const email = cleanString(req.body?.email, 160).toLowerCase();
    const password = String(req.body?.password || '');

    if (!name || name.length < 2) {
      return res.status(400).json({ error: 'Please enter your full name.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (password.length < 8 || password.length > 128) {
      return res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
    }
    if (email === ADMIN_EMAIL.toLowerCase()) {
      return res.status(403).json({
        error: 'The administrator account must sign in using Continue with Google.',
      });
    }

    const hashKey = emailKeyHash(email);
    const credRef = adminDb.collection('auth_credentials').doc(hashKey);
    const uid = `em_${hashKey.slice(0, 22)}`;
    const { salt, hash } = hashPassword(password);
    const now = Timestamp.now();
    const membershipCode = makeMembershipCode(uid);
    const welcomeCoupon = makeWelcomeCouponDoc(uid, now);

    await adminDb.runTransaction(async (tx) => {
      const existingCred = await tx.get(credRef);
      if (existingCred.exists) {
        const err = new Error('An account with this email already exists. Please sign in.');
        err.status = 409;
        throw err;
      }
      tx.set(credRef, { uid, email, name, salt, hash, createdAt: now, updatedAt: now });
      tx.set(adminDb.collection('users').doc(uid), {
        displayName: name,
        photoURL: '',
        role: 'member',
        activeLoansCount: 0,
        totalBorrowed: 0,
        memberSince: now,
        updatedAt: now,
      });
      tx.set(adminDb.collection('users_private').doc(uid), {
        email,
        phone: '',
        address: '',
        membershipCode,
        updatedAt: now,
      });
      tx.set(adminDb.collection('coupons').doc(uid), welcomeCoupon);
    });

    const token = await signSessionToken({ uid, email, name });
    res.status(201).json({
      token,
      user: { uid, email, displayName: name, photoURL: '', emailVerified: false, isAdmin: false, authMode: 'password' },
      coupon: serializeCoupon(welcomeCoupon, uid),
    });
  } catch (err) {
    console.error('POST /api/auth/register failed:', err.message);
    res.status(err.status || 500).json({ error: err.message || 'Unable to create your account right now.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const email = cleanString(req.body?.email, 160).toLowerCase();
    const password = String(req.body?.password || '');

    if (!email || !password) {
      return res.status(400).json({ error: 'Please enter both email and password.' });
    }
    if (email === ADMIN_EMAIL.toLowerCase()) {
      return res.status(403).json({
        error: 'The administrator account uses Continue with Google for security.',
      });
    }

    const credRef = adminDb.collection('auth_credentials').doc(emailKeyHash(email));
    const snap = await credRef.get();
    if (!snap.exists) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    const cred = snap.data();
    if (!verifyPassword(password, cred.salt, cred.hash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const profileSnap = await adminDb.collection('users').doc(cred.uid).get();
    const displayName = profileSnap.data()?.displayName || cred.name || 'Reader';
    const token = await signSessionToken({ uid: cred.uid, email: cred.email, name: displayName });

    res.json({
      token,
      user: {
        uid: cred.uid,
        email: cred.email,
        displayName,
        photoURL: profileSnap.data()?.photoURL || '',
        emailVerified: false,
        isAdmin: false,
        authMode: 'password',
      },
    });
  } catch (err) {
    console.error('POST /api/auth/login failed:', err.message);
    res.status(500).json({ error: 'Unable to sign in right now.' });
  }
});

app.post('/api/auth/change-password', requireAuth, async (req, res) => {
  try {
    if (req.user.authMode !== 'password') {
      return res.status(400).json({ error: 'Google Sign-In accounts manage passwords through Google.' });
    }
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');
    if (!currentPassword || newPassword.length < 8 || newPassword.length > 128) {
      return res.status(400).json({ error: 'New password must be between 8 and 128 characters.' });
    }
    const credRef = adminDb.collection('auth_credentials').doc(emailKeyHash(req.user.email));
    const snap = await credRef.get();
    if (!snap.exists) return res.status(404).json({ error: 'Account credentials not found.' });
    const cred = snap.data();
    if (!verifyPassword(currentPassword, cred.salt, cred.hash)) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }
    const { salt, hash } = hashPassword(newPassword);
    await credRef.update({ salt, hash, updatedAt: Timestamp.now() });
    const token = await signSessionToken({ uid: req.user.uid, email: req.user.email, name: req.user.name });
    res.json({ ok: true, token });
  } catch (err) {
    console.error('POST /api/auth/change-password failed:', err.message);
    res.status(500).json({ error: 'Unable to update password right now.' });
  }
});

app.get('/api/auth/me', requireAuth, async (req, res) => {
  res.json({
    user: {
      uid: req.user.uid,
      email: req.user.email,
      displayName: req.user.name,
      photoURL: req.user.picture || '',
      emailVerified: req.user.emailVerified,
      role: req.user.role || 'student',
      isAdmin: req.user.isAdmin,
      isStaff: Boolean(req.user.isStaff),
      authMode: req.user.authMode || 'google',
    },
  });
});

app.get('/api/me/state', requireAuth, async (req, res) => {
  try {
    const libraryId = getLibraryId(req);
    const settings = await getLibrarySettings(libraryId);
    const rzp = getRazorpayConfig();
    const isStaffOrAdmin = Boolean(req.user.isStaff || req.user.isAdmin);
    const loansQuery = isStaffOrAdmin
      ? adminDb.collection('loans').get()
      : adminDb.collection('loans').where('borrowerUid', '==', req.user.uid).get();
    const resQuery = isStaffOrAdmin
      ? adminDb.collection('reservations').get()
      : adminDb.collection('reservations').where('userUid', '==', req.user.uid).get();
    const rlQuery = adminDb.collection('reading_list').where('ownerId', '==', req.user.uid).get();

    const [loansSnap, resSnap, rlSnap, couponSnap] = await Promise.all([
      loansQuery,
      resQuery,
      rlQuery,
      adminDb.collection('coupons').doc(req.user.uid).get(),
    ]);
    res.json({
      loans: loansSnap.docs.map((d) => serializeLoan(d, settings.finePerDay)),
      reservations: resSnap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
        createdAt: serializeTs(d.data().createdAt),
        updatedAt: serializeTs(d.data().updatedAt),
      })),
      readingList: rlSnap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
        createdAt: serializeTs(d.data().createdAt),
        updatedAt: serializeTs(d.data().updatedAt),
      })),
      coupon: couponSnap.exists ? serializeCoupon(couponSnap.data(), req.user.uid) : null,
      settings: {
        ...settings,
        razorpayEnabled: rzp.enabled,
        razorpayWebhookEnabled: rzp.webhookEnabled,
      },
    });
  } catch (err) {
    console.error('GET /api/me/state failed:', err.message);
    res.status(500).json({ error: 'Unable to load your library account state.' });
  }
});

app.post('/api/me/reading-list', requireAuth, async (req, res) => {
  try {
    const bookId = cleanString(req.body?.bookId, 128);
    if (!bookId) return res.status(400).json({ error: 'Book ID is required.' });
    const ok = await ensureBookExistsInFirestore(bookId);
    if (!ok) return res.status(404).json({ error: 'Book not found.' });

    const existing = await adminDb
      .collection('reading_list')
      .where('ownerId', '==', req.user.uid)
      .where('bookId', '==', bookId)
      .limit(1)
      .get();
    if (!existing.empty) {
      const d = existing.docs[0];
      return res.json({ item: { id: d.id, ...d.data(), createdAt: serializeTs(d.data().createdAt), updatedAt: serializeTs(d.data().updatedAt) } });
    }

    const bookSnap = await adminDb.collection('books').doc(bookId).get();
    const book = bookSnap.data();
    const rawCover = cleanString(book?.coverUrl || '', 2048);
    const safeCover = isSafeUrl(rawCover) ? rawCover : '/images/cover-fiction.jpg';
    const now = Timestamp.now();
    const payload = {
      ownerId: req.user.uid,
      bookId,
      bookTitle: cleanString(book?.title || 'Book', 200),
      bookAuthor: cleanString(book?.author || '', 150),
      bookCategory: cleanString(book?.category || 'Fiction', 80),
      bookCoverUrl: safeCover,
      bookAccentColor: cleanString(book?.accentColor || '#1E4D3B', 20),
      note: '',
      createdAt: now,
      updatedAt: now,
    };
    const ref = await adminDb.collection('reading_list').add(payload);
    res.status(201).json({
      item: { id: ref.id, ...payload, createdAt: serializeTs(now), updatedAt: serializeTs(now) },
    });
  } catch (err) {
    console.error('POST /api/me/reading-list failed:', err.message);
    res.status(500).json({ error: 'Unable to save bookmark.' });
  }
});

app.patch('/api/me/reading-list/:id', requireAuth, async (req, res) => {
  try {
    const id = cleanString(req.params.id, 128);
    const note = cleanString(req.body?.note, 500);
    const ref = adminDb.collection('reading_list').doc(id);
    const snap = await ref.get();
    if (!snap.exists) return res.status(404).json({ error: 'Bookmark not found.' });
    if (snap.data()?.ownerId !== req.user.uid) return res.status(403).json({ error: 'Not authorized.' });
    await ref.update({ note, updatedAt: Timestamp.now() });
    res.json({ ok: true, id, note });
  } catch (err) {
    console.error('PATCH /api/me/reading-list/:id failed:', err.message);
    res.status(500).json({ error: 'Unable to save note.' });
  }
});

app.delete('/api/me/reading-list/:id', requireAuth, async (req, res) => {
  try {
    const id = cleanString(req.params.id, 128);
    const ref = adminDb.collection('reading_list').doc(id);
    const snap = await ref.get();
    if (!snap.exists) return res.status(404).json({ error: 'Bookmark not found.' });
    if (snap.data()?.ownerId !== req.user.uid) return res.status(403).json({ error: 'Not authorized.' });
    await ref.delete();
    res.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/me/reading-list/:id failed:', err.message);
    res.status(500).json({ error: 'Unable to remove bookmark.' });
  }
});

function getRazorpayConfig() {
  const keyId = String(process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = String(process.env.RAZORPAY_KEY_SECRET || '').trim();
  const webhookSecret = String(process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();
  return {
    keyId,
    keySecret,
    webhookSecret,
    enabled: Boolean(keyId && keySecret),
    webhookEnabled: Boolean(webhookSecret),
  };
}

// Library settings (authenticated — exposes UPI VPA, payee name & fine policy for checkout/payment UI)
app.get('/api/settings', requireAuth, async (req, res) => {
  try {
    await ensureCatalogSeeded();
    const settings = await getLibrarySettings();
    const rzp = getRazorpayConfig();
    res.json({
      settings: {
        ...settings,
        razorpayEnabled: rzp.enabled,
        razorpayWebhookEnabled: rzp.webhookEnabled,
      },
    });
  } catch (err) {
    console.error('GET /api/settings failed:', err.message);
    res.status(500).json({ error: 'Unable to load library settings' });
  }
});

// Admin: update library circulation & UPI settings
app.put('/api/admin/settings', requireAuth, requireAdmin, async (req, res) => {
  try {
    const upiId = cleanString(req.body?.upiId, 100);
    const payeeName = cleanString(req.body?.payeeName, 120);
    const finePerDay = Math.floor(Number(req.body?.finePerDay));
    const loanDurationDays = Math.floor(Number(req.body?.loanDurationDays));
    const maxActiveLoans = Math.floor(Number(req.body?.maxActiveLoans));
    const supportEmail = cleanString(req.body?.supportEmail || '', 160).toLowerCase();
    const supportPhone = cleanString(req.body?.supportPhone || '', 30);
    const libraryAddress = cleanString(req.body?.libraryAddress || '', 240);
    const gstin = cleanString(req.body?.gstin || '', 20).toUpperCase();

    if (!/^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/.test(upiId)) {
      return res.status(400).json({ error: 'Enter a valid UPI ID (e.g., libraryname@okicici or 9876543210@ybl)' });
    }
    if (!payeeName) {
      return res.status(400).json({ error: 'Payee display name is required' });
    }
    if (!Number.isFinite(finePerDay) || finePerDay < 1 || finePerDay > 500) {
      return res.status(400).json({ error: 'Daily fine must be between ₹1 and ₹500' });
    }
    if (!Number.isFinite(loanDurationDays) || loanDurationDays < 1 || loanDurationDays > 90) {
      return res.status(400).json({ error: 'Standard loan period must be between 1 and 90 days' });
    }
    if (!Number.isFinite(maxActiveLoans) || maxActiveLoans < 1 || maxActiveLoans > 20) {
      return res.status(400).json({ error: 'Max active loans must be between 1 and 20' });
    }
    if (supportEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supportEmail)) {
      return res.status(400).json({ error: 'Enter a valid support email address.' });
    }
    if (gstin && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(gstin)) {
      return res.status(400).json({ error: 'Enter a valid 15-character GSTIN (or leave blank).' });
    }

    const now = Timestamp.now();
    const payload = {
      upiId,
      payeeName,
      upiConfigured: upiId.toLowerCase() !== 'librisvault@upi',
      finePerDay,
      loanDurationDays,
      maxActiveLoans,
      supportEmail,
      supportPhone,
      libraryAddress,
      gstin,
      updatedAt: now,
    };
    await adminDb.collection('settings').doc('library').set(payload);
    invalidateSettingsCache();

    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'SETTINGS_UPDATED',
      entityType: 'settings',
      entityId: 'library',
      summary: `Updated UPI (${upiId}) and policy (₹${finePerDay}/day, ${loanDurationDays}d term, max ${maxActiveLoans})`,
    });

    res.json({ settings: { ...payload, updatedAt: serializeTs(now) } });
  } catch (err) {
    console.error('PUT /api/admin/settings failed:', err.message);
    res.status(500).json({ error: 'Failed to save settings' });
  }
});

app.post('/api/session/bootstrap', requireAuth, async (req, res) => {
  try {
    await ensureCatalogSeeded();
    const { uid, email, name, picture, isAdmin } = req.user;
    const role = isAdmin ? 'admin' : 'member';
    const userRef = adminDb.collection('users').doc(uid);
    const privRef = adminDb.collection('users_private').doc(uid);
    const couponRef = adminDb.collection('coupons').doc(uid);
    const now = Timestamp.now();

    const result = await adminDb.runTransaction(async (tx) => {
      const [userSnap, privSnap, couponSnap] = await Promise.all([
        tx.get(userRef),
        tx.get(privRef),
        tx.get(couponRef),
      ]);

      let profile;
      if (!userSnap.exists) {
        profile = {
          uid,
          displayName: name,
          photoURL: isSafeUrl(picture) ? picture : '',
          role,
          activeLoansCount: 0,
          totalBorrowed: 0,
          memberSince: now,
          updatedAt: now,
        };
        tx.set(userRef, profile);
      } else {
        const existing = userSnap.data();
        const updates = { role, updatedAt: now };
        if (!existing.photoURL && picture && isSafeUrl(picture)) updates.photoURL = picture;
        tx.update(userRef, updates);
        profile = { ...existing, ...updates };
      }

      let privateData;
      if (!privSnap.exists) {
        privateData = {
          uid,
          email: cleanString(email, 320),
          phone: '',
          address: '',
          membershipCode: makeMembershipCode(uid),
          updatedAt: now,
        };
        tx.set(privRef, privateData);
      } else {
        const existingPriv = privSnap.data();
        const updates = {
          email: cleanString(email || existingPriv.email || '', 320),
          updatedAt: now,
        };
        tx.update(privRef, updates);
        privateData = { ...existingPriv, ...updates };
      }

      let couponData;
      if (!couponSnap.exists) {
        couponData = makeWelcomeCouponDoc(uid, now);
        tx.set(couponRef, couponData);
      } else {
        couponData = couponSnap.data();
      }

      return { profile, privateData, couponData };
    });

    const settings = await getLibrarySettings(getLibraryId(req));
    const rzp = getRazorpayConfig();

    res.json({
      profile: {
        ...result.profile,
        memberSince: serializeTs(result.profile.memberSince),
        updatedAt: serializeTs(result.profile.updatedAt),
      },
      privateProfile: {
        ...result.privateData,
        updatedAt: serializeTs(result.privateData.updatedAt),
      },
      coupon: serializeCoupon(result.couponData, uid),
      settings: {
        ...settings,
        razorpayEnabled: rzp.enabled,
        razorpayWebhookEnabled: rzp.webhookEnabled,
      },
      role: req.user.role || (isAdmin ? 'admin' : 'student'),
      isStaff: Boolean(req.user.isStaff || isAdmin),
      isAdmin,
    });
  } catch (err) {
    console.error('POST /api/session/bootstrap failed:', err.message);
    res.status(500).json({ error: 'Unable to initialize member session' });
  }
});

app.put('/api/profile', requireAuth, async (req, res) => {
  try {
    const displayName = cleanString(req.body?.displayName, 120);
    const rawPhone = cleanString(req.body?.phone, 30);
    const address = cleanString(req.body?.address, 300);
    if (!displayName) {
      return res.status(400).json({ error: 'Display name is required' });
    }
    let phone = '';
    if (rawPhone) {
      if (!/^[+\d\s().-]+$/.test(rawPhone)) {
        return res.status(400).json({
          error: 'Please enter a valid 10–15 digit contact number (digits, +, spaces, or dashes only).',
        });
      }
      const digits = rawPhone.replace(/\D/g, '');
      if (digits.length === 10) {
        phone = `+91 ${digits}`;
      } else if (digits.length === 11 && digits.startsWith('0')) {
        phone = `+91 ${digits.slice(1)}`;
      } else if (digits.length >= 11 && digits.length <= 15) {
        phone = rawPhone.startsWith('+') ? `+${digits}` : `+${digits}`;
      } else {
        return res.status(400).json({
          error: 'Please enter a valid 10–15 digit contact number (e.g., +91 98765 43210).',
        });
      }
    }
    const now = Timestamp.now();
    const batch = adminDb.batch();
    batch.set(
      adminDb.collection('users').doc(req.user.uid),
      { displayName, updatedAt: now },
      { merge: true }
    );
    batch.set(
      adminDb.collection('users_private').doc(req.user.uid),
      { phone, address, updatedAt: now },
      { merge: true }
    );
    await batch.commit();
    res.json({ ok: true, displayName, phone, address });
  } catch (err) {
    console.error('PUT /api/profile failed:', err.message);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

// Admin: Create book
app.post('/api/books', requireAuth, requireStaff, async (req, res) => {
  try {
    const title = cleanString(req.body?.title, 200);
    const author = cleanString(req.body?.author, 150);
    const isbn = cleanString(req.body?.isbn, 32);
    const category = cleanString(req.body?.category, 80);
    const publisher = cleanString(req.body?.publisher, 120);
    const publishYear = Number(req.body?.publishYear) || new Date().getFullYear();
    const language = cleanString(req.body?.language, 60) || 'English';
    const shelfLocation = cleanString(req.body?.shelfLocation, 40);
    const description = cleanString(req.body?.description, 2000);
    const totalCopies = Math.floor(Number(req.body?.totalCopies));
    const ratingRaw = Number(req.body?.rating);
    const rating = Number.isFinite(ratingRaw) ? Math.min(5, Math.max(1, ratingRaw)) : 4.5;

    const categoryDefaults = {
      Fiction: { cover: '/images/cover-fiction.jpg', accent: '#1E4D3B' },
      Science: { cover: '/images/cover-science.jpg', accent: '#1E3246' },
      History: { cover: '/images/cover-history.jpg', accent: '#8B4A2B' },
      Technology: { cover: '/images/cover-tech.jpg', accent: '#2D4F5C' },
      Philosophy: { cover: '/images/cover-philosophy.jpg', accent: '#5B2A3A' },
      Economics: { cover: '/images/cover-business.jpg', accent: '#2E4C3E' },
    };
    const fallbackStyle = categoryDefaults[category] || categoryDefaults.Fiction;
    const rawCover = cleanString(req.body?.coverUrl, 2048);
    const coverUrl = rawCover && isSafeUrl(rawCover) ? rawCover : fallbackStyle.cover;
    const rawAccent = cleanString(req.body?.accentColor, 20);
    const accentColor = /^#[0-9a-fA-F]{6}$/.test(rawAccent) ? rawAccent : fallbackStyle.accent;

    if (!title || !author || !isbn || !category || !shelfLocation) {
      return res.status(400).json({ error: 'Title, author, ISBN, category, and shelf location are required' });
    }
    if (!Number.isFinite(totalCopies) || totalCopies < 1 || totalCopies > 500) {
      return res.status(400).json({ error: 'Total copies must be between 1 and 500' });
    }

    const now = Timestamp.now();
    const docRef = adminDb.collection('books').doc();
    const payload = {
      title,
      author,
      isbn,
      category,
      publisher,
      publishYear,
      language,
      shelfLocation,
      description,
      coverUrl,
      accentColor,
      totalCopies,
      availableCopies: totalCopies,
      borrowedCount: 0,
      rating,
      createdByUid: req.user.uid,
      createdAt: now,
      updatedAt: now,
    };
    await docRef.set(payload);
    invalidateCatalogCache();

    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'BOOK_ADDED',
      entityType: 'book',
      entityId: docRef.id,
      summary: `Added "${title}" by ${author} (${totalCopies} copies, shelf ${shelfLocation})`,
    });

    res.status(201).json({
      book: { id: docRef.id, ...payload, createdAt: serializeTs(now), updatedAt: serializeTs(now) },
    });
  } catch (err) {
    console.error('POST /api/books failed:', err.message);
    res.status(500).json({ error: 'Failed to add book' });
  }
});

// Admin: Update book
app.put('/api/books/:id', requireAuth, requireStaff, async (req, res) => {
  try {
    const bookId = cleanString(req.params.id, 128);
    await ensureBookExistsInFirestore(bookId);
    const bookRef = adminDb.collection('books').doc(bookId);

    const updated = await adminDb.runTransaction(async (tx) => {
      const snap = await tx.get(bookRef);
      if (!snap.exists) {
        const error = new Error('Book not found');
        error.status = 404;
        throw error;
      }
      const existing = snap.data();
      const title = cleanString(req.body?.title ?? existing.title, 200);
      const author = cleanString(req.body?.author ?? existing.author, 150);
      const isbn = cleanString(req.body?.isbn ?? existing.isbn, 32);
      const category = cleanString(req.body?.category ?? existing.category, 80);
      const publisher = cleanString(req.body?.publisher ?? existing.publisher ?? '', 120);
      const publishYear = Number(req.body?.publishYear ?? existing.publishYear) || new Date().getFullYear();
      const language = cleanString(req.body?.language ?? existing.language ?? 'English', 60);
      const shelfLocation = cleanString(req.body?.shelfLocation ?? existing.shelfLocation, 40);
      const description = cleanString(req.body?.description ?? existing.description ?? '', 2000);
      const newTotal = Math.floor(Number(req.body?.totalCopies ?? existing.totalCopies));
      const ratingRaw = Number(req.body?.rating ?? existing.rating ?? 4.5);
      const rating = Number.isFinite(ratingRaw) ? Math.min(5, Math.max(1, ratingRaw)) : 4.5;

      const rawCover = cleanString(req.body?.coverUrl ?? existing.coverUrl ?? '', 2048);
      if (rawCover && !isSafeUrl(rawCover)) {
        const error = new Error('Invalid cover image URL');
        error.status = 400;
        throw error;
      }

      if (!title || !author || !isbn || !category || !shelfLocation) {
        const error = new Error('Required fields cannot be empty');
        error.status = 400;
        throw error;
      }
      const currentlyLoaned = Number(existing.totalCopies || 0) - Number(existing.availableCopies || 0);
      if (!Number.isFinite(newTotal) || newTotal < Math.max(1, currentlyLoaned) || newTotal > 500) {
        const error = new Error(`Total copies must be between ${Math.max(1, currentlyLoaned)} (currently loaned) and 500`);
        error.status = 400;
        throw error;
      }

      const newAvailable = newTotal - currentlyLoaned;
      const now = Timestamp.now();
      const updates = {
        title,
        author,
        isbn,
        category,
        publisher,
        publishYear,
        language,
        shelfLocation,
        description,
        coverUrl: rawCover || existing.coverUrl || '/images/cover-fiction.jpg',
        totalCopies: newTotal,
        availableCopies: newAvailable,
        rating,
        updatedAt: now,
      };
      tx.update(bookRef, updates);
      return { id: bookId, ...existing, ...updates };
    });
    invalidateCatalogCache();

    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'BOOK_UPDATED',
      entityType: 'book',
      entityId: bookId,
      summary: `Updated "${updated.title}" (${updated.availableCopies}/${updated.totalCopies} available)`,
    });

    res.json({
      book: { ...updated, createdAt: serializeTs(updated.createdAt), updatedAt: serializeTs(updated.updatedAt) },
    });
  } catch (err) {
    console.error('PUT /api/books/:id failed:', err.message);
    res.status(err.status || 500).json({ error: err.message || 'Failed to update book' });
  }
});

// Admin: Delete book
app.delete('/api/books/:id', requireAuth, requireStaff, async (req, res) => {
  try {
    const bookId = cleanString(req.params.id, 128);
    const activeLoans = await adminDb
      .collection('loans')
      .where('bookId', '==', bookId)
      .where('status', 'in', ['issued', 'overdue'])
      .limit(1)
      .get();

    if (!activeLoans.empty) {
      return res.status(409).json({
        error: 'Cannot delete a book with active borrowed copies. Return all loans first.',
      });
    }

    const bookRef = adminDb.collection('books').doc(bookId);
    const snap = await bookRef.get();
    const bundled = BUNDLED_BOOKS_MAP.get(bookId);
    if (!snap.exists && !bundled) return res.status(404).json({ error: 'Book not found' });
    const title = snap.exists ? snap.data().title : bundled.title;
    if (bundled) {
      await bookRef.set({ deleted: true, title, deletedAt: Timestamp.now() }, { merge: true });
    } else {
      await bookRef.delete();
    }
    invalidateCatalogCache();

    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'BOOK_DELETED',
      entityType: 'book',
      entityId: bookId,
      summary: `Removed "${title}" from catalog`,
    });

    res.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/books/:id failed:', err.message);
    res.status(500).json({ error: 'Failed to delete book' });
  }
});

// Modern transactional batch check-out (1–5 books in one circulation receipt!)
async function performCheckoutTransaction({ bookIds, targetUid, issuedByUid, durationDays, notes, maxLoans }) {
  const uniqueBookIds = [...new Set(bookIds.map((id) => cleanString(id, 128)).filter(Boolean))];
  if (uniqueBookIds.length === 0 || uniqueBookIds.length > maxLoans) {
    const err = new Error(`Select between 1 and ${maxLoans} books to check out.`);
    err.status = 400;
    throw err;
  }

  await Promise.all(uniqueBookIds.map((id) => ensureBookExistsInFirestore(id)));

  const userRef = adminDb.collection('users').doc(targetUid);
  const privRef = adminDb.collection('users_private').doc(targetUid);
  const receiptCode = makeReceiptCode('OUT');

  const txResult = await adminDb.runTransaction(async (tx) => {
    const [userSnap, privSnap] = await Promise.all([tx.get(userRef), tx.get(privRef)]);
    if (!userSnap.exists) {
      const err = new Error('Member profile not found. Member must sign in once first.');
      err.status = 404;
      throw err;
    }
    const member = userSnap.data();
    const priv = privSnap.exists ? privSnap.data() : {};
    const currentActive = Number(member.activeLoansCount || 0);

    if (currentActive + uniqueBookIds.length > maxLoans) {
      const err = new Error(
        `Borrowing limit exceeded: ${member.displayName} has ${currentActive}/${maxLoans} active loans and can borrow at most ${Math.max(0, maxLoans - currentActive)} more.`
      );
      err.status = 409;
      throw err;
    }

    const bookRefs = uniqueBookIds.map((id) => adminDb.collection('books').doc(id));
    const bookSnaps = await Promise.all(bookRefs.map((ref) => tx.get(ref)));

    const activeLoanQuery = adminDb
      .collection('loans')
      .where('borrowerUid', '==', targetUid)
      .where('status', 'in', ['issued', 'overdue']);
    const activeLoanSnap = await tx.get(activeLoanQuery);
    const alreadyBorrowedIds = new Set(activeLoanSnap.docs.map((d) => d.data().bookId));

    const readyResQuery = adminDb
      .collection('reservations')
      .where('status', '==', 'ready');
    const readyResSnap = await tx.get(readyResQuery);
    const readyByBook = new Map();
    for (const rDoc of readyResSnap.docs) {
      const r = rDoc.data();
      if (!readyByBook.has(r.bookId)) readyByBook.set(r.bookId, []);
      readyByBook.get(r.bookId).push({ id: rDoc.id, ref: rDoc.ref, userUid: r.userUid });
    }

    const now = Timestamp.now();
    const dueDate = Timestamp.fromMillis(now.toMillis() + durationDays * 24 * 60 * 60 * 1000);
    const createdLoans = [];

    for (let i = 0; i < bookSnaps.length; i += 1) {
      const bSnap = bookSnaps[i];
      if (!bSnap.exists) {
        const err = new Error(`Book not found (${uniqueBookIds[i]}).`);
        err.status = 404;
        throw err;
      }
      const book = bSnap.data();
      const avail = Number(book.availableCopies || 0);
      if (avail <= 0) {
        const err = new Error(`"${book.title}" has no copies left on shelf. Place a hold instead.`);
        err.status = 409;
        throw err;
      }
      if (alreadyBorrowedIds.has(bSnap.id)) {
        const err = new Error(`"${book.title}" is already checked out to this member.`);
        err.status = 409;
        throw err;
      }
      const readyHolds = readyByBook.get(bSnap.id) || [];
      const borrowerHold = readyHolds.find((h) => h.userUid === targetUid);
      if (readyHolds.length >= avail && !borrowerHold) {
        const err = new Error(`"${book.title}" is currently held on reservation for another student.`);
        err.status = 409;
        throw err;
      }
      if (borrowerHold) {
        tx.update(borrowerHold.ref, { status: 'fulfilled', updatedAt: now });
      }

      const loanRef = adminDb.collection('loans').doc();
      const loanData = {
        bookId: bSnap.id,
        bookTitle: book.title,
        bookAuthor: book.author,
        bookIsbn: book.isbn || '',
        bookShelf: book.shelfLocation || '',
        bookCoverUrl: book.coverUrl || '/images/cover-fiction.jpg',
        bookAccentColor: book.accentColor || '#1E4D3B',
        borrowerUid: targetUid,
        borrowerName: member.displayName || 'Reader',
        issuedByUid,
        receiptCode,
        issuedAt: now,
        dueDate,
        renewCount: 0,
        status: 'issued',
        fineAmount: 0,
        finePaid: false,
        paymentStatus: 'none',
        paymentRef: '',
        paymentId: '',
        paymentMethod: '',
        notes,
        updatedAt: now,
      };
      tx.set(loanRef, loanData);
      tx.update(bookRefs[i], {
        availableCopies: FieldValue.increment(-1),
        borrowedCount: FieldValue.increment(1),
        updatedAt: now,
      });
      createdLoans.push({
        id: loanRef.id,
        ...loanData,
        issuedAt: serializeTs(now),
        dueDate: serializeTs(dueDate),
        updatedAt: serializeTs(now),
      });
    }

    tx.update(userRef, {
      activeLoansCount: FieldValue.increment(createdLoans.length),
      totalBorrowed: FieldValue.increment(createdLoans.length),
      updatedAt: now,
    });

    return {
      receipt: {
        type: 'CHECK_OUT',
        receiptCode,
        timestamp: serializeTs(now),
        dueDate: serializeTs(dueDate),
        durationDays,
        borrowerName: member.displayName || 'Reader',
        membershipCode: priv.membershipCode || makeMembershipCode(targetUid),
        items: createdLoans.map((l) => ({
          loanId: l.id,
          bookId: l.bookId,
          title: l.bookTitle,
          author: l.bookAuthor,
          isbn: l.bookIsbn,
          shelfLocation: l.bookShelf,
        })),
      },
      loans: createdLoans,
    };
  });
  invalidateCatalogCache();
  return txResult;
}

// Single checkout (backwards-compatible)
app.post('/api/loans/checkout', requireAuth, async (req, res) => {
  try {
    const settings = await getLibrarySettings();
    const bookId = cleanString(req.body?.bookId, 128);
    if (!bookId) return res.status(400).json({ error: 'Book ID is required' });
    const notes = cleanString(req.body?.notes, 500);
    const customDaysRaw = Number(req.body?.durationDays);
    const durationDays =
      req.user.isAdmin && Number.isFinite(customDaysRaw) && customDaysRaw >= 1 && customDaysRaw <= 90
        ? Math.floor(customDaysRaw)
        : settings.loanDurationDays;
    const targetUid =
      req.user.isAdmin && req.body?.borrowerUid
        ? cleanString(req.body.borrowerUid, 128)
        : req.user.uid;

    const result = await performCheckoutTransaction({
      bookIds: [bookId],
      targetUid,
      issuedByUid: req.user.uid,
      durationDays,
      notes,
      maxLoans: settings.maxActiveLoans,
    });

    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'BOOK_ISSUED',
      entityType: 'loan',
      entityId: result.loans[0].id,
      summary: `Checked out "${result.loans[0].bookTitle}" to ${result.receipt.borrowerName} (${result.receipt.receiptCode})`,
    });

    res.status(201).json({ loan: result.loans[0], receipt: result.receipt });
  } catch (err) {
    console.error('POST /api/loans/checkout failed:', err.message);
    res.status(err.status || 500).json({ error: err.message || 'Unable to check out book' });
  }
});

// Batch checkout (modern circulation kiosk)
app.post('/api/loans/batch-checkout', requireAuth, async (req, res) => {
  try {
    const settings = await getLibrarySettings();
    const bookIds = Array.isArray(req.body?.bookIds) ? req.body.bookIds : [];
    const notes = cleanString(req.body?.notes, 500);
    const customDaysRaw = Number(req.body?.durationDays);
    const durationDays =
      req.user.isAdmin && Number.isFinite(customDaysRaw) && customDaysRaw >= 1 && customDaysRaw <= 90
        ? Math.floor(customDaysRaw)
        : settings.loanDurationDays;
    const targetUid =
      req.user.isAdmin && req.body?.borrowerUid
        ? cleanString(req.body.borrowerUid, 128)
        : req.user.uid;

    const result = await performCheckoutTransaction({
      bookIds,
      targetUid,
      issuedByUid: req.user.uid,
      durationDays,
      notes,
      maxLoans: settings.maxActiveLoans,
    });

    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'BATCH_CHECKOUT',
      entityType: 'loan',
      entityId: result.receipt.receiptCode,
      summary: `Checked out ${result.loans.length} book(s) to ${result.receipt.borrowerName} (${result.receipt.receiptCode})`,
    });

    res.status(201).json(result);
  } catch (err) {
    console.error('POST /api/loans/batch-checkout failed:', err.message);
    res.status(err.status || 500).json({ error: err.message || 'Unable to complete batch check-out' });
  }
});

// ==================== WELCOME COUPON & E-COMMERCE CART CHECKOUT ====================
app.get('/api/coupons/me', requireAuth, async (req, res) => {
  try {
    const couponRef = adminDb.collection('coupons').doc(req.user.uid);
    let snap = await couponRef.get();
    if (!snap.exists) {
      const now = Timestamp.now();
      const doc = makeWelcomeCouponDoc(req.user.uid, now);
      try {
        await couponRef.create(doc);
        return res.json({ coupon: serializeCoupon(doc, req.user.uid) });
      } catch {
        snap = await couponRef.get();
      }
    }
    res.json({ coupon: snap.exists ? serializeCoupon(snap.data(), req.user.uid) : null });
  } catch (err) {
    console.error('GET /api/coupons/me failed:', err.message);
    res.status(500).json({ error: 'Unable to load coupon wallet' });
  }
});

app.post('/api/cart/checkout', requireAuth, async (req, res) => {
  try {
    const settings = await getLibrarySettings();
    const rawIds = Array.isArray(req.body?.bookIds) ? req.body.bookIds : [];
    const uniqueBookIds = [...new Set(rawIds.map((id) => cleanString(id, 128)).filter(Boolean))];
    if (uniqueBookIds.length === 0 || uniqueBookIds.length > settings.maxActiveLoans) {
      return res.status(400).json({ error: `Your cart can contain between 1 and ${settings.maxActiveLoans} books.` });
    }

    const reqDays = Math.floor(Number(req.body?.durationDays) || 14);
    const allowedDays = Object.keys(DURATION_FEES).map(Number);
    const durationDays = allowedDays.includes(reqDays) ? reqDays : 14;
    const unitFee = DURATION_FEES[durationDays];
    const subtotal = uniqueBookIds.length * unitFee;
    const applyCoupon = req.body?.applyCoupon !== false;
    const couponCode = cleanString(req.body?.couponCode || WELCOME_COUPON_CODE, 32).toUpperCase();

    if (applyCoupon && couponCode && couponCode !== WELCOME_COUPON_CODE) {
      return res.status(400).json({ error: `Unknown coupon code "${couponCode}". Use ${WELCOME_COUPON_CODE}.` });
    }

    await Promise.all(uniqueBookIds.map((id) => ensureBookExistsInFirestore(id)));

    const userRef = adminDb.collection('users').doc(req.user.uid);
    const privRef = adminDb.collection('users_private').doc(req.user.uid);
    const couponRef = adminDb.collection('coupons').doc(req.user.uid);
    const receiptCode = makeReceiptCode('ORD');

    const txResult = await adminDb.runTransaction(async (tx) => {
      const [userSnap, privSnap, couponSnap] = await Promise.all([
        tx.get(userRef),
        tx.get(privRef),
        tx.get(couponRef),
      ]);
      if (!userSnap.exists) {
        const err = new Error('Member profile not found. Please sign in again.');
        err.status = 404;
        throw err;
      }
      const member = userSnap.data();
      const priv = privSnap.exists ? privSnap.data() : {};
      const currentActive = Number(member.activeLoansCount || 0);
      if (currentActive + uniqueBookIds.length > settings.maxActiveLoans) {
        const err = new Error(
          `Borrowing limit exceeded: you have ${currentActive}/${settings.maxActiveLoans} active books and can borrow ${Math.max(0, settings.maxActiveLoans - currentActive)} more.`
        );
        err.status = 409;
        throw err;
      }

      const bookRefs = uniqueBookIds.map((id) => adminDb.collection('books').doc(id));
      const bookSnaps = await Promise.all(bookRefs.map((ref) => tx.get(ref)));
      const activeLoanSnap = await tx.get(
        adminDb
          .collection('loans')
          .where('borrowerUid', '==', req.user.uid)
          .where('status', 'in', ['issued', 'overdue'])
      );
      const alreadyBorrowedIds = new Set(activeLoanSnap.docs.map((d) => d.data().bookId));

      const now = Timestamp.now();
      const dueDate = Timestamp.fromMillis(now.toMillis() + durationDays * 24 * 60 * 60 * 1000);

      let couponData = couponSnap.exists
        ? normalizeCouponData(couponSnap.data(), req.user.uid)
        : makeWelcomeCouponDoc(req.user.uid, now);
      let discountApplied = 0;
      if (applyCoupon && Number(couponData.balance || 0) > 0) {
        discountApplied = Math.min(subtotal, Number(couponData.balance));
        couponData = {
          ...couponData,
          balance: Number(couponData.balance) - discountApplied,
          usedAmount: Number(couponData.usedAmount || 0) + discountApplied,
          status: Number(couponData.balance) - discountApplied > 0 ? 'active' : 'exhausted',
          updatedAt: now,
        };
        tx.set(couponRef, couponData);
      } else if (!couponSnap.exists || couponSnap.data()?.initialAmount !== WELCOME_COUPON_AMOUNT) {
        tx.set(couponRef, { ...couponData, updatedAt: now });
      }

      const netPayable = Math.max(0, subtotal - discountApplied);
      const createdLoans = [];

      for (let i = 0; i < bookSnaps.length; i += 1) {
        const bSnap = bookSnaps[i];
        if (!bSnap.exists || bSnap.data()?.deleted === true) {
          const err = new Error(`Book not found (${uniqueBookIds[i]}).`);
          err.status = 404;
          throw err;
        }
        const book = bSnap.data();
        if (Number(book.availableCopies || 0) <= 0) {
          const err = new Error(`"${book.title}" is out of stock. Remove it from cart or place a hold.`);
          err.status = 409;
          throw err;
        }
        if (alreadyBorrowedIds.has(bSnap.id)) {
          const err = new Error(`"${book.title}" is already checked out to your account.`);
          err.status = 409;
          throw err;
        }

        const loanRef = adminDb.collection('loans').doc();
        const isPrimaryFeeLoan = i === 0 && netPayable > 0;
        const loanData = {
          bookId: bSnap.id,
          bookTitle: book.title,
          bookAuthor: book.author,
          bookIsbn: book.isbn || '',
          bookShelf: book.shelfLocation || '',
          bookCoverUrl: book.coverUrl || '/images/cover-fiction.jpg',
          bookAccentColor: book.accentColor || '#1E4D3B',
          borrowerUid: req.user.uid,
          borrowerName: member.displayName || req.user.name || 'Reader',
          issuedByUid: req.user.uid,
          receiptCode,
          issuedAt: now,
          dueDate,
          renewCount: 0,
          status: 'issued',
          orderUnitFee: unitFee,
          checkoutFeeDue: isPrimaryFeeLoan ? netPayable : 0,
          overdueFine: 0,
          fineAmount: isPrimaryFeeLoan ? netPayable : 0,
          finePaid: !isPrimaryFeeLoan,
          paymentStatus: isPrimaryFeeLoan ? 'due' : discountApplied > 0 ? 'paid' : 'none',
          paymentRef: !isPrimaryFeeLoan && discountApplied > 0 ? WELCOME_COUPON_CODE : '',
          paymentId: '',
          paymentMethod: !isPrimaryFeeLoan && discountApplied > 0 ? 'coupon' : '',
          notes: `Cart order (${durationDays} days · ₹${unitFee}/book${discountApplied > 0 ? ` · ${WELCOME_COUPON_CODE} applied` : ''})`,
          updatedAt: now,
        };
        tx.set(loanRef, loanData);
        tx.update(bookRefs[i], {
          availableCopies: FieldValue.increment(-1),
          borrowedCount: FieldValue.increment(1),
          updatedAt: now,
        });
        createdLoans.push({
          id: loanRef.id,
          ...loanData,
          issuedAt: serializeTs(now),
          dueDate: serializeTs(dueDate),
          updatedAt: serializeTs(now),
        });
      }

      tx.update(userRef, {
        activeLoansCount: FieldValue.increment(createdLoans.length),
        totalBorrowed: FieldValue.increment(createdLoans.length),
        updatedAt: now,
      });

      if (discountApplied > 0) {
        const payRef = adminDb.collection('payments').doc();
        tx.set(payRef, {
          loanId: createdLoans[0].id,
          bookId: createdLoans[0].bookId,
          bookTitle:
            createdLoans.length > 1
              ? `${createdLoans[0].bookTitle} (+${createdLoans.length - 1} more)`
              : createdLoans[0].bookTitle,
          payerUid: req.user.uid,
          payerName: member.displayName || req.user.name || 'Reader',
          amount: discountApplied,
          method: 'coupon',
          upiId: '',
          utrRef: WELCOME_COUPON_CODE,
          status: 'verified',
          rejectionReason: '',
          verifiedByUid: 'system-coupon',
          verifiedAt: now,
          createdAt: now,
          updatedAt: now,
        });
      }

      return {
        receipt: {
          type: 'CHECK_OUT',
          receiptCode,
          timestamp: serializeTs(now),
          dueDate: serializeTs(dueDate),
          durationDays,
          borrowerName: member.displayName || req.user.name || 'Reader',
          membershipCode: priv.membershipCode || makeMembershipCode(req.user.uid),
          subtotal,
          discountApplied,
          couponCode: discountApplied > 0 ? WELCOME_COUPON_CODE : '',
          netPayable,
          fineAmount: netPayable,
          items: createdLoans.map((l) => ({
            loanId: l.id,
            bookId: l.bookId,
            title: l.bookTitle,
            author: l.bookAuthor,
            isbn: l.bookIsbn,
            shelfLocation: l.bookShelf,
            unitFee,
          })),
        },
        loans: createdLoans,
        coupon: serializeCoupon(couponData, req.user.uid),
        payableNow: netPayable,
        primaryLoanId: netPayable > 0 ? createdLoans[0].id : null,
      };
    });

    invalidateCatalogCache();
    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'CART_CHECKOUT',
      entityType: 'loan',
      entityId: txResult.receipt.receiptCode,
      summary: `Cart order ${txResult.receipt.receiptCode}: ${txResult.loans.length} book(s), ₹${subtotal} subtotal, -₹${txResult.receipt.discountApplied} ${WELCOME_COUPON_CODE}, net ₹${txResult.payableNow}`,
    });

    res.status(201).json(txResult);
  } catch (err) {
    console.error('POST /api/cart/checkout failed:', err.message);
    res.status(err.status || 500).json({ error: err.message || 'Unable to complete cart checkout' });
  }
});

// Apply WELCOME10 coupon balance toward any overdue fine / pending checkout fee
app.post('/api/coupons/apply-fine', requireAuth, async (req, res) => {
  try {
    const settings = await getLibrarySettings();
    const loanId = cleanString(req.body?.loanId, 128);
    if (!loanId) return res.status(400).json({ error: 'Loan ID is required.' });

    const loanRef = adminDb.collection('loans').doc(loanId);
    const couponRef = adminDb.collection('coupons').doc(req.user.uid);
    const paymentRef = adminDb.collection('payments').doc();

    const outcome = await adminDb.runTransaction(async (tx) => {
      const [loanSnap, couponSnap] = await Promise.all([tx.get(loanRef), tx.get(couponRef)]);
      if (!loanSnap.exists) {
        const err = new Error('Loan record not found.');
        err.status = 404;
        throw err;
      }
      const loan = loanSnap.data();
      if (!req.user.isAdmin && loan.borrowerUid !== req.user.uid) {
        const err = new Error('Not authorized for this loan.');
        err.status = 403;
        throw err;
      }
      if (loan.finePaid === true) {
        const err = new Error('This due is already paid.');
        err.status = 409;
        throw err;
      }
      const effective = serializeLoan(loanSnap, settings.finePerDay);
      const dueAmount = Math.max(0, Math.round(Number(effective.fineAmount || 0)));
      if (dueAmount <= 0) {
        const err = new Error('No payable fee or fine is due on this loan.');
        err.status = 400;
        throw err;
      }
      const now = Timestamp.now();
      const coupon = couponSnap.exists
        ? normalizeCouponData(couponSnap.data(), req.user.uid)
        : makeWelcomeCouponDoc(req.user.uid, now);
      const avail = Math.max(0, Number(coupon.balance || 0));
      if (avail <= 0) {
        const err = new Error('Your WELCOME10 coupon balance is already used up.');
        err.status = 409;
        throw err;
      }

      const applied = Math.min(dueAmount, avail);
      const remainingDue = Math.max(0, dueAmount - applied);
      const updatedCoupon = {
        ...coupon,
        balance: avail - applied,
        usedAmount: Number(coupon.usedAmount || 0) + applied,
        status: avail - applied > 0 ? 'active' : 'exhausted',
        updatedAt: now,
      };
      tx.set(couponRef, updatedCoupon);

      const prevCheckoutFee = Math.max(0, Number(loan.checkoutFeeDue || 0));
      const newCheckoutFee = remainingDue === 0 ? 0 : Math.max(0, prevCheckoutFee - applied);
      tx.update(loanRef, {
        checkoutFeeDue: newCheckoutFee,
        fineAmount: remainingDue === 0 ? dueAmount : remainingDue,
        finePaid: remainingDue === 0,
        paymentStatus: remainingDue === 0 ? 'paid' : 'due',
        paymentMethod: remainingDue === 0 ? 'coupon' : loan.paymentMethod || '',
        paymentRef: remainingDue === 0 ? WELCOME_COUPON_CODE : loan.paymentRef || '',
        updatedAt: now,
      });

      tx.set(paymentRef, {
        loanId,
        bookId: loan.bookId || '',
        bookTitle: loan.bookTitle || '',
        payerUid: req.user.uid,
        payerName: req.user.name,
        amount: applied,
        method: 'coupon',
        upiId: '',
        utrRef: WELCOME_COUPON_CODE,
        status: 'verified',
        rejectionReason: '',
        verifiedByUid: 'system-coupon',
        verifiedAt: now,
        createdAt: now,
        updatedAt: now,
      });

      return {
        applied,
        remainingDue,
        paidInFull: remainingDue === 0,
        coupon: serializeCoupon(updatedCoupon, req.user.uid),
        bookTitle: loan.bookTitle || '',
      };
    });

    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'COUPON_APPLIED',
      entityType: 'payment',
      entityId: paymentRef.id,
      summary: `Applied ₹${outcome.applied} ${WELCOME_COUPON_CODE} to "${outcome.bookTitle}" (remaining due ₹${outcome.remainingDue})`,
    });

    res.json({ ok: true, ...outcome });
  } catch (err) {
    console.error('POST /api/coupons/apply-fine failed:', err.message);
    res.status(err.status || 500).json({ error: err.message || 'Unable to apply coupon' });
  }
});

// Enhanced Check-In / Return with condition inspection, dynamic fine rate, receipt, & hold promotion
app.post('/api/loans/:id/return', requireAuth, async (req, res) => {
  try {
    const settings = await getLibrarySettings();
    const loanId = cleanString(req.params.id, 128);
    const allowedConditions = new Set(['good', 'minor_wear', 'damaged', 'lost']);
    const rawCondition = cleanString(req.body?.condition, 20) || 'good';
    const condition = allowedConditions.has(rawCondition) ? rawCondition : 'good';
    const returnNote = cleanString(req.body?.notes, 500);
    const loanRef = adminDb.collection('loans').doc(loanId);
    const receiptCode = makeReceiptCode('RET');

    const outcome = await adminDb.runTransaction(async (tx) => {
      const loanSnap = await tx.get(loanRef);
      if (!loanSnap.exists) {
        const error = new Error('Loan record not found');
        error.status = 404;
        throw error;
      }
      const loan = loanSnap.data();
      if (!req.user.isAdmin && loan.borrowerUid !== req.user.uid) {
        const error = new Error('Not authorized to check in this loan');
        error.status = 403;
        throw error;
      }
      if (loan.status === 'returned') {
        const error = new Error('This book has already been checked in');
        error.status = 409;
        throw error;
      }

      const bookRef = adminDb.collection('books').doc(loan.bookId);
      const userRef = adminDb.collection('users').doc(loan.borrowerUid);
      const waitingResQuery = adminDb
        .collection('reservations')
        .where('bookId', '==', loan.bookId)
        .where('status', '==', 'waiting')
        .limit(25);

      const [bookSnap, userSnap, waitingSnap] = await Promise.all([
        tx.get(bookRef),
        tx.get(userRef),
        tx.get(waitingResQuery),
      ]);

      const now = Timestamp.now();
      const { overdueDays, fineAmount: overdueFine } = computeOverdueFine(loan.dueDate, settings.finePerDay, now);
      const unpaidCheckoutFee = !loan.finePaid ? Math.max(0, Number(loan.checkoutFeeDue || 0)) : 0;
      const fineAmount = unpaidCheckoutFee + overdueFine;

      tx.update(loanRef, {
        status: 'returned',
        returnedAt: now,
        conditionOnReturn: condition,
        receiptCode,
        overdueFine,
        checkoutFeeDue: unpaidCheckoutFee,
        fineAmount,
        finePaid: fineAmount === 0,
        paymentStatus: fineAmount === 0 ? (loan.paymentStatus === 'paid' ? 'paid' : 'none') : 'due',
        notes: returnNote || loan.notes || '',
        updatedAt: now,
      });

      if (bookSnap.exists && condition !== 'lost') {
        const b = bookSnap.data();
        const nextAvailable = Math.min(
          Number(b.totalCopies || 1),
          Number(b.availableCopies || 0) + 1
        );
        tx.update(bookRef, {
          availableCopies: nextAvailable,
          updatedAt: now,
        });
      }

      if (userSnap.exists) {
        const u = userSnap.data();
        tx.update(userRef, {
          activeLoansCount: Math.max(0, Number(u.activeLoansCount || 0) - 1),
          updatedAt: now,
        });
      }

      let promotedHold = null;
      if (!waitingSnap.empty && condition !== 'lost') {
        const sortedDocs = [...waitingSnap.docs].sort((a, b) => {
          const aMs = a.data().createdAt?.toMillis?.() ?? 0;
          const bMs = b.data().createdAt?.toMillis?.() ?? 0;
          return aMs - bMs;
        });
        const nextRes = sortedDocs[0];
        const nextData = nextRes.data();
        tx.update(nextRes.ref, { status: 'ready', updatedAt: now });
        promotedHold = {
          id: nextRes.id,
          userName: nextData.userName,
          bookTitle: nextData.bookTitle,
        };
      }

      return {
        loanId,
        bookId: loan.bookId,
        bookTitle: loan.bookTitle,
        bookAuthor: loan.bookAuthor,
        bookIsbn: loan.bookIsbn || '',
        bookShelf: loan.bookShelf || '',
        borrowerName: loan.borrowerName,
        borrowerUid: loan.borrowerUid,
        condition,
        overdueDays,
        fineAmount,
        promotedHold,
        receipt: {
          type: 'CHECK_IN',
          receiptCode,
          timestamp: serializeTs(now),
          borrowerName: loan.borrowerName,
          condition,
          overdueDays,
          fineAmount,
          items: [
            {
              loanId,
              bookId: loan.bookId,
              title: loan.bookTitle,
              author: loan.bookAuthor,
              isbn: loan.bookIsbn || '',
              shelfLocation: loan.bookShelf || '',
            },
          ],
        },
      };
    });
    invalidateCatalogCache();

    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'BOOK_RETURNED',
      entityType: 'loan',
      entityId: outcome.loanId,
      summary: `Checked in "${outcome.bookTitle}" from ${outcome.borrowerName} [${condition}]${outcome.fineAmount > 0 ? ` (fine ₹${outcome.fineAmount})` : ''}`,
    });

    res.json({ ok: true, ...outcome });
  } catch (err) {
    console.error('POST /api/loans/:id/return failed:', err.message);
    res.status(err.status || 500).json({ error: err.message || 'Unable to check in book' });
  }
});

// Renew loan
app.post('/api/loans/:id/renew', requireAuth, async (req, res) => {
  try {
    const loanId = cleanString(req.params.id, 128);
    const loanRef = adminDb.collection('loans').doc(loanId);

    const outcome = await adminDb.runTransaction(async (tx) => {
      const snap = await tx.get(loanRef);
      if (!snap.exists) {
        const error = new Error('Loan record not found');
        error.status = 404;
        throw error;
      }
      const loan = snap.data();
      if (!req.user.isAdmin && !req.user.isStaff && loan.borrowerUid !== req.user.uid) {
        const error = new Error('Not authorized to renew this loan');
        error.status = 403;
        throw error;
      }
      if (loan.status === 'returned') {
        const error = new Error('Returned books cannot be renewed');
        error.status = 409;
        throw error;
      }
      if (loan.dueDate.toMillis() < Date.now()) {
        const error = new Error('Overdue books must be returned before borrowing again');
        error.status = 409;
        throw error;
      }
      if (Number(loan.renewCount || 0) >= MAX_RENEWALS) {
        const error = new Error(`Maximum renewal limit (${MAX_RENEWALS}) reached`);
        error.status = 409;
        throw error;
      }

      const waitingSnap = await tx.get(
        adminDb
          .collection('reservations')
          .where('bookId', '==', loan.bookId)
          .where('status', '==', 'waiting')
          .limit(1)
      );
      if (!waitingSnap.empty) {
        const error = new Error('Cannot renew: another student is waiting in the reservation queue for this title.');
        error.status = 409;
        throw error;
      }

      const now = Timestamp.now();
      const newDue = Timestamp.fromMillis(
        loan.dueDate.toMillis() + RENEW_DURATION_DAYS * 24 * 60 * 60 * 1000
      );
      tx.update(loanRef, {
        dueDate: newDue,
        renewCount: FieldValue.increment(1),
        updatedAt: now,
      });

      return {
        loanId,
        bookTitle: loan.bookTitle,
        newDueDate: serializeTs(newDue),
        renewCount: Number(loan.renewCount || 0) + 1,
      };
    });

    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'LOAN_RENEWED',
      entityType: 'loan',
      entityId: outcome.loanId,
      summary: `Renewed "${outcome.bookTitle}" (renewal #${outcome.renewCount})`,
    });

    res.json({ ok: true, ...outcome });
  } catch (err) {
    console.error('POST /api/loans/:id/renew failed:', err.message);
    res.status(err.status || 500).json({ error: err.message || 'Unable to renew loan' });
  }
});

// Member / Admin: Submit UPI UTR transaction reference for a fine (awaits librarian verification)
app.post('/api/payments/upi-submit', requireAuth, async (req, res) => {
  try {
    const settings = await getLibrarySettings();
    const loanId = cleanString(req.body?.loanId, 128);
    const utrRef = cleanString(req.body?.utrRef, 64).replace(/\s+/g, '').toUpperCase();

    if (!loanId) return res.status(400).json({ error: 'Loan ID is required' });
    if (!/^[A-Z0-9]{8,35}$/.test(utrRef)) {
      return res.status(400).json({
        error: 'Enter a valid 8–35 character UPI Transaction / UTR Reference ID (e.g., 435612345678).',
      });
    }

    const loanRef = adminDb.collection('loans').doc(loanId);
    const paymentRef = adminDb.collection('payments').doc();

    const payment = await adminDb.runTransaction(async (tx) => {
      const snap = await tx.get(loanRef);
      if (!snap.exists) {
        const err = new Error('Loan record not found');
        err.status = 404;
        throw err;
      }
      const loan = snap.data();
      if (!req.user.isAdmin && loan.borrowerUid !== req.user.uid) {
        const err = new Error('Not authorized to submit payment for this loan');
        err.status = 403;
        throw err;
      }
      if (loan.finePaid) {
        const err = new Error('This fine is already marked paid.');
        err.status = 409;
        throw err;
      }
      const serialized = serializeLoan(snap, settings.finePerDay);
      const amount = Number(serialized.fineAmount || 0);
      if (amount <= 0) {
        const err = new Error('No pending fine on this loan.');
        err.status = 400;
        throw err;
      }
      if (loan.paymentStatus === 'pending_verification') {
        const err = new Error('A UPI reference is already pending librarian verification for this loan.');
        err.status = 409;
        throw err;
      }

      const now = Timestamp.now();
      const payData = {
        loanId,
        bookId: loan.bookId,
        bookTitle: loan.bookTitle,
        payerUid: loan.borrowerUid,
        payerName: loan.borrowerName,
        amount,
        method: 'upi',
        upiId: settings.upiId,
        utrRef,
        status: 'pending_verification',
        rejectionReason: '',
        verifiedByUid: '',
        createdAt: now,
        updatedAt: now,
      };
      tx.set(paymentRef, payData);
      tx.update(loanRef, {
        fineAmount: amount,
        paymentStatus: 'pending_verification',
        paymentRef: utrRef,
        paymentId: paymentRef.id,
        paymentMethod: 'upi',
        updatedAt: now,
      });

      return { id: paymentRef.id, ...payData, createdAt: serializeTs(now), updatedAt: serializeTs(now) };
    });

    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'UPI_SUBMITTED',
      entityType: 'payment',
      entityId: payment.id,
      summary: `UPI Ref ${utrRef} (₹${payment.amount}) submitted for "${payment.bookTitle}"`,
    });

    res.status(201).json({ payment });
  } catch (err) {
    console.error('POST /api/payments/upi-submit failed:', err.message);
    res.status(err.status || 500).json({ error: err.message || 'Unable to submit UPI payment reference' });
  }
});

// Admin: Verify or reject a submitted UPI payment
app.post('/api/payments/:id/verify', requireAuth, requireStaff, async (req, res) => {
  try {
    const paymentId = cleanString(req.params.id, 128);
    const decision = cleanString(req.body?.decision, 16);
    const reason = cleanString(req.body?.reason, 300);
    if (decision !== 'verify' && decision !== 'reject') {
      return res.status(400).json({ error: 'Decision must be verify or reject' });
    }

    const paymentRef = adminDb.collection('payments').doc(paymentId);

    const outcome = await adminDb.runTransaction(async (tx) => {
      const pSnap = await tx.get(paymentRef);
      if (!pSnap.exists) {
        const err = new Error('Payment record not found');
        err.status = 404;
        throw err;
      }
      const p = pSnap.data();
      if (p.status !== 'pending_verification') {
        const err = new Error(`Payment already ${p.status}`);
        err.status = 409;
        throw err;
      }
      const loanRef = adminDb.collection('loans').doc(p.loanId);
      const lSnap = await tx.get(loanRef);
      const now = Timestamp.now();

      if (decision === 'verify') {
        tx.update(paymentRef, {
          status: 'verified',
          verifiedByUid: req.user.uid,
          verifiedAt: now,
          updatedAt: now,
        });
        if (lSnap.exists) {
          tx.update(loanRef, {
            checkoutFeeDue: 0,
            finePaid: true,
            paymentStatus: 'paid',
            updatedAt: now,
          });
        }
      } else {
        tx.update(paymentRef, {
          status: 'rejected',
          rejectionReason: reason || 'Transaction ID could not be matched in bank statement',
          verifiedByUid: req.user.uid,
          verifiedAt: now,
          updatedAt: now,
        });
        if (lSnap.exists) {
          tx.update(loanRef, {
            finePaid: false,
            paymentStatus: 'rejected',
            updatedAt: now,
          });
        }
      }
      return { paymentId, decision, amount: p.amount, bookTitle: p.bookTitle, payerName: p.payerName, utrRef: p.utrRef };
    });

    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: outcome.decision === 'verify' ? 'UPI_VERIFIED' : 'UPI_REJECTED',
      entityType: 'payment',
      entityId: outcome.paymentId,
      summary: `${outcome.decision === 'verify' ? 'Verified' : 'Rejected'} UPI ${outcome.utrRef} (₹${outcome.amount}) from ${outcome.payerName}`,
    });

    res.json({ ok: true, ...outcome });
  } catch (err) {
    console.error('POST /api/payments/:id/verify failed:', err.message);
    res.status(err.status || 500).json({ error: err.message || 'Unable to process payment verification' });
  }
});

// ==================== RAZORPAY GATEWAY (OPTIONAL, AUTO-ENABLES WITH ENV KEYS) ====================
function safeTimingEqualHex(expectedHex, receivedHex) {
  try {
    const a = Buffer.from(String(expectedHex || ''), 'hex');
    const b = Buffer.from(String(receivedHex || ''), 'hex');
    if (a.length === 0 || a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

async function settleRazorpayPayment({ orderId, paymentId, loanIdHint = '', source = 'verify', actorUid = 'system', actorName = 'Razorpay' }) {
  const payDocId = `rzp_${orderId}`;
  const payRef = adminDb.collection('payments').doc(payDocId);

  const outcome = await adminDb.runTransaction(async (tx) => {
    const pSnap = await tx.get(payRef);
    const pData = pSnap.exists ? pSnap.data() : null;
    const loanId = pData?.loanId || loanIdHint;
    if (!loanId) {
      const err = new Error('Associated loan not found for Razorpay order.');
      err.status = 404;
      throw err;
    }
    const loanRef = adminDb.collection('loans').doc(loanId);
    const lSnap = await tx.get(loanRef);
    if (!lSnap.exists) {
      const err = new Error('Loan record not found.');
      err.status = 404;
      throw err;
    }
    const loan = lSnap.data();
    const now = Timestamp.now();

    if (pData?.status === 'verified' || loan.finePaid === true) {
      return {
        alreadySettled: true,
        paymentId: payDocId,
        loanId,
        amount: pData?.amount || Number(loan.fineAmount || 0),
        bookTitle: loan.bookTitle || '',
        payerName: pData?.payerName || loan.borrowerName || 'Member',
      };
    }

    const amount = pData?.amount || Number(loan.fineAmount || 0);
    if (pSnap.exists) {
      tx.update(payRef, {
        status: 'verified',
        utrRef: paymentId,
        razorpayPaymentId: paymentId,
        verifiedByUid: actorUid,
        verifiedAt: now,
        settlementSource: source,
        updatedAt: now,
      });
    } else {
      tx.set(payRef, {
        loanId,
        bookId: loan.bookId || '',
        bookTitle: loan.bookTitle || '',
        payerUid: loan.borrowerUid || '',
        payerName: loan.borrowerName || 'Member',
        amount,
        method: 'razorpay',
        upiId: '',
        utrRef: paymentId,
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
        status: 'verified',
        rejectionReason: '',
        verifiedByUid: actorUid,
        verifiedAt: now,
        settlementSource: source,
        createdAt: now,
        updatedAt: now,
      });
    }

    tx.update(loanRef, {
      checkoutFeeDue: 0,
      fineAmount: amount,
      finePaid: true,
      paymentStatus: 'paid',
      paymentMethod: 'razorpay',
      paymentRef: paymentId,
      paymentId: payDocId,
      updatedAt: now,
    });

    const receiptCode = makeReceiptCode('INV');
    const receipt = {
      type: 'PAYMENT_RECEIPT',
      receiptCode,
      timestamp: now.toDate().toISOString(),
      borrowerName: pData?.payerName || loan.borrowerName || 'Member',
      paymentMethod: 'Razorpay UPI / Gateway',
      paymentRef: paymentId,
      amountPaid: amount,
      items: [
        {
          loanId,
          title: loan.bookTitle || 'Library Fine',
          author: loan.bookAuthor || '',
          isbn: loan.bookIsbn || '',
        },
      ],
    };

    return {
      alreadySettled: false,
      paymentId: payDocId,
      loanId,
      amount,
      bookTitle: loan.bookTitle || '',
      payerName: pData?.payerName || loan.borrowerName || 'Member',
      receipt,
    };
  });

  if (!outcome.alreadySettled) {
    await logActivity({
      actorUid,
      actorName,
      action: 'RAZORPAY_VERIFIED',
      entityType: 'payment',
      entityId: outcome.paymentId,
      summary: `Razorpay payment ${paymentId} (₹${outcome.amount}) settled via ${source} for "${outcome.bookTitle}"`,
    });
  }
  return outcome;
}

app.post('/api/payments/razorpay/order', requireAuth, async (req, res) => {
  try {
    const rzp = getRazorpayConfig();
    if (!rzp.enabled) {
      return res.status(503).json({
        error: 'Razorpay keys are not configured yet. Please use the UPI QR option or set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.',
      });
    }
    const settings = await getLibrarySettings();
    const loanId = cleanString(req.body?.loanId, 128);
    if (!loanId) return res.status(400).json({ error: 'Loan ID is required.' });

    const loanRef = adminDb.collection('loans').doc(loanId);
    const loanSnap = await loanRef.get();
    if (!loanSnap.exists) return res.status(404).json({ error: 'Loan not found.' });
    const loan = loanSnap.data();

    if (!req.user.isAdmin && loan.borrowerUid !== req.user.uid) {
      return res.status(403).json({ error: 'Not authorized to pay fine for this loan.' });
    }
    if (loan.finePaid === true) {
      return res.status(409).json({ error: 'This fine has already been paid.' });
    }

    const effective = serializeLoan(loanSnap, settings.finePerDay);
    const amountInr = Math.max(0, Math.round(Number(effective.fineAmount || 0)));
    if (amountInr <= 0) {
      return res.status(400).json({ error: 'No payable fine is due on this loan.' });
    }
    const amountPaise = amountInr * 100;
    const receipt = `LV-${loanId.slice(0, 12)}-${Date.now().toString().slice(-6)}`;

    const basicAuth = Buffer.from(`${rzp.keyId}:${rzp.keySecret}`).toString('base64');
    const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
        receipt,
        notes: {
          loanId,
          borrowerUid: loan.borrowerUid || req.user.uid,
          bookTitle: String(loan.bookTitle || '').slice(0, 80),
        },
      }),
      signal: AbortSignal.timeout(12000),
    });
    const order = await rzpRes.json().catch(() => null);
    if (!rzpRes.ok || !order?.id) {
      console.error('Razorpay order error:', order?.error?.description || rzpRes.status);
      return res.status(502).json({ error: 'Unable to create Razorpay order right now. Please try UPI QR.' });
    }

    const now = Timestamp.now();
    await adminDb.collection('payments').doc(`rzp_${order.id}`).set({
      loanId,
      bookId: loan.bookId || '',
      bookTitle: loan.bookTitle || '',
      payerUid: req.user.uid,
      payerName: req.user.name,
      amount: amountInr,
      method: 'razorpay',
      upiId: '',
      utrRef: order.id,
      razorpayOrderId: order.id,
      status: 'pending_gateway',
      rejectionReason: '',
      verifiedByUid: '',
      verifiedAt: null,
      createdAt: now,
      updatedAt: now,
    });

    res.status(201).json({
      keyId: rzp.keyId,
      orderId: order.id,
      amountPaise,
      amountInr,
      currency: 'INR',
      receipt,
      payeeName: settings.payeeName || 'LibrisVault Library',
      bookTitle: loan.bookTitle || 'Library Fine',
    });
  } catch (err) {
    console.error('POST /api/payments/razorpay/order failed:', err.message);
    res.status(500).json({ error: 'Unable to initialize Razorpay checkout' });
  }
});

app.post('/api/payments/razorpay/verify', requireAuth, async (req, res) => {
  try {
    const rzp = getRazorpayConfig();
    if (!rzp.enabled) {
      return res.status(503).json({ error: 'Razorpay is not configured on the server.' });
    }
    const loanId = cleanString(req.body?.loanId, 128);
    const orderId = cleanString(req.body?.razorpay_order_id, 128);
    const paymentId = cleanString(req.body?.razorpay_payment_id, 128);
    const signature = cleanString(req.body?.razorpay_signature, 256);

    if (!loanId || !orderId || !paymentId || !signature) {
      return res.status(400).json({ error: 'Missing Razorpay verification fields.' });
    }

    const expected = crypto
      .createHmac('sha256', rzp.keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    if (!safeTimingEqualHex(expected, signature)) {
      return res.status(400).json({ error: 'Invalid payment signature. Please contact the desk if debited.' });
    }

    const outcome = await settleRazorpayPayment({
      orderId,
      paymentId,
      loanIdHint: loanId,
      source: 'checkout_verify',
      actorUid: req.user.uid,
      actorName: req.user.name,
    });
    res.json({ ok: true, ...outcome });
  } catch (err) {
    console.error('POST /api/payments/razorpay/verify failed:', err.message);
    res.status(err.status || 500).json({ error: err.message || 'Unable to verify Razorpay payment' });
  }
});

app.post('/api/payments/razorpay/webhook', async (req, res) => {
  try {
    const rzp = getRazorpayConfig();
    if (!rzp.webhookEnabled) {
      return res.status(503).json({ error: 'Razorpay webhook secret not configured.' });
    }
    const signature = cleanString(req.headers['x-razorpay-signature'] || '', 256);
    if (!signature || !req.rawBody) {
      return res.status(400).json({ error: 'Missing webhook signature or payload.' });
    }

    const expected = crypto
      .createHmac('sha256', rzp.webhookSecret)
      .update(req.rawBody)
      .digest('hex');

    if (!safeTimingEqualHex(expected, signature)) {
      return res.status(401).json({ error: 'Invalid webhook signature.' });
    }

    const event = String(req.body?.event || '');
    const paymentEntity = req.body?.payload?.payment?.entity || {};
    const orderEntity = req.body?.payload?.order?.entity || {};
    const orderId = cleanString(paymentEntity.order_id || orderEntity.id || '', 128);
    const paymentId = cleanString(paymentEntity.id || '', 128);
    const loanIdHint = cleanString(paymentEntity.notes?.loanId || orderEntity.notes?.loanId || '', 128);

    if ((event === 'payment.captured' || event === 'order.paid') && orderId && paymentId) {
      await settleRazorpayPayment({
        orderId,
        paymentId,
        loanIdHint,
        source: `webhook:${event}`,
        actorUid: 'razorpay-webhook',
        actorName: 'Razorpay Webhook',
      });
    } else if (event === 'payment.failed' && orderId) {
      const payRef = adminDb.collection('payments').doc(`rzp_${orderId}`);
      const pSnap = await payRef.get();
      if (pSnap.exists && pSnap.data()?.status === 'pending_gateway') {
        await payRef.update({
          status: 'rejected',
          rejectionReason: cleanString(paymentEntity.error_description || 'Payment failed at gateway', 200),
          updatedAt: Timestamp.now(),
        });
      }
    }

    res.json({ ok: true, event });
  } catch (err) {
    console.error('POST /api/payments/razorpay/webhook failed:', err.message);
    res.status(500).json({ error: 'Webhook processing error' });
  }
});

// Admin: Instant desk fine collection (Cash / Card / Verified UPI)
app.post('/api/loans/:id/pay-fine', requireAuth, requireStaff, async (req, res) => {
  try {
    const settings = await getLibrarySettings();
    const loanId = cleanString(req.params.id, 128);
    const methodRaw = cleanString(req.body?.method, 16) || 'cash';
    const method = ['cash', 'card', 'upi'].includes(methodRaw) ? methodRaw : 'cash';
    const utrRef = cleanString(req.body?.utrRef, 64).toUpperCase();
    const loanRef = adminDb.collection('loans').doc(loanId);
    const paymentRef = adminDb.collection('payments').doc();

    const outcome = await adminDb.runTransaction(async (tx) => {
      const snap = await tx.get(loanRef);
      if (!snap.exists) {
        const err = new Error('Loan record not found');
        err.status = 404;
        throw err;
      }
      const loan = snap.data();
      const serialized = serializeLoan(snap, settings.finePerDay);
      const amount = Number(serialized.fineAmount || 0);
      const now = Timestamp.now();

      tx.update(loanRef, {
        checkoutFeeDue: 0,
        fineAmount: amount,
        finePaid: true,
        paymentStatus: 'paid',
        paymentMethod: method,
        paymentRef: utrRef || `DESK-${makeReceiptCode('PAY')}`,
        paymentId: paymentRef.id,
        updatedAt: now,
      });

      tx.set(paymentRef, {
        loanId,
        bookId: loan.bookId,
        bookTitle: loan.bookTitle,
        payerUid: loan.borrowerUid,
        payerName: loan.borrowerName,
        amount,
        method,
        upiId: method === 'upi' ? settings.upiId : '',
        utrRef: utrRef || `DESK-${method.toUpperCase()}`,
        status: 'verified',
        rejectionReason: '',
        verifiedByUid: req.user.uid,
        verifiedAt: now,
        createdAt: now,
        updatedAt: now,
      });

      return { amount, method, borrowerName: loan.borrowerName, bookTitle: loan.bookTitle };
    });

    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'FINE_COLLECTED',
      entityType: 'loan',
      entityId: loanId,
      summary: `Collected ₹${outcome.amount} (${outcome.method.toUpperCase()}) from ${outcome.borrowerName} for "${outcome.bookTitle}"`,
    });

    res.json({ ok: true, ...outcome });
  } catch (err) {
    console.error('POST /api/loans/:id/pay-fine failed:', err.message);
    res.status(err.status || 500).json({ error: err.message || 'Unable to mark fine as paid' });
  }
});

// Reservations
app.post('/api/reservations', requireAuth, async (req, res) => {
  try {
    const bookId = cleanString(req.body?.bookId, 128);
    if (!bookId) return res.status(400).json({ error: 'Book ID is required' });

    await ensureBookExistsInFirestore(bookId);
    const bookRef = adminDb.collection('books').doc(bookId);
    const resRef = adminDb.collection('reservations').doc();

    const created = await adminDb.runTransaction(async (tx) => {
      const bookSnap = await tx.get(bookRef);
      if (!bookSnap.exists) {
        const error = new Error('Book not found');
        error.status = 404;
        throw error;
      }
      const book = bookSnap.data();
      if (Number(book.availableCopies || 0) > 0) {
        const error = new Error('Copies are currently available — borrow directly instead of holding.');
        error.status = 409;
        throw error;
      }

      const dupSnap = await tx.get(
        adminDb
          .collection('reservations')
          .where('bookId', '==', bookId)
          .where('userUid', '==', req.user.uid)
          .where('status', 'in', ['waiting', 'ready'])
          .limit(1)
      );
      if (!dupSnap.empty) {
        const error = new Error('You already have an active hold on this book.');
        error.status = 409;
        throw error;
      }

      const now = Timestamp.now();
      const payload = {
        bookId,
        bookTitle: book.title,
        bookAuthor: book.author,
        userUid: req.user.uid,
        userName: req.user.name,
        status: 'waiting',
        createdAt: now,
        updatedAt: now,
      };
      tx.set(resRef, payload);
      return { id: resRef.id, ...payload };
    });

    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'HOLD_PLACED',
      entityType: 'reservation',
      entityId: created.id,
      summary: `${req.user.name} placed a hold on "${created.bookTitle}"`,
    });

    res.status(201).json({
      reservation: { ...created, createdAt: serializeTs(created.createdAt), updatedAt: serializeTs(created.updatedAt) },
    });
  } catch (err) {
    console.error('POST /api/reservations failed:', err.message);
    res.status(err.status || 500).json({ error: err.message || 'Unable to place hold' });
  }
});

app.post('/api/reservations/:id/cancel', requireAuth, async (req, res) => {
  try {
    const resId = cleanString(req.params.id, 128);
    const ref = adminDb.collection('reservations').doc(resId);
    const snap = await ref.get();
    if (!snap.exists) return res.status(404).json({ error: 'Hold request not found' });
    const data = snap.data();
    if (!req.user.isAdmin && data.userUid !== req.user.uid) {
      return res.status(403).json({ error: 'Not authorized to cancel this hold' });
    }
    if (data.status === 'fulfilled' || data.status === 'cancelled') {
      return res.status(409).json({ error: 'Hold is already closed' });
    }
    await ref.update({ status: 'cancelled', updatedAt: Timestamp.now() });
    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'HOLD_CANCELLED',
      entityType: 'reservation',
      entityId: resId,
      summary: `Cancelled hold on "${data.bookTitle}"`,
    });
    res.json({ ok: true });
  } catch (err) {
    console.error('POST /api/reservations/:id/cancel failed:', err.message);
    res.status(500).json({ error: 'Unable to cancel hold' });
  }
});

app.post('/api/reservations/:id/fulfill', requireAuth, async (req, res) => {
  try {
    const settings = await getLibrarySettings();
    const resId = cleanString(req.params.id, 128);
    const resRef = adminDb.collection('reservations').doc(resId);
    const receiptCode = makeReceiptCode('OUT');

    const outcome = await adminDb.runTransaction(async (tx) => {
      const resSnap = await tx.get(resRef);
      if (!resSnap.exists) {
        const error = new Error('Hold request not found');
        error.status = 404;
        throw error;
      }
      const hold = resSnap.data();
      if (!req.user.isAdmin && hold.userUid !== req.user.uid) {
        const error = new Error('Not authorized to claim this hold');
        error.status = 403;
        throw error;
      }
      if (hold.status !== 'ready') {
        const error = new Error('This hold is not ready for pickup yet');
        error.status = 409;
        throw error;
      }

      const bookRef = adminDb.collection('books').doc(hold.bookId);
      const userRef = adminDb.collection('users').doc(hold.userUid);
      const [bookSnap, userSnap] = await Promise.all([tx.get(bookRef), tx.get(userRef)]);
      if (!bookSnap.exists) {
        const error = new Error('Book no longer exists');
        error.status = 404;
        throw error;
      }
      const book = bookSnap.data();
      if (Number(book.availableCopies || 0) <= 0) {
        const error = new Error('No copies are currently available');
        error.status = 409;
        throw error;
      }

      const now = Timestamp.now();
      const dueDate = Timestamp.fromMillis(now.toMillis() + settings.loanDurationDays * 24 * 60 * 60 * 1000);
      const loanRef = adminDb.collection('loans').doc();

      tx.set(loanRef, {
        bookId: hold.bookId,
        bookTitle: book.title,
        bookAuthor: book.author,
        bookIsbn: book.isbn || '',
        bookShelf: book.shelfLocation || '',
        bookCoverUrl: book.coverUrl || '/images/cover-fiction.jpg',
        bookAccentColor: book.accentColor || '#1E4D3B',
        borrowerUid: hold.userUid,
        borrowerName: hold.userName,
        issuedByUid: req.user.uid,
        receiptCode,
        issuedAt: now,
        dueDate,
        renewCount: 0,
        status: 'issued',
        fineAmount: 0,
        finePaid: false,
        paymentStatus: 'none',
        paymentRef: '',
        paymentId: '',
        paymentMethod: '',
        notes: 'Fulfilled from hold queue',
        updatedAt: now,
      });

      tx.update(bookRef, {
        availableCopies: FieldValue.increment(-1),
        borrowedCount: FieldValue.increment(1),
        updatedAt: now,
      });

      if (userSnap.exists) {
        tx.update(userRef, {
          activeLoansCount: FieldValue.increment(1),
          totalBorrowed: FieldValue.increment(1),
          updatedAt: now,
        });
      }

      tx.update(resRef, { status: 'fulfilled', updatedAt: now });
      return { loanId: loanRef.id, bookTitle: book.title, userName: hold.userName, receiptCode };
    });
    invalidateCatalogCache();

    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'HOLD_FULFILLED',
      entityType: 'reservation',
      entityId: resId,
      summary: `Claimed hold for "${outcome.bookTitle}" (${outcome.userName})`,
    });

    res.json({ ok: true, ...outcome });
  } catch (err) {
    console.error('POST /api/reservations/:id/fulfill failed:', err.message);
    res.status(err.status || 500).json({ error: err.message || 'Unable to claim hold' });
  }
});

// Admin overview endpoint (metrics, members, payments, settings, activity logs)
app.get('/api/admin/overview', requireAuth, requireStaff, async (req, res) => {
  try {
    const libraryId = getLibraryId(req);
    const settings = await getLibrarySettings(libraryId);
    const [mergedCatalog, loansSnap, usersSnap, privSnap, resSnap, paySnap, logsSnap, couponsSnap] = await Promise.all([
      getMergedCatalog(),
      adminDb.collection('loans').get(),
      adminDb.collection('users').get(),
      adminDb.collection('users_private').get(),
      adminDb.collection('reservations').where('status', 'in', ['waiting', 'ready']).get(),
      adminDb.collection('payments').orderBy('createdAt', 'desc').limit(50).get(),
      adminDb.collection('activity_logs').orderBy('createdAt', 'desc').limit(30).get(),
      adminDb.collection('coupons').get(),
    ]);

    let couponsActive = 0;
    let couponDiscountUsed = 0;
    for (const d of couponsSnap.docs) {
      const c = normalizeCouponData(d.data(), d.id);
      if (c && c.balance > 0) couponsActive += 1;
      if (c) couponDiscountUsed += c.usedAmount;
    }

    const allBooks = mergedCatalog.books;
    const privMap = new Map();
    for (const d of privSnap.docs) privMap.set(d.id, d.data());

    const totalTitles = allBooks.length;
    let totalCopies = 0;
    let availableCopies = 0;
    for (const b of allBooks) {
      totalCopies += Number(b.totalCopies || 0);
      availableCopies += Number(b.availableCopies || 0);
    }

    let activeLoans = 0;
    let overdueLoans = 0;
    let unpaidFines = 0;
    let collectedFines = 0;
    const enrichedLoans = [];
    for (const d of loansSnap.docs) {
      const l = serializeLoan(d, settings.finePerDay);
      if (l.status === 'issued') activeLoans += 1;
      if (l.status === 'overdue') {
        activeLoans += 1;
        overdueLoans += 1;
      }
      if (l.fineAmount > 0) {
        if (l.finePaid) collectedFines += l.fineAmount;
        else unpaidFines += l.fineAmount;
      }
      const p = privMap.get(l.borrowerUid) || {};
      enrichedLoans.push({
        ...l,
        borrowerEmail: p.email || '',
        borrowerPhone: p.phone || '',
      });
    }

    const payments = paySnap.docs.map(serializePayment);
    const pendingPaymentsCount = payments.filter((p) => p.status === 'pending_verification').length;

    const members = usersSnap.docs.map((d) => {
      const u = d.data();
      const p = privMap.get(d.id) || {};
      return {
        uid: d.id,
        displayName: u.displayName,
        photoURL: u.photoURL || '',
        role: u.role || 'member',
        activeLoansCount: Number(u.activeLoansCount || 0),
        totalBorrowed: Number(u.totalBorrowed || 0),
        memberSince: serializeTs(u.memberSince),
        email: p.email || '',
        phone: p.phone || '',
        address: p.address || '',
        membershipCode: p.membershipCode || '',
      };
    });

    const recentLogs = logsSnap.docs.map((d) => {
      const g = d.data();
      return {
        id: d.id,
        actorName: g.actorName,
        action: g.action,
        entityType: g.entityType,
        summary: g.summary,
        createdAt: serializeTs(g.createdAt),
      };
    });

    const categoryMap = new Map();
    const topBooks = [...allBooks]
      .sort((a, b) => Number(b.borrowedCount || 0) - Number(a.borrowedCount || 0))
      .slice(0, 6)
      .map((b) => ({
        id: b.id,
        title: b.title,
        author: b.author,
        isbn: b.isbn,
        category: b.category || 'Other',
        shelfLocation: b.shelfLocation,
        totalCopies: Number(b.totalCopies || 0),
        availableCopies: Number(b.availableCopies || 0),
        borrowedCount: Number(b.borrowedCount || 0),
        rating: Number(b.rating || 4.5),
      }));
    for (const b of allBooks) {
      const cat = b.category || 'Other';
      categoryMap.set(cat, (categoryMap.get(cat) || 0) + Number(b.totalCopies || 0));
    }
    const categoryBreakdown = [...categoryMap.entries()]
      .map(([category, copies]) => ({ category, copies }))
      .sort((a, b) => b.copies - a.copies);

    const returnedLoans = Math.max(0, loansSnap.size - activeLoans);
    const loanBreakdown = {
      issued: Math.max(0, activeLoans - overdueLoans),
      overdue: overdueLoans,
      returned: returnedLoans,
    };

    const rzp = getRazorpayConfig();
    const threeDaysFromNow = Date.now() + 3 * 24 * 60 * 60 * 1000;
    const reminderLoans = enrichedLoans
      .filter((l) => {
        if (l.status === 'overdue') return true;
        if (!l.finePaid && Number(l.fineAmount || 0) > 0) return true;
        if (l.status === 'issued' && l.dueDate) {
          const dueMs = new Date(l.dueDate).getTime();
          return !Number.isNaN(dueMs) && dueMs <= threeDaysFromNow;
        }
        return false;
      })
      .sort((a, b) => {
        const score = (x) => (x.status === 'overdue' ? 0 : !x.finePaid && x.fineAmount > 0 ? 1 : 2);
        return score(a) - score(b) || new Date(a.dueDate || 0) - new Date(b.dueDate || 0);
      });

    res.json({
      metrics: {
        totalTitles,
        totalCopies,
        availableCopies,
        activeLoans,
        overdueLoans,
        activeHolds: resSnap.size,
        totalMembers: members.length,
        unpaidFines,
        collectedFines,
        pendingPaymentsCount,
        couponsIssued: couponsSnap.size,
        couponsActive,
        couponDiscountUsed,
      },
      analytics: {
        categoryBreakdown,
        topBooks,
        loanBreakdown,
      },
      members,
      payments,
      settings: {
        ...settings,
        razorpayEnabled: rzp.enabled,
        razorpayWebhookEnabled: rzp.webhookEnabled,
      },
      recentLogs,
      reminderLoans,
      exportBooks: allBooks.map((b) => ({
        id: b.id,
        title: b.title,
        author: b.author,
        isbn: b.isbn,
        category: b.category || 'Other',
        shelfLocation: b.shelfLocation,
        totalCopies: Number(b.totalCopies || 0),
        availableCopies: Number(b.availableCopies || 0),
        borrowedCount: Number(b.borrowedCount || 0),
        rating: Number(b.rating || 4.5),
      })),
      exportLoans: enrichedLoans,
    });
  } catch (err) {
    console.error('GET /api/admin/overview failed:', err.message);
    res.status(500).json({ error: 'Unable to load overview metrics' });
  }
});

// Multi-Library Tenancy APIs (College & School Branches)
app.get('/api/libraries', async (_req, res) => {
  try {
    await ensureDefaultLibrary();
    const snap = await adminDb.collection('libraries').get();
    const libraries = snap.docs
      .map((d) => {
        const l = d.data();
        return {
          id: d.id,
          name: l.name || 'LibrisVault Campus Library',
          code: l.code || 'LV-MAIN',
          institutionType: l.institutionType || 'College',
          logoUrl: l.logoUrl || '/favicon.svg',
          upiId: l.upiId || DEFAULT_SETTINGS.upiId,
          payeeName: l.payeeName || l.name || DEFAULT_SETTINGS.payeeName,
          upiConfigured: Boolean(l.upiConfigured),
          finePerDay: Number(l.finePerDay || DEFAULT_SETTINGS.finePerDay),
          loanDurationDays: Number(l.loanDurationDays || DEFAULT_SETTINGS.loanDurationDays),
          maxActiveLoans: Number(l.maxActiveLoans || DEFAULT_SETTINGS.maxActiveLoans),
          supportEmail: l.supportEmail || '',
          supportPhone: l.supportPhone || '',
          libraryAddress: l.libraryAddress || '',
          gstin: l.gstin || '',
          active: l.active !== false,
        };
      })
      .filter((l) => l.active)
      .sort((a, b) => (a.id === DEFAULT_LIBRARY_ID ? -1 : b.id === DEFAULT_LIBRARY_ID ? 1 : a.name.localeCompare(b.name)));
    res.json({ libraries });
  } catch (err) {
    console.error('GET /api/libraries failed:', err.message);
    res.status(500).json({ error: 'Unable to load libraries' });
  }
});

app.post('/api/libraries', requireAuth, requireAdmin, async (req, res) => {
  try {
    await ensureDefaultLibrary();
    const name = cleanString(req.body?.name, 120);
    const code = cleanString(req.body?.code, 24).toUpperCase().replace(/[^A-Z0-9-]/g, '');
    const institutionType = ['College', 'School', 'University'].includes(req.body?.institutionType)
      ? req.body.institutionType
      : 'College';
    const rawLogo = cleanString(req.body?.logoUrl || '', 2048);
    const logoUrl = rawLogo && isSafeUrl(rawLogo) ? rawLogo : '/favicon.svg';
    const upiId = cleanString(req.body?.upiId || DEFAULT_SETTINGS.upiId, 100);
    const finePerDay = Math.max(1, Math.min(500, Math.floor(Number(req.body?.finePerDay || 10))));
    const loanDurationDays = Math.max(1, Math.min(90, Math.floor(Number(req.body?.loanDurationDays || 14))));
    const maxActiveLoans = Math.max(1, Math.min(20, Math.floor(Number(req.body?.maxActiveLoans || 5))));
    const libraryAddress = cleanString(req.body?.libraryAddress || '', 240);
    const supportEmail = cleanString(req.body?.supportEmail || '', 160).toLowerCase();
    const supportPhone = cleanString(req.body?.supportPhone || '', 30);

    if (!name || !code) {
      return res.status(400).json({ error: 'Library name and short code (e.g. ENG-01) are required.' });
    }
    if (!/^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/.test(upiId)) {
      return res.status(400).json({ error: 'Enter a valid UPI ID.' });
    }

    const libId = `lib-${code.toLowerCase()}-${Date.now().toString(36).slice(-4)}`;
    const now = Timestamp.now();
    const docData = {
      name,
      code,
      institutionType,
      logoUrl,
      upiId,
      payeeName: name,
      upiConfigured: upiId.toLowerCase() !== 'librisvault@upi',
      finePerDay,
      loanDurationDays,
      maxActiveLoans,
      supportEmail,
      supportPhone,
      libraryAddress,
      gstin: '',
      active: true,
      createdByUid: req.user.uid,
      createdAt: now,
      updatedAt: now,
    };
    await adminDb.collection('libraries').doc(libId).set(docData);
    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'LIBRARY_CREATED',
      entityType: 'library',
      entityId: libId,
      summary: `Created ${institutionType} library "${name}" (${code})`,
    });
    res.status(201).json({ library: { id: libId, ...docData, createdAt: serializeTs(now), updatedAt: serializeTs(now) } });
  } catch (err) {
    console.error('POST /api/libraries failed:', err.message);
    res.status(500).json({ error: 'Unable to create library branch' });
  }
});

// Admin: Assign student or librarian role (checked on server)
app.post('/api/admin/users/:uid/role', requireAuth, requireAdmin, async (req, res) => {
  try {
    const targetUid = cleanString(req.params.uid, 128);
    const nextRole = String(req.body?.role || '').toLowerCase();
    if (!['student', 'librarian'].includes(nextRole)) {
      return res.status(400).json({ error: 'Role must be "student" or "librarian".' });
    }
    if (targetUid === req.user.uid) {
      return res.status(400).json({ error: 'Cannot change your own super-admin role.' });
    }
    const userRef = adminDb.collection('users').doc(targetUid);
    const snap = await userRef.get();
    if (!snap.exists) {
      return res.status(404).json({ error: 'Member not found.' });
    }
    const targetName = snap.data()?.displayName || 'Member';
    await userRef.update({ role: nextRole, updatedAt: Timestamp.now() });
    invalidateUserRoleCache(targetUid);

    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'ROLE_UPDATED',
      entityType: 'user',
      entityId: targetUid,
      summary: `Updated role for ${targetName} to ${nextRole}`,
    });
    res.json({ ok: true, uid: targetUid, role: nextRole });
  } catch (err) {
    console.error('POST /api/admin/users/:uid/role failed:', err.message);
    res.status(500).json({ error: 'Unable to update user role' });
  }
});

// Staff/Admin: Audit logs & backup runs
app.get('/api/admin/audit-logs', requireAuth, requireStaff, async (req, res) => {
  try {
    const limit = Math.min(200, Math.max(10, Number(req.query?.limit || 80)));
    const snap = await adminDb.collection('activity_logs').orderBy('createdAt', 'desc').limit(limit).get();
    const logs = snap.docs.map((d) => {
      const g = d.data();
      return {
        id: d.id,
        actorUid: g.actorUid || '',
        actorName: g.actorName || 'System',
        action: g.action || '',
        entityType: g.entityType || '',
        entityId: g.entityId || '',
        summary: g.summary || '',
        createdAt: serializeTs(g.createdAt),
      };
    });
    res.json({ logs });
  } catch (err) {
    console.error('GET /api/admin/audit-logs failed:', err.message);
    res.status(500).json({ error: 'Unable to load audit logs' });
  }
});

app.get('/api/admin/backups', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const snap = await adminDb.collection('backup_runs').orderBy('createdAt', 'desc').limit(20).get();
    const backups = snap.docs.map((d) => {
      const b = d.data();
      return {
        id: d.id,
        triggeredByName: b.triggeredByName || 'Admin',
        totalDocs: Number(b.totalDocs || 0),
        collections: b.collections || {},
        createdAt: serializeTs(b.createdAt),
      };
    });
    res.json({ backups });
  } catch (err) {
    console.error('GET /api/admin/backups failed:', err.message);
    res.status(500).json({ error: 'Unable to load backup history' });
  }
});

app.post('/api/admin/backups/run', requireAuth, requireAdmin, async (req, res) => {
  try {
    const cols = ['books', 'loans', 'users', 'reservations', 'payments', 'libraries', 'coupons', 'activity_logs'];
    const counts = {};
    let totalDocs = 0;
    await Promise.all(
      cols.map(async (name) => {
        const snap = await adminDb.collection(name).count().get();
        const c = snap.data().count || 0;
        counts[name] = c;
        totalDocs += c;
      })
    );
    const now = Timestamp.now();
    const runRef = await adminDb.collection('backup_runs').add({
      triggeredByUid: req.user.uid,
      triggeredByName: req.user.name,
      totalDocs,
      collections: counts,
      createdAt: now,
    });
    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'BACKUP_RECORDED',
      entityType: 'backup',
      entityId: runRef.id,
      summary: `Verified database snapshot (${totalDocs} documents across ${cols.length} collections)`,
    });
    res.status(201).json({
      backup: { id: runRef.id, triggeredByName: req.user.name, totalDocs, collections: counts, createdAt: serializeTs(now) },
    });
  } catch (err) {
    console.error('POST /api/admin/backups/run failed:', err.message);
    res.status(500).json({ error: 'Unable to record backup run' });
  }
});

// Admin: Full JSON snapshot backup of all live database collections
app.get('/api/admin/backup', requireAuth, requireAdmin, async (req, res) => {
  try {
    const collections = [
      'books',
      'loans',
      'users',
      'users_private',
      'reservations',
      'payments',
      'rooms',
      'room_bookings',
      'digital_resources',
      'requests',
      'reviews',
      'reading_list',
      'coupons',
      'libraries',
      'backup_runs',
      'settings',
      'activity_logs',
    ];
    const data = {};
    await Promise.all(
      collections.map(async (name) => {
        const snap = await adminDb.collection(name).get();
        data[name] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      })
    );
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const payload = JSON.stringify(
      {
        service: 'librisvault',
        exportedAt: new Date().toISOString(),
        exportedBy: req.user.email || req.user.uid,
        counts: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v.length])),
        collections: data,
      },
      (_k, v) => (v && typeof v.toDate === 'function' ? v.toDate().toISOString() : v),
      2
    );
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="librisvault-backup-${stamp}.json"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(payload);
  } catch (err) {
    console.error('GET /api/admin/backup failed:', err.message);
    res.status(500).json({ error: 'Unable to generate backup snapshot' });
  }
});

// ==================== BULK CSV BOOK IMPORT (ADMIN) ====================
app.post('/api/books/bulk-import', requireAuth, requireStaff, async (req, res) => {
  try {
    const rows = Array.isArray(req.body?.books) ? req.body.books.slice(0, 100) : [];
    if (rows.length === 0) {
      return res.status(400).json({ error: 'Provide at least 1 valid book row.' });
    }
    const { books: existingBooks } = await getMergedCatalog();
    const existingIsbns = new Set(
      existingBooks.map((b) => String(b.isbn || '').replace(/[-\s]/g, '').toLowerCase())
    );

    const categoryDefaults = {
      Fiction: { cover: '/images/cover-fiction.jpg', accent: '#1E4D3B' },
      Science: { cover: '/images/cover-science.jpg', accent: '#1E3246' },
      History: { cover: '/images/cover-history.jpg', accent: '#8B4A2B' },
      Technology: { cover: '/images/cover-tech.jpg', accent: '#2D4F5C' },
      Philosophy: { cover: '/images/cover-philosophy.jpg', accent: '#5B2A3A' },
      Economics: { cover: '/images/cover-business.jpg', accent: '#2E4C3E' },
    };

    const batch = adminDb.batch();
    const now = Timestamp.now();
    let imported = 0;
    let skipped = 0;
    const errors = [];

    rows.forEach((row, idx) => {
      const title = cleanString(row?.title, 200);
      const author = cleanString(row?.author, 150);
      const isbn = cleanString(row?.isbn, 32);
      const category = cleanString(row?.category, 80) || 'Fiction';
      const shelfLocation = cleanString(row?.shelfLocation, 40).toUpperCase() || 'G-101';
      const totalCopies = Math.min(500, Math.max(1, Math.floor(Number(row?.totalCopies) || 1)));
      const publisher = cleanString(row?.publisher, 120);
      const publishYear = Number(row?.publishYear) || new Date().getFullYear();
      const description = cleanString(row?.description, 2000);

      if (!title || !author || !isbn) {
        errors.push(`Row ${idx + 1}: missing title, author, or ISBN`);
        return;
      }
      const normIsbn = isbn.replace(/[-\s]/g, '').toLowerCase();
      if (existingIsbns.has(normIsbn)) {
        skipped += 1;
        return;
      }
      existingIsbns.add(normIsbn);
      const style = categoryDefaults[category] || categoryDefaults.Fiction;
      const docRef = adminDb.collection('books').doc();
      batch.set(docRef, {
        title,
        author,
        isbn,
        category,
        publisher,
        publishYear,
        language: cleanString(row?.language, 60) || 'English',
        shelfLocation,
        description,
        coverUrl: style.cover,
        accentColor: style.accent,
        totalCopies,
        availableCopies: totalCopies,
        borrowedCount: 0,
        rating: 4.5,
        reviewCount: 0,
        createdByUid: req.user.uid,
        createdAt: now,
        updatedAt: now,
      });
      imported += 1;
    });

    if (imported > 0) {
      await batch.commit();
      invalidateCatalogCache();
      await logActivity({
        actorUid: req.user.uid,
        actorName: req.user.name,
        action: 'BULK_IMPORT',
        entityType: 'book',
        entityId: 'csv-import',
        summary: `Imported ${imported} book(s) via CSV (${skipped} duplicate skipped)`,
      });
    }

    res.json({ imported, skipped, errors });
  } catch (err) {
    console.error('POST /api/books/bulk-import failed:', err.message);
    res.status(500).json({ error: 'Bulk CSV import failed' });
  }
});

// ==================== BULK CSV MEMBER IMPORT (STAFF/ADMIN) ====================
app.post('/api/members/bulk-import', requireAuth, requireStaff, async (req, res) => {
  try {
    const rows = Array.isArray(req.body?.members) ? req.body.members.slice(0, 100) : [];
    if (rows.length === 0) {
      return res.status(400).json({ error: 'Provide at least 1 valid member row.' });
    }
    const privSnap = await adminDb.collection('users_private').get();
    const existingEmails = new Set(
      privSnap.docs.map((d) => String(d.data()?.email || '').trim().toLowerCase()).filter(Boolean)
    );

    const batch = adminDb.batch();
    const now = Timestamp.now();
    let imported = 0;
    let skipped = 0;
    const errors = [];

    rows.forEach((row, idx) => {
      const name = cleanString(row?.name, 120);
      const email = cleanString(row?.email, 160).toLowerCase();
      const rawPhone = cleanString(row?.phone, 30);
      const address = cleanString(row?.address || row?.memberGroup || '', 300);
      const role = String(row?.role || '').toLowerCase() === 'librarian' ? 'librarian' : 'student';

      if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        errors.push(`Row ${idx + 1}: missing valid name or email`);
        return;
      }
      if (email === ADMIN_EMAIL || existingEmails.has(email)) {
        skipped += 1;
        return;
      }
      existingEmails.add(email);

      let phone = '';
      if (rawPhone) {
        const digits = rawPhone.replace(/\D/g, '');
        if (digits.length === 10) phone = `+91 ${digits}`;
        else if (digits.length === 11 && digits.startsWith('0')) phone = `+91 ${digits.slice(1)}`;
        else if (digits.length >= 11 && digits.length <= 15) phone = `+${digits}`;
      }

      const uid = `stu_${crypto.createHash('sha256').update(email).digest('hex').slice(0, 16)}`;
      const membershipCode = `LV-${crypto.createHash('sha1').update(uid).digest('hex').slice(0, 6).toUpperCase()}`;

      batch.set(adminDb.collection('users').doc(uid), {
        displayName: name,
        photoURL: '',
        role,
        activeLoansCount: 0,
        totalBorrowed: 0,
        memberSince: now,
        updatedAt: now,
      }, { merge: true });

      batch.set(adminDb.collection('users_private').doc(uid), {
        email,
        phone,
        address,
        membershipCode,
        updatedAt: now,
      }, { merge: true });

      batch.set(adminDb.collection('coupons').doc(uid), makeWelcomeCouponDoc(uid, now), { merge: true });
      imported += 1;
    });

    if (imported > 0) {
      await batch.commit();
      await logActivity({
        actorUid: req.user.uid,
        actorName: req.user.name,
        action: 'BULK_MEMBER_IMPORT',
        entityType: 'user',
        entityId: 'csv-member-import',
        summary: `Imported ${imported} member(s) via CSV (${skipped} duplicate skipped)`,
      });
    }

    res.json({ imported, skipped, errors });
  } catch (err) {
    console.error('POST /api/members/bulk-import failed:', err.message);
    res.status(500).json({ error: 'Bulk member CSV import failed' });
  }
});

// ==================== BOOK REVIEWS & RATINGS ====================
app.get('/api/books/:id/reviews', async (req, res) => {
  try {
    const bookId = cleanString(req.params.id, 128);
    const snap = await adminDb.collection('reviews').where('bookId', '==', bookId).limit(100).get();
    const reviews = snap.docs
      .map((d) => {
        const r = d.data();
        return {
          id: d.id,
          bookId: r.bookId,
          userUid: r.userUid,
          userName: r.userName,
          rating: Number(r.rating || 5),
          comment: r.comment || '',
          createdAt: serializeTs(r.createdAt),
          updatedAt: serializeTs(r.updatedAt),
        };
      })
      .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
    res.json({ reviews });
  } catch (err) {
    console.error('GET /api/books/:id/reviews failed:', err.message);
    res.status(500).json({ error: 'Unable to load reviews' });
  }
});

app.post('/api/books/:id/reviews', requireAuth, async (req, res) => {
  try {
    const bookId = cleanString(req.params.id, 128);
    const rating = Math.min(5, Math.max(1, Math.round(Number(req.body?.rating) || 5)));
    const comment = cleanString(req.body?.comment, 1000);
    if (!comment) {
      return res.status(400).json({ error: 'Please write a short review before submitting.' });
    }
    const reviewId = `${bookId}_${req.user.uid}`;
    await ensureBookExistsInFirestore(bookId);
    const bookRef = adminDb.collection('books').doc(bookId);
    const revRef = adminDb.collection('reviews').doc(reviewId);

    const saved = await adminDb.runTransaction(async (tx) => {
      const bookSnap = await tx.get(bookRef);
      if (!bookSnap.exists) {
        const err = new Error('Book not found');
        err.status = 404;
        throw err;
      }
      const existingSnap = await tx.get(adminDb.collection('reviews').where('bookId', '==', bookId));
      const now = Timestamp.now();
      const reviewPayload = {
        bookId,
        userUid: req.user.uid,
        userName: req.user.name,
        rating,
        comment,
        createdAt: existingSnap.docs.find((d) => d.id === reviewId)?.data().createdAt || now,
        updatedAt: now,
      };
      tx.set(revRef, reviewPayload);

      const others = existingSnap.docs.filter((d) => d.id !== reviewId).map((d) => Number(d.data().rating || 5));
      const allRatings = [...others, rating];
      const avg = Number((allRatings.reduce((a, b) => a + b, 0) / allRatings.length).toFixed(1));
      tx.update(bookRef, { rating: avg, reviewCount: allRatings.length, updatedAt: now });

      return { id: reviewId, ...reviewPayload, createdAt: serializeTs(reviewPayload.createdAt), updatedAt: serializeTs(now), avgRating: avg, reviewCount: allRatings.length };
    });
    invalidateCatalogCache();

    res.status(201).json({ review: saved });
  } catch (err) {
    console.error('POST /api/books/:id/reviews failed:', err.message);
    res.status(err.status || 500).json({ error: err.message || 'Unable to save review' });
  }
});

app.delete('/api/reviews/:id', requireAuth, async (req, res) => {
  try {
    const revId = cleanString(req.params.id, 256);
    const revRef = adminDb.collection('reviews').doc(revId);
    await adminDb.runTransaction(async (tx) => {
      const snap = await tx.get(revRef);
      if (!snap.exists) {
        const err = new Error('Review not found');
        err.status = 404;
        throw err;
      }
      const data = snap.data();
      if (!req.user.isAdmin && data.userUid !== req.user.uid) {
        const err = new Error('Not authorized to delete this review');
        err.status = 403;
        throw err;
      }
      const bookRef = adminDb.collection('books').doc(data.bookId);
      const allSnap = await tx.get(adminDb.collection('reviews').where('bookId', '==', data.bookId));
      tx.delete(revRef);
      const remaining = allSnap.docs.filter((d) => d.id !== revId).map((d) => Number(d.data().rating || 5));
      if (remaining.length > 0) {
        const avg = Number((remaining.reduce((a, b) => a + b, 0) / remaining.length).toFixed(1));
        tx.update(bookRef, { rating: avg, reviewCount: remaining.length, updatedAt: Timestamp.now() });
      } else {
        tx.update(bookRef, { reviewCount: 0, updatedAt: Timestamp.now() });
      }
    });
    invalidateCatalogCache();
    res.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/reviews/:id failed:', err.message);
    res.status(err.status || 500).json({ error: err.message || 'Unable to delete review' });
  }
});

// ==================== STUDY ROOMS & SEAT BOOKING ====================
app.get('/api/rooms', async (req, res) => {
  try {
    await ensureCatalogSeeded();
    const dateParam = cleanString(req.query?.date, 16);
    const date = /^\d{4}-\d{2}-\d{2}$/.test(dateParam)
      ? dateParam
      : new Date().toISOString().slice(0, 10);

    // Optional token check purely to mark caller's own slots
    let callerUid = null;
    let callerAdmin = false;
    const authHeader = req.headers.authorization || '';
    if (authHeader.startsWith('Bearer ')) {
      try {
        const decoded = await adminAuth.verifyIdToken(authHeader.slice(7).trim());
        callerUid = decoded.uid;
        callerAdmin = isAdminUser(decoded);
      } catch {
        // treat as guest view
      }
    }

    const [roomsSnap, bookingsSnap] = await Promise.all([
      adminDb.collection('rooms').get(),
      adminDb.collection('room_bookings').where('date', '==', date).get(),
    ]);

    const activeMap = new Map();
    for (const d of bookingsSnap.docs) {
      const b = d.data();
      if (b.status !== 'confirmed') continue;
      activeMap.set(`${b.roomId}__${b.slot}`, { id: d.id, ...b });
    }

    const rooms = roomsSnap.docs.map((d) => {
      const r = d.data();
      const slots = ROOM_SLOTS.map((slot) => {
        const found = activeMap.get(`${d.id}__${slot}`);
        if (!found) return { slot, status: 'available' };
        const isMine = callerUid && found.userUid === callerUid;
        return {
          slot,
          status: isMine ? 'mine' : 'booked',
          bookingId: isMine || callerAdmin ? found.id : null,
          bookedByLabel: callerAdmin ? found.userName : isMine ? 'You' : 'Reserved',
          purpose: isMine || callerAdmin ? found.purpose || '' : '',
        };
      });
      return { id: d.id, ...r, slots };
    });

    res.json({ date, slots: ROOM_SLOTS, rooms });
  } catch (err) {
    console.error('GET /api/rooms failed:', err.message);
    res.status(500).json({ error: 'Unable to load study rooms' });
  }
});

app.post('/api/rooms/:id/book', requireAuth, async (req, res) => {
  try {
    const roomId = cleanString(req.params.id, 128);
    const date = cleanString(req.body?.date, 16);
    const slot = cleanString(req.body?.slot, 24);
    const purpose = cleanString(req.body?.purpose, 200);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ error: 'Valid date (YYYY-MM-DD) is required.' });
    }
    if (!ROOM_SLOTS.includes(slot)) {
      return res.status(400).json({ error: 'Please pick a valid time slot.' });
    }

    const slotKey = slot.replace(/[^0-9]/g, '');
    const bookingId = `${roomId}_${date}_${slotKey}`;
    const roomRef = adminDb.collection('rooms').doc(roomId);
    const bookingRef = adminDb.collection('room_bookings').doc(bookingId);

    const created = await adminDb.runTransaction(async (tx) => {
      const [roomSnap, existingSnap, myDaySnap] = await Promise.all([
        tx.get(roomRef),
        tx.get(bookingRef),
        tx.get(
          adminDb
            .collection('room_bookings')
            .where('userUid', '==', req.user.uid)
            .where('date', '==', date)
        ),
      ]);
      if (!roomSnap.exists) {
        const err = new Error('Study room not found');
        err.status = 404;
        throw err;
      }
      if (existingSnap.exists && existingSnap.data().status === 'confirmed') {
        const err = new Error('That slot was just reserved. Please pick another time.');
        err.status = 409;
        throw err;
      }
      const myActiveCount = myDaySnap.docs.filter((d) => d.data().status === 'confirmed').length;
      if (!req.user.isAdmin && myActiveCount >= 2) {
        const err = new Error('Daily limit reached: max 2 room reservations per day.');
        err.status = 409;
        throw err;
      }

      const now = Timestamp.now();
      const payload = {
        roomId,
        roomName: roomSnap.data().name,
        date,
        slot,
        purpose,
        userUid: req.user.uid,
        userName: req.user.name,
        status: 'confirmed',
        createdAt: now,
        updatedAt: now,
      };
      tx.set(bookingRef, payload);
      return { id: bookingId, ...payload, createdAt: serializeTs(now), updatedAt: serializeTs(now) };
    });

    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'ROOM_BOOKED',
      entityType: 'room_booking',
      entityId: created.id,
      summary: `Booked ${created.roomName} on ${date} (${slot})`,
    });

    res.status(201).json({ booking: created });
  } catch (err) {
    console.error('POST /api/rooms/:id/book failed:', err.message);
    res.status(err.status || 500).json({ error: err.message || 'Unable to reserve study room' });
  }
});

app.post('/api/room-bookings/:id/cancel', requireAuth, async (req, res) => {
  try {
    const id = cleanString(req.params.id, 200);
    const ref = adminDb.collection('room_bookings').doc(id);
    const snap = await ref.get();
    if (!snap.exists) return res.status(404).json({ error: 'Booking not found' });
    const data = snap.data();
    if (!req.user.isAdmin && data.userUid !== req.user.uid) {
      return res.status(403).json({ error: 'Not authorized to cancel this booking' });
    }
    await ref.update({ status: 'cancelled', updatedAt: Timestamp.now() });
    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'ROOM_CANCELLED',
      entityType: 'room_booking',
      entityId: id,
      summary: `Cancelled ${data.roomName} on ${data.date} (${data.slot})`,
    });
    res.json({ ok: true });
  } catch (err) {
    console.error('POST /api/room-bookings/:id/cancel failed:', err.message);
    res.status(500).json({ error: 'Unable to cancel booking' });
  }
});

// ==================== DIGITAL RESOURCES VAULT ====================
app.get('/api/digital-resources', async (req, res) => {
  try {
    await ensureCatalogSeeded();
    const snap = await adminDb.collection('digital_resources').get();
    const resources = snap.docs
      .map((d) => {
        const r = d.data();
        return {
          id: d.id,
          title: r.title,
          author: r.author,
          type: r.type,
          category: r.category,
          format: r.format || 'Web',
          url: r.url,
          description: r.description || '',
          accessCount: Number(r.accessCount || 0),
          createdAt: serializeTs(r.createdAt),
        };
      })
      .sort((a, b) => b.accessCount - a.accessCount);
    res.json({ resources });
  } catch (err) {
    console.error('GET /api/digital-resources failed:', err.message);
    res.status(500).json({ error: 'Unable to load digital vault' });
  }
});

app.post('/api/digital-resources', requireAuth, requireStaff, async (req, res) => {
  try {
    const title = cleanString(req.body?.title, 200);
    const author = cleanString(req.body?.author, 150);
    const allowedTypes = new Set(['E-Book', 'Journal', 'Audiobook', 'Reference']);
    const type = allowedTypes.has(req.body?.type) ? req.body.type : 'E-Book';
    const category = cleanString(req.body?.category, 80) || 'Reference';
    const format = cleanString(req.body?.format, 40) || 'Web / PDF';
    const url = cleanString(req.body?.url, 2048);
    const description = cleanString(req.body?.description, 800);

    if (!title || !author || !url.startsWith('https://')) {
      return res.status(400).json({ error: 'Title, author, and a valid https:// URL are required.' });
    }
    const now = Timestamp.now();
    const ref = adminDb.collection('digital_resources').doc();
    const payload = { title, author, type, category, format, url, description, accessCount: 0, createdAt: now, updatedAt: now };
    await ref.set(payload);

    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'DIGITAL_ADDED',
      entityType: 'digital_resource',
      entityId: ref.id,
      summary: `Added digital ${type}: "${title}"`,
    });

    res.status(201).json({ resource: { id: ref.id, ...payload, createdAt: serializeTs(now) } });
  } catch (err) {
    console.error('POST /api/digital-resources failed:', err.message);
    res.status(500).json({ error: 'Failed to add digital resource' });
  }
});

app.post('/api/digital-resources/:id/open', async (req, res) => {
  try {
    const id = cleanString(req.params.id, 128);
    await adminDb.collection('digital_resources').doc(id).update({
      accessCount: FieldValue.increment(1),
      updatedAt: Timestamp.now(),
    });
    res.json({ ok: true });
  } catch {
    res.json({ ok: false });
  }
});

app.delete('/api/digital-resources/:id', requireAuth, requireStaff, async (req, res) => {
  try {
    const id = cleanString(req.params.id, 128);
    await adminDb.collection('digital_resources').doc(id).delete();
    res.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/digital-resources/:id failed:', err.message);
    res.status(500).json({ error: 'Unable to remove resource' });
  }
});

// ==================== BOOK ACQUISITION REQUESTS & UPVOTES ====================
app.get('/api/requests', async (req, res) => {
  try {
    const snap = await adminDb.collection('requests').limit(100).get();
    const requests = snap.docs
      .map((d) => {
        const r = d.data();
        return {
          id: d.id,
          title: r.title,
          author: r.author,
          isbn: r.isbn || '',
          category: r.category,
          reason: r.reason || '',
          requestedByUid: r.requestedByUid,
          requestedByName: r.requestedByName,
          upvoterUids: Array.isArray(r.upvoterUids) ? r.upvoterUids : [],
          upvoteCount: Number(r.upvoteCount || 0),
          status: r.status || 'pending',
          adminNote: r.adminNote || '',
          createdAt: serializeTs(r.createdAt),
        };
      })
      .sort((a, b) => b.upvoteCount - a.upvoteCount);
    res.json({ requests });
  } catch (err) {
    console.error('GET /api/requests failed:', err.message);
    res.status(500).json({ error: 'Unable to load book requests' });
  }
});

app.post('/api/requests', requireAuth, async (req, res) => {
  try {
    const title = cleanString(req.body?.title, 200);
    const author = cleanString(req.body?.author, 150);
    const isbn = cleanString(req.body?.isbn, 32);
    const category = cleanString(req.body?.category, 80) || 'Fiction';
    const reason = cleanString(req.body?.reason, 500);
    if (!title || !author) {
      return res.status(400).json({ error: 'Book title and author are required.' });
    }
    const now = Timestamp.now();
    const ref = adminDb.collection('requests').doc();
    const payload = {
      title,
      author,
      isbn,
      category,
      reason,
      requestedByUid: req.user.uid,
      requestedByName: req.user.name,
      upvoterUids: [req.user.uid],
      upvoteCount: 1,
      status: 'pending',
      adminNote: '',
      createdAt: now,
      updatedAt: now,
    };
    await ref.set(payload);
    await logActivity({
      actorUid: req.user.uid,
      actorName: req.user.name,
      action: 'BOOK_REQUESTED',
      entityType: 'request',
      entityId: ref.id,
      summary: `Requested "${title}" by ${author}`,
    });
    res.status(201).json({ request: { id: ref.id, ...payload, createdAt: serializeTs(now) } });
  } catch (err) {
    console.error('POST /api/requests failed:', err.message);
    res.status(500).json({ error: 'Unable to submit book request' });
  }
});

app.post('/api/requests/:id/upvote', requireAuth, async (req, res) => {
  try {
    const id = cleanString(req.params.id, 128);
    const ref = adminDb.collection('requests').doc(id);
    const outcome = await adminDb.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) {
        const err = new Error('Request not found');
        err.status = 404;
        throw err;
      }
      const list = Array.isArray(snap.data().upvoterUids) ? [...snap.data().upvoterUids] : [];
      const existsIdx = list.indexOf(req.user.uid);
      let voted = false;
      if (existsIdx >= 0) {
        list.splice(existsIdx, 1);
      } else {
        list.push(req.user.uid);
        voted = true;
      }
      tx.update(ref, { upvoterUids: list, upvoteCount: list.length, updatedAt: Timestamp.now() });
      return { voted, upvoteCount: list.length };
    });
    res.json(outcome);
  } catch (err) {
    console.error('POST /api/requests/:id/upvote failed:', err.message);
    res.status(err.status || 500).json({ error: err.message || 'Unable to vote' });
  }
});

app.patch('/api/requests/:id', requireAuth, requireStaff, async (req, res) => {
  try {
    const id = cleanString(req.params.id, 128);
    const allowed = new Set(['pending', 'approved', 'ordered', 'available', 'declined']);
    const status = allowed.has(req.body?.status) ? req.body.status : 'pending';
    const adminNote = cleanString(req.body?.adminNote, 300);
    await adminDb.collection('requests').doc(id).update({ status, adminNote, updatedAt: Timestamp.now() });
    res.json({ ok: true, status, adminNote });
  } catch (err) {
    console.error('PATCH /api/requests/:id failed:', err.message);
    res.status(500).json({ error: 'Unable to update request status' });
  }
});

app.delete('/api/requests/:id', requireAuth, async (req, res) => {
  try {
    const id = cleanString(req.params.id, 128);
    const ref = adminDb.collection('requests').doc(id);
    const snap = await ref.get();
    if (!snap.exists) return res.status(404).json({ error: 'Request not found' });
    const data = snap.data();
    if (!req.user.isAdmin && data.requestedByUid !== req.user.uid) {
      return res.status(403).json({ error: 'Not authorized to remove this request' });
    }
    await ref.delete();
    res.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/requests/:id failed:', err.message);
    res.status(500).json({ error: 'Unable to delete request' });
  }
});

// Serve static Vite build with optimal commercial cache headers & SPA fallback
const distDir = path.join(__dirname, 'dist');
app.use(
  '/assets',
  express.static(path.join(distDir, 'assets'), { maxAge: '365d', immutable: true })
);
app.use('/images', express.static(path.join(__dirname, 'public', 'images'), { maxAge: '7d' }));
app.use(
  express.static(distDir, {
    maxAge: '1h',
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('index.html')) {
        res.setHeader('Cache-Control', 'no-cache');
      } else if (filePath.endsWith('manifest.json') || filePath.endsWith('robots.txt') || filePath.endsWith('favicon.svg')) {
        res.setHeader('Cache-Control', 'public, max-age=86400');
      }
    },
  })
);

app.use((req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'API endpoint not found' });
  }
  const indexHtml = path.join(distDir, 'index.html');
  if (fs.existsSync(indexHtml)) {
    res.setHeader('Cache-Control', 'no-cache');
    return res.sendFile(indexHtml);
  }
  return res.status(503).send('Application build not found. Run npm run build first.');
});

// Centralized error handler (handles malformed JSON without leaking stack traces)
app.use((err, req, res, _next) => {
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON request body' });
  }
  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request payload is too large (max 512 KB)' });
  }
  console.error(`[${req.requestId || 'sys'}] Unhandled error:`, err?.message || err);
  return res.status(err?.status || 500).json({ error: 'Unexpected server error' });
});

const port = Number(process.env.PORT || 8080);
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

const server = app.listen(port, host, () => {
  console.log(`LibrisVault listening at http://localhost:${port}`);
});

function gracefulShutdown(signal) {
  console.log(`Received ${signal}, shutting down gracefully...`);
  server.close(() => {
    console.log('HTTP server closed.');
    process.exit(0);
  });
  setTimeout(() => {
    console.error('Forced exit after shutdown timeout.');
    process.exit(1);
  }, 10000).unref();
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Promise Rejection:', reason instanceof Error ? reason.message : reason);
});

