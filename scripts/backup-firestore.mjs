import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import admin from 'firebase-admin';
import { getFirestore } from 'firebase-admin/firestore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const COLLECTIONS = [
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
  'settings',
  'activity_logs',
];

async function main() {
  const cfgPath = path.join(rootDir, 'firebase-applet-config.json');
  const firebaseConfig = JSON.parse(await fs.readFile(cfgPath, 'utf8'));

  const app = admin.apps.length
    ? admin.apps[0]
    : admin.initializeApp({ projectId: firebaseConfig.projectId });
  const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

  const data = {};
  for (const name of COLLECTIONS) {
    const snap = await db.collection(name).get();
    data[name] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const outDir = path.join(rootDir, 'backups');
  await fs.mkdir(outDir, { recursive: true });
  const outPath = path.join(outDir, `librisvault-backup-${stamp}.json`);

  const counts = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v.length]));
  const json = JSON.stringify(
    {
      service: 'librisvault',
      projectId: firebaseConfig.projectId,
      databaseId: firebaseConfig.firestoreDatabaseId,
      exportedAt: new Date().toISOString(),
      counts,
      collections: data,
    },
    (_k, v) => (v && typeof v.toDate === 'function' ? v.toDate().toISOString() : v),
    2
  );
  await fs.writeFile(outPath, json, 'utf8');
  console.log(`Backup written to ${outPath}`);
  console.log('Collection counts:', counts);
}

main().catch((err) => {
  console.error('Backup failed:', err.message);
  process.exit(1);
});
