"use client";

import React, { useState, useRef, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Blog } from "@/lib/types";
import { apiClient } from "@/lib/api-client";
import { useAuth } from "@/context/AuthContext";
import LoginModal from "@/components/LoginModal";
import { ImageIcon, Loader2, Lock, LogIn, AlertTriangle, Check, X } from "lucide-react";
import type { JSONContent } from "@tiptap/react";
import TipTapEditor from "@/components/editor/TipTapEditor";
import TipTapPreview from "@/components/editor/TipTapPreview";
import TipTapJsonViewer from "@/components/editor/TipTapJsonViewer";
import { EMPTY_DISPATCH_JSON } from "@/lib/tiptap-utils";

function isValidHttpUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

function extractTextFromTipTap(node: unknown): string {
  if (!node || typeof node !== "object") return "";
  const record = node as Record<string, unknown>;
  if (record.type === "text" && typeof record.text === "string") {
    return record.text;
  }
  if (Array.isArray(record.content)) {
    return record.content.map(extractTextFromTipTap).filter(Boolean).join(" ");
  }
  return "";
}

function isTipTapEmpty(doc: unknown): boolean {
  return extractTextFromTipTap(doc).trim().length === 0;
}

function EditorContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get("id");
  const { user, isLoading: authLoading, isWriter, isReviewer, isAdmin } = useAuth();

  const [createdBlogId, setCreatedBlogId] = useState<string | null>(null);
  const blogId = createdBlogId || editId;
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [tags, setTags] = useState("");
  const [readTime, setReadTime] = useState("5 min read");
  const [thumbnail, setThumbnail] = useState("");
  const [isUploadingThumbnail, setIsUploadingThumbnail] = useState(false);
  const [excerpt, setExcerpt] = useState("");
  const [status, setStatus] = useState<Blog["status"]>("DRAFT");
  const [reviewNote, setReviewNote] = useState<string | null>(null);
  const [latestRevisionVersion, setLatestRevisionVersion] = useState<number>(1);
  const [latestPublishedVersion, setLatestPublishedVersion] = useState<number | null>(null);

  const [isReviewInspectMode, setIsReviewInspectMode] = useState(false);
  const [loadingBlog, setLoadingBlog] = useState<boolean>(Boolean(editId));
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);

  const [activeTab, setActiveTab] = useState<"edit" | "preview" | "split" | "json">("split");
  const [message, setMessage] = useState<{ text: string; isError?: boolean } | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // TipTap Content State
  const [contentJson, setContentJson] = useState<JSONContent>(EMPTY_DISPATCH_JSON);
  const [contentText, setContentText] = useState<string>("");
  const [editorMountKey, setEditorMountKey] = useState<string>("new");
  const initialContentRef = useRef<string>(JSON.stringify(EMPTY_DISPATCH_JSON));

  const thumbnailInputRef = useRef<HTMLInputElement>(null);

  // Load existing blog from DB when editId is present
  useEffect(() => {
    if (!editId || authLoading || !user) {
      return;
    }

    let active = true;

    async function loadFromBackend(id: string) {
      setLoadingBlog(true);
      setLoadError(null);
      try {
        const editable = await apiClient.blogs.getEditable(id);
        if (!active) return;

        setTitle(editable.title || "");
        setCategory(editable.category || "");
        setTags(Array.isArray(editable.tags) ? editable.tags.join(", ") : "");
        setThumbnail(editable.thumbnailUrl || "");
        setExcerpt(editable.excerpt || "");
        setStatus((editable.status as Blog["status"]) || "DRAFT");
        setReviewNote(editable.reviewNote || null);
        setLatestRevisionVersion(editable.latestRevisionVersion || 1);
        setLatestPublishedVersion(editable.latestPublishedVersion ?? null);
        setIsReviewInspectMode(false);

        const rawLatest = editable.latestContent as JSONContent | undefined;
        const rawPublished = editable.publishedContent as JSONContent | null | undefined;
        const loadedJson =
          rawLatest && (!isTipTapEmpty(rawLatest) || !rawPublished || isTipTapEmpty(rawPublished))
            ? rawLatest
            : rawPublished || EMPTY_DISPATCH_JSON;

        const extractedText = extractTextFromTipTap(loadedJson);
        const words = extractedText.split(/\s+/).filter(Boolean).length;
        setReadTime(`${Math.max(1, Math.ceil(words / 200))} min read`);
        setContentText(extractedText);
        setContentJson(loadedJson);
        setEditorMountKey(`${id}-v${editable.latestRevisionVersion || 1}`);
        initialContentRef.current = JSON.stringify(loadedJson);
      } catch (authorErr) {
        // Fallback 1: Admin viewing/editing any blog
        if (isAdmin) {
          try {
            const adminBlog = await apiClient.admin.getBlog(id);
            if (!active) return;

            setTitle(adminBlog.title || "");
            setCategory(adminBlog.category || "");
            setTags(Array.isArray(adminBlog.tags) ? adminBlog.tags.join(", ") : "");
            setThumbnail(adminBlog.thumbnailUrl || "");
            setExcerpt(adminBlog.excerpt || "");
            setStatus((adminBlog.status as Blog["status"]) || "DRAFT");
            setReviewNote(adminBlog.reviewNote || null);
            setLatestRevisionVersion(adminBlog.latestRevisionVersion || 1);
            setLatestPublishedVersion(adminBlog.latestPublishedVersion ?? null);
            setIsReviewInspectMode(false);

            const loadedJson = (adminBlog.content as JSONContent) || EMPTY_DISPATCH_JSON;
            const extractedText = extractTextFromTipTap(loadedJson);
            const words = extractedText.split(/\s+/).filter(Boolean).length;
            setReadTime(`${Math.max(1, Math.ceil(words / 200))} min read`);
            setContentText(extractedText);
            setContentJson(loadedJson);
            setEditorMountKey(`${id}-admin-v${adminBlog.latestRevisionVersion || 1}`);
            initialContentRef.current = JSON.stringify(loadedJson);
            return;
          } catch {
            // Continue to reviewer fallback
          }
        }

        // Fallback 2: Reviewer inspecting a submitted manuscript
        if (isReviewer) {
          try {
            const [comparison, queue] = await Promise.all([
              apiClient.reviewer.getComparison(id),
              apiClient.reviewer.getQueue(),
            ]);
            if (!active) return;

            const queueItem = queue.find((q) => q.id === id);
            setTitle(queueItem?.title || comparison.title || "Manuscript Under Review");
            setCategory(queueItem?.category || "General");
            setTags("");
            setThumbnail("");
            setExcerpt(queueItem?.excerpt || "");
            setStatus((queueItem?.status as Blog["status"]) || "UNDER_REVIEW");
            setLatestRevisionVersion(comparison.draftVersion || 1);
            setLatestPublishedVersion(comparison.publishedVersion ?? null);
            setIsReviewInspectMode(true);
            setActiveTab("preview");

            const loadedJson = (comparison.draftContent as JSONContent) || EMPTY_DISPATCH_JSON;
            const extractedText = extractTextFromTipTap(loadedJson);
            const words = extractedText.split(/\s+/).filter(Boolean).length;
            setReadTime(`${Math.max(1, Math.ceil(words / 200))} min read`);
            setContentText(extractedText);
            setContentJson(loadedJson);
            setEditorMountKey(`${id}-review-v${comparison.draftVersion || 1}`);
            initialContentRef.current = JSON.stringify(loadedJson);
            return;
          } catch {
            // Fall through to error
          }
        }

        if (!active) return;
        const msg =
          authorErr instanceof Error
            ? authorErr.message
            : "Could not load manuscript from database.";
        setLoadError(msg);
      } finally {
        if (active) setLoadingBlog(false);
      }
    }

    loadFromBackend(editId);
    return () => {
      active = false;
    };
  }, [editId, authLoading, user, isAdmin, isReviewer]);

  const handleEditorChange = (json: JSONContent, text: string) => {
    setContentJson(json);
    setContentText(text);

    const words = text.split(/\s+/).filter(Boolean).length;
    const minutes = Math.max(1, Math.ceil(words / 200));
    setReadTime(`${minutes} min read`);
  };

  const handleThumbnailUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setMessage({ text: "Image exceeds 5MB limit.", isError: true });
      return;
    }

    setIsUploadingThumbnail(true);
    setMessage(null);
    try {
      const res = await apiClient.uploads.image(file);
      if (res?.url) {
        setThumbnail(res.url);
        setMessage({ text: "Thumbnail uploaded successfully." });
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "Upload failed";
      setMessage({
        text: `Thumbnail upload failed (${errMsg}). You can paste an https:// image URL instead.`,
        isError: true,
      });
    } finally {
      setIsUploadingThumbnail(false);
      if (thumbnailInputRef.current) thumbnailInputRef.current.value = "";
    }
  };

  const isLockedForAuthor =
    !isReviewInspectMode && (status === "UNDER_REVIEW" || status === "ARCHIVED" || status === "DELETED" as string);

  const isMetadataLocked = Boolean(blogId && latestPublishedVersion !== null);

  const handleSave = async (action: "DRAFT" | "UNDER_REVIEW" | "PUBLISHED") => {
    if (!title.trim()) {
      setMessage({ text: "Please provide a title for the manuscript.", isError: true });
      return;
    }

    const trimmedThumb = thumbnail.trim();
    if (trimmedThumb && !isValidHttpUrl(trimmedThumb)) {
      setMessage({
        text: "Thumbnail URL must be a valid http:// or https:// URL.",
        isError: true,
      });
      return;
    }

    if (action === "PUBLISHED" && !isAdmin) {
      setMessage({
        text: "Only administrators can publish directly. Submitting for review instead.",
        isError: true,
      });
      return;
    }

    const tagArray = tags
      .split(",")
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);

    const slugBase = title
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)+/g, "");

    setIsSaving(true);
    setMessage(null);

    try {
      let currentId = blogId;
      let currentStatus: string = status;
      let currentVersion = latestRevisionVersion;

      if (!currentId) {
        // Create new blog in DB
        const created = await apiClient.blogs.create({
          title: title.trim(),
          slug: `${slugBase || "dispatch"}-${Date.now()}`,
          category: category.trim() || "General",
          tags: tagArray.length > 0 ? tagArray : ["engineering"],
          excerpt: excerpt.trim() || `${title.trim()} — Technical dispatch.`,
          thumbnailUrl: trimmedThumb || undefined,
          content: contentJson as Record<string, unknown>,
          submitForReview: action === "UNDER_REVIEW",
        });

        currentId = created.id;
        currentStatus = created.status;
        currentVersion = created.latestRevisionVersion;
        setCreatedBlogId(created.id);
        setStatus(created.status as Blog["status"]);
        setLatestRevisionVersion(created.latestRevisionVersion);
        initialContentRef.current = JSON.stringify(contentJson);

        if (action === "PUBLISHED" && isAdmin) {
          await apiClient.admin.publishBlog(created.id);
          currentStatus = "PUBLISHED";
          setStatus("PUBLISHED");
        }
      } else {
        // Existing blog in DB
        if (!isMetadataLocked) {
          await apiClient.blogs.updateMeta(currentId, {
            title: title.trim(),
            category: category.trim() || "General",
            tags: tagArray.length > 0 ? tagArray : ["engineering"],
            excerpt: excerpt.trim() || `${title.trim()} — Technical dispatch.`,
            thumbnailUrl: trimmedThumb || null,
          });
        }

        const contentChanged = JSON.stringify(contentJson) !== initialContentRef.current;
        if (contentChanged || action === "DRAFT") {
          const saved = await apiClient.blogs.saveContent(currentId, {
            content: contentJson as Record<string, unknown>,
            expectedVersion: currentVersion,
          });
          currentVersion = saved.latestRevisionVersion;
          currentStatus = saved.status;
          setLatestRevisionVersion(saved.latestRevisionVersion);
          setStatus(saved.status as Blog["status"]);
          initialContentRef.current = JSON.stringify(contentJson);
        }

        if (action === "UNDER_REVIEW" && currentStatus !== "UNDER_REVIEW") {
          const submitted = await apiClient.blogs.submit(currentId);
          currentStatus = submitted.status;
          setStatus(submitted.status as Blog["status"]);
        } else if (action === "PUBLISHED" && isAdmin && currentStatus !== "PUBLISHED") {
          await apiClient.admin.publishBlog(currentId);
          currentStatus = "PUBLISHED";
          setStatus("PUBLISHED");
        }
      }

      if (currentStatus === "PUBLISHED") {
        setMessage({ text: "Manuscript published live to the ACES Gazette!" });
      } else if (currentStatus === "UNDER_REVIEW") {
        setMessage({ text: "Manuscript saved to DB and submitted to ACES Editorial Committee for review!" });
      } else if (currentStatus === "REVISION_DRAFT") {
        setMessage({ text: `Revision draft (v${currentVersion}) saved to DB! Live published version remains untouched.` });
      } else {
        setMessage({ text: `Draft (v${currentVersion}) saved to database!` });
      }

      setTimeout(() => router.push("/profile"), 1200);
    } catch (error) {
      setMessage({
        text: error instanceof Error ? `Save failed: ${error.message}` : "Save failed. Please try again.",
        isError: true,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleReviewerApprove = async () => {
    if (!blogId) return;
    setIsSaving(true);
    setMessage(null);
    try {
      if (isAdmin) {
        try {
          await apiClient.admin.publishBlog(blogId);
        } catch {
          await apiClient.reviewer.publish(blogId, "Approved for broadsheet publication", latestRevisionVersion);
        }
      } else {
        try {
          await apiClient.reviewer.startReview(blogId, "Starting editorial review", latestRevisionVersion);
        } catch {
          // May already be claimed
        }
        await apiClient.reviewer.publish(blogId, "Approved for broadsheet publication", latestRevisionVersion);
      }
      setStatus("PUBLISHED");
      setMessage({ text: "Manuscript approved and published live!" });
      setTimeout(() => router.push("/profile"), 1200);
    } catch (err) {
      setMessage({
        text: err instanceof Error ? `Publish failed: ${err.message}` : "Could not approve manuscript.",
        isError: true,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleReviewerReject = async () => {
    if (!blogId) return;
    const reason = window.prompt(
      `Enter editorial feedback for rejecting "${title}":`,
      "Please address editorial feedback and revise."
    );
    if (!reason) return;

    setIsSaving(true);
    setMessage(null);
    try {
      await apiClient.reviewer.reject(blogId, reason, latestRevisionVersion);
      setStatus("REJECT");
      setMessage({ text: "Revision requested. Author has been notified." });
      setTimeout(() => router.push("/profile"), 1200);
    } catch (err) {
      setMessage({
        text: err instanceof Error ? `Reject failed: ${err.message}` : "Could not reject manuscript.",
        isError: true,
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Auth / Role Gates
  if (authLoading || loadingBlog) {
    return (
      <div className="border-4 border-[var(--border-black)] bg-[var(--bg-card)] p-12 text-center">
        <div className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] animate-pulse">
          {authLoading ? "VERIFYING FELLOW CREDENTIALS..." : "LOADING MANUSCRIPT FROM DATABASE..."}
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="border-4 border-[var(--border-black)] bg-[var(--bg-card)] p-8 sm:p-12 text-center space-y-6 shadow-[8px_8px_0px_var(--border-black)]">
        <div className="inline-flex items-center gap-2 px-3 py-1 bg-[var(--text-main)] text-[var(--bg-canvas)] font-mono text-xs font-black uppercase">
          <Lock className="w-3.5 h-3.5" />
          <span>AUTHENTICATION REQUIRED</span>
        </div>
        <div className="space-y-2">
          <h1 className="font-heading text-3xl sm:text-5xl font-black uppercase text-[var(--text-main)]">
            Author Login Required
          </h1>
          <p className="font-serif text-sm sm:text-base text-[var(--text-muted)] max-w-lg mx-auto leading-relaxed">
            Manuscripts are persisted directly to the ACES editorial database. Please log in with your fellow credentials to compose or edit dispatches.
          </p>
        </div>
        <div className="pt-2 flex justify-center">
          <button
            onClick={() => setIsLoginModalOpen(true)}
            className="btn-broadsheet btn-broadsheet-primary text-xs sm:text-sm py-3 px-6 cursor-pointer flex items-center gap-2 shadow-[4px_4px_0px_var(--border-black)]"
          >
            <LogIn className="w-4 h-4" />
            <span>[ ☛ LOG IN TO WRITE ]</span>
          </button>
        </div>
        <LoginModal isOpen={isLoginModalOpen} onClose={() => setIsLoginModalOpen(false)} />
      </div>
    );
  }

  if (!isWriter && !(editId && isReviewer)) {
    return (
      <div className="border-4 border-[var(--border-black)] bg-[var(--bg-card)] p-8 sm:p-12 text-center space-y-4">
        <div className="inline-flex items-center gap-2 px-3 py-1 bg-[var(--text-main)] text-[var(--bg-canvas)] font-mono text-xs font-black uppercase">
          <Lock className="w-3.5 h-3.5" />
          <span>WRITER PRIVILEGES REQUIRED</span>
        </div>
        <h1 className="font-heading text-2xl sm:text-4xl font-black uppercase text-[var(--text-main)]">
          Role: {user.role}
        </h1>
        <p className="font-serif text-sm text-[var(--text-muted)] max-w-lg mx-auto">
          Your account currently has <strong>{user.role}</strong> access. Only approved Writers and Administrators can create or edit manuscripts.
        </p>
        <Link href="/feed" className="btn-broadsheet inline-block mt-2">
          ← RETURN TO GLOBAL FEED
        </Link>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="border-4 border-[var(--border-black)] bg-[var(--bg-card)] p-8 text-center space-y-4">
        <div className="font-mono text-xs font-black uppercase text-red-600 dark:text-red-400">
          FAILED TO LOAD MANUSCRIPT FROM DATABASE
        </div>
        <p className="font-serif text-sm text-[var(--text-muted)]">{loadError}</p>
        <Link href="/profile" className="btn-broadsheet inline-block">
          ← RETURN TO WRITER DESK
        </Link>
      </div>
    );
  }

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
            <span>RETURN TO WRITER DESK</span>
          </Link>
          <span className="text-[var(--text-muted)]">•</span>
          <span className="font-black text-[var(--text-main)]">
            {blogId ? `MANUSCRIPT #${blogId.slice(0, 8)} (v${latestRevisionVersion})` : "NEW TECHNICAL DISPATCH"}
          </span>
          <span className={`snappy-status-pill ${status.toLowerCase()}`}>
            {status.replace(/_/g, " ")}
          </span>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          {isReviewInspectMode ? (
            <>
              <button
                type="button"
                onClick={() => void handleReviewerApprove()}
                disabled={isSaving}
                className="btn-broadsheet btn-broadsheet-primary text-xs py-1.5 px-3 cursor-pointer flex items-center gap-1"
              >
                <Check className="w-3.5 h-3.5" />
                <span>[ ✔ APPROVE &amp; PUBLISH ]</span>
              </button>
              <button
                type="button"
                onClick={() => void handleReviewerReject()}
                disabled={isSaving}
                className="btn-broadsheet text-xs py-1.5 px-3 text-red-600 dark:text-red-400 hover:!bg-red-600 hover:!text-white cursor-pointer flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" />
                <span>[ ✕ REQUEST REVISION ]</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => void handleSave("DRAFT")}
                disabled={isSaving || isLockedForAuthor}
                className="btn-broadsheet text-xs py-1.5 px-3 cursor-pointer disabled:opacity-40"
              >
                {status === "PUBLISHED" ? "[ 💾 SAVE REVISION DRAFT ]" : "[ 💾 SAVE AS DRAFT ]"}
              </button>
              <button
                type="button"
                onClick={() => void handleSave("UNDER_REVIEW")}
                disabled={isSaving || isLockedForAuthor}
                className="btn-broadsheet btn-broadsheet-primary text-xs py-1.5 px-3 cursor-pointer disabled:opacity-40"
              >
                [ ➔ SUBMIT FOR REVIEW ]
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => void handleSave("PUBLISHED")}
                  disabled={isSaving}
                  className="btn-broadsheet btn-broadsheet-primary text-xs py-1.5 px-3 cursor-pointer disabled:opacity-40"
                >
                  [ ✈ PUBLISH NOW ]
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Lifecycle Notices */}
      {isLockedForAuthor && (
        <div className="p-3 border-2 border-[var(--border-black)] bg-[var(--bg-muted)] font-mono text-xs font-bold uppercase flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          <span>
            THIS MANUSCRIPT IS CURRENTLY {status.replace(/_/g, " ")} AND LOCKED FOR AUTHOR EDITS.
          </span>
        </div>
      )}

      {!isReviewInspectMode && status === "PUBLISHED" && (
        <div className="p-3 border-2 border-[var(--border-black)] bg-[var(--bg-muted)] font-mono text-xs font-bold uppercase">
          VERSION INTEGRITY: THIS ARTICLE IS LIVE (v{latestPublishedVersion}). SAVING CHANGES CREATES A NEW REVISION DRAFT WITHOUT AFFECTING THE PUBLISHED VERSION UNTIL APPROVED.
        </div>
      )}

      {status === "REJECT" && reviewNote && (
        <div className="p-3 border-2 border-red-600 bg-red-50 dark:bg-red-950/40 font-mono text-xs space-y-1">
          <div className="font-black uppercase text-red-700 dark:text-red-400">
            EDITORIAL REVISION FEEDBACK:
          </div>
          <div className="font-serif text-sm text-[var(--text-main)]">{reviewNote}</div>
        </div>
      )}

      {/* Status Banner */}
      {message && (
        <div
          className={`p-3 border-2 font-mono text-xs font-black uppercase text-center ${
            message.isError
              ? "border-red-600 bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200"
              : "border-[var(--border-black)] bg-[var(--text-main)] text-[var(--bg-canvas)]"
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Main Metadata Form */}
      <div className="border-4 border-[var(--border-black)] bg-[var(--bg-card)] p-6 space-y-5">
        <div>
          <label className="block font-mono text-xs font-bold uppercase mb-1 text-[var(--text-muted)]">
            MANUSCRIPT HEADLINE:
          </label>
          <input
            type="text"
            required
            disabled={isReviewInspectMode || isLockedForAuthor || isMetadataLocked}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="E.G. HIGH-THROUGHPUT ZERO-COPY KERNEL TRACING..."
            className="w-full h-14 px-4 font-heading text-2xl sm:text-3xl font-black uppercase border-3 border-[var(--border-black)] bg-[var(--bg-card)] text-[var(--text-main)] focus:outline-none disabled:opacity-60"
          />
        </div>

        {/* Row 2: Category, Tags, Read Time */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 font-mono text-xs">
          <div>
            <label className="block font-bold uppercase mb-1 text-[var(--text-muted)]">
              RESEARCH BEAT / CATEGORY:
            </label>
            <input
              type="text"
              required
              disabled={isReviewInspectMode || isLockedForAuthor || isMetadataLocked}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="e.g. Distributed Systems, Linux Kernel..."
              className="w-full h-10 px-3 border-2 border-[var(--border-black)] bg-[var(--bg-card)] font-bold uppercase text-[var(--text-main)] focus:outline-none disabled:opacity-60"
            />
          </div>

          <div>
            <label className="block font-bold uppercase mb-1 text-[var(--text-muted)]">
              TAGS (COMMA SEPARATED):
            </label>
            <input
              type="text"
              disabled={isReviewInspectMode || isLockedForAuthor || isMetadataLocked}
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="eBPF, Kernel, Observability"
              className="w-full h-10 px-3 border-2 border-[var(--border-black)] bg-[var(--bg-card)] font-bold text-[var(--text-main)] focus:outline-none disabled:opacity-60"
            />
          </div>

          <div>
            <label className="block font-bold uppercase mb-1 text-[var(--text-muted)]">
              ESTIMATED READ TIME:
            </label>
            <input
              type="text"
              value={readTime}
              onChange={(e) => setReadTime(e.target.value)}
              placeholder="5 min read"
              className="w-full h-10 px-3 border-2 border-[var(--border-black)] bg-[var(--bg-card)] font-bold uppercase text-[var(--text-main)] focus:outline-none"
            />
          </div>
        </div>

        {/* Row 3: Thumbnail & Lifecycle Status */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 font-mono text-xs">
          <div>
            <label className="block font-bold uppercase mb-1 text-[var(--text-muted)]">
              FIGURE / THUMBNAIL IMAGE (UPLOAD OR HTTPS URL):
            </label>
            <input
              type="file"
              ref={thumbnailInputRef}
              accept="image/*"
              onChange={handleThumbnailUpload}
              className="hidden"
            />
            <div className="flex items-center gap-2">
              <input
                type="url"
                disabled={isReviewInspectMode || isLockedForAuthor || isMetadataLocked}
                value={thumbnail}
                onChange={(e) => setThumbnail(e.target.value)}
                placeholder="https://..."
                className="flex-1 h-12 px-3 border-2 border-[var(--border-black)] bg-[var(--bg-card)] font-mono text-xs text-[var(--text-main)] focus:outline-none disabled:opacity-60"
              />
              <button
                type="button"
                disabled={isUploadingThumbnail || isReviewInspectMode || isLockedForAuthor || isMetadataLocked}
                onClick={() => thumbnailInputRef.current?.click()}
                className="h-12 px-3 border-2 border-[var(--border-black)] bg-[var(--bg-muted)] hover:bg-[var(--text-main)] hover:text-[var(--bg-canvas)] font-mono text-xs font-bold uppercase flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                {isUploadingThumbnail ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ImageIcon className="w-4 h-4" />
                )}
                <span>UPLOAD</span>
              </button>
              {thumbnail && !isReviewInspectMode && !isLockedForAuthor && !isMetadataLocked && (
                <button
                  type="button"
                  onClick={() => setThumbnail("")}
                  className="h-12 px-2.5 border-2 border-red-500 text-red-600 dark:text-red-400 bg-[var(--bg-muted)] text-[10px] font-bold uppercase hover:bg-red-600 hover:text-white cursor-pointer"
                >
                  CLEAR
                </button>
              )}
            </div>
          </div>

          <div>
            <label className="block font-bold uppercase mb-1 text-[var(--text-muted)]">
              EDITORIAL LIFECYCLE STATUS:
            </label>
            <div className="w-full h-12 px-3 border-2 border-[var(--border-black)] bg-[var(--bg-muted)] font-bold uppercase text-[var(--text-main)] flex items-center justify-between">
              <span>{status.replace(/_/g, " ")}</span>
              <span className="text-[10px] text-[var(--text-muted)]">
                REV v{latestRevisionVersion}
                {latestPublishedVersion ? ` · LIVE v${latestPublishedVersion}` : ""}
              </span>
            </div>
          </div>
        </div>

        {/* Abstract */}
        <div>
          <label className="block font-mono text-xs font-bold uppercase mb-1 text-[var(--text-muted)]">
            MANUSCRIPT ABSTRACT / EXCERPT:
          </label>
          <textarea
            rows={2}
            disabled={isReviewInspectMode || isLockedForAuthor || isMetadataLocked}
            value={excerpt}
            onChange={(e) => setExcerpt(e.target.value)}
            placeholder="Brief technical summary and problem statement..."
            className="w-full p-3 font-serif text-sm border-2 border-[var(--border-black)] bg-[var(--bg-card)] text-[var(--text-main)] focus:outline-none resize-none disabled:opacity-60"
          />
        </div>
      </div>

      {/* View Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b-2 border-[var(--border-black)] pb-2 font-mono text-xs">
        <div className="flex items-center gap-2">
          <span className="font-bold uppercase text-[var(--text-muted)]">EDITOR ENGINE:</span>
          <span className="px-2 py-0.5 bg-[var(--text-main)] text-[var(--bg-canvas)] font-black text-[11px]">
            TIPTAP PROSE WYSIWYG
          </span>
        </div>

        {/* Tab view modes */}
        <div className="flex items-center border border-[var(--border-black)]">
          {!isReviewInspectMode && (
            <>
              <button
                type="button"
                onClick={() => setActiveTab("edit")}
                className={`px-3 py-1 font-mono text-xs font-black uppercase cursor-pointer ${
                  activeTab === "edit"
                    ? "bg-[var(--text-main)] text-[var(--bg-canvas)]"
                    : "bg-[var(--bg-card)] text-[var(--text-main)]"
                }`}
              >
                COMPOSER
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("split")}
                className={`px-3 py-1 font-mono text-xs font-black uppercase hidden md:inline-block cursor-pointer ${
                  activeTab === "split"
                    ? "bg-[var(--text-main)] text-[var(--bg-canvas)]"
                    : "bg-[var(--bg-card)] text-[var(--text-main)]"
                }`}
              >
                SPLIT PROOF
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setActiveTab("preview")}
            className={`px-3 py-1 font-mono text-xs font-black uppercase cursor-pointer ${
              activeTab === "preview"
                ? "bg-[var(--text-main)] text-[var(--bg-canvas)]"
                : "bg-[var(--bg-card)] text-[var(--text-main)]"
            }`}
          >
            LIVE PROOF
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("json")}
            className={`px-3 py-1 font-mono text-xs font-black uppercase cursor-pointer ${
              activeTab === "json"
                ? "bg-[var(--text-main)] text-[var(--bg-canvas)]"
                : "bg-[var(--bg-card)] text-[var(--text-main)]"
            }`}
          >
            JSON DOC
          </button>
        </div>
      </div>

      {/* Main TipTap Editing / Preview Canvas */}
      {!isReviewInspectMode && activeTab === "edit" && (
        <TipTapEditor
          key={editorMountKey}
          initialContent={contentJson}
          onChange={handleEditorChange}
        />
      )}

      {!isReviewInspectMode && activeTab === "split" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <div className="flex flex-col">
            <div className="font-mono text-xs font-black uppercase text-[var(--text-muted)] mb-2 flex items-center justify-between">
              <span>WYSIWYG TIPTAP COMPOSER</span>
              <span>LIVE EDIT</span>
            </div>
            <TipTapEditor
              key={editorMountKey}
              initialContent={contentJson}
              onChange={handleEditorChange}
            />
          </div>

          <div className="flex flex-col">
            <div className="font-mono text-xs font-black uppercase text-[var(--text-muted)] mb-2 flex items-center justify-between">
              <span>LIVE BROADSHEET PROOF PREVIEW</span>
              <span>SYNCHRONIZED</span>
            </div>
            <div className="max-h-[850px] overflow-y-auto">
              <TipTapPreview
                title={title}
                category={category}
                readTime={readTime}
                thumbnail={thumbnail}
                excerpt={excerpt}
                tags={tags.split(",").map((t) => t.trim()).filter(Boolean)}
                status={status}
                contentJson={contentJson}
                rawContent={contentText}
              />
            </div>
          </div>
        </div>
      )}

      {activeTab === "preview" && (
        <TipTapPreview
          title={title}
          category={category}
          readTime={readTime}
          thumbnail={thumbnail}
          excerpt={excerpt}
          tags={tags.split(",").map((t) => t.trim()).filter(Boolean)}
          status={status}
          contentJson={contentJson}
          rawContent={contentText}
        />
      )}

      {activeTab === "json" && (
        <TipTapJsonViewer
          jsonDoc={contentJson}
          blogTitle={title}
        />
      )}
    </div>
  );
}

export default function EditorPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center font-mono text-sm uppercase">
          LOADING DEDICATED BROADSHEET EDITOR...
        </div>
      }
    >
      <EditorContent />
    </Suspense>
  );
}
