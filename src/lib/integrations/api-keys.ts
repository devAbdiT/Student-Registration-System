import crypto from "node:crypto";

/**
 * Public API key hashing, constant-time verification, and HMAC-SHA256 webhook
 * signature helpers. Raw API keys and webhook secrets live ONLY in env vars.
 */

export function hashApiKey(rawKey: string): string {
  return crypto.createHash("sha256").update(rawKey).digest("hex");
}

export function verifyApiKey(rawKey: string | null, expectedHash: string | undefined): boolean {
  if (!rawKey || !expectedHash) return false;
  const candidate = Buffer.from(hashApiKey(rawKey), "hex");
  const expected = Buffer.from(expectedHash.trim(), "hex");
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

export function signWebhookPayload(payloadJson: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(payloadJson).digest("hex");
}

export function verifyWebhookSignature(
  payloadJson: string,
  signatureHex: string,
  secret: string
): boolean {
  if (!signatureHex || !secret) return false;
  const computed = Buffer.from(signWebhookPayload(payloadJson, secret), "hex");
  const provided = Buffer.from(signatureHex.trim(), "hex");
  if (computed.length !== provided.length) return false;
  return crypto.timingSafeEqual(computed, provided);
}
