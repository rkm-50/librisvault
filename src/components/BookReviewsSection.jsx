import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Rating,
  TextField,
  Button,
  Stack,
  Paper,
  IconButton,
  Divider,
} from '@mui/material';
import ChatBubbleOutlineIcon from '@mui/icons-material/ChatBubbleOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import StarIcon from '@mui/icons-material/Star';
import { api } from '../lib/api';

export default function BookReviewsSection({ bookId, user, isAdmin, onSignIn, onNotify }) {
  const [reviews, setReviews] = useState([]);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function load() {
    if (!bookId) return;
    try {
      const data = await api.getBookReviews(bookId);
      setReviews(data.reviews || []);
    } catch {
      // silent
    }
  }

  useEffect(() => {
    load();
  }, [bookId]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!user) {
      onSignIn();
      return;
    }
    if (!comment.trim()) return;
    setSubmitting(true);
    try {
      await api.addBookReview(bookId, { rating, comment: comment.trim() });
      setComment('');
      onNotify?.('Review posted! Thank you for sharing.');
      await load();
    } catch (err) {
      onNotify?.(err.message || 'Could not post review', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(revId) {
    try {
      await api.deleteReview(revId);
      setReviews((prev) => prev.filter((r) => r.id !== revId));
      onNotify?.('Review deleted.');
    } catch (err) {
      onNotify?.(err.message, 'error');
    }
  }

  return (
    <Box sx={{ mt: 3, pt: 2.5 }}>
      <Divider sx={{ mb: 2.25 }} />
      <Stack direction="row" spacing={1} sx={{alignItems: 'center', mb: 1.5}}>
        <ChatBubbleOutlineIcon fontSize="small" color="primary" />
        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
          Reader Reviews ({reviews.length})
        </Typography>
      </Stack>

      <Stack component="form" spacing={1.25} onSubmit={handleSubmit} sx={{ mb: 2 }}>
        <Stack direction="row" spacing={1} sx={{alignItems: 'center'}}>
          <Rating
            name="book-rating"
            value={rating}
            onChange={(_e, val) => setRating(val || 1)}
          />
          <Typography variant="caption" color="text.secondary">
            {rating}/5
          </Typography>
        </Stack>
        <TextField
          multiline
          rows={2}
          fullWidth
          size="small"
          placeholder={user ? 'Write a short review for fellow readers…' : 'Sign in to leave a review…'}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          slotProps={{ htmlInput: { maxLength: 1000 } }}
        />
        <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Button type="submit" variant="contained" size="small" disabled={submitting}>
            {submitting ? 'Posting…' : user ? 'Post Review' : 'Sign in & Review'}
          </Button>
        </Box>
      </Stack>

      <Stack spacing={1.25}>
        {reviews.length === 0 ? (
          <Typography variant="caption" color="text.secondary">
            No reviews yet — be the first to rate this edition.
          </Typography>
        ) : (
          reviews.map((r) => (
            <Paper key={r.id} variant="outlined" sx={{ p: 1.5 }}>
              <Stack direction="row" sx={{justifyContent: 'space-between', alignItems: 'center'}}>
                <Stack direction="row" spacing={1} sx={{alignItems: 'center'}}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, fontSize: '0.84rem' }}>
                    {r.userName}
                  </Typography>
                  <Stack direction="row" spacing={0.25} sx={{alignItems: 'center'}}>
                    <StarIcon sx={{ fontSize: 14, color: 'secondary.main' }} />
                    <Typography variant="caption" color="secondary" sx={{ fontWeight: 700 }}>
                      {r.rating}
                    </Typography>
                  </Stack>
                </Stack>
                {(isAdmin || (user && r.userUid === user.uid)) && (
                  <IconButton size="small" color="error" onClick={() => handleDelete(r.id)}>
                    <DeleteOutlineIcon fontSize="small" />
                  </IconButton>
                )}
              </Stack>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, lineHeight: 1.5 }}>
                {r.comment}
              </Typography>
            </Paper>
          ))
        )}
      </Stack>
    </Box>
  );
}
