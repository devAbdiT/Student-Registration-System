export function isEmailServiceConfigured(): boolean {
  return Boolean(
    process.env.RESEND_API_KEY?.trim() && process.env.EMAIL_FROM?.trim()
  );
}

interface SendEmailParams {
  to: string;
  subject: string;
  text: string;
  link?: string;
}

/**
 * Sends an email via Resend when configured; otherwise logs the link to the
 * server terminal in non-production environments so developers can test flows.
 */
export async function sendTransactionalEmail({
  to,
  subject,
  text,
  link,
}: SendEmailParams): Promise<void> {
  if (!isEmailServiceConfigured()) {
    if (process.env.NODE_ENV !== "production") {
      console.info(
        `\n[DEV EMAIL] To: ${to}\nSubject: ${subject}\n${text}${
          link ? `\nLink: ${link}` : ""
        }\n`
      );
    }
    return;
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM,
      to: [to],
      subject,
      text,
    }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    console.error(`Failed to send email (${response.status}): ${body}`);
    throw new Error("Failed to send email.");
  }
}
