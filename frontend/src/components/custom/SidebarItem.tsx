"use client";

import type React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

interface SidebarItemProps {
  icon: React.ReactNode;
  label: string;
  collapsed: boolean;
  image?: string;
  link?: string;
  badge?: React.ReactNode;
  onClick?: () => void;
}

export const SidebarItem = ({
  icon,
  label,
  collapsed,
  link,
  badge,
  onClick,
}: SidebarItemProps) => {
  const pathname = usePathname();
  const isActive = link ? (link === "/" ? pathname === "/" : pathname?.startsWith(link)) : false;

  const handleClick = () => {
    if (onClick) onClick();
  };

  const content = (
    <div
      className={cn(
        "group relative flex items-center gap-4 px-3.5 py-2.5 rounded-full text-[18px] transition-colors duration-150 cursor-pointer select-none w-fit xl:w-full",
        isActive
          ? "text-foreground font-bold"
          : "text-foreground/85 font-normal hover:bg-accent",
        collapsed && "justify-center px-3 w-12 h-12"
      )}
      onClick={handleClick}
      title={collapsed ? label : undefined}
    >
      <span className={cn("shrink-0 transition-transform duration-150", isActive ? "text-foreground stroke-[2.4]" : "text-foreground/85")}>
        {icon}
      </span>
      {!collapsed && (
        <span className="truncate flex-1 tracking-tight">{label}</span>
      )}
      {badge && (
        <div className={cn("ml-auto shrink-0", collapsed && "absolute top-1 right-1")}>
          {badge}
        </div>
      )}
    </div>
  );

  if (link) {
    return (
      <Link href={link} className="block outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-full">
        {content}
      </Link>
    );
  }

  return content;
};
