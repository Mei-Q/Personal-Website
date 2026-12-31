"use client";

import { useEffect } from "react";

export function CodeCopyEnhancer() {
  useEffect(() => {
    const root =
      document.querySelector("#reader") ?? document.querySelector(".prose");
    if (!root) return;
    const processed = new WeakSet<HTMLElement>();
    const bars = new Set<HTMLElement>();
    function reveal(target: Element) {
      const section = target.closest<HTMLElement>("[data-collapsed]");
      if (!section) return;
      let header = section.previousElementSibling;
      while (header && header.tagName !== "H2")
        header = header.previousElementSibling;
      header?.querySelector<HTMLButtonElement>(".section-fold")?.click();
    }
    function locate() {
      if (location.hash) {
        let hash = location.hash.slice(1);
        try {
          hash = decodeURIComponent(hash);
        } catch {
          /* external fragments can contain a literal percent */
        }
        const target = document.getElementById(hash);
        if (target) reveal(target);
      }
      document
        .querySelectorAll("[data-line][data-selected]")
        .forEach((l) => l.removeAttribute("data-selected"));
      if (!/^#code-\d+-L\d+$/.test(location.hash)) return;
      const line = document.getElementById(location.hash.slice(1));
      if (!line) return;
      line.dataset.selected = "true";
      const pre = line.closest("pre")!;
      if (pre.hidden)
        pre.parentElement
          ?.querySelector<HTMLButtonElement>("[data-fold]")
          ?.click();
      line.scrollIntoView({ block: "center" });
    }
    function init() {
      let added = false;
      for (const bar of bars) if (!bar.isConnected) bars.delete(bar);
      root!
        .querySelectorAll<HTMLElement>(".reader-article > h2[id]")
        .forEach((heading) => {
          if (processed.has(heading)) return;
          processed.add(heading);
          const button = document.createElement("button");
          button.type = "button";
          button.className = "section-fold";
          button.setAttribute(
            "aria-label",
            "折叠或展开章节 " + heading.textContent
          );
          button.setAttribute("aria-expanded", "true");
          button.onclick = () => {
            const hide = button.getAttribute("aria-expanded") === "true";
            button.setAttribute("aria-expanded", String(!hide));
            let next = heading.nextElementSibling;
            while (next && !/^H[12]$/.test(next.tagName)) {
              next.toggleAttribute("data-collapsed", hide);
              next = next.nextElementSibling;
            }
          };
          heading.append(button);
          bars.add(button);
        });
      root!
        .querySelectorAll<HTMLElement>("pre[data-language]")
        .forEach((pre, b) => {
          if (processed.has(pre)) return;
          processed.add(pre);
          added = true;
          const bar = document.createElement("div");
          bar.className = "code-tools not-prose";
          const label = document.createElement("span");
          label.textContent = pre.dataset.language || "代码";
          bar.append(label);
          const select = document.createElement("select");
          select.setAttribute("aria-label", "跳转到函数");
          select.add(new Option("函数目录", ""));
          const lines = [...pre.querySelectorAll<HTMLElement>("[data-line]")];
          const jump = (id: string) => {
            const url = new URL(location.href);
            url.hash = id;
            history.replaceState(history.state, "", url);
            locate();
          };
          lines.forEach((line, i) => {
            line.onclick = (e) => {
              if (e.clientX - line.getBoundingClientRect().left < 36)
                jump(line.id);
            };
            line.id = "code-" + (b + 1) + "-L" + (i + 1);
            line.dataset.number = String(i + 1);
            const fn = line.textContent?.match(
              /^\s*(?:async\s+)?(?:def|function|class)\s+([\w$]+)/
            );
            if (fn) select.add(new Option(fn[1] + " · " + (i + 1), line.id));
          });
          if (select.length > 1) {
            select.onchange = () => {
              if (select.value) jump(select.value);
              select.selectedIndex = 0;
            };
            bar.append(select);
          }
          function action(name: string, fn: (btn: HTMLButtonElement) => void) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.textContent = name;
            btn.onclick = () => fn(btn);
            bar.append(btn);
            return btn;
          }
          if (lines.length > 8)
            action("折叠", (btn) => {
              pre.hidden = !pre.hidden;
              btn.textContent = pre.hidden ? "展开" : "折叠";
              btn.setAttribute("aria-expanded", String(!pre.hidden));
            }).dataset.fold = "";
          const copy = async (
            btn: HTMLButtonElement,
            value: string,
            reset: string
          ) => {
            try {
              await navigator.clipboard.writeText(value);
              btn.textContent = "已复制";
            } catch {
              btn.textContent = "复制失败";
            }
            setTimeout(() => {
              btn.textContent = reset;
            }, 1500);
          };
          action("复制", (btn) =>
            copy(
              btn,
              lines.length
                ? lines.map((l) => l.textContent).join("\n")
                : pre.textContent || "",
              "复制"
            )
          );
          const link = action("行链接", (btn) => {
            const selection = window.getSelection()?.anchorNode;
            const current = selection?.parentElement?.closest("[data-line]");
            const line =
              current && pre.contains(current)
                ? current
                : pre.querySelector("[data-selected]") || lines[0];
            if (line) {
              jump(line.id);
              void copy(btn, location.href, "行链接");
            }
          });
          link.title = "选择一行中的文字，再复制该行链接";
          pre.before(bar);
          bars.add(bar);
        });
      if (added) locate();
    }
    const observer = new MutationObserver(init);
    observer.observe(root, { childList: true, subtree: true });
    init();
    window.addEventListener("hashchange", locate);
    return () => {
      observer.disconnect();
      window.removeEventListener("hashchange", locate);
      bars.forEach((b) => b.remove());
    };
  }, []);
  return null;
}
