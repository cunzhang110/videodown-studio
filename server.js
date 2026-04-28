const http = require("node:http");
const fss = require("node:fs");
const fs = require("node:fs/promises");
const path = require("node:path");

const { downloadBatch } = require("./lib/download");
const { splitFrames, getFrameArchive } = require("./lib/frames");
const { syncHistoryToGit } = require("./lib/git-sync");
const { prependHistory, readHistory } = require("./lib/store");

const host = "127.0.0.1";
const port = Number(process.env.PORT || 3000);

const staticFiles = new Map([
  ["/", "index.html"],
  ["/index.html", "index.html"],
  ["/styles.css", "styles.css"],
  ["/app.js", "app.js"]
]);

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    "content-type": "application/json; charset=utf-8"
  });
  res.end(JSON.stringify(payload));
}

function sendFile(res, file, fileName, sizeBytes) {
  res.writeHead(200, {
    "content-type": "application/zip",
    "content-length": String(sizeBytes),
    "content-disposition": `attachment; filename="${fileName}"`
  });
  fss.createReadStream(file).pipe(res);
}

async function readBody(req) {
  const chunks = [];

  for await (const chunk of req) {
    chunks.push(chunk);
  }

  if (!chunks.length) {
    return {};
  }

  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

async function handleStatic(req, res) {
  const fileName = staticFiles.get(req.url);

  if (!fileName) {
    sendJson(res, 404, { ok: false, message: "Not found" });
    return;
  }

  const filePath = path.join(process.cwd(), fileName);
  const body = await fs.readFile(filePath);
  const type = fileName.endsWith(".css")
    ? "text/css; charset=utf-8"
    : fileName.endsWith(".js")
      ? "application/javascript; charset=utf-8"
      : "text/html; charset=utf-8";

  res.writeHead(200, { "content-type": type });
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  try {
    const requestUrl = new URL(req.url, `http://${host}:${port}`);

    if (req.method === "GET" && req.url === "/api/health") {
      sendJson(res, 200, { ok: true });
      return;
    }

    if (req.method === "GET" && req.url === "/api/history") {
      const history = await readHistory();
      sendJson(res, 200, { ok: true, history });
      return;
    }

    if (req.method === "POST" && req.url === "/api/download") {
      const body = await readBody(req);
      const urls = Array.isArray(body.urls) ? body.urls : [];
      const mode = body.mode === "audio" ? "audio" : "video";
      const autoSync = Boolean(body.autoSync);

      if (!urls.length) {
        sendJson(res, 400, { ok: false, message: "请至少输入一个直链。" });
        return;
      }

      const results = await downloadBatch(urls, mode);
      await prependHistory(results);

      let sync = null;

      if (autoSync) {
        sync = await syncHistoryToGit();
      }

      sendJson(res, 200, {
        ok: true,
        results,
        sync
      });
      return;
    }

    if (req.method === "POST" && req.url === "/api/frames") {
      const body = await readBody(req);
      const frameJob = await splitFrames(body);
      sendJson(res, 200, { ok: true, frameJob });
      return;
    }

    if (req.method === "GET" && requestUrl.pathname.startsWith("/api/frame-archives/")) {
      const id = requestUrl.pathname.split("/").pop();
      const archive = await getFrameArchive(id);
      sendFile(res, archive.archivePath, archive.archiveName, archive.sizeBytes);
      return;
    }

    if (req.method === "POST" && req.url === "/api/sync") {
      const sync = await syncHistoryToGit();
      sendJson(res, sync.ok ? 200 : 400, sync);
      return;
    }

    if (req.method === "GET") {
      await handleStatic(req, res);
      return;
    }

    sendJson(res, 405, { ok: false, message: "Method not allowed" });
  } catch (error) {
    sendJson(res, 500, {
      ok: false,
      message: error.message || "服务器内部错误。"
    });
  }
});

server.listen(port, host, () => {
  console.log(`VideoDown Studio running at http://${host}:${port}`);
});
