import React, { useState } from 'react';
import {
  Drawer,
  Box,
  Typography,
  IconButton,
  Button,
  Chip,
  Stack,
  Divider,
  Paper,
  TextField,
  MenuItem,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import BookmarkBorderIcon from '@mui/icons-material/BookmarkBorder';
import BookmarkIcon from '@mui/icons-material/Bookmark';
import MenuBookIcon from '@mui/icons-material/MenuBook';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import StarIcon from '@mui/icons-material/Star';
import PersonAddOutlinedIcon from '@mui/icons-material/PersonAddOutlined';
import ShoppingBagOutlinedIcon from '@mui/icons-material/ShoppingBagOutlined';
import CheckIcon from '@mui/icons-material/Check';
import BookReviewsSection from './BookReviewsSection';
import BookCover from './BookCover';

export default function BookDetailDrawer({
  book,
  user,
  isAdmin,
  isBookmarked,
  isInCart = false,
  members = [],
  onClose,
  onBorrow,
  onAddToCart,
  onOpenCart,
  onHold,
  onToggleBookmark,
  onEdit,
  onDelete,
  onSignIn,
  onNotify,
}) {
  const [busy, setBusy] = useState(false);
  const [selectedBorrower, setSelectedBorrower] = useState('');
  const [issueDays, setIssueDays] = useState('14');
  const [showAdminIssue, setShowAdminIssue] = useState(false);

  if (!book) return null;

  const available = book.availableCopies > 0;

  async function runAction(fn) {
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Drawer
      anchor="right"
      open={Boolean(book)}
      onClose={onClose}
      slotProps={{
        paper: {
          sx: { width: { xs: '100vw', sm: 460 }, display: 'flex', flexDirection: 'column' },
        },
      }}
    >
      <Box sx={{ position: 'relative', height: 290, overflow: 'hidden', flexShrink: 0, bgcolor: 'action.hover' }}>
        <BookCover src={book.coverUrl} alt={book.title} category={book.category} size="lg" variant="stage" />
        <Box sx={{ position: 'absolute', inset: 0, zIndex: 3, pointerEvents: 'none', background: 'linear-gradient(180deg, rgba(16,24,20,0.32) 0%, transparent 40%, rgba(16,24,20,0.5) 100%)' }} />
        <IconButton
          onClick={onClose}
          aria-label="Close details"
          sx={{
            position: 'absolute',
            zIndex: 4,
            top: 12,
            right: 12,
            bgcolor: 'rgba(255,255,255,0.92)',
            color: '#1b2621',
            '&:hover': { bgcolor: '#ffffff' },
          }}
          size="small"
        >
          <CloseIcon fontSize="small" />
        </IconButton>
        <Stack direction="row" sx={{justifyContent: 'space-between', alignItems: 'center', position: 'absolute', zIndex: 4, bottom: 14, left: 20, right: 20}}>
          <Chip label={`Shelf ${book.shelfLocation}`} size="small" sx={{ bgcolor: 'rgba(255,255,255,0.92)', color: '#1b2621' }} />
          <Chip
            icon={<StarIcon sx={{ fontSize: 15, color: '#d9a75c !important' }} />}
            label={Number(book.rating || 4.5).toFixed(1)}
            size="small"
            sx={{ bgcolor: 'rgba(18,28,24,0.82)', color: '#fff' }}
          />
        </Stack>
      </Box>

      <Box sx={{ flex: 1, overflowY: 'auto', p: 3 }}>
        <Typography variant="overline" color="secondary" sx={{ fontWeight: 700, letterSpacing: '0.08em' }}>
          {book.category}
        </Typography>
        <Typography variant="h4" sx={{ fontSize: '1.6rem', lineHeight: 1.2, mb: 0.5 }}>
          {book.title}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          by <Box component="strong" sx={{ color: 'text.primary' }}>{book.author}</Box>
        </Typography>

        <Stack direction="row" spacing={1}  useFlexGap sx={{flexWrap: 'wrap', mb: 2.5}}>
          <Chip
            label={available ? `${book.availableCopies} of ${book.totalCopies} available` : 'All copies checked out'}
            color={available ? 'success' : 'error'}
            size="small"
          />
          <Chip label={`${book.borrowedCount || 0} lifetime loans`} variant="outlined" size="small" />
        </Stack>

        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 1.5,
            p: 2,
            borderRadius: 2.5,
            bgcolor: 'action.hover',
            mb: 2.5,
          }}
        >
          {[
            { label: 'ISBN', value: book.isbn, mono: true },
            { label: 'Publisher', value: book.publisher || 'Standard Edition' },
            { label: 'Published', value: book.publishYear || '—' },
            { label: 'Language', value: book.language || 'English' },
          ].map((item) => (
            <Box key={item.label}>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', textTransform: 'uppercase', letterSpacing: '0.05em', fontSize: '0.68rem' }}>
                {item.label}
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 600, fontFamily: item.mono ? "'JetBrains Mono', monospace" : undefined, fontSize: item.mono ? '0.78rem' : undefined }}>
                {item.value}
              </Typography>
            </Box>
          ))}
        </Box>

        <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.75 }}>
          About this edition
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.65 }}>
          {book.description || 'No synopsis recorded for this title yet.'}
        </Typography>

        {isAdmin && available && (
          <Box sx={{ mt: 2.5 }}>
            <Divider sx={{ mb: 2 }} />
            <Button
              variant="outlined"
              size="small"
              startIcon={<PersonAddOutlinedIcon />}
              onClick={() => setShowAdminIssue((v) => !v)}
            >
              {showAdminIssue ? 'Hide Desk Issue' : 'Issue to a Member'}
            </Button>
            {showAdminIssue && (
              <Paper variant="outlined" sx={{ mt: 1.5, p: 2 }}>
                <Stack spacing={1.5}>
                  <TextField
                    select
                    label="Select Member"
                    size="small"
                    fullWidth
                    value={selectedBorrower}
                    onChange={(e) => setSelectedBorrower(e.target.value)}
                  >
                    <MenuItem value="">Choose a member…</MenuItem>
                    {members.map((m) => (
                      <MenuItem key={m.uid} value={m.uid}>
                        {m.displayName} ({m.membershipCode || m.role}) — {m.activeLoansCount}/5 active
                      </MenuItem>
                    ))}
                  </TextField>
                  <TextField
                    label="Loan Duration (Days)"
                    type="number"
                    size="small"
                    fullWidth
                    value={issueDays}
                    onChange={(e) => setIssueDays(e.target.value)}
                    slotProps={{ htmlInput: { min: 1, max: 60 } }}
                  />
                  <Button
                    variant="contained"
                    size="small"
                    disabled={busy || !selectedBorrower}
                    onClick={() =>
                      runAction(async () => {
                        await onBorrow(book, {
                          borrowerUid: selectedBorrower,
                          durationDays: Number(issueDays) || 14,
                        });
                        setShowAdminIssue(false);
                      })
                    }
                  >
                    Confirm Desk Issue
                  </Button>
                </Stack>
              </Paper>
            )}
          </Box>
        )}

        {isAdmin && (
          <Stack direction="row" spacing={1} sx={{ mt: 2.5 }}>
            <Button variant="outlined" size="small" startIcon={<EditOutlinedIcon />} disabled={busy} onClick={() => onEdit(book)}>
              Edit Details
            </Button>
            <Button
              variant="outlined"
              color="error"
              size="small"
              startIcon={<DeleteOutlineIcon />}
              disabled={busy}
              onClick={() => runAction(() => onDelete(book))}
            >
              Delete Book
            </Button>
          </Stack>
        )}

        <BookReviewsSection
          bookId={book.id}
          user={user}
          isAdmin={isAdmin}
          onSignIn={onSignIn}
          onNotify={onNotify}
        />
      </Box>

      <Box sx={{ p: 2, borderTop: 1, borderColor: 'divider', display: 'flex', gap: 1 }}>
        {available ? (
          <>
            <Button
              variant="contained"
              color={isInCart ? 'secondary' : 'primary'}
              sx={{ flex: 1 }}
              disabled={busy}
              startIcon={isInCart ? <CheckIcon /> : <ShoppingBagOutlinedIcon />}
              onClick={() => (isInCart ? onOpenCart?.() : onAddToCart?.(book))}
            >
              {isInCart ? 'In Cart · View' : 'Add to Cart'}
            </Button>
            <Button
              variant="outlined"
              disabled={busy}
              startIcon={<MenuBookIcon />}
              onClick={() => runAction(() => onBorrow(book))}
            >
              {user ? 'Borrow' : 'Sign In'}
            </Button>
          </>
        ) : (
          <Button
            variant="contained"
            color="secondary"
            sx={{ flex: 1 }}
            disabled={busy}
            startIcon={<AccessTimeIcon />}
            onClick={() => runAction(() => onHold(book))}
          >
            {user ? 'Place Hold Request' : 'Sign in & Place Hold'}
          </Button>
        )}
        <Button
          variant={isBookmarked ? 'contained' : 'outlined'}
          color={isBookmarked ? 'secondary' : 'primary'}
          disabled={busy}
          startIcon={isBookmarked ? <BookmarkIcon /> : <BookmarkBorderIcon />}
          onClick={() => runAction(() => onToggleBookmark(book))}
        >
          {isBookmarked ? 'Saved' : 'Save'}
        </Button>
      </Box>
    </Drawer>
  );
}
