import { test, expect } from "@playwright/test";
import { utm, dipAngle, angleText } from "../lib/geology";
test("坐标与视倾角算例", () => {
  const [x, y] = utm(12, 56, 32);
  expect(x).toBeCloseTo(687071.4391, 2);
  expect(y).toBeCloseTo(6210141.3267, 2);
  expect(utm(x, y, 32, false, true)[0]).toBeCloseTo(12, 6);
  expect(() => utm(120, 95, 51)).toThrow();
  expect(dipAngle(45, 40, 70)).toBeCloseTo(26.565, 3);
  expect(dipAngle(26.565051, 40, 70, true)).toBeCloseTo(45, 4);
  expect(dipAngle(45, 0, 0)).toBe(0);
  expect(dipAngle(30, 0, 90)).toBeCloseTo(30);
  expect(angleText(-1.5)).toContain("−1° 30′");
});
test("首页与拼音搜索、PDF 页码、全屏及收藏", async ({ page }) => {
  await page.goto("./");
  await expect(
    page.getByText("三维地质实验室", { exact: false }).first()
  ).toBeVisible();
  await page.getByLabel("快捷搜索").click();
  await page.getByLabel("搜索内容").fill("gouzaodizhixue");
  await expect(
    page.getByRole("heading", { name: "构造地质学笔记" }).last()
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await page.goto("search/");
  await page.getByLabel("搜索内容").fill("type:pdf GMT");
  await page.getByText("第 2 页", { exact: true }).first().click();
  await expect(page.getByLabel("跳转到页码")).toHaveValue("2");
  await page.getByLabel("关闭面板").click();
  await page.getByLabel("全屏阅读").click();
  await page.getByLabel("退出全屏").click();
  await page.getByLabel("阅读设置").click();
  await page.getByText("收藏", { exact: true }).click();
  await page.goto("study/");
  await page.getByText("收藏", { exact: true }).first().click();
  await expect(page.getByText(/GMT实验教程 ↗/)).toBeVisible();
});
test("手机端中文路径、分页及笔记", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const seen: string[] = [];
  page.on("request", (r) => seen.push(r.url()));
  await page.goto("tutorials/构造地质学笔记/");
  await expect
    .poll(() =>
      page
        .locator("#reader picture img")
        .first()
        .evaluate((n: HTMLImageElement) => n.naturalWidth)
    )
    .toBe(760);
  await expect
    .poll(() => seen.some((u) => u.includes("layer-1.json")))
    .toBeTruthy();
  expect(seen.some((u) => u.includes("layers.json"))).toBeFalsy();
  await page.getByLabel("下一页").click();
  await expect(page.getByLabel("跳转到页码")).toHaveValue("2");
  await page.getByLabel("书签与笔记").click();
  await page.getByLabel("阅读笔记").fill("构造地质测试");
  await page.getByText("保存当前位置").click();
  await expect(page.getByText(/第 2 页 · 构造地质测试/)).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth
    )
  ).toBeTruthy();
});
test("离线预览与正文恢复", async ({ page, context }) => {
  await page.goto("posts/reproducible-research-workflow/");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.getByLabel("阅读设置").click();
  await page.getByText("保存离线预览").click();
  await expect(page.getByText(/已保存到书房/)).toBeVisible({ timeout: 16000 });
  await context.setOffline(true);
  await page.reload();
  await page.getByLabel("专注阅读").click();
  await expect(page.getByLabel("退出专注阅读")).toBeVisible();
});
test("工具、三维模型、点云", async ({ page }) => {
  await page.goto("tools/");
  await expect(page.getByText(/26.565/)).toBeVisible();
  await page.goto("models/");
  await expect(page.getByText(/1 · 基底/)).toBeVisible({ timeout: 14000 });
  await page
    .getByLabel("导入模型")
    .setInputFiles({
      name: "孔.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("孔号,X,Y,Z\nZK01,1,2,3\nZK01,2,3,4")
    });
  await expect(page.getByText(/1 · ZK01/)).toBeVisible();
  await page
    .getByLabel("导入模型")
    .setInputFiles({
      name: "plane.obj",
      mimeType: "text/plain",
      buffer: Buffer.from("o Planar\nv 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3")
    });
  await expect(page.getByText(/1 · Planar/)).toBeVisible();
});
test("文献导入与导出", async ({ page }) => {
  await page.goto("study/");
  await page.getByText("文献库", { exact: true }).click();
  await page
    .locator('input[accept=".bib"]')
    .setInputFiles({
      name: "refs.bib",
      mimeType: "text/plain",
      buffer: Buffer.from(
        "@article{test,title={Geo test},author={Test, A},year={2025}}"
      )
    });
  await expect(page.getByText("Geo test", { exact: true })).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByText("导出 RIS").click();
  expect((await download).suggestedFilename()).toBe("library.ris");
});
test("本地管理预览与来源限制", async ({ page, request }) => {
  await page.goto("http://127.0.0.1:4390/");
  await expect(page.locator("#editor")).toHaveValue(/Sweet Lemon/);
  await page.locator("#slug").fill("测试资料");
  await page.getByText("新建 Markdown").click();
  await expect(page.locator("article h2")).toHaveText("正文");
  page.on("dialog", async (dialog) => {
    await dialog.accept();
  });
  await page.getByText("保存到本地").click();
  await expect(page.locator("#status")).toHaveText("已保存");
  await page
    .locator("#upload")
    .setInputFiles({
      name: "测试附表.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("x,y,z\\n1,2,3")
    });
  await expect(page.locator("#name")).toHaveText(
    "public/files/posts/测试附表.json"
  );
  expect(
    (
      await request.post("http://127.0.0.1:4390/api", { data: { op: "list" } })
    ).status()
  ).toBe(403);
});
test("框选与离线跨页阅读", async ({ page, context }) => {
  await page.goto("tutorials/地图学与计算机制图-gmt实验教程/");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.getByLabel("书签与笔记").click();
  await page.getByText("框选", { exact: true }).click();
  const canvas = page.locator('[data-sheet="1"] canvas');
  await canvas.scrollIntoViewIfNeeded();
  const b = (await canvas.boundingBox())!;
  await page.mouse.move(b.x + 100, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + 200, b.y + b.height / 2 + 80, { steps: 6 });
  await page.mouse.up();
  await expect(
    page.getByRole("button", { name: "第 1 页 · 框选" })
  ).toBeVisible();
  const pdf = page.waitForEvent("download");
  await page.getByText("导出批注 PDF").click();
  expect((await pdf).suggestedFilename()).toContain("批注");
  await page.getByLabel("阅读设置").click();
  await page.getByText("保存离线预览").click();
  await expect(page.getByText(/已保存到书房/)).toBeVisible({ timeout: 18000 });
  await context.setOffline(true);
  await page.reload();
  await page.getByLabel("跳转到页码").fill("6");
  await page.getByLabel("跳转到页码").press("Enter");
  await expect
    .poll(() =>
      page
        .locator('[data-sheet="6"] img')
        .evaluate((n: HTMLImageElement) => n.naturalWidth)
    )
    .toBeGreaterThan(0);
});
test("原件批量下载及双站跳转参数", async ({ page }) => {
  await page.goto("resources/");
  await page.locator("input[type=checkbox]").first().check();
  const save = page.waitForEvent("download");
  await page.getByRole("button", { name: /打包下载/ }).click();
  expect((await save).suggestedFilename()).toContain(".zip");
  await page.goto("tutorials/构造地质学笔记/");
  await page.getByLabel("下一页").click();
  await page.getByLabel("阅读设置").click();
  const mirror = process.env.GITHUB_PAGES === "true";
  const dest = mirror
    ? "https://personal-website-sweetlemon.vercel.app"
    : "https://mei-q.github.io";
  await page.route(dest + "/**", (r) => r.fulfill({ body: "ok" }));
  await page.getByRole("button", { name: /并续读/ }).click();
  await expect(page).toHaveURL(/page=2/);
  expect(page.url().startsWith(dest)).toBeTruthy();
});
test("阅读备份可合并到新浏览器", async ({ page, browser, baseURL }) => {
  await page.goto("tutorials/构造地质学笔记/");
  await page.getByLabel("书签与笔记").click();
  await page.getByLabel("阅读笔记").fill("核对褶皱");
  await page.getByText("保存当前位置").click();
  await page.goto("study/");
  const d = page.waitForEvent("download");
  await page.getByText("导出备份").click();
  const data = await (await d).path();
  const other = await browser.newPage({ baseURL });
  await other.goto("study/");
  other.on("dialog", (dialog) => dialog.accept());
  await other.locator("input[type=file]").setInputFiles(data!);
  await expect(other.getByText(/已合并/)).toBeVisible();
  await other.getByText("批注", { exact: true }).click();
  await expect(other.getByText(/核对褶皱/)).toBeVisible();
  await other.close();
});
test("主要页面适配桌面与移动端", async ({ page }, info) => {
  for (const width of [390, 1366]) {
    await page.setViewportSize({ width, height: 860 });
    for (const url of [
      "./",
      "models/",
      "tools/",
      "topics/",
      "resources/",
      "study/"
    ]) {
      await page.goto(url);
      await expect(page.locator("h1")).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth
        ),
        url
      ).toBeTruthy();
      if (width === 1366 && url === "models/")
        await expect(page.getByText(/1 · 基底/)).toBeVisible();
      if (url === "models/" || url === "./")
        await page.screenshot({
          path: info.outputPath(
            (url === "models/" ? "model" : "home") + width + ".png"
          )
        });
    }
  }
});
