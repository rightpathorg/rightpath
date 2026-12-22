'use client';
import { useState, useEffect, useCallback } from 'react';
import Navbar from '../components/Navbar';
import LiveDonorReel from '../components/LiveDonorReel';
import Hero from '../components/Hero';
import AboutUs from '../components/AboutUs';
import Initiatives from '../components/Initiatives';
import VerifiedImpact from '../components/VerifiedImpact';
import Stories from '../components/Stories';
import VolunteerSection from '../components/VolunteerSection';
import DonationModal from '../components/DonationModal';
import ThankYouModal from '../components/ThankYouModal';
import AboutUsModal from '../components/AboutUsModal';
import Footer from '../components/Footer';
import FloatingWhatsApp from '../components/FloatingWhatsApp';

const LIVE_DONORS_STORAGE_KEY = 'rightpath_live_donors';
const MAX_DONORS = 30;
const DONOR_DISPLAY_DAYS = 15;
const DONOR_DISPLAY_MS = DONOR_DISPLAY_DAYS * 24 * 60 * 60 * 1000;
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://dmzvozhodrwnkzhozaxo.supabase.co';
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_AozZd9UnXpP3KpvL1XDDGQ_izvAUe7x';

const ALLOWED_PHOTO_DATA_RE = /^data:image\/(?:jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/]+=*$/;
const MAX_DONOR_PHOTO_BYTES = 200 * 1024;

function sanitizeDonorPhoto(photo) {
  if (typeof photo !== 'string') return null;
  const trimmed = photo.trim();
  if (!trimmed || trimmed.length > MAX_DONOR_PHOTO_BYTES) return null;
  if (ALLOWED_PHOTO_DATA_RE.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') return parsed.href;
  } catch {
    // invalid URL
  }
  return null;
}

function sanitizeText(val, maxLen = 100) {
  return String(val || '').replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

function sanitizeAmount(val, fallback = 500) {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(10000000, Math.max(50, Math.round(num)));
}

function filterRecentDonors(list) {
  if (!Array.isArray(list)) return [];
  const cutoff = Date.now() - DONOR_DISPLAY_MS;
  return list.filter((item) => {
    const ts = item && item.created_at ? new Date(item.created_at).getTime() : NaN;
    return Number.isFinite(ts) && ts >= cutoff;
  });
}

function sanitizeEmail(val) {
  const clean = sanitizeText(val, 120);
  if (!clean) return null;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean) ? clean : null;
}

function generateReferenceId() {
  let num;
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    num = 100000 + (arr[0] % 900000);
  } else {
    num = Math.floor(100000 + Math.random() * 900000);
  }
  return `RP-${new Date().getFullYear()}-${String(num)}`;
}

function readLocalDonors() {
  try {
    const raw = window.localStorage.getItem(LIVE_DONORS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return filterRecentDonors(parsed)
      .slice(0, MAX_DONORS)
      .map((item) => ({
        id: sanitizeText(item.id || item.created_at, 64) || `cached-${Date.now()}`,
        name: sanitizeText(item.name, 100) || 'Kind Supporter',
        photo: sanitizeDonorPhoto(item.photo),
        amount: sanitizeAmount(item.amount, 500),
        cause: sanitizeText(item.cause, 80) || 'General',
        created_at: item.created_at,
      }));
  } catch {
    return [];
  }
}

function saveLocalDonors(list) {
  try {
    const recent = filterRecentDonors(list).slice(0, MAX_DONORS);
    window.localStorage.setItem(LIVE_DONORS_STORAGE_KEY, JSON.stringify(recent));
  } catch {
    // ignore storage quota errors
  }
}

export default function Home() {
  const [liveDonors, setLiveDonors] = useState([]);
  const [donationModalState, setDonationModalState] = useState({
    isOpen: false,
    amount: 1200,
    cause: '',
  });

  const [aboutUsModalOpen, setAboutUsModalOpen] = useState(false);
  const [thankYouModalState, setThankYouModalState] = useState({
    isOpen: false,
    details: null,
  });

  const fetchSupabaseDonors = useCallback(async () => {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY || SUPABASE_URL.includes('YOUR_PROJECT_ID')) {
      setLiveDonors((prev) => {
        const recent = filterRecentDonors(prev);
        if (recent.length !== prev.length) saveLocalDonors(recent);
        return recent;
      });
      return;
    }
    try {
      const cutoffIso = new Date(Date.now() - DONOR_DISPLAY_MS).toISOString();
      const headers = {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      };
      // Prefer filtering by show_on_reel != false when that column exists
      let res = await fetch(
        `${SUPABASE_URL}/rest/v1/donations?select=id,donor_name,donor_photo,amount,cause,created_at,show_on_reel&show_on_reel=neq.false&created_at=gte.${encodeURIComponent(cutoffIso)}&order=created_at.desc&limit=${MAX_DONORS}`,
        { headers }
      );
      if (!res.ok && res.status === 400) {
        res = await fetch(
          `${SUPABASE_URL}/rest/v1/donations?select=id,donor_name,donor_photo,amount,cause,created_at&created_at=gte.${encodeURIComponent(cutoffIso)}&order=created_at.desc&limit=${MAX_DONORS}`,
          { headers }
        );
      }
      if (!res.ok) return;
      const rows = await res.json();
      if (Array.isArray(rows)) {
        const mapped = filterRecentDonors(
          rows.map((row) => ({
            id: row.id || row.created_at,
            name: sanitizeText(row.donor_name, 100) || 'Kind Supporter',
            photo: sanitizeDonorPhoto(row.donor_photo),
            amount: sanitizeAmount(row.amount, 0),
            cause: sanitizeText(row.cause, 80) || 'General',
            created_at: row.created_at,
          }))
        );
        setLiveDonors((prev) => {
          // Keep very recent local entries (last 30s) until Supabase returns them, preventing flicker
          const recentCutoff = Date.now() - 30 * 1000;
          const pendingLocals = prev.filter((item) => {
            if (!String(item?.id || '').startsWith('local-')) return false;
            const ts = new Date(item.created_at).getTime();
            if (!Number.isFinite(ts) || ts < recentCutoff) return false;
            return !mapped.some(
              (r) => r.name === item.name && r.amount === item.amount && Math.abs(new Date(r.created_at).getTime() - ts) < 60000
            );
          });
          const merged = filterRecentDonors([...pendingLocals, ...mapped]).slice(0, MAX_DONORS);
          saveLocalDonors(merged);
          return merged;
        });
      }
    } catch {
      // Silently prune expired local items if Supabase is temporarily unreachable
      setLiveDonors((prev) => {
        const recent = filterRecentDonors(prev);
        if (recent.length !== prev.length) saveLocalDonors(recent);
        return recent;
      });
    }
  }, []);

  useEffect(() => {
    const cached = readLocalDonors();
    if (cached.length > 0) {
      setLiveDonors(cached);
    }
    fetchSupabaseDonors();
    const interval = setInterval(fetchSupabaseDonors, 10000);
    return () => clearInterval(interval);
  }, [fetchSupabaseDonors]);

  const handleDonationComplete = useCallback(async (donation) => {
    const showOnReel = donation.showOnReel !== false;
    const newEntry = {
      id: `local-${Date.now()}`,
      name: sanitizeText(donation.name, 100) || 'Kind Supporter',
      photo: showOnReel ? sanitizeDonorPhoto(donation.photo) : null,
      amount: sanitizeAmount(donation.amount, 500),
      cause: sanitizeText(donation.cause, 80) || 'General',
      created_at: donation.created_at || new Date().toISOString(),
    };

    const refId = generateReferenceId();

    // Instantly update the Live Donor Reel UI only when donor opted in
    if (showOnReel) {
      setLiveDonors((prev) => {
        const updated = filterRecentDonors([newEntry, ...prev]).slice(0, MAX_DONORS);
        saveLocalDonors(updated);
        return updated;
      });
    }

    // Open Thank You confirmation popup
    setThankYouModalState({
      isOpen: true,
      details: {
        name: newEntry.name,
        amount: newEntry.amount,
        cause: newEntry.cause,
        referenceId: refId,
      },
    });

    // Persist to Supabase REST API if configured & reachable
    if (SUPABASE_URL && SUPABASE_ANON_KEY && !SUPABASE_URL.includes('YOUR_PROJECT_ID')) {
      const headers = {
        'Content-Type': 'application/json',
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        Prefer: 'return=minimal',
      };
      const cleanPhone = donation.phone ? String(donation.phone).replace(/\D/g, '').slice(0, 10) : '';
      const cleanPincode = donation.pincode ? String(donation.pincode).replace(/\D/g, '').slice(0, 6) : '';
      const basePayload = {
        donor_name: newEntry.name,
        donor_email: sanitizeEmail(donation.email),
        donor_photo: newEntry.photo || null,
        amount: newEntry.amount,
        frequency: donation.frequency === 'monthly' ? 'monthly' : 'one-time',
        cause: newEntry.cause,
        created_at: newEntry.created_at,
      };
      const fullPayload = {
        ...basePayload,
        donor_phone: /^\d{10}$/.test(cleanPhone) ? cleanPhone : null,
        donor_pincode: /^[1-9]\d{5}$/.test(cleanPincode) ? cleanPincode : null,
        donor_address: donation.address ? sanitizeText(donation.address, 250) : null,
        donor_state: donation.state ? sanitizeText(donation.state, 60) : null,
        show_on_reel: showOnReel,
      };

      try {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/donations`, {
          method: 'POST',
          headers,
          body: JSON.stringify(fullPayload),
        });
        if (!res.ok) {
          const errText = await res.text().catch(() => '');
          // If new donor detail columns are not yet added in Supabase (PGRST204 / 42703),
          // retry with the core columns so the donation still persists on the Live Donor Reel.
          if (res.status === 400 && /PGRST204|42703|does not exist|schema cache/i.test(errText)) {
            console.warn('Supabase donations table missing optional column; retrying without show_on_reel/new fields.', errText);
            const compatPayload = {
              ...basePayload,
              donor_phone: donation.phone ? sanitizeText(donation.phone, 20) : null,
              donor_pincode: donation.pincode ? sanitizeText(donation.pincode, 10) : null,
              donor_address: donation.address ? sanitizeText(donation.address, 250) : null,
              donor_state: donation.state ? sanitizeText(donation.state, 60) : null,
            };
            let fallbackRes = await fetch(`${SUPABASE_URL}/rest/v1/donations`, {
              method: 'POST',
              headers,
              body: JSON.stringify(compatPayload),
            });
            if (!fallbackRes.ok && fallbackRes.status === 400) {
              fallbackRes = await fetch(`${SUPABASE_URL}/rest/v1/donations`, {
                method: 'POST',
                headers,
                body: JSON.stringify(basePayload),
              });
            }
            if (!fallbackRes.ok) {
              console.warn('Supabase fallback donation insert failed:', fallbackRes.status, await fallbackRes.text().catch(() => ''));
            }
          } else {
            console.warn('Supabase donation insert failed:', res.status, errText);
          }
        }
      } catch (err) {
        console.warn('Supabase donation network notice:', err);
      }
    }
  }, []);

  const handleOpenDonation = (amount = 1200, cause = '') => {
    setDonationModalState({
      isOpen: true,
      amount,
      cause,
    });
  };

  const handleCloseDonation = () => {
    setDonationModalState((prev) => ({ ...prev, isOpen: false }));
  };

  return (
    <>
      <Navbar
        onOpenDonation={handleOpenDonation}
        onOpenAboutUs={() => setAboutUsModalOpen(true)}
      />
      
      <main className="w-full pt-20">
        <LiveDonorReel donors={liveDonors} onOpenDonation={handleOpenDonation} />
        <Hero onOpenDonation={handleOpenDonation} />
        <Initiatives onOpenDonation={handleOpenDonation} />
        <VerifiedImpact />
        <Stories />
        <VolunteerSection
          onOpenDonation={handleOpenDonation}
          onDonationComplete={handleDonationComplete}
        />
      </main>

      <Footer />
      <FloatingWhatsApp />

      <AboutUsModal
        isOpen={aboutUsModalOpen}
        onClose={() => setAboutUsModalOpen(false)}
        onOpenDonation={handleOpenDonation}
      />

      <DonationModal
        isOpen={donationModalState.isOpen}
        onClose={handleCloseDonation}
        onDonationComplete={handleDonationComplete}
        defaultAmount={donationModalState.amount}
        defaultCause={donationModalState.cause}
      />

      <ThankYouModal
        isOpen={thankYouModalState.isOpen}
        onClose={() => setThankYouModalState({ isOpen: false, details: null })}
        details={thankYouModalState.details}
      />
    </>
  );
}
