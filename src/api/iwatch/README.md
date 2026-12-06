# Apple Watch CMS client

Independent service configuration: `VITE_WRISTO_IWATCH_API_BASE_URL` (optional override). Development defaults to `http://localhost:8092`; production builds default to `https://iwatch-api.wristo.io`. Admin requests read the current bearer token from the Dashboard user store on each request. The service must verify administrator permission via its trusted admin probe; local test token mode is explicitly enabled only in the service local profile.

Route: `/iwatch/content`. API contract: `../../../../wristo-iwatch-api/docs/iwatch-content.md` (workspace sibling).

Do not reuse the Garmin request wrapper: catalog and Apple public APIs have a different authentication and response contract. Admin APIs continue to use `{code,msg,data}`. No content is published by merely saving the draft.

「发布到 App」在有修改时先保存草稿，再使用保存响应中的 revision 发布；未修改时直接发布。普通发布一次点击完成，仅空目录需确认。保存失败不会发布，发布失败保留已保存的草稿和发布说明；网络结果不明确时先核对发布记录。重复点击及未应用的编辑窗口会阻止发布。
