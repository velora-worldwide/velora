"use client";

import { useState } from "react";

/* ------------------------------------------------------- strength meter */

export interface PasswordStrength {
  /** 0 = empty, 1 = weak, 2 = fair, 3 = strong */
  score: 0 | 1 | 2 | 3;
  label: string;
}

/** Score a password by length + character variety (client-side hint only). */
export function passwordStrength(password: string): PasswordStrength {
  if (!password) return { score: 0, label: "" };
  let points = 0;
  if (password.length >= 8) points += 1;
  if (password.length >= 12) points += 1;
  const variety = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) =>
    re.test(password),
  ).length;
  if (variety >= 2) points += 1;
  if (variety >= 3) points += 1;
  if (password.length >= 8 && variety >= 2 && points >= 3) {
    return { score: 3, label: "Strong" };
  }
  if (points >= 2) return { score: 2, label: "Fair" };
  return { score: 1, label: "Weak" };
}

const BAR_COLORS = ["", "#c07a7a", "#c9a86a", "#7fae8d"]; // muted per DESIGN.md

/* ------------------------------------------------------------ component */

interface PasswordFieldProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoComplete?: string;
  /** Show the weak/fair/strong meter under the field. */
  showStrength?: boolean;
  ariaLabel?: string;
}

/** Password input with a show/hide eye toggle and an optional strength meter. */
export default function PasswordField({
  value,
  onChange,
  placeholder = "Password",
  autoComplete = "current-password",
  showStrength = false,
  ariaLabel,
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const strength = passwordStrength(value);

  return (
    <div>
      <div className="relative">
        <input
          type={visible ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          aria-label={ariaLabel ?? placeholder}
          className="glass-input w-full px-3 py-2 pr-11 text-sm"
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          title={visible ? "Hide password" : "Show password"}
          className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-mist-secondary transition-colors hover:text-mist-primary"
        >
          {/* eye / eye-off glyphs */}
          <svg
            width="19"
            height="19"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            {visible ? (
              <>
                <path d="M3 3l18 18" />
                <path d="M10.6 5.1A9.8 9.8 0 0 1 12 5c7 0 10 7 10 7a17.6 17.6 0 0 1-3.2 3.9M6.6 6.6A16.9 16.9 0 0 0 2 12s3 7 10 7a9.9 9.9 0 0 0 4.4-1.3" />
                <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
              </>
            ) : (
              <>
                <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                <circle cx="12" cy="12" r="3" />
              </>
            )}
          </svg>
        </button>
      </div>

      {showStrength && value.length > 0 && (
        <div className="mt-2" aria-live="polite">
          <div className="flex gap-1.5">
            {[1, 2, 3].map((segment) => (
              <span
                key={segment}
                className="h-1.5 flex-1 rounded-full transition-colors"
                style={{
                  backgroundColor:
                    strength.score >= segment
                      ? BAR_COLORS[strength.score]
                      : "rgba(255,255,255,0.12)",
                }}
              />
            ))}
          </div>
          <p className="mt-1 text-xs text-mist-secondary">
            Password strength:{" "}
            <span style={{ color: BAR_COLORS[strength.score] }}>{strength.label}</span>
            {strength.score < 3 && (
              <span className="text-mist-faint">
                {" "}
                — longer, with capitals, numbers or symbols, is stronger.
              </span>
            )}
          </p>
        </div>
      )}
    </div>
  );
}
