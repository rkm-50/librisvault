import React, { useState } from 'react';
import { X, Upload, FileSpreadsheet } from 'lucide-react';

const SAMPLE_CSV = `title,author,isbn,category,shelfLocation,totalCopies
Atomic Habits,James Clear,978-0735211292,Economics,E-521,4
The Alchemist,Paulo Coelho,978-0062315007,Fiction,F-140,3
Deep Work,Cal Newport,978-1455586691,Technology,T-132,3`;

function splitCsvLine(line) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function parseCsv(text) {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];
  const firstCols = splitCsvLine(lines[0]).map((c) => c.toLowerCase());
  const hasHeader = firstCols.includes('title') && firstCols.includes('author');
  const headers = hasHeader
    ? firstCols
    : ['title', 'author', 'isbn', 'category', 'shelflocation', 'totalcopies'];
  const startIdx = hasHeader ? 1 : 0;

  return lines.slice(startIdx).map((line) => {
    const vals = splitCsvLine(line);
    const get = (key) => {
      const idx = headers.indexOf(key.toLowerCase());
      return idx >= 0 ? vals[idx] || '' : '';
    };
    return {
      title: get('title'),
      author: get('author'),
      isbn: get('isbn'),
      category: get('category') || 'Fiction',
      shelfLocation: get('shelfLocation') || get('shelf') || 'G-101',
      totalCopies: Number(get('totalCopies') || get('copies') || 1),
      publisher: get('publisher'),
      publishYear: Number(get('publishYear')) || new Date().getFullYear(),
    };
  });
}

export default function CsvImportModal({ onClose, onImport }) {
  const [text, setText] = useState(SAMPLE_CSV);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const parsed = parseCsv(text);

  function handleFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    const reader = new FileReader();
    reader.onload = () => setText(String(reader.result || ''));
    reader.readAsText(file);
  }

  async function handleRun() {
    if (parsed.length === 0) return;
    setError('');
    setImporting(true);
    try {
      const res = await onImport(parsed);
      setResult(res);
    } catch (err) {
      setError(err?.message || 'CSV import failed. Please check the rows and try again.');
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="Bulk CSV book import">
      <div className="modal" style={{ maxWidth: 660 }}>
        <div className="modal-header">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <FileSpreadsheet size={20} color="#1e4d3b" /> Bulk Import Books (CSV)
          </h2>
          <button type="button" className="close-icon-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <span className="table-secondary">
              Columns: <code className="mono">title,author,isbn,category,shelfLocation,totalCopies</code>
            </span>
            <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
              <Upload size={14} /> Upload .CSV File
              <input type="file" accept=".csv,text/csv" onChange={handleFile} hidden />
            </label>
          </div>

          <textarea
            className="mono"
            rows={6}
            value={text}
            onChange={(e) => setText(e.target.value)}
            style={{
              width: '100%',
              fontSize: '0.78rem',
              padding: 12,
              borderRadius: 10,
              border: '1px solid var(--border-medium)',
            }}
          />

          {error && (
            <div className="inline-banner" role="alert" style={{ background: '#fbeaea', color: '#9b2c2c', borderColor: 'rgba(155,44,44,0.25)', marginBottom: 0 }}>
              <span>{error}</span>
            </div>
          )}

          {result && (
            <div className="inline-banner" style={{ background: '#e7f5ee', color: '#1e6047', borderColor: 'rgba(30,96,71,0.3)', marginBottom: 0 }}>
              <span>
                Imported <strong>{result.imported}</strong> book(s), skipped <strong>{result.skipped}</strong> duplicate ISBN(s).
                {result.errors?.length > 0 ? ` (${result.errors.length} invalid rows)` : ''}
              </span>
            </div>
          )}

          <div>
            <div className="meta-item-label" style={{ marginBottom: 6 }}>
              Preview ({parsed.length} rows ready)
            </div>
            <div className="table-scroll" style={{ maxHeight: 160, border: '1px solid var(--border-light)', borderRadius: 10 }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Author</th>
                    <th>ISBN</th>
                    <th>Shelf</th>
                    <th>Qty</th>
                  </tr>
                </thead>
                <tbody>
                  {parsed.slice(0, 10).map((b, i) => (
                    <tr key={i}>
                      <td>{b.title || '—'}</td>
                      <td>{b.author || '—'}</td>
                      <td className="mono" style={{ fontSize: '0.74rem' }}>{b.isbn || '—'}</td>
                      <td>{b.shelfLocation}</td>
                      <td>{b.totalCopies}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Close</button>
          <button type="button" className="btn btn-primary" disabled={importing || parsed.length === 0} onClick={handleRun}>
            {importing ? 'Importing…' : `Import ${parsed.length} Books`}
          </button>
        </div>
      </div>
    </div>
  );
}
