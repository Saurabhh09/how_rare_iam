import type { Metadata } from "next";
import { Suspense } from "react";
import { loginAction } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { MonoLabel } from "@/components/ui/primitives";
import { adminConfigured } from "@/lib/admin-auth";

// Per-request, private route: it must never be prerendered or cached at the CDN.
export const instant = false;

export const metadata: Metadata = {
  title: "Research console",
  robots: { index: false, follow: false },
};

const errors: Record<string, string> = {
  invalid: "Incorrect password.",
  unconfigured:
    "Admin access is not configured on this deployment. Set ADMIN_PASSWORD and ADMIN_COOKIE_SECRET.",
  unauthorised: "Your session expired. Sign in again.",
};

export default function AdminLoginPage({ searchParams }: PageProps<"/admin/login">) {
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-5 py-16">
      <MonoLabel>Restricted</MonoLabel>
      <h1 className="mt-4 text-[2rem] leading-tight">Research console</h1>
      <p className="mt-3 text-[0.875rem] leading-relaxed text-ink-soft">
        Question approval, evidence records and statistics recalculation. This
        area is not public and is excluded from indexing.
      </p>

      {!adminConfigured() && (
        <p className="mt-5 border border-amber/40 bg-amber-wash px-4 py-3 text-[0.8125rem] leading-relaxed text-[#6d4318]">
          ADMIN_PASSWORD and ADMIN_COOKIE_SECRET are not set for this
          deployment, so the console is unavailable.
        </p>
      )}

      <form action={loginAction} className="mt-7 space-y-3">
        <label className="block">
          <span className="label-mono text-ink-mute">Password</span>
          <input
            type="password"
            name="password"
            required
            autoComplete="current-password"
            className="mt-2 w-full border border-line bg-paper-raise px-3 py-2.5 text-[0.9375rem] outline-none focus:border-violet"
          />
        </label>
        <Button type="submit" className="w-full" disabled={!adminConfigured()}>
          Sign in
        </Button>
      </form>

      <Suspense fallback={null}>
        <LoginError searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function LoginError({ searchParams }: { searchParams: PageProps<"/admin/login">["searchParams"] }) {
  const params = await searchParams;
  const code = typeof params?.error === "string" ? params.error : null;
  if (!code || !errors[code]) return null;
  return (
    <p className="mt-4 border border-amber/40 bg-amber-wash px-4 py-3 text-[0.8125rem] leading-relaxed text-[#6d4318]">
      {errors[code]}
    </p>
  );
}
