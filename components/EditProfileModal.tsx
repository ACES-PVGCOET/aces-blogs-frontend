"use client";

import React, { useState, useRef, useEffect } from "react";
import { WriterProfile } from "@/lib/types";
import { apiClient } from "@/lib/api-client";
import { useAuth } from "@/context/AuthContext";
import { ImageIcon, Loader2, X } from "lucide-react";

interface EditProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: WriterProfile;
  onSave?: (updated: WriterProfile) => void;
}

export default function EditProfileModal({
  isOpen,
  onClose,
  profile,
  onSave,
}: EditProfileModalProps) {
  const { updateProfile } = useAuth();
  const [name, setName] = useState(profile.name);
  const [username, setUsername] = useState(profile.username);
  const [profileImg, setProfileImg] = useState(profile.profileImg);
  const [bio, setBio] = useState(profile.bio);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Keep form fields synced with latest profile whenever the modal opens
  useEffect(() => {
    if (isOpen) {
      setName(profile.name);
      setUsername(profile.username);
      setProfileImg(profile.profileImg);
      setBio(profile.bio);
      setError(null);
    }
  }, [isOpen, profile]);

  if (!isOpen) return null;

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setError("Image exceeds 5MB limit.");
      return;
    }

    setIsUploading(true);
    setError(null);
    try {
      const res = await apiClient.uploads.image(file);
      if (res?.url) {
        setProfileImg(res.url);
      } else {
        setError("Image upload did not return a valid URL.");
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to upload portrait image.";
      setError(`Image upload failed: ${msg}`);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleRemovePhoto = () => {
    setProfileImg("");
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setError(null);

    const trimmedName = name.trim();
    const trimmedBio = bio.trim();
    const trimmedImg = profileImg.trim();

    if (trimmedName.length < 2) {
      setError("Author name must be at least 2 characters.");
      setIsSaving(false);
      return;
    }

    if (trimmedImg && !/^https?:\/\//i.test(trimmedImg)) {
      setError("Profile image must be a valid http:// or https:// URL.");
      setIsSaving(false);
      return;
    }

    try {
      const updatedUser = await updateProfile({
        name: trimmedName,
        bio: trimmedBio,
        profileImg: trimmedImg ? trimmedImg : null,
      });

      const updated: WriterProfile = {
        ...profile,
        id: updatedUser.id,
        name: updatedUser.name,
        username: updatedUser.name.toLowerCase().replace(/[^a-z0-9]+/g, "_"),
        profileImg: updatedUser.profileImg || "",
        bio: updatedUser.bio || "",
        role: updatedUser.role,
        status: updatedUser.status,
      };

      onSave?.(updated);
      onClose();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to save profile changes.";
      setError(`Could not save profile to database: ${msg}`);
    } finally {
      setIsSaving(false);
    }
  };

  const initials = name
    ? name
        .split(" ")
        .map((w) => w[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : "AC";

  return (
    <div
      className="snappy-modal-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="snappy-modal-pane" style={{ maxWidth: "580px" }}>
        {/* Head */}
        <div className="snappy-modal-head">
          <span className="snappy-modal-title">EDIT AUTHOR CREDENTIALS</span>
          <button
            type="button"
            onClick={onClose}
            className="font-mono text-sm font-black px-2 py-1 border-2 border-[var(--border-black)] bg-[var(--bg-card)] text-[var(--text-main)] hover:bg-[var(--text-main)] hover:text-[var(--bg-canvas)] cursor-pointer"
          >
            [ ✕ ]
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit} className="snappy-modal-content space-y-4">
          {error && (
            <div className="p-3 border-2 border-red-600 bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200 font-mono text-xs font-bold">
              {error}
            </div>
          )}
          <div className="flex gap-4 items-center p-3 border-2 border-[var(--border-black)] bg-[var(--bg-muted)]">
            <div className="w-16 h-16 border-2 border-[var(--border-black)] bg-[var(--bg-card)] overflow-hidden flex-shrink-0 relative flex items-center justify-center">
              {profileImg ? (
                <img
                  src={profileImg}
                  alt="Preview"
                  className="w-full h-full object-cover filter grayscale"
                  onError={() => {
                    setProfileImg("");
                  }}
                />
              ) : (
                <span className="font-heading text-xl font-black text-[var(--text-main)] select-none">
                  {initials}
                </span>
              )}
            </div>
            <div className="flex-1 font-mono text-xs space-y-1.5">
              <div className="font-bold uppercase text-[var(--text-main)]">
                AUTHOR PORTRAIT FILE
              </div>
              <div className="text-[var(--text-muted)] text-[11px]">
                Upload image file from device (Max 5MB)
              </div>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleImageFileChange}
                accept="image/*"
                className="hidden"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isUploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="px-2.5 py-1 border border-[var(--border-black)] bg-[var(--bg-card)] text-[10px] font-bold uppercase hover:bg-[var(--text-main)] hover:text-[var(--bg-canvas)] transition-colors cursor-pointer inline-flex items-center gap-1.5"
                >
                  {isUploading ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <ImageIcon className="w-3 h-3" />
                  )}
                  <span>
                    {isUploading
                      ? "UPLOADING..."
                      : profileImg
                      ? "[ ⇪ CHANGE IMAGE ]"
                      : "[ ⇪ UPLOAD PORTRAIT ]"}
                  </span>
                </button>
                {profileImg && (
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    className="px-2 py-1 border border-red-500 text-red-600 dark:text-red-400 bg-[var(--bg-card)] text-[10px] font-bold uppercase hover:bg-red-600 hover:text-white transition-colors cursor-pointer inline-flex items-center gap-1"
                  >
                    <X className="w-3 h-3" />
                    <span>REMOVE</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          <div>
            <label className="block font-mono text-xs font-bold uppercase mb-1 text-[var(--text-main)]">
              Full Author Name:
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-10 px-3 font-mono text-sm border-2 border-[var(--border-black)] bg-[var(--bg-card)] text-[var(--text-main)] focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-mono text-xs font-bold uppercase mb-1 text-[var(--text-main)]">
              Handle Slug (@username):
            </label>
            <input
              type="text"
              readOnly
              value={username}
              className="w-full h-10 px-3 font-mono text-sm border-2 border-[var(--border-black)] bg-[var(--bg-muted)] text-[var(--text-muted)] focus:outline-none"
            />
            <p className="font-mono text-[10px] text-[var(--text-muted)] mt-1">
              Derived automatically from your display name.
            </p>
          </div>

          <div>
            <label className="block font-mono text-xs font-bold uppercase mb-1 text-[var(--text-main)]">
              Biography &amp; Research Beat:
            </label>
            <textarea
              rows={4}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Describe your engineering focus, research beat or interests..."
              className="w-full p-3 font-serif text-sm border-2 border-[var(--border-black)] bg-[var(--bg-card)] text-[var(--text-main)] focus:outline-none resize-none"
            />
          </div>

          {/* Foot */}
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
              disabled={isSaving}
              className="btn-broadsheet btn-broadsheet-primary cursor-pointer"
            >
              {isSaving ? "SAVING..." : "[ ✔ UPDATE CREDENTIALS ]"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
