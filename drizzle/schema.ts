import { index, int, json, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/** Product identity and packaging-evidence metadata. Image bytes live in managed object storage. */
export const products = mysqlTable(
  "products",
  {
    id: int("id").autoincrement().primaryKey(),
    ownerId: int("ownerId").notNull(),
    brandName: varchar("brandName", { length: 160 }).notNull(),
    productName: varchar("productName", { length: 240 }).notNull(),
    imageUrl: text("imageUrl").notNull(),
    imageKey: varchar("imageKey", { length: 512 }).notNull(),
    fileName: varchar("fileName", { length: 255 }).notNull(),
    mimeType: varchar("mimeType", { length: 100 }).notNull(),
    manufacturingDetails: json("manufacturingDetails"),
    countryOfOrigin: varchar("countryOfOrigin", { length: 120 }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [index("products_owner_created_idx").on(table.ownerId, table.createdAt)],
);

/** Structured declaration check and review outcome for a product inspection. */
export const inspections = mysqlTable(
  "inspections",
  {
    id: int("id").autoincrement().primaryKey(),
    inspectionCode: varchar("inspectionCode", { length: 48 }).notNull().unique(),
    ownerId: int("ownerId").notNull(),
    productId: int("productId").notNull(),
    status: mysqlEnum("status", ["COMPLIANT", "NON_COMPLIANT", "REVIEW"]).notNull().default("REVIEW"),
    detectedDeclarations: json("detectedDeclarations").notNull(),
    violations: json("violations").notNull(),
    analysisVersion: varchar("analysisVersion", { length: 80 }).notNull().default("labelguard-demo-v1"),
    reviewedAt: timestamp("reviewedAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  (table) => [
    index("inspections_owner_created_idx").on(table.ownerId, table.createdAt),
    index("inspections_product_idx").on(table.productId),
    index("inspections_status_idx").on(table.status),
  ],
);

export type Product = typeof products.$inferSelect;
export type InsertProduct = typeof products.$inferInsert;
export type Inspection = typeof inspections.$inferSelect;
export type InsertInspection = typeof inspections.$inferInsert;
