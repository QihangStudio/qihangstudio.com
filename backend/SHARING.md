# 整篇作品分享 — 2026-12-09

## 用户行为

仅分享 `https://qihangstudio.com/notes/lake-of-art-loch-of-memory/`，不附带 slide、hash 或用户标识。现有入口规则不变：未登录者先看到身份界面，登录或 Guest 后从第一页进入；已登录者直接从第一页开始。未增加全站身份限制。

分享图标下显示服务器持久化的分享操作数。点击图标仅打开面板，不计数。面板有四项：

1. 网址复制：只有 clipboard.writeText 成功后请求计数；失败时保留可选择的原链接并显示错误。
2. Messages：支持 Web Share API 时由用户在系统面板选择应用；取消不计数。不支持时显示复制网址与 `sms:` 打开入口，用户自行粘贴、选择接收人和发送。
3. Instagram：显示复制链接和打开 Instagram 私信收件箱入口；不拼造自动发布或带正文私信 URL。
4. 微信：本地静态二维码、复制网址与保存二维码。仅查看二维码不计数，复制成功或点击保存才计数。

外部入口/下载点击代表分享操作，不是送达或发布成功。系统面板不能强制目标应用，也无法统一确认发送结果。所有消息最终发送均由用户在目标应用操作。没有在测试中向任何接收者发消息。

## 计数与隐私

`POST /api/presentation/share` 接受 `{channel: 'copy'|'messages'|'instagram'|'wechat'}`，必须通过现有身份/CSRF/IP 限流及 12 次/分钟身份限流。

同一身份跨四个入口滚动十分钟内只计一次，通过数据库事务与唯一键防止并发重复。`IP_SALT` 加盐哈希内部 user ID 生成去重标识；不存储接收人、通讯录、原始 IP、UID 或分享网址参数。十分钟去重声明在后续分享请求中清理，汇总次数保留，不因 Guest 过期消失。

`GET /api/presentation` 的 `shares` 是汇总值，分享写入响应也仅返回汇总值，不返回去重标识。点赞、评论、Guest 和 Owner 表不改动。

## 资源与实现

- `frontend/assets/interactive/share-panel.js`：交互/剪贴板/原生分享/应用入口。
- `share-copy.js`：五语文案；`share-model.js`：统一整篇链接和常量。
- `frontend/assets/share/lalm-qr.png`：448px 原始二维码，带四模块白色留白，暗色模式仍保持白底。
- `tools/sharing/generate-qr.mjs`：`node tools/sharing/generate-qr.mjs` 可重建；qrcode 1.5.4 是构建期 devDependency，不从第三方二维码服务发送网址或加载脚本。
- `backend/migrations/0008_presentation_shares.sql`：新增 totals/claims 两张表、一项过期索引和计数触发器，不删除/改写现有表。
- 分享面板 200ms 开合，reduced-motion 关闭过渡。原生 dialog 保留焦点管理、Escape 与点击外部关闭；二维码可访问名称及操作提示均五语。

Apple 官方 sms URL 文档仅保证打开 Messages，不保证预填正文，因此回退明确采用“复制后粘贴”：https://developer.apple.com/library/archive/featuredarticles/iPhoneURLScheme_Reference/SMSLinks/SMSLinks.html

## 检查

- 全套 70 项测试通过，相关 12 项测试通过。计数测试覆盖身份、CSRF、非法入口、并发/跨入口去重、十分钟边界、两个身份、去重清理保留汇总、点赞不受影响及五语完整性。
- 本地隔离 D1 已应用 0008，真实本地页面复制成功后 0→1。仅打开不同入口不增加次数。
- 320px 五语二维码面板无横向溢出；390px 暗色二维码和 820px 亮色面板已检查。图片加载 448px，链接没有 slide 参数。
- JS 语法、diff、生产构建 dry-run 通过；EMAIL/DB/ASSETS 等既有绑定保留。
- 未实测真实手机的系统分享/短信/Instagram/WeChat 发送，也未声称消息送达成功。界面/网页回退、本地复制/计数已验证。

## 待授权的上线步骤

只读远程迁移检查确认唯一待执行项为 `0008_presentation_shares.sql`。遵守此前“Do not deploy, modify remote D1, commit, or push without my explicit authorization.” 中对远程 D1 的限制，本次尚未执行远程迁移，也尚未部署依赖新表的 Worker。此前持续直接部署授权覆盖发布操作；新增远程数据库迁移仍待明确确认。

获准后顺序：

```sh
node_modules/.bin/wrangler d1 migrations apply qihangstudio-db --remote
node_modules/.bin/wrangler deploy
```

迁移成功后再部署，防止新 API 先上线查找不存在的表。迁移失败立即停止部署。部署后只读检查公开页面、身份保护、静态资源与配置；不为验收制造生产分享记录、账户或消息。不提交或推送 Git。

当前生产仍是数字互动栏版本 `ecc827d0-5687-4a40-9044-e35e77873dce`。


## Gallery 扩展与发布授权 — 2026-12-09

用户随后要求在画作大图左侧增加点赞和转发，不加评论，并明确授权“完成后保证数据不丢失，可以部署”。这取代上面的待授权状态。点赞复用现有作品记录，与列表同步；共享面板根据当前作品提供专属 URL、二维码和独立计数，Gallery 浏览和分享不要求身份，点赞仍通过既有 Guest/登录流程。

画作链接为 `https://qihangstudio.com/gallery/#artwork-<id>`，仅允许现有六幅作品；打开即进入对应大图。大图切换同步更新链接，关闭恢复 Gallery 页面。没有给 Gallery 新增评论或认证门槛。

计数复用 0008 的 `gallery:<id>` 命名空间。Gallery 无身份分享以 IP_SALT 加盐哈希 IP 做十分钟去重，不存储原始 IP；登录者按身份去重。共享总数不透露任何分享者。LALM 仍须身份才能访问或计数。共享 UI 捕获当前作品上下文，避免切换后误更新另一幅画。

数据保护：已将生产 D1 导出到 Git 忽略、权限 600 的 `private/sharing-2026-12-09/before-0008.sql`，在内存 SQLite 恢复并通过 integrity_check；备份与生产六张既有核心表（users/comments/presentation_likes/comment_likes/account_credentials/permanent_uid_ledger）数量一致。迁移只新增分享统计表、索引、触发器，不改变任何已有表。生产核对只读取聚合数量，不创建测试账户、评论或点赞。

本地验收：列表和大图 Canton 点赞同步，分享成功更新该作品数字；切换 Junction 后链接、标题、二维码和次数独立。1440px 亮色和 390px 暗色图像保持完整、左侧图标不越界，Gallery 没有评论控件。相关测试 15 项通过（含匿名 Gallery 分享、跨作品去重隔离和 LALM 身份保护）。外部实际消息发送未测试。

最终完整测试 71/71、相关测试 15/15 通过。0008 已远程应用，迁移后及部署后六张既有核心表记录数均与迁移前完全一致。已部署 `aad3d668-d95a-42ae-94c4-f06ff0cd1cba`；线上 12 项变更资源与本地一致，公开 Gallery 汇总及身份保护正常，生产配置保持 owner-only 和私密评论关闭。未创建生产验收记录、未发送消息、未提交或推送。备份和核对结果位于私有目录 `private/sharing-2026-12-09/`。
