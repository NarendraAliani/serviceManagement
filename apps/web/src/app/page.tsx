import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">ServiceManagement</h1>
        <ThemeToggle />
      </div>
      <p className="text-sm text-muted-foreground">
        Sign in to manage tenants, garages, job cards, billing, and notifications.
      </p>
      <Link
        className="rounded-md bg-primary px-4 py-2 text-center text-primary-foreground"
        href="/login"
      >
        Go to login
      </Link>
    </main>
  );
}

