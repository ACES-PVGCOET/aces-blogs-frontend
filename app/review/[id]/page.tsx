"use client";

import React, { useEffect, useMemo, useState, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiClient } from "@/lib/api-client";
import { useAuth } from "@/context/AuthContext";
import LoginModal from "@/components/LoginModal";
import TipTapRenderer from "@/components/editor/TipTapRenderer";
import { computeTipTapDiff, BlockDiffItem } from "@/lib/tiptap-diff";
import {
  Check,
  X,
  Lock,
  LogIn,
  GitCompare,
  FileText,
  Columns,
  AlertCircle,
} from "lucide-react";

interface ComparisonPayload {
  blogId: string;
  title: string;
  slug?: string;
  category?: string;
  excerpt?: string | null;
  tags?: string[];
  thumbnailUrl?: string | null;
  status?: string;
  submittedAt?: string | null;
  author?: {
    id: string;
    name: string;
    profileImg?: string | null;
  };
  draftVersion: number;
  publishedVersion: number | null;
  draftContent: Record<string, unknown>;
  publishedContent: Record<string, unknown> | null;
  hasChanges: boolean;
}

interface ReviewPageProps {
  params: Promise<{ id: string }>;
}

export default function ReviewerInspectionPage({ params }: ReviewPageProps) {
  const { id } = use(params);
  const router = useRouter();
  const { user, isLoading: authLoading, isReviewer, isAdmin } = useAuth();

  const [comparison, setComparison] = useState<ComparisonPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);

  const [viewMode, setViewMode] = useState<"split" | "unified" | "rendered">("split");
  const [feedback, setFeedback] = useState<string>("");
  const [isSubmittingDecision, setIsSubmittingDecision] = useState<boolean>(false);
  const [notice, setNotice] = useState<{ text: string; isError?: boolean } | null>(null);

  useEffect(() => {
    if (authLoading || !user || (!isReviewer && !isAdmin)) {
      return;
    }

    let active = true;

    async function loadComparison() {
      setLoading(true);
      setError(null);
      try {
        const data = await apiClient.reviewer.getComparison(id);
        if (active) setComparison(data);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load manuscript comparison from database."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadComparison();

    return () => {
      active = false;
    };
  }, [id, authLoading, user, isReviewer, isAdmin]);

  const diffResult = useMemo(() => {
    if (!comparison) return null;
    return computeTipTapDiff(comparison.draftContent, comparison.publishedContent);
  }, [comparison]);

  const handleApproveAndPublish = async () => {
    if (!comparison) return;
    setIsSubmittingDecision(true);
    setNotice(null);
    const note = feedback.trim() || "Approved for broadsheet publication";

    try {
      if (isAdmin) {
        try {
          await apiClient.admin.publishBlog(comparison.blogId);
        } catch {
          await apiClient.reviewer.publish(
            comparison.blogId,
            note,
            comparison.draftVersion
          );
        }
      } else {
        try {
          await apiClient.reviewer.startReview(
            comparison.blogId,
            "Starting editorial review",
            comparison.draftVersion
          );
        } catch {
          // Already claimed or in review
        }
        await apiClient.reviewer.publish(
          comparison.blogId,
          note,
          comparison.draftVersion
        );
      }

      setNotice({
        text: `Manuscript "${comparison.title}" (v${comparison.draftVersion}) approved and published live!`,
      });
      setTimeout(() => router.push("/profile"), 1200);
    } catch (err) {
      setNotice({
        text: err instanceof Error ? `Publish failed: ${err.message}` : "Failed to publish.",
        isError: true,
      });
    } finally {
      setIsSubmittingDecision(false);
    }
  };

  const handleRejectRevision = async () => {
    if (!comparison) return;
    const reason =
      feedback.trim() ||
      window.prompt(
        `Enter editorial feedback for rejecting "${comparison.title}":`,
        "Please address editorial feedback and revise."
      );

    if (!reason) {
      setNotice({
        text: "Please provide editorial feedback when requesting a revision.",
        isError: true,
      });
      return;
    }

    setIsSubmittingDecision(true);
    setNotice(null);
    try {
      await apiClient.reviewer.reject(
        comparison.blogId,
        reason,
        comparison.draftVersion
      );
      setNotice({
        text: `Revision requested for "${comparison.title}". Published version remains untouched.`,
      });
      setTimeout(() => router.push("/profile"), 1200);
    } catch (err) {
      setNotice({
        text: err instanceof Error ? `Reject failed: ${err.message}` : "Failed to reject.",
        isError: true,
      });
    } finally {
      setIsSubmittingDecision(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="border-4 border-[var(--border-black)] bg-[var(--bg-card)] p-12 text-center">
        <div className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] animate-pulse">
          {authLoading
            ? "VERIFYING REVIEWER CREDENTIALS..."
            : "LOADING REVISION COMPARISON FROM DATABASE..."}
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="border-4 border-[var(--border-black)] bg-[var(--bg-card)] p-8 sm:p-12 text-center space-y-6 shadow-[8px_8px_0px_var(--border-black)]">
        <div className="inline-flex items-center gap-2 px-3 py-1 bg-[var(--text-main)] text-[var(--bg-canvas)] font-mono text-xs font-black uppercase">
          <Lock className="w-3.5 h-3.5" />
          <span>REVIEWER AUTHENTICATION REQUIRED</span>
        </div>
        <h1 className="font-heading text-3xl sm:text-5xl font-black uppercase text-[var(--text-main)]">
          Editorial Inspection Desk
        </h1>
        <p className="font-serif text-sm text-[var(--text-muted)] max-w-lg mx-auto">
          Please log in with Reviewer or Admin credentials to inspect submitted manuscripts and compare revisions.
        </p>
        <div className="flex justify-center">
          <button
            onClick={() => setIsLoginModalOpen(true)}
            className="btn-broadsheet btn-broadsheet-primary text-xs sm:text-sm py-3 px-6 cursor-pointer flex items-center gap-2"
          >
            <LogIn className="w-4 h-4" />
            <span>[ ☛ LOG IN TO REVIEW ]</span>
          </button>
        </div>
        <LoginModal isOpen={isLoginModalOpen} onClose={() => setIsLoginModalOpen(false)} />
      </div>
    );
  }

  if (!isReviewer && !isAdmin) {
    return (
      <div className="border-4 border-[var(--border-black)] bg-[var(--bg-card)] p-8 text-center space-y-4">
        <div className="inline-flex items-center gap-2 px-3 py-1 bg-[var(--text-main)] text-[var(--bg-canvas)] font-mono text-xs font-black uppercase">
          <Lock className="w-3.5 h-3.5" />
          <span>REVIEWER PRIVILEGES REQUIRED</span>
        </div>
        <p className="font-serif text-sm text-[var(--text-muted)]">
          Your account role ({user.role}) does not have permission to access the editorial review desk.
        </p>
        <Link href="/profile" className="btn-broadsheet inline-block">
          ← RETURN TO PROFILE
        </Link>
      </div>
    );
  }

  if (error || !comparison) {
    return (
      <div className="border-4 border-[var(--border-black)] bg-[var(--bg-card)] p-8 text-center space-y-4">
        <div className="font-mono text-xs font-black uppercase text-red-600 dark:text-red-400">
          UNABLE TO LOAD MANUSCRIPT FOR REVIEW
        </div>
        <p className="font-serif text-sm text-[var(--text-muted)]">
          {error || "Manuscript not found or not currently under review."}
        </p>
        <Link href="/profile" className="btn-broadsheet inline-block">
          ← RETURN TO REVIEW QUEUE
        </Link>
      </div>
    );
  }

  const renderDiffBlockLeft = (item: BlockDiffItem, index: number) => {
    if (item.type === "removed") {
      return (
        <div
          key={`l-${index}`}
          className="p-2.5 border border-dashed border-red-300 dark:border-red-800 bg-red-50/40 dark:bg-red-950/20 font-mono text-[11px] text-red-600 dark:text-red-400 italic"
        >
          [REMOVED IN REVISION]
        </div>
      );
    }

    if (item.type === "modified" && item.wordDiff && item.leftBlock) {
      return (
        <div
          key={`l-${index}`}
          className="p-3 border-l-4 border-amber-500 bg-amber-50/60 dark:bg-amber-950/20 space-y-1"
        >
          <span className="font-mono text-[10px] font-black uppercase text-amber-700 dark:text-amber-400">
            ~ MODIFIED [{item.leftBlock.kind}]
          </span>
          <p className="font-serif text-sm leading-relaxed text-[var(--text-main)]">
            {item.wordDiff.map((seg, sIdx) => {
              if (seg.type === "removed") return null;
              if (seg.type === "added") {
                return (
                  <mark
                    key={sIdx}
                    className="bg-green-200 dark:bg-green-900/70 text-green-950 dark:text-green-100 px-0.5 font-semibold"
                  >
                    {seg.value}
                  </mark>
                );
              }
              return <span key={sIdx}>{seg.value}</span>;
            })}
          </p>
        </div>
      );
    }

    if (item.type === "added" && item.leftBlock) {
      return (
        <div
          key={`l-${index}`}
          className="p-3 border-l-4 border-green-600 bg-green-50/70 dark:bg-green-950/30 space-y-1"
        >
          <span className="font-mono text-[10px] font-black uppercase text-green-700 dark:text-green-400">
            + ADDED [{item.leftBlock.kind}]
          </span>
          <p className="font-serif text-sm leading-relaxed text-[var(--text-main)] whitespace-pre-wrap">
            {item.leftBlock.text}
          </p>
        </div>
      );
    }

    if (item.leftBlock) {
      return (
        <div
          key={`l-${index}`}
          className="p-3 border-l-2 border-[var(--border-subtle)] space-y-1"
        >
          <span className="font-mono text-[10px] font-bold uppercase text-[var(--text-muted)]">
            [{item.leftBlock.kind}]
          </span>
          <p className="font-serif text-sm leading-relaxed text-[var(--text-body)] whitespace-pre-wrap">
            {item.leftBlock.text}
          </p>
        </div>
      );
    }

    return null;
  };

  const renderDiffBlockRight = (item: BlockDiffItem, index: number) => {
    if (item.type === "added") {
      return (
        <div
          key={`r-${index}`}
          className="p-2.5 border border-dashed border-green-300 dark:border-green-800 bg-green-50/40 dark:bg-green-950/20 font-mono text-[11px] text-green-700 dark:text-green-400 italic"
        >
          [NEW CONTENT IN SUBMITTED REVISION]
        </div>
      );
    }

    if (item.type === "modified" && item.wordDiff && item.rightBlock) {
      return (
        <div
          key={`r-${index}`}
          className="p-3 border-l-4 border-amber-500 bg-amber-50/60 dark:bg-amber-950/20 space-y-1"
        >
          <span className="font-mono text-[10px] font-black uppercase text-amber-700 dark:text-amber-400">
            ~ PREVIOUS [{item.rightBlock.kind}]
          </span>
          <p className="font-serif text-sm leading-relaxed text-[var(--text-main)]">
            {item.wordDiff.map((seg, sIdx) => {
              if (seg.type === "added") return null;
              if (seg.type === "removed") {
                return (
                  <del
                    key={sIdx}
                    className="bg-red-200 dark:bg-red-900/70 text-red-950 dark:text-red-100 px-0.5 line-through"
                  >
                    {seg.value}
                  </del>
                );
              }
              return <span key={sIdx}>{seg.value}</span>;
            })}
          </p>
        </div>
      );
    }

    if (item.type === "removed" && item.rightBlock) {
      return (
        <div
          key={`r-${index}`}
          className="p-3 border-l-4 border-red-600 bg-red-50/70 dark:bg-red-950/30 space-y-1"
        >
          <span className="font-mono text-[10px] font-black uppercase text-red-700 dark:text-red-400">
            - REMOVED [{item.rightBlock.kind}]
          </span>
          <p className="font-serif text-sm leading-relaxed text-[var(--text-main)] line-through whitespace-pre-wrap">
            {item.rightBlock.text}
          </p>
        </div>
      );
    }

    if (item.rightBlock) {
      return (
        <div
          key={`r-${index}`}
          className="p-3 border-l-2 border-[var(--border-subtle)] space-y-1"
        >
          <span className="font-mono text-[10px] font-bold uppercase text-[var(--text-muted)]">
            [{item.rightBlock.kind}]
          </span>
          <p className="font-serif text-sm leading-relaxed text-[var(--text-body)] whitespace-pre-wrap">
            {item.rightBlock.text}
          </p>
        </div>
      );
    }

    return null;
  };

  return (
    <div className="space-y-6">
      {/* Top Folio Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b-3 border-[var(--border-black)] pb-4 font-mono text-xs uppercase">
        <div className="flex items-center gap-3 flex-wrap">
          <Link
            href="/profile"
            className="hover:underline font-bold text-[var(--text-main)] flex items-center gap-1"
          >
            <span>←</span>
            <span>RETURN TO REVIEW QUEUE</span>
          </Link>
          <span className="text-[var(--text-muted)]">•</span>
          <span className="px-2 py-0.5 bg-[var(--text-main)] text-[var(--bg-canvas)] font-black">
            EDITORIAL INSPECTION DESK
          </span>
          {comparison.status && (
            <span className={`snappy-status-pill ${comparison.status.toLowerCase()}`}>
              {comparison.status.replace(/_/g, " ")}
            </span>
          )}
        </div>

        {/* View Mode Switcher */}
        <div className="flex items-center border-2 border-[var(--border-black)]">
          <button
            type="button"
            onClick={() => setViewMode("split")}
            className={`px-3 py-1.5 font-mono text-xs font-black uppercase flex items-center gap-1.5 cursor-pointer ${
              viewMode === "split"
                ? "bg-[var(--text-main)] text-[var(--bg-canvas)]"
                : "bg-[var(--bg-card)] text-[var(--text-main)]"
            }`}
          >
            <Columns className="w-3.5 h-3.5" />
            <span>SPLIT COMPARE</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode("unified")}
            className={`px-3 py-1.5 font-mono text-xs font-black uppercase flex items-center gap-1.5 cursor-pointer ${
              viewMode === "unified"
                ? "bg-[var(--text-main)] text-[var(--bg-canvas)]"
                : "bg-[var(--bg-card)] text-[var(--text-main)]"
            }`}
          >
            <GitCompare className="w-3.5 h-3.5" />
            <span>UNIFIED DIFF</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode("rendered")}
            className={`px-3 py-1.5 font-mono text-xs font-black uppercase flex items-center gap-1.5 cursor-pointer ${
              viewMode === "rendered"
                ? "bg-[var(--text-main)] text-[var(--bg-canvas)]"
                : "bg-[var(--bg-card)] text-[var(--text-main)]"
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>RENDERED PROOF</span>
          </button>
        </div>
      </div>

      {/* Notice Banner */}
      {notice && (
        <div
          className={`p-3 border-2 font-mono text-xs font-black uppercase text-center ${
            notice.isError
              ? "border-red-600 bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200"
              : "border-[var(--border-black)] bg-[var(--text-main)] text-[var(--bg-canvas)]"
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Article Metadata & Diff Summary */}
      <div className="border-4 border-[var(--border-black)] bg-[var(--bg-card)] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center flex-wrap gap-2 font-mono text-xs font-bold uppercase text-[var(--text-muted)]">
              {comparison.category && (
                <span className="text-[var(--text-main)] font-black">
                  [{comparison.category}]
                </span>
              )}
              {comparison.author && (
                <span>• AUTHOR: {comparison.author.name.toUpperCase()}</span>
              )}
              {comparison.submittedAt && (
                <span>
                  • SUBMITTED {new Date(comparison.submittedAt).toLocaleDateString()}
                </span>
              )}
            </div>
            <h1 className="font-heading text-2xl sm:text-4xl font-black uppercase text-[var(--text-main)]">
              {comparison.title}
            </h1>
            {comparison.excerpt && (
              <p className="font-serif text-sm italic text-[var(--text-muted)]">
                {comparison.excerpt}
              </p>
            )}
          </div>

          {/* Diff Legend & Stats */}
          {diffResult && (
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] font-black uppercase">
              <span className="px-2 py-1 border border-green-600 bg-green-100 dark:bg-green-950 text-green-800 dark:text-green-300">
                +{diffResult.stats.added} ADDED
              </span>
              <span className="px-2 py-1 border border-amber-500 bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300">
                ~{diffResult.stats.modified} MODIFIED
              </span>
              <span className="px-2 py-1 border border-red-600 bg-red-100 dark:bg-red-950 text-red-800 dark:text-red-300">
                -{diffResult.stats.removed} REMOVED
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Main Comparison Workspace */}
      {viewMode === "split" && diffResult && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {/* LEFT PANEL: Latest Submitted Revision */}
          <div className="border-4 border-[var(--border-black)] bg-[var(--bg-card)] flex flex-col">
            <div className="px-4 py-3 bg-[var(--text-main)] text-[var(--bg-canvas)] border-b-3 border-[var(--border-black)] flex items-center justify-between font-mono text-xs font-black uppercase">
              <span>SUBMITTED REVISION (PROPOSED)</span>
              <span className="px-2 py-0.5 bg-[var(--bg-canvas)] text-[var(--text-main)]">
                v{comparison.draftVersion}
              </span>
            </div>
            <div className="p-4 space-y-3 max-h-[650px] overflow-y-auto">
              {diffResult.items.length === 0 ? (
                <div className="p-8 text-center font-mono text-xs uppercase text-[var(--text-muted)]">
                  Submitted revision has no content blocks.
                </div>
              ) : (
                diffResult.items.map((item, idx) => renderDiffBlockLeft(item, idx))
              )}
            </div>
          </div>

          {/* RIGHT PANEL: Currently Published Version */}
          <div className="border-4 border-[var(--border-black)] bg-[var(--bg-card)] flex flex-col">
            <div className="px-4 py-3 bg-[var(--bg-muted)] text-[var(--text-main)] border-b-3 border-[var(--border-black)] flex items-center justify-between font-mono text-xs font-black uppercase">
              <span>CURRENTLY PUBLISHED VERSION (LIVE)</span>
              <span className="px-2 py-0.5 border border-[var(--border-black)] bg-[var(--bg-card)]">
                {comparison.publishedVersion !== null
                  ? `v${comparison.publishedVersion}`
                  : "NONE"}
              </span>
            </div>
            <div className="p-4 space-y-3 max-h-[650px] overflow-y-auto">
              {comparison.publishedVersion === null ? (
                <div className="border-2 border-dashed border-[var(--border-black)] p-10 text-center bg-[var(--bg-muted)] space-y-2">
                  <AlertCircle className="w-7 h-7 mx-auto text-[var(--text-muted)]" />
                  <div className="font-mono text-xs font-black uppercase text-[var(--text-main)]">
                    NO PREVIOUSLY PUBLISHED VERSION EXISTS
                  </div>
                  <p className="font-serif text-xs text-[var(--text-muted)] max-w-sm mx-auto">
                    This is an initial article submission. Approving this revision will publish v{comparison.draftVersion} to the public feed for the first time.
                  </p>
                </div>
              ) : (
                diffResult.items.map((item, idx) => renderDiffBlockRight(item, idx))
              )}
            </div>
          </div>
        </div>
      )}

      {viewMode === "unified" && diffResult && (
        <div className="border-4 border-[var(--border-black)] bg-[var(--bg-card)]">
          <div className="px-4 py-3 bg-[var(--bg-muted)] border-b-3 border-[var(--border-black)] font-mono text-xs font-black uppercase flex items-center justify-between">
            <span>
              UNIFIED VERSION DIFF ·{" "}
              {comparison.publishedVersion !== null
                ? `v${comparison.publishedVersion} (LIVE) → v${comparison.draftVersion} (SUBMITTED)`
                : `INITIAL SUBMISSION v${comparison.draftVersion}`}
            </span>
            <span>
              {comparison.hasChanges ? "CHANGES DETECTED" : "NO CONTENT DIFFERENCES"}
            </span>
          </div>
          <div className="p-5 space-y-3 max-h-[650px] overflow-y-auto">
            {diffResult.items.map((item, idx) => {
              if (item.type === "modified" && item.wordDiff && item.leftBlock) {
                return (
                  <div
                    key={`u-${idx}`}
                    className="p-3 border-l-4 border-amber-500 bg-amber-50/60 dark:bg-amber-950/20 space-y-1"
                  >
                    <span className="font-mono text-[10px] font-black uppercase text-amber-700 dark:text-amber-400">
                      ~ MODIFIED [{item.leftBlock.kind}]
                    </span>
                    <p className="font-serif text-sm leading-relaxed text-[var(--text-main)]">
                      {item.wordDiff.map((seg, sIdx) => {
                        if (seg.type === "removed") {
                          return (
                            <del
                              key={sIdx}
                              className="bg-red-200 dark:bg-red-900/70 text-red-950 dark:text-red-100 px-0.5 line-through mr-0.5"
                            >
                              {seg.value}
                            </del>
                          );
                        }
                        if (seg.type === "added") {
                          return (
                            <mark
                              key={sIdx}
                              className="bg-green-200 dark:bg-green-900/70 text-green-950 dark:text-green-100 px-0.5 font-semibold"
                            >
                              {seg.value}
                            </mark>
                          );
                        }
                        return <span key={sIdx}>{seg.value}</span>;
                      })}
                    </p>
                  </div>
                );
              }
              if (item.type === "added" && item.leftBlock) {
                return (
                  <div
                    key={`u-${idx}`}
                    className="p-3 border-l-4 border-green-600 bg-green-50/70 dark:bg-green-950/30 space-y-1"
                  >
                    <span className="font-mono text-[10px] font-black uppercase text-green-700 dark:text-green-400">
                      + ADDED [{item.leftBlock.kind}]
                    </span>
                    <p className="font-serif text-sm leading-relaxed text-[var(--text-main)] whitespace-pre-wrap">
                      {item.leftBlock.text}
                    </p>
                  </div>
                );
              }
              if (item.type === "removed" && item.rightBlock) {
                return (
                  <div
                    key={`u-${idx}`}
                    className="p-3 border-l-4 border-red-600 bg-red-50/70 dark:bg-red-950/30 space-y-1"
                  >
                    <span className="font-mono text-[10px] font-black uppercase text-red-700 dark:text-red-400">
                      - REMOVED [{item.rightBlock.kind}]
                    </span>
                    <p className="font-serif text-sm leading-relaxed text-[var(--text-main)] line-through whitespace-pre-wrap">
                      {item.rightBlock.text}
                    </p>
                  </div>
                );
              }
              if (item.leftBlock) {
                return (
                  <div
                    key={`u-${idx}`}
                    className="p-3 border-l-2 border-[var(--border-subtle)] space-y-1"
                  >
                    <span className="font-mono text-[10px] font-bold uppercase text-[var(--text-muted)]">
                      [{item.leftBlock.kind}]
                    </span>
                    <p className="font-serif text-sm leading-relaxed text-[var(--text-body)] whitespace-pre-wrap">
                      {item.leftBlock.text}
                    </p>
                  </div>
                );
              }
              return null;
            })}
          </div>
        </div>
      )}

      {viewMode === "rendered" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <div className="border-4 border-[var(--border-black)] bg-[var(--bg-card)]">
            <div className="px-4 py-3 bg-[var(--text-main)] text-[var(--bg-canvas)] border-b-3 border-[var(--border-black)] font-mono text-xs font-black uppercase flex justify-between">
              <span>SUBMITTED REVISION (RENDERED)</span>
              <span>v{comparison.draftVersion}</span>
            </div>
            <div className="p-6 max-h-[650px] overflow-y-auto">
              <TipTapRenderer content={comparison.draftContent} enableDropCap={true} />
            </div>
          </div>

          <div className="border-4 border-[var(--border-black)] bg-[var(--bg-card)]">
            <div className="px-4 py-3 bg-[var(--bg-muted)] text-[var(--text-main)] border-b-3 border-[var(--border-black)] font-mono text-xs font-black uppercase flex justify-between">
              <span>CURRENTLY PUBLISHED (RENDERED)</span>
              <span>
                {comparison.publishedVersion !== null
                  ? `v${comparison.publishedVersion}`
                  : "NONE"}
              </span>
            </div>
            <div className="p-6 max-h-[650px] overflow-y-auto">
              {comparison.publishedContent ? (
                <TipTapRenderer content={comparison.publishedContent} enableDropCap={true} />
              ) : (
                <div className="p-10 text-center font-mono text-xs uppercase text-[var(--text-muted)]">
                  No previously published version exists.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Editorial Decision Panel */}
      <section className="border-4 border-[var(--border-black)] bg-[var(--bg-card)] p-6 space-y-4">
        <div className="font-mono text-xs font-black uppercase text-[var(--text-main)]">
          EDITORIAL REVIEW DECISION
        </div>

        <div>
          <label className="block font-mono text-[11px] font-bold uppercase text-[var(--text-muted)] mb-1">
            REVIEWER FEEDBACK / REVISION NOTE (REQUIRED IF REJECTING):
          </label>
          <textarea
            rows={3}
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            placeholder="Provide constructive editorial feedback, approval notes, or required revisions..."
            className="w-full p-3 font-serif text-sm border-2 border-[var(--border-black)] bg-[var(--bg-card)] text-[var(--text-main)] focus:outline-none resize-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            disabled={isSubmittingDecision}
            onClick={() => void handleRejectRevision()}
            className="btn-broadsheet text-xs py-2.5 px-5 text-red-600 dark:text-red-400 hover:!bg-red-600 hover:!text-white cursor-pointer flex items-center gap-2 disabled:opacity-40"
          >
            <X className="w-4 h-4" />
            <span>[ ✕ REQUEST REVISION (REJECT) ]</span>
          </button>

          <button
            type="button"
            disabled={isSubmittingDecision}
            onClick={() => void handleApproveAndPublish()}
            className="btn-broadsheet btn-broadsheet-primary text-xs py-2.5 px-6 cursor-pointer flex items-center gap-2 shadow-[4px_4px_0px_var(--border-black)] disabled:opacity-40"
          >
            <Check className="w-4 h-4" />
            <span>[ ✔ APPROVE &amp; PUBLISH v{comparison.draftVersion} ]</span>
          </button>
        </div>
      </section>
    </div>
  );
}
