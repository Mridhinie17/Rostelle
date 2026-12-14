import type { view } from "../server/service.ts";
import type { validate } from "../core/validate.ts";
export type Workspace = Omit<ReturnType<typeof view>, "report"> & {
  report?: ReturnType<typeof validate>;
};
export async function api(url: string, body?: unknown) {
  const r = await fetch(
    "/api/" + url,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Rostelle": "1" },
          body: JSON.stringify(body),
        }
      : {},
  );
  const result = await r.json();
  if (!r.ok) throw new Error(result.error);
  return result;
}
export const pct = (n?: number | null) => (n == null ? "—" : n + "%");
export const format = (d: string) =>
  new Date(d).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
export function labels(s: Workspace) {
  const name = (id: string) =>
    [...s.people, ...s.brands, ...s.pods, ...s.processes].find(
      (x) => x.id === id,
    )?.name ?? id;
  const title = (id: string) => {
    const r = s.rules.find((x) => x.id === id);
    return r
      ? name(r.brand) +
          " · " +
          s.processes.find((x) => x.id === r.process)?.code
      : id;
  };
  return { name, title };
}
