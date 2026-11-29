"use client";

import React, { useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { GET_USERS_TO_FOLLOW } from "@/graphql/queries/user/getUsersToFollow";
import { useQuery } from "@apollo/client/react";
import { GetUsersToFollowQuery } from "@/gql/graphql";
import { RightSideFooterLinks } from "@/lib/links";
import SidebarContact, { RightSideLoading } from "./SidebarContact";
import { useUserStore } from "@/store/userStore";
import { useGeneralStore } from "@/store/generalStore";
import { Search, RefreshCw } from "lucide-react";

function RightSideBar() {
  const { data, loading, error, refetch } = useQuery<GetUsersToFollowQuery>(
    GET_USERS_TO_FOLLOW,
    {
      variables: { limit: 10, offset: 0 },
      fetchPolicy: "network-only",
      notifyOnNetworkStatusChange: true,
    }
  );

  const { usersToFollow, setUsersToFollow } = useUserStore();
  const { setShowPopup, setIsCollapsed, setSelectedPopUp } = useGeneralStore();

  useEffect(() => {
    if (!loading && data?.GetUsersToFollow?.users) {
      setUsersToFollow(data.GetUsersToFollow.users as any);
    }
  }, [loading, data, setUsersToFollow]);

  const year = new Date().getFullYear();

  return (
    <aside className="hidden lg:flex w-[350px] bg-background flex-col justify-between px-6 py-3 h-full overflow-y-auto shrink-0 select-none">
      <div className="space-y-4">
        {/* X-style Search Trigger */}
        <button
          type="button"
          onClick={() => {
            setShowPopup(true);
            setIsCollapsed(true);
            setSelectedPopUp("search");
          }}
          className="w-full flex items-center gap-3 px-4 py-2.5 rounded-full bg-secondary text-muted-foreground hover:bg-secondary/80 border border-transparent focus:border-primary transition-colors text-sm cursor-pointer"
        >
          <Search className="h-4 w-4 shrink-0" />
          <span>Search</span>
        </button>

        {/* Who to follow */}
        <div className="rounded-2xl bg-card border border-border/50 overflow-hidden">
          <div className="flex items-center justify-between px-4 pt-3.5 pb-2">
            <h2 className="text-[19px] font-extrabold text-foreground tracking-tight">
              Who to follow
            </h2>
            <button
              onClick={() => refetch()}
              disabled={loading}
              className="text-xs text-primary hover:underline font-medium cursor-pointer flex items-center gap-1 disabled:opacity-50"
              aria-label="Refresh suggested users"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>

          <div className="divide-y divide-border/40">
            {loading ? (
              <div className="p-2">
                <RightSideLoading />
              </div>
            ) : error ? (
              <p className="text-destructive text-xs py-4 text-center">Unable to load suggestions</p>
            ) : usersToFollow && usersToFollow.length > 0 ? (
              usersToFollow.slice(0, 5).map((u: any) => (
                <SidebarContact key={u.id} user={u} />
              ))
            ) : (
              <div className="text-center py-6 text-muted-foreground text-xs">
                No new users to follow
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="mt-6 pt-3 text-[12px] text-muted-foreground space-y-1.5 px-2">
        <div className="flex flex-wrap gap-x-3 gap-y-1">
          {RightSideFooterLinks.map((link) => (
            <button key={link.label} className="hover:underline transition-colors cursor-pointer">
              {link.label}
            </button>
          ))}
        </div>
        <p className="text-muted-foreground/70">© {year} SocialHub</p>
      </div>
    </aside>
  );
}

export default RightSideBar;
