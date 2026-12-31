"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Menu, X } from "lucide-react";
import { siteConfig } from "@/site.config";

const groups = [
  ["科研成果", "/research", "/posts", "/papers", "/projects"],
  [
    "学习资源",
    "/tutorials",
    "/resources",
    "/topics",
    "/archive",
    "/tags",
    "/categories"
  ],
  ["科研工具", "/tools", "/models"],
  ["关于我", "/about", "/cv"]
];
const labels = new Map(
  [
    ...siteConfig.nav,
    { href: "/research", label: "毕业设计专题" },
    { href: "/models", label: "三维实验室" },
    { href: "/tags", label: "标签" },
    { href: "/categories", label: "分类" }
  ].map((i) => [i.href, i.label])
);
export function Navigation() {
  const path = usePathname().replace(/\/$/, "") || "/";
  const [menu, set] = useState("");
  const [mobile, toggle] = useState(false);
  const root = useRef<HTMLElement>(null);
  function close() {
    toggle(false);
    set("");
  }
  useEffect(() => {
    function outside(e: Event) {
      if (!root.current?.contains(e.target as Node)) close();
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, []);
  const link = (href: string) => (
    <Link
      className="nav-option"
      aria-current={path === href ? "page" : undefined}
      key={href}
      href={href}
      prefetch={false}
      onClick={close}
    >
      {labels.get(href)}
    </Link>
  );
  return (
    <nav
      ref={root}
      className="ml-auto lg:mx-auto"
      aria-label="主导航"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          root.current
            ?.querySelector<HTMLButtonElement>("button[aria-expanded=true]")
            ?.focus();
          close();
        }
      }}
    >
      <button
        className="flex items-center p-1 lg:hidden"
        aria-label="网站导航"
        aria-expanded={mobile}
        onClick={() => {
          toggle(!mobile);
          set("");
        }}
      >
        {mobile ? <X size={20} /> : <Menu size={20} />}
      </button>
      <div
        className={"nav-groups " + (mobile ? "flex" : "hidden") + " lg:flex"}
      >
        {link("/")}
        {groups.map(([title, ...paths]) => (
          <div key={title} className="relative">
            <button
              className="nav-option"
              onClick={() => set(menu === title ? "" : title)}
              aria-expanded={menu === title}
              data-active={paths.some(
                (h) => path === h || path.startsWith(h + "/")
              )}
            >
              {title}
              <ChevronDown size={14} />
            </button>
            {menu === title && (
              <div className="nav-flyout">{paths.map(link)}</div>
            )}
          </div>
        ))}
        {link("/study")}
        {link("/search")}
      </div>
    </nav>
  );
}
