import type { ReaderFile } from "@/lib/types";
import { withBasePath } from "@/lib/utils";

export type Position = {
  page: number;
  fraction: number;
  zoom: number;
  angle: number;
  mode: string;
  time: number;
};
export type Mark = {
  quote?: string;
  style?: string;
  color?: string;
  points?: number[][];
  revision?: string;
  page: number;
  fraction: number;
  note: string;
  time: number;
};
export function storageKey(file: ReaderFile) {
  return (
    "lab:reader:" +
    withBasePath(file.key) +
    ":" +
    (file.preview?.id ?? file.version ?? "")
  );
}
export function readLocal<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback;
  } catch {
    return fallback;
  }
}
export function saveLocal(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
export function readerUrl(path: string, key: string, page?: number) {
  const params = new URLSearchParams({ file: key });
  if (page) params.set("page", String(page));
  return path + "?" + params;
}
export function asset(file: ReaderFile, name: string) {
  return withBasePath("/reader-assets/" + file.preview?.id + "/" + name);
}
