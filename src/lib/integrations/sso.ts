/**
 * University Single Sign-On (SSO) adapter interface + safe development mock.
 * Secrets (SSO_CLIENT_ID, SSO_CLIENT_SECRET, SSO_ISSUER_URL) live ONLY in env vars.
 */

export interface SsoUserProfile {
  externalId: string;
  email: string;
  name: string;
  institutionalId?: string;
}

export interface SsoProvider {
  readonly name: string;
  isConfigured(): boolean;
  getAuthorizationUrl(state: string, redirectUri: string): string;
  exchangeCode(code: string): Promise<SsoUserProfile>;
}

class MockSsoProvider implements SsoProvider {
  readonly name = "mock-sso";

  isConfigured(): boolean {
    return true;
  }

  getAuthorizationUrl(state: string, redirectUri: string): string {
    return `${redirectUri}?mockSso=1&state=${encodeURIComponent(state)}`;
  }

  async exchangeCode(code: string): Promise<SsoUserProfile> {
    if (!code.trim()) {
      throw new Error("Missing SSO authorization code.");
    }
    return {
      externalId: `sso-${code}`,
      email: `${code.toLowerCase()}@ju.edu.et`,
      name: `Mock SSO User (${code})`,
    };
  }
}

export function getSsoProvider(): SsoProvider {
  return new MockSsoProvider();
}
