"use client";

import React, { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import {
  Lock,
  Mail,
  ShieldAlert,
  CheckCircle2,
  Eye,
  EyeOff,
  User as UserIcon,
  UserPlus,
  X,
} from "lucide-react";

export type AuthModalMode = "login" | "signup";

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  initialMode?: AuthModalMode;
}

export default function LoginModal({
  isOpen,
  onClose,
  onSuccess,
  initialMode = "login",
}: LoginModalProps) {
  if (!isOpen) return null;

  return (
    <AuthModalContent
      key={initialMode}
      onClose={onClose}
      onSuccess={onSuccess}
      initialMode={initialMode}
    />
  );
}

function AuthModalContent({
  onClose,
  onSuccess,
  initialMode,
}: Omit<LoginModalProps, "isOpen"> & { initialMode: AuthModalMode }) {
  const { login, signup } = useAuth();
  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const switchMode = (nextMode: AuthModalMode) => {
    setMode(nextMode);
    setError(null);
    setPassword("");
    setConfirmPassword("");
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === "signup") {
      if (name.trim().length < 2) {
        setError("Name must be at least 2 characters.");
        return;
      }
      if (password.length < 8) {
        setError("Password must be at least 8 characters.");
        return;
      }
      if (password !== confirmPassword) {
        setError("Passwords do not match.");
        return;
      }
    }

    setLoading(true);
    try {
      if (mode === "signup") {
        await signup(name.trim(), email.trim(), password);
      } else {
        await login(email.trim(), password);
      }
      if (onSuccess) onSuccess();
      onClose();
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : mode === "signup"
            ? "Registration failed. Please check your details."
            : "Authentication failed. Check your credentials.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const isSignup = mode === "signup";

  return (
    <div
      className="snappy-modal-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="snappy-modal-pane w-full max-w-md animate-in fade-in zoom-in-95 duration-150">
        {/* Folio Masthead */}
        <div className="flex items-center justify-between border-b border-[var(--border-soft)] bg-[var(--bg-muted)] px-4 py-2.5 font-mono text-xs font-black uppercase text-[var(--text-muted)]">
          <div className="flex items-center gap-2">
            <span className="bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[var(--text-main)]">
              AUTH DESK
            </span>
            <span className="text-[var(--text-main)]">
              {isSignup ? "NEW PRESS PASS" : "PRESS PASS ENTRY"}
            </span>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center text-[var(--text-main)] hover:opacity-70 cursor-pointer"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        {/* Mode Switch Tabs */}
        <div className="grid grid-cols-2 border-b border-[var(--border-soft)] font-mono text-xs font-black uppercase">
          <button
            type="button"
            onClick={() => switchMode("login")}
            className={`py-2.5 text-center transition-colors cursor-pointer ${
              !isSignup
                ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                : "bg-[var(--bg-card)] text-[var(--text-muted)] hover:text-[var(--text-main)]"
            }`}
          >
            LOGIN
          </button>
          <button
            type="button"
            onClick={() => switchMode("signup")}
            className={`py-2.5 text-center border-l border-[var(--border-soft)] transition-colors cursor-pointer ${
              isSignup
                ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                : "bg-[var(--bg-card)] text-[var(--text-muted)] hover:text-[var(--text-main)]"
            }`}
          >
            SIGN UP
          </button>
        </div>

        {/* Content Header */}
        <div className="p-6 pb-2 space-y-2">
          <h2 className="font-heading text-3xl font-black uppercase tracking-tight text-[var(--text-main)]">
            {isSignup ? "Create Reader Account" : "Fellow Credentials Login"}
          </h2>
          <p className="font-serif text-xs text-[var(--text-muted)] leading-relaxed">
            {isSignup
              ? "Register your ACES Blogs account to join the reader community and personalize your desk."
              : "Enter your ACES Blogs credentials to manage posts, review manuscripts, or file new research papers."}
          </p>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 pt-2 space-y-4">
          {error && (
            <div
              role="alert"
              className="status-error p-3 font-mono text-xs font-bold flex items-start gap-2"
            >
              <ShieldAlert
                className="w-4 h-4 flex-shrink-0 mt-0.5"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <span>{error}</span>
            </div>
          )}

          {isSignup && (
            <div className="space-y-1">
              <label className="block font-mono text-xs font-bold uppercase text-[var(--text-muted)]">
                FULL NAME:
              </label>
              <div className="relative">
                <UserIcon className="auth-field-icon absolute left-2.5 top-3 w-4 h-4 text-[var(--text-main)]"
                strokeWidth={1.5}
                aria-hidden="true" />
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ada Lovelace"
                  className="w-full h-10 pl-8 pr-3 font-mono text-xs font-bold auth-input"
                />
              </div>
            </div>
          )}

          <div className="space-y-1">
            <label className="block font-mono text-xs font-bold uppercase text-[var(--text-muted)]">
              {isSignup ? "EMAIL ADDRESS:" : "REGISTERED FELLOW EMAIL:"}
            </label>
            <div className="relative">
              <Mail className="auth-field-icon absolute left-2.5 top-3 w-4 h-4 text-[var(--text-main)]"
                strokeWidth={1.5}
                aria-hidden="true" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="author@aces.org"
                className="w-full h-10 pl-8 pr-3 font-mono text-xs font-bold auth-input"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="block font-mono text-xs font-bold uppercase text-[var(--text-muted)]">
              {isSignup ? "PASSWORD (MIN 8 CHARS):" : "PASSWORD TOKEN:"}
            </label>
            <div className="relative">
              <Lock className="auth-field-icon absolute left-2.5 top-3 w-4 h-4 text-[var(--text-main)]"
                strokeWidth={1.5}
                aria-hidden="true" />
              <input
                type={showPassword ? "text" : "password"}
                required
                minLength={isSignup ? 8 : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full h-10 pl-8 pr-9 font-mono text-xs font-bold auth-input"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                className="auth-field-icon absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-[var(--text-main)] hover:bg-[var(--bg-muted)] cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {isSignup && (
            <div className="space-y-1">
              <label className="block font-mono text-xs font-bold uppercase text-[var(--text-muted)]">
                CONFIRM PASSWORD:
              </label>
              <div className="relative">
                <Lock className="auth-field-icon absolute left-2.5 top-3 w-4 h-4 text-[var(--text-main)]"
                strokeWidth={1.5}
                aria-hidden="true" />
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full h-10 pl-8 pr-9 font-mono text-xs font-bold auth-input"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                  aria-pressed={showConfirmPassword}
                  className="auth-field-icon absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-[var(--text-main)] hover:bg-[var(--bg-muted)] cursor-pointer"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="pt-2 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onClose}
              className="btn-broadsheet text-xs py-2.5 px-4 cursor-pointer"
            >
              CANCEL
            </button>
            <button
              type="submit"
              disabled={loading}
              className="btn-broadsheet btn-broadsheet-primary text-xs py-2.5 px-5 flex-1 cursor-pointer flex items-center justify-center gap-2"
            >
              {loading ? (
                <span>
                  {isSignup ? "CREATING ACCOUNT..." : "VERIFYING PASS..."}
                </span>
              ) : isSignup ? (
                <>
                  <UserPlus className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                  <span>CREATE ACCOUNT</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                  <span>ENTER WORKBENCH</span>
                </>
              )}
            </button>
          </div>

          {/* Toggle Prompt */}
          <div className="pt-2 border-t border-[var(--border-soft)] text-center font-mono text-[11px] font-bold uppercase text-[var(--text-muted)]">
            {isSignup ? (
              <>
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => switchMode("login")}
                  className="text-[var(--text-main)] underline hover:opacity-70 cursor-pointer"
                >
                  Log in
                </button>
              </>
            ) : (
              <>
                Don&apos;t have an account?{" "}
                <button
                  type="button"
                  onClick={() => switchMode("signup")}
                  className="text-[var(--text-main)] underline hover:opacity-70 cursor-pointer"
                >
                  Sign up
                </button>
              </>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
