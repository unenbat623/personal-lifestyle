// components/blog/TagBadge.tsx
import React from "react";

export default function TagBadge({ tag }: { tag: string }) {
  return (
    <span className="chip text-indigo-300 border-indigo-500/30 bg-indigo-500/10">
      #{tag}
    </span>
  );
}
