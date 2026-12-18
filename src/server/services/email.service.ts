interface ClientVerificationEmail {
  to: string;
  name: string;
  verifyUrl: string;
  loginUrl: string;
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function verificationLetter(input: ClientVerificationEmail) {
  const name = escapeHtml(input.name);
  const email = escapeHtml(input.to);
  const verifyUrl = escapeHtml(input.verifyUrl);
  const loginUrl = escapeHtml(input.loginUrl);

  const text = [
    `Hello ${input.name},`,
    "",
    "Anwar Greige has opened your athlete account at Adrenaline Fitness Center.",
    "",
    "Please complete the three steps below.",
    "",
    "1. Verify your email",
    input.verifyUrl,
    "",
    "2. Sign in",
    input.loginUrl,
    `Email: ${input.to}`,
    "First password: 1234",
    "",
    "3. Choose your own password",
    "The platform will ask you to replace 1234 before you continue.",
    "Every later sign-in uses the password you choose.",
    "",
    "If you were not expecting this account, you can ignore this message.",
    "",
    "Adrenaline Fitness Center",
  ].join("\n");

  const html = `<!DOCTYPE html>
<html lang="en">
  <body style="margin:0;padding:0;background:#f4f1ea;font-family:Georgia,'Times New Roman',serif;color:#1c1915;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f4f1ea;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border:1px solid #e6dfd2;">
            <tr>
              <td style="background:#14120f;padding:28px 32px;">
                <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:12px;letter-spacing:0.18em;text-transform:uppercase;color:#f0b429;">Adrenaline Fitness Center</p>
                <h1 style="margin:12px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:28px;line-height:1.2;font-weight:normal;color:#ffffff;">Your athlete account</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:32px;">
                <p style="margin:0 0 16px;font-size:16px;line-height:1.6;">Hello ${name},</p>
                <p style="margin:0 0 24px;font-size:16px;line-height:1.6;">Anwar Greige has opened your athlete account. Please complete the three steps below. The link is valid for 72 hours.</p>
                <p style="margin:0 0 8px;font-family:Arial,Helvetica,sans-serif;font-size:12px;letter-spacing:0.14em;text-transform:uppercase;color:#8a8175;">Step 1</p>
                <p style="margin:0 0 16px;font-size:16px;line-height:1.6;">Verify this email address.</p>
                <p style="margin:0 0 28px;">
                  <a href="${verifyUrl}" style="display:inline-block;background:#f0b429;color:#14120f;font-family:Arial,Helvetica,sans-serif;font-size:14px;font-weight:bold;text-decoration:none;padding:12px 20px;">Verify my email</a>
                </p>
                <p style="margin:0 0 8px;font-family:Arial,Helvetica,sans-serif;font-size:12px;letter-spacing:0.14em;text-transform:uppercase;color:#8a8175;">Step 2</p>
                <p style="margin:0 0 12px;font-size:16px;line-height:1.6;">Sign in for the first time with the details below.</p>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 28px;background:#faf7f2;border:1px solid #e6dfd2;">
                  <tr><td style="padding:14px 16px;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#8a8175;">Sign-in page</td><td style="padding:14px 16px;font-size:14px;"><a href="${loginUrl}" style="color:#14120f;">${loginUrl}</a></td></tr>
                  <tr><td style="padding:14px 16px;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#8a8175;border-top:1px solid #e6dfd2;">Email</td><td style="padding:14px 16px;font-size:14px;border-top:1px solid #e6dfd2;">${email}</td></tr>
                  <tr><td style="padding:14px 16px;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#8a8175;border-top:1px solid #e6dfd2;">First password</td><td style="padding:14px 16px;font-size:14px;border-top:1px solid #e6dfd2;">1234</td></tr>
                </table>
                <p style="margin:0 0 8px;font-family:Arial,Helvetica,sans-serif;font-size:12px;letter-spacing:0.14em;text-transform:uppercase;color:#8a8175;">Step 3</p>
                <p style="margin:0 0 24px;font-size:16px;line-height:1.6;">Choose your own password before you continue. It must be at least 8 characters and it cannot be 1234. Every later sign-in uses the password you choose.</p>
                <p style="margin:0;font-size:14px;line-height:1.6;color:#6b645c;">If you were not expecting this account, you can ignore this message.</p>
              </td>
            </tr>
            <tr>
              <td style="padding:20px 32px;border-top:1px solid #e6dfd2;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.5;color:#8a8175;">Adrenaline Fitness Center</td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { text, html };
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

  const letter = verificationLetter(input);
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [input.to],
      subject: "Your Adrenaline Fitness Center account",
      text: letter.text,
      html: letter.html,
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
