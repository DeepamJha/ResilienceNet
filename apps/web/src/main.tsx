import { Session } from "./session";
import { Desk } from "./Desk";
import { Replay } from "./Replay";
import { createRoot } from "react-dom/client";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import "./style.css";
const client = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (attempt, error) => attempt < 2 && error instanceof TypeError,
      retryDelay: (attempt) => Math.min(500 * 2 ** attempt, 2000),
    },
  },
});
export function Readiness() {
  const check = useQuery({
    queryKey: ["ready"],
    queryFn: async () => {
      const response = await fetch("/ready", {
        signal: AbortSignal.timeout(6000),
      });
      if (!response.ok) throw Error("Database unavailable");
      return (await response.json()).ready === true;
    },
  });
  return (
    <section className="flex items-center gap-4 flex-wrap">
      <span role="status">
        {check.isFetching
          ? "Checking connection…"
          : check.error
            ? "Connection unavailable"
            : check.data
              ? "Database connected"
              : "Database unavailable"}
      </span>
      <button disabled={check.isFetching} onClick={() => check.refetch()}>
        Check again
      </button>
    </section>
  );
}
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={client}>
    <main className="max-w-5xl mx-auto p-8">
      <header>
        <span aria-hidden="true">∿</span> ResilienceNet
      </header>
      <Session preview={<Replay />}>
        <Desk />
      </Session>
      <footer>
        <Readiness />
      </footer>
    </main>
  </QueryClientProvider>,
);
