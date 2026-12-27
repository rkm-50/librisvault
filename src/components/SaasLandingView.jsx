import React, { useState } from 'react';
import {
  CheckCircle2,
  Building2,
  BookOpen,
  QrCode,
  ShieldCheck,
  IndianRupee,
  Sparkles,
  Send,
  ArrowRight,
  Users,
  FileSpreadsheet,
  Globe,
} from 'lucide-react';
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
      'Full 5,000+ Indian & Global catalog',
      'Smart ISBN auto-lookup & QR cards',
      'UPI & Razorpay fine verification',
      '1 campus branch + CSV import/export',
    ],
    featuresHi: [
      '5,000+ भारतीय व ग्लोबल किताबों का कैटलॉग',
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
  const [contactName, setContactName] = useState(user?.name || '');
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
      setSubmittedId(res?.inquiry?.id || 'LV-PILOT');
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

  return (
    <div className="saas-landing-wrap">
      <section className="saas-hero-card">
        <div className="saas-hero-badge">
          <Sparkles size={15} />
          <span>
            {isHi
              ? 'भारतीय स्कूल, कॉलेज और यूनिवर्सिटी लाइब्रेरी के लिए'
              : 'Built for Indian Schools, Colleges & Universities'}
          </span>
        </div>
        <h2>
          {isHi
            ? 'LibrisVault SaaS — आपकी पूरी लाइब्रेरी अब क्लाउड पर'
            : 'LibrisVault SaaS — Complete Cloud Library Operating System'}
        </h2>
        <p className="saas-hero-sub">
          {isHi
            ? 'मल्टी-ब्रांच सपोर्ट, QR मेंबर कार्ड, स्मार्ट ISBN स्कैन, Razorpay/UPI फाइन कलेक्शन, और NAAC-रेडी ऑडिट रिपोर्ट्स — मिनटों में शुरू करें।'
            : 'Multi-branch isolation, QR member cards, smart ISBN lookup, verified Razorpay & UPI fine collection, and audit-ready reports — launch in minutes.'}
        </p>

        <div className="saas-hero-actions">
          <button type="button" className="btn btn-primary" onClick={() => handleSelectPlan('Free Trial (14 Days)')}>
            <Send size={16} />
            <span>{isHi ? '14-दिन का फ्री पायलट शुरू करें' : 'Start 14-Day Free Pilot'}</span>
          </button>
          <button type="button" className="btn btn-secondary" onClick={onExploreCatalog}>
            <BookOpen size={16} />
            <span>{isHi ? 'लाइव कैटलॉग देखें (5,000+ किताबें)' : 'Explore Live Catalog (5,000+ Books)'}</span>
          </button>
          {!user && (
            <button type="button" className="btn btn-secondary" onClick={onOpenAuth}>
              <ArrowRight size={16} />
              <span>{isHi ? 'डेमो / मेंबर साइन-इन' : 'Demo / Member Sign In'}</span>
            </button>
          )}
        </div>

        <div className="saas-feature-pills">
          <span><Building2 size={14} /> {isHi ? 'मल्टी-ब्रांच लाइब्रेरी' : 'Multi-Branch Isolation'}</span>
          <span><QrCode size={14} /> {isHi ? 'QR व बारकोड डेस्क' : 'QR & Barcode Desk'}</span>
          <span><IndianRupee size={14} /> {isHi ? 'Razorpay + UPI रसीद' : 'Razorpay & UPI Receipts'}</span>
          <span><FileSpreadsheet size={14} /> {isHi ? 'Excel/CSV + PDF रिपोर्ट' : 'CSV Bulk & PDF Reports'}</span>
          <span><ShieldCheck size={14} /> {isHi ? 'DPDP Act 2023 सुरक्षित' : 'DPDP Act 2023 Compliant'}</span>
          <span><Globe size={14} /> {isHi ? 'हिंदी व English UI' : 'Hindi & English UI'}</span>
        </div>
      </section>

      <section className="saas-section-block">
        <div className="saas-section-head">
          <h3>{isHi ? 'संस्थानों के लिए वार्षिक प्लान्स' : 'Annual Plans for Institutions'}</h3>
          <p>
            {isHi
              ? 'सदस्यों की संख्या के अनुसार पारदर्शी वार्षिक मूल्य। बिना किसी छुपे शुल्क के 14-दिन का फ्री ट्रायल।'
              : 'Transparent annual pricing based on active members. Start with a 14-day risk-free pilot.'}
          </p>
        </div>

        <div className="saas-pricing-grid">
          {PLANS.map((plan) => (
            <article
              key={plan.id}
              className={`saas-plan-card ${plan.popular ? 'popular' : ''} ${
                selectedPlan === plan.id ? 'selected' : ''
              }`}
            >
              <div className="saas-plan-top">
                <span className="saas-plan-badge">{isHi ? plan.badgeHi : plan.badge}</span>
                <h4>{isHi ? plan.nameHi : plan.name}</h4>
                <div className="saas-plan-price">
                  <strong>{plan.price}</strong>
                  <span>{isHi ? plan.periodHi : plan.period}</span>
                </div>
                <div className="saas-plan-members">
                  <Users size={14} />
                  <span>{isHi ? plan.membersHi : plan.members}</span>
                </div>
              </div>

              <ul className="saas-plan-features">
                {(isHi ? plan.featuresHi : plan.features).map((feat) => (
                  <li key={feat}>
                    <CheckCircle2 size={15} />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                className={`btn ${plan.popular ? 'btn-primary' : 'btn-secondary'} saas-plan-btn`}
                onClick={() => handleSelectPlan(plan.id)}
              >
                <span>{isHi ? 'यह प्लान चुनें' : 'Select Plan'}</span>
                <ArrowRight size={15} />
              </button>
            </article>
          ))}
        </div>
      </section>

      <section id="saas-pilot-form" className="saas-lead-grid">
        <div className="saas-lead-info">
          <h3>{isHi ? 'अपने कैंपस के लिए पायलट बुक करें' : 'Book a Live Pilot for Your Campus'}</h3>
          <p>
            {isHi
              ? 'एक लाइब्रेरी से पायलट शुरू करें — हम आपका शुरुआती बुक कैटलॉग और मेंबर लिस्ट इम्पोर्ट करने में मदद करेंगे।'
              : 'Pilot with one library first — our onboarding team helps import your existing book catalog and student roster.'}
          </p>
          <div className="saas-checklist">
            <div><CheckCircle2 size={16} /> <span>{isHi ? 'रोल-आधारित सुरक्षा (Student / Librarian / Admin)' : 'Server-enforced Student, Librarian & Admin roles'}</span></div>
            <div><CheckCircle2 size={16} /> <span>{isHi ? 'कॉपी रिजर्वेशन, रिन्यूअल और डबल-इश्यू रोकथाम' : 'Reservations, renewals & zero double-issuing of copies'}</span></div>
            <div><CheckCircle2 size={16} /> <span>{isHi ? 'डेटा बैकअप और डिजिटल कंटेंट राइट्स सुरक्षा' : 'Daily JSON snapshots & licensed cover/content rights'}</span></div>
          </div>
          <div className="saas-legal-links">
            <button type="button" className="text-link-btn" onClick={() => onOpenLegal?.('privacy')}>
              {isHi ? 'प्राइवेसी व DPDP पॉलिसी' : 'Privacy & DPDP Policy'}
            </button>
            <button type="button" className="text-link-btn" onClick={() => onOpenLegal?.('terms')}>
              {isHi ? 'शर्तें व कंटेंट राइट्स' : 'Terms & Content Rights'}
            </button>
            <button type="button" className="text-link-btn" onClick={() => onOpenLegal?.('refund')}>
              {isHi ? 'रिफंड व रद्दीकरण पॉलिसी' : 'Refund & Cancellation'}
            </button>
          </div>
        </div>

        <form className="saas-inquiry-form" onSubmit={handleSubmit}>
          {submittedId && (
            <div className="saas-success-banner">
              <CheckCircle2 size={18} />
              <div>
                <strong>{isHi ? 'पायलट अनुरोध प्राप्त हुआ!' : 'Pilot Request Received!'}</strong>
                <span>
                  {isHi ? `रेफरेंस ID: ${submittedId}` : `Reference ID: ${submittedId}`}
                </span>
              </div>
            </div>
          )}

          <div className="saas-form-row">
            <label>
              <span>{isHi ? 'संस्थान / लाइब्रेरी का नाम *' : 'Institution / Library Name *'}</span>
              <input
                type="text"
                required
                placeholder={isHi ? 'जैसे: दिल्ली पब्लिक स्कूल / IIT कैंपस' : 'e.g., St. Xavier College Library'}
                value={institutionName}
                onChange={(e) => setInstitutionName(e.target.value)}
              />
            </label>
            <label>
              <span>{isHi ? 'चयनित प्लान' : 'Selected Plan'}</span>
              <select value={selectedPlan} onChange={(e) => setSelectedPlan(e.target.value)}>
                {PLANS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {isHi ? p.nameHi : p.name} ({p.price})
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="saas-form-row">
            <label>
              <span>{isHi ? 'संपर्क व्यक्ति का नाम *' : 'Contact Person Name *'}</span>
              <input
                type="text"
                required
                placeholder={isHi ? 'आपका नाम' : 'Full name'}
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
              />
            </label>
            <label>
              <span>{isHi ? 'आधिकारिक ईमेल *' : 'Official Email *'}</span>
              <input
                type="email"
                required
                placeholder="librarian@college.edu.in"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
          </div>

          <div className="saas-form-row">
            <label>
              <span>{isHi ? 'फ़ोन / WhatsApp नंबर' : 'Phone / WhatsApp'}</span>
              <input
                type="tel"
                placeholder="+91 98XXXXXXXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </label>
            <label>
              <span>{isHi ? 'अनुमानित सदस्य संख्या' : 'Estimated Members'}</span>
              <select value={memberCount} onChange={(e) => setMemberCount(e.target.value)}>
                <option value="Under 300">Under 300</option>
                <option value="300 - 500">300 - 500</option>
                <option value="500 - 2,000">500 - 2,000</option>
                <option value="2,000 - 10,000">2,000 - 10,000</option>
                <option value="10,000+">10,000+</option>
              </select>
            </label>
          </div>

          <label className="saas-full-field">
            <span>{isHi ? 'अतिरिक्त आवश्यकता (वैकल्पिक)' : 'Requirements / Notes (Optional)'}</span>
            <textarea
              rows={3}
              placeholder={
                isHi
                  ? 'कितनी किताबें, ब्रांच या डेटा माइग्रेशन चाहिए...'
                  : 'Number of books, branches, or CSV migration needs...'
              }
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </label>

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            <Send size={16} />
            <span>
              {submitting
                ? isHi ? 'भेजा जा रहा है...' : 'Submitting...'
                : isHi ? 'फ्री पायलट व डेमो बुक करें' : 'Request Free Pilot & Demo'}
            </span>
          </button>
        </form>
      </section>
    </div>
  );
}
