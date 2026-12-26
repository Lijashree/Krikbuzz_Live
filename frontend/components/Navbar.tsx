"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LogOut,
  Menu,
  ShieldCheck,
  User as UserIcon,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";

export function Navbar() {
  const { user, logout, loading } = useAuth();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { href: "/#live-matches", label: "Live Matches", active: pathname === "/" },
    {
      href: "/matches/demo?tab=predictions",
      label: "Predictions",
      active: false,
    },
    {
      href: "/matches/demo?tab=leaderboard",
      label: "Leaderboard",
      active: false,
    },
    {
      href: "/matches/demo?tab=chat",
      label: "Fan Community",
      active: false,
    },
    ...(user?.role === "admin"
      ? [{ href: "/admin", label: "Admin", active: pathname === "/admin" }]
      : []),
  ];

  const closeMobile = () => setMobileOpen(false);

  return (
    <header className="sticky top-0 z-40 border-b border-sage/20 bg-pine-deep/95 backdrop-blur-md">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand */}
        <Link
          href="/"
          onClick={closeMobile}
          className="flex items-center gap-2.5 group shrink-0"
        >
          <span className="w-9 h-9 rounded-xl bg-lime-fresh text-ink-dark font-display font-bold text-sm inline-flex items-center justify-center shadow-sm transition-transform group-hover:scale-[1.04]">
            KB
          </span>
          <div className="flex items-center gap-2 leading-none">
            <span className="font-display text-xl font-bold tracking-tight text-ink-primary">
              Krikbuzz
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-forest px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-lime-fresh border border-jade/60">
              <span className="w-1.5 h-1.5 rounded-full bg-lime-fresh animate-pulse-live" />
              Live
            </span>
          </div>
        </Link>

        {/* Desktop Navigation */}
        <nav className="hidden lg:flex items-center gap-1" aria-label="Primary">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                item.active
                  ? "bg-forest text-lime-fresh"
                  : "text-ink-secondary hover:text-ink-primary hover:bg-forest/50"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Desktop Auth Actions */}
        <div className="hidden sm:flex items-center gap-2">
          {loading ? (
            <div className="w-28 h-9 rounded-lg bg-forest/60 animate-pulse" />
          ) : user ? (
            <div className="flex items-center gap-2">
              {user.role === "admin" && (
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-full bg-moss text-ink-dark"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Admin
                </Link>
              )}
              <Link
                href="/profile"
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-forest border border-jade/50 hover:border-lime-fresh/70 text-sm text-ink-primary transition-colors"
              >
                <UserIcon className="w-4 h-4 text-lime-fresh" />
                <span className="max-w-[120px] truncate font-medium">
                  {user.name}
                </span>
              </Link>
              <button
                type="button"
                onClick={logout}
                title="Logout"
                aria-label="Log out"
                className="p-2 rounded-lg text-ink-secondary hover:text-ink-primary hover:bg-forest transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="px-3.5 py-2 rounded-lg text-sm font-medium text-ink-primary hover:bg-forest/70 transition-colors"
              >
                Log in
              </Link>
              <Link
                href="/signup"
                className="px-4 py-2 rounded-lg text-sm font-semibold bg-lime-fresh hover:bg-lime-deep text-ink-dark transition-colors"
              >
                Sign up
              </Link>
            </div>
          )}
        </div>

        {/* Mobile menu button */}
        <div className="flex lg:hidden items-center gap-2">
          <Link
            href="/matches/demo"
            className="sm:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-lime-fresh text-ink-dark text-xs font-bold"
          >
            Watch
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            className="p-2 rounded-lg bg-forest border border-jade/50 text-ink-primary"
          >
            {mobileOpen ? (
              <X className="w-5 h-5" />
            ) : (
              <Menu className="w-5 h-5" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-sage/20 bg-pine-deep px-4 py-4 space-y-2 animate-slide-in">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={closeMobile}
              className="block px-3.5 py-2.5 rounded-lg text-sm font-medium text-ink-primary hover:bg-forest transition-colors"
            >
              {item.label}
            </Link>
          ))}
          <div className="pt-3 mt-2 border-t border-sage/15 flex flex-wrap gap-2">
            {user ? (
              <>
                <Link
                  href="/profile"
                  onClick={closeMobile}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-forest text-ink-primary text-sm font-semibold"
                >
                  <UserIcon className="w-4 h-4 text-lime-fresh" />
                  {user.name}
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    closeMobile();
                  }}
                  className="px-4 py-2.5 rounded-lg border border-sage/30 text-ink-secondary text-sm font-semibold"
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  onClick={closeMobile}
                  className="flex-1 text-center px-3 py-2.5 rounded-lg bg-forest text-ink-primary text-sm font-semibold"
                >
                  Log in
                </Link>
                <Link
                  href="/signup"
                  onClick={closeMobile}
                  className="flex-1 text-center px-3 py-2.5 rounded-lg bg-lime-fresh text-ink-dark text-sm font-bold"
                >
                  Sign up
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
