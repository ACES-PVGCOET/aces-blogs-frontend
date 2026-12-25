"use client";

import React, { useState } from "react";
import { apiClient, type WriterApplicationRecord } from "@/lib/api-client";
import { Check, X, ExternalLink, ShieldAlert } from "lucide-react";

interface WriterApplicationDetailModalProps {
  application: WriterApplicationRecord | null;
  onClose: () => void;
  onUpdated: (updated: WriterApplicationRecord, action: "APPROVED" | "REJECTED") => void;
}

export default function WriterApplicationDetailModal({
  application,
  onClose,
  onUpdated,
}: WriterApplicationDetailModalProps) {
  if (!application) return null;

  return (
    <WriterApplicationDetailContent
      key={application.id}
      application={application}
      onClose={onClose}
      onUpdated={onUpdated}
    />
  );
}

function WriterApplicationDetailContent({
  application,
  onClose,
  onUpdated,
}: {
  application: WriterApplicationRecord;
  onClose: () => void;
  onUpdated: (updated: WriterApplicationRecord, action: "APPROVED" | "REJECTED") => void;
}) {
  const [adminNote, setAdminNote] = useState(application.adminNote || "");
  const [loading, setLoading] = useState<"approve" | "reject" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const initials = application.user.name
    ? application.user.name
        .split(" ")
        .map((w) => w[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : "AC";

  const handleAction = async (action: "approve" | "reject") => {
    setError(null);
    setLoading(action);
    try {
      const updated =
        action === "approve"
          ? await apiClient.admin.approveWriterApplication(
              application.id,
              adminNote
            )
          : await apiClient.admin.rejectWriterApplication(
              application.id,
              adminNote
            );
      onUpdated(updated, action === "approve" ? "APPROVED" : "REJECTED");
      onClose();
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : `Failed to ${action} application.`;
      setError(msg);
    } finally {
      setLoading(null);
    }
  };

  const isPending = application.status === "PENDING";

  return (
    <div
      className="snappy-modal-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="snappy-modal-pane" style={{ maxWidth: "660px" }}>
        <div className="snappy-modal-head">
          <span className="snappy-modal-title">INSPECT WRITER APPLICATION</span>
          <button
            type="button"
            onClick={onClose}
            className="font-mono text-sm font-black px-2 py-1 border-2 border-[var(--border-black)] bg-[var(--bg-card)] text-[var(--text-main)] hover:bg-[var(--text-main)] hover:text-[var(--bg-canvas)] cursor-pointer"
          >
            [ ✕ ]
          </button>
        </div>

        <div className="snappy-modal-content space-y-5">
          {error && (
            <div className="border-2 border-red-600 bg-red-100 dark:bg-red-950 dark:border-red-500 p-3 font-mono text-xs font-bold text-red-900 dark:text-red-200 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Applicant Card */}
          <div className="flex items-center gap-4 p-4 border-2 border-[var(--border-black)] bg-[var(--bg-muted)]">
            <div className="w-16 h-16 border-2 border-[var(--border-black)] bg-[var(--bg-card)] overflow-hidden flex-shrink-0 flex items-center justify-center">
              {application.user.profileImg ? (
                <img
                  src={application.user.profileImg}
                  alt={application.user.name}
                  className="w-full h-full object-cover filter grayscale"
                />
              ) : (
                <span className="font-heading text-xl font-black text-[var(--text-main)]">
                  {initials}
                </span>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-heading text-2xl font-black uppercase text-[var(--text-main)] truncate">
                  {application.user.name}
                </h3>
                <span className="px-2 py-0.5 bg-[var(--text-main)] text-[var(--bg-canvas)] font-mono text-[10px] font-black uppercase">
                  {application.user.role}
                </span>
                <span
                  className={`px-2 py-0.5 border border-[var(--border-black)] font-mono text-[10px] font-black uppercase ${
                    application.status === "APPROVED"
                      ? "bg-green-200 text-green-900 dark:bg-green-900 dark:text-green-100"
                      : application.status === "REJECTED"
                        ? "bg-red-200 text-red-900 dark:bg-red-900 dark:text-red-100"
                        : "bg-amber-200 text-amber-900 dark:bg-amber-900 dark:text-amber-100"
                  }`}
                >
                  {application.status}
                </span>
              </div>
              <div className="font-mono text-xs text-[var(--text-muted)] truncate mt-0.5">
                {application.user.email}
              </div>
              <div className="font-mono text-[10px] text-[var(--text-muted)] uppercase mt-1">
                JOINED {new Date(application.user.createdAt).toLocaleDateString()} · APPLIED{" "}
                {new Date(application.createdAt).toLocaleString()}
              </div>
            </div>
          </div>

          {/* Applicant Bio if present */}
          {application.user.bio && (
            <div className="space-y-1">
              <div className="font-mono text-xs font-black uppercase text-[var(--text-muted)]">
                Applicant Bio:
              </div>
              <p className="font-serif text-sm text-[var(--text-body)] border-l-4 border-[var(--border-black)] pl-3">
                {application.user.bio}
              </p>
            </div>
          )}

          {/* Topics */}
          <div className="space-y-1">
            <div className="font-mono text-xs font-black uppercase text-[var(--text-muted)]">
              Proposed Topics / Domains:
            </div>
            <div className="p-2.5 border-2 border-[var(--border-black)] bg-[var(--bg-card)] font-mono text-xs font-bold text-[var(--text-main)]">
              {application.topics}
            </div>
          </div>

          {/* Motivation */}
          <div className="space-y-1">
            <div className="font-mono text-xs font-black uppercase text-[var(--text-muted)]">
              Motivation Statement:
            </div>
            <div className="p-3 border-2 border-[var(--border-black)] bg-[var(--bg-card)] font-serif text-sm text-[var(--text-body)] whitespace-pre-wrap leading-relaxed">
              {application.motivation}
            </div>
          </div>

          {/* Sample URL */}
          {application.sampleUrl && (
            <div className="space-y-1">
              <div className="font-mono text-xs font-black uppercase text-[var(--text-muted)]">
                Portfolio / Sample Work:
              </div>
              <a
                href={application.sampleUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-mono text-xs font-bold underline text-[var(--text-main)] hover:opacity-70 break-all"
              >
                <ExternalLink className="w-3.5 h-3.5 flex-shrink-0" />
                <span>{application.sampleUrl}</span>
              </a>
            </div>
          )}

          {/* Admin Note */}
          {isPending ? (
            <div className="space-y-1 pt-2 border-t-2 border-[var(--border-black)]">
              <label className="block font-mono text-xs font-black uppercase text-[var(--text-main)]">
                Admin Review Note (Optional):
              </label>
              <textarea
                rows={3}
                maxLength={500}
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                placeholder="Add a welcome note or feedback explaining your decision..."
                className="w-full p-2.5 font-serif text-sm border-2 border-[var(--border-black)] bg-[var(--bg-card)] text-[var(--text-main)] focus:outline-none resize-none"
              />
            </div>
          ) : (
            <div className="space-y-1 pt-2 border-t-2 border-[var(--border-black)]">
              <div className="font-mono text-xs font-black uppercase text-[var(--text-muted)]">
                Reviewed By {application.reviewedBy?.name || "Admin"}{" "}
                {application.reviewedAt
                  ? `on ${new Date(application.reviewedAt).toLocaleString()}`
                  : ""}
              </div>
              {application.adminNote && (
                <p className="font-serif text-sm text-[var(--text-body)] p-2.5 border-2 border-[var(--border-black)] bg-[var(--bg-muted)]">
                  {application.adminNote}
                </p>
              )}
            </div>
          )}

          {/* Actions */}
          <div className="pt-4 flex flex-wrap justify-end gap-3 border-t-2 border-[var(--border-black)]">
            <button
              type="button"
              onClick={onClose}
              className="btn-broadsheet cursor-pointer"
            >
              [ CLOSE ]
            </button>
            {isPending && (
              <>
                <button
                  type="button"
                  disabled={loading !== null}
                  onClick={() => void handleAction("reject")}
                  className="btn-broadsheet cursor-pointer text-red-600 dark:text-red-400 hover:!bg-red-600 hover:!text-white flex items-center gap-1.5"
                >
                  <X className="w-4 h-4" />
                  <span>
                    {loading === "reject" ? "REJECTING..." : "[ ✕ REJECT ]"}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={loading !== null}
                  onClick={() => void handleAction("approve")}
                  className="btn-broadsheet btn-broadsheet-primary cursor-pointer flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>
                    {loading === "approve"
                      ? "APPROVING..."
                      : "[ ✔ APPROVE & PROMOTE TO WRITER ]"}
                  </span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
