const fs = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");
const os = require("node:os");
const { spawn } = require("node:child_process");

const frameRoot = path.join(process.cwd(), "frame-output");
const jobsDir = path.join(frameRoot, "jobs");
const archivesDir = path.join(frameRoot, "archives");

function runCommand(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      stdio: ["ignore", "ignore", "pipe"],
      ...options
    });

    let stderr = "";

    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    child.on("close", (code) => {
      if (code === 0) {
        resolve();
        return;
      }

      reject(new Error(stderr || `${command} exited with code ${code}`));
    });
  });
}

function normalizeSource(input) {
  const source = String(input || "").trim();

  if (!source) {
    throw new Error("请填写视频直链或本地视频文件路径。");
  }

  try {
    const url = new URL(source);

    if (!["http:", "https:"].includes(url.protocol)) {
      throw new Error("只支持 http 或 https 视频直链。");
    }

    return source;
  } catch (error) {
    if (error.message.includes("只支持")) {
      throw error;
    }
  }

  const expanded = source.startsWith("~/") ? path.join(os.homedir(), source.slice(2)) : source;
  return path.resolve(expanded);
}

function buildFrameFilter(settings) {
  const splitMode = settings.splitMode === "fps" ? "fps" : "interval";

  if (splitMode === "fps") {
    const fps = Number(settings.fps || 1);

    if (!Number.isFinite(fps) || fps <= 0 || fps > 60) {
      throw new Error("每秒帧数需要在 0 到 60 之间。");
    }

    return `fps=${fps}`;
  }

  const intervalSeconds = Number(settings.intervalSeconds || 1);

  if (!Number.isFinite(intervalSeconds) || intervalSeconds <= 0 || intervalSeconds > 3600) {
    throw new Error("切分间隔需要在 0 到 3600 秒之间。");
  }

  return `fps=1/${intervalSeconds}`;
}

async function splitFrames(settings) {
  await fs.mkdir(jobsDir, { recursive: true });
  await fs.mkdir(archivesDir, { recursive: true });

  const source = normalizeSource(settings.source);
  const imageFormat = settings.imageFormat === "jpg" ? "jpg" : "png";
  const maxFrames = Math.max(1, Math.min(Number(settings.maxFrames || 120), 2000));
  const jobId = crypto.randomUUID();
  const outputDir = path.join(jobsDir, jobId);
  const archivePath = path.join(archivesDir, `${jobId}.zip`);
  const outputPattern = path.join(outputDir, `frame-%05d.${imageFormat}`);
  const filter = buildFrameFilter(settings);

  await fs.mkdir(outputDir, { recursive: true });

  const args = ["-y", "-i", source, "-vf", filter, "-frames:v", String(maxFrames)];

  if (imageFormat === "jpg") {
    const quality = Math.max(2, Math.min(Number(settings.jpegQuality || 2), 31));
    args.push("-q:v", String(quality));
  }

  args.push(outputPattern);

  await runCommand("ffmpeg", args);

  const files = (await fs.readdir(outputDir))
    .filter((file) => file.endsWith(`.${imageFormat}`))
    .sort();

  if (!files.length) {
    throw new Error("没有切出任何画面帧，请确认视频可读取，或调小切分间隔。");
  }

  await runCommand("zip", ["-q", "-r", archivePath, "."], { cwd: outputDir });
  const archiveStats = await fs.stat(archivePath);

  return {
    id: jobId,
    status: "completed",
    source,
    splitMode: settings.splitMode === "fps" ? "fps" : "interval",
    imageFormat,
    frameCount: files.length,
    outputDir,
    archivePath,
    archiveName: `frames-${jobId}.zip`,
    archiveSizeBytes: archiveStats.size,
    downloadUrl: `/api/frame-archives/${jobId}.zip`
  };
}

async function getFrameArchive(id) {
  const normalized = String(id || "").replace(/\.zip$/i, "");

  if (!/^[a-f0-9-]{36}$/i.test(normalized)) {
    throw new Error("切帧文件不存在。");
  }

  const archivePath = path.join(archivesDir, `${normalized}.zip`);
  const stats = await fs.stat(archivePath);

  return {
    id: normalized,
    archivePath,
    archiveName: `frames-${normalized}.zip`,
    sizeBytes: stats.size
  };
}

module.exports = {
  splitFrames,
  getFrameArchive
};
