"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ApiClientError, apiPost } from "@/lib/api-client";

export default function VerifyEmailPage() {
  const [status, setStatus] = useState<"working" | "done" | "error">("working");
  const [message, setMessage] = useState("Verifying your email…");

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("token") ?? "";
    if (!token) {
      setStatus("error");
      setMessage("This verification link is missing. Ask Anwar to send it again.");
      return;
    }

    let cancelled = false;
    async function verify() {
      try {
        await apiPost("/api/auth/verify-email", { token });
        if (!cancelled) {
          setStatus("done");
          setMessage("Your email is verified. Sign in with your email and the password 1234, then choose your own password.");
        }
      } catch (error) {
        if (!cancelled) {
          setStatus("error");
          setMessage(error instanceof ApiClientError ? error.message : "This verification link is no longer valid. Ask Anwar to send it again.");
        }
      }
    }

    void verify();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="afc-login-page afc-gradient-bg flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-md">
        <Card title="Email verification" subtitle="Adrenaline Fitness">
          <p className="text-sm text-afc-light-grey">{message}</p>
          {status === "done" ? (
            <Link href="/login" className="mt-5 inline-block">
              <Button>Sign in</Button>
            </Link>
          ) : null}
        </Card>
      </div>
    </div>
  );
}
