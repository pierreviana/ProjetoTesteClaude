import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/ListSkeleton";
import { CurrentScreen } from "./_components/CurrentScreen";

// The only page of the app (single URL "/"). The screen depends on the session
// and navigation cookies (request-time), so it streams in behind Suspense.
// Width is decided by each screen (CurrentScreen): the PDV uses the full width.
export default function Page() {
  return (
    <main className="flex w-full flex-1 flex-col px-4 py-8">
      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-6xl">
            <ListSkeleton label="Carregando" />
          </div>
        }
      >
        <CurrentScreen />
      </Suspense>
    </main>
  );
}
