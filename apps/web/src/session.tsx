import { createContext, useContext, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
type Viewer = { id: string; name: string; role: string };
export const AuthContext = createContext<Viewer | null>(null);
export function useViewer() {
  return useContext(AuthContext)!;
}
export async function api<T>(path: string, body?: object): Promise<T> {
  const response = await fetch(path, {
    method: body ? "POST" : "GET",
    headers: { "X-Desk": "1", "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(8000),
  });
  if (response.status === 401 && path != "/auth/login" && path != "/auth/me") {
    location.replace("/login");
    throw Error("Session expired");
  }
  if (!response.ok) {
    if (response.status === 401 && path === "/auth/me") return null as T;
    if (response.status === 429)
      throw Error(
        "Too many requests. Retry in " +
          response.headers.get("Retry-After") +
          " seconds.",
      );
    const result = await response.json();
    throw Error(
      result.error + (response.status === 500 ? " · " + result.requestId : ""),
    );
  }
  return response.status === 204 ? (undefined as T) : response.json();
}
export function Session({
  children,
  preview,
}: {
  children: ReactNode;
  preview: ReactNode;
}) {
  const client = useQueryClient();
  const me = useQuery({
    queryKey: ["me"],
    queryFn: () => api<Viewer | null>("/auth/me"),
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function change(values?: object) {
    setBusy(true);
    setError("");
    try {
      const user = await api<Viewer | undefined>(
        values ? "/auth/login" : "/auth/logout",
        values ?? {},
      );
      client.clear();
      client.setQueryData(["me"], user ?? null);
      location.replace(user ? "/dashboard" : "/login");
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  if (me.isPending) return <p role="status">Restoring session…</p>;
  if (me.isError)
    return (
      <button onClick={() => me.refetch()}>Session unavailable · retry</button>
    );
  if (!me.data)
    return (
      <div className="welcome">
        <section>
          <p className="eyebrow">Responder access</p>
          <h1>Sign in</h1>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              change(Object.fromEntries(new FormData(event.currentTarget)));
            }}
          >
            <label>
              Email
              <input
                type="email"
                name="email"
                required
                autoComplete="username"
              />
            </label>
            <label>
              Password
              <input
                name="password"
                type="password"
                required
                autoComplete="current-password"
              />
            </label>
            <button disabled={busy}>
              {busy ? "Signing in…" : "Open incident desk →"}
            </button>
            {error && <p role="alert">{error}</p>}
          </form>
        </section>
        {preview}
      </div>
    );
  return (
    <AuthContext.Provider value={me.data}>
      <div className="account">
        {me.data.name}
        <button className="quiet" disabled={busy} onClick={() => change()}>
          Sign out
        </button>
        {error && <span role="alert">{error}</span>}
      </div>
      {children}
    </AuthContext.Provider>
  );
}
