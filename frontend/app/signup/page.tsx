"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, Eye, EyeOff, UserPlus } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/services/api";

export default function SignupPage() {
  const { signup } = useAuth();
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await signup(name, email, password);
      router.push("/matches/demo");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not create account."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      <div className="grid md:grid-cols-[0.95fr_1.05fr] rounded-3xl overflow-hidden border border-jade/60 shadow-editorial">
        {/* Left editorial brand panel */}
        <div className="bg-forest p-8 sm:p-10 flex flex-col justify-between gap-8 pitch-lines">
          <div className="space-y-4">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-lime-fresh text-ink-dark text-[11px] font-display font-bold uppercase tracking-[0.14em]">
              Free Fan Account
            </span>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-ink-primary leading-[1.08]">
              Join the freshest seat in cricket.
            </h1>
            <p className="text-sm text-ink-secondary leading-relaxed">
              Predict every over, climb the rankings, chat live with fans, and
              get verified AI match answers.
            </p>
          </div>
          <ul className="space-y-2.5 text-sm text-mint-pale">
            {[
              "Over-by-over predictions with live scoring",
              "Real-time WebSocket commentary feed",
              "Moderated match-room fan community",
            ].map((item) => (
              <li key={item} className="flex items-center gap-2.5">
                <span className="w-5 h-5 rounded-full bg-lime-fresh text-ink-dark inline-flex items-center justify-center shrink-0">
                  <Check className="w-3 h-3" />
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Right Pale Mint form */}
        <div className="bg-mint-pale text-ink-dark p-8 sm:p-10 flex flex-col justify-center">
          <div className="mb-6 flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-pine text-lime-fresh inline-flex items-center justify-center shrink-0">
              <UserPlus className="w-5 h-5" />
            </span>
            <div>
              <h2 className="font-display text-2xl font-bold leading-tight">
                Sign up
              </h2>
              <p className="text-xs text-ink-dark-muted">
                Takes less than 30 seconds
              </p>
            </div>
          </div>

          {error && (
            <div className="mb-4 rounded-xl border border-cricket-ball/40 bg-cricket-ball-soft px-3.5 py-2.5 text-sm font-medium text-cricket-ball flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="signup-name"
                className="block font-display text-xs font-semibold uppercase tracking-wider text-ink-dark-muted mb-1.5"
              >
                Display name
              </label>
              <input
                id="signup-name"
                type="text"
                required
                minLength={2}
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Sharma"
                className="w-full rounded-xl bg-mint-bright border border-sage focus:border-pine focus:outline-none px-4 py-3 text-sm text-ink-dark placeholder-ink-dark-muted/60"
              />
            </div>
            <div>
              <label
                htmlFor="signup-email"
                className="block font-display text-xs font-semibold uppercase tracking-wider text-ink-dark-muted mb-1.5"
              >
                Email address
              </label>
              <input
                id="signup-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="alex@example.com"
                className="w-full rounded-xl bg-mint-bright border border-sage focus:border-pine focus:outline-none px-4 py-3 text-sm text-ink-dark placeholder-ink-dark-muted/60"
              />
            </div>
            <div>
              <label
                htmlFor="signup-password"
                className="block font-display text-xs font-semibold uppercase tracking-wider text-ink-dark-muted mb-1.5"
              >
                Password (min 8 characters)
              </label>
              <div className="relative">
                <input
                  id="signup-password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a strong password"
                  className="w-full rounded-xl bg-mint-bright border border-sage focus:border-pine focus:outline-none px-4 py-3 pr-11 text-sm text-ink-dark placeholder-ink-dark-muted/60"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-dark-muted hover:text-ink-dark p-1"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-pine hover:bg-forest disabled:opacity-50 text-lime-fresh font-display font-bold text-sm transition-colors mt-2"
            >
              {submitting ? "Creating account..." : "Create fan account"}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-ink-dark-muted">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-bold text-pine underline underline-offset-2 hover:text-forest"
            >
              Log in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
