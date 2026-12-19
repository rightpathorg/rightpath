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
import AboutUsModal from '../components/AboutUsModal';
import Footer from '../components/Footer';
import FloatingWhatsApp from '../components/FloatingWhatsApp';

const LIVE_DONORS_STORAGE_KEY = 'rightpath_live_donors';
const MAX_DONORS = 30;
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://dmzvozhodrwnkzhozaxo.supabase.co';
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_AozZd9UnXpP3KpvL1XDDGQ_izvAUe7x';

function readLocalDonors() {
  try {
    const raw = window.localStorage.getItem(LIVE_DONORS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalDonors(list) {
  try {
    window.localStorage.setItem(LIVE_DONORS_STORAGE_KEY, JSON.stringify(list.slice(0, MAX_DONORS)));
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

  const fetchSupabaseDonors = useCallback(async () => {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY || SUPABASE_URL.includes('YOUR_PROJECT_ID')) return;
    try {
      const res = await fetch(
        `${SUPABASE_URL}/rest/v1/donations?select=id,donor_name,donor_photo,amount,cause,created_at&order=created_at.desc&limit=${MAX_DONORS}`,
        {
          headers: {
            apikey: SUPABASE_ANON_KEY,
            Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          },
        }
      );
      if (!res.ok) return;
      const rows = await res.json();
      if (Array.isArray(rows)) {
        const mapped = rows.map((row) => ({
          id: row.id || row.created_at,
          name: row.donor_name || 'Kind Supporter',
          photo: row.donor_photo || null,
          amount: Number(row.amount) || 0,
          cause: row.cause || 'General',
          created_at: row.created_at,
        }));
        setLiveDonors(mapped);
        saveLocalDonors(mapped);
      }
    } catch {
      // Silently stay on local live donor list when Supabase is offline/unconfigured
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
    const newEntry = {
      id: `local-${Date.now()}`,
      name: donation.name || 'Kind Supporter',
      photo: donation.photo || null,
      amount: Number(donation.amount) || 1200,
      cause: donation.cause || 'General',
      created_at: donation.created_at || new Date().toISOString(),
    };

    // Instantly update the Live Donor Reel UI
    setLiveDonors((prev) => {
      const updated = [newEntry, ...prev].slice(0, MAX_DONORS);
      saveLocalDonors(updated);
      return updated;
    });

    // Persist to Supabase REST API if configured & reachable
    if (SUPABASE_URL && SUPABASE_ANON_KEY && !SUPABASE_URL.includes('YOUR_PROJECT_ID')) {
      try {
        await fetch(`${SUPABASE_URL}/rest/v1/donations`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: SUPABASE_ANON_KEY,
            Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
            Prefer: 'return=minimal',
          },
          body: JSON.stringify({
            donor_name: newEntry.name,
            donor_email: donation.email || null,
            donor_photo: newEntry.photo || null,
            amount: newEntry.amount,
            frequency: donation.frequency || 'one-time',
            cause: newEntry.cause,
            created_at: newEntry.created_at,
          }),
        });
      } catch {
        // Already updated locally in Live Donor Reel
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
    </>
  );
}
