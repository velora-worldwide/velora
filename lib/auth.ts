"use client";

/**
 * VELORA — local accounts & sessions (Phase 1).
 *
 * Local-only auth for now: accounts live in localStorage and passwords are
 * stored as-is on the device (this is a pre-Supabase local build — when the
 * backend lands, accounts move server-side with properly hashed passwords
 * and the same UI/session shapes keep working).
 *
 * Three ways in, per the product decision:
 *  - Demo        — a tutorial workspace with sample data, no sign-up.
 *  - Regular     — a personal account; its workspace starts EMPTY.
 *  - Organization — a business account; workspace starts EMPTY, plus the
 *                   Team area and business features.
 *
 * Accounts can also enable 2-Step Verification (TOTP, see lib/totp.ts).
 * Recovery codes are stored as simple hashes (see hashRecoveryCode) —
 * fine for a local demo store; a real backend would use a slow password
 * hash (bcrypt/argon2) server-side.
 */

import { useSyncExternalStore } from "react";
import { generateTotpSecret, otpauthUri, verifyTotp } from "./totp";

/* ------------------------------------------------------------------ types */

export type AccountType = "regular" | "organization";

export interface Account {
  id: string;
  name: string;
  email: string;
  /** Local build only — never do this with a real backend. */
  password: string;
  type: AccountType;
  /** Organization accounts only. */
  orgName?: string;
  createdAt: string;
  /* 2-Step Verification */
  totpSecret: string | null;
  totpEnabled: boolean;
  /** Hashed one-time recovery codes (see hashRecoveryCode). */
  recoveryCodes: string[];
}

export type Session = { kind: "demo" } | { kind: "account"; accountId: string };

/* -------------------------------------------------------------- storage */

const ACCOUNTS_KEY = "velora-accounts-v1";
const SESSION_KEY = "velora-session-v1";

function uid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

const nowISO = () => new Date().toISOString();

/* ------------------------------------------------------- accounts store */

let accountsCache: Account[] | null = null;
const accountListeners = new Set<() => void>();

function loadAccounts(): Account[] {
  if (accountsCache) return accountsCache;
  try {
    const raw = window.localStorage.getItem(ACCOUNTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Account[];
      if (Array.isArray(parsed)) {
        accountsCache = parsed;
        return accountsCache;
      }
    }
  } catch {
    // storage unavailable/corrupt — start fresh
  }
  accountsCache = [];
  return accountsCache;
}

function saveAccounts(next: Account[]) {
  accountsCache = next;
  try {
    window.localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(next));
  } catch {
    // storage full/unavailable — accounts still live in memory
  }
  accountListeners.forEach((listener) => listener());
}

function updateAccount(id: string, patch: Partial<Account>): Account | null {
  const accounts = loadAccounts();
  const target = accounts.find((a) => a.id === id);
  if (!target) return null;
  const updated = { ...target, ...patch };
  saveAccounts(accounts.map((a) => (a.id === id ? updated : a)));
  return updated;
}

function subscribeAccounts(listener: () => void): () => void {
  accountListeners.add(listener);
  return () => {
    accountListeners.delete(listener);
  };
}

const EMPTY_ACCOUNTS: Account[] = [];

function getAccountsSnapshot(): Account[] {
  return loadAccounts();
}

function getAccountsServerSnapshot(): Account[] {
  return EMPTY_ACCOUNTS;
}

/** All local accounts (rarely needed outside auth/settings). */
export function useAccounts(): Account[] {
  return useSyncExternalStore(
    subscribeAccounts,
    getAccountsSnapshot,
    getAccountsServerSnapshot,
  );
}

export function getAccountById(id: string): Account | null {
  return loadAccounts().find((a) => a.id === id) ?? null;
}

export function findAccountByEmail(email: string): Account | null {
  const clean = email.trim().toLowerCase();
  return loadAccounts().find((a) => a.email.toLowerCase() === clean) ?? null;
}

/* -------------------------------------------------------- session store */

let sessionCache: Session | null = null;
let sessionLoaded = false;
const sessionListeners = new Set<() => void>();

function loadSession(): Session | null {
  if (sessionLoaded) return sessionCache;
  sessionLoaded = true;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Session;
      if (parsed && (parsed.kind === "demo" || parsed.kind === "account")) {
        sessionCache = parsed;
        return sessionCache;
      }
    }
  } catch {
    // fall through — no session
  }
  sessionCache = null;
  return sessionCache;
}

function setSession(next: Session | null) {
  sessionCache = next;
  sessionLoaded = true;
  try {
    if (next) {
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(next));
    } else {
      window.localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // storage unavailable — session still lives in memory
  }
  sessionListeners.forEach((listener) => listener());
}

/** Subscribe to session changes (used by the data store to swap buckets). */
export function subscribeSession(listener: () => void): () => void {
  sessionListeners.add(listener);
  return () => {
    sessionListeners.delete(listener);
  };
}

/** Current session snapshot (stable reference between changes). */
export function getSessionSnapshot(): Session | null {
  return loadSession();
}

function getSessionServerSnapshot(): Session | null {
  return null;
}

/** React hook: the current session, or null when signed out. */
export function useSession(): Session | null {
  return useSyncExternalStore(
    subscribeSession,
    getSessionSnapshot,
    getSessionServerSnapshot,
  );
}

/** React hook: the signed-in account for an account session, else null. */
export function useCurrentAccount(): Account | null {
  const session = useSession();
  const accounts = useAccounts();
  if (!session || session.kind !== "account") return null;
  return accounts.find((a) => a.id === session.accountId) ?? null;
}

/** Non-hook accessor for the current session. */
export function currentSession(): Session | null {
  return loadSession();
}

/* ------------------------------------------------------------ demo mode */

export function enterDemo() {
  setSession({ kind: "demo" });
}

export function exitDemo() {
  setSession(null);
}

/* -------------------------------------------------------------- sign up */

export interface SignUpInput {
  name: string;
  email: string;
  password: string;
  type: AccountType;
  orgName?: string;
}

export type AuthResult =
  | { ok: true; account: Account }
  | { ok: false; message: string };

export function signUp(input: SignUpInput): AuthResult {
  const name = input.name.trim();
  const email = input.email.trim();
  if (!name) return { ok: false, message: "Please enter your name." };
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, message: "Please enter a valid email address." };
  }
  if (input.password.length < 6) {
    return { ok: false, message: "Password must be at least 6 characters." };
  }
  if (input.type === "organization" && !input.orgName?.trim()) {
    return { ok: false, message: "Please enter your organization name." };
  }
  if (findAccountByEmail(email)) {
    return {
      ok: false,
      message: "An account with this email already exists. Try signing in.",
    };
  }
  const account: Account = {
    id: uid(),
    name,
    email,
    password: input.password,
    type: input.type,
    orgName: input.type === "organization" ? input.orgName?.trim() : undefined,
    createdAt: nowISO(),
    totpSecret: null,
    totpEnabled: false,
    recoveryCodes: [],
  };
  saveAccounts([...loadAccounts(), account]);
  setSession({ kind: "account", accountId: account.id });
  return { ok: true, account };
}

/* -------------------------------------------------------------- sign in */

export type SignInResult =
  | { status: "ok"; account: Account }
  | { status: "needs-totp"; accountId: string }
  | { status: "error"; message: string };

/**
 * Step 1 of sign-in: email + password. If the account has 2-Step
 * Verification on, no session is created yet — the caller must collect a
 * code and call completeTotpSignIn().
 */
export function signIn(email: string, password: string): SignInResult {
  const account = findAccountByEmail(email);
  if (!account || account.password !== password) {
    return { status: "error", message: "Email or password doesn't match our records." };
  }
  if (account.totpEnabled) {
    return { status: "needs-totp", accountId: account.id };
  }
  setSession({ kind: "account", accountId: account.id });
  return { status: "ok", account };
}

/** Step 2 of sign-in (2FA accounts only): TOTP code or a recovery code. */
export function completeTotpSignIn(
  accountId: string,
  code: string,
): { ok: true } | { ok: false; message: string } {
  const account = getAccountById(accountId);
  if (!account) return { ok: false, message: "Account not found. Please sign in again." };
  if (!checkTotpOrRecovery(account, code)) {
    return { ok: false, message: "That code isn't valid. Check your authenticator app and try again." };
  }
  setSession({ kind: "account", accountId: account.id });
  return { ok: true };
}

export function signOut() {
  setSession(null);
}

/* ------------------------------------------------------- recovery codes */

/**
 * Demo-grade hash for recovery codes (FNV-1a, double pass, salted with the
 * account id). Recovery codes are high-entropy random strings, so a fast
 * hash is acceptable for this local store — a real backend would store
 * them with a slow password hash server-side.
 */
function hashRecoveryCode(code: string, accountId: string): string {
  const normalized = code.toUpperCase().replace(/[\s-]/g, "");
  const input = `${accountId}:${normalized}`;
  const fnv = (seed: number) => {
    let hash = seed;
    for (let i = 0; i < input.length; i++) {
      hash ^= input.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
    return (hash >>> 0).toString(16).padStart(8, "0");
  };
  return fnv(0x811c9dc5) + fnv(0x01000193);
}

function randomCodeChunk(): string {
  const bytes = new Uint8Array(2);
  if (typeof crypto !== "undefined" && "getRandomValues" in crypto) {
    crypto.getRandomValues(bytes);
  } else {
    bytes[0] = Math.floor(Math.random() * 256);
    bytes[1] = Math.floor(Math.random() * 256);
  }
  return ((bytes[0] << 8) | bytes[1]).toString(16).toUpperCase().padStart(4, "0");
}

/** Generate `count` fresh one-time recovery codes like "A1B2-C3D4". */
export function generateRecoveryCodes(count = 8): string[] {
  return Array.from({ length: count }, () => `${randomCodeChunk()}-${randomCodeChunk()}`);
}

/**
 * Check a code against an account: a live TOTP code, or an unused recovery
 * code (which is consumed on success so it can never be reused).
 */
export function checkTotpOrRecovery(account: Account, code: string): boolean {
  const clean = code.trim();
  if (account.totpEnabled && account.totpSecret && verifyTotp(account.totpSecret, clean)) {
    return true;
  }
  const hashed = hashRecoveryCode(clean, account.id);
  const idx = account.recoveryCodes.indexOf(hashed);
  if (idx !== -1) {
    const remaining = [...account.recoveryCodes];
    remaining.splice(idx, 1);
    updateAccount(account.id, { recoveryCodes: remaining });
    return true;
  }
  return false;
}

/* ------------------------------------------------- 2-Step Verification */

/** Begin setup: generate (but don't enable) a secret. Returns what to show the user. */
export function beginTotpSetup(
  accountId: string,
): { ok: true; secret: string; uri: string } | { ok: false; message: string } {
  const account = getAccountById(accountId);
  if (!account) return { ok: false, message: "Account not found." };
  const secret = generateTotpSecret();
  updateAccount(accountId, { totpSecret: secret });
  return { ok: true, secret, uri: otpauthUri(secret, account.email) };
}

/**
 * Confirm setup with a live code from the authenticator app. On success
 * 2FA turns on and 8 one-time recovery codes are generated — the plain
 * codes are returned ONCE so the UI can show them; only hashes are stored.
 */
export function confirmTotpSetup(
  accountId: string,
  code: string,
): { ok: true; recoveryCodes: string[] } | { ok: false; message: string } {
  const account = getAccountById(accountId);
  if (!account || !account.totpSecret) {
    return { ok: false, message: "Start the setup again to get a new key." };
  }
  if (!verifyTotp(account.totpSecret, code.trim())) {
    return { ok: false, message: "That code doesn't match. Wait for a fresh code and try again." };
  }
  const plain = generateRecoveryCodes(8);
  updateAccount(accountId, {
    totpEnabled: true,
    recoveryCodes: plain.map((c) => hashRecoveryCode(c, accountId)),
  });
  return { ok: true, recoveryCodes: plain };
}

/** Cancel a pending (not yet confirmed) setup. */
export function cancelTotpSetup(accountId: string) {
  const account = getAccountById(accountId);
  if (account && !account.totpEnabled) {
    updateAccount(accountId, { totpSecret: null });
  }
}

/** Disable 2FA — requires a live TOTP code or an unused recovery code. */
export function disableTotp(
  accountId: string,
  code: string,
): { ok: true } | { ok: false; message: string } {
  const account = getAccountById(accountId);
  if (!account) return { ok: false, message: "Account not found." };
  if (!checkTotpOrRecovery(account, code)) {
    return { ok: false, message: "That code isn't valid, so 2-Step Verification stays on." };
  }
  updateAccount(accountId, { totpEnabled: false, totpSecret: null, recoveryCodes: [] });
  return { ok: true };
}

/** How many recovery codes the account has left. */
export function recoveryCodesLeft(account: Account): number {
  return account.recoveryCodes.length;
}

/* -------------------------------------------------------- password change */

export function changePassword(
  accountId: string,
  currentPassword: string,
  newPassword: string,
): { ok: true } | { ok: false; message: string } {
  const account = getAccountById(accountId);
  if (!account) return { ok: false, message: "Account not found." };
  if (account.password !== currentPassword) {
    return { ok: false, message: "Your current password is incorrect." };
  }
  if (newPassword.length < 6) {
    return { ok: false, message: "New password must be at least 6 characters." };
  }
  updateAccount(accountId, { password: newPassword });
  return { ok: true };
}
