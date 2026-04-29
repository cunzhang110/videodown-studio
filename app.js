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
const sceneThresholdField = document.querySelector("#scene-threshold");
const frameFormatField = document.querySelector("#frame-format");
const frameMaxField = document.querySelector("#frame-max");
const frameButton = document.querySelector("#frame-button");
const frameStatusNode = document.querySelector("#frame-status");
const browserFrameForm = document.querySelector("#browser-frame-form");
const browserFrameFileField = document.querySelector("#browser-frame-file");
const browserFrameSplitModeField = document.querySelector("#browser-frame-split-mode");
const browserFrameRateLabel = document.querySelector("#browser-frame-rate-label");
const browserFrameRateValue = document.querySelector("#browser-frame-rate-value");
const browserSceneThresholdField = document.querySelector("#browser-scene-threshold");
const browserFrameFormatField = document.querySelector("#browser-frame-format");
const browserFrameMaxField = document.querySelector("#browser-frame-max");
const browserFrameButton = document.querySelector("#browser-frame-button");
const browserFrameStatusNode = document.querySelector("#browser-frame-status");
const moduleTabs = document.querySelectorAll("[data-module-target]");
const moduleViews = document.querySelectorAll("[data-module]");

function setActiveModule(moduleName) {
  moduleTabs.forEach((tab) => {
    tab.classList.toggle("active", tab.dataset.moduleTarget === moduleName);
  });
  moduleViews.forEach((view) => {
    view.classList.toggle("active", view.dataset.module === moduleName);
  });
}

function renderRuntimeNotice() {
  const isVercel = window.location.hostname.endsWith("vercel.app");

  if (isVercel) {
    noticeNode.innerHTML =
      "你现在打开的是 Vercel 线上页面。网页切帧可以直接用；直链下载和本地 ffmpeg 切帧需要在本地运行 `npm run dev` 后访问 `http://127.0.0.1:3000`。";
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
      setActiveModule("frames");
      document.querySelector('[data-module="frames"]').scrollIntoView({ behavior: "smooth", block: "start" });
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

function renderBrowserFrameStatus(result, errorMessage, progressMessage) {
  if (progressMessage) {
    browserFrameStatusNode.className = "status-empty";
    browserFrameStatusNode.textContent = progressMessage;
    return;
  }

  if (errorMessage) {
    browserFrameStatusNode.className = "status-stack";
    browserFrameStatusNode.innerHTML = `
      <article class="result-card">
        <header>
          <strong>网页切帧失败</strong>
          <span class="badge fail">failed</span>
        </header>
        <div class="detail-row">${escapeHtml(errorMessage)}</div>
      </article>
    `;
    return;
  }

  if (!result) {
    browserFrameStatusNode.className = "status-empty";
    browserFrameStatusNode.textContent = "还没有在网页里切分画面帧。";
    return;
  }

  const previews = result.previewUrls
    .map((url, index) => `<img src="${escapeHtml(url)}" alt="frame ${index + 1}" />`)
    .join("");

  browserFrameStatusNode.className = "status-stack";
  browserFrameStatusNode.innerHTML = `
    <article class="result-card">
      <header>
        <strong>${escapeHtml(result.archiveName)}</strong>
        <span class="badge ok">ready</span>
      </header>
      <div class="detail-row"><strong>帧数</strong> ${escapeHtml(result.frameCount)}</div>
      <div class="detail-row"><strong>图片格式</strong> ${escapeHtml(result.imageFormat.toUpperCase())}</div>
      <div class="detail-row"><strong>压缩包大小</strong> ${formatBytes(result.archiveSizeBytes)}</div>
      <a class="download-link" href="${escapeHtml(result.downloadUrl)}" download="${escapeHtml(result.archiveName)}">一键下载帧图片 ZIP</a>
      <div class="preview-grid">${previews}</div>
    </article>
  `;
}

function updateFrameRateLabel() {
  const splitMode = frameSplitModeField.value;
  frameRateLabel.textContent =
    splitMode === "fps" ? "每秒帧数" : splitMode === "scene" ? "扫描间隔秒" : "间隔秒数";
  frameRateValue.min = "0.1";
  frameRateValue.max = splitMode === "fps" ? "60" : "3600";
  frameRateValue.step = "0.1";
}

function updateBrowserFrameRateLabel() {
  const splitMode = browserFrameSplitModeField.value;
  browserFrameRateLabel.textContent =
    splitMode === "fps" ? "每秒帧数" : splitMode === "scene" ? "扫描间隔秒" : "间隔秒数";
  browserFrameRateValue.min = "0.1";
  browserFrameRateValue.max = splitMode === "fps" ? "60" : "3600";
  browserFrameRateValue.step = "0.1";
}

function getFrameTimes(duration, splitMode, rateValue, maxFrames) {
  if (!Number.isFinite(duration) || duration <= 0) {
    throw new Error("无法读取视频时长。");
  }

  if (!Number.isFinite(rateValue) || rateValue <= 0) {
    throw new Error("切分参数需要大于 0。");
  }

  const step = splitMode === "fps" ? 1 / rateValue : rateValue;
  const countLimit = Math.max(1, Math.min(Number(maxFrames || 120), 1000));
  const times = [];

  for (let time = 0; time < duration && times.length < countLimit; time += step) {
    times.push(Math.min(time, Math.max(0, duration - 0.04)));
  }

  return times;
}

function captureAnalysisSignature(video, analysisCanvas, analysisContext) {
  analysisContext.drawImage(video, 0, 0, analysisCanvas.width, analysisCanvas.height);
  const { data } = analysisContext.getImageData(0, 0, analysisCanvas.width, analysisCanvas.height);
  const signature = new Uint8ClampedArray(data.length / 4 * 3);

  for (let input = 0, output = 0; input < data.length; input += 4, output += 3) {
    signature[output] = data[input];
    signature[output + 1] = data[input + 1];
    signature[output + 2] = data[input + 2];
  }

  return signature;
}

function getFrameStats(signature) {
  let luminanceTotal = 0;
  const pixelCount = signature.length / 3;

  for (let index = 0; index < signature.length; index += 3) {
    luminanceTotal += signature[index] * 0.299 + signature[index + 1] * 0.587 + signature[index + 2] * 0.114;
  }

  const average = luminanceTotal / pixelCount;
  let deviationTotal = 0;

  for (let index = 0; index < signature.length; index += 3) {
    const luminance = signature[index] * 0.299 + signature[index + 1] * 0.587 + signature[index + 2] * 0.114;
    deviationTotal += Math.abs(luminance - average);
  }

  return {
    average,
    deviation: deviationTotal / pixelCount
  };
}

function isBlankSignature(signature) {
  const { average, deviation } = getFrameStats(signature);
  return deviation < 6 && (average < 12 || average > 243);
}

function getSceneDifference(previous, current) {
  if (!previous || previous.length !== current.length) {
    return 100;
  }

  let total = 0;

  for (let index = 0; index < current.length; index += 1) {
    total += Math.abs(current[index] - previous[index]);
  }

  return (total / current.length / 255) * 100;
}

async function captureOutputFrame(video, canvas, context, imageFormat) {
  context.drawImage(video, 0, 0, canvas.width, canvas.height);
  return canvasToBlob(canvas, imageFormat);
}

function waitForVideoEvent(video, eventName) {
  return new Promise((resolve, reject) => {
    const onEvent = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error("视频读取失败。"));
    };
    const cleanup = () => {
      video.removeEventListener(eventName, onEvent);
      video.removeEventListener("error", onError);
    };

    video.addEventListener(eventName, onEvent, { once: true });
    video.addEventListener("error", onError, { once: true });
  });
}

async function seekVideo(video, time) {
  if (Math.abs(video.currentTime - time) < 0.001 && video.readyState >= 2) {
    return;
  }

  const seeked = waitForVideoEvent(video, "seeked");
  video.currentTime = time;
  await seeked;
}

function canvasToBlob(canvas, imageFormat) {
  const mimeType = imageFormat === "jpg" ? "image/jpeg" : "image/png";
  const quality = imageFormat === "jpg" ? 0.92 : undefined;

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
          return;
        }

        reject(new Error("画面帧导出失败。"));
      },
      mimeType,
      quality
    );
  });
}

const crcTable = (() => {
  const table = new Uint32Array(256);

  for (let index = 0; index < 256; index += 1) {
    let value = index;

    for (let bit = 0; bit < 8; bit += 1) {
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    }

    table[index] = value >>> 0;
  }

  return table;
})();

function crc32(bytes) {
  let crc = 0xffffffff;

  for (const byte of bytes) {
    crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }

  return (crc ^ 0xffffffff) >>> 0;
}

function dosDateTime(date) {
  const year = Math.max(1980, date.getFullYear());
  const dosTime = (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2);
  const dosDate = ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  return { dosDate, dosTime };
}

function writeUint16(output, value) {
  output.push(value & 0xff, (value >>> 8) & 0xff);
}

function writeUint32(output, value) {
  output.push(value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff, (value >>> 24) & 0xff);
}

async function createZip(files) {
  const encoder = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  const { dosDate, dosTime } = dosDateTime(new Date());

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const dataBytes = new Uint8Array(await file.blob.arrayBuffer());
    const checksum = crc32(dataBytes);
    const localHeader = [];

    writeUint32(localHeader, 0x04034b50);
    writeUint16(localHeader, 20);
    writeUint16(localHeader, 0);
    writeUint16(localHeader, 0);
    writeUint16(localHeader, dosTime);
    writeUint16(localHeader, dosDate);
    writeUint32(localHeader, checksum);
    writeUint32(localHeader, dataBytes.length);
    writeUint32(localHeader, dataBytes.length);
    writeUint16(localHeader, nameBytes.length);
    writeUint16(localHeader, 0);

    localParts.push(new Uint8Array(localHeader), nameBytes, dataBytes);

    const centralHeader = [];
    writeUint32(centralHeader, 0x02014b50);
    writeUint16(centralHeader, 20);
    writeUint16(centralHeader, 20);
    writeUint16(centralHeader, 0);
    writeUint16(centralHeader, 0);
    writeUint16(centralHeader, dosTime);
    writeUint16(centralHeader, dosDate);
    writeUint32(centralHeader, checksum);
    writeUint32(centralHeader, dataBytes.length);
    writeUint32(centralHeader, dataBytes.length);
    writeUint16(centralHeader, nameBytes.length);
    writeUint16(centralHeader, 0);
    writeUint16(centralHeader, 0);
    writeUint16(centralHeader, 0);
    writeUint16(centralHeader, 0);
    writeUint32(centralHeader, 0);
    writeUint32(centralHeader, offset);

    centralParts.push(new Uint8Array(centralHeader), nameBytes);
    offset += localHeader.length + nameBytes.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  const endHeader = [];
  writeUint32(endHeader, 0x06054b50);
  writeUint16(endHeader, 0);
  writeUint16(endHeader, 0);
  writeUint16(endHeader, files.length);
  writeUint16(endHeader, files.length);
  writeUint32(endHeader, centralSize);
  writeUint32(endHeader, offset);
  writeUint16(endHeader, 0);

  return new Blob([...localParts, ...centralParts, new Uint8Array(endHeader)], {
    type: "application/zip"
  });
}

async function splitFramesInBrowser(file, settings) {
  const video = document.createElement("video");
  const objectUrl = URL.createObjectURL(file);
  video.preload = "metadata";
  video.muted = true;
  video.src = objectUrl;

  try {
    await waitForVideoEvent(video, "loadedmetadata");
    const times = getFrameTimes(video.duration, settings.splitMode, settings.rateValue, settings.maxFrames);
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");

    if (!context || !canvas.width || !canvas.height) {
      throw new Error("无法创建画面帧画布。");
    }

    const extension = settings.imageFormat === "jpg" ? "jpg" : "png";
    const frames = [];
    const previewUrls = [];
    const sceneThreshold = Math.max(1, Math.min(Number(settings.sceneThreshold || 18), 80));

    if (settings.splitMode === "scene") {
      const scanInterval = Math.max(0.1, Number(settings.rateValue || 1));
      const countLimit = Math.max(1, Math.min(Number(settings.maxFrames || 120), 1000));
      const analysisCanvas = document.createElement("canvas");
      analysisCanvas.width = 64;
      analysisCanvas.height = Math.max(1, Math.round((video.videoHeight / video.videoWidth) * 64));
      const analysisContext = analysisCanvas.getContext("2d", { willReadFrequently: true });

      if (!analysisContext) {
        throw new Error("无法创建场景分析画布。");
      }

      let previousSignature = null;
      let sceneIndex = 0;

      for (let time = 0; time < video.duration && frames.length < countLimit; time += scanInterval) {
        const safeTime = Math.min(time, Math.max(0, video.duration - 0.04));
        renderBrowserFrameStatus(null, null, `智能识别场景中 ${Math.round(safeTime)}s / ${Math.round(video.duration)}s...`);
        await seekVideo(video, safeTime);
        const currentSignature = captureAnalysisSignature(video, analysisCanvas, analysisContext);
        const isBlankFrame = isBlankSignature(currentSignature);
        const difference = getSceneDifference(previousSignature, currentSignature);
        const isFirstFrame = previousSignature === null;

        if (!isBlankFrame && (isFirstFrame || difference >= sceneThreshold)) {
          sceneIndex += 1;
          const blob = await captureOutputFrame(video, canvas, context, extension);
          const name = `scene-${String(sceneIndex).padStart(5, "0")}-${safeTime.toFixed(2)}s.${extension}`;
          frames.push({ name, blob });

          if (previewUrls.length < 8) {
            previewUrls.push(URL.createObjectURL(blob));
          }
        }

        previousSignature = isBlankFrame ? null : currentSignature;
      }

      if (!frames.length) {
        throw new Error("没有识别到场景画面，请降低场景阈值或缩短扫描间隔。");
      }
    } else {
      const times = getFrameTimes(video.duration, settings.splitMode, settings.rateValue, settings.maxFrames);

      for (const [index, time] of times.entries()) {
        renderBrowserFrameStatus(null, null, `网页切帧中 ${index + 1}/${times.length}...`);
        await seekVideo(video, time);
        const blob = await captureOutputFrame(video, canvas, context, extension);
        const name = `frame-${String(index + 1).padStart(5, "0")}.${extension}`;
        frames.push({ name, blob });

        if (previewUrls.length < 8) {
          previewUrls.push(URL.createObjectURL(blob));
        }
      }
    }

    const zipBlob = await createZip(frames);
    const downloadUrl = URL.createObjectURL(zipBlob);
    const baseName = file.name.replace(/\.[^.]+$/, "") || "video";

    return {
      archiveName: `${baseName}-frames.zip`,
      archiveSizeBytes: zipBlob.size,
      downloadUrl,
      frameCount: frames.length,
      imageFormat: extension,
      splitMode: settings.splitMode,
      previewUrls
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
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

moduleTabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    setActiveModule(tab.dataset.moduleTarget);
  });
});

frameSplitModeField.addEventListener("change", updateFrameRateLabel);
browserFrameSplitModeField.addEventListener("change", updateBrowserFrameRateLabel);

browserFrameForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  browserFrameButton.disabled = true;
  browserFrameButton.textContent = "切分中...";

  try {
    const file = browserFrameFileField.files?.[0];

    if (!file) {
      renderBrowserFrameStatus(null, "请先选择一个视频文件。");
      return;
    }

    const result = await splitFramesInBrowser(file, {
        splitMode: browserFrameSplitModeField.value,
        rateValue: Number(browserFrameRateValue.value),
        sceneThreshold: Number(browserSceneThresholdField.value),
        imageFormat: browserFrameFormatField.value,
        maxFrames: Number(browserFrameMaxField.value)
    });
    renderBrowserFrameStatus(result);
  } catch (error) {
    renderBrowserFrameStatus(null, error.message);
  } finally {
    browserFrameButton.disabled = false;
    browserFrameButton.textContent = "网页切帧";
  }
});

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
        scanInterval: splitMode === "scene" ? rateValue : undefined,
        sceneThreshold: splitMode === "scene" ? Number(sceneThresholdField.value) : undefined,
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
updateBrowserFrameRateLabel();
renderRuntimeNotice();
refreshHistory();
