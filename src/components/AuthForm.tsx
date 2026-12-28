"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { NAME } from "@/lib/name";

export function AuthForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const isNew = mode === "sign-up";
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email")), password = String(form.get("password"));
    setBusy(true);
    setError("");
    const { error } = isNew
      ? await authClient.signUp.email({ name: String(form.get("name")).trim(), email, password })
      : await authClient.signIn.email({ email, password });
    if (error) {
      setError(error.status === 429 ? "Too many tries. Wait a few seconds and try again." : error.message || `Couldn't reach ${NAME}. Check your connection and try again.`);
      setBusy(false);
      return;
    }
    router.push("/trips");
    router.refresh();
  }
  const field = (name: string, label: string, props: React.ComponentProps<"input">) => (
    <label className="block font-semibold">{label}<input name={name} required className="field mt-1.5 text-lg font-medium" {...props} /></label>
  );
  return (
    <main className="px-4 pb-16 pt-[3vh] sm:px-8">
      <h1 className="display text-[clamp(2.9rem,8.2vw,6.4rem)]">{isNew ? "Come aboard" : "Welcome back"}</h1>
      <form onSubmit={submit} className="panel mt-8 max-w-md space-y-4 rounded-3xl p-6 sm:p-8">
        {isNew && field("name", "Name", { autoComplete: "name", maxLength: 60 })}
        {field("email", "Email", { type: "email", autoComplete: "email" })}
        {field("password", isNew ? "Password, at least 8 characters" : "Password", { type: "password", minLength: 8, autoComplete: isNew ? "new-password" : "current-password" })}
        {error && <p role="alert" className="font-bold">{error}</p>}
        <button className="btn min-h-13 w-full text-lg" disabled={busy}>{isNew ? "Create account" : "Sign in"}</button>
      </form>
      <p className="mt-5 text-lg font-medium">{isNew ? "Already have an account? " : "New here? "}<Link className="link font-bold" href={isNew ? "/sign-in" : "/sign-up"}>{isNew ? "Sign in" : "Create an account"}</Link></p>
      {isNew && <p className="mt-2 max-w-md font-medium">Trips you planned as a guest come with you.</p>}
    </main>
  );
}
