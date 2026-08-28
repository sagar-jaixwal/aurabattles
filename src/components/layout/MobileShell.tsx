import { AppHeader } from "@/components/layout/AppHeader";
import { BottomNav } from "@/components/layout/BottomNav";
import { SiteOnlineProvider } from "@/components/layout/SiteOnlineProvider";

type MobileShellProps = {
  children: React.ReactNode;
  title?: string;
};

/**
 * Mobile-first app chrome: header → scrollable content → bottom nav.
 * Content column grows from ~375px phone width up through tablet/desktop.
 */
export function MobileShell({ children, title }: MobileShellProps) {
  return (
    <SiteOnlineProvider>
      <div className="relative flex min-h-dvh flex-col bg-[radial-gradient(ellipse_at_top,_#e8eef5_0%,_var(--background)_55%)]">
        <AppHeader title={title} />
        <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 py-6 md:px-6 md:py-8">
          {children}
        </main>
        <BottomNav />
      </div>
    </SiteOnlineProvider>
  );
}
