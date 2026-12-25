"use client";

import React, { useState } from "react";
import { apiClient, type WriterApplicationRecord } from "@/lib/api-client";
import { Send, ShieldAlert } from "lucide-react";

interface WriterApplicationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmitted: (application: WriterApplicationRecord) => void;
}

export default function WriterApplicationModal({
  isOpen,
  onClose,
  onSubmitted,
}: WriterApplicationModalProps) {
  if (!isOpen) return null;

  return (
    <WriterApplicationModalContent onClose={onClose} onSubmitted={onSubmitted} />
  );
}

function WriterApplicationModalContent({
  onClose,
  onSubmitted,
}: Omit<WriterApplicationModalProps, "isOpen">) {
  const [topics, setTopics] = useState("");
  const [motivation, setMotivation] = useState("");
  const [sampleUrl, setSampleUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (topics.trim().length < 2) {
      setError("Please list at least one topic you want to write about.");
      return;
    }

    if (motivation.trim().length < 10) {
      setError("Motivation must be at least 10 characters.");
      return;
    }

    const trimmedUrl = sampleUrl.trim();
    if (trimmedUrl && !/^https?:\/\//i.test(trimmedUrl)) {
      setError("Sample URL must start with http:// or https://");
      return;
    }

    setSubmitting(true);
    try {
      const created = await apiClient.writerApplications.submit({
        topics: topics.trim(),
        motivation: motivation.trim(),
        sampleUrl: trimmedUrl || undefined,
      });
      onSubmitted(created);
      onClose();
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Failed to submit writer application.";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="snappy-modal-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="snappy-modal-pane" style={{ maxWidth: "600px" }}>
        <div className="snappy-modal-head">
          <span className="snappy-modal-title">CONTRIBUTE TO ACES BLOGS</span>
          <button
            type="button"
            onClick={onClose}
            className="font-mono text-sm font-black px-2 py-1 border-2 border-[var(--border-black)] bg-[var(--bg-card)] text-[var(--text-main)] hover:bg-[var(--text-main)] hover:text-[var(--bg-canvas)] cursor-pointer"
          >
            [ ✕ ]
          </button>
        </div>

        <form onSubmit={handleSubmit} className="snappy-modal-content space-y-4">
          <p className="font-serif text-sm text-[var(--text-muted)] leading-relaxed">
            Submit an application to join the ACES editorial roster as a{" "}
            <strong className="text-[var(--text-main)]">WRITER</strong>. An
            administrator will inspect your details and promote your account
            once approved.
          </p>

          {error && (
            <div className="border-2 border-red-600 bg-red-100 dark:bg-red-950 dark:border-red-500 p-3 font-mono text-xs font-bold text-red-900 dark:text-red-200 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block font-mono text-xs font-bold uppercase mb-1 text-[var(--text-main)]">
              Topics / Domains You Want to Cover: *
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={300}
              value={topics}
              onChange={(e) => setTopics(e.target.value)}
              placeholder="e.g., Linux Kernel, eBPF, Distributed Systems, Compilers"
              className="w-full h-10 px-3 font-mono text-xs font-bold border-2 border-[var(--border-black)] bg-[var(--bg-card)] text-[var(--text-main)] focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-mono text-xs font-bold uppercase mb-1 text-[var(--text-main)]">
              Why Do You Want to Contribute? *
            </label>
            <textarea
              rows={5}
              required
              minLength={10}
              maxLength={1000}
              value={motivation}
              onChange={(e) => setMotivation(e.target.value)}
              placeholder="Share your background, technical interests, and what kind of dispatches you'd like to publish on ACES Blogs..."
              className="w-full p-3 font-serif text-sm border-2 border-[var(--border-black)] bg-[var(--bg-card)] text-[var(--text-main)] focus:outline-none resize-none"
            />
            <div className="font-mono text-[10px] text-[var(--text-muted)] text-right mt-1">
              {motivation.length} / 1000
            </div>
          </div>

          <div>
            <label className="block font-mono text-xs font-bold uppercase mb-1 text-[var(--text-main)]">
              Portfolio / GitHub / Sample Article URL (Optional):
            </label>
            <input
              type="url"
              maxLength={500}
              value={sampleUrl}
              onChange={(e) => setSampleUrl(e.target.value)}
              placeholder="https://github.com/username or link to a past write-up"
              className="w-full h-10 px-3 font-mono text-xs font-bold border-2 border-[var(--border-black)] bg-[var(--bg-card)] text-[var(--text-main)] focus:outline-none"
            />
          </div>

          <div className="pt-4 flex justify-end gap-3 border-t-2 border-[var(--border-black)]">
            <button
              type="button"
              onClick={onClose}
              className="btn-broadsheet cursor-pointer"
            >
              [ ✕ CANCEL ]
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-broadsheet btn-broadsheet-primary cursor-pointer flex items-center gap-2"
            >
              <Send className="w-3.5 h-3.5" />
              <span>
                {submitting ? "SUBMITTING..." : "[ ✈ SUBMIT APPLICATION ]"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
