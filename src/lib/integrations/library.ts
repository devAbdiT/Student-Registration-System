import { withTimeoutAndRetry } from "@/lib/integrations/resilience";

/**
 * Campus library clearance adapter interface + safe mock.
 * Credentials live ONLY in env vars (LIBRARY_API_URL, LIBRARY_API_KEY).
 */

export interface LibraryClearanceResult {
  institutionalId: string;
  isCleared: boolean;
  overdueBooks: number;
  finesEtb: number;
}

export interface LibraryStatusAdapter {
  readonly name: string;
  checkStatus(institutionalId: string): Promise<LibraryClearanceResult>;
}

class MockLibraryStatusAdapter implements LibraryStatusAdapter {
  readonly name = "mock-library";

  async checkStatus(institutionalId: string): Promise<LibraryClearanceResult> {
    const normalized = institutionalId.trim().toUpperCase();
    // Deterministic mock: IDs ending in "888" simulate an overdue book.
    if (normalized.endsWith("888")) {
      return {
        institutionalId: normalized,
        isCleared: false,
        overdueBooks: 1,
        finesEtb: 150,
      };
    }
    return {
      institutionalId: normalized,
      isCleared: true,
      overdueBooks: 0,
      finesEtb: 0,
    };
  }
}

export function getLibraryStatusAdapter(): LibraryStatusAdapter {
  return new MockLibraryStatusAdapter();
}

export async function checkLibraryWithResilience(
  institutionalId: string,
  adapter: LibraryStatusAdapter = getLibraryStatusAdapter()
): Promise<LibraryClearanceResult> {
  return withTimeoutAndRetry({
    name: "Library service",
    fn: () => adapter.checkStatus(institutionalId),
    timeoutMs: 4_000,
    retries: 2,
  });
}
