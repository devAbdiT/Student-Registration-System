/**
 * Pluggable SMS provider interface with a safe mock for development/staging.
 * Swap `MockSmsProvider` for a real Ethiopian gateway (e.g. AfroMessage / Twilio)
 * via SMS_PROVIDER env var without touching business logic.
 */

export interface SmsMessage {
  to: string;
  text: string;
}

export interface SmsProvider {
  readonly name: string;
  send(message: SmsMessage): Promise<{ ok: true; externalId: string }>;
}

class MockSmsProvider implements SmsProvider {
  readonly name = "mock";

  async send(message: SmsMessage): Promise<{ ok: true; externalId: string }> {
    if (process.env.NODE_ENV !== "production") {
      console.info(`[MOCK SMS] To: ${message.to} | Text: ${message.text}`);
    }
    return { ok: true, externalId: `mock-${Date.now()}` };
  }
}

export function getSmsProvider(): SmsProvider {
  // Additional providers can be selected here based on process.env.SMS_PROVIDER.
  return new MockSmsProvider();
}
