"use client";

import Image from "next/image";
import Link from "next/link";
import React from "react";
import { useMutation } from "@apollo/client/react";
import { FOLLOW_USER } from "@/graphql/mutations/user/FollowUser";
import { useUserStore } from "@/store/userStore";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { UserCheck, UserPlus, Loader2 } from "lucide-react";

function SidebarContact({
  user,
}: {
  user: { id: string; firstname: string; lastname?: string; avatarUrl?: string; isFollowing?: boolean };
}) {
  const [followUser, { loading }] = useMutation(FOLLOW_USER);
  const { removeUserFromToFollow } = useUserStore();

  const handleFollow = (followingId: string) => {
    if (!followingId) return;

    followUser({
      variables: { followingId },
      onCompleted(data: any) {
        if (data.followUser) {
          removeUserFromToFollow(followingId);
        }
      },
    });
  };

  return (
    <div className="flex items-center justify-between px-4 py-3 hover:bg-white/[0.03] transition-colors group">
      <Link href={`/profile/${user.id}`} className="flex items-center gap-3 min-w-0 flex-1 pr-2">
        <div className="relative h-10 w-10 shrink-0 rounded-full overflow-hidden border border-border/60">
          <Image
            src={user.avatarUrl || "/noAvatar.png"}
            alt={user.firstname}
            width={40}
            height={40}
            className="object-cover h-full w-full"
          />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-bold text-foreground truncate hover:underline">
            {user.firstname} {user.lastname || ""}
          </p>
          <p className="text-[13px] text-muted-foreground truncate">
            @{user.firstname?.toLowerCase()}
          </p>
        </div>
      </Link>
      <Button
        size="sm"
        className={
          user.isFollowing
            ? "h-8 rounded-full text-xs font-bold px-4 shrink-0 bg-transparent border border-border text-foreground hover:bg-destructive/10 hover:text-destructive hover:border-destructive/40 transition-colors cursor-pointer"
            : "h-8 rounded-full text-xs font-bold px-4 shrink-0 bg-[#EFF3F4] text-[#0F1419] hover:bg-[#D7DBDC] transition-colors cursor-pointer"
        }
        disabled={loading}
        onClick={() => handleFollow(user.id)}
      >
        {loading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : user.isFollowing ? (
          "Following"
        ) : (
          "Follow"
        )}
      </Button>
    </div>
  );
}

export const RightSideLoading = () => {
  return [...Array(4)].map((_, i) => (
    <div key={i} className="flex items-center justify-between p-2 animate-pulse gap-3">
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <Skeleton className="h-10 w-10 rounded-full bg-muted/40 shrink-0" />
        <div className="space-y-1.5 flex-1 min-w-0">
          <Skeleton className="h-3.5 w-24 bg-muted/40 rounded" />
          <Skeleton className="h-3 w-16 bg-muted/30 rounded" />
        </div>
      </div>
      <Skeleton className="h-7 w-16 rounded-full bg-muted/40 shrink-0" />
    </div>
  ));
};

export default SidebarContact;
