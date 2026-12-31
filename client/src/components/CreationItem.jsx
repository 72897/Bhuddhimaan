import React from "react";
import Markdown from "react-markdown";
import { Button } from "./ui/button";
import CreationImage from "./CreationImage";
import { Eye, EyeOff, Trash2 } from "lucide-react";

const formatContent = (content) => {
  try {
    return JSON.stringify(JSON.parse(content), null, 2);
  } catch {
    return content;
  }
};

const CreationItem = ({ item, onDelete, onPublish }) => {
  const [expanded, setExpanded] = React.useState(false);
  const [confirming, setConfirming] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  const run = async (action) => {
    setBusy(true);
    await action();
    setBusy(false);
    setConfirming(false);
  };

  const isJson = /^\s*\{/.test(item.content || "");

  return (
    <div
      onClick={() => setExpanded(!expanded)} // toggle expand on click
      className="p-4 max-w-5xl text-sm 
        rounded-lg cursor-pointer  border bg-background shadow-xs hover:bg-accent hover:text-accent-foreground dark:bg-input/30 dark:border-input dark:hover:bg-input/50"
    >
      <div className="flex justify-between items-center gap-4">
        <div className="min-w-0">
          <h2 className="text-base font-semibold break-words text-white">{item.prompt}</h2>
          <p className="text-white text-xs">
            {item.type} -{" "}
            {item.created_at
              ? new Date(item.created_at).toLocaleDateString()
              : "N/A"}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
        <Button className="max-sm:hidden hover:text-accent-foreground dark:hover:bg-white-900 bg-destructive text-white shadow-xs hover:bg-destructive/90 focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40 dark:bg-destructive/60">
          {item.type}
        </Button>
          <div className="flex items-center gap-1 text-white" onClick={(e) => e.stopPropagation()}>
            {confirming ? (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => run(() => onDelete(item))}
                  className="cursor-pointer rounded-md bg-red-600 px-3 py-1.5 text-xs font-semibold hover:bg-red-700 disabled:opacity-50"
                >
                  {busy ? "Deleting…" : "Delete forever"}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirming(false)}
                  className="cursor-pointer rounded-md px-2 py-1.5 text-xs hover:bg-white/10"
                >
                  Cancel
                </button>
              </>
            ) : (
              <>
                {item.type === "image" && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => run(() => onPublish(item))}
                    aria-label={item.publish ? "Remove from community" : "Share to community"}
                    title={item.publish ? "Shared: click to remove from community" : "Private: click to share to community"}
                    className="cursor-pointer rounded-md p-2 hover:bg-white/10 disabled:opacity-50"
                  >
                    {item.publish ? <Eye className="h-4 w-4 text-green-400" /> : <EyeOff className="h-4 w-4" />}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setConfirming(true)}
                  aria-label="Delete creation"
                  title="Delete"
                  className="cursor-pointer rounded-md p-2 hover:bg-white/10"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {expanded && (
        <div className="mt-4 cursor-auto" onClick={(e) => e.stopPropagation()}>
          {item.type === "image" ? (
            <CreationImage creation={item} className="mt-3 w-full max-w-md rounded-md" />
          ) : item.type === "generated_website" || isJson ? (
            <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-md bg-gray-900 p-3 text-xs text-gray-100">
              {formatContent(item.content)}
            </pre>
          ) : (
            <div className="prose prose-sm max-w-none rounded-md bg-white p-4 text-gray-800">
              <Markdown
                components={{
                  h1: ({ node, ...props }) => (
                    <h1
                      className="text-2xl font-bold text-gray-900 mb-3"
                      {...props}
                    />
                  ),
                  h2: ({ node, ...props }) => (
                    <h2
                      className="text-xl font-semibold text-gray-800 mt-4 mb-2"
                      {...props}
                    />
                  ),
                  h3: ({ node, ...props }) => (
                    <h3
                      className="text-lg font-semibold text-gray-700 mt-3 mb-2"
                      {...props}
                    />
                  ),
                  p: ({ node, ...props }) => (
                    <p className="mb-3 leading-relaxed" {...props} />
                  ),
                  pre: ({ node, ...props }) => (
                    <pre
                      className="bg-gray-900 text-gray-100 p-3 rounded-md overflow-x-auto text-sm mb-3"
                      {...props}
                    />
                  ),
                  blockquote: ({ node, ...props }) => (
                    <blockquote
                      className="border-l-4 border-gray-300 pl-3 italic text-gray-600"
                      {...props}
                    />
                  ),
                  ul: ({ node, ...props }) => (
                    <ul
                      className="list-disc list-inside mb-3 space-y-1"
                      {...props}
                    />
                  ),
                  ol: ({ node, ...props }) => (
                    <ol
                      className="list-decimal list-inside mb-3 space-y-1"
                      {...props}
                    />
                  ),
                }}
              >
                {item.content}
              </Markdown>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default CreationItem;
