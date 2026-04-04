const { execFile } = require("node:child_process");
const { promisify } = require("node:util");

const execFileAsync = promisify(execFile);

async function runGit(args) {
  return execFileAsync("git", args, {
    cwd: process.cwd(),
    timeout: 120000
  });
}

async function syncHistoryToGit() {
  try {
    await runGit(["rev-parse", "--is-inside-work-tree"]);
  } catch {
    return {
      ok: false,
      message: "当前目录还不是 Git 仓库，无法同步到 GitHub。"
    };
  }

  await runGit(["add", "data/downloads.json"]);
  const { stdout: diff } = await runGit(["status", "--short", "data/downloads.json"]);

  if (!diff.trim()) {
    return {
      ok: true,
      message: "下载历史没有变化，不需要提交。"
    };
  }

  const message = `sync download history ${new Date().toISOString()}`;
  await runGit(["commit", "-m", message]);

  try {
    const { stdout: remotes } = await runGit(["remote"]);

    if (!remotes.split(/\r?\n/).some((item) => item.trim() === "origin")) {
      return {
        ok: false,
        message: "已经生成本地提交，但还没有 origin 远程仓库，暂时不能推送到 GitHub。"
      };
    }

    await runGit(["push", "origin", "HEAD"]);

    return {
      ok: true,
      message: "下载历史已经提交并推送到 GitHub。"
    };
  } catch (error) {
    return {
      ok: false,
      message: `本地提交成功，但推送失败：${error.stderr || error.message}`
    };
  }
}

module.exports = {
  syncHistoryToGit
};
