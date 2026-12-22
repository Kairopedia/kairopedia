# Kairopedia 开罗游戏百科

一个持续更新、数据结构化、查询友好的中文开罗游戏（Kairosoft）百科。

🌐 百科主站：https://kairopedia.com ｜ Kairo-UI 设计系统与文档站：https://ui.kairopedia.com

## 仓库结构与分目录许可证

本仓库采用单仓 Monorepo 管理，并按目录划分不同许可证：

| 目录 | 内容 | 许可证 |
|---|---|---|
| `apps/web`（及仓库根目录） | Astro 7 + React 19 百科主站（`kairopedia.com`）、`cmdk` 命令检索与静态图鉴 | [AGPL-3.0](LICENSE) |
| `apps/ui` | `@kairopedia/ui-docs`：Kairo-UI 独立设计系统与组件文档站（`ui.kairopedia.com`） | [MIT](apps/ui/LICENSE) |
| `packages/ui` | `@kairopedia/ui`（**Kairo-UI**）：基于 Base UI + Tailwind v4 的精致像素风 React 组件 SDK | [MIT](packages/ui/LICENSE) |
| `packages/schema` | `@kairopedia/schema`：Zod v4 数据模型与 JSON Schema 导出 | [MIT](packages/schema/LICENSE) |
| `packages/data` | `@kairopedia/data`：结构化游戏数据（JSON） | [CC BY-SA 4.0](packages/data/LICENSE)（本机的 `combo-icons/` 配图归 © Kairosoft 及相应权利方，不适用） |
| `packages/pixel` | `@kairopedia/pixel`：开罗风像素小人生成器（Python 包 `kairopixel`），给 `/maker` 画零件 | [AGPL-3.0](LICENSE) |
| `content/guides` | 原创攻略、新手指南与版本资讯（MDX） | [CC BY-NC-SA 4.0](content/guides/LICENSE) |
| `kairosoft-assets` | 私有子模块：作品图标、官方截图与简介，以及从游戏包提取、用于图鉴和角色识别的游戏内配图；另有导出图鉴配图的脚本 | 无开放许可，© Kairosoft 及相应权利方，不随本仓库公开 |
| `docs` | 产品需求、路线图与数据架构 | — |

**开罗例外**：Kairopedia 出于对开罗游戏的热爱而生。除上表许可证外，株式会社カイロソフト（Kairosoft）还可以对本仓库全部内容想怎样就怎样，并可随时无偿取得本项目的所有权，见 [WTKPL](WTKPL.md)（DO WHAT THE KAIROSOFT WANTS TO PUBLIC LICENSE）。

## 项目文档

- [Kairo-UI 设计系统规范（DESIGN.md）](packages/ui/DESIGN.md) — 全站唯一的视觉规范：像素几何、暖纸/可可棕色彩语义、字体、页面框架、`steps()` 动效与 Base UI SDK 规范
- [产品需求文档（PRD）](docs/prd.md) — 产品定位、以作品为中心的信息架构（IA）、页面规格与规模演进设计
- [阶段进展与路线图](docs/roadmap.md) — 已完成里程碑与后续规划
- [数据架构与内容规范](docs/data-architecture.md) — 目录约定、图鉴分区原则、官方图标同步机制与实测校验原则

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

首页刊头日期从 Git 历史读取最近一次数据更新日期。

### 游戏素材（私有子模块）

作品图标、官方截图和游戏内配图归 © Kairosoft 及相应权利方所有，存放在私有子模块 `kairosoft-assets/`，不随本仓库公开。

- **没有访问权限**：`kairosoft-assets/` 是空目录。`pnpm validate`、`pnpm test` 和 `pnpm build` 照常通过，站点以占位图标构建，不含截图、官方简介和图鉴配图。
- **有访问权限**：运行 `git submodule update --init` 取回素材。
- **正式构建**：设置 `KAIROPEDIA_REQUIRE_ASSETS=1`，素材缺失时校验和构建直接失败，不会发布没有图片的站点。

---

Kairopedia 是玩家制作的非官方粉丝网站，与株式会社カイロソフト（Kairosoft Co., Ltd.）无关。作品名称、官方图标等相关权利归其各自所有者所有，仅用于条目识别。

如权利方对本仓库或网站涉及的官方素材有任何异议或撤下要求，请联系 [i@xat.sh](mailto:i@xat.sh)（権利者の方へ / For rights holders: please contact [i@xat.sh](mailto:i@xat.sh) for prompt removal）。
