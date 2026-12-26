"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, Radio, Shield } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

export default function ProfilePage() {
  const { user, loading, logout } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <div className="h-52 rounded-3xl bg-forest/70 animate-pulse border border-jade/40" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 sm:px-6 py-12 sm:py-16 space-y-6">
      <div className="rounded-3xl border border-sage/70 bg-mint-pale text-ink-dark p-7 sm:p-9 shadow-editorial pitch-lines-light">
        <div className="flex flex-wrap items-center gap-4 mb-7 pb-6 border-b border-pine/15">
          <div className="w-16 h-16 rounded-2xl bg-pine text-lime-fresh font-display text-2xl font-bold inline-flex items-center justify-center shrink-0">
            {initials(user.name)}
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight truncate">
              {user.name}
            </h1>
            <p className="text-sm text-ink-dark-muted truncate">{user.email}</p>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-3 mb-7">
          <div className="rounded-2xl bg-moss/70 border border-sage p-4">
            <p className="font-display text-[11px] font-bold text-forest uppercase tracking-[0.12em] mb-1">
              Account Role
            </p>
            <p className="inline-flex items-center gap-1.5 font-display font-bold text-lg capitalize">
              <Shield className="w-4 h-4 text-pine" />
              {user.role}
            </p>
          </div>
          <div className="rounded-2xl bg-pine text-ink-primary p-4">
            <p className="font-display text-[11px] font-bold text-lime-fresh uppercase tracking-[0.12em] mb-1">
              Member ID
            </p>
            <p className="font-mono font-bold text-lg">#{user.id}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            href="/matches/demo"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-pine hover:bg-forest text-lime-fresh font-display font-bold text-sm transition-colors"
          >
            <Radio className="w-4 h-4" />
            Go to Live Match
          </Link>
          {user.role === "admin" && (
            <Link
              href="/admin"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-jade hover:bg-jade-dark text-ink-primary font-display font-bold text-sm transition-colors"
            >
              <Shield className="w-4 h-4" />
              Admin Console
            </Link>
          )}
          <button
            type="button"
            onClick={() => {
              logout();
              router.push("/");
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-pine/25 hover:bg-cricket-ball-soft hover:border-cricket-ball/40 hover:text-cricket-ball text-ink-dark text-sm font-display font-semibold sm:ml-auto transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Log out
          </button>
        </div>
      </div>
    </div>
  );
}
