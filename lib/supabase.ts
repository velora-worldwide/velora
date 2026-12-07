/**
 * VELORA — Supabase browser client (singleton).
 *
 * Only the PUBLIC client values are used here: the project URL and the
 * anon key. They are safe in browser code — Row Level Security on every
 * table is what actually protects user data. The service_role key is a
 * server-only secret and must NEVER appear in this app.
 *
 * The literal fallbacks below are those same public values, so the app
 * still builds and runs if the env vars haven't been set yet (e.g. a
 * fresh Vercel deploy before Environment Variables are configured).
 */

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const FALLBACK_URL = "https://fyllobctzyxmsfyjlubw.supabase.co";
const FALLBACK_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ5bGxvYmN0enl4bXNmeWpsdWJ3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY2ODQ0MTAsImV4cCI6MjExMjI2MDQxMH0.JBfwNzIcroNnYmL765hZnmRJyaqzEaVLIaPpyqqk2RM";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? FALLBACK_URL;
const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? FALLBACK_ANON_KEY;

let client: SupabaseClient | null = null;

/** The shared Supabase browser client. */
export function getSupabase(): SupabaseClient {
  if (!client) {
    client = createClient(supabaseUrl, supabaseAnonKey);
  }
  return client;
}

export const supabase = getSupabase();
