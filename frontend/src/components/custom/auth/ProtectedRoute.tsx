"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useLazyQuery } from "@apollo/client/react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";

import { GET_CURRENT_USER } from "@/graphql/queries/auth/getCurrentUser";
import { GetMeQuery } from "@/gql/graphql";
import { useUserStore } from "@/store/userStore";

const PUBLIC_ROUTES = [
  "/auth",
  "/auth/resetpassword",
  "/auth/verify",
];

const LoadingScreen = () => (
  <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center gap-6">
    <div className="h-10 w-10 rounded-full border-[3px] border-primary/25 border-t-primary animate-spin" />
    <p className="text-sm text-muted-foreground font-medium">Loading SocialHub…</p>
  </div>
);

type Props = {
  children: ReactNode;
};

const mapUser = (user: NonNullable<GetMeQuery["getme"]>) => ({
  id: user.id,
  firstname: user.firstname ?? "",
  lastname: user.lastname ?? "",
  email: user.email ?? "",
  avatarUrl: user.avatarUrl ?? undefined,
  lastSeenAt: user.lastSeenAt ? new Date(user.lastSeenAt) : undefined,
  bio: user.bio ?? undefined,
  verified: user.verified ?? false,
  isPrivate: user.isPrivate ?? false,
  isFollowing: (user as any).isFollowing ?? false,
  createdAt: user.createdAt ?? new Date().toISOString(),
  updatedAt: user.updatedAt ?? new Date().toISOString(),
});

export default function ProtectedRoute({ children }: Props) {
  const pathname = usePathname() ?? "/";
  const searchParams = useSearchParams();
  const router = useRouter();

  const { user, accessToken, setUser, clearAuth } = useUserStore();

  const [loading, setLoading] = useState(true);

  const isPublicRoute = useMemo(
    () => PUBLIC_ROUTES.some((route) => pathname.startsWith(route)),
    [pathname],
  );

  const redirectToAuth = useCallback(() => {
    const redirectParam = searchParams?.get("redirectTo") ?? undefined;
    const fallback = `${pathname}${(() => {
      const search = searchParams?.toString();
      if (!search) {
        return "";
      }
      const cleaned = new URLSearchParams(search);
      cleaned.delete("redirectTo");
      const remaining = cleaned.toString();
      return remaining ? `?${remaining}` : "";
    })()}`;

    const target = redirectParam ? decodeURIComponent(redirectParam) : fallback;

    if (!target || target.startsWith("/auth")) {
      router.replace("/auth");
      return;
    }

    router.replace(`/auth?redirectTo=${encodeURIComponent(target)}`);
  }, [pathname, router, searchParams]);

  const [
    fetchUser,
    { data: userData, loading: queryingUser, error: userError },
  ] = useLazyQuery<GetMeQuery>(GET_CURRENT_USER, {
    fetchPolicy: "network-only",
  });

  useEffect(() => {
    if (isPublicRoute) {
      setLoading(false);
      return;
    }

    if (user) {
      setLoading(false);
      return;
    }

    fetchUser().catch(() => {
      clearAuth();
      redirectToAuth();
      setLoading(false);
    });
  }, [
    clearAuth,
    fetchUser,
    isPublicRoute,
    redirectToAuth,
    user,
  ]);

  useEffect(() => {
    if (!userData) {
      return;
    }

    if (userData.getme) {
      setUser(mapUser(userData.getme));
      setLoading(false);
      return;
    }

    clearAuth();
    redirectToAuth();
    setLoading(false);
  }, [clearAuth, redirectToAuth, setUser, userData]);

  useEffect(() => {
    if (!userError) {
      return;
    }

    clearAuth();
    redirectToAuth();
    setLoading(false);
  }, [clearAuth, redirectToAuth, userError]);

  if (isPublicRoute) {
    return <>{children}</>;
  }

  if (loading || queryingUser) {
    return <LoadingScreen />;
  }

  return <>{children}</>;
}
