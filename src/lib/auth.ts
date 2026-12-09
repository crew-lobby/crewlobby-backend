import { betterAuth } from "better-auth";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { organization } from "better-auth/plugins";

import { db } from "../db/index.js";
import * as schema from "../db/schema/index.js";
import { ac, user, manager, admin, owner } from "./permissions.js";
import { buildInvitationLink } from "./invitation-link.js";
import { buildInvitationEmailHtml } from "./invitation-email.js";
import { sendEmail } from "./email.js";
import { env } from "../config/env.js";

export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL,
  trustedOrigins: [env.FRONTEND_URL],

  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      ...schema,
      user: schema.users,
    },
  }),

  emailAndPassword: {
    enabled: true,
  },

  // Throttles abuse (credential stuffing, mass sign-ups). Better Auth turns
  // this off in development, so it is enabled here on purpose.
  rateLimit: {
    enabled: true,
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-up/email": { window: 60, max: 5 },
      "/forget-password": { window: 60, max: 3 },
    },
  },

  advanced: {
    database: {
      generateId: "uuid",
    },
  },

  plugins: [
    organization({
      ac,
      roles: { user, manager, admin, owner },
      creatorRole: "owner",
      schema: {
        organization: {
          additionalFields: {
            addressLine1: { type: "string", required: true },
            addressLine2: { type: "string", required: false },
            city: { type: "string", required: true },
            state: { type: "string", required: true },
            country: { type: "string", required: true },
            zip: { type: "string", required: true },
            employeeCount: { type: "number", required: true },
            sector: { type: "string", required: true },
          },
        },
      },
      async sendInvitationEmail(data) {
        const invitationLink = buildInvitationLink(data.id);

        try {
          await sendEmail({
            to: data.email,
            subject: `You're invited to join ${data.organization.name} on CrewLobby`,
            html: buildInvitationEmailHtml({
              organizationName: data.organization.name,
              inviterName: data.inviter.user.name,
              invitationLink,
            }),
          });
        } catch (error) {
          console.error("Failed to send invitation email", error);
        }

        console.log(
          `Invite for ${data.email} -> org ${data.organization.name}: ${invitationLink}`
        );
      },
    }),
  ],
});