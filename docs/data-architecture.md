# Kairopedia 数据架构与内容规范

本文档说明 Kairopedia 的数据分层、目录约定、App Store 官方图标同步流程以及内容校对红线。

---

## 一、四层职责划分与许可证

| 层级 | 路径 | 职责 | 许可证 |
|---|---|---|---|
| Schema 层 | `packages/schema` | Zod v4 类型定义与 JSON Schema 自动生成，是所有 JSON 数据的唯一契约 | MIT |
| 结构化数据层 | `packages/data` | 客观、公开可收集的实体与组合数据（游戏档案、要素目录、相性表、官方图标） | CC BY-SA 4.0（官方图标版权归原权利方） |
| 攻略与资讯层 | `content/guides` | 原创攻略、新手思路、机制解析与发售资讯（MDX） | CC BY-NC-SA 4.0 |
| 展示与工具层 | `apps/web` | Astro 7 静态站点 + React 19 交互岛（`cmdk` 搜索、图鉴筛选、相性双向反查） | AGPL-3.0 |

将 `packages/data` 与 `content/guides` 分开管理与授权，既能让客观结构化数据保持开放共享，又能保护原创长文攻略不被无署名商业搬运。

---

## 二、游戏数据目录约定

每款游戏位于 `packages/data/games/<game-id>/`（`<game-id>` 必须与 `game.json` 的 `id` 一致，使用小写 kebab-case）：

```text
packages/data/games/hot-springs-story-2/
├── game.json         # 作品基础档案（多语言名称、平台发售、标签、appStoreId、icon 等）
├── icon.jpg          # 官方 App Store 512×512 图标（单一数据源）
├── facilities.json   # 要素目录（catalogFileSchema，如 genre / theme / facility / dish / character）
└── combos.json       # 相性 / 契合组合表（combosFileSchema，支持 2 元素、3 设施等任意长度组合）
```

### 自动化校验（`pnpm validate` / `pnpm test`）
由 [packages/data/src/validate.ts](../packages/data/src/validate.ts) 执行，保证以下约束全部通过才会放行 CI：
1. 所有 JSON 严格符合 `@kairopedia/schema` 的 Zod 校验。
2. `game.id` 必须与目录名完全一致且全局唯一。
3. `game.catalogTypes` 与目录中实际存在的目录 JSON 文件严格双向匹配。
4. 若声明了 `game.icon`，对应图片文件必须真实存在于当前游戏目录中。
5. `combos.json` 中每条组合引用的每个 `participant`（`type` + `id`）必须在对应目录 JSON 中真实存在，杜绝死链与拼写错位。

---

## 三、官方 App Store 图标同步机制

为了保证单一数据源（不在 `packages/data` 与 `apps/web/public` 重复提交二进制图片）：

1. 图标原图只保存在 `packages/data/games/<game-id>/icon.jpg`，并在 `game.json` 中记录 `appStoreId` 与 `"icon": "icon.jpg"`。
2. `apps/web/public/game-icons/` 已加入根 `.gitignore`。
3. 运行 `pnpm dev` 或 `pnpm build` 时，会先执行 [apps/web/scripts/sync-game-icons.mjs](../apps/web/scripts/sync-game-icons.mjs)，将全部游戏的图标复制到 `apps/web/public/game-icons/<game-id>.<ext>`，供页面静态引用与 Cloudflare Workers 打包发布。

---

## 四、数据诚实标注与版权原则

- **实测状态透明**：所有条目均携带 `verified: boolean` 与可选 `source` 字段；尚未亲自在游戏内验证的脚手架或整理数据必须诚实标注 `"verified": false`，核对后再改为 `true`。
- **禁止搬运洗稿**：不直接复制粘贴 `wikiwiki.jp`、B站 Wiki 或贴吧的整段攻略文案与原始大表；客观游戏数值经核实后按本站 Schema 独立结构化录入，攻略文章全部坚持原创。
- **商标与素材边界**：App Store 官方图标仅用于百科词条的合理识别，页脚保留非官方粉丝站及原版权方声明；站点自有装饰插画与 UI 图标全部原创绘制。
