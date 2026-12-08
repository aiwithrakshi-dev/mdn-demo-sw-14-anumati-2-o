import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, MessageSquare } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { relativeDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { CommentRecord } from "./types";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "??";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

export function CommentsPanel({
  checkId,
  comments,
  names,
}: {
  checkId: string;
  comments: CommentRecord[];
  names: Record<string, string>;
}) {
  const queryClient = useQueryClient();
  const [body, setBody] = useState("");

  const post = useMutation({
    mutationFn: (text: string) => api<CommentRecord>(`/checks/${checkId}/comments`, { method: "POST", body: { body: text } }),
    onSuccess: () => {
      setBody("");
      toast.success("Comment posted.");
      void queryClient.invalidateQueries({ queryKey: ["check", checkId] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <div className="rounded-lg border border-line bg-surface">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
          <MessageSquare className="size-4 text-ink-2" aria-hidden="true" /> Comments
        </h2>
        <span className="font-mono text-xs tabular-nums text-ink-2">{comments.length}</span>
      </div>
      <div className="space-y-4 p-4">
        {comments.length === 0 ? (
          <p className="text-sm text-ink-2">No comments yet. Leave a note for the team on this check.</p>
        ) : (
          <ul className="space-y-4">
            {comments.map((comment) => {
              const name = comment.author ?? names[comment.userId] ?? "Team member";
              return (
                <li key={comment.id} className="flex gap-2.5">
                  <span
                    className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-primary-wash font-mono text-[10px] font-semibold text-primary"
                    aria-hidden="true"
                  >
                    {initials(name)}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <span className="text-xs font-medium text-ink">{name}</span>
                      <time dateTime={comment.createdAt} className="text-[11px] text-ink-2">
                        {relativeDate(comment.createdAt)}
                      </time>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-ink-2">{comment.body}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <form
          className="space-y-2 border-t border-line pt-4"
          onSubmit={(event) => {
            event.preventDefault();
            const text = body.trim();
            if (!text || post.isPending) return;
            post.mutate(text);
          }}
        >
          <label htmlFor="new-comment" className="sr-only">
            New comment
          </label>
          <Textarea
            id="new-comment"
            value={body}
            onChange={(event) => setBody(event.target.value)}
            rows={3}
            placeholder="Add a comment for your team…"
            className="min-h-16 text-sm"
          />
          <Button type="submit" size="sm" disabled={!body.trim() || post.isPending} title={!body.trim() ? "Write a comment first" : undefined}>
            {post.isPending && <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />}
            {post.isPending ? "Posting" : "Post comment"}
          </Button>
        </form>
      </div>
    </div>
  );
}
