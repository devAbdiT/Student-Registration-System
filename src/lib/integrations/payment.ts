/**
 * Payment gateway adapter interface + mock.
 *
 * IMPORTANT: Disabled by default (`PAYMENT_GATEWAY_ENABLED=false`).
 * Do NOT connect a live provider (e.g. Chapa / Telebirr / CBE Birr) until
 * formally approved by JIT leadership and verified against the provider's
 * current official API documentation.
 */

export interface PaymentInitRequest {
  reference: string;
  amountEtb: number;
  payerEmail: string;
  description: string;
}

export interface PaymentInitResponse {
  provider: string;
  reference: string;
  status: "MOCK_PENDING" | "PENDING";
  checkoutUrl: string;
}

export interface PaymentGatewayAdapter {
  readonly name: string;
  initiatePayment(req: PaymentInitRequest): Promise<PaymentInitResponse>;
}

export function isPaymentGatewayEnabled(
  raw = process.env.PAYMENT_GATEWAY_ENABLED
): boolean {
  return raw?.trim().toLowerCase() === "true";
}

class MockPaymentGatewayAdapter implements PaymentGatewayAdapter {
  readonly name = "mock-payment";

  async initiatePayment(req: PaymentInitRequest): Promise<PaymentInitResponse> {
    if (!isPaymentGatewayEnabled()) {
      throw new Error(
        "Payment gateway is disabled pending official university approval."
      );
    }
    if (req.amountEtb <= 0) {
      throw new Error("Payment amount must be positive.");
    }
    return {
      provider: this.name,
      reference: req.reference,
      status: "MOCK_PENDING",
      checkoutUrl: `https://mock-payments.local/checkout/${encodeURIComponent(req.reference)}`,
    };
  }
}

export function getPaymentGatewayAdapter(): PaymentGatewayAdapter {
  return new MockPaymentGatewayAdapter();
}
