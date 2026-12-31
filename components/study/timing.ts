import { readLocal, saveLocal } from "@/components/reader/storage";
export type Sample = {
  time: string;
  page: string;
  ttfb: number;
  paint?: number;
  pdf?: number;
};
export const enabled = "lab:measure-pages",
  samples = "lab:page-samples";
export function sample(pdf?: number) {
  if (!readLocal(enabled, false)) return;
  const nav = performance.getEntriesByType("navigation")[0] as
    | PerformanceNavigationTiming
    | undefined;
  if (!nav || new URL(nav.name).pathname !== location.pathname) return;
  const time = new Date(performance.timeOrigin).toISOString();
  const prev = readLocal<Sample[]>(samples, []);
  const first = performance.getEntriesByName("first-contentful-paint")[0];
  const existing = prev.find((s) => s.time === time);
  const entry = {
    time,
    page: location.pathname,
    ttfb: Math.round(nav.responseStart),
    paint: first && Math.round(first.startTime),
    pdf: existing?.pdf ?? pdf
  };
  saveLocal(
    samples,
    [entry, ...prev.filter((s) => s.time !== time)].slice(0, 20)
  );
}
