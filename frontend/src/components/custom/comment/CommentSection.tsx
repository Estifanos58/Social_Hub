"use client";

import type React from "react";
import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Smile, Loader2 } from "lucide-react";
import { EmojiPicker } from "@ferrucc-io/emoji-picker";
import { CreatedComment, useCommentSection } from "@/hooks/comment/useCommentSection";
import { useUserStore } from "@/store/userStore";

interface CommentSectionProps {
  postId: string;
  parentId?: string;
  onCreated?: (comment: CreatedComment) => void;
  autoFocus?: boolean;
  placeholder?: string;
  compact?: boolean;
}

export const CommentSection = ({
  postId,
  parentId,
  onCreated,
  autoFocus = false,
  placeholder = "Post your reply",
  compact = false,
}: CommentSectionProps) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const currentUser = useUserStore((s) => s.user);

  const {
    comment,
    setComment,
    showEmojiPicker,
    setShowEmojiPicker,
    isSubmitting,
    emojiPickerRef,
    handleEmojiSelect,
    handleSubmit,
    handleKeyDown,
  } = useCommentSection({ postId, parentId, onCreated });

  const adjustTextareaHeight = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    const max = 180;
    const newHeight = Math.min(el.scrollHeight, max);
    el.style.height = newHeight + "px";
  };

  const maxChars = 500;
  const charCount = comment.length;
  const isOverLimit = charCount > maxChars;

  const emojiPopover = showEmojiPicker && (
    <div
      className={`absolute bottom-full ${compact ? "right-0 origin-bottom-right" : "left-0 origin-bottom-left"} mb-2 z-50 w-[300px] rounded-2xl border border-border bg-background shadow-2xl p-2 animate-[fadeIn_120ms_ease-out]`}
      data-theme="dark"
      role="dialog"
      aria-label="Emoji picker"
    >
      <div className="max-h-72 overflow-y-auto pr-1">
        <EmojiPicker
          className="border border-border bg-background rounded-xl text-foreground"
          emojisPerRow={9}
          emojiSize={26}
          onEmojiSelect={handleEmojiSelect}
        >
          <EmojiPicker.Header className="p-1 pb-1.5">
            <EmojiPicker.Input
              placeholder="Search emoji..."
              autoFocus={true}
              className="rounded-full bg-secondary placeholder:text-muted-foreground text-xs focus:ring-2 focus:ring-primary/40 focus:border-primary border border-border w-full px-3 py-1.5 text-foreground transition"
            />
          </EmojiPicker.Header>
          <EmojiPicker.Group>
            <EmojiPicker.List
              hideStickyHeader={true}
              containerHeight={280}
            />
          </EmojiPicker.Group>
        </EmojiPicker>
      </div>
    </div>
  );

  if (compact) {
    return (
      <div className="mt-2 flex items-center gap-2.5 rounded-full border border-border/80 bg-secondary/25 px-3 py-1.5 text-foreground transition-colors focus-within:border-primary/70 focus-within:bg-background">
        <Avatar className="w-6 h-6 shrink-0 border border-border/60">
          <AvatarImage src={currentUser?.avatarUrl || "/noAvatar.png"} />
          <AvatarFallback className="bg-secondary text-foreground text-[10px] font-semibold">
            {(currentUser?.firstname?.[0] ?? "U").toUpperCase()}
          </AvatarFallback>
        </Avatar>

        <textarea
          ref={textareaRef}
          value={comment}
          onChange={(e) => {
            setComment(e.target.value);
            requestAnimationFrame(adjustTextareaHeight);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          autoFocus={autoFocus}
          className="flex-1 min-h-0 h-7 max-h-[96px] text-[13px] leading-[1.35] py-1 px-0.5 resize-none bg-transparent border-0 outline-none focus:outline-none text-foreground placeholder:text-muted-foreground/70"
          rows={1}
          style={{ overflowY: "auto" }}
        />

        <div className="flex items-center gap-1 shrink-0">
          <div className="relative" ref={emojiPickerRef}>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setShowEmojiPicker((v) => !v)}
              className="h-7 w-7 rounded-full text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors cursor-pointer"
              aria-label="Add emoji"
              aria-haspopup="dialog"
              aria-expanded={showEmojiPicker}
            >
              <Smile className="h-4 w-4" />
            </Button>
            {emojiPopover}
          </div>

          {comment.trim() && (
            <Button
              type="button"
              onClick={handleSubmit}
              disabled={isSubmitting || isOverLimit}
              size="sm"
              className="h-7 px-3.5 rounded-full bg-primary text-white hover:bg-[#1a8cd8] text-xs font-bold disabled:opacity-45 cursor-pointer"
            >
              {isSubmitting ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                "Reply"
              )}
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="text-foreground">
      <div className="flex items-start gap-3">
        <Avatar className="w-9 h-9 shrink-0 border border-border/60 mt-1">
          <AvatarImage src={currentUser?.avatarUrl || "/noAvatar.png"} />
          <AvatarFallback className="bg-secondary text-foreground text-xs font-semibold">
            {(currentUser?.firstname?.[0] ?? "U").toUpperCase()}
          </AvatarFallback>
        </Avatar>

        <div className="flex-1 min-w-0">
          <textarea
            ref={textareaRef}
            value={comment}
            onChange={(e) => {
              setComment(e.target.value);
              requestAnimationFrame(adjustTextareaHeight);
            }}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            autoFocus={autoFocus}
            className="w-full min-h-[56px] text-[15px] leading-relaxed py-1.5 px-0.5 resize-none bg-transparent border-0 outline-none focus:outline-none text-foreground placeholder:text-muted-foreground/70"
            rows={1}
            style={{ overflowY: "auto" }}
          />

          <div className="flex items-center justify-between pt-2.5 border-t border-border/60 mt-1">
            <div className="flex items-center gap-2">
              <div className="relative" ref={emojiPickerRef}>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setShowEmojiPicker((v) => !v)}
                  className="h-8 w-8 rounded-full text-primary hover:text-primary hover:bg-primary/10 transition-colors cursor-pointer"
                  aria-label="Add emoji"
                  aria-haspopup="dialog"
                  aria-expanded={showEmojiPicker}
                >
                  <Smile className="h-4 w-4" />
                </Button>
                {emojiPopover}
              </div>

              {comment.trim() && (
                <span className="hidden sm:inline text-[11px] text-muted-foreground select-none">
                  Cmd/Ctrl + Enter
                </span>
              )}
            </div>

            <div className="flex items-center gap-3">
              {charCount > 0 && (
                <span
                  className={`text-xs font-mono ${
                    isOverLimit
                      ? "text-destructive font-semibold"
                      : charCount > maxChars - 50
                        ? "text-amber-400"
                        : "text-muted-foreground"
                  }`}
                >
                  {maxChars - charCount}
                </span>
              )}

              <Button
                type="button"
                onClick={handleSubmit}
                disabled={isSubmitting || !comment.trim() || isOverLimit}
                size="sm"
                className="h-8 px-4 rounded-full bg-primary text-white hover:bg-[#1a8cd8] text-xs font-bold disabled:opacity-45 shrink-0 cursor-pointer"
              >
                {isSubmitting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  "Reply"
                )}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
