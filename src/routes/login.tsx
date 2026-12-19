import { useState } from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { GROK_PROVIDERS, authClient, authEnabled, rememberSessionToken, signIn } from "@/lib/auth/client";
import { Shell } from "@/components/shell";

export const Route = createFileRoute("/login")({ component: Login });

function Login() {
  const router = useRouter();
  const [mode, setMode] = useState<"in" | "up">("up");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    const result = mode === "up"
      ? await authClient.signUp.email({ email, password, name, callbackURL: "/" })
      : await authClient.signIn.email({ email, password, callbackURL: "/" });
    if (result.error) {
      setError(result.error.message ?? "Could not sign in.");
      setPending(false);
      return;
    }
    const issued = (result.data as { token?: string } | null)?.token;
    if (issued) rememberSessionToken(issued);
    await router.invalidate();
    await router.navigate({ to: "/" });
  }

  return (
    <Shell>
      <div className="mx-auto max-w-md px-4 py-12">
        <p className="eyebrow">Account</p>
        <h1 className="mt-2 font-display text-4xl">Come aboard</h1>
        <p className="mt-2 text-sm text-muted">Hosts and renters share one harbor. The first account runs the operator desk.</p>
        {authEnabled ? (
          <>
            <form onSubmit={(event) => void submit(event)} className="mt-6 grid gap-3">
              {mode === "up" ? (
                <label className="text-sm font-semibold">
                  Name
                  <input className="field mt-1" value={name} onChange={(e) => setName(e.target.value)} required />
                </label>
              ) : null}
              <label className="text-sm font-semibold">
                Email
                <input className="field mt-1" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </label>
              <label className="text-sm font-semibold">
                Password
                <input className="field mt-1" type="password" autoComplete={mode === "up" ? "new-password" : "current-password"} minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required />
              </label>
              {error ? <p className="text-sm font-semibold text-orange">{error}</p> : null}
              <button type="submit" className="btn btn-primary" disabled={pending}>
                {pending ? "Working…" : mode === "up" ? "Create account" : "Sign in"}
              </button>
              <button
                type="button"
                className="min-h-11 text-sm font-semibold underline-offset-4 hover:underline"
                onClick={() => setMode(mode === "up" ? "in" : "up")}
              >
                {mode === "up" ? "I already have an account" : "Need an account?"}
              </button>
            </form>
            <p className="my-6 text-center text-xs font-semibold uppercase tracking-widest text-muted">or</p>
            <div className="grid gap-2">
              {GROK_PROVIDERS.map((provider) => (
                <button
                  key={provider.providerId}
                  type="button"
                  className="btn btn-ghost w-full"
                  onClick={() => {
                    setError("");
                    void signIn(provider.providerId, { callbackURL: "/" }).catch((err: unknown) => {
                      const message = err instanceof Error ? err.message : "Could not open sign-in.";
                      setError(
                        /pop-up|popup|blocked/i.test(message)
                          ? "Your phone blocked the sign-in window. Use email above instead."
                          : message,
                      );
                    });
                  }}
                >
                  Continue with {provider.label}
                </button>
              ))}
            </div>
          </>
        ) : (
          <p className="mt-6 text-sm text-muted">Sign-in is disabled.</p>
        )}
      </div>
    </Shell>
  );
}
