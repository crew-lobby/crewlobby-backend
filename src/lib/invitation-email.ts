type InvitationEmailInput = {
  organizationName: string;
  inviterName: string;
  invitationLink: string;
};

/** Names come from users, so they must not be able to inject HTML into the email. */
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildInvitationEmailHtml({
  organizationName,
  inviterName,
  invitationLink,
}: InvitationEmailInput): string {
  const inviter = escapeHtml(inviterName);
  const organization = escapeHtml(organizationName);
  const link = escapeHtml(invitationLink);

  return `
    <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
      <p>Hi,</p>
      <p><strong>${inviter}</strong> invited you to join <strong>${organization}</strong> on CrewLobby.</p>
      <p>
        <a
          href="${link}"
          style="display: inline-block; padding: 10px 20px; background: #111827; color: #ffffff; text-decoration: none; border-radius: 8px;"
        >
          View invitation
        </a>
      </p>
      <p>If the button doesn't work, copy and paste this link into your browser:</p>
      <p>${link}</p>
    </div>
  `;
}