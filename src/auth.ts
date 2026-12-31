import NextAuth from "next-auth";
import GitHub from "next-auth/providers/github";
import Google from "next-auth/providers/google";
import LinkedIn from "next-auth/providers/linkedin";
import { OneSheetAdapter } from "@/lib/auth/adapter";
import { SESSION_COOKIE } from "@/lib/auth/csrf";
import { getUserById } from "@/lib/auth/users";
import { sql } from "@/lib/db";
import { hashToken } from "@/lib/auth/tokens";

function authSecret(): string {
  return process.env.AUTH_SECRET?.trim() || process.env.NEXTAUTH_SECRET?.trim() || "onesheet-demo-auth-secret";
}

function oauthProviders() {
  const providers = [];
  if (process.env.AUTH_GOOGLE_ID?.trim() && process.env.AUTH_GOOGLE_SECRET?.trim()) {
    providers.push(Google({ allowDangerousEmailAccountLinking: true }));
  }
  if (
    (process.env.AUTH_GITHUB_ID?.trim() || process.env.GITHUB_CLIENT_ID?.trim()) &&
    (process.env.AUTH_GITHUB_SECRET?.trim() || process.env.GITHUB_CLIENT_SECRET?.trim())
  ) {
    providers.push(
      GitHub({
        clientId: process.env.AUTH_GITHUB_ID?.trim() || process.env.GITHUB_CLIENT_ID,
        clientSecret: process.env.AUTH_GITHUB_SECRET?.trim() || process.env.GITHUB_CLIENT_SECRET,
        allowDangerousEmailAccountLinking: true,
      }),
    );
  }
  if (process.env.AUTH_LINKEDIN_ID?.trim() && process.env.AUTH_LINKEDIN_SECRET?.trim()) {
    providers.push(LinkedIn({ allowDangerousEmailAccountLinking: true }));
  }
  return providers;
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  secret: authSecret(),
  adapter: OneSheetAdapter(),
  session: { strategy: "database", maxAge: 60 * 60 * 24 * 14 },
  trustHost: true,
  providers: oauthProviders(),
  cookies: {
    sessionToken: {
      name: SESSION_COOKIE,
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: process.env.NODE_ENV === "production",
      },
    },
  },
  pages: {
    signIn: "/signin",
  },
  callbacks: {
    async signIn({ user }) {
      if (!user.email) return false;
      return true;
    },
    async session({ session, user }) {
      session.user.id = user.id;
      return session;
    },
  },
  events: {
    async signIn({ user }) {
      if (!user.id) return;
      const record = await getUserById(user.id);
      if (record?.totpEnabled) {
        await sql("update sessions set two_factor_ok = false where user_id = $1 and two_factor_ok = true and created_at > now() - interval '2 minutes'", [
          user.id,
        ]);
      }
    },
  },
});

export async function markLatestOauthSessionPending(userId: string, sessionToken: string): Promise<void> {
  await sql("update sessions set two_factor_ok = false where user_id = $1 and session_token_hash = $2", [
    userId,
    hashToken(sessionToken),
  ]);
}
