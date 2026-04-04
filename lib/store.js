const fs = require("node:fs/promises");
const path = require("node:path");

const historyFile = path.join(process.cwd(), "data", "downloads.json");

async function ensureHistoryFile() {
  await fs.mkdir(path.dirname(historyFile), { recursive: true });

  try {
    await fs.access(historyFile);
  } catch {
    await fs.writeFile(historyFile, "[]\n", "utf8");
  }
}

async function readHistory() {
  await ensureHistoryFile();
  const raw = await fs.readFile(historyFile, "utf8");

  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeHistory(records) {
  await ensureHistoryFile();
  await fs.writeFile(historyFile, `${JSON.stringify(records, null, 2)}\n`, "utf8");
}

async function prependHistory(records) {
  const current = await readHistory();
  const next = [...records, ...current].slice(0, 500);
  await writeHistory(next);
  return next;
}

module.exports = {
  historyFile,
  readHistory,
  writeHistory,
  prependHistory
};
