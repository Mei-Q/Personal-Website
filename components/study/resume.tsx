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
          .slice(0, 3)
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
  return (
    <section className="lab mt-8">
      <h2>继续阅读</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        {items.map((i) => (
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
    </section>
  );
}
