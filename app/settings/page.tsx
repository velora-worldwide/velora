"use client";

import { useState, type FormEvent } from "react";
import GlassCard from "@/components/GlassCard";
import PasswordField from "@/components/PasswordField";
import {
  beginTotpSetup,
  cancelTotpSetup,
  changePassword,
  confirmTotpSetup,
  disableTotp,
  recoveryCodesLeft,
  useCurrentAccount,
  useSession,
} from "@/lib/auth";
import { formatSecret } from "@/lib/totp";

/**
 * Settings — account info, password change, and 2-Step Verification
 * (authenticator-app TOTP, RFC 6238; see lib/totp.ts and lib/auth.ts).
 *
 * Demo sessions can view this page, but every action is disabled: the
 * demo is a public tutorial and has no real account to protect.
 */

const inputCls = "glass-input w-full px-3 py-2 text-sm";
const labelCls = "mb-1 block text-xs font-medium uppercase tracking-wider text-mist-secondary";

function Note({ message, tone = "error" }: { message: string; tone?: "error" | "ok" }) {
  if (!message) return null;
  const styles =
    tone === "ok"
      ? "border-[#7fae8d]/40 bg-[#7fae8d]/10 text-[#b5d3bc]"
      : "border-[#c07a7a]/40 bg-[#c07a7a]/10 text-[#e0a3a3]";
  return <p className={`rounded-control border px-3 py-2 text-sm ${styles}`}>{message}</p>;
}

export default function SettingsPage() {
  const session = useSession();
  const account = useCurrentAccount();
  const isDemo = session?.kind === "demo";

  /* change password */
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [pwMessage, setPwMessage] = useState("");
  const [pwOk, setPwOk] = useState(false);

  /* 2FA setup */
  const [setup, setSetup] = useState<{ secret: string; uri: string } | null>(null);
  const [setupCode, setSetupCode] = useState("");
  const [setupError, setSetupError] = useState("");
  const [justEnabledCodes, setJustEnabledCodes] = useState<string[] | null>(null);

  /* 2FA disable */
  const [disableCode, setDisableCode] = useState("");
  const [disableError, setDisableError] = useState("");

  const handleChangePassword = (e: FormEvent) => {
    e.preventDefault();
    if (!account) return;
    const result = changePassword(account.id, currentPw, newPw);
    setPwOk(result.ok);
    setPwMessage(result.ok ? "Password changed." : result.message);
    if (result.ok) {
      setCurrentPw("");
      setNewPw("");
    }
  };

  const handleBeginSetup = () => {
    if (!account) return;
    const result = beginTotpSetup(account.id);
    if (result.ok) {
      setSetup({ secret: result.secret, uri: result.uri });
      setSetupCode("");
      setSetupError("");
      setJustEnabledCodes(null);
    } else {
      setSetupError(result.message);
    }
  };

  const handleConfirmSetup = (e: FormEvent) => {
    e.preventDefault();
    if (!account) return;
    const result = confirmTotpSetup(account.id, setupCode);
    if (!result.ok) {
      setSetupError(result.message);
      return;
    }
    setSetup(null);
    setSetupCode("");
    setSetupError("");
    setJustEnabledCodes(result.recoveryCodes);
  };

  const handleCancelSetup = () => {
    if (account) cancelTotpSetup(account.id);
    setSetup(null);
    setSetupCode("");
    setSetupError("");
  };

  const handleDisable = (e: FormEvent) => {
    e.preventDefault();
    if (!account) return;
    const result = disableTotp(account.id, disableCode);
    if (!result.ok) {
      setDisableError(result.message);
      return;
    }
    setDisableCode("");
    setDisableError("");
    setJustEnabledCodes(null);
  };

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div className="px-1">
        <h2 className="text-3xl font-semibold tracking-tight text-mist-primary">Settings</h2>
        <p className="mt-1 text-mist-secondary">Your account and security.</p>
      </div>

      {isDemo && (
        <p className="rounded-control border border-[#c9a86a]/40 bg-[#c9a86a]/10 px-3 py-2 text-sm text-mist-primary">
          You&apos;re in the demo — a public tutorial with no real account, so
          security settings are view-only here. Create a free account to use
          passwords and 2-Step Verification for real.
        </p>
      )}

      {/* Account */}
      <GlassCard title="Account" subtitle="Who you're signed in as">
        {isDemo ? (
          <dl className="flex flex-col gap-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-mist-secondary">Workspace</dt>
              <dd className="text-mist-primary">Demo workspace (tutorial)</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-mist-secondary">Data</dt>
              <dd className="text-mist-primary">Sample data only</dd>
            </div>
          </dl>
        ) : account ? (
          <dl className="flex flex-col gap-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-mist-secondary">Name</dt>
              <dd className="text-mist-primary">{account.name}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-mist-secondary">Email</dt>
              <dd className="text-mist-primary">{account.email}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-mist-secondary">Account type</dt>
              <dd className="text-mist-primary">
                {account.type === "organization" ? "Organization" : "Regular"}
              </dd>
            </div>
            {account.type === "organization" && (
              <div className="flex justify-between gap-4">
                <dt className="text-mist-secondary">Organization</dt>
                <dd className="text-mist-primary">{account.orgName}</dd>
              </div>
            )}
          </dl>
        ) : null}
      </GlassCard>

      {/* Security */}
      <GlassCard title="Security" subtitle="Password and 2-Step Verification" strong>
        {/* Change password */}
        <h3 className="text-sm font-semibold text-mist-primary">Change password</h3>
        <form className="mt-3 flex flex-col gap-3" onSubmit={handleChangePassword}>
          <div>
            <label className={labelCls} htmlFor="pw-current">Current password</label>
            <PasswordField value={currentPw} onChange={setCurrentPw} placeholder="Current password" autoComplete="current-password" ariaLabel="Current password" />
          </div>
          <div>
            <label className={labelCls} htmlFor="pw-new">New password</label>
            <PasswordField value={newPw} onChange={setNewPw} placeholder="New password" autoComplete="new-password" showStrength ariaLabel="New password" />
          </div>
          <Note message={pwMessage} tone={pwOk ? "ok" : "error"} />
          <div>
            <button type="submit" className="btn-ghost px-4 py-2 text-sm" disabled={isDemo}>
              Change password
            </button>
          </div>
        </form>

        <hr className="my-6 border-white/10" />

        {/* 2-Step Verification */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-mist-primary">2-Step Verification</h3>
            <p className="mt-1 max-w-md text-sm leading-relaxed text-mist-secondary">
              Add a second step when you sign in: a 6-digit code from an
              authenticator app (Google Authenticator, Authy, 1Password…),
              on top of your password.
            </p>
          </div>
          <span
            className={`flex-none rounded-full border px-3 py-1 text-xs font-medium ${
              account?.totpEnabled
                ? "border-[#7fae8d]/40 bg-[#7fae8d]/10 text-[#b5d3bc]"
                : "border-white/15 bg-white/5 text-mist-secondary"
            }`}
          >
            {account?.totpEnabled ? "On" : "Off"}
          </span>
        </div>

        {isDemo ? (
          <p className="mt-4 text-sm text-mist-secondary">
            The demo has no 2-Step Verification — it&apos;s a public tutorial
            anyone can enter. Real accounts can turn it on here.
          </p>
        ) : account?.totpEnabled ? (
          <div className="mt-4 flex flex-col gap-4">
            <p className="text-sm text-mist-secondary">
              2-Step Verification is protecting this account.{" "}
              {recoveryCodesLeft(account)} recovery code
              {recoveryCodesLeft(account) === 1 ? "" : "s"} remaining.
            </p>

            {justEnabledCodes && (
              <div className="rounded-control border border-[#c9a86a]/40 bg-[#c9a86a]/10 px-4 py-3">
                <p className="text-sm font-semibold text-mist-primary">
                  Save these recovery codes — they&apos;re shown only once.
                </p>
                <p className="mt-1 text-sm text-mist-secondary">
                  Each code signs you in once if you lose your authenticator
                  app. Store them somewhere safe, like a password manager or
                  a printed note.
                </p>
                <ul className="mt-3 grid grid-cols-2 gap-1.5 font-mono text-sm tracking-widest text-mist-primary sm:grid-cols-4">
                  {justEnabledCodes.map((code) => (
                    <li key={code} className="rounded bg-black/30 px-2 py-1.5 text-center">
                      {code}
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  className="btn-ghost mt-3 px-3 py-1.5 text-xs"
                  onClick={() => setJustEnabledCodes(null)}
                >
                  I&apos;ve saved them
                </button>
              </div>
            )}

            <form className="flex flex-col gap-3" onSubmit={handleDisable}>
              <div>
                <label className={labelCls} htmlFor="totp-disable-code">
                  Turn it off — enter a current code or a recovery code
                </label>
                <input
                  id="totp-disable-code"
                  className={`${inputCls} max-w-xs`}
                  value={disableCode}
                  onChange={(e) => setDisableCode(e.target.value)}
                  placeholder="123456 or XXXX-XXXX"
                  autoComplete="one-time-code"
                />
              </div>
              <Note message={disableError} />
              <div>
                <button type="submit" className="btn-ghost px-4 py-2 text-sm">
                  Turn off 2-Step Verification
                </button>
              </div>
            </form>
          </div>
        ) : setup ? (
          <form className="mt-4 flex flex-col gap-4" onSubmit={handleConfirmSetup}>
            <ol className="flex list-decimal flex-col gap-2 pl-5 text-sm leading-relaxed text-mist-secondary">
              <li>Open your authenticator app and add an account by entering this key manually:</li>
            </ol>
            <p className="rounded-control bg-black/30 px-3 py-2.5 text-center font-mono text-base tracking-[0.2em] text-mist-primary">
              {formatSecret(setup.secret)}
            </p>
            <p className="-mt-2 break-all font-mono text-xs leading-relaxed text-mist-faint">
              {setup.uri}
            </p>
            <ol className="flex list-decimal flex-col gap-2 pl-5 text-sm leading-relaxed text-mist-secondary" start={2}>
              <li>Enter the 6-digit code the app shows for VELORA to confirm it works:</li>
            </ol>
            <div>
              <label className={labelCls} htmlFor="totp-setup-code">Confirmation code</label>
              <input
                id="totp-setup-code"
                className={`${inputCls} max-w-xs tracking-[0.3em]`}
                value={setupCode}
                onChange={(e) => setSetupCode(e.target.value)}
                placeholder="123456"
                inputMode="numeric"
                autoComplete="one-time-code"
              />
            </div>
            <Note message={setupError} />
            <div className="flex gap-2">
              <button type="submit" className="btn-silver px-4 py-2 text-sm">
                Confirm &amp; turn on
              </button>
              <button type="button" className="btn-ghost px-4 py-2 text-sm" onClick={handleCancelSetup}>
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-4">
            <Note message={setupError} />
            <button
              type="button"
              className="btn-silver mt-1 px-4 py-2 text-sm"
              onClick={handleBeginSetup}
              disabled={!account}
            >
              Set up 2-Step Verification
            </button>
          </div>
        )}
      </GlassCard>

      <p className="px-1 text-xs leading-relaxed text-mist-faint">
        In this local build, codes come only from your authenticator app —
        there are no email or SMS codes until VELORA has a backend. Accounts
        and codes are stored on this device only.
      </p>
    </div>
  );
}
