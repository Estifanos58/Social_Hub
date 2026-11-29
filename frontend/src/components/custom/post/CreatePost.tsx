"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { X, Upload, Plus, Send, Loader2 } from "lucide-react";
import { useGeneralStore } from "@/store/generalStore";
import { useCreatePost } from "@/hooks/post/useCreatePost";

function CreatePost() {
  const { isCollapsed, isMobile } = useGeneralStore();
  const {
    images,
    content,
    setContent,
    isDragOver,
    isOpen,
    setIsOpen,
    fileInputRef,
    loading,
    isUploading,
    progressMap,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    handleFileSelect,
    removeImage,
    openFileDialog,
    handleSubmit,
  } = useCreatePost();

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        {isMobile ? (
          <button
            type="button"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30 hover:scale-105 active:scale-95 transition-all cursor-pointer"
            aria-label="Create post"
          >
            <Plus className="h-5 w-5" />
          </button>
        ) : isCollapsed ? (
          <Button
            size="icon"
            className="w-12 h-12 rounded-full bg-primary text-white hover:bg-[#1a8cd8] transition-colors cursor-pointer"
            aria-label="Create post"
          >
            <Plus className="h-5 w-5" />
          </Button>
        ) : (
          <Button
            className="w-full h-12 rounded-full bg-primary text-white font-bold text-[15px] hover:bg-[#1a8cd8] transition-colors flex items-center justify-center gap-2 cursor-pointer"
            aria-label="Create post"
          >
            <Plus className="h-4 w-4" />
            <span>Post</span>
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[600px] bg-background border-border text-foreground rounded-2xl p-5 shadow-2xl">
        <DialogHeader className="pb-3 border-b border-border">
          <DialogTitle className="text-[17px] font-bold tracking-tight text-foreground">
            Create Post
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          <div>
            <Textarea
              id="content"
              placeholder="What is happening?!"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="min-h-[130px] bg-transparent border-0 text-foreground placeholder:text-muted-foreground/70 focus-visible:ring-0 px-0 py-2 text-[17px] leading-relaxed resize-none"
              required
            />
          </div>

          <div className="space-y-3 pt-2 border-t border-border/70">
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={openFileDialog}
              className={`border border-dashed rounded-2xl p-4 text-center cursor-pointer transition-colors ${
                isDragOver
                  ? "border-primary bg-primary/10"
                  : "border-border hover:border-primary/60 bg-secondary/20 hover:bg-secondary/40"
              }`}
            >
              <Upload className="w-6 h-6 mx-auto mb-1.5 text-primary" />
              <p className="text-xs font-medium text-foreground">
                Drop images here, or <span className="text-primary hover:underline">browse files</span>
              </p>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*"
              onChange={handleFileSelect}
              className="hidden"
            />

            {images.length > 0 && (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3 pt-2">
                {images.map((image) => (
                  <div key={image.id} className="relative group rounded-xl overflow-hidden border border-border/60 aspect-video bg-secondary/50">
                    <img
                      src={image.preview || "/placeholder.svg"}
                      alt="Preview"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => removeImage(image.id)}
                      className="absolute top-1.5 right-1.5 p-1 bg-black/60 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/90 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>

                    {isUploading && progressMap[image.id] != null && (
                      <div className="absolute inset-0 bg-black/60 flex items-center justify-center p-3">
                        <div className="w-full space-y-1">
                          <div className="h-1.5 w-full bg-white/20 rounded-full overflow-hidden">
                            <div
                              style={{ width: `${progressMap[image.id]}%` }}
                              className="h-full bg-primary transition-all duration-150"
                            />
                          </div>
                          <div className="text-[10px] text-white/90 text-center font-mono">
                            {progressMap[image.id]}%
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <DialogFooter className="gap-2 pt-3 border-t border-border">
            <DialogClose asChild>
              <Button
                type="button"
                variant="outline"
                className="rounded-full border-border hover:bg-accent"
              >
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="submit"
              disabled={loading || isUploading || !content.trim()}
              className="rounded-full bg-primary text-white hover:bg-[#1a8cd8] font-bold px-6 cursor-pointer"
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Publishing...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <Send className="w-3.5 h-3.5" />
                  Post
                </span>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default CreatePost;
