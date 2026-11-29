"use client";
import React from "react";

export const PostSkeleton: React.FC<{ withImage?: boolean }> = ({ withImage = true }) => {
  return (
    <div className="w-full px-4 py-4 border-b border-border animate-pulse text-foreground flex gap-3">
      <div className="w-10 h-10 rounded-full bg-secondary shrink-0" />
      <div className="flex-1 min-w-0 space-y-3">
        <div className="flex items-center gap-2">
          <div className="h-3.5 w-28 bg-secondary rounded" />
          <div className="h-3 w-20 bg-secondary/70 rounded" />
        </div>
        <div className="space-y-2">
          <div className="h-3.5 w-full bg-secondary/80 rounded" />
          <div className="h-3.5 w-4/5 bg-secondary/70 rounded" />
        </div>
        {withImage && (
          <div className="w-full h-64 bg-secondary/60 rounded-2xl border border-border/50" />
        )}
        <div className="flex items-center gap-6 pt-1">
          <div className="h-5 w-12 bg-secondary/70 rounded-full" />
          <div className="h-5 w-12 bg-secondary/70 rounded-full" />
          <div className="h-5 w-12 bg-secondary/70 rounded-full" />
        </div>
      </div>
    </div>
  );
};

export const PostSkeletonList: React.FC<{ count?: number }> = ({ count = 3 }) => {
  return (
    <div className="w-full flex flex-col">
      {Array.from({ length: count }).map((_, i) => (
        <PostSkeleton key={i} withImage={i % 2 === 0} />
      ))}
    </div>
  );
};
