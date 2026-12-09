# Kairopedia 开罗游戏百科

一个持续更新、查询友好的中文开罗游戏（Kairosoft）百科。

🌐 https://kairopedia.com （建设中）

## 仓库结构与分目录许可证

本仓库采用单仓 Monorepo 管理，并按目录划分不同许可证：

| 目录 | 内容 | 许可证 |
|---|---|---|
| `apps/web`（及仓库根目录） | Astro 7 + React 19 网站应用、交互查询器与 UI 设计 | [AGPL-3.0](LICENSE) |
| `packages/schema` | `@kairopedia/schema`：Zod v4 数据模型与 JSON Schema 导出 | [MIT](packages/schema/LICENSE) |
| `packages/data` | `@kairopedia/data`：客观、公开可收集的结构化游戏数据（JSON） | [CC BY-SA 4.0](packages/data/LICENSE) |
| `content/guides` | 原创攻略、新手指南与版本资讯（MDX） | [CC BY-NC-SA 4.0](content/guides/LICENSE) |

## 本地开发

需要 Node.js >= 22 与 pnpm 12。

```sh
pnpm install
pnpm generate     # 从 Zod 模型生成 JSON Schema
pnpm validate     # 校验全部 JSON 数据与跨文件引用
pnpm dev          # 启动本地预览（http://localhost:4321）
pnpm build        # 构建静态站点并生成 Pagefind 搜索索引
pnpm typecheck    # 类型检查
pnpm lint         # 代码规范与格式检查
pnpm test         # 运行单元测试
```

---

Kairopedia 是玩家制作的非官方粉丝网站，与株式会社カイロソフト（Kairosoft Co., Ltd.）无关。游戏名称、图像等相关权利归其各自所有者所有。
