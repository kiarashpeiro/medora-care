/**
 * File storage abstraction (spec: STORAGE_DRIVER local | s3). The local driver
 * writes to <cwd>/data/uploads and serves via the /media/[name] route — never
 * from public/ so runtime uploads survive without a rebuild. File names are
 * random; extensions and content types are derived from validated magic bytes.
 */
import { randomBytes } from "node:crypto";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import path from "node:path";
import { env } from "@/lib/env";

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

type ImageKind = { ext: string; mime: string };

/** Detect the real image type from magic bytes — never trust the client's mime/extension. */
export function detectImageKind(bytes: Uint8Array): ImageKind | null {
  if (bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return { ext: "png", mime: "image/png" };
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) return { ext: "gif", mime: "image/gif" };
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && bytes.subarray(8, 12).every((b, i) => b === [0x57, 0x45, 0x42, 0x50][i])) return { ext: "webp", mime: "image/webp" };
  return null;
}

function storageRoot(): string {
  return path.resolve(process.cwd(), "data", "uploads");
}

/** Save a validated image; returns the public URL ("" on invalid input). */
export async function saveImage(bytes: Uint8Array): Promise<{ url: string; mime: string }> {
  if (env.STORAGE_DRIVER !== "local") {
    // S3 driver intentionally unimplemented until bucket credentials exist.
    throw new Error("STORAGE_DRIVER s3 is not configured");
  }
  const kind = detectImageKind(bytes);
  if (!kind) throw new Error("UNSUPPORTED_TYPE");
  if (bytes.byteLength > MAX_BYTES) throw new Error("TOO_LARGE");
  const root = storageRoot();
  await mkdir(root, { recursive: true });
  const name = `${Date.now().toString(36)}-${randomBytes(8).toString("hex")}.${kind.ext}`;
  await writeFile(path.join(root, name), bytes);
  return { url: `/media/${name}`, mime: kind.mime };
}

/** Read a stored media file by safe flat name (no separators, known extension). */
export async function readMedia(name: string): Promise<{ bytes: Buffer; mime: string } | null> {
  if (!/^[a-z0-9-]+\.(jpg|png|gif|webp)$/.test(name)) return null;
  const root = storageRoot();
  try {
    const bytes = await readFile(path.join(root, name));
    const mime = { jpg: "image/jpeg", png: "image/png", gif: "image/gif", webp: "image/webp" }[name.split(".").pop() as "jpg"];
    return { bytes, mime };
  } catch {
    return null;
  }
}
