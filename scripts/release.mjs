import { execFileSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
if (!process.stdin.isTTY) throw Error("请在交互终端确认");
const prompt = createInterface({
  input: process.stdin,
  output: process.stdout
});
const remote = "https://github.com/Mei-Q/Personal-Website.git";
const requireState = () => {
  if (
    git("branch", "--show-current") !== "main" ||
    git("remote", "get-url", "--push", "origin") !== remote ||
    git("diff", "--name-only") ||
    git("ls-files", "--others", "--exclude-standard")
  )
    throw Error("请核对 main 分支、远程仓库及未暂存的文件");
};
try {
  requireState();
  const head = git("rev-parse", "HEAD");
  if (git("ls-remote", "origin", "refs/heads/main").split(/\s/)[0] !== head)
    throw Error("请先核对本地与远程提交差异");
  const tree = git("write-tree");
  if (!git("diff", "--cached", "--name-only"))
    throw Error("请先暂存要发布的文件");
  console.log(git("-c", "core.quotepath=false", "diff", "--cached", "--stat"));
  git("diff", "--cached", "--check");
  for (const task of ["validate:content", "typecheck", "lint", "build"]) {
    execFileSync(process.execPath, [process.env.npm_execpath, "run", task], {
      stdio: "inherit",
      env: { ...process.env, STATIC_EXPORT: "true" }
    });
  }
  const msg = (await prompt.question("输入提交说明，留空取消 > ")).trim();
  if (
    msg &&
    (await prompt.question("确认提交以上暂存内容？输入 COMMIT > ")) === "COMMIT"
  ) {
    requireState();
    if (tree !== git("write-tree") || head !== git("rev-parse", "HEAD"))
      throw Error("暂存区已变动");
    console.log(git("commit", "-m", msg));
    const sha = git("rev-parse", "HEAD");
    if (git("rev-parse", "HEAD^{tree}") !== tree) throw Error("提交内容已变动");
    if (
      (await prompt.question(
        "推送 " +
          sha +
          " 到 " +
          remote +
          " main 并触发主站、镜像部署？输入 PUBLISH > "
      )) === "PUBLISH"
    ) {
      requireState();
      console.log(git("push", "origin", sha + ":refs/heads/main"));
    }
  }
} finally {
  prompt.close();
}
