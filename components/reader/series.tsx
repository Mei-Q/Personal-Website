"use client";
import { useState, useEffect } from "react";
import { FastLink as Link } from "@/components/reader/fast-link";
import { readLocal, saveLocal } from "./storage";

export function Series({
  name,
  chapters
}: {
  name: string;
  chapters: { title: string; href: string; current: boolean }[];
}) {
  const key = "lab:series:" + name;
  const [done, setDone] = useState<string[]>([]);
  const index = chapters.findIndex((c) => c.current);
  const current = chapters[index];
  useEffect(() => {
    const id = requestAnimationFrame(() => setDone(readLocal(key, [])));
    return () => cancelAnimationFrame(id);
  }, [key]);
  if (!current) return null;
  const finished = done.includes(current.href);
  return (
    <div className="mb-6 rounded-lg border border-[rgb(var(--border))] bg-[rgb(var(--panel))] p-4 text-sm">
      <details>
        <summary className="cursor-pointer font-semibold">
          {name} · 已完成 {chapters.filter((c) => done.includes(c.href)).length}
          /{chapters.length}
        </summary>
        {chapters.map((c, i) => (
          <Link
            className={"my-2 block " + (c.current ? "text-lab-teal" : "")}
            key={c.href}
            href={c.href}
          >
            {i + 1}. {c.title} {done.includes(c.href) ? "✓" : ""}
          </Link>
        ))}
      </details>
      <div className="mt-3 flex justify-between text-lab-teal">
        {index > 0 && <Link href={chapters[index - 1].href}>上一节</Link>}
        <button
          onClick={() => {
            const next = finished
              ? done.filter((v) => v !== current.href)
              : [...done, current.href];
            setDone(next);
            saveLocal(key, next);
          }}
        >
          {finished ? "已学完 ✓" : "标为学完"}
        </button>
        {chapters[index + 1] && (
          <Link href={chapters[index + 1].href}>下一节</Link>
        )}
      </div>
    </div>
  );
}
