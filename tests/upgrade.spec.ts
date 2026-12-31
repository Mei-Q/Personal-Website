import { expect, test } from "@playwright/test";
import { demScale } from "../lib/geology";

test("归一化换算与边界", () => {
  const f = demScale(2, 4800, 10, 1, 1, 1)!;
  expect(f.mass).toBeCloseTo(1 / (6400 * Math.PI), 12);
  expect(f.time).toBeCloseTo(Math.sqrt(5), 10);
  expect(f.stress * 1e9).toBeCloseTo(19894.37, 2);
  expect(demScale(0, 4800, 10, 1, 1, 1)).toBeNull();
});
test("长代码精确命中、行定位与折叠", async ({ page }) => {
  await page.goto("search/");
  await page.getByLabel("搜索内容").fill("setPushing");
  await expect(page.locator("a[data-hit]").first()).toHaveAttribute(
    "href",
    /#code-1-L\d+/
  );
  await page.locator("a[data-hit]").first().click();
  await expect(page.locator("span[data-line][data-selected]")).toContainText(
    "setPushing"
  );
  await page.getByLabel("跳转到函数").selectOption({ index: 4 });
  await expect(page.locator("span[data-line][data-selected]")).toContainText(
    "setBoundary"
  );
  await page.getByRole("button", { name: "折叠", exact: true }).click();
  await expect(page.locator("pre[data-language]")).toBeHidden();
  await page.getByRole("button", { name: "展开", exact: true }).click();
  await expect(page.locator("pre[data-language]")).toBeVisible();
});
test("双 PDF 对照、移动端与正文切换", async ({ page }) => {
  await page.goto("tutorials/linux-ssh/");
  await page.getByLabel("对照阅读").click();
  const dialog = page.getByRole("dialog", { name: "文档对照" });
  await expect(dialog.locator("img")).toHaveCount(2);
  await dialog.getByLabel("下一页 1").click();
  await expect(dialog.getByText("2 / 9")).toBeVisible();
  await expect(dialog.getByText("1 / 4")).toBeVisible();
  await dialog.getByLabel("同步翻页").check();
  await dialog.getByLabel("下一页 1").click();
  await expect(dialog.getByText("3 / 4")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await dialog.getByLabel("文档 2").selectOption("0");
  await expect(dialog.locator(".reader-article")).toContainText("OpenSSH");
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true
  );
  await dialog.getByText("关闭对照").click();
  await expect(dialog).toBeHidden();
  await expect(page.locator(".reader-article")).toContainText("OpenSSH");
});
test("导航与专题入口、知识图谱", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await page.getByLabel("网站导航").click();
  await page.getByRole("button", { name: "科研成果" }).click();
  await page.getByRole("link", { name: "毕业设计专题", exact: true }).click();
  await expect(page.locator("h1")).toContainText("走滑断层");
  await page.getByText("浏览知识图谱").click();
  await expect(page.getByLabel("图谱中心")).toBeVisible();
  for (const slug of [
    "linux-ssh",
    "abaqus-ms-mpi",
    "dem-normalization",
    "yade-model-code"
  ])
    await expect(
      page.locator('.lab.grid a[href*="' + slug + '"]').first()
    ).toBeVisible();
  await page.getByLabel("图谱中心").selectOption("/tutorials/linux-ssh");
  await expect(page.locator("#map a").first()).toContainText("SSH");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth
    )
  ).toBe(true);
});
test("科研计算、绘图、代码对比和三维错距", async ({ page }) => {
  await page.goto("tools/#dem");
  await expect(page.getByText(/19894\.36/)).toBeVisible();
  await page.getByLabel("物理直径").fill("0");
  await expect(page.getByText(/必须为正/)).toBeVisible();
  await page.getByText("岩石力学", { exact: true }).click();
  await expect(page.getByText(/12.0000 GPa/)).toBeVisible();
  await page.getByText("数据与代码").click();
  await expect(page.getByLabel("数据折线图")).toBeVisible();
  const plot = page.waitForEvent("download");
  await page.getByText("导出 SVG 图表").click();
  expect((await plot).suggestedFilename()).toBe("plot.svg");
  await expect(page.locator(".katex")).toBeVisible();
  await expect(page.getByText("+ gravity = 1", { exact: true })).toBeVisible();
  await page.goto("models/#fault");
  await expect(page.getByText(/西盘 · 基底/)).toBeVisible({ timeout: 15000 });
  await page.getByLabel("水平错距").fill("-2");
  await expect(page.getByText(/水平错距 -2/)).toBeVisible();
});
test("工作台批量预检、去重、历史与回收还原", async ({ page }) => {
  await page.goto("http://127.0.0.1:4390/");
  page.on("dialog", (d) => d.accept());
  const md = {
    name: "Linux SSH.md",
    mimeType: "text/markdown",
    buffer: Buffer.from("# 我的 SSH 笔记\n\nLinux 教程")
  };
  await page
    .locator("#batch")
    .setInputFiles([
      md,
      { ...md, name: "重复.md" },
      { ...md, name: "跳过.docx" },
      { ...md, name: "Linux SSH.pdf", buffer: Buffer.from("%PDF-1.5\n%%EOF") }
    ]);
  await expect(page.locator("#feedback")).toContainText("2 项可选");
  await expect(page.locator("#plan")).toContainText("重复或目标文件名冲突");
  await expect(page.getByLabel("关联文章 Linux SSH.pdf")).toHaveValue(
    "linux-ssh"
  );
  await page.locator("#plan input").last().check();
  await page.locator("#import").click();
  await expect(page.locator("#feedback")).toContainText("已导入 2 项");
  await page
    .locator("#pick")
    .selectOption("public/files/posts/linux-ssh-pdf.json");
  await page.locator("#load").click();
  await expect(page.locator("#editor")).toHaveValue(/"slug": "linux-ssh"/);
  await page.locator("#pick").selectOption("content/posts/linux-ssh.md");
  await page.locator("#load").click();
  const editor = page.locator("#editor");
  await expect(editor).toHaveValue(/draft: true/);
  const text = await editor.inputValue();
  await editor.fill(text + "\n修订示例");
  await page.locator("#save").click();
  await expect(page.locator("#status")).toContainText("已保存");
  await page.getByText("版本历史与回收站").click();
  await page.locator("#history").click();
  await page.locator("#records button").first().click();
  await expect(editor).toHaveValue(text);
  await page.locator("#load").click();
  await expect(editor).toHaveValue(/修订示例/);
  await page.locator("#recycle").click();
  await page
    .locator("#records button")
    .filter({ hasText: "还原" })
    .first()
    .click();
  await expect(editor).toHaveValue(/修订示例/);
});

test.describe("搜索分片单次网络故障", () => {
  test.use({ serviceWorkers: "block" });
  test("初次加载目录、按栏目加载、分片异常回退", async ({ page }) => {
    const paths: string[] = [];
    page.on("request", (r) => paths.push(new URL(r.url()).pathname));
    await page.goto("search/");
    await expect(page.locator("a[data-hit]").first()).toBeVisible();
    expect(
      paths
        .filter((p) => p.includes("/search-data/"))
        .map((p) => p.split("/").pop())
    ).toEqual(["catalog.json"]);
    await page.getByLabel("全部栏目").selectOption("posts");
    await page.getByLabel("搜索内容").fill("setBoundary");
    await expect(page.locator("a[data-hit]").first()).toContainText("YADE");
    expect(paths.some((p) => p.endsWith("/posts.json"))).toBe(true);
    expect(paths.some((p) => p.endsWith("/tutorials.json"))).toBe(false);
    await page.route("**/search-data/tutorials.json", (r) => r.abort());
    await page.getByLabel("全部栏目").selectOption("tutorials");
    await page.getByLabel("搜索内容").fill("SSH");
    await expect(page.locator("a[data-hit]").first()).toContainText("SSH");
    expect(paths.some((p) => p.endsWith("/index-data.json"))).toBe(true);
  });
});
test("章节折叠与阅读数据本地自选记录", async ({ page }) => {
  await page.goto("study/");
  const toggle = page.getByLabel("在本机记录页面性能");
  await expect(toggle).not.toBeChecked();
  await toggle.check();
  await page.goto("posts/dem-normalization/");
  const button = page.locator(".section-fold").first();
  await button.click();
  await expect(button).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator("[data-collapsed]").first()).toBeHidden();
  await button.click();
  await expect(page.locator(".katex")).toHaveCount(42);
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("lab:page-samples")))
    .toContain("dem-normalization");
  await page.goto("study/");
  await expect(page.getByText("导出页面性能记录")).toBeVisible();
});
