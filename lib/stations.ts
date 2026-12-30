export const stations = [
  "https://personal-website-sweetlemon.vercel.app",
  "https://mei-q.github.io/Personal-Website"
];
export function otherSite(query?: string) {
  const base = process.env.NEXT_PUBLIC_BASE_PATH || "";
  const path = location.pathname.slice(base.length).replace(/\/$/, "");
  return (
    stations[base ? 0 : 1] +
    path +
    (base ? "" : "/") +
    (query ?? location.search + location.hash)
  );
}
