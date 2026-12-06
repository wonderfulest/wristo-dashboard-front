# Apple Watch CMS client

Independent service configuration: `VITE_WRISTO_IWATCH_API_BASE_URL` (optional override). Development defaults to `http://localhost:8092`; production builds default to `https://iwatch-api.wristo.io`. Admin requests read the current bearer token from the Dashboard user store on each request. The service must verify administrator permission via its trusted admin probe; local test token mode is explicitly enabled only in the service local profile.

Route: `/iwatch/content`. API contract: `../../../../wristo-iwatch-api/docs/iwatch-content.md` (workspace sibling).

Do not reuse the Garmin request wrapper: catalog and Apple public APIs have a different authentication and response contract. Admin APIs continue to use `{code,msg,data}`. No content is published by merely saving the draft.

「发布到 App」在有修改时先保存草稿，再使用保存响应中的 revision 发布；未修改时直接发布。普通发布一次点击完成，仅空目录需确认。保存失败不会发布，发布失败保留已保存的草稿和发布说明；网络结果不明确时先核对发布记录。重复点击及未应用的编辑窗口会阻止发布。

「导入表盘」支持根目录含 `face.json`、`metadata.json` 及 `no_borders_snapshot.png` / `snapshot.png` 的 `.zip`、`.watchface`（最大 50 MiB）。先调用独立 iwatch API 的 `POST /api/admin/iwatch/v1/watchface/inspect` 校验和解析，不持久化资源；优先选取无边框预览，完整缩放、黑色留边到 1200×1500。识别组件位置、名称、bundle ID、App Store item ID 和系统/第三方来源。

确认导入后复用资源上传和带 revision 的草稿保存 API。ZIP 仅改上传文件名为 `.watchface`，内容字节保持不变。组件资料存入 `package.componentDependencies`，安装依赖同时写入 `template.slots/setup`。新款式强制为未授权确认、未设备验收的草稿；不会自动发布。本页未保存的修改随导入一起保存。上传后保存失败会保留表单和资源 ID 供重试；版本冲突需重新加载核对，不覆盖其他编辑者。
