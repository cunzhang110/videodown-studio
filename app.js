const form = document.querySelector("#download-form");
const urlsField = document.querySelector("#urls");
const modeField = document.querySelector("#mode");
const autoSyncField = document.querySelector("#auto-sync");
const downloadButton = document.querySelector("#download-button");
const syncButton = document.querySelector("#sync-button");
const refreshButton = document.querySelector("#refresh-button");
const statusNode = document.querySelector("#status");
const historyNode = document.querySelector("#history");
const noticeNode = document.querySelector("#runtime-notice-body");
const frameForm = document.querySelector("#frame-form");
const frameSourceField = document.querySelector("#frame-source");
const frameSplitModeField = document.querySelector("#frame-split-mode");
const frameRateLabel = document.querySelector("#frame-rate-label");
const frameRateValue = document.querySelector("#frame-rate-value");
const frameFormatField = document.querySelector("#frame-format");
const frameMaxField = document.querySelector("#frame-max");
const frameButton = document.querySelector("#frame-button");
const frameStatusNode = document.querySelector("#frame-status");

function renderRuntimeNotice() {
  const isVercel = window.location.hostname.endsWith("vercel.app");

  if (isVercel) {
    noticeNode.innerHTML =
      "你现在打开的是 Vercel 线上看板。这里可以看历史记录，但不会真正执行下载，也不会把音视频文件落到服务器磁盘。要实际下载，请在本地运行 `npm run dev` 后访问 `http://127.0.0.1:3000`。";
    form.querySelectorAll("textarea, select, input, button").forEach((node) => {
      if (node.id !== "refresh-button") {
        node.disabled = true;
      }
    });
    frameForm.querySelectorAll("input, select, button").forEach((node) => {
      node.disabled = true;
    });
    return;
  }

  noticeNode.innerHTML =
    "你现在打开的是本地下载控制台。只有在这里，粘贴你拥有权限的音频或视频直链后，文件才会保存到本机 `downloads/` 目录；视频切帧也会写入本机 `frame-output/` 目录。";
}

function formatBytes(bytes) {
  if (!bytes) {
    return "0 B";
  }

  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let index = 0;

  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index += 1;
  }

  return `${value.toFixed(value >= 100 || index === 0 ? 0 : 1)} ${units[index]}`;
}

function escapeHtml(input) {
  return String(input)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderStatus(results, sync) {
  if (!results?.length && !sync?.message) {
    statusNode.className = "status-empty";
    statusNode.textContent = "还没有执行下载任务。";
    return;
  }

  const cards = (results || [])
    .map((item) => {
      const ok = item.status === "completed";
      return `
        <article class="result-card">
          <header>
            <div>
              <strong>${escapeHtml(item.fileName || "任务失败")}</strong>
            </div>
            <span class="badge ${ok ? "ok" : "fail"}">${ok ? "done" : "failed"}</span>
          </header>
          <div class="detail-row"><strong>来源</strong> <span class="mono">${escapeHtml(item.sourceUrl)}</span></div>
          <div class="detail-row"><strong>模式</strong> ${escapeHtml(item.mode)}</div>
          <div class="detail-row"><strong>体积</strong> ${formatBytes(item.sizeBytes)}</div>
          <div class="detail-row"><strong>保存路径</strong> <span class="mono">${escapeHtml(item.filePath || item.error || "无")}</span></div>
        </article>
      `;
    })
    .join("");

  const syncMessage = sync?.message
    ? `<article class="result-card"><header><strong>Git 同步</strong><span class="badge ${sync.ok ? "ok" : "fail"}">${sync.ok ? "done" : "warn"}</span></header><div class="detail-row">${escapeHtml(sync.message)}</div></article>`
    : "";

  statusNode.className = "status-stack";
  statusNode.innerHTML = `${cards}${syncMessage}`;
}

function renderHistory(history) {
  if (!history?.length) {
    historyNode.innerHTML = '<div class="status-empty">历史记录还是空的。</div>';
    return;
  }

  historyNode.innerHTML = history
    .map((item) => {
      const ok = item.status === "completed";
      const canSplitFrames = ok && item.outputType === "video" && item.filePath;
      const frameAction = canSplitFrames
        ? `<button type="button" class="mini-action" data-frame-source="${escapeHtml(item.filePath)}">切帧</button>`
        : "";
      return `
        <article class="history-card">
          <header>
            <div>
              <strong>${escapeHtml(item.fileName || "失败记录")}</strong>
            </div>
            <div class="card-actions">
              ${frameAction}
              <span class="badge ${ok ? "ok" : "fail"}">${ok ? item.outputType : "error"}</span>
            </div>
          </header>
          <div class="detail-row"><strong>时间</strong> ${escapeHtml(new Date(item.createdAt).toLocaleString())}</div>
          <div class="detail-row"><strong>来源</strong> <span class="mono">${escapeHtml(item.sourceUrl)}</span></div>
          <div class="detail-row"><strong>大小</strong> ${formatBytes(item.sizeBytes)}</div>
          <div class="detail-row"><strong>文件</strong> <span class="mono">${escapeHtml(item.filePath || item.error || "无")}</span></div>
        </article>
      `;
    })
    .join("");

  historyNode.querySelectorAll("[data-frame-source]").forEach((button) => {
    button.addEventListener("click", () => {
      frameSourceField.value = button.dataset.frameSource || "";
      document.querySelector(".frame-panel").scrollIntoView({ behavior: "smooth", block: "start" });
      frameSourceField.focus();
    });
  });
}

function renderFrameStatus(frameJob, errorMessage) {
  if (errorMessage) {
    frameStatusNode.className = "status-stack";
    frameStatusNode.innerHTML = `
      <article class="result-card">
        <header>
          <strong>切帧失败</strong>
          <span class="badge fail">failed</span>
        </header>
        <div class="detail-row">${escapeHtml(errorMessage)}</div>
      </article>
    `;
    return;
  }

  if (!frameJob) {
    frameStatusNode.className = "status-empty";
    frameStatusNode.textContent = "还没有切分画面帧。";
    return;
  }

  frameStatusNode.className = "status-stack";
  frameStatusNode.innerHTML = `
    <article class="result-card">
      <header>
        <strong>${escapeHtml(frameJob.archiveName)}</strong>
        <span class="badge ok">ready</span>
      </header>
      <div class="detail-row"><strong>帧数</strong> ${escapeHtml(frameJob.frameCount)}</div>
      <div class="detail-row"><strong>图片格式</strong> ${escapeHtml(frameJob.imageFormat.toUpperCase())}</div>
      <div class="detail-row"><strong>输出目录</strong> <span class="mono">${escapeHtml(frameJob.outputDir)}</span></div>
      <div class="detail-row"><strong>压缩包大小</strong> ${formatBytes(frameJob.archiveSizeBytes)}</div>
      <a class="download-link" href="${escapeHtml(frameJob.downloadUrl)}" download="${escapeHtml(frameJob.archiveName)}">一键下载帧图片 ZIP</a>
    </article>
  `;
}

function updateFrameRateLabel() {
  const useFps = frameSplitModeField.value === "fps";
  frameRateLabel.textContent = useFps ? "每秒帧数" : "间隔秒数";
  frameRateValue.min = useFps ? "0.1" : "0.1";
  frameRateValue.max = useFps ? "60" : "3600";
  frameRateValue.step = useFps ? "0.1" : "0.1";
}

async function refreshHistory() {
  const response = await fetch("/api/history");
  const payload = await response.json();
  renderHistory(payload.history || []);
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  downloadButton.disabled = true;
  downloadButton.textContent = "下载中...";

  try {
    const urls = urlsField.value
      .split(/\r?\n/)
      .map((item) => item.trim())
      .filter(Boolean);

    const response = await fetch("/api/download", {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify({
        urls,
        mode: modeField.value,
        autoSync: autoSyncField.checked
      })
    });

    const payload = await response.json();
    if (!response.ok && payload.message) {
      renderStatus([
        {
          status: "failed",
          sourceUrl: "request",
          mode: modeField.value,
          sizeBytes: 0,
          error: payload.message
        }
      ]);
      return;
    }

    renderStatus(payload.results || [], payload.sync);
    await refreshHistory();
  } catch (error) {
    renderStatus([
      {
        status: "failed",
        sourceUrl: "request",
        mode: modeField.value,
        sizeBytes: 0,
        error: error.message
      }
    ]);
  } finally {
    downloadButton.disabled = false;
    downloadButton.textContent = "开始下载";
  }
});

syncButton.addEventListener("click", async () => {
  syncButton.disabled = true;
  syncButton.textContent = "同步中...";

  try {
    const response = await fetch("/api/sync", { method: "POST" });
    const payload = await response.json();
    renderStatus(null, payload);
    await refreshHistory();
  } catch (error) {
    renderStatus([
      {
        status: "failed",
        sourceUrl: "sync",
        mode: "video",
        sizeBytes: 0,
        error: error.message
      }
    ]);
  } finally {
    syncButton.disabled = false;
    syncButton.textContent = "单独同步历史";
  }
});

refreshButton.addEventListener("click", () => {
  refreshHistory();
});

frameSplitModeField.addEventListener("change", updateFrameRateLabel);

frameForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  frameButton.disabled = true;
  frameButton.textContent = "切分中...";

  try {
    const rateValue = Number(frameRateValue.value);
    const splitMode = frameSplitModeField.value;
    const response = await fetch("/api/frames", {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify({
        source: frameSourceField.value,
        splitMode,
        intervalSeconds: splitMode === "interval" ? rateValue : undefined,
        fps: splitMode === "fps" ? rateValue : undefined,
        imageFormat: frameFormatField.value,
        maxFrames: Number(frameMaxField.value)
      })
    });
    const payload = await response.json();

    if (!response.ok) {
      renderFrameStatus(null, payload.message || "切帧请求失败。");
      return;
    }

    renderFrameStatus(payload.frameJob);
  } catch (error) {
    renderFrameStatus(null, error.message);
  } finally {
    frameButton.disabled = false;
    frameButton.textContent = "开始切帧";
  }
});

updateFrameRateLabel();
renderRuntimeNotice();
refreshHistory();
