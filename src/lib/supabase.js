import { createClient } from '@supabase/supabase-js';

// Ambil variabel environment dari Vite (trim whitespace & quotes)
const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

if (!supabaseUrl) {
  console.warn('VITE_SUPABASE_URL is not set. Supabase client may not work.');
}
if (!supabaseAnonKey) {
  console.warn('VITE_SUPABASE_ANON_KEY is not set. Supabase client may not work.');
}

// Strip surrounding quotes if present in env variables
const cleanUrl = supabaseUrl.replace(/^\"|\"$/g, '').trim();
const cleanKey = supabaseAnonKey.replace(/^\"|\"$/g, '').trim();
export const supabase = createClient(cleanUrl, cleanKey);
