import { COOKIE_NAME } from "@shared/const";
import { z } from "zod";
import { listInspectionRecords, saveInspection } from "./db";
import { getSessionCookieOptions } from "./_core/cookies";
import { invokeLLM } from "./_core/llm";
import { systemRouter } from "./_core/systemRouter";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc";

const violationSchema = z.object({
  label: z.string().min(1).max(120),
  value: z.string().min(1).max(500),
  state: z.enum(["pass", "fail", "review"]),
  rule: z.string().min(1).max(500),
});

const createInspectionSchema = z.object({
  brandName: z.string().trim().min(1).max(160),
  productName: z.string().trim().min(1).max(240),
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  imageDataUrl: z.string().min(32).max(6_000_000),
  countryOfOrigin: z.string().trim().max(120).optional(),
  status: z.enum(["COMPLIANT", "NON_COMPLIANT", "REVIEW"]),
  detectedDeclarations: z.record(z.string(), z.unknown()),
  violations: z.array(violationSchema).min(1).max(30),
  analysisVersion: z.string().trim().min(1).max(80).optional(),
});

const visionFindingSchema = z.object({
  label: z.string().min(1).max(120),
  value: z.string().max(500),
  state: z.enum(["pass", "fail", "review"]),
  rule: z.string().min(1).max(500),
});

const visionAnalysisSchema = z.object({
  brandName: z.string().max(160),
  productName: z.string().max(240),
  mrp: z.string().max(500),
  netQuantity: z.string().max(500),
  manufacturingDate: z.string().max(500),
  manufacturerAddress: z.string().max(1000),
  countryOfOrigin: z.string().max(120),
  consumerCare: z.string().max(1000),
  status: z.enum(["COMPLIANT", "NON_COMPLIANT", "REVIEW"]),
  findings: z.array(visionFindingSchema).length(6),
});

const visionOutputSchema = {
  type: "object",
  properties: {
    brandName: { type: "string" },
    productName: { type: "string" },
    mrp: { type: "string" },
    netQuantity: { type: "string" },
    manufacturingDate: { type: "string" },
    manufacturerAddress: { type: "string" },
    countryOfOrigin: { type: "string" },
    consumerCare: { type: "string" },
    status: { type: "string", enum: ["COMPLIANT", "NON_COMPLIANT", "REVIEW"] },
    findings: {
      type: "array",
      minItems: 6,
      maxItems: 6,
      items: {
        type: "object",
        properties: {
          label: { type: "string" },
          value: { type: "string" },
          state: { type: "string", enum: ["pass", "fail", "review"] },
          rule: { type: "string" },
        },
        required: ["label", "value", "state", "rule"],
        additionalProperties: false,
      },
    },
  },
  required: ["brandName", "productName", "mrp", "netQuantity", "manufacturingDate", "manufacturerAddress", "countryOfOrigin", "consumerCare", "status", "findings"],
  additionalProperties: false,
} as const;

const analyzeLabelSchema = z.object({
  imageDataUrl: z.string().regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/, "Use a JPG, PNG, or WEBP evidence image.").max(6_000_000),
});

const visionInstruction = `You are LabelGuard Inspector, a precise assistant for reviewing Indian pre-packaged commodity labels.

Read only text that is visibly present in the supplied image. Never invent, infer, normalize, or complete an unreadable declaration. Use an empty string when the exact text cannot be read.

Extract brandName, productName, mrp including any tax statement, netQuantity exactly as printed, manufacturingDate, manufacturerAddress, countryOfOrigin, and consumerCare. Then return six findings covering Maximum Retail Price, Net quantity, Manufacturing date, Manufacturer address, Country of origin, and Consumer care.

For each finding, use state "pass" only when the required declaration is clearly visible and acceptable; use "fail" only for a clearly visible issue such as a quantity unit written as "gms" rather than "g"; otherwise use "review". Set status to COMPLIANT only if all six findings pass, NON_COMPLIANT if any finding fails, and REVIEW otherwise. Keep rule text concise, concrete, and evidence-based.`;

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  inspections: router({
    analyzeLabel: protectedProcedure
      .input(analyzeLabelSchema)
      .mutation(async ({ input }) => {
        const response = await invokeLLM({
          model: "gemini-3-flash-preview",
          max_tokens: 1800,
          messages: [
            { role: "system", content: visionInstruction },
            { role: "user", content: [
              { type: "text", text: "Analyze this package-label evidence and return only the required structured JSON." },
              { type: "image_url", image_url: { url: input.imageDataUrl, detail: "high" } },
            ] },
          ],
          response_format: { type: "json_schema", json_schema: { name: "labelguard_declaration_analysis", strict: true, schema: visionOutputSchema } },
        });
        const content = response.choices[0]?.message.content;
        if (typeof content !== "string") throw new Error("Gemini did not return a structured label analysis.");
        try {
          return visionAnalysisSchema.parse(JSON.parse(content));
        } catch (error) {
          console.warn("[Gemini Vision] Structured response validation failed:", error instanceof Error ? error.message : error);
          throw new Error("Gemini returned an invalid declaration analysis. Please review the label manually.");
        }
      }),
    list: protectedProcedure
      .input(z.object({ limit: z.number().int().min(1).max(100).default(100) }).default({ limit: 100 }))
      .query(({ ctx, input }) => listInspectionRecords(ctx.user.id, input.limit)),
    create: protectedProcedure
      .input(createInspectionSchema)
      .mutation(({ ctx, input }) => saveInspection(ctx.user.id, input)),
  }),
});

export type AppRouter = typeof appRouter;
