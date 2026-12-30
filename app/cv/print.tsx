"use client";
import { siteConfig as site } from "@/site.config";
import { download } from "@/components/study/library";
export function PrintCV() {
  return (
    <div className="lab row no-print">
      <button onClick={() => window.print()}>打印 / 另存 PDF</button>
      <button
        onClick={() =>
          download(
            "Academic-CV.md",
            [
              "# " + site.author.name,
              site.author.title,
              site.author.email,
              "## Education",
              ...site.cv.education.map((e) =>
                [e.title, e.organization, e.period].join(" · ")
              ),
              "## Experience",
              "- Personal research website and public knowledge base (2026 – present)",
              "- Three-dimensional geological visualization and interactive scenes",
              "- Research data workflows and web development",
              "## Skills",
              ...site.cv.skills.map((s) => "- " + s)
            ].join("\n\n")
          )
        }
      >
        英文简历 Markdown
      </button>
    </div>
  );
}
