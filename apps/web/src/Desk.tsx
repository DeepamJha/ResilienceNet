import { useState } from "react";
import { useInfiniteQuery, useMutation } from "@tanstack/react-query";
import { api, useViewer } from "./session";
type Ticket = {
  id: string;
  title: string;
  severity: string;
  status: string;
  occurredAt: string;
  claimedBy: { id: string; name: string } | null;
};
type Page = { items: Ticket[]; nextCursor: string | null };
export function Desk() {
  const viewer = useViewer();
  const [status, setStatus] = useState(""),
    [severity, setSeverity] = useState("");
  const [notice, setNotice] = useState("");
  const list = useInfiniteQuery({
    queryKey: ["incidents", viewer.id, status, severity],
    initialPageParam: "",
    getNextPageParam: (page: Page) => page.nextCursor,
    queryFn: ({ pageParam }) => {
      const query = new URLSearchParams();
      if (status) query.set("status", status);
      if (severity) query.set("severity", severity);
      if (pageParam) query.set("cursor", pageParam);
      return api<Page>("/incidents?" + query);
    },
  });
  const change = useMutation({
    mutationFn: (path: string) => api<Ticket>(path, {}),
    onMutate: () => setNotice(""),
    onSuccess: (item) => setNotice(item.title + " · " + item.status),
    onError: (error) =>
      setNotice(error.message + " Check the latest state before retrying."),
    onSettled: async () => {
      await list.refetch();
    },
  });
  const items = list.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <section>
      <p className="eyebrow">On call / Operations</p>
      <h1>Incident desk</h1>
      <div className="filters">
        <label>
          Status
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All states</option>
            {["OPEN", "CLAIMED", "RESOLVED"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          Severity
          <select
            value={severity}
            onChange={(e) => setSeverity(e.target.value)}
          >
            <option value="">All priorities</option>
            {["P0_CRITICAL", "P1_HIGH", "P2_NORMAL"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <button
          className="quiet"
          disabled={list.isFetching}
          onClick={() => list.refetch()}
        >
          Refresh
        </button>
      </div>
      <p role="status">{list.isFetching ? "Updating incidents…" : notice}</p>
      {list.isError ? (
        <p role="alert">
          Could not refresh. {list.error.message} Use Refresh to try again.
        </p>
      ) : !list.isPending && !items.length ? (
        <p className="empty">No incidents match this view.</p>
      ) : (
        items.map((item) => {
          const action =
            item.status === "OPEN"
              ? "Claim"
              : item.status === "CLAIMED" &&
                  (viewer.role === "ADMIN" || viewer.id === item.claimedBy?.id)
                ? "Resolve"
                : null;
          return (
            <article key={item.id}>
              <strong className={item.severity.slice(0, 2)}>
                {item.severity.slice(0, 2)}
              </strong>
              <div>
                <h2>{item.title}</h2>
                <time dateTime={item.occurredAt}>
                  {new Date(item.occurredAt).toLocaleString("en-GB", {
                    dateStyle: "medium",
                    timeStyle: "short",
                    timeZone: "Asia/Kolkata",
                  })}{" "}
                  IST
                </time>
              </div>
              <div>
                <b>{item.status}</b>
                <small>{item.claimedBy?.name ?? "Unassigned"}</small>
              </div>
              {action && (
                <button
                  disabled={change.isPending || list.isFetching}
                  onClick={() =>
                    change.mutate(
                      "/incidents/" + item.id + "/" + action.toLowerCase(),
                    )
                  }
                >
                  {action}
                </button>
              )}
            </article>
          );
        })
      )}
      {list.hasNextPage && (
        <button disabled={list.isFetching} onClick={() => list.fetchNextPage()}>
          Load older incidents
        </button>
      )}
    </section>
  );
}
