/** Dev-only controls: on in `npm run dev`, and on Pages only with `?dev=1` in the URL. */
export function devToolsEnabled(
  dev: boolean = import.meta.env.DEV,
  search: string = typeof location === "undefined" ? "" : location.search,
): boolean {
  return dev || new URLSearchParams(search).get("dev") === "1"
}
