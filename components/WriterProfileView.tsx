"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  fetchMyAuthoredBlogs,
  fetchBlogBySlug,
} from "@/lib/blog-service";
import { Blog, BlogStatus, WriterProfile } from "@/lib/types";
import { apiClient, type WriterApplicationRecord } from "@/lib/api-client";
import { useAuth } from "@/context/AuthContext";
import EditProfileModal from "@/components/EditProfileModal";
import ReaderModal from "@/components/ReaderModal";
import LoginModal from "@/components/LoginModal";
import WriterApplicationModal from "@/components/WriterApplicationModal";
import WriterApplicationDetailModal from "@/components/WriterApplicationDetailModal";
import {
  CheckCircle,
  Check,
  X,
  Lock,
  LogIn,
  PenTool,
  Clock,
  Users,
  ArrowUp,
  ArrowDown,
  FileText,
} from "lucide-react";

type AdminUserRecord = {
  id: string;
  name: string;
  email: string;
  profileImg: string | null;
  linkedIn: string | null;
  bio: string | null;
  role: string;
  status: string;
  createdAt: string;
  updatedAt: string;
};

type ActiveWorkbenchTab =
  | BlogStatus
  | "REVIEW_QUEUE"
  | "WRITER_APPLICATIONS"
  | "MANAGE_WRITERS";

export interface ReviewQueueItem {
  id: string;
  title: string;
  slug: string;
  category: string;
  status: string;
  submittedAt: string | null;
  latestRevisionVersion?: number;
  author: { id: string; name: string };
}

interface WriterProfileViewProps {
  userId?: string;
}

export default function WriterProfileView({ userId }: WriterProfileViewProps) {
  const router = useRouter();
  const { user, isLoading, isAdmin, isReviewer, logout } = useAuth();

  const [customProfile, setCustomProfile] = useState<WriterProfile | null>(null);

  const profile = useMemo<WriterProfile>(() => {
    if (user) {
      return {
        id: user.id,
        name: user.name,
        username: user.name.toLowerCase().replace(/[^a-z0-9]+/g, "_"),
        role: user.role,
        status: user.status,
        profileImg: user.profileImg || "",
        bio: user.bio || "",
        labels: [],
        createdAt: user.createdAt || "2026-01-01T00:00:00.000Z",
      };
    }
    if (customProfile) return customProfile;
    return {
      id: userId || "",
      name: "",
      username: "",
      role: "WRITER",
      status: "ACTIVE",
      profileImg: "",
      bio: "",
      labels: [],
      createdAt: "2026-01-01T00:00:00.000Z",
    };
  }, [user, customProfile, userId]);

  const [blogs, setBlogs] = useState<Blog[]>([]);
  const [reviewQueue, setReviewQueue] = useState<ReviewQueueItem[]>([]);
  const [activeFilter, setActiveFilter] = useState<ActiveWorkbenchTab>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [sortKey, setSortKey] = useState<"modified_desc" | "modified_asc" | "title_asc">("modified_desc");
  const [isFollowing, setIsFollowing] = useState<boolean>(false);
  const [isSubscribed, setIsSubscribed] = useState<boolean>(false);
  const [bioExpanded, setBioExpanded] = useState<boolean>(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Reader writer-application state
  const [myApplications, setMyApplications] = useState<WriterApplicationRecord[]>([]);
  const [isApplyModalOpen, setIsApplyModalOpen] = useState<boolean>(false);

  // Admin writer-applications & writers management state
  const [writerApplications, setWriterApplications] = useState<WriterApplicationRecord[]>([]);
  const [appCounts, setAppCounts] = useState({ pending: 0, approved: 0, rejected: 0 });
  const [appStatusFilter, setAppStatusFilter] = useState<"ALL" | "PENDING" | "APPROVED" | "REJECTED">("PENDING");
  const [appSearchQuery, setAppSearchQuery] = useState<string>("");
  const [selectedApplication, setSelectedApplication] = useState<WriterApplicationRecord | null>(null);

  const [writers, setWriters] = useState<AdminUserRecord[]>([]);
  const [writerSearchQuery, setWriterSearchQuery] = useState<string>("");
  const [writerRoleTarget, setWriterRoleTarget] = useState<{
    user: AdminUserRecord;
    nextRole: "REVIEWER" | "READER";
  } | null>(null);
  const [isUpdatingWriterRole, setIsUpdatingWriterRole] = useState<boolean>(false);

  // Modals state
  const [isEditModalOpen, setIsEditModalOpen] = useState<boolean>(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState<boolean>(false);
  const [previewBlog, setPreviewBlog] = useState<Blog | null>(null);

  // Load author blogs from backend
  const refreshBlogs = useCallback(async () => {
    if (user) {
      try {
        const myBlogs = await fetchMyAuthoredBlogs();
        if (myBlogs && Array.isArray(myBlogs)) {
          setBlogs(myBlogs);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Could not load blogs";
        setNotice(`Failed to load manuscripts from database: ${msg}`);
      }
    }
  }, [user]);

  // Load review queue for reviewers / admins
  const refreshReviewQueue = useCallback(async () => {
    if (isReviewer || isAdmin) {
      try {
        const queue = await apiClient.reviewer.getQueue();
        if (Array.isArray(queue)) {
          setReviewQueue(queue as ReviewQueueItem[]);
        }
      } catch (err) {
        console.warn("Could not fetch review queue:", err);
      }
    }
  }, [isReviewer, isAdmin]);

  // Load reader's own writer applications
  const refreshMyApplications = useCallback(async () => {
    if (user && user.role === "READER") {
      try {
        const apps = await apiClient.writerApplications.getMine();
        if (Array.isArray(apps)) {
          setMyApplications(apps);
        }
      } catch (err) {
        console.warn("Could not fetch my writer applications:", err);
      }
    }
  }, [user]);

  // Load admin writer applications
  const refreshAdminApplications = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const res = await apiClient.admin.listWriterApplications({
        status: appStatusFilter === "ALL" ? undefined : appStatusFilter,
        search: appSearchQuery.trim() || undefined,
        limit: 50,
      });
      setWriterApplications(res.items || []);
      setAppCounts(res.counts || { pending: 0, approved: 0, rejected: 0 });
    } catch (err) {
      console.warn("Could not fetch writer applications:", err);
    }
  }, [isAdmin, appStatusFilter, appSearchQuery]);

  // Load admin list of writers
  const refreshWriters = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const res = await apiClient.admin.listUsers({
        role: "WRITER",
        search: writerSearchQuery.trim() || undefined,
        limit: 50,
      });
      setWriters(res.items || []);
    } catch (err) {
      console.warn("Could not fetch writers list:", err);
    }
  }, [isAdmin, writerSearchQuery]);

  useEffect(() => {
    let active = true;
    const loadData = async () => {
      if (user) {
        try {
          const myBlogs = await fetchMyAuthoredBlogs();
          if (active && myBlogs && Array.isArray(myBlogs)) {
            setBlogs(myBlogs);
          }
        } catch (err) {
          console.warn("Could not fetch user blogs from backend:", err);
        }
        if (user.role === "READER") {
          try {
            const apps = await apiClient.writerApplications.getMine();
            if (active && Array.isArray(apps)) {
              setMyApplications(apps);
            }
          } catch (err) {
            console.warn("Could not fetch writer applications:", err);
          }
        }
      }
      if (isReviewer || isAdmin) {
        try {
          const queue = await apiClient.reviewer.getQueue();
          if (active && Array.isArray(queue)) {
            setReviewQueue(queue as ReviewQueueItem[]);
          }
        } catch (err) {
          console.warn("Could not fetch review queue:", err);
        }
      }
    };
    loadData();
    return () => {
      active = false;
    };
  }, [user, isReviewer, isAdmin]);

  useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    apiClient.admin
      .listWriterApplications({
        status: appStatusFilter === "ALL" ? undefined : appStatusFilter,
        search: appSearchQuery.trim() || undefined,
        limit: 50,
      })
      .then((res) => {
        if (!active) return;
        setWriterApplications(res.items || []);
        setAppCounts(res.counts || { pending: 0, approved: 0, rejected: 0 });
      })
      .catch((err) => {
        console.warn("Could not fetch writer applications:", err);
      });
    return () => {
      active = false;
    };
  }, [isAdmin, appStatusFilter, appSearchQuery]);

  useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    apiClient.admin
      .listUsers({
        role: "WRITER",
        search: writerSearchQuery.trim() || undefined,
        limit: 50,
      })
      .then((res) => {
        if (!active) return;
        setWriters(res.items || []);
      })
      .catch((err) => {
        console.warn("Could not fetch writers list:", err);
      });
    return () => {
      active = false;
    };
  }, [isAdmin, writerSearchQuery]);

  // Statistics
  const stats = useMemo(() => {
    const posted = blogs.length;
    const passed = blogs.filter((b) => b.status === "PUBLISHED").length;
    const askedToChange = blogs.filter(
      (b) => b.status === "REJECT" || b.status === "REVISION_DRAFT"
    ).length;
    return { posted, passed, askedToChange };
  }, [blogs]);

  // Review queue from backend
  const combinedReviewQueue = reviewQueue;

  // Status Tab Counts
  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {
      ALL: blogs.length,
      PUBLISHED: 0,
      UNDER_REVIEW: 0,
      DRAFT: 0,
      REVISION_DRAFT: 0,
      REJECT: 0,
      ARCHIVED: 0,
      REVIEW_QUEUE: combinedReviewQueue.length,
      WRITER_APPLICATIONS: appCounts.pending,
      MANAGE_WRITERS: writers.length,
    };
    blogs.forEach((b) => {
      if (counts[b.status] !== undefined) {
        counts[b.status]++;
      }
    });
    return counts;
  }, [blogs, combinedReviewQueue, appCounts.pending, writers.length]);

  // Filtered & Sorted Blogs
  const filteredBlogs = useMemo(() => {
    if (
      activeFilter === "REVIEW_QUEUE" ||
      activeFilter === "WRITER_APPLICATIONS" ||
      activeFilter === "MANAGE_WRITERS"
    ) {
      return [];
    }

    let list = [...blogs];

    if (activeFilter !== "ALL") {
      list = list.filter((b) => b.status === activeFilter);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (b) =>
          b.title.toLowerCase().includes(q) ||
          b.category.toLowerCase().includes(q) ||
          (b.tags && b.tags.some((t) => t.toLowerCase().includes(q)))
      );
    }

    if (sortKey === "modified_desc") {
      list.sort((a, b) => new Date(b.modifiedAt).getTime() - new Date(a.modifiedAt).getTime());
    } else if (sortKey === "modified_asc") {
      list.sort((a, b) => new Date(a.modifiedAt).getTime() - new Date(b.modifiedAt).getTime());
    } else if (sortKey === "title_asc") {
      list.sort((a, b) => a.title.localeCompare(b.title));
    }

    return list;
  }, [blogs, activeFilter, searchQuery, sortKey]);

  // Blog row action handlers
  const handlePreviewBlog = async (blog: Blog) => {
    if (blog.contentJson) {
      setPreviewBlog(blog);
      return;
    }
    try {
      const editable = await apiClient.blogs.getEditable(blog.id);
      setPreviewBlog({
        ...blog,
        contentJson: editable.latestContent,
        content: JSON.stringify(editable.latestContent),
      });
    } catch {
      if (blog.status === "PUBLISHED") {
        const pub = await fetchBlogBySlug(blog.slug);
        if (pub) {
          setPreviewBlog(pub);
          return;
        }
      }
      setPreviewBlog(blog);
    }
  };

  const handleSubmitForReview = async (blog: Blog) => {
    try {
      await apiClient.blogs.submit(blog.id);
      setNotice(`Manuscript "${blog.title}" submitted to editorial review queue!`);
      await Promise.all([refreshBlogs(), refreshReviewQueue()]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "submission error";
      setNotice(`Failed to submit "${blog.title}": ${msg}`);
    }
    setTimeout(() => setNotice(null), 3500);
  };

  const handlePublish = async (blog: Blog) => {
    try {
      if (isAdmin) {
        await apiClient.admin.publishBlog(blog.id);
        setNotice(`Published "${blog.title}" live!`);
      } else {
        await apiClient.reviewer.publish(blog.id);
        setNotice(`Approved and published "${blog.title}"!`);
      }
      await Promise.all([refreshBlogs(), refreshReviewQueue()]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "publish error";
      setNotice(`Failed to publish "${blog.title}": ${msg}`);
    }
    setTimeout(() => setNotice(null), 3500);
  };

  const handleArchive = async (blog: Blog) => {
    const confirmed = window.confirm(
      `Archive "${blog.title}"?\nThis will mark the dispatch as historical read-only.`
    );
    if (!confirmed) return;

    try {
      await apiClient.blogs.archive(blog.id);
      setNotice(`Archived dispatch "${blog.title}".`);
      await refreshBlogs();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "archive error";
      setNotice(`Failed to archive "${blog.title}": ${msg}`);
    }
    setTimeout(() => setNotice(null), 3500);
  };

  const handleDelete = async (blog: Blog) => {
    const confirmed = window.confirm(
      `Delete dispatch "${blog.title}"?\nThis will remove it from the broadsheet registry.`
    );
    if (!confirmed) return;

    try {
      await apiClient.blogs.delete(blog.id);
      setNotice(`Deleted dispatch "${blog.title}".`);
      await refreshBlogs();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "delete error";
      setNotice(`Failed to delete "${blog.title}": ${msg}`);
    }
    setTimeout(() => setNotice(null), 3500);
  };

  const handleEditBlog = (blog: Blog) => {
    router.push(`/editor?id=${encodeURIComponent(blog.id)}`);
  };

  // Review Queue actions
  const handleClaimAndPublishFromQueue = async (queueItem: ReviewQueueItem) => {
    try {
      if (isAdmin) {
        try {
          await apiClient.admin.publishBlog(queueItem.id);
        } catch {
          await apiClient.reviewer.publish(queueItem.id, "Approved for broadsheet publication", queueItem.latestRevisionVersion || 1);
        }
      } else {
        try {
          await apiClient.reviewer.startReview(queueItem.id, "Starting review", queueItem.latestRevisionVersion || 1);
        } catch {}
        await apiClient.reviewer.publish(queueItem.id, "Approved for broadsheet publication", queueItem.latestRevisionVersion || 1);
      }
      setNotice(`Manuscript "${queueItem.title}" approved and published live!`);
      await Promise.all([refreshReviewQueue(), refreshBlogs()]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "publish error";
      setNotice(`Failed to publish "${queueItem.title}": ${msg}`);
    }
    setTimeout(() => setNotice(null), 3500);
  };

  const handleRejectFromQueue = async (queueItem: ReviewQueueItem) => {
    const reason = window.prompt(
      `Enter editorial feedback for rejecting "${queueItem.title}":`,
      "Please address editorial feedback and revise."
    );
    if (!reason) return;

    try {
      await apiClient.reviewer.reject(queueItem.id, reason, queueItem.latestRevisionVersion || 1);
      setNotice(`Revision requested for "${queueItem.title}".`);
      await Promise.all([refreshReviewQueue(), refreshBlogs()]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "reject error";
      setNotice(`Failed to reject "${queueItem.title}": ${msg}`);
    }
    setTimeout(() => setNotice(null), 3500);
  };

  // Admin writer role change (promote to REVIEWER or demote to READER)
  const handleConfirmWriterRoleChange = async () => {
    if (!writerRoleTarget) return;
    setIsUpdatingWriterRole(true);
    try {
      await apiClient.admin.updateUserRole(
        writerRoleTarget.user.id,
        writerRoleTarget.nextRole
      );
      setNotice(
        `${writerRoleTarget.user.name} updated to ${writerRoleTarget.nextRole}.`
      );
      setWriterRoleTarget(null);
      await refreshWriters();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "role update failed";
      setNotice(`Failed to update role: ${msg}`);
    } finally {
      setIsUpdatingWriterRole(false);
    }
    setTimeout(() => setNotice(null), 3500);
  };

  const handleQuickApplicationDecision = async (
    app: WriterApplicationRecord,
    decision: "approve" | "reject"
  ) => {
    try {
      if (decision === "approve") {
        await apiClient.admin.approveWriterApplication(app.id);
        setNotice(`${app.user.name} approved and promoted to WRITER!`);
      } else {
        const note = window.prompt(
          `Optional feedback for rejecting ${app.user.name}'s application:`,
          ""
        );
        if (note === null) return;
        await apiClient.admin.rejectWriterApplication(app.id, note || undefined);
        setNotice(`Application from ${app.user.name} rejected.`);
      }
      await Promise.all([refreshAdminApplications(), refreshWriters()]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "action failed";
      setNotice(`Failed to ${decision} application: ${msg}`);
    }
    setTimeout(() => setNotice(null), 3500);
  };

  const statusTabs: { key: ActiveWorkbenchTab; label: string }[] = [
    { key: "ALL", label: "ALL DISPATCHES" },
    { key: "PUBLISHED", label: "PUBLISHED" },
    { key: "UNDER_REVIEW", label: "IN REVIEW" },
    { key: "DRAFT", label: "DRAFTS" },
    { key: "REVISION_DRAFT", label: "REVISION DRAFTS" },
    { key: "REJECT", label: "REJECTED" },
    { key: "ARCHIVED", label: "ARCHIVED" },
  ];

  if (isReviewer || isAdmin) {
    statusTabs.push({ key: "REVIEW_QUEUE", label: "REVIEW QUEUE" });
  }

  if (isAdmin) {
    statusTabs.push({ key: "WRITER_APPLICATIONS", label: "WRITER APPLICATIONS" });
    statusTabs.push({ key: "MANAGE_WRITERS", label: "MANAGE WRITERS" });
  }

  // Not logged in gate: ask them to login first
  if (isLoading) {
    return (
      <div className="border-4 border-[var(--border-black)] bg-[var(--bg-card)] p-12 text-center">
        <div className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] animate-pulse">
          VERIFYING FELLOW SESSION &amp; CREDENTIALS...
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
            Fellow Profile Restricted
          </h1>
          <p className="font-serif text-sm sm:text-base text-[var(--text-muted)] max-w-lg mx-auto leading-relaxed">
            Access to author credentials, editorial workbench, and personal dispatch archives is restricted to registered ACES fellows. Please log in with your credentials to access your profile.
          </p>
        </div>
        <div className="pt-2 flex justify-center">
          <button
            onClick={() => setIsLoginModalOpen(true)}
            className="btn-broadsheet btn-broadsheet-primary text-xs sm:text-sm py-3 px-6 cursor-pointer flex items-center gap-2 shadow-[4px_4px_0px_var(--border-black)]"
          >
            <LogIn className="w-4 h-4" />
            <span>[ ☛ LOG IN TO ACCESS PROFILE ]</span>
          </button>
        </div>
        <LoginModal
          isOpen={isLoginModalOpen}
          onClose={() => setIsLoginModalOpen(false)}
          onSuccess={() => {
            refreshBlogs();
            refreshReviewQueue();
          }}
        />
      </div>
    );
  }

  // Get author initials for monogram avatar
  const initials = profile.name
    ? profile.name
        .split(" ")
        .map((w) => w[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : "AC";

  return (
    <div className="space-y-8">
      {/* Notice Banner */}
      {notice && (
        <div className="p-3 border-2 border-[var(--border-black)] bg-[var(--text-main)] text-[var(--bg-canvas)] font-mono text-xs font-black uppercase text-center animate-pulse">
          {notice}
        </div>
      )}

      {/* 1. Fellow Profile Card */}
      <section className="border-4 border-[var(--border-black)] bg-[var(--bg-card)] overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
          {/* Left Column: Portrait & Actions */}
          <div className="md:col-span-4 border-b-3 md:border-b-0 md:border-r-3 border-[var(--border-black)] p-6 flex flex-col items-center justify-between gap-4 bg-[var(--bg-card)]">
            <div className="flex flex-col items-center gap-3 w-full">
              {/* Halftone portrait / Monogram box */}
              <div className="relative w-36 h-36 border-2 border-[var(--border-black)] bg-[var(--bg-muted)] flex items-center justify-center overflow-hidden">
                {profile.profileImg ? (
                  <img
                    src={profile.profileImg}
                    alt={profile.name}
                    className="w-full h-full object-cover filter grayscale"
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = "none";
                    }}
                  />
                ) : (
                  <span className="font-heading text-4xl font-black text-[var(--text-main)] select-none">
                    {initials}
                  </span>
                )}
              </div>
            </div>

            {/* Direct Action Buttons */}
            <div className="w-full space-y-2 pt-2">
              <button
                onClick={() => setIsFollowing(!isFollowing)}
                className={`btn-broadsheet w-full text-xs py-2 cursor-pointer transition-colors ${
                  isFollowing ? "btn-broadsheet-primary" : ""
                }`}
              >
                {isFollowing ? "✓ FOLLOWING" : "+ FOLLOW AUTHOR"}
              </button>
              <button
                onClick={() => setIsSubscribed(!isSubscribed)}
                className={`btn-broadsheet w-full text-xs py-2 cursor-pointer transition-colors ${
                  isSubscribed ? "btn-broadsheet-primary" : ""
                }`}
              >
                {isSubscribed ? "✓ SUBSCRIBED" : "SUBSCRIBE TO DISPATCHES"}
              </button>
            </div>
          </div>

          {/* Right Column: Name & Bio */}
          <div className="md:col-span-8 flex flex-col justify-between">
            {/* Title compartment */}
            <div className="p-6 border-b-2 border-[var(--border-black)] space-y-2">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h1 className="font-heading text-3xl sm:text-5xl font-black uppercase text-[var(--text-main)] leading-none">
                    {profile.name}
                  </h1>
                  <span className="font-mono text-xs font-bold uppercase text-[var(--text-muted)] mt-1 block">
                    {user?.email || "author@aces.org"}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setIsEditModalOpen(true)}
                    className="btn-broadsheet text-xs py-1 px-3 cursor-pointer"
                    title="Edit profile credentials"
                  >
                    [ ✎ EDIT PROFILE ]
                  </button>
                  <button
                    onClick={() => logout()}
                    className="btn-broadsheet text-xs py-1 px-3 text-red-600 dark:text-red-400 hover:!bg-red-600 hover:!text-white cursor-pointer"
                  >
                    [ ⎋ LOGOUT ]
                  </button>
                </div>
              </div>

              <div className="flex items-center flex-wrap gap-2 font-mono text-xs font-bold uppercase">
                {user?.role && (
                  <span className="px-2 py-0.5 bg-[var(--text-main)] text-[var(--bg-canvas)]">
                    {user.role}
                  </span>
                )}
                <span className="px-2 py-0.5 border border-[var(--border-black)] bg-[var(--bg-muted)] text-[var(--text-main)]">
                  @{profile.username}
                </span>
              </div>
            </div>

            {/* Bio compartment */}
            <div className="p-6 space-y-3 flex-1">
              <span className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] block">
                BIOGRAPHY &amp; BEAT
              </span>
              {profile.bio ? (
                <>
                  <p
                    className={`font-serif text-sm leading-relaxed text-[var(--text-body)] ${
                      !bioExpanded ? "line-clamp-3" : ""
                    }`}
                  >
                    {profile.bio}
                  </p>
                  {profile.bio.length > 120 && (
                    <button
                      onClick={() => setBioExpanded(!bioExpanded)}
                      className="font-mono text-xs font-black underline uppercase text-[var(--text-main)] cursor-pointer"
                    >
                      {bioExpanded ? "Show less ▴" : "Read more ▾"}
                    </button>
                  )}
                </>
              ) : (
                <p className="font-serif text-xs italic text-[var(--text-muted)]">
                  No biography provided yet. Click [ ✎ EDIT PROFILE ] to add your research beat.
                </p>
              )}

              {/* Signature Row */}
              <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-[var(--text-muted)] uppercase">
                <div>
                  <span className="font-bold">AUTHOR: </span>
                  <span className="italic font-serif font-black text-[var(--text-main)]">
                    {profile.name} {user?.role ? `(${user.role})` : ""}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 1b. Reader CTA: Contribute to ACES Blogs */}
      {user.role === "READER" && (() => {
        const latestApp = myApplications[0] ?? null;
        const isPending = latestApp?.status === "PENDING";
        const isRejected = latestApp?.status === "REJECTED";
        return (
          <section className="border-4 border-[var(--border-black)] bg-[var(--bg-card)] p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-5 shadow-[6px_6px_0px_var(--border-black)]">
            <div className="space-y-2 max-w-2xl">
              <div className="flex items-center gap-2 font-mono text-xs font-black uppercase">
                <span className="px-2 py-0.5 bg-[var(--text-main)] text-[var(--bg-canvas)]">
                  READER PROGRAM
                </span>
                {isPending && (
                  <span className="px-2 py-0.5 border border-[var(--border-black)] bg-amber-200 text-amber-900 dark:bg-amber-900 dark:text-amber-100 inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    APPLICATION UNDER REVIEW
                  </span>
                )}
                {isRejected && (
                  <span className="px-2 py-0.5 border border-[var(--border-black)] bg-red-200 text-red-900 dark:bg-red-900 dark:text-red-100">
                    PREVIOUS APPLICATION REJECTED
                  </span>
                )}
              </div>
              <h2 className="font-heading text-2xl sm:text-3xl font-black uppercase text-[var(--text-main)] leading-none">
                Contribute to ACES Blogs
              </h2>
              {isPending ? (
                <p className="font-serif text-sm text-[var(--text-body)] leading-relaxed">
                  Your application to become a <strong>WRITER</strong> was submitted on{" "}
                  <strong>{new Date(latestApp.createdAt).toLocaleDateString()}</strong> for topics:{" "}
                  <span className="font-mono text-xs font-bold">{latestApp.topics}</span>. An admin will review it shortly.
                </p>
              ) : (
                <p className="font-serif text-sm text-[var(--text-body)] leading-relaxed">
                  Want to publish technical dispatches, systems breakdowns, or engineering research on the ACES Gazette? Submit a short application to get promoted to the <strong>WRITER</strong> role.
                </p>
              )}
              {isRejected && latestApp.adminNote && (
                <div className="p-2.5 border-2 border-[var(--border-black)] bg-[var(--bg-muted)] font-serif text-xs text-[var(--text-body)]">
                  <span className="font-mono text-[10px] font-black uppercase block mb-0.5 text-[var(--text-muted)]">
                    ADMIN FEEDBACK:
                  </span>
                  {latestApp.adminNote}
                </div>
              )}
            </div>
            <div className="flex-shrink-0">
              {isPending ? (
                <button
                  type="button"
                  disabled
                  className="btn-broadsheet text-xs py-3 px-5 opacity-60 cursor-not-allowed flex items-center gap-2"
                >
                  <Clock className="w-4 h-4" />
                  <span>[ APPLICATION PENDING ]</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsApplyModalOpen(true)}
                  className="btn-broadsheet btn-broadsheet-primary text-xs py-3 px-5 cursor-pointer flex items-center gap-2 shadow-[3px_3px_0px_var(--border-black)]"
                >
                  <PenTool className="w-4 h-4" />
                  <span>
                    {isRejected
                      ? "[ ✎ RE-APPLY TO CONTRIBUTE ]"
                      : "[ ✎ CONTRIBUTE TO ACES BLOGS ]"}
                  </span>
                </button>
              )}
            </div>
          </section>
        );
      })()}

      {/* 2. Editorial Metrics */}
      <section className="border-3 border-[var(--border-black)] bg-[var(--bg-card)] p-5 space-y-4">
        <h2 className="font-heading text-xl sm:text-2xl font-black uppercase tracking-wider text-[var(--text-main)] border-b-2 border-[var(--border-black)] pb-2">
          Editorial Ledger
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="border-2 border-[var(--border-black)] p-4 bg-[var(--bg-muted)] flex flex-col justify-between">
            <div className="font-mono text-xs font-black uppercase text-[var(--text-muted)]">
              ■ ALL DISPATCHES
            </div>
            <div className="pt-4">
              <span className="font-heading text-5xl font-black text-[var(--text-main)] leading-none">
                {stats.posted}
              </span>
              <div className="font-mono text-xs uppercase font-bold text-[var(--text-muted)] mt-1">
                Manuscripts Authored
              </div>
            </div>
          </div>

          <div className="border-2 border-[var(--border-black)] p-4 bg-[var(--bg-muted)] flex flex-col justify-between">
            <div className="font-mono text-xs font-black uppercase text-[var(--text-muted)]">
              ▲ PUBLISHED
            </div>
            <div className="pt-4">
              <span className="font-heading text-5xl font-black text-[var(--text-main)] leading-none">
                {stats.passed}
              </span>
              <div className="font-mono text-xs uppercase font-bold text-[var(--text-muted)] mt-1">
                Published Live
              </div>
            </div>
          </div>

          <div className="border-2 border-[var(--border-black)] p-4 bg-[var(--bg-muted)] flex flex-col justify-between">
            <div className="font-mono text-xs font-black uppercase text-[var(--text-muted)]">
              ◆ UNDER REVISION
            </div>
            <div className="pt-4">
              <span className="font-heading text-5xl font-black text-[var(--text-main)] leading-none">
                {stats.askedToChange}
              </span>
              <div className="font-mono text-xs uppercase font-bold text-[var(--text-muted)] mt-1">
                Revisions In Progress
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Stories & Editorial Pipeline (Workbench) */}
      <section className="border-4 border-[var(--border-black)] bg-[var(--bg-card)] p-6 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b-3 border-[var(--border-black)] pb-4">
          <div>
            <h2 className="font-heading text-3xl font-black uppercase text-[var(--text-main)] leading-none">
              Stories &amp; Editorial Pipeline
            </h2>
            <span className="font-mono text-xs font-bold uppercase text-[var(--text-muted)] mt-1 block">
              {activeFilter === "REVIEW_QUEUE"
                ? `REVIEW QUEUE · ${combinedReviewQueue.length} MANUSCRIPTS AWAITING REVIEW`
                : activeFilter === "WRITER_APPLICATIONS"
                  ? `ADMIN DESK · ${appCounts.pending} PENDING WRITER APPLICATIONS`
                  : activeFilter === "MANAGE_WRITERS"
                    ? `ADMIN DESK · ${writers.length} ACTIVE WRITERS`
                    : `AUTHOR WORKBENCH · ${filteredBlogs.length} DISPATCHES`}
            </span>
          </div>

          {/* Search, Sort, Write Action */}
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="FILTER TITLES OR TAGS..."
              className="h-9 px-3 bg-[var(--bg-card)] border-2 border-[var(--border-black)] font-mono text-xs font-bold uppercase text-[var(--text-main)] focus:outline-none min-w-[200px]"
            />

            <select
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as "modified_desc" | "modified_asc" | "title_asc")}
              className="h-9 px-2 bg-[var(--bg-card)] border-2 border-[var(--border-black)] font-mono text-xs font-bold uppercase text-[var(--text-main)] focus:outline-none cursor-pointer"
            >
              <option value="modified_desc">RECENTLY MODIFIED</option>
              <option value="modified_asc">OLDEST DISPATCH</option>
              <option value="title_asc">TITLE (A → Z)</option>
            </select>

            <Link
              href="/editor"
              className="btn-broadsheet btn-broadsheet-primary h-9 flex items-center gap-1.5 cursor-pointer"
            >
              <span>➔</span>
              <span>WRITE BLOG</span>
            </Link>
          </div>
        </div>

        {/* Segmented Status Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto pb-2 scrollbar-none border-b-2 border-[var(--border-black)]">
          {statusTabs.map((tab) => {
            const isActive = activeFilter === tab.key;
            const count = statusCounts[tab.key] || 0;
            return (
              <button
                key={tab.key}
                onClick={() => setActiveFilter(tab.key)}
                className={`px-3 py-1.5 font-mono text-xs font-black uppercase whitespace-nowrap border-2 border-[var(--border-black)] flex items-center gap-2 transition-colors cursor-pointer ${
                  isActive
                    ? "bg-[var(--text-main)] text-[var(--bg-canvas)]"
                    : "bg-[var(--bg-card)] text-[var(--text-main)] hover:bg-[var(--bg-subtle)]"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 font-mono font-bold ${
                    isActive
                      ? "bg-[var(--bg-canvas)] text-[var(--text-main)]"
                      : "bg-[var(--bg-muted)] text-[var(--text-main)] border border-[var(--border-black)]"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Active Tab: WRITER APPLICATIONS (ADMIN) */}
        {activeFilter === "WRITER_APPLICATIONS" && isAdmin ? (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 flex-wrap font-mono text-[11px] font-black uppercase">
                {(["PENDING", "APPROVED", "REJECTED", "ALL"] as const).map((statusKey) => {
                  const isSelected = appStatusFilter === statusKey;
                  const badgeCount =
                    statusKey === "PENDING"
                      ? appCounts.pending
                      : statusKey === "APPROVED"
                        ? appCounts.approved
                        : statusKey === "REJECTED"
                          ? appCounts.rejected
                          : appCounts.pending + appCounts.approved + appCounts.rejected;
                  return (
                    <button
                      key={statusKey}
                      type="button"
                      onClick={() => setAppStatusFilter(statusKey)}
                      className={`px-2.5 py-1 border-2 border-[var(--border-black)] cursor-pointer transition-colors ${
                        isSelected
                          ? "bg-[var(--text-main)] text-[var(--bg-canvas)]"
                          : "bg-[var(--bg-card)] text-[var(--text-main)] hover:bg-[var(--bg-muted)]"
                      }`}
                    >
                      {statusKey} ({badgeCount})
                    </button>
                  );
                })}
              </div>
              <input
                type="text"
                value={appSearchQuery}
                onChange={(e) => setAppSearchQuery(e.target.value)}
                placeholder="SEARCH NAME, EMAIL, TOPICS..."
                className="h-9 px-3 bg-[var(--bg-card)] border-2 border-[var(--border-black)] font-mono text-xs font-bold uppercase text-[var(--text-main)] focus:outline-none min-w-[220px]"
              />
            </div>

            {writerApplications.length === 0 ? (
              <div className="border-2 border-dashed border-[var(--border-black)] p-12 text-center bg-[var(--bg-muted)] space-y-2 font-mono text-xs uppercase">
                <FileText className="w-8 h-8 mx-auto text-[var(--text-muted)]" />
                <div className="font-bold text-base">No Writer Applications Found</div>
                <p className="text-[var(--text-muted)] font-serif lowercase">
                  no applications match the current status filter or search query.
                </p>
              </div>
            ) : (
              writerApplications.map((app) => (
                <div
                  key={app.id}
                  className="border-3 border-[var(--border-black)] bg-[var(--bg-card)] p-4 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 hover:shadow-[4px_4px_0px_var(--border-black)] transition-all"
                >
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap font-mono text-xs font-bold uppercase">
                      <span
                        className={`px-2 py-0.5 border border-[var(--border-black)] text-[10px] font-black ${
                          app.status === "APPROVED"
                            ? "bg-green-200 text-green-900 dark:bg-green-900 dark:text-green-100"
                            : app.status === "REJECTED"
                              ? "bg-red-200 text-red-900 dark:bg-red-900 dark:text-red-100"
                              : "bg-amber-200 text-amber-900 dark:bg-amber-900 dark:text-amber-100"
                        }`}
                      >
                        {app.status}
                      </span>
                      <span className="text-[var(--text-muted)]">
                        {app.user.email}
                      </span>
                      <span className="text-[var(--text-muted)]">
                        • APPLIED {new Date(app.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <h3 className="font-heading text-xl font-black uppercase text-[var(--text-main)]">
                      {app.user.name}
                    </h3>
                    <div className="font-mono text-xs font-bold text-[var(--text-main)]">
                      TOPICS: <span className="text-[var(--text-muted)]">{app.topics}</span>
                    </div>
                    <p className="font-serif text-xs text-[var(--text-muted)] line-clamp-2">
                      {app.motivation}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => setSelectedApplication(app)}
                      className="btn-broadsheet text-xs py-1.5 px-3 cursor-pointer"
                    >
                      [ ☛ INSPECT ]
                    </button>
                    {app.status === "PENDING" && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleQuickApplicationDecision(app, "approve")}
                          className="btn-broadsheet btn-broadsheet-primary text-xs py-1.5 px-3 cursor-pointer flex items-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>[ ✔ APPROVE ]</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleQuickApplicationDecision(app, "reject")}
                          className="btn-broadsheet text-xs py-1.5 px-3 text-red-600 dark:text-red-400 hover:!bg-red-600 hover:!text-white cursor-pointer flex items-center gap-1"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>[ ✕ REJECT ]</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        ) : activeFilter === "MANAGE_WRITERS" && isAdmin ? (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="font-mono text-xs font-bold uppercase text-[var(--text-muted)]">
                PROMOTE WRITERS TO <span className="text-[var(--text-main)]">REVIEWER</span> OR DEMOTE TO{" "}
                <span className="text-[var(--text-main)]">READER</span>
              </div>
              <input
                type="text"
                value={writerSearchQuery}
                onChange={(e) => setWriterSearchQuery(e.target.value)}
                placeholder="SEARCH WRITER NAME OR EMAIL..."
                className="h-9 px-3 bg-[var(--bg-card)] border-2 border-[var(--border-black)] font-mono text-xs font-bold uppercase text-[var(--text-main)] focus:outline-none min-w-[240px]"
              />
            </div>

            {writers.length === 0 ? (
              <div className="border-2 border-dashed border-[var(--border-black)] p-12 text-center bg-[var(--bg-muted)] space-y-2 font-mono text-xs uppercase">
                <Users className="w-8 h-8 mx-auto text-[var(--text-muted)]" />
                <div className="font-bold text-base">No Writers Found</div>
                <p className="text-[var(--text-muted)] font-serif lowercase">
                  no users currently hold the writer role matching your search.
                </p>
              </div>
            ) : (
              writers.map((w) => {
                const wInitials = w.name
                  ? w.name
                      .split(" ")
                      .map((p) => p[0])
                      .join("")
                      .slice(0, 2)
                      .toUpperCase()
                  : "AC";
                return (
                  <div
                    key={w.id}
                    className="border-3 border-[var(--border-black)] bg-[var(--bg-card)] p-4 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 hover:shadow-[4px_4px_0px_var(--border-black)] transition-all"
                  >
                    <div className="flex items-center gap-4 min-w-0 flex-1">
                      <div className="w-12 h-12 border-2 border-[var(--border-black)] bg-[var(--bg-muted)] flex items-center justify-center overflow-hidden flex-shrink-0">
                        {w.profileImg ? (
                          <img
                            src={w.profileImg}
                            alt={w.name}
                            className="w-full h-full object-cover filter grayscale"
                          />
                        ) : (
                          <span className="font-heading text-lg font-black text-[var(--text-main)]">
                            {wInitials}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-heading text-xl font-black uppercase text-[var(--text-main)] truncate">
                            {w.name}
                          </h3>
                          <span className="px-2 py-0.5 bg-[var(--text-main)] text-[var(--bg-canvas)] font-mono text-[10px] font-black uppercase">
                            {w.role}
                          </span>
                          <span className="px-1.5 py-0.5 border border-[var(--border-black)] bg-[var(--bg-muted)] font-mono text-[10px] font-bold uppercase text-[var(--text-muted)]">
                            {w.status}
                          </span>
                        </div>
                        <div className="font-mono text-xs text-[var(--text-muted)] truncate">
                          {w.email} • JOINED {new Date(w.createdAt).toLocaleDateString()}
                        </div>
                        {w.bio && (
                          <p className="font-serif text-xs text-[var(--text-body)] line-clamp-1 mt-0.5">
                            {w.bio}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap flex-shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setWriterRoleTarget({ user: w, nextRole: "REVIEWER" })
                        }
                        className="btn-broadsheet btn-broadsheet-primary text-xs py-1.5 px-3 cursor-pointer flex items-center gap-1.5"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                        <span>[ ▲ PROMOTE TO REVIEWER ]</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setWriterRoleTarget({ user: w, nextRole: "READER" })
                        }
                        className="btn-broadsheet text-xs py-1.5 px-3 text-red-600 dark:text-red-400 hover:!bg-red-600 hover:!text-white cursor-pointer flex items-center gap-1.5"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                        <span>[ ▼ DEMOTE TO READER ]</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : activeFilter === "REVIEW_QUEUE" ? (
          <div className="space-y-4">
            {combinedReviewQueue.length === 0 ? (
              <div className="border-2 border-dashed border-[var(--border-black)] p-12 text-center bg-[var(--bg-muted)] space-y-2 font-mono text-xs uppercase">
                <CheckCircle className="w-8 h-8 mx-auto text-green-700" />
                <div className="font-bold text-base">Review Queue Is Clear</div>
                <p className="text-[var(--text-muted)] font-serif lowercase">
                  all student manuscripts have been peer reviewed.
                </p>
              </div>
            ) : (
              combinedReviewQueue.map((item) => (
                <div
                  key={item.id}
                  className="border-3 border-[var(--border-black)] bg-[var(--bg-card)] p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 hover:shadow-[4px_4px_0px_var(--border-black)] transition-all"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase">
                      <span className="snappy-status-pill under_review">
                        UNDER REVIEW
                      </span>
                      <span className="text-[var(--text-main)] font-black">
                        [{item.category}]
                      </span>
                      <span className="text-[var(--text-muted)]">
                        • BY {item.author?.name?.toUpperCase() || "CONTRIBUTOR"}
                      </span>
                      {item.submittedAt && (
                        <span className="text-[var(--text-muted)]">
                          • SUBMITTED {new Date(item.submittedAt).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                    <h3 className="font-heading text-xl font-black uppercase text-[var(--text-main)]">
                      {item.title}
                    </h3>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap flex-shrink-0">
                    <Link
                      href={`/review/${encodeURIComponent(item.id)}`}
                      className="btn-broadsheet text-xs py-1.5 px-3 cursor-pointer"
                    >
                      [ ☛ INSPECT DRAFT ]
                    </Link>
                    <button
                      onClick={() => handleClaimAndPublishFromQueue(item)}
                      className="btn-broadsheet btn-broadsheet-primary text-xs py-1.5 px-3 cursor-pointer flex items-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>[ ✔ APPROVE &amp; PUBLISH ]</span>
                    </button>
                    <button
                      onClick={() => handleRejectFromQueue(item)}
                      className="btn-broadsheet text-xs py-1.5 px-3 text-red-600 dark:text-red-400 hover:!bg-red-600 hover:!text-white cursor-pointer flex items-center gap-1"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>[ ✕ REQUEST REVISION ]</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        ) : (
          /* Active Tab: Stories Ledger Rows */
          <>
            {filteredBlogs.length === 0 ? (
              <div className="border-2 border-dashed border-[var(--border-black)] p-8 text-center bg-[var(--bg-muted)] space-y-2 font-mono text-xs uppercase">
                <div className="font-bold">No Dispatches in Current Tab &amp; Filter</div>
                <Link href="/editor" className="btn-broadsheet mt-2 inline-block cursor-pointer">
                  ➔ COMPOSE DISPATCH
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredBlogs.map((blog) => {
                  const statusKey = blog.status.toLowerCase();
                  const statusLabel = blog.status.replace(/_/g, " ");

                  return (
                    <div
                      key={blog.id}
                      className="border-3 border-[var(--border-black)] bg-[var(--bg-card)] p-4 flex flex-col md:flex-row items-stretch gap-4 hover:shadow-[4px_4px_0px_var(--border-black)] transition-all"
                    >
                      {/* Thumbnail */}
                      <div className="w-full md:w-36 h-28 border-2 border-[var(--border-black)] bg-[var(--bg-muted)] overflow-hidden flex-shrink-0 relative flex items-center justify-center">
                        {blog.thumbnail ? (
                          <img
                            src={blog.thumbnail}
                            alt={blog.title}
                            className="w-full h-full object-cover filter grayscale"
                            onError={(e) => {
                              (e.target as HTMLElement).style.display = "none";
                            }}
                          />
                        ) : (
                          <span className="font-mono text-xs font-bold text-[var(--text-muted)] uppercase">
                            [{blog.category}]
                          </span>
                        )}
                      </div>

                      {/* Information Details */}
                      <div className="flex-1 space-y-1.5 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center flex-wrap gap-2 font-mono text-xs font-bold uppercase mb-1">
                            <span className={`snappy-status-pill ${statusKey}`}>
                              {statusLabel}
                            </span>
                            <span className="text-[var(--text-main)] font-black">
                              [{blog.category}]
                            </span>
                            <span className="text-[var(--text-muted)]">
                              • {blog.readTime.toUpperCase()}
                            </span>
                            <span className="text-[var(--text-muted)]">
                              • UPDATED {new Date(blog.modifiedAt).toLocaleDateString()}
                            </span>
                          </div>

                          <button
                            onClick={() => void handlePreviewBlog(blog)}
                            className="font-heading text-xl sm:text-2xl font-black uppercase text-left hover:underline text-[var(--text-main)] block cursor-pointer"
                          >
                            {blog.title}
                          </button>

                          {blog.excerpt && (
                            <p className="font-serif text-xs text-[var(--text-muted)] line-clamp-2 mt-1">
                              {blog.excerpt}
                            </p>
                          )}

                          {/* Editorial review indicators */}
                          {blog.status === "UNDER_REVIEW" && (
                            <div className="mt-2 p-1.5 border border-dashed border-[var(--border-black)] bg-[var(--bg-muted)] font-mono text-[11px] font-bold uppercase text-[var(--text-main)]">
                              ARTICLE CURRENTLY UNDER EDITORIAL REVIEW
                            </div>
                          )}
                          {blog.status === "REJECT" && blog.rejectionReason && (
                            <div className="mt-2 p-2 border-2 border-[var(--border-black)] bg-[var(--bg-muted)] space-y-1">
                              <div className="font-mono text-[10px] font-black uppercase text-[var(--text-main)]">
                                EDITORIAL REVISION FEEDBACK:
                              </div>
                              <div className="font-serif text-xs text-[var(--text-body)]">
                                {blog.rejectionReason}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Actions Cell */}
                      <div className="flex md:flex-col items-center justify-center gap-2 flex-shrink-0 pt-2 md:pt-0 border-t md:border-t-0 md:border-l-2 border-[var(--border-black)] md:pl-4">
                        <button
                          onClick={() => void handlePreviewBlog(blog)}
                          className="btn-broadsheet text-xs py-1 px-3 w-full cursor-pointer"
                        >
                          [ ☛ PREVIEW ]
                        </button>

                        <button
                          onClick={() => handleEditBlog(blog)}
                          disabled={blog.status === "UNDER_REVIEW"}
                          className="btn-broadsheet text-xs py-1 px-3 w-full disabled:opacity-40 cursor-pointer"
                          title={blog.status === "UNDER_REVIEW" ? "Under Review - Locked" : "Edit blog"}
                        >
                          [ ✂ EDIT ]
                        </button>

                        {(blog.status === "DRAFT" || blog.status === "REVISION_DRAFT" || blog.status === "REJECT") && (
                          <button
                            onClick={() => handleSubmitForReview(blog)}
                            className="btn-broadsheet btn-broadsheet-primary text-xs py-1 px-3 w-full cursor-pointer"
                            title="Submit manuscript to editorial review queue"
                          >
                            [ ✈ SUBMIT REVIEW ]
                          </button>
                        )}

                        {blog.status !== "PUBLISHED" && isAdmin && (
                          <button
                            onClick={() => handlePublish(blog)}
                            className="btn-broadsheet btn-broadsheet-primary text-xs py-1 px-3 w-full cursor-pointer"
                          >
                            [ ✈ PUBLISH ]
                          </button>
                        )}

                        {blog.status !== "ARCHIVED" && (
                          <button
                            onClick={() => handleArchive(blog)}
                            className="btn-broadsheet text-xs py-1 px-3 w-full cursor-pointer"
                          >
                            [ ⌧ ARCHIVE ]
                          </button>
                        )}

                        <button
                          onClick={() => handleDelete(blog)}
                          className="btn-broadsheet text-xs py-1 px-3 w-full text-red-600 dark:text-red-400 hover:!bg-red-600 hover:!text-white cursor-pointer"
                        >
                          [ ⎚ DELETE ]
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </section>

      {/* Modals */}
      <EditProfileModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        profile={profile}
        onSave={(updated) => {
          setCustomProfile(updated);
          setNotice("Author credentials saved to database!");
          setTimeout(() => setNotice(null), 3500);
        }}
      />

      <ReaderModal
        isOpen={!!previewBlog}
        onClose={() => setPreviewBlog(null)}
        blog={previewBlog}
      />

      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
        onSuccess={() => {
          refreshBlogs();
          refreshReviewQueue();
          refreshMyApplications();
          refreshAdminApplications();
          refreshWriters();
        }}
      />

      {/* Reader: Contribute to ACES Blogs Application Modal */}
      <WriterApplicationModal
        isOpen={isApplyModalOpen}
        onClose={() => setIsApplyModalOpen(false)}
        onSubmitted={(created) => {
          setMyApplications((prev) => [created, ...prev]);
          setNotice("Application submitted to Admin for review!");
          setTimeout(() => setNotice(null), 3500);
        }}
      />

      {/* Admin: Inspect Writer Application Modal */}
      <WriterApplicationDetailModal
        application={selectedApplication}
        onClose={() => setSelectedApplication(null)}
        onUpdated={(updated, action) => {
          setNotice(
            action === "APPROVED"
              ? `${updated.user.name} approved and promoted to WRITER!`
              : `Application from ${updated.user.name} rejected.`
          );
          setTimeout(() => setNotice(null), 3500);
          void refreshAdminApplications();
          void refreshWriters();
        }}
      />

      {/* Admin: Confirm Writer Role Change Modal */}
      {writerRoleTarget && (
        <div
          className="snappy-modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isUpdatingWriterRole) {
              setWriterRoleTarget(null);
            }
          }}
        >
          <div className="snappy-modal-pane" style={{ maxWidth: "480px" }}>
            <div className="snappy-modal-head">
              <span className="snappy-modal-title">
                {writerRoleTarget.nextRole === "REVIEWER"
                  ? "PROMOTE WRITER TO REVIEWER"
                  : "DEMOTE WRITER TO READER"}
              </span>
              <button
                type="button"
                disabled={isUpdatingWriterRole}
                onClick={() => setWriterRoleTarget(null)}
                className="font-mono text-sm font-black px-2 py-1 border-2 border-[var(--border-black)] bg-[var(--bg-card)] text-[var(--text-main)] hover:bg-[var(--text-main)] hover:text-[var(--bg-canvas)] cursor-pointer"
              >
                [ ✕ ]
              </button>
            </div>
            <div className="snappy-modal-content space-y-4">
              <p className="font-serif text-sm text-[var(--text-body)] leading-relaxed">
                Are you sure you want to change{" "}
                <strong className="text-[var(--text-main)]">
                  {writerRoleTarget.user.name}
                </strong>{" "}
                ({writerRoleTarget.user.email}) from{" "}
                <span className="font-mono text-xs font-black px-1.5 py-0.5 bg-[var(--bg-muted)] border border-[var(--border-black)]">
                  WRITER
                </span>{" "}
                to{" "}
                <span className="font-mono text-xs font-black px-1.5 py-0.5 bg-[var(--text-main)] text-[var(--bg-canvas)]">
                  {writerRoleTarget.nextRole}
                </span>
                ?
              </p>
              <p className="font-mono text-[11px] text-[var(--text-muted)] uppercase">
                This action will be recorded in the role change audit log.
              </p>
              <div className="pt-3 flex justify-end gap-3 border-t-2 border-[var(--border-black)]">
                <button
                  type="button"
                  disabled={isUpdatingWriterRole}
                  onClick={() => setWriterRoleTarget(null)}
                  className="btn-broadsheet cursor-pointer"
                >
                  [ ✕ CANCEL ]
                </button>
                <button
                  type="button"
                  disabled={isUpdatingWriterRole}
                  onClick={() => void handleConfirmWriterRoleChange()}
                  className={`btn-broadsheet cursor-pointer ${
                    writerRoleTarget.nextRole === "REVIEWER"
                      ? "btn-broadsheet-primary"
                      : "text-red-600 dark:text-red-400 hover:!bg-red-600 hover:!text-white"
                  }`}
                >
                  {isUpdatingWriterRole
                    ? "UPDATING..."
                    : writerRoleTarget.nextRole === "REVIEWER"
                      ? "[ ▲ CONFIRM PROMOTION ]"
                      : "[ ▼ CONFIRM DEMOTION ]"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
