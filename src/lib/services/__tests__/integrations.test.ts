import { describe, expect, it } from "vitest";
import {
  hashApiKey,
  signWebhookPayload,
  verifyApiKey,
  verifyWebhookSignature,
} from "@/lib/integrations/api-keys";
import {
  checkFinanceWithResilience,
  getFinanceClearanceAdapter,
} from "@/lib/integrations/finance";
import {
  checkLibraryWithResilience,
  getLibraryStatusAdapter,
} from "@/lib/integrations/library";
import {
  getPaymentGatewayAdapter,
  isPaymentGatewayEnabled,
} from "@/lib/integrations/payment";
import {
  IntegrationUnavailableError,
  withTimeoutAndRetry,
} from "@/lib/integrations/resilience";
import { getSsoProvider } from "@/lib/integrations/sso";

describe("integration adapters (mocks)", () => {
  it("supports mock SSO login flow", async () => {
    const sso = getSsoProvider();
    expect(sso.isConfigured()).toBe(true);
    expect(sso.getAuthorizationUrl("st1", "http://localhost/cb")).toContain("state=st1");
    const profile = await sso.exchangeCode("abebe");
    expect(profile.email).toBe("abebe@ju.edu.et");
  });

  it("checks finance clearance and flags unpaid hold case", async () => {
    const clear = await checkFinanceWithResilience("JIT/STD/2025/001");
    expect(clear.isCleared).toBe(true);
    expect(clear.shouldPlaceHold).toBe(false);

    const unpaid = await getFinanceClearanceAdapter().checkClearance("JIT/STD/2025/999");
    expect(unpaid.isCleared).toBe(false);
    expect(unpaid.shouldPlaceHold).toBe(true);
  });

  it("checks library clearance and flags overdue book case", async () => {
    const clear = await checkLibraryWithResilience("JIT/STD/2025/001");
    expect(clear.isCleared).toBe(true);

    const overdue = await getLibraryStatusAdapter().checkStatus("JIT/STD/2025/888");
    expect(overdue.isCleared).toBe(false);
    expect(overdue.overdueBooks).toBe(1);
  });

  it("keeps payment gateway disabled by default", async () => {
    expect(isPaymentGatewayEnabled(undefined)).toBe(false);
    await expect(
      getPaymentGatewayAdapter().initiatePayment({
        reference: "REF-1",
        amountEtb: 100,
        payerEmail: "a@ju.edu.et",
        description: "Test",
      })
    ).rejects.toThrow(/disabled pending official university approval/i);
  });
});

describe("resilience (timeouts & retries)", () => {
  it("retries transient failures and succeeds", async () => {
    let attempts = 0;
    const val = await withTimeoutAndRetry({
      name: "Flaky Service",
      retries: 2,
      retryDelayMs: 1,
      fn: async () => {
        attempts++;
        if (attempts < 2) throw new Error("temp error");
        return "ok";
      },
    });
    expect(val).toBe("ok");
    expect(attempts).toBe(2);
  });

  it("throws friendly IntegrationUnavailableError when all retries fail", async () => {
    await expect(
      withTimeoutAndRetry({
        name: "Down Service",
        retries: 1,
        retryDelayMs: 1,
        fn: async () => {
          throw new Error("connection refused");
        },
      })
    ).rejects.toBeInstanceOf(IntegrationUnavailableError);
  });
});

describe("public API keys & webhook signing", () => {
  it("verifies hashed API keys in constant time", () => {
    const raw = "jit_live_test_key_123";
    const expectedHash = hashApiKey(raw);
    expect(verifyApiKey(raw, expectedHash)).toBe(true);
    expect(verifyApiKey("wrong_key", expectedHash)).toBe(false);
    expect(verifyApiKey(null, expectedHash)).toBe(false);
  });

  it("signs and verifies HMAC-SHA256 webhook payloads", () => {
    const body = JSON.stringify({ event: "registration.confirmed", id: "r1" });
    const sig = signWebhookPayload(body, "whsec_test");
    expect(verifyWebhookSignature(body, sig, "whsec_test")).toBe(true);
    expect(verifyWebhookSignature(body, sig, "wrong_secret")).toBe(false);
  });
});
