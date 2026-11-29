"use client";
import React, { useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { formatRelative } from "@/lib/utils";
import { CommentSection } from "./CommentSection";
import { CollapsibleReplies } from "./CollapsibleReplies";
import { CreatedComment } from "@/hooks/comment/useCommentSection";
import { CornerDownRight } from "lucide-react";

export interface CommentNode {
  id: string;
  content: string;
  createdAt: string;
  updatedAt?: string;
  parentId?: string | null;
  replyCount?: number;
  createdBy: {
    id: string;
    firstname: string;
    lastname?: string;
    avatarUrl?: string;
  };
  replies?: CommentNode[];
}

interface CommentItemProps {
  comment: CommentNode;
  postId: string;
  depth?: number;
  onReplyAdded?: (parentId: string, reply: CreatedComment) => void;
  maxDepth?: number;
}

export const CommentItem: React.FC<CommentItemProps> = ({
  comment,
  postId,
  depth = 0,
  onReplyAdded,
  maxDepth = 2,
}) => {
  const [showReply, setShowReply] = useState(false);

  return (
    <div className={`flex gap-3 ${depth === 0 ? "px-4 py-3 hover:bg-white/[0.02] transition-colors" : "py-2"}`}>
      <Avatar className={`${depth === 0 ? "w-9 h-9" : "w-7 h-7"} shrink-0 border border-border/60 mt-0.5`}>
        <AvatarImage src={comment?.createdBy?.avatarUrl || "/noAvatar.png"} />
        <AvatarFallback className="bg-secondary text-foreground text-xs font-semibold">
          {(comment?.createdBy?.firstname?.[0] ?? "U").toUpperCase()}
        </AvatarFallback>
      </Avatar>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="font-bold text-[14px] text-foreground truncate">
            {comment?.createdBy?.firstname} {comment?.createdBy?.lastname || ""}
          </span>
          <span className="text-[13px] text-muted-foreground truncate">
            @{comment?.createdBy?.firstname?.toLowerCase()}
          </span>
          <span className="text-[13px] text-muted-foreground shrink-0">·</span>
          <span className="text-muted-foreground text-[12px] shrink-0">
            {formatRelative(comment?.createdAt)}
          </span>
        </div>

        <p className="text-[14px] text-foreground/95 mt-0.5 leading-normal whitespace-pre-wrap break-words">
          {comment?.content}
        </p>

        {depth < maxDepth && (
          <div className="flex items-center gap-3 mt-1.5">
            <button
              className="text-muted-foreground text-xs font-medium hover:text-primary transition-colors flex items-center gap-1 cursor-pointer"
              onClick={() => setShowReply((s) => !s)}
              type="button"
            >
              <CornerDownRight className="w-3.5 h-3.5" />
              {showReply ? "Cancel" : "Reply"}
            </button>
          </div>
        )}

        {showReply && depth < maxDepth && (
          <div className="mt-2">
            <CommentSection
              postId={postId}
              parentId={comment?.id}
              compact
              autoFocus
              placeholder="Post your reply..."
              onCreated={(created) => {
                onReplyAdded?.(comment?.id, created);
                setShowReply(false);
              }}
            />
          </div>
        )}

        {comment?.replies && comment?.replies.length > 0 && (
          <div className="mt-2">
            <CollapsibleReplies
              comment={comment}
              postId={postId}
              depth={depth}
              maxDepth={maxDepth}
              onReplyAdded={onReplyAdded}
            />
          </div>
        )}
      </div>
    </div>
  );
};
