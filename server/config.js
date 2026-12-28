import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

export const firebaseConfigPath = path.join(ROOT_DIR, 'firebase-applet-config.json');
export const firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8'));

export function getAdminEmail() {
  return String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
}

export const DEFAULT_LIBRARY_ID = 'lib-default';
export const RENEW_DURATION_DAYS = 7;
export const MAX_RENEWALS = 2;

export const DEFAULT_SETTINGS = {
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

export const INITIAL_BOOKS = [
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

export const ROOM_SLOTS = [
  '09:00–11:00',
  '11:00–13:00',
  '14:00–16:00',
  '16:00–18:00',
  '18:00–20:00',
];

export const INITIAL_ROOMS = [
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

export const INITIAL_DIGITAL_RESOURCES = [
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


const bundledBooksPath = path.join(ROOT_DIR, 'data', 'top-indian-books-1000.json');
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
  console.warn('Could not load bundled catalog:', err.message);
}

export { BUNDLED_BOOKS };
export const BUNDLED_BOOKS_MAP = new Map(BUNDLED_BOOKS.map((b) => [b.id, b]));

let CURATED_COVERS = {};
try {
  const ccPath = path.join(ROOT_DIR, 'data', 'curated-covers.json');
  if (fs.existsSync(ccPath)) {
    CURATED_COVERS = JSON.parse(fs.readFileSync(ccPath, 'utf8')) || {};
  }
} catch {
  CURATED_COVERS = {};
}
export { CURATED_COVERS };
