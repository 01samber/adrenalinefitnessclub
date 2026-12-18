interface ClientVerificationEmail {
  to: string;
  name: string;
  verifyUrl: string;
  loginUrl: string;
}

export async function sendClientVerificationEmail(
  input: ClientVerificationEmail,
): Promise<{ sent: boolean; reason: string | null }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim() || "Adrenaline Fitness <onboarding@resend.dev>";

  if (!apiKey) {
    return {
      sent: false,
      reason: "Add a Resend API key so this athlete can receive the verification email.",
    };
  }

  const text = [
    `Hello ${input.name},`,
    "",
    "Anwar added you to Adrenaline Fitness.",
    "",
    "1. Verify your email by opening this link:",
    input.verifyUrl,
    "",
    "2. Sign in at",
    input.loginUrl,
    `Email: ${input.to}`,
    "Password the first time: 1234",
    "",
    "3. Choose your own password before you continue.",
    "The next time you sign in, use that new password.",
  ].join("\n");

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [input.to],
      subject: "Verify your Adrenaline Fitness account",
      text,
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    console.error("[email] verification send failed", response.status, body.slice(0, 300));
    return {
      sent: false,
      reason: "The verification email could not be sent. Check the email sender, then send it again from the athlete profile.",
    };
  }

  return { sent: true, reason: null };
}
