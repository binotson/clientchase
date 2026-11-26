import Link from "next/link";
import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-[70dvh] items-center justify-center px-4">
      <div className="max-w-sm text-center">
        <span className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <SearchX className="size-6" />
        </span>
        <h1 className="text-xl font-semibold">Not found</h1>
        <p className="mt-2 text-sm text-muted-foreground">This page doesn&apos;t exist, or the record isn&apos;t in your account.</p>
        <Button asChild className="mt-6">
          <Link href="/overview">Back to dashboard</Link>
        </Button>
      </div>
    </main>
  );
}
