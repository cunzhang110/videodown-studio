module.exports = async function handler(req, res) {
  res.status(501).json({
    ok: false,
    message: "在线部署只提供看板。视频切帧需要在你的本地环境运行，因为帧图会写入本机磁盘并打包下载。"
  });
};
