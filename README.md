# VideoDown Studio

VideoDown Studio 是一个本地运行的音视频工作台，面向你自己拥有或明确获授权的媒体直链。

## 当前版本做了什么

- 批量粘贴直链并下载到本地 `downloads/`
- 选择保留视频原文件，或者提取为 `mp3`
- 把结果写入 `data/downloads.json`
- 可选把下载历史提交并推送到 GitHub
- 可以部署到 Vercel 作为历史看板

## 为什么没有做“平台页面链接抓取”

这个版本不会把第三方平台页面直接解析成媒体下载器，也不会把下载到的第三方媒体文件自动上传到 GitHub 或 Vercel。这样做更安全，也更适合长期维护。

## 本地运行

```bash
npm run dev
```

打开 `http://127.0.0.1:3000`

## GitHub 同步

先把目录初始化成 Git 仓库并设置 `origin`，然后勾选“下载完成后自动同步历史到 GitHub”。

## Vercel

这个仓库可以直接部署到 Vercel，但在线版本只展示历史记录，不会在 Vercel 上直接执行下载任务。
