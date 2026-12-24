/**
 * RightPath NGO Dashboard — Data Layer, Supabase Sync & Program Metadata
 */
(function () {
  const SUPABASE_URL = window.SUPABASE_URL || 'https://dmzvozhodrwnkzhozaxo.supabase.co';
  const SUPABASE_ANON_KEY = window.SUPABASE_ANON_KEY || 'sb_publishable_AozZd9UnXpP3KpvL1XDDGQ_izvAUe7x';

  const PROGRAMS = [
    {
      id: 'education',
      name: 'Shiksha Abhiyan',
      hi: 'शिक्षा अभियान',
      tag: 'Education',
      unitAmount: 500,
      unitLabel: '₹500 / mo student',
      targetLabel: '5,000 Kids',
      targetAmount: 350000,
      achievedPct: 78,
      baseRaised: 273000,
      color: '#8b5cf6',
      gradient: 'linear-gradient(135deg, #4c1d95 0%, #7c3aed 55%, #38bdf8 100%)',
      matchKeys: ['education', 'shiksha', 'student', 'school', 'book', 'literacy'],
      icon: '<path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>'
    },
    {
      id: 'nutrition',
      name: 'Poshan Sahayata',
      hi: 'भोजन सहायता',
      tag: 'Nutrition',
      unitAmount: 1200,
      unitLabel: '₹1,200 / 10 meals',
      targetLabel: '4,000 Meals',
      targetAmount: 240000,
      achievedPct: 92,
      baseRaised: 220800,
      color: '#38bdf8',
      gradient: 'linear-gradient(135deg, #0c4a6e 0%, #0284c7 55%, #34d399 100%)',
      matchKeys: ['nutrition', 'poshan', 'meal', 'food', 'bhojan', 'feed', 'hunger'],
      icon: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>'
    },
    {
      id: 'healthcare',
      name: 'Arogya Seva',
      hi: 'स्वास्थ्य सेवा',
      tag: 'Healthcare',
      unitAmount: 850,
      unitLabel: '₹850 / medical kit',
      targetLabel: '24 Camps/Qtr',
      targetAmount: 200000,
      achievedPct: 65,
      baseRaised: 130000,
      color: '#ec4899',
      gradient: 'linear-gradient(135deg, #831843 0%, #db2777 55%, #f97316 100%)',
      matchKeys: ['health', 'arogya', 'medical', 'camp', 'hygiene', 'swasthya', 'kit'],
      icon: '<path d="M11 2v20"/><path d="M2 12h20"/><rect width="18" height="18" x="3" y="3" rx="4" stroke-opacity="0.45"/>'
    },
    {
      id: 'livelihoods',
      name: 'Kaushal Vikas',
      hi: 'कौशल विकास',
      tag: 'Livelihoods',
      unitAmount: 3000,
      unitLabel: '₹3,000 / graduate',
      targetLabel: '300 Graduates',
      targetAmount: 180000,
      achievedPct: 84,
      baseRaised: 151200,
      color: '#a78bfa',
      gradient: 'linear-gradient(135deg, #312e81 0%, #6366f1 55%, #c084fc 100%)',
      matchKeys: ['livelihood', 'kaushal', 'woman', 'women', 'skill', 'tailoring', 'empower', 'vocational'],
      icon: '<rect width="20" height="14" x="2" y="7" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>'
    },
    {
      id: 'elder',
      name: 'Vriddha Care',
      hi: 'बुजुर्गों की सेवा',
      tag: 'Elder Care',
      unitAmount: 1500,
      unitLabel: '₹1,500 / medicine pack',
      targetLabel: '250 Elders',
      targetAmount: 150000,
      achievedPct: 70,
      baseRaised: 105000,
      color: '#f59e0b',
      gradient: 'linear-gradient(135deg, #78350f 0%, #d97706 55%, #fb7185 100%)',
      matchKeys: ['elder', 'vriddha', 'senior', 'buzurg', 'medicine'],
      icon: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>'
    },
    {
      id: 'environment',
      name: 'Harit Pahal',
      hi: 'पर्यावरण व स्वच्छता',
      tag: 'Environment',
      unitAmount: 600,
      unitLabel: '₹600 / 5 saplings',
      targetLabel: '2,000 Saplings',
      targetAmount: 120000,
      achievedPct: 90,
      baseRaised: 108000,
      color: '#34d399',
      gradient: 'linear-gradient(135deg, #064e3b 0%, #059669 55%, #38bdf8 100%)',
      matchKeys: ['tree', 'harit', 'environment', 'sapling', 'green', 'clean', 'sanitation', 'water'],
      icon: '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>'
    }
  ];

  // City coordinates projected onto stylized India outline SVG viewBox (0 0 420 440)
  const INDIA_HUBS = [
    { state: 'Delhi', label: 'Delhi NCR', x: 170, y: 128, weight: 0.34, color: '#38bdf8' },
    { state: 'Uttar Pradesh', label: 'Lucknow / Noida', x: 215, y: 158, weight: 0.16, color: '#8b5cf6' },
    { state: 'Maharashtra', label: 'Mumbai / Pune', x: 132, y: 274, weight: 0.14, color: '#ec4899' },
    { state: 'Karnataka', label: 'Bengaluru', x: 158, y: 344, weight: 0.09, color: '#34d399' },
    { state: 'Rajasthan', label: 'Jaipur', x: 130, y: 155, weight: 0.07, color: '#a78bfa' },
    { state: 'Gujarat', label: 'Ahmedabad', x: 96, y: 214, weight: 0.06, color: '#f59e0b' },
    { state: 'West Bengal', label: 'Kolkata', x: 282, y: 216, weight: 0.05, color: '#38bdf8' },
    { state: 'Telangana', label: 'Hyderabad', x: 184, y: 292, weight: 0.05, color: '#8b5cf6' },
    { state: 'Tamil Nadu', label: 'Chennai', x: 194, y: 360, weight: 0.04, color: '#34d399' }
  ];

  function daysAgo(days, hourOffset) {
    const d = new Date();
    d.setDate(d.getDate() - days);
    d.setHours(Math.max(0, Math.min(23, hourOffset || 11)), (days * 17) % 60, 0, 0);
    return d.toISOString();
  }

  // Realistic preview records aligned with RightPath NGO causes & Indian states
  function buildSampleDonations() {
    const seeds = [
      ['Ananya Sharma', 5000, 'Shiksha Abhiyan - Education', 'monthly', 'Delhi', 0, 9],
      ['Rohan Mehta', 2400, 'Poshan Sahayata - Nutrition', 'one-time', 'Delhi', 0, 11],
      ['Priya Verma', 1200, 'Poshan Sahayata - Nutrition', 'one-time', 'Uttar Pradesh', 1, 14],
      ['Vikram Nair', 6000, 'Kaushal Vikas - Livelihoods', 'monthly', 'Maharashtra', 1, 10],
      ['Sneha Gupta', 1700, 'Arogya Seva - Healthcare', 'one-time', 'Delhi', 2, 16],
      ['Arjun Malhotra', 3000, 'Kaushal Vikas - Livelihoods', 'one-time', 'Karnataka', 3, 13],
      ['Kavita Joshi', 1500, 'Vriddha Care - Elder Care', 'monthly', 'Rajasthan', 4, 15],
      ['Siddharth Rao', 500, 'Shiksha Abhiyan - Education', 'monthly', 'Telangana', 5, 10],
      ['Meera Iyer', 1800, 'Harit Pahal - Environment', 'one-time', 'Tamil Nadu', 6, 17],
      ['Nikhil Kapoor', 10000, 'General Corpus - Immediate Need', 'one-time', 'Delhi', 7, 12],
      ['Pooja Bansal', 2500, 'Shiksha Abhiyan - Education', 'monthly', 'Uttar Pradesh', 9, 11],
      ['Aditya Desai', 3600, 'Poshan Sahayata - Nutrition', 'one-time', 'Gujarat', 11, 14],
      ['Ritu Chatterjee', 850, 'Arogya Seva - Healthcare', 'one-time', 'West Bengal', 13, 15],
      ['Karan Khanna', 4500, 'Vriddha Care - Elder Care', 'one-time', 'Delhi', 15, 10],
      ['Divya Krishnan', 1200, 'Harit Pahal - Environment', 'monthly', 'Karnataka', 18, 12],
      ['Harsh Vardhan', 7500, 'Shiksha Abhiyan - Education', 'one-time', 'Maharashtra', 21, 16],
      ['Neha Saxena', 2000, 'Arogya Seva - Healthcare', 'monthly', 'Uttar Pradesh', 24, 9],
      ['Amitabh Kulkarni', 3000, 'Kaushal Vikas - Livelihoods', 'one-time', 'Maharashtra', 27, 13],
      ['Shruti Tiwari', 1200, 'Poshan Sahayata - Nutrition', 'one-time', 'Delhi', 29, 15],
      ['Gaurav Bhatia', 5000, 'General Corpus - Immediate Need', 'one-time', 'Rajasthan', 35, 11],
      ['Tanvi Agarwal', 1500, 'Shiksha Abhiyan - Education', 'monthly', 'Delhi', 42, 10],
      ['Rajesh Pillai', 2400, 'Poshan Sahayata - Nutrition', 'one-time', 'Tamil Nadu', 51, 14],
      ['Ishita Bose', 4000, 'Arogya Seva - Healthcare', 'one-time', 'West Bengal', 63, 12],
      ['Manish Pandey', 3000, 'Kaushal Vikas - Livelihoods', 'monthly', 'Uttar Pradesh', 76, 11],
      ['Sakshi Jain', 600, 'Harit Pahal - Environment', 'one-time', 'Gujarat', 85, 16]
    ];

    return seeds.map((s, idx) => ({
      id: `demo-${idx + 1}`,
      donor_name: s[0],
      donor_email: `${s[0].toLowerCase().replace(/\s+/g, '.')}@example.org`,
      donor_photo: null,
      amount: s[1],
      cause: s[2],
      frequency: s[3],
      donor_state: s[4],
      donor_phone: null,
      donor_pincode: null,
      donor_address: null,
      created_at: daysAgo(s[5], s[6]),
      isDemo: true
    }));
  }

  function buildSampleVolunteers() {
    return [
      { id: 'v1', name: 'Riya Malhotra', email: 'riya.m@example.org', phone: '98110XXXXX', interest: 'Shiksha Abhiyan — Teaching', created_at: daysAgo(2, 10), isDemo: true },
      { id: 'v2', name: 'Dr. Sameer Khan', email: 'sameer.k@example.org', phone: '98710XXXXX', interest: 'Arogya Seva — Health Camps', created_at: daysAgo(5, 14), isDemo: true },
      { id: 'v3', name: 'Nandini Singh', email: 'nandini.s@example.org', phone: '99100XXXXX', interest: 'Poshan Sahayata — Meal Drives', created_at: daysAgo(8, 9), isDemo: true },
      { id: 'v4', name: 'Varun Chawla', email: 'varun.c@example.org', phone: '98180XXXXX', interest: 'Kaushal Vikas — Digital Literacy', created_at: daysAgo(14, 15), isDemo: true },
      { id: 'v5', name: 'Aditi Mishra', email: 'aditi.m@example.org', phone: '98990XXXXX', interest: 'Harit Pahal — Tree Plantation', created_at: daysAgo(19, 11), isDemo: true },
      { id: 'v6', name: 'Pranav Sethi', email: 'pranav.s@example.org', phone: '97110XXXXX', interest: 'Vriddha Care — Elder Companionship', created_at: daysAgo(26, 12), isDemo: true }
    ];
  }

  function escapeHtml(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function sanitizePhoto(url) {
    if (typeof url !== 'string') return '';
    const trimmed = url.trim();
    if (!trimmed) return '';
    if (/^data:image\/(?:jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/]+=*$/.test(trimmed)) return trimmed;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:') return parsed.href;
    } catch (_) {
      return '';
    }
    return '';
  }

  function formatINR(num) {
    const n = Math.round(Number(num) || 0);
    return '₹' + n.toLocaleString('en-IN');
  }

  function formatCompactINR(num) {
    const n = Number(num) || 0;
    if (n >= 10000000) return '₹' + (n / 10000000).toFixed(2) + 'Cr';
    if (n >= 100000) return '₹' + (n / 100000).toFixed(2) + 'L';
    if (n >= 1000) return '₹' + (n / 1000).toFixed(1) + 'K';
    return '₹' + Math.round(n).toLocaleString('en-IN');
  }

  function getInitials(name) {
    const parts = String(name || 'RP').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'RP';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function mapCauseToProgram(causeText) {
    const low = String(causeText || '').toLowerCase();
    for (const p of PROGRAMS) {
      if (p.matchKeys.some((k) => low.includes(k))) return p;
    }
    return PROGRAMS[0];
  }

  function readLocalDonations() {
    try {
      const raw = window.localStorage.getItem('rightpath_live_donors');
      if (!raw) return [];
      const arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return [];
      return arr.map((item, i) => ({
        id: String(item.id || `local-${i}`),
        donor_name: String(item.name || item.donor_name || 'Kind Supporter').slice(0, 100),
        donor_email: item.email || item.donor_email || null,
        donor_photo: sanitizePhoto(item.photo || item.donor_photo),
        amount: Math.max(0, Number(item.amount) || 0),
        cause: String(item.cause || 'General Corpus').slice(0, 80),
        frequency: item.frequency === 'monthly' ? 'monthly' : 'one-time',
        donor_state: item.donor_state || item.state || 'Delhi',
        created_at: item.created_at || new Date().toISOString(),
        isDemo: false
      }));
    } catch (_) {
      return [];
    }
  }

  async function fetchLiveTable(table, selectCols, orderCol, limit) {
    const headers = {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`
    };
    const url = `${SUPABASE_URL}/rest/v1/${table}?select=${selectCols}&order=${orderCol}.desc&limit=${limit}`;
    const res = await fetch(url, { headers });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  async function loadAllData() {
    let liveDonations = [];
    let liveVolunteers = [];
    let supabaseOk = false;
    let errorMsg = '';

    try {
      const rows = await fetchLiveTable(
        'donations',
        'id,donor_name,donor_email,donor_photo,amount,cause,frequency,donor_state,donor_phone,donor_pincode,donor_address,created_at',
        'created_at',
        250
      );
      if (Array.isArray(rows)) {
        liveDonations = rows.map((r, i) => ({
          id: String(r.id || `supa-${i}`),
          donor_name: String(r.donor_name || 'Kind Supporter').slice(0, 100),
          donor_email: r.donor_email || null,
          donor_photo: sanitizePhoto(r.donor_photo),
          amount: Math.max(0, Number(r.amount) || 0),
          cause: String(r.cause || 'General Corpus').slice(0, 80),
          frequency: r.frequency === 'monthly' ? 'monthly' : 'one-time',
          donor_state: r.donor_state || 'Delhi',
          donor_phone: r.donor_phone || null,
          donor_pincode: r.donor_pincode || null,
          donor_address: r.donor_address || null,
          created_at: r.created_at || new Date().toISOString(),
          isDemo: false
        }));
        supabaseOk = true;
      }
    } catch (err) {
      errorMsg = err.message || 'Unreachable';
      // Retry minimal columns in case optional columns aren't migrated yet
      try {
        const rows = await fetchLiveTable(
          'donations',
          'id,donor_name,amount,cause,created_at',
          'created_at',
          250
        );
        if (Array.isArray(rows)) {
          liveDonations = rows.map((r, i) => ({
            id: String(r.id || `supa-${i}`),
            donor_name: String(r.donor_name || 'Kind Supporter').slice(0, 100),
            donor_email: null,
            donor_photo: '',
            amount: Math.max(0, Number(r.amount) || 0),
            cause: String(r.cause || 'General Corpus').slice(0, 80),
            frequency: 'one-time',
            donor_state: 'Delhi',
            created_at: r.created_at || new Date().toISOString(),
            isDemo: false
          }));
          supabaseOk = true;
          errorMsg = '';
        }
      } catch (_) {
        // Fallback handled gracefully
      }
    }

    try {
      const vRows = await fetchLiveTable('volunteers', 'id,name,email,phone,interest,created_at', 'created_at', 100);
      if (Array.isArray(vRows)) {
        liveVolunteers = vRows.map((v, i) => ({
          id: String(v.id || `vol-${i}`),
          name: String(v.name || 'Volunteer').slice(0, 100),
          email: v.email || '—',
          phone: v.phone || '—',
          interest: v.interest || 'General Field Work',
          created_at: v.created_at || new Date().toISOString(),
          isDemo: false
        }));
      }
    } catch (_) {
      // Optional table
    }

    const cachedLocal = readLocalDonations();
    if (!liveDonations.length && cachedLocal.length) {
      liveDonations = cachedLocal;
    }

    return {
      supabaseOk,
      errorMsg,
      supabaseUrl: SUPABASE_URL,
      liveDonations,
      liveVolunteers,
      demoDonations: buildSampleDonations(),
      demoVolunteers: buildSampleVolunteers()
    };
  }

  window.RightPathData = {
    PROGRAMS,
    INDIA_HUBS,
    escapeHtml,
    sanitizePhoto,
    formatINR,
    formatCompactINR,
    getInitials,
    mapCauseToProgram,
    loadAllData
  };
})();
