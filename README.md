# Kairopedia 开罗游戏百科

一个持续更新、数据结构化、查询友好的中文开罗游戏（Kairosoft）百科。

🌐 百科主站：https://kairopedia.com ｜ Kairo-UI 设计系统与文档站：https://ui.kairopedia.com （建设中）

## 仓库结构与分目录许可证

本仓库采用单仓 Monorepo 管理，并按目录划分不同许可证：

| 目录 | 内容 | 许可证 |
|---|---|---|
| `apps/web`（及仓库根目录） | Astro 7 + React 19 百科主站（`kairopedia.com`）、`cmdk` 命令检索与静态图鉴 | [AGPL-3.0](LICENSE) |
| `apps/ui` | `@kairopedia/ui-docs`：Kairo-UI 独立设计系统与组件文档站（`ui.kairopedia.com`） | [MIT](apps/ui/LICENSE) |
| `packages/ui` | `@kairopedia/ui`（**Kairo-UI**）：基于 Base UI + Tailwind v4 的精致像素风 React 组件 SDK | [MIT](packages/ui/LICENSE) |
| `packages/schema` | `@kairopedia/schema`：Zod v4 数据模型与 JSON Schema 导出 | [MIT](packages/schema/LICENSE) |
| `packages/data` | `@kairopedia/data`：结构化游戏数据（JSON）与官方 App Store 图标 | [CC BY-SA 4.0](packages/data/LICENSE)（图标、截图和本机的 `combo-icons/` 配图归 © Kairosoft，不适用） |
| `packages/pixel` | `@kairopedia/pixel`：开罗风像素插画生成器（Python 包 `kairopixel`），含原作测绘与基准工具 | [AGPL-3.0](LICENSE) |
| `content/guides` | 原创攻略、新手指南与版本资讯（MDX） | [CC BY-NC-SA 4.0](content/guides/LICENSE) |
| `kairosoft-assets` | 从游戏包提取、用于图鉴和角色识别的游戏内配图 | 无开放许可，[© Kairosoft](kairosoft-assets/README.md) |
| `docs` | 项目路线图、设计系统与开罗像素插画研究文档 | — |

## 项目文档

- [Kairo-UI 设计系统规范（DESIGN.md）](packages/ui/DESIGN.md) — 像素几何、暖纸/可可棕色彩语义、单字重字体、`steps()` 动效与 Base UI SDK 规范
- [产品需求文档（PRD）](docs/prd.md) — 产品定位、以作品为中心的信息架构（IA）、页面规格与规模演进设计
- [阶段进展与路线图](docs/roadmap.md) — 已完成里程碑、像素专项阶段进展与后续规划
- [开罗像素 1:1 复刻研究与强化手册](docs/pixel-art-study.md) — 原作样本测绘、1:1 基准评分、人物与场景引擎规范、下一轮强化清单
- [视觉设计与开罗像素插画规范](docs/design-system.md) — 参考 `imi` 的极简设计体系与站内像素插图清单
- [数据架构与内容规范](docs/data-architecture.md) — 目录约定、官方图标同步机制与实测校验原则
- [图鉴分区（Tab）设计](docs/data-architecture.md) — 每款游戏该声明哪些 `catalogTypes`、67 款实测矩阵与 schema 扩展建议

## 本地开发

需要 Node.js >= 22 与 pnpm 12。

```sh
pnpm install
pnpm generate     # 从 Zod 模型生成 JSON Schema
pnpm validate     # 校验全部 JSON 数据、跨文件引用与图标文件
pnpm dev          # 同步图标并启动本地预览（http://localhost:4321）
pnpm build        # 同步图标、构建静态站点并生成 Pagefind 搜索索引
pnpm typecheck    # 类型检查
pnpm lint         # 代码规范与格式检查
pnpm test         # 运行单元测试
```

---

Kairopedia 是玩家制作的非官方粉丝网站，与株式会社カイロソフト（Kairosoft Co., Ltd.）无关。作品名称、官方图标等相关权利归其各自所有者所有，仅用于条目识别。
