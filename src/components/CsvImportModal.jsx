import React, { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  IconButton,
  TextField,
  Alert,
  Typography,
  Stack,
  Table,
  TableContainer,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  Paper,
  Box,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import TableChartOutlinedIcon from '@mui/icons-material/TableChartOutlined';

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
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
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
    <Dialog open onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Stack direction="row" spacing={1} sx={{alignItems: 'center'}}>
          <TableChartOutlinedIcon color="primary" />
          <Typography variant="h6" sx={{ fontFamily: "'Fraunces', Georgia, serif", fontWeight: 600 }}>
            Bulk Import Books (CSV)
          </Typography>
        </Stack>
        <IconButton onClick={onClose} size="small" aria-label="Close">
          <CloseIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers>
        <Stack spacing={2}>
          <Stack direction="row"    useFlexGap sx={{justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap'}}>
            <Typography variant="caption" color="text.secondary">
              Columns: <Box component="code" sx={{ fontFamily: "'JetBrains Mono', monospace" }}>title,author,isbn,category,shelfLocation,totalCopies</Box>
            </Typography>
            <Button component="label" variant="outlined" size="small" startIcon={<UploadFileIcon />}>
              Upload .CSV File
              <input type="file" accept=".csv,text/csv" onChange={handleFile} hidden />
            </Button>
          </Stack>

          <TextField
            multiline
            rows={6}
            fullWidth
            value={text}
            onChange={(e) => setText(e.target.value)}
            slotProps={{ htmlInput: { style: { fontFamily: "'JetBrains Mono', monospace", fontSize: '0.78rem' } } }}
          />

          {error && <Alert severity="error">{error}</Alert>}
          {result && (
            <Alert severity="success">
              Imported <strong>{result.imported}</strong> book(s), skipped <strong>{result.skipped}</strong> duplicate ISBN(s).
              {result.errors?.length > 0 ? ` (${result.errors.length} invalid rows)` : ''}
            </Alert>
          )}

          <Box>
            <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700 }}>
              Preview ({parsed.length} rows ready)
            </Typography>
            <TableContainer component={Paper} variant="outlined" sx={{ maxHeight: 200, mt: 0.5 }}>
              <Table size="small" stickyHeader>
                <TableHead>
                  <TableRow>
                    <TableCell>Title</TableCell>
                    <TableCell>Author</TableCell>
                    <TableCell>ISBN</TableCell>
                    <TableCell>Shelf</TableCell>
                    <TableCell>Qty</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {parsed.slice(0, 10).map((b, i) => (
                    <TableRow key={i}>
                      <TableCell>{b.title || '—'}</TableCell>
                      <TableCell>{b.author || '—'}</TableCell>
                      <TableCell sx={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '0.74rem' }}>{b.isbn || '—'}</TableCell>
                      <TableCell>{b.shelfLocation}</TableCell>
                      <TableCell>{b.totalCopies}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Box>
        </Stack>
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose}>Close</Button>
        <Button variant="contained" disabled={importing || parsed.length === 0} onClick={handleRun}>
          {importing ? 'Importing…' : `Import ${parsed.length} Books`}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
