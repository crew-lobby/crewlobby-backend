import { randomBytes } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

import { env } from "../config/env.js";

/**
 * Local file storage for user uploads (profile photos).
 *
 * Files live in ./uploads and are served by the API at /uploads. In production
 * this folder must be a persistent volume (or swapped for S3-like storage).
 */
export const UPLOADS_DIR = path.resolve(process.cwd(), "uploads");
const AVATARS_DIR = path.join(UPLOADS_DIR, "avatars");

export const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

export const ALLOWED_IMAGE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
];

/**
 * The real type of an image, read from its first bytes. The Content-Type header
 * and the file name come from the client and can lie; these bytes cannot.
 */
export function detectImageType(data: Buffer): { ext: string; mime: string } | null {
  if (data.length < 12) return null;

  if (data[0] === 0x89 && data.subarray(1, 4).toString("ascii") === "PNG") {
    return { ext: "png", mime: "image/png" };
  }
  if (data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) {
    return { ext: "jpg", mime: "image/jpeg" };
  }
  if (
    data.subarray(0, 4).toString("ascii") === "RIFF" &&
    data.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { ext: "webp", mime: "image/webp" };
  }
  if (data.subarray(0, 4).toString("ascii") === "GIF8") {
    return { ext: "gif", mime: "image/gif" };
  }

  return null;
}

/** Public URL prefix of uploaded files (the API's own address). */
function publicPrefix(): string {
  return `${env.BETTER_AUTH_URL}/uploads/avatars/`;
}

/** Saves an image (a person's photo or a customer's logo) under a random name and returns its public URL. */
export async function saveAvatar(userId: string, data: Buffer, ext: string): Promise<string> {
  await mkdir(AVATARS_DIR, { recursive: true });

  const fileName = `${userId}-${randomBytes(8).toString("hex")}.${ext}`;
  await writeFile(path.join(AVATARS_DIR, fileName), data);

  return `${publicPrefix()}${fileName}`;
}

/** Deletes a previously uploaded avatar. URLs that are not ours are ignored. */
export async function deleteAvatarIfLocal(
  url: string | null | undefined,
  ownerId: string,
): Promise<void> {
  if (!url || !url.startsWith(publicPrefix())) return;

  const fileName = path.basename(url.slice(publicPrefix().length));
  // Only the owner's own file: a record can hold a link to someone else's upload,
  // and changing it must never delete their image.
  if (!fileName.startsWith(`${ownerId}-`)) return;

  // basename + the prefix check keep this inside the avatars folder.
  if (!/^[\w-]+\.(png|jpg|webp|gif)$/.test(fileName)) return;

  try {
    await unlink(path.join(AVATARS_DIR, fileName));
  } catch {
    // Already gone: nothing to do.
  }
}
