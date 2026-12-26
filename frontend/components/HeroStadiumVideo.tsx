"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";

interface NetworkInformationLike {
  saveData?: boolean;
  effectiveType?: string;
}

export function HeroStadiumVideo() {
  const [allowVideo, setAllowVideo] = useState(false);
  const [videoReady, setVideoReady] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const isDesktop = window.matchMedia("(min-width: 768px)").matches;
    const conn = (
      navigator as Navigator & { connection?: NetworkInformationLike }
    ).connection;
    const slowConnection =
      Boolean(conn?.saveData) ||
      conn?.effectiveType === "slow-2g" ||
      conn?.effectiveType === "2g";

    if (!reducedMotion && isDesktop && !slowConnection) {
      setAllowVideo(true);
    }
  }, []);

  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 overflow-hidden rounded-3xl"
    >
      {/* Immediate priority poster & static fallback (mobile / reduced-motion / slow network) */}
      <Image
        src="/images/hero-stadium.webp"
        alt="Aerial view of a floodlit green cricket stadium"
        fill
        priority
        sizes="(max-width: 1280px) 100vw, 1280px"
        className="object-cover object-center scale-[1.02]"
      />

      {allowVideo && (
        <video
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          poster="/images/hero-stadium.webp"
          onCanPlay={() => setVideoReady(true)}
          onError={() => setAllowVideo(false)}
          className={`absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-700 ${
            videoReady ? "opacity-100" : "opacity-0"
          }`}
        >
          <source src="/videos/stadium-hero.webm" type="video/webm" />
          <source src="/videos/stadium-hero.mp4" type="video/mp4" />
        </video>
      )}

      {/* Deep forest-green editorial scrims for crisp text contrast */}
      <div className="absolute inset-0 bg-gradient-to-r from-pine-deep/95 via-pine/85 to-pine-deep/75" />
      <div className="absolute inset-0 bg-gradient-to-t from-pine-deep/90 via-transparent to-pine-deep/55" />
    </div>
  );
}
