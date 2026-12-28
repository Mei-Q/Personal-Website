"use client";
import { useRef, useEffect, type ComponentPropsWithoutRef } from "react";
import { withBasePath } from "@/lib/utils";

// Static hosts can serve the complete article (including its first image)
// in one response, even before the client router has loaded.
export function FastLink({
  href = "",
  ...props
}: ComponentPropsWithoutRef<"a">) {
  const timer = useRef<number | undefined>(undefined);
  const path = withBasePath(
    process.env.NEXT_PUBLIC_BASE_PATH
      ? href.replace(/^([^?#]*[^/?#])(?=[?#]|$)/, "$1/")
      : href
  );
  const cancel = () => window.clearTimeout(timer.current);
  useEffect(() => cancel, []);
  function warm() {
    const connection = (
      navigator as Navigator & {
        connection?: { saveData?: boolean; effectiveType?: string };
      }
    ).connection;
    if (connection?.saveData || connection?.effectiveType?.includes("2g"))
      return;
    cancel();
    timer.current = window.setTimeout(() => {
      const url = new URL(path, location.origin);
      if (url.origin !== location.origin) return;
      url.hash = "";
      if (
        Array.from(
          document.querySelectorAll<HTMLLinkElement>('link[rel="prefetch"]')
        ).some((link) => link.href === url.href)
      )
        return;
      const link = document.createElement("link");
      link.rel = "prefetch";
      link.as = "document";
      link.href = url.href;
      document.head.append(link);
    }, 150);
  }
  return (
    <a
      href={path}
      onMouseEnter={warm}
      onMouseLeave={cancel}
      onFocus={warm}
      onBlur={cancel}
      {...props}
    />
  );
}
