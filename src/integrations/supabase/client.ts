import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  throw new Error(
    'Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY. Set these in your .env.local (see .env.example) and in Vercel env vars.'
  );
}

// Client-side Supabase instance — uses the public anon key only.
// This is safe to expose; Row Level Security policies protect your data.
export const supabase = createClient(url, anonKey);
