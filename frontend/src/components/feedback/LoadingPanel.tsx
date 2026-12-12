import { LoaderCircle } from "lucide-react";

import { cn } from "@/lib/utils";

type LoadingPanelProps = {
  message?: string;
  className?: string;
};

export function LoadingPanel({
  message = "Loading…",
  className,
}: LoadingPanelProps) {
  return (
    <div
      className={cn("loading-panel flex items-center gap-3", className)}
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      <LoaderCircle
        className="h-5 w-5 shrink-0 animate-spin text-primary motion-reduce:animate-none"
        aria-hidden="true"
      />
      <p>{message}</p>
    </div>
  );
}
