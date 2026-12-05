# 变更日志

## 0.2.0 — 队员账号与抢答（2026-12-06）

### 新增

- `client.runtime.buzz`：`start()` / `end()` / `next()` / `press(projectId, buttonId)`。
- `client.auth.users.setMembersDisabled(disabled)`：批量停用 / 启用全部 `member` 账号。
- `CreateUserInput` / `UpdateUserInput` 增加 `memberProjectId` / `memberPersonId`，`User` 返回队员绑定字段。
- 抢答运行态类型：`BuzzRuntime`、`BuzzWinner`、`BuzzHistoryEntry`、`BuzzEndResult`、`BuzzPressResult`；`RuntimeSnapshot.buzz` / `buzzHistory` 由 `unknown` 改为具体类型。
- `AccessSettings` 与 `auth.getAccess()` / `auth.updateAccess()`（0.1.0 之后累积但此前未发布）。
- `Health.storageOk`、`RuntimeSnapshot.scoreEvents`、`AuthStatus.openAccess` / `requireLogin`。

### 测试

- 单元测试覆盖抢答、批量停用与队员绑定字段的请求路径与请求体。
- 集成测试对真实服务端验证抢答开始 / 下一轮 / 结束、队员账号创建与批量停用。

## 0.1.0 — 首个公开版本（2026-11-21）

- REST API v1 与 MCP 客户端。
- 项目、人员、团队、分数、撤销、倒计时、手动突显、设置、运行态、主题、资源库与备份。
- API 令牌与账号密码会话（自动维护 Cookie / CSRF）。
- ESM + CommonJS 双格式与 TypeScript 类型。
