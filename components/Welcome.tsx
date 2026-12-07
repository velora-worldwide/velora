"use client";

import { useState, type FormEvent } from "react";
import PasswordField from "@/components/PasswordField";
import {
  completeTotpSignIn,
  enterDemo,
  signIn,
  signUp,
  type AccountType,
} from "@/lib/auth";

/**
 * Welcome — the front door of VELORA, shown when there is no session.
 *
 * Three ways in (product decision):
 *  1. Demo         — tutorial workspace with sample data, no sign-up.
 *  2. Regular      — personal account; workspace starts completely EMPTY.
 *  3. Organization — business account; EMPTY workspace + team features.
 * Plus a sign-in form for existing accounts (with a 2-Step Verification
 * code step when the account has it enabled).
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

export default function Welcome() {
  const [openCard, setOpenCard] = useState<CardKind | null>(null);

  /* create-account form state (shared by Regular / Organization) */
  const [name, setName] = useState("");
  const [orgName, setOrgName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [createError, setCreateError] = useState("");

  /* sign-in state, incl. the 2-Step Verification second step */
  const [signInEmail, setSignInEmail] = useState("");
  const [signInPassword, setSignInPassword] = useState("");
  const [signInError, setSignInError] = useState("");
  const [pendingTotpAccountId, setPendingTotpAccountId] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState("");
  const [totpError, setTotpError] = useState("");

  const toggleCard = (kind: CardKind) => {
    setCreateError("");
    setOpenCard((current) => (current === kind ? null : kind));
  };

  const handleCreate = (e: FormEvent, type: AccountType) => {
    e.preventDefault();
    const result = signUp({
      name,
      email,
      password,
      type,
      orgName: type === "organization" ? orgName : undefined,
    });
    if (!result.ok) {
      setCreateError(result.message);
    }
    // On success the session is set and the app shell replaces this gate.
  };

  const handleSignIn = (e: FormEvent) => {
    e.preventDefault();
    setSignInError("");
    const result = signIn(signInEmail, signInPassword);
    if (result.status === "error") {
      setSignInError(result.message);
    } else if (result.status === "needs-totp") {
      setPendingTotpAccountId(result.accountId);
      setTotpCode("");
      setTotpError("");
    }
    // status "ok" → session set → shell takes over.
  };

  const handleTotpSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!pendingTotpAccountId) return;
    const result = completeTotpSignIn(pendingTotpAccountId, totpCode);
    if (!result.ok) {
      setTotpError(result.message);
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
              <button type="submit" className="btn-silver px-4 py-2 text-sm">
                Create account — start empty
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
              <button type="submit" className="btn-silver px-4 py-2 text-sm">
                Create organization — start empty
              </button>
            </form>
          )}
        </section>
      </div>

      {/* Sign in */}
      <section className="glass-panel mt-6 w-full max-w-md p-6">
        <h2 className="text-base font-semibold text-mist-primary">
          Already have an account? Sign in
        </h2>

        {pendingTotpAccountId === null ? (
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
            <button type="submit" className="btn-ghost px-4 py-2 text-sm">
              Sign in
            </button>
          </form>
        ) : (
          <form className="mt-4 flex flex-col gap-3" onSubmit={handleTotpSubmit}>
            <p className="text-sm leading-relaxed text-mist-secondary">
              <span className="font-medium text-mist-primary">2-Step Verification.</span>{" "}
              Enter the 6-digit code from your authenticator app — or one of
              your one-time recovery codes.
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
              <button type="submit" className="btn-silver flex-1 px-4 py-2 text-sm">
                Verify &amp; sign in
              </button>
              <button
                type="button"
                className="btn-ghost px-4 py-2 text-sm"
                onClick={() => {
                  setPendingTotpAccountId(null);
                  setTotpError("");
                }}
              >
                Back
              </button>
            </div>
          </form>
        )}
      </section>

      <p className="mt-6 max-w-md text-center text-xs leading-relaxed text-mist-faint">
        Accounts are stored locally on this device for now. Real accounts
        always start with an empty workspace — sample data lives only in the Demo.
      </p>
    </div>
  );
}
