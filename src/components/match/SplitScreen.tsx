"use client";

type SplitScreenProps = {
  children: React.ReactNode;
};

/**
 * Mobile: stacked vertical panes. Desktop: side-by-side.
 */
export function SplitScreen({ children }: SplitScreenProps) {
  return (
    <div className="grid flex-1 grid-cols-1 gap-3 md:grid-cols-2 md:gap-4">
      {children}
    </div>
  );
}
