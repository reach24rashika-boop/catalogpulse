import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { LoginForm } from "@/components/LoginForm";

export const metadata: Metadata = {
  title: "Sign In",
};

export default async function LoginPage() {
  const session = await getSession();
  if (session) {
    redirect("/dashboard");
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-4 py-10 bg-slate-50">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-sm p-6 sm:p-8">
        <div className="mb-6">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-700 bg-blue-50 border border-blue-200 rounded px-2 py-0.5 mb-3">
            B2B Catalog Operations
          </div>
          <h1 className="text-xl font-semibold text-slate-900">Sign in to CatalogPulse</h1>
          <p className="text-sm text-slate-600 mt-1">
            Manage product catalogs, bulk CSV imports, and role-based audit workflows.
          </p>
        </div>

        <LoginForm />
      </div>
    </main>
  );
}
