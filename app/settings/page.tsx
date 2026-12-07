"use client";

import { useEffect, useState, type FormEvent } from "react";
import GlassCard from "@/components/GlassCard";
import PasswordField from "@/components/PasswordField";
import {
  cancelTotpEnrollment,
  changePassword,
  confirmTotpEnrollment,
  disableTotp,
  enrollTotp,
  getVerifiedTotpFactor,
  useCurrentAccount,
  useSession,
  type TotpFactorInfo,
} from "@/lib/auth";

/**
 * Settings — account info, password change, and 2-Step Verification.
 *
 * Accounts and MFA are Supabase Auth now: 2-Step Verification enrolls a
 * TOTP factor via supabase.auth.mfa (scan the QR code or type the secret
 * into an authenticator app, then confirm with a live code). Supabase
 * MFA has NO recovery codes — the page says so plainly.
 *
 * Demo sessions can view this page, but every action is disabled: the
 * demo is a public tutorial and has no real account to protect.
 */

const inputCls = "glass-input w-full px-3 py-2 text-sm";
const labelCls = "mb-1 block text-xs font-medium uppercase tracking-wider text-mist-secondary";

/** Group a base32 secret into readable chunks of 4: "JBSW Y3DP EBLW …" */
function formatSecret(secret: string): string {
  return secret.replace(/(.{4})/g, "$1 ").trim();
}

function Note({ message, tone = "error" }: { message: string; tone?: "error" | "ok" }) {
  if (!message) return null;
  const styles =
    tone === "ok"
      ? "border-[#7fae8d]/40 bg-[#7fae8d]/10 text-[#b5d3bc]"
      : "border-[#c07a7a]/40 bg-[#c07a7a]/10 text-[#e0a3a3]";
  return <p className={`rounded-control border px-3 py-2 text-sm ${styles}`}>{message}</p>;
}

interface SetupState {
  factorId: string;
  qrCode: string;
  secret: string;
  uri: string;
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
  const [pwBusy, setPwBusy] = useState(false);

  /* 2-Step Verification (Supabase MFA) */
  const [factor, setFactor] = useState<TotpFactorInfo | null>(null);
  const [factorLoading, setFactorLoading] = useState(true);
  const [setup, setSetup] = useState<SetupState | null>(null);
  const [setupCode, setSetupCode] = useState("");
  const [setupError, setSetupError] = useState("");
  const [setupBusy, setSetupBusy] = useState(false);
  const [disableCode, setDisableCode] = useState("");
  const [disableError, setDisableError] = useState("");
  const [disableBusy, setDisableBusy] = useState(false);
  const [mfaMessage, setMfaMessage] = useState("");

  const accountId = account?.id ?? null;
  useEffect(() => {
    if (!accountId) {
      setFactorLoading(false);
      return;
    }
    let cancelled = false;
    setFactorLoading(true);
    void getVerifiedTotpFactor().then((f) => {
      if (!cancelled) {
        setFactor(f);
        setFactorLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [accountId]);

  const mfaOn = factor !== null;

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!account) return;
    setPwBusy(true);
    const result = await changePassword(currentPw, newPw);
    setPwBusy(false);
    setPwOk(result.ok);
    setPwMessage(result.ok ? "Password changed." : result.message);
    if (result.ok) {
      setCurrentPw("");
      setNewPw("");
    }
  };

  const handleBeginSetup = async () => {
    setSetupError("");
    setMfaMessage("");
    setSetupBusy(true);
    const result = await enrollTotp();
    setSetupBusy(false);
    if (result.ok) {
      setSetup({
        factorId: result.factorId,
        qrCode: result.qrCode,
        secret: result.secret,
        uri: result.uri,
      });
      setSetupCode("");
    } else {
      setSetupError(result.message);
    }
  };

  const handleConfirmSetup = async (e: FormEvent) => {
    e.preventDefault();
    if (!setup) return;
    setSetupBusy(true);
    const result = await confirmTotpEnrollment(setup.factorId, setupCode);
    setSetupBusy(false);
    if (!result.ok) {
      setSetupError(result.message);
      return;
    }
    setFactor({ id: setup.factorId, friendlyName: "Authenticator app" });
    setSetup(null);
    setSetupCode("");
    setSetupError("");
    setMfaMessage("2-Step Verification is on.");
  };

  const handleCancelSetup = async () => {
    if (setup) await cancelTotpEnrollment(setup.factorId);
    setSetup(null);
    setSetupCode("");
    setSetupError("");
  };

  const handleDisable = async (e: FormEvent) => {
    e.preventDefault();
    if (!factor) return;
    setDisableBusy(true);
    const result = await disableTotp(factor.id, disableCode);
    setDisableBusy(false);
    if (!result.ok) {
      setDisableError(result.message);
      return;
    }
    setFactor(null);
    setDisableCode("");
    setDisableError("");
    setMfaMessage("2-Step Verification is off.");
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
            <button type="submit" className="btn-ghost px-4 py-2 text-sm" disabled={isDemo || pwBusy}>
              {pwBusy ? "Changing…" : "Change password"}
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
              mfaOn
                ? "border-[#7fae8d]/40 bg-[#7fae8d]/10 text-[#b5d3bc]"
                : "border-white/15 bg-white/5 text-mist-secondary"
            }`}
          >
            {isDemo || factorLoading ? "Off" : mfaOn ? "On" : "Off"}
          </span>
        </div>

        <div className="mt-3">
          <Note message={mfaMessage} tone="ok" />
        </div>

        {isDemo ? (
          <p className="mt-4 text-sm text-mist-secondary">
            The demo has no 2-Step Verification — it&apos;s a public tutorial
            anyone can enter. Real accounts can turn it on here.
          </p>
        ) : factorLoading ? (
          <p className="mt-4 animate-pulse text-sm text-mist-secondary">
            Checking your security settings…
          </p>
        ) : mfaOn ? (
          <div className="mt-4 flex flex-col gap-4">
            <p className="text-sm leading-relaxed text-mist-secondary">
              2-Step Verification is protecting this account. There are no
              recovery codes — if you lose access to your authenticator app,
              keep its own backup/sync turned on (Authy and 1Password offer
              this), or contact support to have 2-Step Verification reset.
            </p>
            <form className="flex flex-col gap-3" onSubmit={handleDisable}>
              <div>
                <label className={labelCls} htmlFor="totp-disable-code">
                  Turn it off — enter a current code from your authenticator app
                </label>
                <input
                  id="totp-disable-code"
                  className={`${inputCls} max-w-xs tracking-[0.3em]`}
                  value={disableCode}
                  onChange={(e) => setDisableCode(e.target.value)}
                  placeholder="123456"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                />
              </div>
              <Note message={disableError} />
              <div>
                <button type="submit" className="btn-ghost px-4 py-2 text-sm" disabled={disableBusy}>
                  {disableBusy ? "Turning off…" : "Turn off 2-Step Verification"}
                </button>
              </div>
            </form>
          </div>
        ) : setup ? (
          <form className="mt-4 flex flex-col gap-4" onSubmit={handleConfirmSetup}>
            <ol className="flex list-decimal flex-col gap-2 pl-5 text-sm leading-relaxed text-mist-secondary">
              <li>Scan this QR code with your authenticator app:</li>
            </ol>
            <div className="flex justify-center">
              <div className="rounded-control bg-white p-3">
                {setup.qrCode.startsWith("data:") ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={setup.qrCode} alt="QR code for authenticator setup" width={180} height={180} />
                ) : (
                  <div
                    className="[&_svg]:h-[180px] [&_svg]:w-[180px]"
                    dangerouslySetInnerHTML={{ __html: setup.qrCode }}
                  />
                )}
              </div>
            </div>
            <p className="text-sm text-mist-secondary">
              …or add the account manually with this secret key:
            </p>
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
              <button type="submit" className="btn-silver px-4 py-2 text-sm" disabled={setupBusy}>
                {setupBusy ? "Confirming…" : "Confirm & turn on"}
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
              disabled={!account || setupBusy}
            >
              {setupBusy ? "Starting…" : "Set up 2-Step Verification"}
            </button>
          </div>
        )}
      </GlassCard>

      <p className="px-1 text-xs leading-relaxed text-mist-faint">
        Accounts are secured by Supabase. Sign-in codes come from your
        authenticator app — Supabase MFA has no email/SMS codes and no
        recovery codes, so keep your authenticator app backed up.
      </p>
    </div>
  );
}
