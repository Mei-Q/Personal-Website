"use client";
import { useState, useEffect } from "react";
import { entries, type Entry } from "./library";
import { FastLink } from "@/components/reader/fast-link";
export function Resume() {
  const [items, set] = useState<Entry[]>([]);
  useEffect(() => {
    function sync() {
      set(
        Object.values(entries())
          .filter((i) => i.time > 0)
          .sort((a, b) => b.time - a.time)
      );
    }
    const id = requestAnimationFrame(sync);
    window.addEventListener("pageshow", sync);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("pageshow", sync);
    };
  }, []);
  if (!items.length) return null;
  const frequent = items
    .filter((i) => (i.visits || 0) > 1)
    .sort((a, b) => (b.visits || 0) - (a.visits || 0))
    .slice(0, 3);
  return (
    <section className="lab mt-8">
      <h2>继续阅读</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        {items.slice(0, 3).map((i) => (
          <FastLink key={i.key} href={i.url} className="lab-card">
            <strong>{i.title}</strong>
            <div className="my-2 h-1 rounded bg-[rgb(var(--muted))]">
              <div
                className="h-full rounded bg-lab-teal"
                style={{ width: i.percent + "%" }}
              />
            </div>
            <small>
              {i.percent}% · {i.page > 1 ? "第 " + i.page + " 页" : "继续阅读"}
            </small>
          </FastLink>
        ))}
      </div>
      {frequent.length > 0 && (
        <div className="row mt-4">
          <small>本机常读</small>
          {frequent.map((i) => (
            <FastLink key={i.key} className="lab-link" href={i.url}>
              {i.title} · {i.visits} 次
            </FastLink>
          ))}
        </div>
      )}
    </section>
  );
}
