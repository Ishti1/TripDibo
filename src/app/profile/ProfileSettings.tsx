"use client";

import ProfileAvatar from "@/components/ProfileAvatar";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { signOut, useSession } from "next-auth/react";
import { ArrowLeft, Camera, KeyRound, LogOut, SlidersHorizontal, UserRound } from "lucide-react";
import { useTheme } from "@/components/Providers";
import { useTripStore } from "@/store/useTripStore";
import { currencies } from "@/lib/currencies";
import { changePassword, saveProfile } from "./actions";
import styles from "./profile.module.css";

type Props = {
  name: string; image: string | null; email: string | null; phone: string;
  contactEmail: string; hasPassword: boolean; providers: string[];
};

async function thumbnail(file: File) {
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 320;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Photo processing unavailable");
    const size = Math.min(bitmap.width, bitmap.height);
    context.fillStyle = "white";
    context.fillRect(0, 0, 320, 320);
    context.drawImage(bitmap, (bitmap.width-size)/2, (bitmap.height-size)/2, size, size, 0, 0, 320, 320);
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob(
      blob => blob ? resolve(blob) : reject(new Error("Photo conversion failed")), "image/jpeg", 0.85
    ));
  } finally {
    bitmap.close();
  }
}

export default function ProfileSettings(props: Props) {
  const { update } = useSession();
  const { darkMode, toggleDarkMode } = useTheme();
  const currency = useTripStore(s => s.currency);
  const setCurrency = useTripStore(s => s.setCurrency);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [removed, setRemoved] = useState(false);
  const [busy, setBusy] = useState<"profile" | "password" | null>(null);
  const [profileMessage, setProfileMessage] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  const [savedImage, setSavedImage] = useState(props.image);
  const [savedName, setSavedName] = useState(props.name);
  const image = removed ? null : preview || savedImage;

  useEffect(() => {
    return () => { if (preview) URL.revokeObjectURL(preview); };
  }, [preview]);

  async function submitProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setProfileMessage("");
    setBusy("profile");
    try {
      if (file) {
        try {
          form.set("photo", await thumbnail(file), "avatar.jpg");
        } catch {
          setProfileMessage("This photo could not be opened. Choose a JPEG, PNG, or WebP image.");
          return;
        }
      }
      if (removed) form.set("removePhoto", "yes");
      const error = await saveProfile(form);
      if (error) { setProfileMessage(error); return; }
      setSavedName(String(form.get("name")).trim());
      const refreshed = await update({});
      setSavedImage(refreshed?.user?.image ?? null);
      setFile(null);
      setPreview("");
      setRemoved(false);
      setProfileMessage("Profile saved.");
    } catch {
      setProfileMessage("Could not confirm the update. Reload your profile and try again.");
    } finally { setBusy(null); }
  }

  async function submitPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy("password");
    setPasswordMessage("");
    try {
      const error = await changePassword(new FormData(form));
      if (!error) form.reset();
      setPasswordMessage(error || "Password changed.");
    } catch { setPasswordMessage("Could not change your password. Try again."); }
    finally { setBusy(null); }
  }

  return <main className={styles.page}>
    <Link className={styles.back} href="/"><ArrowLeft size={15}/> Trip Board</Link>
    <h1>Profile and settings</h1>
    <div className={styles.grid}>
      <section className={styles.card}>
        <h2><UserRound size={19}/> Personal profile</h2>
        <form className="form-stack" onSubmit={submitProfile}>
          <fieldset disabled={busy !== null} className={styles.fields}>
            <div className={styles.photoRow}>
              <ProfileAvatar name={savedName} email={props.email} image={image} className={styles.photo}/>
              <div><label className={styles.upload}><Camera size={15}/> Choose photo
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => {
                  const chosen = e.target.files?.[0];
                  e.target.value = "";
                  if (!chosen) return;
                  if (chosen.size > 8 * 1024 * 1024) { setProfileMessage("Choose a photo under 8 MB."); return; }
                  setFile(chosen); setPreview(URL.createObjectURL(chosen)); setRemoved(false); setProfileMessage("");
                }}/>
              </label>
              {image && <button type="button" className={styles.textButton} onClick={() => { setFile(null); setPreview(""); setRemoved(true); }}>Remove photo</button>}</div>
            </div>
            <label>Display name<input autoComplete="name" name="name" required maxLength={80} defaultValue={props.name}/></label>
            <label>Contact number<input autoComplete="tel" name="phone" type="tel" maxLength={32} defaultValue={props.phone}/></label>
            <label>Contact email<input name="contactEmail" type="email" maxLength={254} defaultValue={props.contactEmail}/></label>
            <button className="button primary">{busy === "profile" ? "Saving…" : "Save profile"}</button>
          </fieldset>
          <p role="status">{profileMessage}</p>
        </form>
      </section>
      <div className={styles.stack}>
        <section className={styles.card}><h2><KeyRound size={19}/> Account and security</h2>
          <p>Sign-in email</p><strong>{props.email || "No email provided"}</strong>
          {props.providers.map(provider => <p key={provider}>Connected with {provider === "google" ? "Google" : provider === "facebook" ? "Facebook" : provider}</p>)}
          {props.hasPassword && <details className={styles.security}><summary>Change password</summary>
            <form className="form-stack" onSubmit={submitPassword}>
              <label>Current password<input name="current" type="password" autoComplete="current-password" required/></label>
              <label>New password<input name="newPassword" type="password" autoComplete="new-password" minLength={8} required/></label>
              <label>Confirm new password<input name="confirm" type="password" autoComplete="new-password" required/></label>
              <button disabled={!!busy} className="button primary">{busy === "password" ? "Changing…" : "Update password"}</button>
              <p role="status">{passwordMessage}</p>
            </form>
          </details>}
          {!props.hasPassword && props.providers.includes("google") && <a className={styles.provider} href="https://myaccount.google.com/security">Manage password at Google ↗</a>}
          {!props.hasPassword && props.providers.includes("facebook") && <a className={styles.provider} href="https://accountscenter.facebook.com/password_and_security/">Manage password at Facebook ↗</a>}
          <button className={styles.logout} onClick={() => signOut({ redirectTo: "/" })}><LogOut size={15}/> Sign out</button>
        </section>
        <section className={styles.card}><h2><SlidersHorizontal size={19}/> Device settings</h2>
          <label className={styles.setting}>Appearance<select value={darkMode ? "dark" : "light"} onChange={toggleDarkMode}><option value="light">Light</option><option value="dark">Dark</option></select></label>
          <label className={styles.setting}>Default currency<select value={currency || "BDT"} onChange={e => setCurrency(e.target.value)}>{currencies.map(c => <option key={c.code}>{c.code}</option>)}</select></label>
        </section>
      </div>
    </div>
  </main>;
}
