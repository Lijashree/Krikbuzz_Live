"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Eye, EyeOff, LogIn } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/services/api";

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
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
      const user = await login(email, password);
      router.push(user.role === "admin" ? "/admin" : "/matches/demo");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Invalid email or password."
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
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-pine text-lime-fresh text-[11px] font-display font-bold uppercase tracking-[0.14em]">
              Welcome Back
            </span>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-ink-primary leading-[1.08]">
              Pick up right where the last over left off.
            </h1>
            <p className="text-sm text-ink-secondary leading-relaxed">
              Sign in to lock your over predictions, climb the live leaderboard,
              and react with fans in real time.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl bg-pine/80 p-3.5 border border-jade/50">
              <p className="font-mono font-bold text-lime-fresh text-base">
                +10 pts
              </p>
              <p className="text-ink-secondary mt-0.5">Exact over call</p>
            </div>
            <div className="rounded-xl bg-pine/80 p-3.5 border border-jade/50">
              <p className="font-mono font-bold text-mint-pale text-base">
                Live WS
              </p>
              <p className="text-ink-secondary mt-0.5">Real-time sync</p>
            </div>
          </div>
        </div>

        {/* Right Pale Mint form */}
        <div className="bg-mint-pale text-ink-dark p-8 sm:p-10 flex flex-col justify-center">
          <div className="mb-6 flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-pine text-lime-fresh inline-flex items-center justify-center shrink-0">
              <LogIn className="w-5 h-5" />
            </span>
            <div>
              <h2 className="font-display text-2xl font-bold leading-tight">
                Log in
              </h2>
              <p className="text-xs text-ink-dark-muted">
                Access your Krikbuzz account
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
                htmlFor="login-email"
                className="block font-display text-xs font-semibold uppercase tracking-wider text-ink-dark-muted mb-1.5"
              >
                Email address
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="fan@example.com"
                className="w-full rounded-xl bg-mint-bright border border-sage focus:border-pine focus:outline-none px-4 py-3 text-sm text-ink-dark placeholder-ink-dark-muted/60"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block font-display text-xs font-semibold uppercase tracking-wider text-ink-dark-muted mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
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
              {submitting ? "Signing in..." : "Log in to Krikbuzz"}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-ink-dark-muted">
            New to Krikbuzz?{" "}
            <Link
              href="/signup"
              className="font-bold text-pine underline underline-offset-2 hover:text-forest"
            >
              Create a free fan account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
