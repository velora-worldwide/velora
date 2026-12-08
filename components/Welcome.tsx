"use client";

import { useState, type FormEvent } from "react";
import PasswordField from "@/components/PasswordField";
import { DiscordIcon, GitHubIcon, GoogleIcon } from "@/components/BrandIcons";
import {
  enterDemo,
  signIn,
  signInWithProvider,
  signOut,
  signUp,
  useMfaPending,
  verifyMfaSignIn,
  type AccountType,
  type OAuthProvider,
} from "@/lib/auth";

/**
 * Welcome — the front door of VELORA, shown when there is no session.
 *
 * Three ways in (product decision):
 *  1. Demo         — tutorial workspace with sample data, no sign-up.
 *  2. Regular      — personal account; workspace starts completely EMPTY.
 *  3. Organization — business account; EMPTY workspace + team features.
 * Plus a sign-in form for existing accounts, and "Continue with
 * Google / GitHub / Discord" social sign-in (Supabase OAuth — the
 * providers must be activated in the Supabase dashboard before those
 * buttons work live). Accounts are Supabase Auth accounts: sign-up may
 * require confirming the email address first, and sign-in has a second
 * step (authenticator code) when the account has 2-Step Verification
 * enabled.
 */

type CardKind = "demo" | "regular" | "organization";

const inputCls = "glass-input w-full px-3 py-2 text-sm";
const labelCls = "mb-1 block text-xs font-medium uppercase tracking-wider text-mist-secondary";

function ErrorNote({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p className="rounded-control border border-[#c07a7a]/40 bg-[#c07a7a]/10 px-3 py-2 text-sm text-[#e0a3a3]">
      {message}
    </p>
  );
}

function OkNote({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p className="rounded-control border border-[#7fae8d]/40 bg-[#7fae8d]/10 px-3 py-2 text-sm text-[#b5d3bc]">
      {message}
    </p>
  );
}

export default function Welcome() {
  const [openCard, setOpenCard] = useState<CardKind | null>(null);
  const mfaPending = useMfaPending();

  /* create-account form state (shared by Regular / Organization) */
  const [name, setName] = useState("");
  const [orgName, setOrgName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [createError, setCreateError] = useState("");
  const [createNotice, setCreateNotice] = useState("");
  const [creating, setCreating] = useState(false);

  /* sign-in state, incl. the 2-Step Verification second step */
  const [signInEmail, setSignInEmail] = useState("");
  const [signInPassword, setSignInPassword] = useState("");
  const [signInError, setSignInError] = useState("");
  const [signingIn, setSigningIn] = useState(false);
  const [totpCode, setTotpCode] = useState("");
  const [totpError, setTotpError] = useState("");
  const [verifying, setVerifying] = useState(false);

  /* social sign-in (OAuth redirect) */
  const [oauthBusy, setOauthBusy] = useState<OAuthProvider | null>(null);
  const [oauthError, setOauthError] = useState("");

  const toggleCard = (kind: CardKind) => {
    setCreateError("");
    setCreateNotice("");
    setOpenCard((current) => (current === kind ? null : kind));
  };

  const handleCreate = async (e: FormEvent, type: AccountType) => {
    e.preventDefault();
    setCreateError("");
    setCreateNotice("");
    setCreating(true);
    const result = await signUp({
      name,
      email,
      password,
      type,
      orgName: type === "organization" ? orgName : undefined,
    });
    setCreating(false);
    if (result.status === "error") {
      setCreateError(result.message);
    } else if (result.status === "confirm-email") {
      // Account created, but no session until the email is confirmed.
      setCreateNotice(result.message);
      setSignInEmail(email);
      setOpenCard(null);
    }
    // "signed-in" → session set → the app shell replaces this gate.
  };

  const handleSignIn = async (e: FormEvent) => {
    e.preventDefault();
    setSignInError("");
    setSigningIn(true);
    const result = await signIn(signInEmail, signInPassword);
    setSigningIn(false);
    if (result.status === "error") {
      setSignInError(result.message);
    } else if (result.status === "needs-mfa") {
      setTotpCode("");
      setTotpError("");
    }
    // status "ok" → session set → shell takes over.
  };

  const handleTotpSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setTotpError("");
    setVerifying(true);
    const result = await verifyMfaSignIn(totpCode);
    setVerifying(false);
    if (!result.ok) {
      setTotpError(result.message);
    }
    // On success the MFA gate lifts and the shell takes over.
  };

  const handleBackFromTotp = async () => {
    setTotpError("");
    setTotpCode("");
    await signOut();
  };

  const handleOAuth = async (provider: OAuthProvider) => {
    setOauthError("");
    setSignInError("");
    setOauthBusy(provider);
    const result = await signInWithProvider(provider);
    // On success the browser is already navigating to the provider;
    // only an error brings us back here.
    setOauthBusy(null);
    if (!result.ok) {
      setOauthError(result.message);
    }
  };

  const cardShell = (kind: CardKind) =>
    `glass-panel p-6 text-left transition-colors ${
      openCard === kind ? "border-white/25 bg-white/[0.07]" : ""
    }`;

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-5xl flex-col items-center justify-center px-4 py-10">
      {/* Brand */}
      <div className="mb-3 flex flex-col items-center text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-mark.svg" alt="VELORA logo" width={84} height={84} />
        <h1 className="bg-silver-accent bg-clip-text text-4xl font-bold tracking-[0.22em] text-transparent">
          VELORA
        </h1>
        <p className="mt-2 max-w-md text-mist-secondary">
          The All-in-One Super Platform. Choose how you want to start —
          your real workspace is yours alone, and it starts empty.
        </p>
      </div>

      {/* Three ways in */}
      <div className="mt-8 grid w-full grid-cols-1 gap-5 md:grid-cols-3">
        {/* Demo */}
        <section className={cardShell("demo")}>
          <h2 className="text-lg font-semibold text-mist-primary">Try the Demo</h2>
          <p className="mt-1 text-sm leading-relaxed text-mist-secondary">
            A guided tutorial workspace with sample data so you can see how
            VELORA works. No sign-up.
          </p>
          {openCard !== "demo" ? (
            <button
              type="button"
              onClick={() => toggleCard("demo")}
              className="btn-silver mt-5 px-4 py-2 text-sm"
            >
              Enter Demo
            </button>
          ) : (
            <div className="mt-5">
              <p className="text-sm text-mist-secondary">
                The demo is pre-filled with example tasks, projects, goals
                and habits, plus a short tour on the Dashboard. Nothing in
                the demo touches real accounts.
              </p>
              <button
                type="button"
                onClick={() => enterDemo()}
                className="btn-silver mt-4 px-4 py-2 text-sm"
              >
                Start the tutorial workspace
              </button>
            </div>
          )}
        </section>

        {/* Regular */}
        <section className={cardShell("regular")}>
          <h2 className="text-lg font-semibold text-mist-primary">Regular</h2>
          <p className="mt-1 text-sm leading-relaxed text-mist-secondary">
            Your personal productivity workspace — tasks, projects, goals,
            habits and focus, all yours.
          </p>
          {openCard !== "regular" ? (
            <button
              type="button"
              onClick={() => toggleCard("regular")}
              className="btn-silver mt-5 px-4 py-2 text-sm"
            >
              Create free account
            </button>
          ) : (
            <form className="mt-5 flex flex-col gap-3" onSubmit={(e) => handleCreate(e, "regular")}>
              <div>
                <label className={labelCls} htmlFor="reg-name">Your name</label>
                <input id="reg-name" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Dawud Ehtasham" autoComplete="name" />
              </div>
              <div>
                <label className={labelCls} htmlFor="reg-email">Email</label>
                <input id="reg-email" type="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
              </div>
              <div>
                <label className={labelCls} htmlFor="reg-password">Password</label>
                <PasswordField value={password} onChange={setPassword} placeholder="Create a password" autoComplete="new-password" showStrength ariaLabel="Create a password" />
              </div>
              <ErrorNote message={createError} />
              <button type="submit" className="btn-silver px-4 py-2 text-sm" disabled={creating}>
                {creating ? "Creating…" : "Create account — start empty"}
              </button>
            </form>
          )}
        </section>

        {/* Organization */}
        <section className={cardShell("organization")}>
          <h2 className="text-lg font-semibold text-mist-primary">Organization</h2>
          <p className="mt-1 text-sm leading-relaxed text-mist-secondary">
            For businesses and teams — everything in Regular, plus team
            features and business tools.
          </p>
          {openCard !== "organization" ? (
            <button
              type="button"
              onClick={() => toggleCard("organization")}
              className="btn-silver mt-5 px-4 py-2 text-sm"
            >
              Create organization
            </button>
          ) : (
            <form className="mt-5 flex flex-col gap-3" onSubmit={(e) => handleCreate(e, "organization")}>
              <div>
                <label className={labelCls} htmlFor="org-name">Your name</label>
                <input id="org-name" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Dawud Ehtasham" autoComplete="name" />
              </div>
              <div>
                <label className={labelCls} htmlFor="org-orgname">Organization name</label>
                <input id="org-orgname" className={inputCls} value={orgName} onChange={(e) => setOrgName(e.target.value)} placeholder="e.g. Al-Islam MD" autoComplete="organization" />
              </div>
              <div>
                <label className={labelCls} htmlFor="org-email">Work email</label>
                <input id="org-email" type="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" autoComplete="email" />
              </div>
              <div>
                <label className={labelCls} htmlFor="org-password">Password</label>
                <PasswordField value={password} onChange={setPassword} placeholder="Create a password" autoComplete="new-password" showStrength ariaLabel="Create a password" />
              </div>
              <ErrorNote message={createError} />
              <button type="submit" className="btn-silver px-4 py-2 text-sm" disabled={creating}>
                {creating ? "Creating…" : "Create organization — start empty"}
              </button>
            </form>
          )}
        </section>
      </div>

      <div className="mt-6 w-full max-w-md">
        <OkNote message={createNotice} />
      </div>

      {/* Sign in */}
      <section className="glass-panel mt-6 w-full max-w-md p-6">
        <h2 className="text-base font-semibold text-mist-primary">
          Already have an account? Sign in
        </h2>

        {!mfaPending ? (
          <>
            <form className="mt-4 flex flex-col gap-3" onSubmit={handleSignIn}>
              <div>
                <label className={labelCls} htmlFor="signin-email">Email</label>
                <input id="signin-email" type="email" className={inputCls} value={signInEmail} onChange={(e) => setSignInEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
              </div>
              <div>
                <label className={labelCls} htmlFor="signin-password">Password</label>
                <PasswordField value={signInPassword} onChange={setSignInPassword} placeholder="Your password" autoComplete="current-password" ariaLabel="Your password" />
              </div>
              <ErrorNote message={signInError} />
              <button type="submit" className="btn-ghost px-4 py-2 text-sm" disabled={signingIn}>
                {signingIn ? "Signing in…" : "Sign in"}
              </button>
            </form>

            {/* Social sign-in */}
            <div className="mt-5 flex items-center gap-3" aria-hidden="true">
              <span className="h-px flex-1 bg-white/10" />
              <span className="text-xs uppercase tracking-wider text-mist-faint">
                or continue with
              </span>
              <span className="h-px flex-1 bg-white/10" />
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2">
              <button
                type="button"
                className="btn-ghost flex items-center justify-center gap-2 px-3 py-2 text-sm"
                onClick={() => handleOAuth("google")}
                disabled={oauthBusy !== null}
              >
                <GoogleIcon />
                {oauthBusy === "google" ? "Opening…" : "Google"}
              </button>
              <button
                type="button"
                className="btn-ghost flex items-center justify-center gap-2 px-3 py-2 text-sm"
                onClick={() => handleOAuth("github")}
                disabled={oauthBusy !== null}
              >
                <GitHubIcon />
                {oauthBusy === "github" ? "Opening…" : "GitHub"}
              </button>
              <button
                type="button"
                className="btn-ghost flex items-center justify-center gap-2 px-3 py-2 text-sm"
                onClick={() => handleOAuth("discord")}
                disabled={oauthBusy !== null}
              >
                <DiscordIcon />
                {oauthBusy === "discord" ? "Opening…" : "Discord"}
              </button>
            </div>
            <div className="mt-3">
              <ErrorNote message={oauthError} />
            </div>
          </>
        ) : (
          <form className="mt-4 flex flex-col gap-3" onSubmit={handleTotpSubmit}>
            <p className="text-sm leading-relaxed text-mist-secondary">
              <span className="font-medium text-mist-primary">2-Step Verification.</span>{" "}
              Enter the 6-digit code from your authenticator app.
            </p>
            <div>
              <label className={labelCls} htmlFor="signin-code">Authentication code</label>
              <input
                id="signin-code"
                className={`${inputCls} tracking-[0.3em]`}
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value)}
                placeholder="123456"
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
              />
            </div>
            <ErrorNote message={totpError} />
            <div className="flex gap-2">
              <button type="submit" className="btn-silver flex-1 px-4 py-2 text-sm" disabled={verifying}>
                {verifying ? "Verifying…" : "Verify & sign in"}
              </button>
              <button
                type="button"
                className="btn-ghost px-4 py-2 text-sm"
                onClick={handleBackFromTotp}
              >
                Back
              </button>
            </div>
          </form>
        )}
      </section>

      <p className="mt-6 max-w-md text-center text-xs leading-relaxed text-mist-faint">
        Accounts are secured by Supabase — your data is stored online and
        syncs across your devices. Real accounts always start with an empty
        workspace — sample data lives only in the Demo.
      </p>
    </div>
  );
}
