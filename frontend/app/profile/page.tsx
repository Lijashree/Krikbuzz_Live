"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { User as UserIcon, Shield, LogOut, Radio } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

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
        <div className="h-48 rounded-2xl bg-navy-850/60 animate-pulse border border-slate-800" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 space-y-6">
      <div className="rounded-2xl border border-slate-800 bg-navy-850/90 p-7 shadow-xl">
        <div className="flex items-center gap-4 mb-6">
          <div className="w-14 h-14 rounded-2xl bg-pitch-500/15 border border-pitch-500/35 flex items-center justify-center">
            <UserIcon className="w-7 h-7 text-pitch-400" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-white">{user.name}</h1>
            <p className="text-sm text-slate-400">{user.email}</p>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-3 mb-6">
          <div className="rounded-xl border border-slate-800 bg-navy-900/70 p-4">
            <p className="text-xs text-slate-400 uppercase tracking-wider mb-1">
              Account Role
            </p>
            <p className="inline-flex items-center gap-1.5 font-bold text-white capitalize">
              <Shield className="w-4 h-4 text-pitch-400" />
              {user.role}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-navy-900/70 p-4">
            <p className="text-xs text-slate-400 uppercase tracking-wider mb-1">
              User ID
            </p>
            <p className="font-mono font-bold text-white">#{user.id}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            href="/matches/demo"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-pitch-500 hover:bg-pitch-400 text-navy-950 font-bold text-sm"
          >
            <Radio className="w-4 h-4" />
            Go to Live Match
          </Link>
          {user.role === "admin" && (
            <Link
              href="/admin"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-amber-500/40 bg-amber-500/15 text-amber-300 font-bold text-sm"
            >
              <Shield className="w-4 h-4" />
              Admin Console
            </Link>
          )}
          <button
            onClick={() => {
              logout();
              router.push("/");
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-700 hover:border-red-500/50 text-slate-300 hover:text-red-300 text-sm font-semibold ml-auto"
          >
            <LogOut className="w-4 h-4" />
            Log out
          </button>
        </div>
      </div>
    </div>
  );
}
