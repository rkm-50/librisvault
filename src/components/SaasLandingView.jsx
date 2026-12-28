import React, { useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  Button,
  Chip,
  Card,
  CardContent,
  CardActions,
  Stack,
  TextField,
  MenuItem,
  Alert,
  Divider,
  Link,
  Accordion,
  AccordionSummary,
  AccordionDetails,
} from '@mui/material';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import ApartmentIcon from '@mui/icons-material/Apartment';
import MenuBookIcon from '@mui/icons-material/MenuBook';
import QrCode2Icon from '@mui/icons-material/QrCode2';
import VerifiedUserOutlinedIcon from '@mui/icons-material/VerifiedUserOutlined';
import CurrencyRupeeIcon from '@mui/icons-material/CurrencyRupee';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import SendIcon from '@mui/icons-material/Send';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import GroupOutlinedIcon from '@mui/icons-material/GroupOutlined';
import TableChartOutlinedIcon from '@mui/icons-material/TableChartOutlined';
import LanguageIcon from '@mui/icons-material/Language';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { api } from '../lib/api';

const PLANS = [
  {
    id: 'Free Trial (14 Days)',
    name: '14-Day Free Trial',
    nameHi: '14-दिन का फ्री ट्रायल',
    price: '₹0',
    period: '14 days',
    periodHi: '14 दिन',
    members: 'Up to 300 members',
    membersHi: '300 सदस्यों तक',
    badge: 'Pilot Ready',
    badgeHi: 'पायलट के लिए',
    features: [
      'Full 4,750+ HD-cover Indian & Global catalog',
      'Smart ISBN auto-lookup & QR cards',
      'UPI & Razorpay fine verification',
      '1 campus branch + CSV import/export',
    ],
    featuresHi: [
      '4,750+ HD-कवर भारतीय व ग्लोबल किताबों का कैटलॉग',
      'स्मार्ट ISBN व QR मेंबर कार्ड',
      'UPI और Razorpay फाइन वेरिफिकेशन',
      '1 कैंपस ब्रांच + CSV इम्पोर्ट/एक्सपोर्ट',
    ],
  },
  {
    id: 'Campus Starter (₹9,999/yr)',
    name: 'Campus Starter',
    nameHi: 'कैंपस स्टार्टर',
    price: '₹9,999',
    period: '/ year',
    periodHi: '/ वर्ष',
    members: 'Up to 1,500 members',
    membersHi: '1,500 सदस्यों तक',
    badge: 'Schools & Coaching',
    badgeHi: 'स्कूल और कोचिंग',
    features: [
      'Everything in Free Trial',
      'Automated due-date & fine reminders',
      'Barcode / QR desk scanner mode',
      'Audit reports (CSV & Printable PDF)',
    ],
    featuresHi: [
      'फ्री ट्रायल के सभी फीचर्स',
      'ऑटोमेटिक ड्यू-डेट व फाइन रिमाइंडर',
      'बारकोड / QR डेस्क स्कैनर मोड',
      'ऑडिट रिपोर्ट (CSV व प्रिंट PDF)',
    ],
  },
  {
    id: 'Institution Pro (₹24,999/yr)',
    name: 'Institution Pro',
    nameHi: 'इंस्टीट्यूशन प्रो',
    price: '₹24,999',
    period: '/ year',
    periodHi: '/ वर्ष',
    members: 'Up to 10,000 members',
    membersHi: '10,000 सदस्यों तक',
    popular: true,
    badge: 'Most Popular',
    badgeHi: 'सबसे लोकप्रिय',
    features: [
      'Multi-branch libraries & custom logo',
      'Role-based Student, Librarian & Admin access',
      'Razorpay live payment receipts & coupons',
      'Daily backups + DPDP Act 2023 compliance',
    ],
    featuresHi: [
      'मल्टी-ब्रांच लाइब्रेरी व कस्टम लोगो',
      'स्टूडेंट, लाइब्रेरियन व एडमिन रोल',
      'Razorpay लाइव पेमेंट रसीद व कूपन',
      'दैनिक बैकअप + DPDP एक्ट 2023 सुरक्षा',
    ],
  },
  {
    id: 'University Enterprise (Custom)',
    name: 'University Enterprise',
    nameHi: 'यूनिवर्सिटी एंटरप्राइज',
    price: 'Custom',
    period: 'annual SLA',
    periodHi: 'वार्षिक SLA',
    members: 'Unlimited members & branches',
    membersHi: 'असीमित सदस्य व ब्रांच',
    badge: 'Universities',
    badgeHi: 'यूनिवर्सिटीज़',
    features: [
      'Dedicated cloud instance & custom domain',
      'Bulk ERP / NAAC audit data migration',
      'Priority WhatsApp & onboarding support',
      'Custom SLA & institutional invoicing (GST)',
    ],
    featuresHi: [
      'डेडिकेटेड क्लाउड व कस्टम डोमेन',
      'बल्क ERP / NAAC डेटा माइग्रेशन',
      'प्रायोरिटी WhatsApp व ऑनबोर्डिंग सपोर्ट',
      'कस्टम SLA और GST इनवॉइसिंग',
    ],
  },
];

export default function SaasLandingView({
  language = 'en',
  user,
  onExploreCatalog,
  onOpenAuth,
  onOpenLegal,
  showToast,
}) {
  const isHi = language === 'hi';
  const [selectedPlan, setSelectedPlan] = useState('Institution Pro (₹24,999/yr)');
  const [institutionName, setInstitutionName] = useState('');
  const [contactName, setContactName] = useState(user?.displayName || user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [memberCount, setMemberCount] = useState('500 - 2,000');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState(null);

  const handleSelectPlan = (planId) => {
    setSelectedPlan(planId);
    const formEl = document.getElementById('saas-pilot-form');
    if (formEl) {
      formEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!institutionName.trim() || !contactName.trim() || !email.trim()) {
      showToast?.(
        isHi
          ? 'कृपया संस्थान का नाम, संपर्क व्यक्ति और ईमेल भरें।'
          : 'Please enter institution name, contact name, and email.',
        'error'
      );
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.submitSaasInquiry({
        institutionName: institutionName.trim(),
        contactName: contactName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        memberCount,
        planInterest: selectedPlan,
        notes: notes.trim(),
      });
      setSubmittedId(res?.inquiry?.id || res?.id || 'LV-PILOT');
      setInstitutionName('');
      setNotes('');
      showToast?.(
        isHi
          ? 'आपका पायलट अनुरोध दर्ज हो गया है! हमारी टीम जल्द संपर्क करेगी।'
          : 'Pilot request submitted! Our team will reach out shortly.',
        'success'
      );
    } catch (err) {
      showToast?.(err?.message || 'Failed to submit inquiry.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const featurePills = [
    { icon: <ApartmentIcon fontSize="small" />, label: isHi ? 'मल्टी-ब्रांच लाइब्रेरी' : 'Multi-Branch Isolation' },
    { icon: <QrCode2Icon fontSize="small" />, label: isHi ? 'QR व बारकोड डेस्क' : 'QR & Barcode Desk' },
    { icon: <CurrencyRupeeIcon fontSize="small" />, label: isHi ? 'Razorpay + UPI रसीद' : 'Razorpay & UPI Receipts' },
    { icon: <TableChartOutlinedIcon fontSize="small" />, label: isHi ? 'Excel/CSV + PDF रिपोर्ट' : 'CSV Bulk & PDF Reports' },
    { icon: <VerifiedUserOutlinedIcon fontSize="small" />, label: isHi ? 'DPDP Act 2023 सुरक्षित' : 'DPDP Act 2023 Compliant' },
    { icon: <LanguageIcon fontSize="small" />, label: isHi ? 'हिंदी व English UI' : 'Hindi & English UI' },
  ];

  return (
    <Stack spacing={4}>
      <Paper
        elevation={0}
        sx={{
          p: { xs: 3, md: 4.5 },
          borderRadius: 4,
          background: 'linear-gradient(135deg, #16392c 0%, #1e4d3b 55%, #245c47 100%)',
          color: '#ffffff',
          boxShadow: '0 12px 32px rgba(22, 57, 44, 0.22)',
        }}
      >
        <Chip
          icon={<AutoAwesomeIcon sx={{ color: '#f3d299 !important' }} />}
          label={isHi ? 'भारतीय स्कूल, कॉलेज और यूनिवर्सिटी लाइब्रेरी के लिए' : 'Built for Indian Schools, Colleges & Universities'}
          sx={{
            mb: 2,
            height: 'auto',
            py: 0.5,
            maxWidth: '100%',
            bgcolor: 'rgba(217, 167, 92, 0.18)',
            color: '#f3d299',
            border: '1px solid rgba(217, 167, 92, 0.35)',
            '& .MuiChip-label': { whiteSpace: 'normal', lineHeight: 1.35 },
          }}
        />
        <Typography variant="h3" sx={{ color: '#ffffff', fontSize: { xs: '1.55rem', md: '2.2rem' }, mb: 1.5, lineHeight: 1.2 }}>
          {isHi
            ? 'LibrisVault SaaS — आपकी पूरी लाइब्रेरी अब क्लाउड पर'
            : 'LibrisVault SaaS — Complete Cloud Library Operating System'}
        </Typography>
        <Typography variant="body1" sx={{ color: 'rgba(255,255,255,0.88)', maxWidth: 720, mb: 3, lineHeight: 1.6 }}>
          {isHi
            ? 'मल्टी-ब्रांच सपोर्ट, QR मेंबर कार्ड, स्मार्ट ISBN स्कैन, Razorpay/UPI फाइन कलेक्शन, और NAAC-रेडी ऑडिट रिपोर्ट्स — मिनटों में शुरू करें।'
            : 'Multi-branch isolation, QR member cards, smart ISBN lookup, verified Razorpay & UPI fine collection, and audit-ready reports — launch in minutes.'}
        </Typography>

        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap', mb: 3 }}>
          <Button
            variant="contained"
            color="secondary"
            size="large"
            startIcon={<SendIcon />}
            onClick={() => handleSelectPlan('Free Trial (14 Days)')}
            sx={{ whiteSpace: 'nowrap' }}
          >
            {isHi ? '14-दिन का फ्री पायलट शुरू करें' : 'Start 14-Day Free Pilot'}
          </Button>
          <Button
            variant="outlined"
            size="large"
            startIcon={<MenuBookIcon />}
            onClick={onExploreCatalog}
            sx={{
              color: '#fff',
              borderColor: 'rgba(255,255,255,0.35)',
              '&:hover': { borderColor: '#fff', bgcolor: 'rgba(255,255,255,0.08)' },
            }}
          >
            {isHi ? 'लाइव कैटलॉग देखें (4,750+ किताबें)' : 'Explore Live Catalog'}
          </Button>
          {!user && (
            <Button
              variant="outlined"
              size="large"
              endIcon={<ArrowForwardIcon />}
              onClick={onOpenAuth}
              sx={{ color: '#fff', borderColor: 'rgba(255,255,255,0.35)', '&:hover': { borderColor: '#fff', bgcolor: 'rgba(255,255,255,0.08)' } }}
            >
              {isHi ? 'डेमो / मेंबर साइन-इन' : 'Demo / Member Sign In'}
            </Button>
          )}
        </Stack>

        <Stack direction="row" spacing={1}  useFlexGap sx={{flexWrap: 'wrap'}}>
          {featurePills.map((p) => (
            <Chip
              key={p.label}
              icon={React.cloneElement(p.icon, { sx: { color: '#f3d299 !important' } })}
              label={p.label}
              size="small"
              sx={{
                bgcolor: 'rgba(255,255,255,0.1)',
                color: '#f8faf9',
                border: '1px solid rgba(255,255,255,0.18)',
              }}
            />
          ))}
        </Stack>
      </Paper>

      <Box>
        <Typography variant="h4" sx={{ fontSize: '1.45rem', mb: 0.5 }}>
          {isHi ? 'संस्थानों के लिए वार्षिक प्लान्स' : 'Annual Plans for Institutions'}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
          {isHi
            ? 'सदस्यों की संख्या के अनुसार पारदर्शी वार्षिक मूल्य। बिना किसी छुपे शुल्क के 14-दिन का फ्री ट्रायल।'
            : 'Transparent annual pricing based on active members. Start with a 14-day risk-free pilot.'}
        </Typography>

        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))' },
            gap: 2,
          }}
        >
          {PLANS.map((plan) => {
            const isSelected = selectedPlan === plan.id;
            return (
              <Card
                key={plan.id}
                variant="outlined"
                sx={{
                  display: 'flex',
                  flexDirection: 'column',
                  height: '100%',
                  borderWidth: plan.popular || isSelected ? 2 : 1,
                  borderColor: isSelected ? 'secondary.main' : plan.popular ? 'primary.main' : 'divider',
                  transition: 'transform 150ms ease, box-shadow 150ms ease',
                  '&:hover': { transform: 'translateY(-3px)', boxShadow: 4 },
                }}
              >
                <CardContent sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  <Box sx={{ minHeight: { md: 138 } }}>
                    <Chip
                      label={isHi ? plan.badgeHi : plan.badge}
                      size="small"
                      color={plan.popular ? 'primary' : 'default'}
                      sx={{ mb: 1.25 }}
                    />
                    <Typography variant="h6" sx={{ fontWeight: 700, fontSize: '1.08rem' }}>
                      {isHi ? plan.nameHi : plan.name}
                    </Typography>
                    <Stack direction="row" spacing={0.75} sx={{alignItems: 'baseline', mt: 0.75}}>
                      <Typography variant="h4" sx={{ fontWeight: 700, fontSize: '1.6rem' }}>
                        {plan.price}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {isHi ? plan.periodHi : plan.period}
                      </Typography>
                    </Stack>
                    <Stack direction="row" spacing={0.75} sx={{alignItems: 'center', mt: 0.75}}>
                      <GroupOutlinedIcon fontSize="small" color="action" sx={{ flexShrink: 0 }} />
                      <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, lineHeight: 1.3 }}>
                        {isHi ? plan.membersHi : plan.members}
                      </Typography>
                    </Stack>
                  </Box>

                  <Divider />

                  <Stack spacing={1} sx={{ flex: 1 }}>
                    {(isHi ? plan.featuresHi : plan.features).map((feat) => (
                      <Stack key={feat} direction="row" spacing={1} sx={{alignItems: 'flex-start'}}>
                        <CheckCircleOutlineIcon color="primary" sx={{ fontSize: 17, mt: 0.15, flexShrink: 0 }} />
                        <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.84rem', lineHeight: 1.4 }}>
                          {feat}
                        </Typography>
                      </Stack>
                    ))}
                  </Stack>
                </CardContent>
                <CardActions sx={{ p: 2, pt: 0 }}>
                  <Button
                    fullWidth
                    variant={plan.popular ? 'contained' : 'outlined'}
                    endIcon={<ArrowForwardIcon />}
                    onClick={() => handleSelectPlan(plan.id)}
                  >
                    {isHi ? 'यह प्लान चुनें' : 'Select Plan'}
                  </Button>
                </CardActions>
              </Card>
            );
          })}
        </Box>
      </Box>

      <Paper
        id="saas-pilot-form"
        variant="outlined"
        sx={{
          p: { xs: 2.5, md: 3.5 },
          borderRadius: 4,
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: '1fr 1.25fr' },
          gap: 3.5,
        }}
      >
        <Stack spacing={2}>
          <Typography variant="h4" sx={{ fontSize: '1.35rem' }}>
            {isHi ? 'अपने कैंपस के लिए पायलट बुक करें' : 'Book a Live Pilot for Your Campus'}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.6 }}>
            {isHi
              ? 'एक लाइब्रेरी से पायलट शुरू करें — हम आपका शुरुआती बुक कैटलॉग और मेंबर लिस्ट इम्पोर्ट करने में मदद करेंगे।'
              : 'Pilot with one library first — our onboarding team helps import your existing book catalog and student roster.'}
          </Typography>
          <Stack spacing={1.25}>
            {[
              isHi ? 'रोल-आधारित सुरक्षा (Student / Librarian / Admin)' : 'Server-enforced Student, Librarian & Admin roles',
              isHi ? 'कॉपी रिजर्वेशन, रिन्यूअल और डबल-इश्यू रोकथाम' : 'Reservations, renewals & zero double-issuing of copies',
              isHi ? 'डेटा बैकअप और डिजिटल कंटेंट राइट्स सुरक्षा' : 'Daily JSON snapshots & licensed cover/content rights',
            ].map((item) => (
              <Stack key={item} direction="row" spacing={1} sx={{alignItems: 'center'}}>
                <CheckCircleOutlineIcon color="primary" fontSize="small" />
                <Typography variant="body2">{item}</Typography>
              </Stack>
            ))}
          </Stack>
          <Divider />
          <Stack direction="row" spacing={2}  useFlexGap sx={{flexWrap: 'wrap'}}>
            <Link component="button" type="button" variant="body2" sx={{ fontWeight: 600 }} onClick={() => onOpenLegal?.('privacy')}>
              {isHi ? 'प्राइवेसी व DPDP पॉलिसी' : 'Privacy & DPDP Policy'}
            </Link>
            <Link component="button" type="button" variant="body2" sx={{ fontWeight: 600 }} onClick={() => onOpenLegal?.('terms')}>
              {isHi ? 'शर्तें व कंटेंट राइट्स' : 'Terms & Content Rights'}
            </Link>
            <Link component="button" type="button" variant="body2" sx={{ fontWeight: 600 }} onClick={() => onOpenLegal?.('refund')}>
              {isHi ? 'रिफंड व रद्दीकरण पॉलिसी' : 'Refund & Cancellation'}
            </Link>
          </Stack>
        </Stack>

        <Stack component="form" spacing={2} onSubmit={handleSubmit}>
          {submittedId && (
            <Alert severity="success">
              <strong>{isHi ? 'पायलट अनुरोध प्राप्त हुआ!' : 'Pilot Request Received!'}</strong> —{' '}
              {isHi ? `रेफरेंस ID: ${submittedId}` : `Reference ID: ${submittedId}`}
            </Alert>
          )}

          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
            <TextField
              label={isHi ? 'संस्थान / लाइब्रेरी का नाम' : 'Institution / Library Name'}
              required
              fullWidth
              size="small"
              placeholder={isHi ? 'जैसे: दिल्ली पब्लिक स्कूल' : 'e.g., St. Xavier College Library'}
              value={institutionName}
              onChange={(e) => setInstitutionName(e.target.value)}
            />
            <TextField
              select
              label={isHi ? 'चयनित प्लान' : 'Selected Plan'}
              fullWidth
              size="small"
              value={selectedPlan}
              onChange={(e) => setSelectedPlan(e.target.value)}
            >
              {PLANS.map((p) => (
                <MenuItem key={p.id} value={p.id}>
                  {isHi ? p.nameHi : p.name} ({p.price})
                </MenuItem>
              ))}
            </TextField>
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
            <TextField
              label={isHi ? 'संपर्क व्यक्ति का नाम' : 'Contact Person Name'}
              required
              fullWidth
              size="small"
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
            />
            <TextField
              label={isHi ? 'आधिकारिक ईमेल' : 'Official Email'}
              type="email"
              required
              fullWidth
              size="small"
              placeholder="librarian@college.edu.in"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
            <TextField
              label={isHi ? 'फ़ोन / WhatsApp नंबर' : 'Phone / WhatsApp'}
              type="tel"
              fullWidth
              size="small"
              placeholder="+91 98XXXXXXXX"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            <TextField
              select
              label={isHi ? 'अनुमानित सदस्य संख्या' : 'Estimated Members'}
              fullWidth
              size="small"
              value={memberCount}
              onChange={(e) => setMemberCount(e.target.value)}
            >
              {['Under 300', '300 - 500', '500 - 2,000', '2,000 - 10,000', '10,000+'].map((opt) => (
                <MenuItem key={opt} value={opt}>{opt}</MenuItem>
              ))}
            </TextField>
          </Box>

          <TextField
            label={isHi ? 'अतिरिक्त आवश्यकता (वैकल्पिक)' : 'Requirements / Notes (Optional)'}
            multiline
            rows={3}
            fullWidth
            size="small"
            placeholder={
              isHi
                ? 'कितनी किताबें, ब्रांच या डेटा माइग्रेशन चाहिए...'
                : 'Number of books, branches, or CSV migration needs...'
            }
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />

          <Button type="submit" variant="contained" size="large" startIcon={<SendIcon />} disabled={submitting}>
            {submitting
              ? isHi ? 'भेजा जा रहा है...' : 'Submitting...'
              : isHi ? 'फ्री पायलट व डेमो बुक करें' : 'Request Free Pilot & Demo'}
          </Button>
        </Stack>
      </Paper>

      <Paper variant="outlined" sx={{ p: { xs: 2.5, sm: 4 }, borderRadius: 3 }}>
        <Typography variant="h5" sx={{ fontFamily: "'Fraunces', Georgia, serif", fontWeight: 600, mb: 0.75 }}>
          {isHi ? 'अक्सर पूछे जाने वाले प्रश्न (FAQ)' : 'Frequently Asked Questions'}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
          {isHi
            ? 'लागू करने, पेमेंट, सुरक्षा और माइग्रेशन से जुड़े आम सवाल।'
            : 'Quick answers about trials, billing, multi-branch isolation, payments, and data security.'}
        </Typography>
        {[
          {
            q: isHi ? 'क्या 14-दिन के ट्रायल के लिए कार्ड ज़रूरी है?' : 'Do we need a credit card for the 14-day free trial?',
            a: isHi
              ? 'नहीं। आप बिना किसी पेमेंट के पूरा पायलट सेटअप शुरू कर सकते हैं और पहले अपने स्टाफ व छात्रों से फीडबैक ले सकते हैं।'
              : 'No card required. Start a full institutional pilot free for 14 days, test barcode check-in/out with your staff, and upgrade only when ready.',
          },
          {
            q: isHi ? 'क्या हर कॉलेज/ब्रांच का डेटा अलग रहता है?' : 'Is each college or branch strictly isolated?',
            a: isHi
              ? 'हाँ। LibrisVault मल्टी-लाइब्रेरी सपोर्ट के साथ आता है जिसमें हर ब्रांच का अपना नाम, लोगो, UPI/Razorpay सेटिंग्स और रोल्स होते हैं।'
              : 'Yes. Each tenant library has its own scoped branding, logo, fine policy, staff roles (Student, Librarian, Admin), and audit log history.',
          },
          {
            q: isHi ? 'जुर्माने और फीस का पेमेंट कैसे होता है?' : 'How are library fines and reading fees verified?',
            a: isHi
              ? 'Razorpay (UPI, GPay, PhonePe, Cards, NetBanking) से HMAC-verified तुरंत रसीद बनती है। बिना गेटवे के भी डायरेक्ट UPI QR + 12-डिजिट UTR वेरिफिकेशन काम करता है।'
              : 'Payments through Razorpay (UPI, PhonePe, GPay, Cards, NetBanking) are verified server-side via HMAC signatures and webhooks with automatic printable receipts. Direct UPI QR with 12-digit UTR reconciliation is also supported.',
          },
          {
            q: isHi ? 'पुरानी किताबों और छात्रों की Excel/CSV लिस्ट कैसे इम्पोर्ट करें?' : 'Can we migrate our existing Excel/CSV catalog and members?',
            a: isHi
              ? 'हाँ। Admin Desk में बिल्ट-इन बल्क CSV इम्पोर्ट टूल है जिससे सैकड़ों किताबें और सदस्य मिनटों में अपलोड हो जाते हैं।'
              : 'Yes. The Admin Desk includes a bulk CSV importer for both books and members, plus one-click CSV and full JSON backup exports anytime.',
          },
          {
            q: isHi ? 'क्या यह DPDP Act 2023 और डेटा सुरक्षा नियमों का पालन करता है?' : 'How do you handle privacy and DPDP Act 2023 compliance?',
            a: isHi
              ? 'सदस्य किसी भी समय Profile में जाकर अपना पूरा डेटा JSON में डाउनलोड कर सकते हैं और अकाउंट डिलीट कर सकते हैं। पासवर्ड scrypt हैश के साथ सुरक्षित रहते हैं।'
              : 'Members can self-export their personal data as JSON and permanently delete their account anytime under Profile → Privacy & Data Controls (after returning active books). Passwords are scrypt-hashed and protected with rate limiting and CSP/CSRF guards.',
          },
        ].map((item, idx) => (
          <Accordion key={idx} disableGutters variant="outlined" sx={{ '&:before': { display: 'none' }, mb: 1, borderRadius: '8px !important' }}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                {item.q}
              </Typography>
            </AccordionSummary>
            <AccordionDetails sx={{ pt: 0 }}>
              <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.6 }}>
                {item.a}
              </Typography>
            </AccordionDetails>
          </Accordion>
        ))}
      </Paper>
    </Stack>
  );
}
