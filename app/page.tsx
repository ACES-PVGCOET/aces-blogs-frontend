"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { fetchPublicBlogs } from "@/lib/blog-service";
import { Blog } from "@/lib/types";

export default function HomePage() {
  const [sampleBlogs, setSampleBlogs] = useState<Blog[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    fetchPublicBlogs({ limit: 6 })
      .then((blogs) => {
        if (blogs && blogs.length > 0) {
          setSampleBlogs(blogs.slice(0, 3));
        }
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  return (
    <div className="space-y-16">
      {/* 1. Hero Section: Project Overview & Main CTAs */}
      <section className="frame-block p-6 relative overflow-hidden">
        <div className="max-w-4xl space-y-6">
          <h1 className="font-heading text-4xl sm:text-6xl lg:text-7xl font-black uppercase leading-none tracking-tight text-[var(--text-main)]">
            Tech blogs by PVGCOET students
          </h1>

          <p className="font-serif text-base sm:text-xl text-[var(--text-body)] leading-relaxed max-w-3xl">
            <strong>Blog ACES</strong> is run by the Association of Computer Engineering Students. Write about what you&apos;ve built, debugged or learned.
          </p>

          {/* Primary Action Buttons */}
          <div className="pt-2 flex flex-wrap items-center gap-4">
            <Link
              href="/feed"
              className="btn-broadsheet btn-broadsheet-primary text-sm sm:text-base py-3 px-6 cursor-pointer flex items-center gap-2"
            >
              <ArrowRight className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
              <span>READ POSTS</span>
            </Link>

            <Link
              href="/profile"
              className="btn-broadsheet text-sm sm:text-base py-3 px-6 cursor-pointer flex items-center gap-2"
            >
              <span>MY PROFILE</span>
            </Link>

            <Link
              href="/editor"
              className="btn-broadsheet text-sm sm:text-base py-3 px-6 cursor-pointer flex items-center gap-2"
            >
              <span>WRITE A POST</span>
            </Link>
          </div>
        </div>
      </section>

      {/* 2. Visual Platform Showcase: The Broadsheet Reading Experience */}
      <section className="space-y-6">
        <div className="border-b-2 border-[var(--frame-color)] pb-3 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="font-heading text-3xl sm:text-4xl font-black uppercase text-[var(--text-main)] leading-none">
              Latest posts
            </h2>
          </div>
          <Link
            href="/feed"
            className="font-mono text-xs font-black uppercase hover:underline flex items-center gap-1 text-[var(--text-main)] cursor-pointer"
          >
            <span>GO TO ALL POSTS</span>
            <ArrowRight className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
          </Link>
        </div>

        {/* Featured Visual Showcase Cards */}
        {loading && sampleBlogs.length === 0 ? (
          <div className="border border-dashed border-[var(--frame-color)] p-6 text-center bg-[var(--bg-muted)] font-mono text-xs uppercase">
            LOADING POSTS...
          </div>
        ) : sampleBlogs.length === 0 ? (
          <div className="border border-dashed border-[var(--frame-color)] p-6 text-center bg-[var(--bg-muted)] space-y-3 font-mono text-xs uppercase">
            <div className="font-bold text-base">NO POSTS YET. WRITE THE FIRST ONE.</div>
            <Link href="/editor" className="btn-broadsheet btn-broadsheet-primary mt-2 inline-flex items-center gap-2">
              <ArrowRight className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
              <span>WRITE A POST</span>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {sampleBlogs.map((b) => (
              <div
                key={b.id}
                className="frame-card bg-[var(--bg-card)] flex flex-col justify-between transition-all"
              >
                {/* Thumbnail */}
                <div className="h-44 border-b border-[var(--frame-color)] bg-[var(--bg-muted)] relative overflow-hidden flex items-center justify-center">
                  {b.thumbnail ? (
                    <img
                      src={b.thumbnail}
                      alt={b.title}
                      className="w-full h-full object-cover filter grayscale hover:grayscale-0 transition-all duration-300"
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = "none";
                      }}
                    />
                  ) : (
                    <span className="font-mono text-xs font-bold uppercase text-[var(--text-muted)]">
                      {b.category}
                    </span>
                  )}
                  <span className="absolute top-2 left-2 px-2 py-0.5 bg-[var(--bg-muted)] text-[var(--text-main)] border border-[var(--frame-color)] font-mono text-[10px] font-bold uppercase">
                    {b.category}
                  </span>
                  <span className="absolute bottom-2 right-2 px-1.5 py-0.5 bg-[var(--bg-card)] font-mono text-[10px] font-bold border border-[var(--frame-color)] text-[var(--text-main)] uppercase">
                    {b.readTime}
                  </span>
                </div>

                {/* Title & Excerpt */}
                <div className="p-6 flex-1 flex flex-col justify-between space-y-3">
                  <div className="space-y-2">
                    <Link
                      href={`/blog/${b.slug || b.id}`}
                      className="font-heading text-xl font-black uppercase leading-tight hover:underline text-[var(--text-main)] block line-clamp-2"
                    >
                      {b.title}
                    </Link>
                    {b.excerpt && (
                      <p className="font-serif text-xs text-[var(--text-muted)] line-clamp-3">
                        {b.excerpt}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[var(--frame-color)] flex items-center justify-between font-mono text-xs uppercase font-bold">
                    <span className="text-[var(--text-muted)] text-[11px] truncate max-w-[160px]">
                      BY {b.authorName?.toUpperCase() || "ACES CONTRIBUTOR"}
                    </span>
                    <Link
                      href={`/blog/${b.slug || b.id}`}
                      className="text-[var(--text-main)] font-black hover:underline flex items-center gap-1"
                    >
                      <span>READ</span>
                      <ArrowRight className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

      </section>

      {/* 3. What Makes the Platform Unique: 4 Core Pillars */}
      <section className="section-divider p-6 space-y-8">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <h2 className="font-heading text-3xl sm:text-5xl font-black uppercase text-[var(--text-main)] leading-none">
            How it works
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 pt-2">
          {/* Pillar 1 */}
          <div className="frame-card p-6 bg-[var(--bg-muted)] flex flex-col justify-between space-y-3">
            <div className="space-y-2">
              <h3 className="font-heading text-xl font-black uppercase text-[var(--text-main)]">
                All posts
              </h3>
              <p className="font-serif text-xs leading-relaxed text-[var(--text-muted)]">
                Browse by category or search.
              </p>
            </div>
            <Link
              href="/feed"
              className="font-mono text-xs font-black uppercase hover:underline text-[var(--text-main)] pt-2 border-t border-[var(--frame-color)] flex items-center gap-1"
            >
              <span>Open Feed</span>
              <ArrowRight className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </div>

          {/* Pillar 2 */}
          <div className="frame-card p-6 bg-[var(--bg-muted)] flex flex-col justify-between space-y-3">
            <div className="space-y-2">
              <h3 className="font-heading text-xl font-black uppercase text-[var(--text-main)]">
                Your profile
              </h3>
              <p className="font-serif text-xs leading-relaxed text-[var(--text-muted)]">
                Your posts and drafts in one place.
              </p>
            </div>
            <Link
              href="/profile"
              className="font-mono text-xs font-black uppercase hover:underline text-[var(--text-main)] pt-2 border-t border-[var(--frame-color)] flex items-center gap-1"
            >
              <span>Visit Profile Desk</span>
              <ArrowRight className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </div>

          {/* Pillar 3 */}
          <div className="frame-card p-6 bg-[var(--bg-muted)] flex flex-col justify-between space-y-3">
            <div className="space-y-2">
              <h3 className="font-heading text-xl font-black uppercase text-[var(--text-main)]">
                Review
              </h3>
              <p className="font-serif text-xs leading-relaxed text-[var(--text-muted)]">
                The editorial team checks every post before publishing.
              </p>
            </div>
            <Link
              href="/feed"
              className="font-mono text-xs font-black uppercase hover:underline text-[var(--text-main)] pt-2 border-t border-[var(--frame-color)] flex items-center gap-1"
            >
              <span>Review Pipeline</span>
              <ArrowRight className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </div>

          {/* Pillar 4 */}
          <div className="frame-card p-6 bg-[var(--bg-muted)] flex flex-col justify-between space-y-3">
            <div className="space-y-2">
              <h3 className="font-heading text-xl font-black uppercase text-[var(--text-main)]">
                Editor
              </h3>
              <p className="font-serif text-xs leading-relaxed text-[var(--text-muted)]">
                Write in Markdown with a live preview.
              </p>
            </div>
            <Link
              href="/editor"
              className="font-mono text-xs font-black uppercase hover:underline text-[var(--text-main)] pt-2 border-t border-[var(--frame-color)] flex items-center gap-1"
            >
              <span>Open Editor</span>
              <ArrowRight className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* 4. Campus Rankings Spotlight Banner */}
      <section className="frame-block p-6 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <div className="font-mono text-xs font-black uppercase text-[var(--text-muted)]">
            CAMPUS TECHNICAL LEADERBOARD
          </div>
          <h2 className="font-heading text-2xl sm:text-3xl font-black uppercase text-[var(--text-main)]">
            Leaderboard
          </h2>
          <p className="font-serif text-xs text-[var(--text-muted)] leading-relaxed">
            Teams earn points for posts and code reviews.
          </p>
        </div>

        <div className="flex items-center gap-3 flex-shrink-0">
          <Link href="/ranking" className="btn-broadsheet whitespace-nowrap cursor-pointer flex items-center gap-2">
            <span>VIEW FULL STANDINGS</span>
            <ArrowRight className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* 5. Final Bottom Call To Action: Redirect to Global Feed */}
      <section className="border-4 border-[var(--border-black)] bg-[var(--text-main)] text-[var(--bg-canvas)] p-8 sm:p-12 text-center space-y-5 shadow-[10px_10px_0px_var(--border-black)]">
        <span className="font-mono text-xs font-black uppercase tracking-widest text-[var(--bg-canvas)] opacity-80">
          ACES PVGCOET · DEPARTMENT OF COMPUTER ENGINEERING
        </span>

        <h2 className="font-heading text-3xl sm:text-5xl lg:text-6xl font-black uppercase leading-none max-w-3xl mx-auto">
          Have something to share?
        </h2>

        <div className="pt-3 flex flex-wrap items-center justify-center gap-4">
          <Link
            href="/editor"
            className="px-6 py-3 bg-[var(--bg-canvas)] text-[var(--text-main)] font-mono text-sm font-black uppercase tracking-wider border-2 border-[var(--bg-canvas)] hover:bg-transparent hover:text-[var(--bg-canvas)] transition-colors cursor-pointer"
          >
            ➔ WRITE A POST
          </Link>
        </div>
      </section>
    </div>
  );
}
