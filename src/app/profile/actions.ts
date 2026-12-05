"use server";

import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function saveProfile(form: FormData) {
  const id = (await auth())?.user?.id;
  if (!id) return "Please sign in again.";
  const name = String(form.get("name") ?? "").trim();
  const phone = String(form.get("phone") ?? "").trim();
  const contactEmail = String(form.get("contactEmail") ?? "").trim();
  if (!name || name.length > 80) return "Enter a name of up to 80 characters.";
  if (phone && !/^[+0-9() .-]{4,32}$/.test(phone)) return "Enter a valid contact number.";
  if (contactEmail && (contactEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail))) return "Enter a valid contact email.";

  const file = form.get("photo");
  let photo: Buffer | null | undefined;
  let image: string | null | undefined;
  if (file instanceof File && file.size) {
    if (file.size > 256 * 1024) return "Choose a smaller photo.";
    photo = Buffer.from(await file.arrayBuffer());
    if (!photo.subarray(0, 3).equals(Buffer.from([255, 216, 255]))) return "Choose a JPEG photo.";
    image = `/api/profile/photo?v=${randomUUID()}`;
  } else if (form.get("removePhoto") === "yes") {
    photo = null;
    image = null;
  }
  const details = { contactEmail: contactEmail || null, phone: phone || null, photo };
  await prisma.user.update({
    where: { id },
    data: { name, image, profile: { upsert: { create: details, update: details } } },
    select: { id: true },
  });
  return null;
}

export async function changePassword(form: FormData) {
  const id = (await auth())?.user?.id;
  if (!id) return "Please sign in again.";
  const current = String(form.get("current") ?? "");
  const next = String(form.get("newPassword") ?? "");
  if (next.length < 8 || Buffer.byteLength(next) > 72) return "Use at least 8 characters and at most 72 UTF-8 bytes.";
  if (next !== form.get("confirm")) return "The new passwords must match.";
  const user = await prisma.user.findUnique({ where: { id }, select: { password: true } });
  if (!user?.password || !(await bcrypt.compare(current, user.password))) return "Your current password could not be verified.";
  if (current === next) return "Choose a different new password.";
  const result = await prisma.user.updateMany({
    where: { id, password: user.password },
    data: { password: await bcrypt.hash(next, 12) },
  });
  return result.count === 1 ? null : "Your password changed during this request. Try again.";
}
