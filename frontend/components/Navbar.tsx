"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Radio, ShieldCheck, LogOut, User as UserIcon, Zap } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

export function Navbar() {
  const { user, logout, loading } = useAuth();
  const pathname = usePathname();

  const navLink = (href: string, label: string, active: boolean) => (
    <Link
      href={href}
      className={`text-sm font-medium transition-colors px-3 py-1.5 rounded-lg ${
        active
          ? "text-pitch-400 bg-pitch-500/10"
          : "text-slate-300 hover:text-white hover:bg-white/5"
      }`}
    >
      {label}
    </Link>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-navy-950/90 backdrop-blur-md">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2.5 group shrink-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-pitch-500 to-emerald-700 flex items-center justify-center shadow-lg shadow-pitch-500/20 group-hover:scale-105 transition-transform">
            <Zap className="w-5 h-5 text-white fill-white" />
          </div>
          <div className="leading-none">
            <span className="text-lg font-extrabold tracking-tight text-white">
              Krik<span className="text-pitch-400">buzz</span>
            </span>
            <span className="ml-1.5 inline-flex items-center gap-1 rounded-full bg-red-500/15 border border-red-500/30 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-red-400">
              <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse-dot" />
              Live
            </span>
          </div>
        </Link>

        <nav className="hidden md:flex items-center gap-1">
          {navLink("/", "Home", pathname === "/")}
          {navLink(
            "/matches/demo",
            "Match Centre",
            pathname.startsWith("/matches/")
          )}
          {user?.role === "admin" &&
            navLink("/admin", "Admin", pathname === "/admin")}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/matches/demo"
            className="md:hidden inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-pitch-500/15 text-pitch-400 border border-pitch-500/30"
          >
            <Radio className="w-3.5 h-3.5" />
            Live
          </Link>

          {loading ? (
            <div className="w-24 h-8 rounded-lg bg-slate-800/60 animate-pulse" />
          ) : user ? (
            <div className="flex items-center gap-2">
              {user.role === "admin" && (
                <Link
                  href="/admin"
                  className="hidden sm:inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Admin
                </Link>
              )}
              <Link
                href="/profile"
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-navy-800 border border-slate-700/80 hover:border-pitch-500/50 text-sm text-slate-200 transition-colors"
              >
                <UserIcon className="w-4 h-4 text-pitch-400" />
                <span className="max-w-[110px] truncate font-medium">
                  {user.name}
                </span>
              </Link>
              <button
                onClick={logout}
                title="Logout"
                className="p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="px-3 py-1.5 rounded-lg text-sm font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors"
              >
                Log in
              </Link>
              <Link
                href="/signup"
                className="px-3.5 py-1.5 rounded-lg text-sm font-semibold bg-pitch-500 hover:bg-pitch-400 text-navy-950 transition-colors shadow-md shadow-pitch-500/20"
              >
                Sign up
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
