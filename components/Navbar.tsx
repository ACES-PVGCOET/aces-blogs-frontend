"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import LoginModal, { type AuthModalMode } from "@/components/LoginModal";
import { LogIn, LogOut, Menu, Moon, Search, Sun, User as UserIcon, UserPlus, X } from "lucide-react";

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [searchQuery, setSearchQuery] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>("login");
  const searchInputRef = useRef<HTMLInputElement>(null);

  const openAuthModal = (mode: AuthModalMode) => {
    setAuthModalMode(mode);
    setIsLoginModalOpen(true);
  };

  useEffect(() => {
    // The server already set data-theme from the aces_theme cookie.
    const currentTheme =
      document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
    setTheme(currentTheme);

    // Global '/' key listener to focus search input
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const toggleTheme = () => {
    const nextTheme = theme === "light" ? "dark" : "light";
    setTheme(nextTheme);
    document.documentElement.setAttribute("data-theme", nextTheme);
    document.cookie = `aces_theme=${nextTheme}; path=/; max-age=31536000; SameSite=Lax`;
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/feed?q=${encodeURIComponent(searchQuery.trim())}`);
    } else {
      router.push("/feed");
    }
  };

  const navLinks = [
    { label: "OVERVIEW", href: "/" },
    { label: "ALL POSTS", href: "/feed" },
  ];

  return (
    <>
      <header className="sticky top-0 z-50 bg-[var(--bg-card)] navbar-frame">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          {/* Brand Shield & Title */}
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="w-10 h-10 block overflow-hidden border border-[var(--border-control)] bg-white hover:opacity-90 select-none cursor-pointer"
              aria-label="ACES Blog Home"
            >
              <img
                src="/IMG-20270101-WA0006.jpg"
                alt=""
                className="w-full h-full object-contain"
              />
            </Link>
            <Link href="/" className="flex flex-col cursor-pointer">
              <div className="flex items-center gap-2">
                <span className="font-heading text-xl sm:text-2xl font-black tracking-wide uppercase text-[var(--text-main)]">
                  Blog Aces
                </span>
              </div>
              <span className="font-mono text-[9px] uppercase tracking-wider text-[var(--text-muted)] -mt-1 hidden sm:inline">
                By ACES, PVGCOET
              </span>
            </Link>
          </div>

          {/* Navigation Links - Desktop */}
          <nav className="hidden lg:flex items-center gap-1 font-mono text-xs font-black uppercase">
            {navLinks.map((link) => {
              const isActive =
                link.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`nav-link-broadsheet ${isActive ? "active" : ""}`}
                >
                  <span>{link.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Search Bar - Desktop */}
          <form
            onSubmit={handleSearchSubmit}
            className="hidden md:flex items-center relative flex-1 max-w-xs"
          >
            <Search
              className="w-4 h-4 absolute left-2.5 pointer-events-none text-[var(--text-muted)]"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="SEARCH STORIES, TAGS..."
              aria-label="Search posts"
              className="w-full h-9 pl-8 pr-7 font-mono text-xs font-bold uppercase bg-[var(--bg-card)] border border-[var(--border-control)] text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none"
            />
            <kbd
              className="absolute right-2 text-[10px] font-mono font-bold px-1 border border-[var(--border-soft)] text-[var(--text-muted)] pointer-events-none"
              title="Press / to search"
            >
              /
            </kbd>
          </form>

          {/* Actions: Profile / Login, Theme Toggle */}
          <div className="flex items-center gap-2">
            {/* If user logged in: profile button opens /profile; else show log in button instead */}
            {user ? (
              <div className="flex items-center gap-2">
                <Link
                  href="/profile"
                  className="h-9 px-2.5 border border-[var(--border-control)] bg-[var(--bg-card)] text-[var(--text-main)] font-mono text-xs font-black uppercase hover:bg-[var(--bg-muted)] flex items-center gap-1.5 cursor-pointer transition-colors"
                  title="Writer Profile"
                  aria-label="Writer Profile"
                >
                  {user.profileImg ? (
                    <img
                      src={user.profileImg}
                      alt={user.name}
                      className="w-4 h-4 object-cover border border-[var(--border-soft)]"
                    />
                  ) : (
                    <UserIcon className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                  )}
                  <span className="truncate max-w-[100px] hidden sm:inline">{user.name.split(" ")[0]}</span>
                </Link>
                <button
                  onClick={() => logout()}
                  className="h-9 w-9 flex items-center justify-center border border-[var(--border-control)] bg-[var(--bg-card)] text-[var(--text-main)] hover:bg-[var(--bg-muted)] font-mono text-xs font-black uppercase transition-colors cursor-pointer"
                  title="Sign out"
                  aria-label="Sign out"
                >
                  <LogOut className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                </button>
              </div>
            ) : (
              <div className="hidden sm:flex items-center gap-2">
                <button
                  onClick={() => openAuthModal("login")}
                  className="inline-flex items-center gap-1.5 h-9 px-3 border border-[var(--border-control)] bg-[var(--bg-card)] text-[var(--text-main)] font-mono text-xs font-black uppercase hover:bg-[var(--bg-muted)] transition-colors cursor-pointer"
                  title="Log in"
                >
                  <LogIn className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                  <span>LOGIN</span>
                </button>
                <button
                  onClick={() => openAuthModal("signup")}
                  className="inline-flex items-center gap-1.5 h-9 px-3 border border-[var(--border-control)] bg-[var(--bg-card)] text-[var(--text-main)] font-mono text-xs font-black uppercase hover:bg-[var(--bg-muted)] transition-colors cursor-pointer"
                  title="Sign up"
                >
                  <UserPlus className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                  <span>SIGN UP</span>
                </button>
              </div>
            )}

            <button
              onClick={toggleTheme}
              className="h-9 px-3 border border-[var(--border-control)] bg-[var(--bg-card)] text-[var(--text-main)] font-mono text-xs font-black uppercase hover:bg-[var(--bg-muted)] cursor-pointer flex items-center gap-1.5"
              title="Toggle theme"
              aria-label="Toggle theme"
            >
              {theme === "light" ? (
                <Moon className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
              ) : (
                <Sun className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
              )}
              <span>{theme === "light" ? "DARK" : "LIGHT"}</span>
            </button>

            {/* Mobile hamburger button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden h-9 w-9 flex items-center justify-center border border-[var(--border-control)] bg-[var(--bg-card)] text-[var(--text-main)] font-mono text-lg font-black cursor-pointer"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? (
                <X className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
              ) : (
                <Menu className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Menu Dropdown */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-[var(--border-soft)] bg-[var(--bg-card)] p-4 flex flex-col gap-3 font-mono text-xs font-bold uppercase">
            <form onSubmit={handleSearchSubmit} className="relative flex items-center mb-2">
              <Search
                className="w-4 h-4 absolute left-2.5 pointer-events-none text-[var(--text-muted)]"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="SEARCH POSTS..."
                aria-label="Search posts"
                className="w-full h-9 pl-8 pr-3 font-mono text-xs font-bold uppercase bg-[var(--bg-card)] border border-[var(--border-control)] text-[var(--text-main)]"
              />
            </form>

            {user ? (
              <div className="p-2 border border-[var(--border-soft)] bg-[var(--bg-muted)] flex items-center justify-between">
                <Link
                  href="/profile"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2 hover:underline cursor-pointer"
                >
                  {user.profileImg ? (
                    <img
                      src={user.profileImg}
                      alt={user.name}
                      className="w-4 h-4 object-cover border border-[var(--border-soft)]"
                    />
                  ) : (
                    <UserIcon className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                  )}
                  <span>{user.name}</span>
                </Link>
                <button
                  onClick={() => {
                    logout();
                    setMobileMenuOpen(false);
                  }}
                  className="text-[var(--status-error)] font-black cursor-pointer hover:underline flex items-center gap-1.5"
                >
                  <LogOut className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                  <span>LOGOUT</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => {
                    openAuthModal("login");
                    setMobileMenuOpen(false);
                  }}
                  className="py-2 px-3 border border-[var(--border-control)] bg-[var(--bg-card)] text-[var(--text-main)] text-center font-black cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <LogIn className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                  <span>LOGIN</span>
                </button>
                <button
                  onClick={() => {
                    openAuthModal("signup");
                    setMobileMenuOpen(false);
                  }}
                  className="py-2 px-3 border border-[var(--border-control)] bg-[var(--bg-card)] text-[var(--text-main)] text-center font-black cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <UserPlus className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                  <span>SIGN UP</span>
                </button>
              </div>
            )}

            {navLinks.map((link) => {
              const isActive =
                link.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`nav-link-broadsheet w-full justify-start text-left border border-[var(--border-soft)] ${
                    isActive ? "active" : ""
                  }`}
                >
                  <span>{link.label}</span>
                </Link>
              );
            })}
          </div>
        )}
      </header>

      {/* Login / Sign Up Dialog Modal */}
      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
        initialMode={authModalMode}
      />
    </>
  );
}
