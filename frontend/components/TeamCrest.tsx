"use client";

import React from "react";

interface TeamCrestProps {
  name: string;
  size?: "sm" | "md" | "lg";
  variant?: "dark" | "light";
}

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function getToneClasses(name: string, variant: "dark" | "light"): string {
  const lower = name.toLowerCase();
  if (lower.includes("chennai")) {
    return variant === "light"
      ? "bg-cricket-boundary text-ink-dark border-pine/20"
      : "bg-lime-fresh text-ink-dark border-lime-fresh/40";
  }
  if (lower.includes("mumbai")) {
    return variant === "light"
      ? "bg-pine text-mint-pale border-pine/30"
      : "bg-mint-pale text-ink-dark border-mint-pale/40";
  }
  return variant === "light"
    ? "bg-forest text-ink-primary border-pine/20"
    : "bg-sage text-ink-dark border-sage/50";
}

export function TeamCrest({
  name,
  size = "md",
  variant = "dark",
}: TeamCrestProps) {
  const dimensions = {
    sm: "w-9 h-9 text-xs rounded-lg",
    md: "w-11 h-11 text-sm rounded-xl",
    lg: "w-14 h-14 text-base rounded-2xl",
  }[size];

  return (
    <div
      aria-hidden="true"
      className={`${dimensions} ${getToneClasses(
        name,
        variant
      )} border font-display font-bold tracking-tight inline-flex items-center justify-center shrink-0 shadow-sm`}
    >
      {getInitials(name)}
    </div>
  );
}
