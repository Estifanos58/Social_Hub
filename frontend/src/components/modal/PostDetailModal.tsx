"use client";

import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { SelectedPost } from "@/store/generalStore";
import { ReactionBar } from "../shared/ReactionBar";
import React, { useEffect, useState } from "react";
import { CommentSkeletonList } from "../shared/skeleton/CommentSkeleton";
import { usePostDetailModal } from "../../hooks/post/usePostDetailModal";
import { CommentItem } from "../custom/comment/CommentItem";
import { CommentSection } from "../custom/comment/CommentSection";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface PostDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  post: SelectedPost;
}

export function PostDetailModal({
  isOpen,
  onClose,
  post,
}: PostDetailModalProps) {
  const {
    resolvedPost,
    images,
    reactionSummary,
    createdAtLabel,
    isDetailsLoading,
    commentsWithLocalReplies,
    hasNextPage,
    loadMore,
    handleCommentAdded,
    handleReplyAdded,
    postId,
    showCommentsSkeleton,
    commentsLoading,
  } = usePostDetailModal(post);

  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    setActiveIndex(0);
  }, [postId, isOpen]);

  useEffect(() => {
    if (!isOpen || images.length <= 1) return;
    const handleKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "TEXTAREA" || target.tagName === "INPUT")) {
        return;
      }
      if (e.key === "ArrowLeft") {
        setActiveIndex((prev) => (prev > 0 ? prev - 1 : images.length - 1));
      } else if (e.key === "ArrowRight") {
        setActiveIndex((prev) => (prev < images.length - 1 ? prev + 1 : 0));
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, images.length]);

  const createdBy = resolvedPost?.createdBy;
  const postContent = resolvedPost?.content ?? "";
  const safeIndex = Math.min(activeIndex, Math.max(0, images.length - 1));
  const activeImage = images[safeIndex];

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <DialogContent className="sm:max-w-[820px] md:max-w-[880px] w-[calc(100%-1.5rem)] max-h-[92vh] p-0 bg-background border border-border text-foreground rounded-2xl overflow-hidden flex flex-col shadow-2xl">
        {/* Sticky Top Header */}
        <div className="flex items-center gap-3 px-5 py-3.5 pr-14 border-b border-border bg-background/90 backdrop-blur-md shrink-0">
          <Link
            href={createdBy?.id ? `/profile/${createdBy.id}` : "#"}
            onClick={onClose}
            className="flex items-center gap-3 min-w-0 group"
          >
            <Avatar className="w-10 h-10 border border-border/70 shrink-0 group-hover:opacity-90 transition-opacity">
              <AvatarImage src={createdBy?.avatarUrl || "/noAvatar.png"} />
              <AvatarFallback className="bg-secondary text-foreground text-xs font-semibold">
                {createdBy?.firstname?.[0]?.toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-foreground font-bold text-[15px] group-hover:underline truncate">
                  {createdBy?.firstname} {createdBy?.lastname || ""}
                </span>
                {createdAtLabel && (
                  <>
                    <span className="text-muted-foreground text-xs shrink-0">·</span>
                    <span className="text-muted-foreground text-xs shrink-0">
                      {createdAtLabel}
                    </span>
                  </>
                )}
              </div>
              <span className="text-muted-foreground text-[13px] truncate">
                @{createdBy?.firstname?.toLowerCase()}
              </span>
            </div>
          </Link>
        </div>

        {/* Scrollable Vertical Body: Post Text + Full-Width Images on Top, Comments Below */}
        <div className="flex-1 overflow-y-auto">
          {/* Post Text */}
          {postContent && (
            <p className="px-5 py-3.5 text-[16px] leading-relaxed text-foreground whitespace-pre-wrap break-words">
              {postContent}
            </p>
          )}

          {/* Full-Width Post Media Stage on Top */}
          {isDetailsLoading && images.length === 0 ? (
            <div className="w-full py-20 bg-black flex flex-col items-center justify-center gap-3 text-muted-foreground text-sm border-y border-border">
              <div className="h-9 w-9 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              <span>Loading media...</span>
            </div>
          ) : images.length > 0 && activeImage ? (
            <div className="w-full bg-black border-y border-border relative select-none group">
              <img
                src={activeImage.url}
                alt={`post image ${safeIndex + 1}`}
                className="w-full max-h-[60vh] object-contain mx-auto block"
              />

              {images.length > 1 && (
                <>
                  {/* Counter Pill */}
                  <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-black/75 backdrop-blur-md border border-white/15 text-white text-xs font-semibold">
                    {safeIndex + 1} / {images.length}
                  </div>

                  {/* Previous Image Button */}
                  <button
                    type="button"
                    aria-label="Previous image"
                    onClick={() =>
                      setActiveIndex((prev) =>
                        prev > 0 ? prev - 1 : images.length - 1
                      )
                    }
                    className="absolute left-3 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-black/70 hover:bg-black/90 text-white border border-white/15 backdrop-blur-md flex items-center justify-center shadow-lg transition-all cursor-pointer"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>

                  {/* Next Image Button */}
                  <button
                    type="button"
                    aria-label="Next image"
                    onClick={() =>
                      setActiveIndex((prev) =>
                        prev < images.length - 1 ? prev + 1 : 0
                      )
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-black/70 hover:bg-black/90 text-white border border-white/15 backdrop-blur-md flex items-center justify-center shadow-lg transition-all cursor-pointer"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>

                  {/* Dot Indicators */}
                  <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-black/60 backdrop-blur-md border border-white/10">
                    {images.map((img: any, idx: number) => (
                      <button
                        key={img.id ?? `dot-${idx}`}
                        type="button"
                        aria-label={`View image ${idx + 1}`}
                        onClick={() => setActiveIndex(idx)}
                        className={`h-2 rounded-full transition-all cursor-pointer ${
                          idx === safeIndex
                            ? "w-5 bg-primary"
                            : "w-2 bg-white/40 hover:bg-white/70"
                        }`}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>
          ) : null}

          {/* Reaction Bar + Engagement Summary */}
          <div className="px-5 py-3 border-b border-border flex items-center justify-between gap-4">
            <ReactionBar
              post={{
                id: postId!,
                reactionsCount: reactionSummary.reactionsCount,
                userReaction: reactionSummary.userReaction,
                commentsCount: reactionSummary.commentsCount,
              }}
              showCommentButton={false}
            />
            <div className="flex items-center gap-3 text-xs text-muted-foreground shrink-0">
              <span>
                <strong className="text-foreground font-semibold">
                  {reactionSummary.reactionsCount ?? 0}
                </strong>{" "}
                Likes
              </span>
              <span>·</span>
              <span>
                <strong className="text-foreground font-semibold">
                  {reactionSummary.commentsCount ?? commentsWithLocalReplies.length}
                </strong>{" "}
                Replies
              </span>
            </div>
          </div>

          {/* Reply Composer */}
          <div className="px-5 py-3.5 border-b border-border">
            <CommentSection postId={postId!} onCreated={handleCommentAdded} />
          </div>

          {/* Comments Stream at Bottom */}
          <div className="divide-y divide-border">
            {showCommentsSkeleton && (
              <div className="p-5">
                <CommentSkeletonList count={4} />
              </div>
            )}

            {commentsWithLocalReplies.length > 0 &&
              commentsWithLocalReplies.map((comment) => (
                <CommentItem
                  key={comment.id}
                  comment={comment}
                  postId={postId!}
                  onReplyAdded={handleReplyAdded}
                />
              ))}

            {!commentsLoading && commentsWithLocalReplies.length === 0 && (
              <div className="text-sm text-muted-foreground text-center py-12">
                No replies yet. Be the first to reply!
              </div>
            )}

            {hasNextPage && (
              <div className="p-3 text-center">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => loadMore()}
                  className="text-xs font-semibold text-primary hover:bg-primary/10 rounded-full cursor-pointer"
                >
                  Show more replies
                </Button>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
