module.exports = async function handler(req, res) {
  res.status(501).json({
    ok: false,
    message: "在线部署不会直接执行 Git push。请在本地运行这个项目并完成 GitHub 远程仓库配置。"
  });
};
