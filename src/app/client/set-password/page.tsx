"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { ApiClientError, apiPost } from "@/lib/api-client";

function SetPasswordForm() {
  const router = useRouter();
  const { update } = useSession();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("Choose a password of at least 8 characters.");
      return;
    }
    if (password === "1234") {
      setError("Choose a password other than 1234.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSaving(true);
    try {
      await apiPost("/api/client/password", { password, confirmPassword });
      await update({ mustChangePassword: false });
      router.push("/client/dashboard");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not save the password.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="afc-login-page afc-gradient-bg flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-md">
        <Card title="Choose your password" subtitle="You signed in with 1234 for the first time">
          <form className="space-y-4" onSubmit={handleSubmit}>
            <p className="text-sm text-afc-light-grey">
              This password replaces 1234. The next time you sign in, use the new one.
            </p>
            <Input
              label="New password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
            <Input
              label="Confirm password"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              required
            />
            {error ? <p className="text-sm text-afc-red">{error}</p> : null}
            <Button type="submit" fullWidth loading={saving}>Save password</Button>
          </form>
        </Card>
      </div>
    </div>
  );
}

export default function SetPasswordPage() {
  return (
    <AuthGuard requiredRole="CLIENT">
      <SetPasswordForm />
    </AuthGuard>
  );
}
