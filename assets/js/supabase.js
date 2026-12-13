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
    script.onload = () => resolve();
    script.onerror = (err) => {
      supabaseLoadPromise = null;
      reject(err);
    };
    document.head.appendChild(script);
  });

  return supabaseLoadPromise;
}

async function getSupabaseClient() {
  if (supabaseClient) return supabaseClient;
  if (!SUPABASE_CONFIG.url || SUPABASE_CONFIG.url.includes('YOUR_PROJECT_ID')) {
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
      console.info('Supabase credentials not configured yet. Payload:', record);
      return { success: false, offline: true };
    }
    const { data, error } = await client.from('donations').insert([{
      donor_name: record.name || 'Anonymous',
      donor_email: record.email || null,
      donor_phone: record.phone || null,
      amount: record.amount,
      frequency: record.frequency || 'one-time',
      cause: record.cause || 'General',
      created_at: new Date().toISOString()
    }]);
    if (error) throw error;
    return { success: true, data };
  },

  // Record a volunteer registration
  async saveVolunteer(record) {
    const client = await getSupabaseClient();
    if (!client) {
      console.info('Supabase credentials not configured yet. Payload:', record);
      return { success: false, offline: true };
    }
    const { data, error } = await client.from('volunteers').insert([{
      name: record.name,
      email: record.email,
      phone: record.phone,
      interest: record.interest,
      created_at: new Date().toISOString()
    }]);
    if (error) throw error;
    return { success: true, data };
  }
};
