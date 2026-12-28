import React from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Typography,
  Button,
  IconButton,
  Stack,
  Box,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import VerifiedUserOutlinedIcon from '@mui/icons-material/VerifiedUserOutlined';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import HelpOutlineIcon from '@mui/icons-material/HelpOutlineOutlined';
import ReceiptLongOutlinedIcon from '@mui/icons-material/ReceiptLongOutlined';

export default function LegalModal({
  section,
  onClose,
  payeeName,
  supportEmail,
  finePerDay,
  loanDurationDays,
  maxActiveLoans,
}) {
  if (!section) return null;

  const grievanceContact = supportEmail || 'the library administrator at the circulation desk';

  const meta = {
    privacy: {
      title: 'Privacy & DPDP Act 2023 Compliance',
      icon: <VerifiedUserOutlinedIcon color="secondary" />,
      paragraphs: [
        'In accordance with India’s Digital Personal Data Protection (DPDP) Act 2023, LibrisVault collects and processes only the minimum personal data necessary for library membership and circulation: your name, email, member card ID, optional phone/address, loans, holds, and payment references.',
        'Your contact details and payment proofs (UTR / Razorpay transaction IDs) are accessible strictly to you and authorized library staff for fine reconciliation and due-date reminders.',
        `Your Rights (Consent, Correction & Erasure): You may update or clear your optional phone and address, download a full JSON copy of your personal data, or permanently delete your account anytime under Profile → Privacy & Data Controls. For additional requests, contact ${grievanceContact}.`,
      ],
    },
    terms: {
      title: 'Borrowing Terms & Content Rights',
      icon: <DescriptionOutlinedIcon color="secondary" />,
      paragraphs: [
        `Each active member may borrow up to ${maxActiveLoans || 5} titles concurrently for a standard loan period of ${loanDurationDays || 14} days, with up to two 7-day renewals when no hold queue is waiting.`,
        `Overdue items accrue a late fee of ₹${finePerDay || 10} per day. Reported damaged or lost copies may be assessed replacement charges at the circulation desk.`,
        'Content & Cover Rights: Catalog bibliographic metadata and book covers are sourced for non-commercial educational discovery via the Open Library Covers/Search API (Internet Archive) or uploaded by authorized library administrators. E-Archives link strictly to open-access or institution-licensed materials.',
      ],
    },
    aup: {
      title: 'Acceptable Use Policy',
      icon: <VerifiedUserOutlinedIcon color="secondary" />,
      paragraphs: [
        'Members and institutional staff agree to use LibrisVault solely for lawful educational, reading, and library circulation activities.',
        'Prohibited activities include automated scraping, attempting to bypass role-based access controls or rate limits, submitting fraudulent payment/UTR references, uploading copyrighted material without license, or interfering with another campus tenant.',
        `Violations may result in temporary suspension of borrowing privileges or institutional account termination. Report security vulnerabilities responsibly to ${grievanceContact}.`,
      ],
    },
    refund: {
      title: 'Refund & Cancellation Policy',
      icon: <ReceiptLongOutlinedIcon color="secondary" />,
      paragraphs: [
        'Library Fine & Reading Fee Payments: Duplicate or failed UPI/Razorpay transactions where an amount is debited without loan settlement are reconciled within 3–5 business days via your UTR / Razorpay Payment ID.',
        'Institutional SaaS Subscriptions: Every school and college starts with a 14-day free trial (no card required). Annual SaaS plans may be cancelled within 14 days of initial activation for a full refund, or anytime before the next annual renewal.',
        `For billing or refund requests, share your receipt slip number and payment reference with ${grievanceContact}.`,
      ],
    },
    help: {
      title: 'Help & Support',
      icon: <HelpOutlineIcon color="secondary" />,
      paragraphs: [
        `Operated by ${payeeName || 'LibrisVault Library'}${supportEmail ? ` (${supportEmail})` : ''}. Use the Check-In / Out Kiosk tab to scan or type an ISBN/shelf code for fast self check-out and check-in.`,
        'For overdue fines or cart orders, pay instantly via Razorpay (UPI, PhonePe, GPay, Cards, NetBanking) for automatic verified receipts, or scan the UPI QR and submit your 12-digit UTR.',
        'Looking for a title not yet on the shelf? Submit it in Book Requests and upvote requests from fellow readers.',
      ],
    },
  };

  const content = meta[section] || meta.help;

  return (
    <Dialog open={Boolean(section)} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pr: 1.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {content.icon}
          <Typography variant="h6" component="span" sx={{ fontFamily: "'Fraunces', Georgia, serif", fontWeight: 600 }}>
            {content.title}
          </Typography>
        </Box>
        <IconButton onClick={onClose} aria-label="Close dialog" size="small">
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          {content.paragraphs.map((p, i) => (
            <Typography key={i} variant="body2" color="text.secondary" sx={{ lineHeight: 1.65 }}>
              {p}
            </Typography>
          ))}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button variant="contained" onClick={onClose}>
          Got It
        </Button>
      </DialogActions>
    </Dialog>
  );
}
