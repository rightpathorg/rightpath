/**
 * RightPath NGO - Supabase Client Integration
 * 
 * Replace SUPABASE_URL and SUPABASE_ANON_KEY below or provide them via window.
 */

const SUPABASE_CONFIG = {
  url: window.SUPABASE_URL || 'https://dmzvozhodrwnkzhozaxo.supabase.co',
  anonKey: window.SUPABASE_ANON_KEY || 'sb_publishable_AozZd9UnXpP3KpvL1XDDGQ_izvAUe7x'
};

let supabaseClient = null;
let supabaseLoadPromise = null;

function loadSupabaseSdk() {
  if (window.supabase) return Promise.resolve();
  if (supabaseLoadPromise) return supabaseLoadPromise;

  supabaseLoadPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.referrerPolicy = 'no-referrer';
    script.onload = () => resolve();
    script.onerror = (err) => {
      supabaseLoadPromise = null;
      reject(err);
    };
    document.head.appendChild(script);
  });

  return supabaseLoadPromise;
}

function sanitizeField(val, maxLen = 100) {
  return String(val || '').replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

function sanitizeAmount(val) {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 50 || num > 10000000) {
    throw new Error('Invalid donation amount');
  }
  return Math.round(num);
}

async function getSupabaseClient() {
  if (supabaseClient) return supabaseClient;
  if (!SUPABASE_CONFIG.url || !SUPABASE_CONFIG.url.startsWith('https://') || SUPABASE_CONFIG.url.includes('YOUR_PROJECT_ID')) {
    return null;
  }
  try {
    await loadSupabaseSdk();
    if (window.supabase) {
      supabaseClient = window.supabase.createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey);
    }
  } catch (e) {
    console.error('Supabase init error:', e);
  }
  return supabaseClient;
}

// RightPath Supabase Service Helper
window.RightPathSupabase = {
  getClient: getSupabaseClient,

  // Record a donation
  async saveDonation(record) {
    const client = await getSupabaseClient();
    if (!client) {
      console.info('Supabase credentials not configured yet.');
      return { success: false, offline: true };
    }
    const frequency = record.frequency === 'monthly' ? 'monthly' : 'one-time';
    const rawEmail = record.email ? sanitizeField(record.email, 120) : '';
    const safeEmail = rawEmail && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(rawEmail) ? rawEmail : null;
    const rawPhone = record.phone ? String(record.phone).replace(/\D/g, '').slice(0, 10) : '';
    const safePhone = /^\d{10}$/.test(rawPhone) ? rawPhone : null;
    const rawPincode = record.pincode ? String(record.pincode).replace(/\D/g, '').slice(0, 6) : '';
    const safePincode = /^[1-9]\d{5}$/.test(rawPincode) ? rawPincode : null;
    const baseRow = {
      donor_name: sanitizeField(record.name, 100) || 'Anonymous',
      donor_email: safeEmail,
      amount: sanitizeAmount(record.amount),
      frequency,
      cause: sanitizeField(record.cause, 80) || 'General',
      created_at: new Date().toISOString()
    };
    const addressRow = {
      ...baseRow,
      donor_phone: safePhone,
      donor_pincode: safePincode,
      donor_address: record.address ? sanitizeField(record.address, 250) : null,
      donor_state: record.state ? sanitizeField(record.state, 60) : null
    };
    const fullRow = {
      ...addressRow,
      show_on_reel: record.showOnReel !== false
    };
    let { data, error } = await client.from('donations').insert([fullRow]);
    if (error && /PGRST204|42703|does not exist|schema cache/i.test(`${error.code || ''} ${error.message || ''}`)) {
      console.warn('Supabase donations table missing optional column; retrying without show_on_reel.', error.message);
      let retry = await client.from('donations').insert([addressRow]);
      if (retry.error && /PGRST204|42703|does not exist|schema cache/i.test(`${retry.error.code || ''} ${retry.error.message || ''}`)) {
        retry = await client.from('donations').insert([baseRow]);
      }
      data = retry.data;
      error = retry.error;
    }
    if (error) throw error;
    return { success: true, data };
  },

  // Record a volunteer registration
  async saveVolunteer(record) {
    const client = await getSupabaseClient();
    if (!client) {
      console.info('Supabase credentials not configured yet.');
      return { success: false, offline: true };
    }
    const { data, error } = await client.from('volunteers').insert([{
      name: sanitizeField(record.name, 100),
      email: sanitizeField(record.email, 120),
      phone: sanitizeField(record.phone, 20),
      interest: sanitizeField(record.interest, 120),
      created_at: new Date().toISOString()
    }]);
    if (error) throw error;
    return { success: true, data };
  }
};
