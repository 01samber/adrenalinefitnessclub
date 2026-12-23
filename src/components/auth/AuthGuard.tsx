"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { LoadingState } from "@/components/ui/LoadingState";

interface AuthGuardProps {
  requiredRole?: "OWNER" | "CLIENT";
  children: React.ReactNode;
}

export function AuthGuard({ requiredRole, children }: AuthGuardProps) {
  const { data: session, status } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const needsPassword = session?.user.role === "CLIENT" && Boolean(session.user.mustChangePassword);
  const onPasswordPage = pathname === "/client/set-password";

  useEffect(() => {
    if (status === "loading") return;

    if (!session?.user) {
      router.replace("/login");
      return;
    }

    if (session.user.status === "FROZEN") {
      router.replace("/login");
      return;
    }

    if (needsPassword && !onPasswordPage) {
      router.replace("/client/set-password");
      return;
    }

    if (onPasswordPage && session.user.role === "CLIENT" && !needsPassword) {
      router.replace("/client/dashboard");
      return;
    }

    if (requiredRole && session.user.role !== requiredRole) {
      router.replace("/unauthorized");
    }
  }, [session, status, requiredRole, router, needsPassword, onPasswordPage]);

  if (status === "loading") {
    return <LoadingState fullScreen message="Verifying session..." />;
  }

  if (!session?.user || session.user.status === "FROZEN") {
    return <LoadingState fullScreen message="Redirecting to login..." />;
  }

  if (needsPassword && !onPasswordPage) {
    return <LoadingState fullScreen message="Choose your password..." />;
  }

  if (onPasswordPage && session.user.role === "CLIENT" && !needsPassword) {
    return <LoadingState fullScreen message="Opening your dashboard..." />;
  }

  if (requiredRole && session.user.role !== requiredRole) {
    return <LoadingState fullScreen message="Checking permissions..." />;
  }

  return <>{children}</>;
}
