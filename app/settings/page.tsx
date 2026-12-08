"use client";

import { useEffect, useState, type ComponentType, type FormEvent } from "react";
import type { UserIdentity } from "@supabase/supabase-js";
import GlassCard from "@/components/GlassCard";
import PasswordField from "@/components/PasswordField";
import { DiscordIcon, GitHubIcon, GoogleIcon } from "@/components/BrandIcons";
import {
  cancelTotpEnrollment,
  changePassword,
  confirmTotpEnrollment,
  disableTotp,
  enrollTotp,
  getIdentities,
  getVerifiedTotpFactor,
  linkProvider,
  unlinkProvider,
  useCurrentAccount,
  useSession,
  type OAuthProvider,
  type TotpFactorInfo,
} from "@/lib/auth";

/**
 * Settings — account info, connected accounts, password change, and
 * 2-Step Verification.
 *
 * Accounts and MFA are Supabase Auth now: 2-Step Verification enrolls a
 * TOTP factor via supabase.auth.mfa (scan the QR code or type the secret
 * into an authenticator app, then confirm with a live code). Supabase
 * MFA has NO recovery codes — the page says so plainly.
 *
 * Connected accounts lists the user's Supabase identities and links /
 * unlinks Google, GitHub and Discord via linkIdentity / unlinkIdentity.
 * Linking needs "Allow manual linking" enabled in the Supabase
 * dashboard, and each provider activated there, before it works live.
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

const OAUTH_PROVIDERS: {
  id: OAuthProvider;
  label: string;
  Icon: ComponentType<{ size?: number }>;
}[] = [
  { id: "google", label: "Google", Icon: GoogleIcon },
  { id: "github", label: "GitHub", Icon: GitHubIcon },
  { id: "discord", label: "Discord", Icon: DiscordIcon },
];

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

  /* Connected accounts (Supabase identities) */
  const [identities, setIdentities] = useState<UserIdentity[] | null>(null);
  const [identitiesError, setIdentitiesError] = useState("");
  const [linkBusy, setLinkBusy] = useState<string | null>(null);
  const [linkMessage, setLinkMessage] = useState("");
  const [linkOk, setLinkOk] = useState(false);

  const loadIdentities = async () => {
    const result = await getIdentities();
    setIdentities(result.identities);
    setIdentitiesError(result.error ?? "");
  };

  useEffect(() => {
    if (!accountId) {
      setIdentities([]);
      return;
    }
    let cancelled = false;
    void getIdentities().then((result) => {
      if (!cancelled) {
        setIdentities(result.identities);
        setIdentitiesError(result.error ?? "");
      }
    });
    return () => {
      cancelled = true;
    };
  }, [accountId]);

  /* Returning from a link attempt: Supabase may bounce back with an
   * error in the query string or hash (e.g. provider not activated). */
  useEffect(() => {
    const fromParams = (raw: string) => {
      const params = new URLSearchParams(raw);
      return params.get("error_description") ?? params.get("error");
    };
    const message =
      fromParams(window.location.search) ??
      fromParams(window.location.hash.replace(/^#/, ""));
    if (message) {
      setLinkOk(false);
      setLinkMessage(decodeURIComponent(message.replace(/\+/g, " ")));
    }
  }, []);

  const handleLink = async (provider: OAuthProvider) => {
    setLinkMessage("");
    setLinkBusy(provider);
    const result = await linkProvider(provider);
    // On success the browser is already navigating to the provider.
    setLinkBusy(null);
    if (!result.ok) {
      setLinkOk(false);
      setLinkMessage(result.message);
    }
  };

  const handleUnlink = async (identity: UserIdentity, label: string) => {
    setLinkMessage("");
    setLinkBusy(identity.provider);
    const result = await unlinkProvider(identity);
    setLinkBusy(null);
    setLinkOk(result.ok);
    if (result.ok) {
      setLinkMessage(`${label} unlinked. You can no longer sign in with it.`);
      await loadIdentities();
    } else {
      setLinkMessage(result.message);
    }
  };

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

      {/* Connected accounts */}
      <GlassCard
        title="Connected accounts"
        subtitle="Other ways to sign in to this same account"
      >
        {isDemo ? (
          <p className="text-sm leading-relaxed text-mist-secondary">
            The demo has no connected accounts — it&apos;s a public tutorial.
            Real accounts can link Google, GitHub and Discord here and then
            sign in with any of them.
          </p>
        ) : identities === null ? (
          <p className="animate-pulse text-sm text-mist-secondary">
            Loading your connected accounts…
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            {/* Email identity (the primary sign-in — never unlinkable) */}
            {(() => {
              const emailIdentity = identities.find((i) => i.provider === "email");
              if (!emailIdentity) return null;
              const emailData = (emailIdentity.identity_data ?? {}) as Record<string, unknown>;
              const shownEmail =
                (typeof emailData.email === "string" ? emailData.email : "") ||
                account?.email ||
                "";
              return (
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/5 text-sm text-mist-secondary">
                      @
                    </span>
                    <div>
                      <p className="text-sm font-medium text-mist-primary">Email &amp; password</p>
                      <p className="text-xs text-mist-faint">{shownEmail}</p>
                    </div>
                  </div>
                  <span className="flex-none rounded-full border border-[#7fae8d]/40 bg-[#7fae8d]/10 px-3 py-1 text-xs font-medium text-[#b5d3bc]">
                    Linked
                  </span>
                </div>
              );
            })()}

            {OAUTH_PROVIDERS.map(({ id, label, Icon }) => {
              const identity = identities.find((i) => i.provider === id);
              const isLastIdentity = identities.length <= 1;
              return (
                <div key={id} className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/5 text-mist-primary">
                      <Icon size={16} />
                    </span>
                    <div>
                      <p className="text-sm font-medium text-mist-primary">{label}</p>
                      <p className="text-xs text-mist-faint">
                        {identity ? "Linked" : "Not linked"}
                      </p>
                    </div>
                  </div>
                  {identity ? (
                    <div className="flex flex-none items-center gap-2">
                      <span className="rounded-full border border-[#7fae8d]/40 bg-[#7fae8d]/10 px-3 py-1 text-xs font-medium text-[#b5d3bc]">
                        Linked
                      </span>
                      <button
                        type="button"
                        className="btn-ghost px-3 py-1.5 text-xs"
                        disabled={isLastIdentity || linkBusy !== null}
                        title={
                          isLastIdentity
                            ? "You can't unlink your only sign-in method"
                            : undefined
                        }
                        onClick={() => handleUnlink(identity, label)}
                      >
                        {linkBusy === id ? "Unlinking…" : "Unlink"}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="btn-ghost flex-none px-3 py-1.5 text-xs"
                      disabled={linkBusy !== null}
                      onClick={() => handleLink(id)}
                    >
                      {linkBusy === id ? "Opening…" : `Link ${label}`}
                    </button>
                  )}
                </div>
              );
            })}

            {identities.length <= 1 && identities.some((i) => i.provider !== "email") && (
              <p className="text-xs leading-relaxed text-mist-faint">
                Your only sign-in method can&apos;t be unlinked — link another
                one first if you want to remove it.
              </p>
            )}
            <Note message={identitiesError} />
            <Note message={linkMessage} tone={linkOk ? "ok" : "error"} />
            <p className="text-xs leading-relaxed text-mist-faint">
              Linking needs “Allow manual linking” enabled in Supabase, and
              each provider activated there with its OAuth keys — the owner
              is enabling those separately. Until then a Link button may
              report that the provider isn&apos;t switched on yet.
            </p>
          </div>
        )}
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
