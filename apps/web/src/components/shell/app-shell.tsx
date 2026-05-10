import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { TenantSwitcher } from "@/components/shell/tenant-switcher";
import { NotificationCenter } from "@/components/shell/notification-center";
import { UserMenu } from "@/components/shell/user-menu";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="border-b">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 p-3">
          <Link href="/app" className="font-semibold">
            ServiceManagement
          </Link>
          <div className="flex items-center gap-2">
            <TenantSwitcher />
            <NotificationCenter />
            <ThemeToggle />
            <UserMenu />
          </div>
        </div>
      </header>
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 p-3 md:grid-cols-[240px_1fr]">
        <aside className="rounded-md border p-3">
          <nav className="space-y-2 text-sm">
            <Link className="block rounded-md px-2 py-1 hover:bg-muted" href="/app">
              Dashboard
            </Link>
            <Link className="block rounded-md px-2 py-1 hover:bg-muted" href="/app/notifications">
              Notifications
            </Link>
            <Link className="block rounded-md px-2 py-1 hover:bg-muted" href="/app/profile">
              Profile
            </Link>
          </nav>
        </aside>
        <main className="rounded-md border p-4">{children}</main>
      </div>
    </div>
  );
}

