"use client";

import React from "react";
import Link from "next/link";
import { ArrowUp } from "lucide-react";

export default function Footer() {
  const scrollToTop = () => {
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <footer className="mt-auto border-t border-[var(--border-soft)] bg-[var(--bg-card)] w-full">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
          {/* Column 1: Editorial Overview */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 bg-[var(--bg-muted)] text-[var(--text-main)] font-heading text-xl font-black flex items-center justify-center border border-[var(--border-control)] select-none">
                A
              </span>
              <span className="font-heading text-2xl font-black uppercase tracking-wider text-[var(--text-main)]">
                ACES Blogs
              </span>
            </div>
            <p className="font-serif text-xs leading-relaxed text-[var(--text-muted)]">
              ACES Blogs is the official academic technical publishing platform of the
              Department of Computer Engineering, ACES PVGCOET Pune.
            </p>
            <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--text-main)] pt-2 border-t border-[var(--border-soft)]">
              VERIFIED EDITION · ISSUE XXIV · VOLUME 11
            </div>
          </div>

          {/* Column 2: Sections & Navigation */}
          <div className="space-y-2">
            <h4 className="font-heading text-sm uppercase tracking-wider border-b border-[var(--border-soft)] pb-1 mb-2 text-[var(--text-main)]">
              Pages
            </h4>
            <ul className="space-y-1.5 font-mono text-xs uppercase font-bold">
              <li>
                <Link href="/" className="hover:underline text-[var(--text-main)] cursor-pointer">
                  Front Page (Home)
                </Link>
              </li>
              <li>
                <Link href="/feed" className="hover:underline text-[var(--text-main)] cursor-pointer">
                  All Posts
                </Link>
              </li>
              <li>
                <Link href="/profile" className="hover:underline text-[var(--text-main)] cursor-pointer">
                  My Profile
                </Link>
              </li>
              <li>
                <Link href="/editor" className="hover:underline text-[var(--text-main)] cursor-pointer">
                  Dedicated Blog Editor
                </Link>
              </li>
              <li>
                <Link href="/ranking" className="hover:underline text-[var(--text-main)] cursor-pointer">
                  Campus Rankings
                </Link>
              </li>
              <li>
                <a
                  href="https://www.acespvgcoet.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline text-[var(--text-main)] cursor-pointer"
                >
                  ➔ ACES Official Website
                </a>
              </li>
              <li>
                <a
                  href="https://www.youtube.com/@acespvgcoet5962"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline text-[var(--text-main)] cursor-pointer"
                >
                  ➔ ACES YouTube Channel
                </a>
              </li>
            </ul>
          </div>

          {/* Column 3: Engineering Divisions */}
          <div className="space-y-2">
            <h4 className="font-heading text-sm uppercase tracking-wider border-b border-[var(--border-soft)] pb-1 mb-2 text-[var(--text-main)]">
              Topics
            </h4>
            <ul className="space-y-1 font-mono text-xs uppercase text-[var(--text-muted)]">
              <li>Kernel Architecture & eBPF</li>
              <li>Systems & Compiler Theory</li>
              <li>Distributed Consensus & Raft</li>
              <li>Applied Cryptography & ZKP</li>
              <li>High-Scale Web Infrastructure</li>
              <li>Quantum Search & Algorithmic Bounds</li>
            </ul>
          </div>

          {/* Column 4: Press Accreditation */}
          <div className="space-y-3">
            <div className="p-2 border border-[var(--border-soft)] font-mono text-[11px] font-bold text-center uppercase text-[var(--text-main)]">
              PEER REVIEWED & FACULTY ACCREDITED
            </div>
            <button
              onClick={scrollToTop}
              className="btn-broadsheet text-xs py-1 px-3 w-full cursor-pointer"
            >
              <ArrowUp className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
              <span>BACK TO TOP OF PAGE</span>
            </button>
          </div>
        </div>

        {/* Bottom Rule and Copyright */}
        <div className="border-t border-[var(--border-soft)] pt-4 flex flex-col sm:flex-row items-center justify-between gap-4 font-mono text-xs text-[var(--text-muted)] uppercase">
          <div>
            © 2026 ACES PVGCOET · DEPARTMENT OF COMPUTER ENGINEERING · ALL RIGHTS ACCREDITED
          </div>
          <div className="flex items-center gap-4 font-bold">
            <span className="text-[var(--text-main)]">PROOFS: DUAL-INK CONTRAST</span>
            <span>CIRCULATION: VERIFIED ACADEMIC</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
