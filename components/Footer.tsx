"use client";

import React from "react";
import Link from "next/link";
import { Globe } from "lucide-react";

const navLinks = [
  { label: "Home", href: "/" },
  { label: "All Posts", href: "/feed" },
  { label: "My Profile", href: "/profile" },
  { label: "Editor", href: "/editor" },
  { label: "Rankings", href: "/ranking" },
];

const socialLinks = [
  {
    label: "YouTube",
    href: "https://www.youtube.com/@acespvgcoet5962",
    icon: (
      <svg
        className="w-4 h-4 shrink-0"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17" />
        <path d="m10 15 5-3-5-3v6Z" />
      </svg>
    ),
  },
  {
    label: "LinkedIn",
    href: "https://in.linkedin.com/school/acespvg/",
    icon: (
      <svg
        className="w-4 h-4 shrink-0"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
        <rect width="4" height="12" x="2" y="9" />
        <circle cx="4" cy="4" r="2" />
      </svg>
    ),
  },
  {
    label: "Instagram",
    href: "https://www.instagram.com/acespvg/",
    icon: (
      <svg
        className="w-4 h-4 shrink-0"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
      </svg>
    ),
  },
  {
    label: "Website",
    href: "https://www.acespvgcoet.in",
    icon: <Globe className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />,
  },
];

export default function Footer() {
  return (
    <footer className="mt-auto border-t border-[var(--border-soft)] bg-[var(--bg-card)] w-full">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
          {/* Logo & Description */}
          <div className="md:col-span-6 space-y-3">
            <Link href="/" className="inline-flex items-center gap-2">
              <span className="w-8 h-8 bg-[var(--bg-muted)] text-[var(--text-main)] font-heading text-xl font-black flex items-center justify-center border border-[var(--border-control)] select-none">
                A
              </span>
              <span className="font-heading text-2xl font-black uppercase tracking-wider text-[var(--text-main)]">
                ACES Blogs
              </span>
            </Link>
            <p className="font-serif text-xs leading-relaxed text-[var(--text-muted)] max-w-md">
              ACES Blogs is the official academic technical publishing platform of the
              Department of Computer Engineering, ACES PVGCOET Pune.
            </p>
          </div>

          {/* Navigation Links */}
          <div className="md:col-span-3 space-y-2">
            <h4 className="font-heading text-sm uppercase tracking-wider border-b border-[var(--border-soft)] pb-1 mb-2 text-[var(--text-main)]">
              Pages
            </h4>
            <ul className="space-y-1.5 font-mono text-xs uppercase font-bold">
              {navLinks.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="hover:underline text-[var(--text-main)]">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Social Links */}
          <div className="md:col-span-3 space-y-2">
            <h4 className="font-heading text-sm uppercase tracking-wider border-b border-[var(--border-soft)] pb-1 mb-2 text-[var(--text-main)]">
              Connect
            </h4>
            <ul className="space-y-2 font-mono text-xs uppercase font-bold">
              {socialLinks.map((social) => (
                <li key={social.label}>
                  <a
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={social.label}
                    className="inline-flex items-center gap-2 text-[var(--text-main)] hover:underline"
                  >
                    {social.icon}
                    <span>{social.label}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="border-t border-[var(--border-soft)] mt-8 pt-4 font-mono text-xs text-[var(--text-muted)] uppercase">
          © 2026 ACES PVGCOET · Department of Computer Engineering
        </div>
      </div>
    </footer>
  );
}
