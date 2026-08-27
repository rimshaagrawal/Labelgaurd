import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

vi.mock("./db", () => ({
  listInspectionRecords: vi.fn(),
  saveInspection: vi.fn(),
}));

vi.mock("./_core/llm", () => ({
  invokeLLM: vi.fn(),
}));

import { listInspectionRecords, saveInspection } from "./db";
import { invokeLLM } from "./_core/llm";
import { appRouter } from "./routers";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createContext(): TrpcContext {
  const user: AuthenticatedUser = {
    id: 42,
    openId: "officer-42",
    name: "Test Officer",
    email: "officer@example.com",
    loginMethod: "manus",
    role: "user",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  return {
    user,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: vi.fn() } as unknown as TrpcContext["res"],
  };
}

const input = {
  brandName: "Kaveri Foods",
  productName: "Roasted Chana",
  fileName: "label.png",
  mimeType: "image/png" as const,
  imageDataUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB",
  countryOfOrigin: "India",
  status: "NON_COMPLIANT" as const,
  detectedDeclarations: { "Net quantity": "200 gms" },
  violations: [{ label: "Net quantity", value: "200 gms", state: "fail" as const, rule: "Use g" }],
};

describe("inspections router", () => {
  beforeEach(() => vi.clearAllMocks());

  it("saves inspection evidence under the authenticated officer", async () => {
    vi.mocked(saveInspection).mockResolvedValue({ id: 12, productId: 3, inspectionCode: "INSP-240827-TEST", evidenceUrl: "/manus-storage/evidence.png", createdAt: new Date() });
    const caller = appRouter.createCaller(createContext());

    const result = await caller.inspections.create(input);

    expect(saveInspection).toHaveBeenCalledWith(42, input);
    expect(result.inspectionCode).toBe("INSP-240827-TEST");
  });

  it("returns only the authenticated officer's saved record set", async () => {
    vi.mocked(listInspectionRecords).mockResolvedValue([]);
    const caller = appRouter.createCaller(createContext());

    await caller.inspections.list({ limit: 25 });

    expect(listInspectionRecords).toHaveBeenCalledWith(42, 25);
  });

  it("parses Gemini Vision output into a declaration-prefill result", async () => {
    vi.mocked(invokeLLM).mockResolvedValue({
      id: "vision-result",
      created: 0,
      model: "gemini-3-flash-preview",
      choices: [{
        index: 0,
        finish_reason: "stop",
        message: {
          role: "assistant",
          content: JSON.stringify({
            brandName: "Kaveri Foods",
            productName: "Roasted Chana",
            mrp: "₹ 84.00 inclusive of all taxes",
            netQuantity: "200 gms",
            manufacturingDate: "MFD 06/2026",
            manufacturerAddress: "Pune, Maharashtra",
            countryOfOrigin: "India",
            consumerCare: "1800 123 4567",
            status: "NON_COMPLIANT",
            findings: [
              { label: "Maximum Retail Price", value: "₹ 84.00 inclusive of all taxes", state: "pass", rule: "MRP declaration recorded" },
              { label: "Net quantity", value: "200 gms", state: "fail", rule: "Use standard SI unit: g" },
              { label: "Manufacturing date", value: "MFD 06/2026", state: "pass", rule: "Manufacturing declaration recorded" },
              { label: "Manufacturer address", value: "Pune, Maharashtra", state: "pass", rule: "Manufacturer details recorded" },
              { label: "Country of origin", value: "India", state: "pass", rule: "Origin declaration recorded" },
              { label: "Consumer care", value: "1800 123 4567", state: "pass", rule: "Consumer care details recorded" },
            ],
          }),
        },
      }],
    });
    const caller = appRouter.createCaller(createContext());

    const result = await caller.inspections.analyzeLabel({ imageDataUrl: input.imageDataUrl });

    expect(result).toMatchObject({ brandName: "Kaveri Foods", netQuantity: "200 gms", status: "NON_COMPLIANT" });
    expect(vi.mocked(invokeLLM)).toHaveBeenCalledWith(expect.objectContaining({ model: "gemini-3-flash-preview" }));
  });

  it("rejects malformed Gemini Vision output instead of returning unvalidated fields", async () => {
    vi.mocked(invokeLLM).mockResolvedValue({
      id: "malformed-result",
      created: 0,
      model: "gemini-3-flash-preview",
      choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: "{not-json}" } }],
    });
    const caller = appRouter.createCaller(createContext());

    await expect(caller.inspections.analyzeLabel({ imageDataUrl: input.imageDataUrl })).rejects.toThrow("Gemini returned an invalid declaration analysis");
  });
});
