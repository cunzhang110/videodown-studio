const form = document.querySelector("#download-form");
const urlsField = document.querySelector("#urls");
const modeField = document.querySelector("#mode");
const autoSyncField = document.querySelector("#auto-sync");
const downloadButton = document.querySelector("#download-button");
const syncButton = document.querySelector("#sync-button");
const refreshButton = document.querySelector("#refresh-button");
const statusNode = document.querySelector("#status");
const historyNode = document.querySelector("#history");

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
      return `
        <article class="history-card">
          <header>
            <div>
              <strong>${escapeHtml(item.fileName || "失败记录")}</strong>
            </div>
            <span class="badge ${ok ? "ok" : "fail"}">${ok ? item.outputType : "error"}</span>
          </header>
          <div class="detail-row"><strong>时间</strong> ${escapeHtml(new Date(item.createdAt).toLocaleString())}</div>
          <div class="detail-row"><strong>来源</strong> <span class="mono">${escapeHtml(item.sourceUrl)}</span></div>
          <div class="detail-row"><strong>大小</strong> ${formatBytes(item.sizeBytes)}</div>
          <div class="detail-row"><strong>文件</strong> <span class="mono">${escapeHtml(item.filePath || item.error || "无")}</span></div>
        </article>
      `;
    })
    .join("");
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

refreshHistory();
