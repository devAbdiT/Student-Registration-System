import { withTimeoutAndRetry } from "@/lib/integrations/resilience";

/**
 * Finance clearance adapter feeding academic holds (API or scheduled CSV).
 * Credentials live ONLY in environment variables (FINANCE_API_URL, FINANCE_API_KEY).
 */

export interface FinanceClearanceResult {
  institutionalId: string;
  isCleared: boolean;
  outstandingBalanceEtb: number;
  shouldPlaceHold: boolean;
  reason?: string;
}

export interface FinanceClearanceAdapter {
  readonly name: string;
  checkClearance(institutionalId: string): Promise<FinanceClearanceResult>;
}

class MockFinanceClearanceAdapter implements FinanceClearanceAdapter {
  readonly name = "mock-finance";

  async checkClearance(institutionalId: string): Promise<FinanceClearanceResult> {
    const normalized = institutionalId.trim().toUpperCase();
    // Deterministic mock: IDs ending in "999" simulate an unpaid tuition hold.
    if (normalized.endsWith("999")) {
      return {
        institutionalId: normalized,
        isCleared: false,
        outstandingBalanceEtb: 2500,
        shouldPlaceHold: true,
        reason: "Outstanding tuition balance (mock finance check).",
      };
    }
    return {
      institutionalId: normalized,
      isCleared: true,
      outstandingBalanceEtb: 0,
      shouldPlaceHold: false,
    };
  }
}

export function getFinanceClearanceAdapter(): FinanceClearanceAdapter {
  return new MockFinanceClearanceAdapter();
}

export async function checkFinanceWithResilience(
  institutionalId: string,
  adapter: FinanceClearanceAdapter = getFinanceClearanceAdapter()
): Promise<FinanceClearanceResult> {
  return withTimeoutAndRetry({
    name: "Finance clearance service",
    fn: () => adapter.checkClearance(institutionalId),
    timeoutMs: 4_000,
    retries: 2,
  });
}
