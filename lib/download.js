const fs = require("node:fs");
const fsp = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");
const { pipeline } = require("node:stream/promises");
const { spawn } = require("node:child_process");
const { promisify } = require("node:util");

const execFileAsync = promisify(require("node:child_process").execFile);

const downloadsDir = path.join(process.cwd(), "downloads");

const contentTypeToExt = {
  "audio/aac": ".aac",
  "audio/flac": ".flac",
  "audio/mpeg": ".mp3",
  "audio/mp4": ".m4a",
  "audio/ogg": ".ogg",
  "audio/wav": ".wav",
  "video/mp4": ".mp4",
  "video/quicktime": ".mov",
  "video/webm": ".webm",
  "video/x-matroska": ".mkv"
};

function sanitizeFilename(input) {
  return input
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
}

function inferBaseName(targetUrl, contentDisposition) {
  const dispositionMatch = contentDisposition?.match(/filename\*?=(?:UTF-8''|")?([^";]+)/i);

  if (dispositionMatch?.[1]) {
    return sanitizeFilename(decodeURIComponent(dispositionMatch[1].replace(/"/g, "")));
  }

  try {
    const parsed = new URL(targetUrl);
    const lastSegment = decodeURIComponent(parsed.pathname.split("/").filter(Boolean).pop() || "");

    if (lastSegment) {
      return sanitizeFilename(lastSegment.replace(/\.[a-z0-9]{2,5}$/i, ""));
    }
  } catch {
    return "";
  }

  return "";
}

function extFromType(contentType, targetUrl) {
  const normalized = contentType?.split(";")[0]?.trim()?.toLowerCase();

  if (normalized && contentTypeToExt[normalized]) {
    return contentTypeToExt[normalized];
  }

  try {
    const parsed = new URL(targetUrl);
    const found = path.extname(parsed.pathname);
    return found || ".bin";
  } catch {
    return ".bin";
  }
}

function isDirectMedia(contentType) {
  const normalized = contentType?.split(";")[0]?.trim()?.toLowerCase() || "";
  return normalized.startsWith("audio/") || normalized.startsWith("video/");
}

async function downloadWithCurl(sourceUrl, sourcePath) {
  const headerPath = `${sourcePath}.headers.txt`;
  const { stdout } = await execFileAsync("curl", [
    "-L",
    "--silent",
    "--show-error",
    "--fail",
    "--dump-header",
    headerPath,
    "--output",
    sourcePath,
    "--write-out",
    "__META__%{url_effective}\t%{content_type}\t%{http_code}",
    sourceUrl
  ]);

  const marker = "__META__";
  const metaIndex = stdout.lastIndexOf(marker);

  if (metaIndex === -1) {
    throw new Error("curl 下载成功，但没有返回可解析的元数据。");
  }

  const meta = stdout.slice(metaIndex + marker.length).trim().split("\t");
  const headerRaw = await fsp.readFile(headerPath, "utf8").catch(() => "");
  await fsp.rm(headerPath, { force: true });

  const blocks = headerRaw
    .split(/\r?\n\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean);
  const lastHeaders = blocks.at(-1) || "";
  const contentDisposition = lastHeaders.match(/^content-disposition:\s*(.+)$/im)?.[1] || "";

  return {
    finalUrl: meta[0] || sourceUrl,
    contentType: meta[1] || "",
    statusCode: Number(meta[2] || 0),
    contentDisposition
  };
}

function runFfmpeg(args) {
  return new Promise((resolve, reject) => {
    const child = spawn("ffmpeg", args, {
      stdio: ["ignore", "ignore", "pipe"]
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

      reject(new Error(stderr || `ffmpeg exited with code ${code}`));
    });
  });
}

async function downloadOne(sourceUrl, mode) {
  await fsp.mkdir(downloadsDir, { recursive: true });

  let parsedUrl;

  try {
    parsedUrl = new URL(sourceUrl);
  } catch {
    throw new Error("链接格式不正确。");
  }

  if (!["http:", "https:"].includes(parsedUrl.protocol)) {
    throw new Error("只支持 http 或 https 直链。");
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const tempBaseName = `asset-${stamp}`;
  let baseName = tempBaseName;
  let finalUrl = sourceUrl;
  let contentType = "";
  let contentDisposition = "";
  let sourcePath = path.join(downloadsDir, `${tempBaseName}.bin`);

  try {
    const response = await fetch(parsedUrl, {
      redirect: "follow",
      headers: {
        "user-agent": "videodown-studio/0.1"
      }
    });

    if (!response.ok) {
      throw new Error(`远程资源返回 ${response.status}。`);
    }

    contentType = response.headers.get("content-type") || "";

    if (!isDirectMedia(contentType)) {
      throw new Error("当前链接不是可直接下载的音频/视频文件。请粘贴你拥有权限的媒体直链，而不是页面链接。");
    }

    finalUrl = response.url || sourceUrl;
    contentDisposition = response.headers.get("content-disposition") || "";
    baseName = inferBaseName(finalUrl, contentDisposition) || tempBaseName;
    const sourceExt = extFromType(contentType, finalUrl);
    sourcePath = path.join(downloadsDir, `${stamp}-${baseName}${sourceExt}`);

    await pipeline(response.body, fs.createWriteStream(sourcePath));
  } catch (fetchError) {
    const curlMeta = await downloadWithCurl(sourceUrl, sourcePath).catch((curlError) => {
      throw new Error(fetchError.message || curlError.message);
    });

    finalUrl = curlMeta.finalUrl || sourceUrl;
    contentType = curlMeta.contentType || "";
    contentDisposition = curlMeta.contentDisposition || "";

    if (!isDirectMedia(contentType)) {
      await fsp.rm(sourcePath, { force: true });
      throw new Error("当前链接不是可直接下载的音频/视频文件。请粘贴你拥有权限的媒体直链，而不是页面链接。");
    }

    baseName = inferBaseName(finalUrl, contentDisposition) || tempBaseName;
    const sourceExt = extFromType(contentType, finalUrl);
    const renamedPath = path.join(downloadsDir, `${stamp}-${baseName}${sourceExt}`);
    await fsp.rename(sourcePath, renamedPath);
    sourcePath = renamedPath;
  }

  let outputPath = sourcePath;
  let outputType = contentType.startsWith("audio/") ? "audio" : "video";

  if (mode === "audio") {
    outputPath = path.join(downloadsDir, `${stamp}-${baseName}.mp3`);
    await runFfmpeg([
      "-y",
      "-i",
      sourcePath,
      "-vn",
      "-codec:a",
      "libmp3lame",
      "-b:a",
      "320k",
      outputPath
    ]);
    outputType = "audio";
  }

  const stats = await fsp.stat(outputPath);

  return {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    mode,
    outputType,
    status: "completed",
    sourceUrl,
    finalUrl,
    contentType,
    fileName: path.basename(outputPath),
    filePath: outputPath,
    sizeBytes: stats.size
  };
}

async function downloadBatch(urls, mode) {
  const results = [];

  for (const rawUrl of urls) {
    const sourceUrl = rawUrl.trim();

    if (!sourceUrl) {
      continue;
    }

    try {
      const record = await downloadOne(sourceUrl, mode);
      results.push(record);
    } catch (error) {
      results.push({
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        mode,
        outputType: mode === "audio" ? "audio" : "video",
        status: "failed",
        sourceUrl,
        fileName: "",
        filePath: "",
        sizeBytes: 0,
        error: error.message
      });
    }
  }

  return results;
}

module.exports = {
  downloadBatch
};
