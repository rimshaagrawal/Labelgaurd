import { desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  inspections,
  InsertUser,
  products,
  users,
} from "../drizzle/schema";
import { ENV } from "./_core/env";
import { storagePut } from "./storage";

let _db: ReturnType<typeof drizzle> | null = null;

type StoredViolation = {
  label: string;
  value: string;
  state: "pass" | "fail" | "review";
  rule: string;
};

export type SaveInspectionInput = {
  brandName: string;
  productName: string;
  fileName: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  imageDataUrl: string;
  countryOfOrigin?: string;
  status: "COMPLIANT" | "NON_COMPLIANT" | "REVIEW";
  detectedDeclarations: Record<string, unknown>;
  violations: StoredViolation[];
  analysisVersion?: string;
};

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");

  const db = await getDb();
  if (!db) return;

  const values: InsertUser = { openId: user.openId, lastSignedIn: new Date() };
  const updateSet: Record<string, unknown> = { lastSignedIn: new Date() };

  for (const field of ["name", "email", "loginMethod"] as const) {
    if (user[field] !== undefined) {
      values[field] = user[field] ?? null;
      updateSet[field] = user[field] ?? null;
    }
  }

  values.role = user.role ?? (user.openId === ENV.ownerOpenId ? "admin" : "user");
  updateSet.role = values.role;

  await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result[0];
}

function decodeImageDataUrl(imageDataUrl: string): Uint8Array {
  const match = imageDataUrl.match(/^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!match?.[1]) throw new Error("Uploaded evidence must be a valid JPG, PNG, or WEBP image.");
  const bytes = Buffer.from(match[1], "base64");
  if (bytes.byteLength === 0 || bytes.byteLength > 4 * 1024 * 1024) {
    throw new Error("Evidence image must be between 1 byte and 4 MB.");
  }
  return bytes;
}

function makeInspectionCode() {
  const date = new Date().toISOString().slice(2, 10).replace(/-/g, "");
  const suffix = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `INSP-${date}-${suffix}`;
}

function safeFileName(fileName: string) {
  return fileName.toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "") || "label-evidence";
}

/** Upload evidence to managed storage, then save its metadata and structured outcome in one DB transaction. */
export async function saveInspection(ownerId: number, input: SaveInspectionInput) {
  const db = await getDb();
  if (!db) throw new Error("The database is temporarily unavailable. Please try again.");

  const imageBytes = decodeImageDataUrl(input.imageDataUrl);
  const storageKey = `inspections/${ownerId}/${Date.now()}-${safeFileName(input.fileName)}`;
  const storedEvidence = await storagePut(storageKey, imageBytes, input.mimeType);
  const inspectionCode = makeInspectionCode();

  const result = await db.transaction(async (tx) => {
    const productInsert = await tx.insert(products).values({
      ownerId,
      brandName: input.brandName,
      productName: input.productName,
      imageUrl: storedEvidence.url,
      imageKey: storedEvidence.key,
      fileName: input.fileName,
      mimeType: input.mimeType,
      manufacturingDetails: input.detectedDeclarations,
      countryOfOrigin: input.countryOfOrigin ?? null,
    });
    const productId = Number(productInsert[0].insertId);

    const inspectionInsert = await tx.insert(inspections).values({
      inspectionCode,
      ownerId,
      productId,
      status: input.status,
      detectedDeclarations: input.detectedDeclarations,
      violations: input.violations,
      analysisVersion: input.analysisVersion ?? "manual-declaration-v1",
    });

    return { id: Number(inspectionInsert[0].insertId), productId };
  });

  return { ...result, inspectionCode, evidenceUrl: storedEvidence.url, createdAt: new Date() };
}

/** List only the authenticated officer's records, newest first, joined with their product evidence. */
export async function listInspectionRecords(ownerId: number, limit = 100) {
  const db = await getDb();
  if (!db) return [];

  return db
    .select({ inspection: inspections, product: products })
    .from(inspections)
    .innerJoin(products, eq(inspections.productId, products.id))
    .where(eq(inspections.ownerId, ownerId))
    .orderBy(desc(inspections.createdAt))
    .limit(limit);
}
