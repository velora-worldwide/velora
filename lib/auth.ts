"use client";

/**
 * VELORA — accounts & sessions (Supabase Auth).
 *
 * Three ways in, per the product decision:
 *  - Demo        — a tutorial workspace with sample data, no sign-up.
 *                  Stays EXACTLY local: a flag in localStorage, a seeded
 *                  local data bucket, no Supabase involvement at all.
 *  - Regular     — a personal Supabase account; its workspace starts EMPTY.
 *  - Organization — a business Supabase account; workspace starts EMPTY,
 *                   plus the Team area and business features.
 *
 * Real accounts live in Supabase Auth (email + password, server-side
 * hashing). Display info (name, account type, organization name) comes
 * from the `profiles` row, which a database trigger creates from the
 * sign-up metadata (name / account_type / org_name).
 *
 * Social sign-in (GitHub) and account linking live further down —
 * OAuth users carry no sign-up metadata, so their profile defaults to
 * Regular and their name falls back to the provider's.
 *
 * 2-Step Verification uses Supabase Auth MFA (authenticator-app TOTP):
 * see the MFA section below. Supabase MFA has no recovery codes.
 *
 * The hook shapes (`useSession`, `useCurrentAccount`) and the `Session`
 * type are unchanged from the local build, so components and the data
 * store keep working as before.
 */

import { useSyncExternalStore } from "react";
import type { User, UserIdentity } from "@supabase/supabase-js";
import { supabase } from "./supabase";

/* ------------------------------------------------------------------ types */

export type AccountType = "regular" | "organization";

export interface Account {
  id: string;
  name: string;
  email: string;
  type: AccountType;
  /** Organization accounts only. */
  orgName?: string;
  createdAt: string;
}

export type Session = { kind: "demo" } | { kind: "account"; accountId: string };

interface ProfileRow {
  id: string;
  name: string;
  account_type: AccountType;
  org_name: string | null;
  created_at: string;
}

/* ------------------------------------------------------------- auth state
 *
 * One module-level state object behind useSyncExternalStore:
 *  - `demo`       — the local demo flag (localStorage).
 *  - `user`       — the Supabase Auth user, once restored/changed.
 *  - `profile`    — the user's profiles row (display info).
 *  - `mfaPending` — password sign-in succeeded but the account requires
 *                   an MFA code (aal2) that hasn't been given yet. While
 *                   pending, the derived session is null, so the app
 *                   shell stays closed and Welcome shows the code step.
 *  - `ready`      — the initial Supabase session restore has finished.
 */

interface AuthState {
  ready: boolean;
  demo: boolean;
  user: User | null;
  profile: ProfileRow | null;
  mfaPending: boolean;
}

const DEMO_SESSION_KEY = "velora-session-v1"; // legacy key, now demo-only

const authState: AuthState = {
  ready: false,
  demo: false,
  user: null,
  profile: null,
  mfaPending: false,
};

let derivedSession: Session | null = null;
let derivedAccount: Account | null = null;
const listeners = new Set<() => void>();

function computeSession(): Session | null {
  if (authState.demo) return { kind: "demo" };
  if (authState.user && !authState.mfaPending) {
    return { kind: "account", accountId: authState.user.id };
  }
  return null;
}

function computeAccount(): Account | null {
  const { user, profile } = authState;
  if (!user) return null;
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const metaName = (...keys: string[]): string => {
    for (const key of keys) {
      const value = meta[key];
      if (typeof value === "string" && value.trim()) return value;
    }
    return "";
  };
  // Social sign-in users have no sign-up metadata of ours: providers stash
  // the display name under different keys (name / full_name / user_name)
  // in user_metadata, and in each linked identity's identity_data.
  const identityName = (user.identities ?? [])
    .map((identity) => {
      const data = (identity.identity_data ?? {}) as Record<string, unknown>;
      for (const key of ["full_name", "name", "user_name"]) {
        const value = data[key];
        if (typeof value === "string" && value.trim()) return value;
      }
      return "";
    })
    .find((value) => value);
  const name =
    profile?.name ||
    metaName("name", "full_name", "user_name") ||
    identityName ||
    user.email?.split("@")[0] ||
    "Account";
  const type: AccountType =
    profile?.account_type ??
    (meta.account_type === "organization" ? "organization" : "regular");
  const orgName =
    profile?.org_name ??
    (typeof meta.org_name === "string" ? meta.org_name : undefined) ??
    undefined;
  return {
    id: user.id,
    name,
    email: user.email ?? "",
    type,
    orgName: type === "organization" ? orgName : undefined,
    createdAt: profile?.created_at ?? user.created_at,
  };
}

/** Recompute derived values (keeping stable references) and notify. */
function emit() {
  const nextSession = computeSession();
  const sessionChanged =
    nextSession?.kind !== derivedSession?.kind ||
    (nextSession?.kind === "account" &&
      derivedSession?.kind === "account" &&
      nextSession.accountId !== derivedSession.accountId) ||
    (nextSession === null) !== (derivedSession === null);
  if (sessionChanged) derivedSession = nextSession;

  const nextAccount = computeAccount();
  const accountChanged =
    JSON.stringify(nextAccount) !== JSON.stringify(derivedAccount);
  if (accountChanged) derivedAccount = nextAccount;

  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/* ------------------------------------------------------------ demo (local) */

function loadDemoFlag(): boolean {
  try {
    const raw = window.localStorage.getItem(DEMO_SESSION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Session;
      return parsed?.kind === "demo";
    }
  } catch {
    // storage unavailable — no demo session
  }
  return false;
}

function persistDemoFlag() {
  try {
    if (authState.demo) {
      window.localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify({ kind: "demo" }));
    } else {
      window.localStorage.removeItem(DEMO_SESSION_KEY);
    }
  } catch {
    // storage unavailable — demo flag still lives in memory
  }
}

export function enterDemo() {
  authState.demo = true;
  persistDemoFlag();
  emit();
}

export function exitDemo() {
  authState.demo = false;
  persistDemoFlag();
  emit();
}

/* ------------------------------------------------------- supabase plumbing */

let initialized = false;
let profileFetchFor: string | null = null;

async function fetchProfile(userId: string) {
  if (profileFetchFor === userId && authState.profile?.id === userId) return;
  profileFetchFor = userId;
  const { data, error } = await supabase
    .from("profiles")
    .select("id, name, account_type, org_name, created_at")
    .eq("id", userId)
    .single();
  if (profileFetchFor !== userId) return; // superseded by a newer user
  if (error) {
    // The trigger normally creates the row at sign-up; if it's missing we
    // fall back to auth metadata for display (see computeAccount).
    console.error("[velora] failed to load profile:", error.message);
    return;
  }
  authState.profile = data as ProfileRow;
  emit();
}

/**
 * If the signed-in user has a verified TOTP factor but this session is
 * only aal1, an MFA code is still owed before the shell may open.
 */
async function refreshMfaPending() {
  if (!authState.user) {
    if (authState.mfaPending) {
      authState.mfaPending = false;
      emit();
    }
    return;
  }
  const { data, error } =
    await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (error || !data) return;
  const pending =
    data.nextLevel === "aal2" && data.currentLevel !== "aal2";
  if (pending !== authState.mfaPending) {
    authState.mfaPending = pending;
    emit();
  }
}

function handleUser(user: User | null) {
  const prevId = authState.user?.id ?? null;
  authState.user = user;
  if (!user) {
    authState.profile = null;
    authState.mfaPending = false;
    profileFetchFor = null;
  } else if (user.id !== prevId) {
    authState.profile = null;
    void fetchProfile(user.id);
    void refreshMfaPending();
  }
  emit();
}

function initAuth() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;
  authState.demo = loadDemoFlag();

  void supabase.auth.getSession().then(({ data }) => {
    handleUser(data.session?.user ?? null);
    authState.ready = true;
    if (data.session?.user) void refreshMfaPending();
    emit();
  });

  supabase.auth.onAuthStateChange((event, session) => {
    handleUser(session?.user ?? null);
    if (
      event === "SIGNED_IN" ||
      event === "INITIAL_SESSION" ||
      event === "MFA_CHALLENGE_VERIFIED"
    ) {
      void refreshMfaPending();
    }
    if (event === "SIGNED_OUT") {
      authState.mfaPending = false;
    }
    emit();
  });
}

/* ------------------------------------------------------------ session API */

/** Subscribe to session changes (used by the data store to swap buckets). */
export function subscribeSession(listener: () => void): () => void {
  initAuth();
  return subscribe(listener);
}

/** Current session snapshot (stable reference between changes). */
export function getSessionSnapshot(): Session | null {
  initAuth();
  return derivedSession;
}

function getSessionServerSnapshot(): Session | null {
  return null;
}

/** React hook: the current session, or null when signed out. */
export function useSession(): Session | null {
  initAuth();
  return useSyncExternalStore(
    subscribeSession,
    getSessionSnapshot,
    getSessionServerSnapshot,
  );
}

/** React hook: the signed-in account for an account session, else null. */
export function useCurrentAccount(): Account | null {
  initAuth();
  return useSyncExternalStore(
    subscribe,
    () => derivedAccount,
    () => null,
  );
}

/** React hook: has the initial Supabase session restore finished? */
export function useAuthReady(): boolean {
  initAuth();
  return useSyncExternalStore(
    subscribe,
    () => authState.ready,
    () => false,
  );
}

/** React hook: is an MFA code still owed before the shell can open? */
export function useMfaPending(): boolean {
  initAuth();
  return useSyncExternalStore(
    subscribe,
    () => authState.mfaPending,
    () => false,
  );
}

/** Non-hook accessor for the current session. */
export function currentSession(): Session | null {
  return getSessionSnapshot();
}

/* -------------------------------------------------------------- sign up */

export interface SignUpInput {
  name: string;
  email: string;
  password: string;
  type: AccountType;
  orgName?: string;
}

export type SignUpResult =
  | { status: "signed-in" }
  | { status: "confirm-email"; email: string; message: string }
  | { status: "error"; message: string };

export async function signUp(input: SignUpInput): Promise<SignUpResult> {
  const name = input.name.trim();
  const email = input.email.trim();
  if (!name) return { status: "error", message: "Please enter your name." };
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { status: "error", message: "Please enter a valid email address." };
  }
  if (input.password.length < 6) {
    return { status: "error", message: "Password must be at least 6 characters." };
  }
  if (input.type === "organization" && !input.orgName?.trim()) {
    return { status: "error", message: "Please enter your organization name." };
  }

  const { data, error } = await supabase.auth.signUp({
    email,
    password: input.password,
    options: {
      data: {
        name,
        account_type: input.type,
        org_name: input.type === "organization" ? input.orgName?.trim() : null,
      },
    },
  });
  if (error) {
    return { status: "error", message: friendlyAuthError(error.message) };
  }
  // Supabase returns a user with no identities when the email is taken
  // but confirmation is on (it deliberately avoids leaking which).
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    return {
      status: "error",
      message: "An account with this email already exists. Try signing in.",
    };
  }
  if (!data.session) {
    // Email confirmation is enabled: the account exists but no session
    // until the user clicks the link in their inbox.
    return {
      status: "confirm-email",
      email,
      message:
        "Account created — check your email to confirm your account, then sign in.",
    };
  }
  // Session returned: onAuthStateChange signs the user in.
  return { status: "signed-in" };
}

/**
 * Resend the sign-up confirmation email (Supabase Auth). Used by the
 * verification alert on the Welcome screen after sign-up, and when a
 * sign-in attempt hits an unverified email.
 */
export async function resendVerificationEmail(
  email: string,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const clean = email.trim();
  if (!clean) {
    return { ok: false, message: "Enter your email address first." };
  }
  const { error } = await supabase.auth.resend({ type: "signup", email: clean });
  if (error) {
    return { ok: false, message: friendlyAuthError(error.message) };
  }
  return { ok: true };
}

/* -------------------------------------------------------------- sign in */

export type SignInResult =
  | { status: "ok" }
  | { status: "needs-mfa" }
  | { status: "email-not-confirmed"; email: string }
  | { status: "error"; message: string };

/**
 * Step 1 of sign-in: email + password. If the account has 2-Step
 * Verification on, the Supabase session exists only at aal1 — the result
 * is "needs-mfa" and the shell stays closed until verifyMfaSignIn().
 */
export async function signIn(email: string, password: string): Promise<SignInResult> {
  const { error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) {
    // Unverified email gets its own result so Welcome can show the
    // verification alert (steps + resend) instead of a generic error.
    if (error.message.toLowerCase().includes("email not confirmed")) {
      return { status: "email-not-confirmed", email: email.trim() };
    }
    return { status: "error", message: friendlyAuthError(error.message) };
  }
  await refreshMfaPending();
  return authState.mfaPending ? { status: "needs-mfa" } : { status: "ok" };
}

/** Step 2 of sign-in (MFA accounts only): a 6-digit authenticator code. */
export async function verifyMfaSignIn(
  code: string,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const factor = await getVerifiedTotpFactor();
  if (!factor) {
    return { ok: false, message: "No authenticator is set up on this account." };
  }
  return challengeAndVerify(factor.id, code);
}

export async function signOut() {
  authState.demo = false;
  persistDemoFlag();
  await supabase.auth.signOut();
  authState.user = null;
  authState.profile = null;
  authState.mfaPending = false;
  profileFetchFor = null;
  emit();
}

/* ------------------------------------------- social sign-in & linking
 *
 * "Continue with GitHub" is Supabase OAuth: the
 * browser leaves for the provider and comes back to the app origin,
 * where the normal session restore picks the session up. A brand-new
 * OAuth user gets a profiles row from the DB trigger; with no sign-up
 * metadata of ours, account_type defaults to 'regular' and the display
 * name falls back to the provider's name (see computeAccount).
 *
 * Signed-in users can also LINK a provider to their existing account
 * (Settings → Connected accounts). Linking only works when "Allow
 * manual linking" is enabled in the Supabase dashboard — until then
 * linkIdentity returns an error, surfaced via friendlyAuthError.
 */

export type OAuthProvider = "github";

export type ProviderResult = { ok: true } | { ok: false; message: string };

/** Start an OAuth sign-in. On success the browser navigates away. */
export async function signInWithProvider(
  provider: OAuthProvider,
): Promise<ProviderResult> {
  const { error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: window.location.origin },
  });
  if (error) {
    return { ok: false, message: friendlyAuthError(error.message) };
  }
  return { ok: true };
}

/** The signed-in user's identities (email + any linked providers). */
export async function getIdentities(): Promise<{
  identities: UserIdentity[];
  error: string | null;
}> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    if (error) console.error("[velora] getUser failed:", error.message);
    return { identities: [], error: "Could not load your connected accounts." };
  }
  return { identities: data.user.identities ?? [], error: null };
}

/** Link a provider to the current account. Redirects on success. */
export async function linkProvider(
  provider: OAuthProvider,
): Promise<ProviderResult> {
  const { error } = await supabase.auth.linkIdentity({
    provider,
    options: { redirectTo: `${window.location.origin}/settings` },
  });
  if (error) {
    return { ok: false, message: friendlyAuthError(error.message) };
  }
  return { ok: true };
}

/** Remove a linked identity from the current account. */
export async function unlinkProvider(
  identity: UserIdentity,
): Promise<ProviderResult> {
  const { error } = await supabase.auth.unlinkIdentity(identity);
  if (error) {
    return { ok: false, message: friendlyAuthError(error.message) };
  }
  return { ok: true };
}

/* ------------------------------------------------- 2-Step Verification
 * Supabase Auth MFA (TOTP). Supabase provides NO recovery codes for MFA:
 * if a user loses their authenticator, the honest backup is an
 * authenticator app with its own backup/sync, or a support reset.
 */

export interface TotpFactorInfo {
  id: string;
  friendlyName: string | null;
}

interface MfaFactor {
  id: string;
  factor_type: string;
  status: string;
  friendly_name?: string;
}

/** The account's verified TOTP factor, if 2-Step Verification is on. */
export async function getVerifiedTotpFactor(): Promise<TotpFactorInfo | null> {
  const { data, error } = await supabase.auth.mfa.listFactors();
  if (error || !data) {
    if (error) console.error("[velora] listFactors failed:", error.message);
    return null;
  }
  const all = (data.all ?? []) as MfaFactor[];
  const factor =
    all.find((f) => f.factor_type === "totp" && f.status === "verified") ??
    (data.totp ?? []).find((f: MfaFactor) => f.status === "verified");
  if (!factor) return null;
  return { id: factor.id, friendlyName: factor.friendly_name ?? null };
}

async function challengeAndVerify(
  factorId: string,
  code: string,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const clean = code.trim();
  if (!/^\d{6}$/.test(clean)) {
    return { ok: false, message: "Enter the 6-digit code from your authenticator app." };
  }
  const { data: challenge, error: challengeError } =
    await supabase.auth.mfa.challenge({ factorId });
  if (challengeError || !challenge) {
    return {
      ok: false,
      message: friendlyAuthError(challengeError?.message ?? "Could not start verification."),
    };
  }
  const { error: verifyError } = await supabase.auth.mfa.verify({
    factorId,
    challengeId: challenge.id,
    code: clean,
  });
  if (verifyError) {
    return {
      ok: false,
      message: "That code isn't valid. Check your authenticator app and try again.",
    };
  }
  // Session is now aal2 — the pending gate lifts.
  authState.mfaPending = false;
  emit();
  return { ok: true };
}

export type EnrollTotpResult =
  | { ok: true; factorId: string; qrCode: string; secret: string; uri: string }
  | { ok: false; message: string };

/** Begin MFA setup: enroll a TOTP factor (not active until confirmed). */
export async function enrollTotp(): Promise<EnrollTotpResult> {
  // Clean up any stale unverified factors so re-trying setup just works.
  const { data: existing } = await supabase.auth.mfa.listFactors();
  const unverified = ((existing?.all ?? []) as MfaFactor[]).filter(
    (f) => f.factor_type === "totp" && f.status === "unverified",
  );
  for (const f of unverified) {
    await supabase.auth.mfa.unenroll({ factorId: f.id });
  }

  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: "Authenticator app",
    issuer: "VELORA",
  });
  if (error || !data) {
    return {
      ok: false,
      message: friendlyAuthError(error?.message ?? "Could not start setup."),
    };
  }
  return {
    ok: true,
    factorId: data.id,
    qrCode: data.totp.qr_code,
    secret: data.totp.secret,
    uri: data.totp.uri,
  };
}

/** Confirm MFA setup with a live code — this turns 2-Step Verification on. */
export async function confirmTotpEnrollment(
  factorId: string,
  code: string,
): Promise<{ ok: true } | { ok: false; message: string }> {
  return challengeAndVerify(factorId, code);
}

/** Cancel a pending (not yet confirmed) MFA setup. */
export async function cancelTotpEnrollment(factorId: string) {
  const { error } = await supabase.auth.mfa.unenroll({ factorId });
  if (error) console.error("[velora] cancel enroll failed:", error.message);
}

/**
 * Turn 2-Step Verification off. Supabase requires an aal2 session to
 * unenroll a verified factor, so first challenge + verify with a current
 * code (which elevates this session), then unenroll.
 */
export async function disableTotp(
  factorId: string,
  code: string,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const verified = await challengeAndVerify(factorId, code);
  if (!verified.ok) {
    return { ok: false, message: "That code isn't valid, so 2-Step Verification stays on." };
  }
  const { error } = await supabase.auth.mfa.unenroll({ factorId });
  if (error) {
    return { ok: false, message: friendlyAuthError(error.message) };
  }
  return { ok: true };
}

/* -------------------------------------------------------- password change */

/**
 * Change the signed-in user's password. The current password is verified
 * by re-authenticating first; then supabase.auth.updateUser sets the new
 * one. Note: re-authenticating starts a fresh aal1 session, so an
 * MFA-enabled user will be asked for their authenticator code again
 * before the app shell reopens — that is Supabase working as designed.
 */
export async function changePassword(
  currentPassword: string,
  newPassword: string,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const email = authState.user?.email;
  if (!email) return { ok: false, message: "You are not signed in." };
  if (newPassword.length < 6) {
    return { ok: false, message: "New password must be at least 6 characters." };
  }
  const { error: reauthError } = await supabase.auth.signInWithPassword({
    email,
    password: currentPassword,
  });
  if (reauthError) {
    return { ok: false, message: "Your current password is incorrect." };
  }
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) {
    return { ok: false, message: friendlyAuthError(error.message) };
  }
  await refreshMfaPending();
  return { ok: true };
}

/* ----------------------------------------------------------------- misc */

function friendlyAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("provider is not enabled") || m.includes("unsupported provider")) {
    return "That social sign-in isn't switched on yet — it needs activating in Supabase first. Email sign-in still works.";
  }
  if (m.includes("manual linking")) {
    return "Account linking isn't enabled yet — it needs “Allow manual linking” turned on in Supabase (Authentication settings).";
  }
  if (m.includes("identity") && m.includes("already")) {
    return "That account is already linked to a different VELORA user.";
  }
  if (m.includes("invalid login credentials")) {
    return "Email or password doesn't match our records.";
  }
  if (m.includes("email not confirmed")) {
    return "Please confirm your email first — check your inbox for the confirmation link, then sign in.";
  }
  if (m.includes("user already registered")) {
    return "An account with this email already exists. Try signing in.";
  }
  if (m.includes("password should be at least")) {
    return "Password must be at least 6 characters.";
  }
  if (m.includes("rate limit") || m.includes("too many")) {
    return "Too many attempts — please wait a moment and try again.";
  }
  return message;
}
