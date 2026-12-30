"use client";
import { record, collectNotes } from "@/components/study/library";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState
} from "react";
import type { ReaderFile } from "@/lib/types";
import {
  readLocal,
  saveLocal,
  storageKey,
  type Position,
  type Mark
} from "./storage";

export function useReading(
  file: ReaderFile,
  expanded: boolean,
  source: boolean
) {
  const total = file.preview?.pages?.length ?? 0;
  const key = storageKey(file);
  const scroll = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [mode, setMode] = useState("continuous");
  const [angle, setAngle] = useState(file.rotation ?? 0);
  const [fraction, setFraction] = useState(0);
  const [resume, setResume] = useState<Position>();
  const [marks, setMarks] = useState<Mark[]>([]);
  const [ready, setReady] = useState(false);
  const [target, setTarget] = useState<{ page: number; fraction: number }>();
  const free = !!file.article && !expanded && !source;
  const go = useCallback(
    (n: number, f = 0) => {
      const p = Math.max(1, Math.min(total || 1, Math.round(n) || 1));
      setPage(p);
      setFraction(f);
      setTarget({ page: p, fraction: f });
      setResume(undefined);
    },
    [total]
  );
  const initialize = useEffectEvent(() => {
    const params = new URLSearchParams(location.search);
    const stored = readLocal<Position | undefined>(key, undefined);
    const all = collectNotes(file);
    const current = readLocal<Mark[] | null>(key + ":marks", null);
    setMarks(current ?? [...new Map(all.map((m) => [m.time, m])).values()]);
    if (stored) {
      setZoom(stored.zoom);
      setMode(stored.mode);
      setAngle(stored.angle);
    }
    if (
      params.get("file") === file.key &&
      (params.has("page") || params.has("pos"))
    ) {
      go(
        Number(params.get("page")),
        Math.max(0, Math.min(1, Number(params.get("pos")) || 0))
      );
    } else if (
      stored &&
      (stored.page > 1 || stored.fraction > 0.02) &&
      !location.hash
    )
      setResume(stored);
    setReady(true);
  });
  useEffect(() => {
    const id = requestAnimationFrame(() => initialize());
    return () => cancelAnimationFrame(id);
  }, [key]);
  const previousLayout = useRef({ expanded, source });
  const restore = useEffectEvent(() => {
    if (ready && !resume) go(page, fraction);
  });
  useEffect(() => {
    const prev = previousLayout.current;
    previousLayout.current = { expanded, source };
    if (prev.expanded === expanded && prev.source === source) return;
    const id = requestAnimationFrame(() => restore());
    return () => cancelAnimationFrame(id);
  }, [expanded, source]);
  const position = useEffectEvent(() => {
    const box = scroll.current;
    if (!box || !ready || target || resume) return;
    if (free) {
      const rect = box.getBoundingClientRect();
      setFraction(
        Math.max(
          0,
          Math.min(
            1,
            (100 - rect.top) /
              Math.max(1, box.scrollHeight - window.innerHeight + 140)
          )
        )
      );
    } else if (total && mode === "spread") {
      return;
    } else if (total) {
      // Use offsets inside the scroller. Screen coordinates can transiently be
      // zero while the browser moves the reader into its fullscreen layer.
      if (!box.clientHeight || !box.clientWidth) return;
      const top = box.scrollTop + Math.min(90, box.clientHeight / 4);
      const sheets = box.querySelectorAll<HTMLElement>("[data-sheet]");
      for (const el of sheets) {
        if (el.offsetHeight === 0 || el.offsetTop + el.offsetHeight <= top)
          continue;
        if (el.offsetTop > top + 12) return;
        setPage(Number(el.dataset.sheet));
        setFraction(
          Math.min(
            1,
            Math.max(0, (box.scrollTop - el.offsetTop + 12) / el.offsetHeight)
          )
        );
        break;
      }
    } else
      setFraction(
        box.scrollTop / Math.max(1, box.scrollHeight - box.clientHeight)
      );
  });
  useEffect(() => {
    const box = scroll.current;
    if (!box) return;
    const scroller = free ? window : box;
    let id = 0;
    function update() {
      cancelAnimationFrame(id);
      id = requestAnimationFrame(() => position());
    }
    scroller.addEventListener("scroll", update, { passive: true });
    return () => {
      cancelAnimationFrame(id);
      scroller.removeEventListener("scroll", update);
    };
  }, [free]);
  useEffect(() => {
    if (!target) return;
    let observer: MutationObserver | undefined;
    function place() {
      const box = scroll.current;
      if (!box || !target) return;
      if (box.querySelector("[data-document-pending]")) {
        observer ??= new MutationObserver(place);
        observer.observe(box, { childList: true, subtree: true });
        return;
      }
      observer?.disconnect();
      if (free) {
        window.scrollBy({
          top:
            box.getBoundingClientRect().top -
            100 +
            target.fraction * Math.max(1, box.scrollHeight - innerHeight + 140),
          behavior: "instant"
        });
      } else {
        const sheet = box.querySelector<HTMLElement>(
          '[data-sheet="' + target.page + '"]'
        );
        const y = sheet
          ? sheet.offsetTop - 12 + sheet.offsetHeight * target.fraction
          : (box.scrollHeight - box.clientHeight) * target.fraction;
        box.scrollTo({ top: y, left: 0, behavior: "instant" });
      }
      setTarget(undefined);
    }
    const id = requestAnimationFrame(place);
    return () => {
      observer?.disconnect();
      cancelAnimationFrame(id);
    };
  }, [target, free]);
  const persist = useEffectEvent(() => {
    if (!ready || resume) return;
    const p = { page, fraction, zoom, mode, angle, time: Date.now() };
    saveLocal(key, p);
    record(file, p);
  });
  useEffect(() => {
    if (!ready) return;
    const id = setTimeout(() => persist(), 350);
    return () => clearTimeout(id);
  }, [ready, page, fraction, zoom, mode, angle, resume]);
  useEffect(() => {
    const save = () => persist();
    window.addEventListener("pagehide", save);
    return () => {
      window.removeEventListener("pagehide", save);
      save();
    };
  }, [key]);
  function changeMarks(next: Mark[]) {
    record(file, { page, fraction, zoom, mode, angle, time: Date.now() });
    setMarks(next);
    return saveLocal(key + ":marks", next);
  }
  function scale(level: number) {
    setZoom(Math.min(350, Math.max(50, level)));
    go(page, fraction);
  }
  function rotate() {
    setAngle((angle + 90) % 360);
    go(page);
  }
  return {
    key,
    scroll,
    page,
    setPage,
    zoom,
    scale,
    angle,
    rotate,
    mode,
    setMode,
    go,
    total,
    fraction,
    resume,
    setResume,
    marks,
    changeMarks
  };
}
