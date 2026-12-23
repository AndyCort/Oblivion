# Oblivion 内容 Worker（D1）

将文章存进 Cloudflare D1，通过本 Worker 提供公开只读接口与受保护的发布接口（供 Oblivion-CMS 调用）。
`source_path` 仅作内部存储字段，不会出现在任何公开接口响应中。

## 首次部署

1. 安装依赖：`npm install`
2. 登录：`npx wrangler login`
3. 创建数据库：`npm run db:create`，把输出的 `database_id` 填进 `wrangler.toml`
4. 初始化表结构：`npm run db:init`
5. 设置发布密钥：`npx wrangler secret put PUBLISH_SECRET`
6. 部署：`npm run deploy`，得到类似 `https://oblivion-content.<子域>.workers.dev` 的地址
7. 在 Oblivion-CMS 中配置 `BLOG_WORKER_URL` 与 `BLOG_PUBLISH_SECRET`（与第 5 步一致）

## 接口说明

- `GET /api/articles`：文章列表元数据（不含正文，Cloudflare 边缘缓存 5 分钟）
- `GET /api/articles/:id`：单篇文章详情（含正文，Cloudflare 边缘缓存 5 分钟）
- `POST /api/publish`：文章发布与删除同步（需 `x-publish-secret` 请求头，写入后主动清除文章缓存）
- `GET /api/moments`：动态列表（读取独立动态库 `MOMENTS_DB`，不缓存）

## 前端接入

构建站点时设置环境变量：

```bash
VITE_CONTENT_API_URL=<Worker 地址> npm run build
```

本地开发想看真实内容时，先 `npm --prefix workers/content run dev`，
再把 `VITE_CONTENT_API_URL=http://localhost:8787` 写进 `.env`。


## 动态数据库

`MOMENTS_DB` 绑定现有的 `oblivion-moments` 数据库（ID：
`4db5c06d-56b9-46df-bc04-31bec559d1f1`），与文章数据库 `DB` 分开。
公开只读接口 `GET /api/moments` 返回 `{ moments: [...] }`，按时间倒序。

沿用库中现有的 `articles` 表和字段：`time`、`content`、`media`、`tags`、
`location`、`music`。接口把时间戳转为上海时区的展示时间，解析媒体与音乐 JSON，
仅返回展示所需字段。媒体的 `img` / `vid` 分别转换为图片 / 视频。
**不要对动态库执行文章用的 `schema.sql` 或 `db:init`。** 接入无需迁移或导入示例数据。

动态页与首页的统计、最新动态、日历共用一份请求状态；真实空库保持为空，
请求失败会在动态页显示重试入口。数据库没有点赞列，点赞仍仅保存在访问者设备上。
动态接口使用 `Cache-Control: no-store`；客户端切换页面时，会重新读取超过一分钟的共享缓存。

部署绑定和接口：`npm run deploy`。前端沿用 `VITE_CONTENT_API_URL`，无需暴露数据库凭据。
