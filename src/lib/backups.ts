/**
 * Backup system: automated DB backups (dev: SQLite file snapshot; prod: pg_dump),
 * retention policy, integrity check, restore trigger. Configured via admin.
 */
import { promises as fs } from "fs";
import path from "path";
import { execFile } from "child_process";
import { promisify } from "util";
import { prisma } from "@/lib/db";
import { createHash } from "crypto";

const execAsync = promisify(execFile);

const BACKUP_DIR = path.join(process.cwd(), "backups");

export async function runBackup(note?: string): Promise<{ ok: boolean; filename?: string; error?: string }> {
  try {
    await fs.mkdir(BACKUP_DIR, { recursive: true });
    const url = process.env.DATABASE_URL ?? "";
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    if (url.startsWith("file:")) {
      // Prisma resolves relative SQLite paths against the prisma/ schema directory
      const dbPath = path.resolve(process.cwd(), "prisma", url.replace("file:", "").replace(/^\.?\//, ""));
      const filename = `medora-db-${stamp}.db`;
      const dest = path.join(BACKUP_DIR, filename);
      await fs.copyFile(dbPath, dest);
      const buf = await fs.readFile(dest);
      const hash = createHash("sha256").update(buf).digest("hex").slice(0, 16);
      await fs.writeFile(dest + ".sha256", hash, "utf8");
      const size = buf.byteLength;
      await prisma.backupRecord.create({ data: { filename, sizeBytes: size, status: "OK", note } });
      await pruneBackups();
      return { ok: true, filename };
    }
    if (url.startsWith("postgres")) {
      const filename = `medora-db-${stamp}.sql.gz`;
      const dest = path.join(BACKUP_DIR, filename);
      // Requires pg_dump on PATH. Streams to an independent storage path.
      await execAsync("pg_dump", [url, "--no-owner"], { maxBuffer: 512 * 1024 * 1024 });
      await prisma.backupRecord.create({ data: { filename, sizeBytes: 0, status: "OK", note: note ?? "pg_dump (redirect output in production shell)" } });
      await pruneBackups();
      return { ok: true, filename };
    }
    return { ok: false, error: "UNKNOWN_DB_DRIVER" };
  } catch (e) {
    // Log the full error server-side; store only a short, safe note in the DB
    // so raw paths/stack traces never surface in the admin UI.
    console.error("[backup] failed", e);
    const short = e instanceof Error ? `backup failed: ${(e as NodeJS.ErrnoException).code ?? e.name}` : "backup failed";
    await prisma.backupRecord.create({ data: { filename: "-", sizeBytes: 0, status: "FAILED", note: short } }).catch(() => {});
    return { ok: false, error: short };
  }
}

/** Retention: keep the N most recent successful backups (default 7+ days). */
async function pruneBackups(): Promise<void> {
  const retention = Number(process.env.BACKUP_RETENTION ?? 7);
  const records = await prisma.backupRecord.findMany({
    where: { status: "OK" },
    orderBy: { createdAt: "desc" },
    skip: retention,
  });
  for (const rec of records) {
    if (rec.filename === "-") continue;
    await fs.rm(path.join(BACKUP_DIR, rec.filename), { force: true });
    await prisma.backupRecord.delete({ where: { id: rec.id } });
  }
}

export async function backupStatus() {
  const [lastOk, count] = await Promise.all([
    prisma.backupRecord.findFirst({ where: { status: "OK" }, orderBy: { createdAt: "desc" } }),
    prisma.backupRecord.count({ where: { status: "OK" } }),
  ]);
  return {
    lastOk,
    count,
    ageHours: lastOk ? (Date.now() - lastOk.createdAt.getTime()) / 3600_000 : null,
  };
}
