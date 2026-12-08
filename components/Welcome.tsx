"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import PasswordField from "@/components/PasswordField";
import { GitHubIcon } from "@/components/BrandIcons";
import {
  enterDemo,
  resendVerificationEmail,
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
 * GitHub" social sign-in (Supabase OAuth — the provider must be
 * activated in the Supabase dashboard before the button works live).
 * Accounts are Supabase Auth accounts: sign-up may
 * require confirming the email address first, and sign-in has a second
 * step (authenticator code) when the account has 2-Step Verification
 * enabled. Whenever a verification email is involved — after sign-up,
 * or a sign-in attempt with an unverified email — a prominent alert
 * panel tells the user exactly that, which address it went to, and the
 * steps to finish (with a resend button). GitHub sign-in shows a
 * heads-up before the redirect, and an OAuth bounce-back error in the
 * URL is surfaced as an alert too.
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

/**
 * Prominent alert panel for auth notices — a glass card with a strong
 * accent border and an icon, so it reads as "stop and read this" rather
 * than a small muted note. Tones: "amber" for email verification,
 * "info" for heads-ups, "error" for failures that need attention.
 */
function AlertPanel({
  tone,
  icon,
  title,
  children,
}: {
  tone: "amber" | "info" | "error";
  icon: ReactNode;
  title: string;
  children: ReactNode;
}) {
  const panelCls = {
    amber: "border-amber-300/60 bg-amber-300/[0.07]",
    info: "border-white/30 bg-white/[0.05]",
    error: "border-[#c07a7a]/60 bg-[#c07a7a]/10",
  }[tone];
  const iconCls = {
    amber: "text-amber-300",
    info: "text-mist-primary",
    error: "text-[#e0a3a3]",
  }[tone];
  return (
    <div className={`glass-panel border px-4 py-4 ${panelCls}`} role="alert">
      <div className="flex items-start gap-3">
        <span className={`mt-0.5 shrink-0 ${iconCls}`} aria-hidden="true">
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-mist-primary">{title}</h3>
          <div className="mt-1 text-sm leading-relaxed text-mist-secondary">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

function EnvelopeIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3 7 9 6 9-6" />
    </svg>
  );
}

function InfoIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5" />
      <path d="M12 8h.01" />
    </svg>
  );
}

function WarningIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 4 2.5 20h19L12 4Z" />
      <path d="M12 10v4" />
      <path d="M12 17h.01" />
    </svg>
  );
}

/**
 * The verification alert: Supabase has sent a confirmation email and the
 * account can't be used until it's confirmed. Names the exact address,
 * lists the steps, and offers a resend (30-second cooldown so the
 * button can't be spammed). Rendered with key={email} so a new alert
 * for a different address starts with fresh resend state.
 */
function VerificationAlert({ email }: { email: string }) {
  const [resendState, setResendState] = useState<"idle" | "sending" | "sent" | "failed">("idle");
  const [resendMessage, setResendMessage] = useState("");
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleResend = async () => {
    setResendState("sending");
    setResendMessage("");
    const result = await resendVerificationEmail(email);
    if (result.ok) {
      setResendState("sent");
      setResendMessage(`Another verification email is on its way to ${email}.`);
    } else {
      setResendState("failed");
      setResendMessage(result.message);
    }
    setCooldown(30);
  };

  return (
    <AlertPanel tone="amber" icon={<EnvelopeIcon />} title="Verification email sent">
      <p>
        Supabase sent a confirmation email to{" "}
        <span className="font-medium text-mist-primary">{email}</span>. Your
        account isn&apos;t active until you confirm it:
      </p>
      <ol className="mt-2 list-decimal space-y-1 pl-5">
        <li>Open the email from Supabase.</li>
        <li>Click the confirmation link.</li>
        <li>Come back here and sign in.</li>
      </ol>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="btn-ghost px-3 py-1.5 text-xs"
          onClick={handleResend}
          disabled={resendState === "sending" || cooldown > 0}
        >
          {resendState === "sending"
            ? "Sending…"
            : cooldown > 0
              ? `Resend available in ${cooldown}s`
              : "Resend verification email"}
        </button>
        {resendMessage && (
          <span
            className={`text-xs ${
              resendState === "failed" ? "text-[#e0a3a3]" : "text-[#b5d3bc]"
            }`}
          >
            {resendMessage}
          </span>
        )}
      </div>
    </AlertPanel>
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
  const [creating, setCreating] = useState(false);

  /* verification alert — the email address Supabase sent a
     confirmation email to (set by sign-up and by unconfirmed sign-in) */
  const [verifyEmail, setVerifyEmail] = useState<string | null>(null);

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
  const [oauthNotice, setOauthNotice] = useState("");
  /* raw error_description from an OAuth bounce-back in the URL, or null */
  const [oauthBounce, setOauthBounce] = useState<string | null>(null);

  /* If the user comes back from a provider with an error in the URL
     (e.g. they cancelled on GitHub), surface it as an alert and clean
     the params so a refresh doesn't show it again. Supabase puts these
     in the query string, or the hash on implicit-flow bounces. */
  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const error =
      query.get("error") ?? hash.get("error");
    const description =
      query.get("error_description") ?? hash.get("error_description");
    if (!error && !description) return;
    setOauthBounce(description ?? error ?? "");

    const url = new URL(window.location.href);
    for (const key of ["error", "error_code", "error_description"]) {
      url.searchParams.delete(key);
      hash.delete(key);
    }
    const rest = hash.toString();
    url.hash = rest ? `#${rest}` : "";
    window.history.replaceState({}, "", url.toString());
  }, []);

  const toggleCard = (kind: CardKind) => {
    setCreateError("");
    setVerifyEmail(null);
    setOpenCard((current) => (current === kind ? null : kind));
  };

  const handleCreate = async (e: FormEvent, type: AccountType) => {
    e.preventDefault();
    setCreateError("");
    setVerifyEmail(null);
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
      // Account created, but no session until the email is confirmed —
      // show the prominent verification alert with the exact address.
      setVerifyEmail(result.email);
      setSignInEmail(email);
      setOpenCard(null);
    }
    // "signed-in" → session set → the app shell replaces this gate.
  };

  const handleSignIn = async (e: FormEvent) => {
    e.preventDefault();
    setSignInError("");
    setVerifyEmail(null);
    setSigningIn(true);
    const result = await signIn(signInEmail, signInPassword);
    setSigningIn(false);
    if (result.status === "error") {
      setSignInError(result.message);
    } else if (result.status === "email-not-confirmed") {
      // Same verification alert as sign-up, addressed to the email
      // they just tried to sign in with.
      setVerifyEmail(result.email);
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
    setOauthBounce(null);
    // Pre-redirect heads-up: the browser is about to leave for the
    // provider, so say where it's going and that it comes back signed in.
    setOauthNotice(
      "You're being taken to GitHub to approve sign-in — after approving, you'll be brought back here signed in.",
    );
    setOauthBusy(provider);
    const result = await signInWithProvider(provider);
    // On success the browser is already navigating to the provider;
    // only an error brings us back here.
    setOauthBusy(null);
    if (!result.ok) {
      setOauthNotice("");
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

      {verifyEmail && (
        <div className="mt-6 w-full max-w-md">
          <VerificationAlert key={verifyEmail} email={verifyEmail} />
        </div>
      )}

      {/* Sign in */}
      <section className="glass-panel mt-6 w-full max-w-md p-6">
        <h2 className="text-base font-semibold text-mist-primary">
          Already have an account? Sign in
        </h2>

        {!mfaPending && oauthBounce !== null && (
          <div className="mt-4">
            <AlertPanel
              tone="error"
              icon={<WarningIcon />}
              title="GitHub sign-in didn't finish"
            >
              <p>You can try again, or sign in with your email instead.</p>
              {oauthBounce && (
                <p className="mt-1 text-xs text-mist-faint">{oauthBounce}</p>
              )}
            </AlertPanel>
          </div>
        )}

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
            {oauthNotice && (
              <div className="mt-4">
                <AlertPanel tone="info" icon={<InfoIcon />} title="Taking you to GitHub">
                  <p>{oauthNotice}</p>
                </AlertPanel>
              </div>
            )}
            <div className="mt-4">
              <button
                type="button"
                className="btn-ghost flex w-full items-center justify-center gap-2 px-3 py-2 text-sm"
                onClick={() => handleOAuth("github")}
                disabled={oauthBusy !== null}
              >
                <GitHubIcon />
                {oauthBusy === "github" ? "Opening…" : "Continue with GitHub"}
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
