module.exports = async function handler(req, res) {
  res.status(501).json({
    ok: false,
    message: "在线部署只提供历史看板。实际下载任务需要在你自己的本地环境运行，避免把第三方媒体抓取和文件落盘放到 Vercel 上。"
  });
};
