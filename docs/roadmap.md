# Kairopedia 项目进展与路线图

> 最后更新：2026-12-10

本文档记录 Kairopedia（开罗游戏百科）已完成的基础能力、**下一个阶段的首要目标**以及后续演进规划。

---

## 一、已完成阶段性成果（P0 + P1 骨架）

### 1. 工程架构与部署
- **单仓 Monorepo**：pnpm 12 workspace（`catalogs` + `trustPolicy: no-downgrade`）+ Turborepo 2 + TypeScript 6 + `@withxat/eslint-config`。
- **分目录许可证**：
  - 根仓库与 `apps/web`：AGPL-3.0
  - `packages/ui`、`apps/ui`、`packages/schema`：MIT
  - `packages/data`：CC BY-SA 4.0（游戏官方图标版权归原权利方所有，仅用于条目识别）
  - `content/guides`：CC BY-NC-SA 4.0
- **CI 与自动部署**：
  - GitHub Actions（`.github/workflows/ci.yml`）负责纯校验（`generate` / `validate` / `test` / `typecheck` / `lint` / `build`）。
  - Cloudflare Workers Builds 监听 `main` 自动构建并发布至 `https://kairopedia.com`（`www.kairopedia.com` 已配置 301 重定向，开启 Worker Previews）；独立文档站 `apps/ui` 配置对应 `kairo-ui` Worker 绑定 `https://ui.kairopedia.com`。

### 2. Schema 与结构化数据（含真实官方图标）
- `@kairopedia/schema`：基于 Zod v4，自动导出 JSON Schema；已支持 `switch2` 平台、`character` / `dish` / `furniture` / `ingredient` 目录类型、作品主题色 `accent`、App Store ID（`appStoreId`）及本地图标文件名（`icon`）。
- `@kairopedia/data`：完成跨文件 ID 引用校验与图标文件存在性校验，并建立首批 3 款代表作骨架（`verified: false`，待实测补全）：
  - `game-dev-story`（《游戏发展国++》：2 元素研发搭配）
  - `hot-springs-story-2`（《温泉物语2》：3 设施契合辞典）
  - `one-piece-grand-gourmet`（《ONE PIECE 海洋盛宴》：2026 年 10 月新作联名目录）
- **官方 App Store 图标**：从 Apple iTunes API 获取 512×512 官方原图，直接存放在 `packages/data/games/<id>/icon.jpg`，构建前由 `apps/web/scripts/sync-game-icons.mjs` 同步至 `apps/web/public/game-icons/`（构建产物不重复入库）。

### 3. 网站主体与核心交互（方案 A · 日系精装图鉴手册 + PRD v1.2 零顶栏 Tab 架构）
- **日系精装图鉴视觉体系**：确立 `max-w-5xl` 暖纸底（`#FAF8F3`）+ 纯白卡片 + 56px **零 Tab 磨砂吸顶顶栏**（仅品牌回首页 + `⌘K` 搜索）的轻盈百科骨架；所有像素装饰字体锁定 `400` 单字重并关闭 `font-synthesis`；页脚收敛为单行轻量设计，版权与四层许可收纳至 `/about`。
- **以作品为中心的极简架构**：
  - 首页合二为一为左 8 栏 `GameExplorer`（支持 `时间线 / 卡片` 双视图、`最新 ↓ / 编年 ↑` 排序、可收起轻量筛选条）+ 右 4 栏 `RecentFeed`（融合资讯与数据更新，内置 `全部 / 资讯` 切换，保留 `/news` 归档与正文页）。
  - 单作品空间（`/games/[game]/*`）采用 **「共通骨架（概览 / 词条图鉴 / 攻略）+ 声明式作品特色 Tab」**：依托 `combos.json` 可选 `title` 字段，让《游戏发展国++》展示「搭配相性」、《温泉物语2》展示「设施相性」、《ONE PIECE 海洋盛宴》不强塞空相性页；攻略路由整体收敛至 `/games/[game]/guides/[slug]`。
  - 资讯正文页自动渲染 `games` 关联作品直达卡片。

### 4. Kairo-UI 独立组件库与设计系统（`packages/ui` + `apps/ui` → `https://ui.kairopedia.com`）
- **组件 SDK（`packages/ui` / `@kairopedia/ui`，MIT）**：基于 `@base-ui/react` 无头交互原语与 `data-slot` 组合部件规范实现 39 组核心像素风组件 + 20 枚 16×16 像素图标，确立 2px 真阶梯切角像素描边（`pixel-box` / `pixel-window` / `pixel-btn` / `pixel-well` / `pixel-popup`）与暖羊皮纸 / 可可棕主题系统。
- **权威设计系统规范**：建立 [packages/ui/DESIGN.md](../packages/ui/DESIGN.md)，完整沉淀视觉原则、色彩语义与对比度约束、像素几何构造与 z-index 层级、单字重字体规则、`steps()` 像素动效与 SDK 使用红线。
- **独立前端文档站（`apps/ui` / `@kairopedia/ui-docs`）**：与百科主站 `apps/web` 彻底解耦，提供 Design System 实时色卡/几何解剖/字体字阶规范与全量 39 组交互组件游乐场、左侧吸顶目录与 `⌘K` 快速跳转，独立部署至 `https://ui.kairopedia.com`。

---

## 二、像素插画专项进展（v2 结构化引擎 & 8 组 1:1 基准验证 ✅，持续强化中）

本阶段已完成 11 款开罗游戏（38 张高清实机截图）采集与 `427×240` 1× 原生网格提取，彻底重写了结构化像素引擎 [tools/pixel-art/engine.py](../tools/pixel-art/engine.py)（v2），通过了 8 组真实原作样本的同倍率 1:1 纯程序复刻验证，并基于新版引擎重制了全站 5 枚原创像素插图（新增 `/games` 贩卖机与玩家小景、重构 `/guides` 镂空办公工位与 3D 行政椅、重构 `/news` 三层阶梯斜式杂志架与发带图书管理员）。

完整的踩坑复盘、逐像素构造规律与下一轮强化路线（`IsoScene` 统一等距地格、分层参数化人物拼装器、温泉水面/砖墙着色器、自动化 1:1 回归验证）均已整理沉淀至 [开罗像素 1:1 复刻研究与强化手册](pixel-art-study.md)，下次可直接顺着该文档继续迭代。

---

## 三、后续规划（Backlog）

### P1 内容与体验完善
- [x] **百科主站组件层全面切换至 Kairo-UI**：`apps/web` 的全部界面组件直接统一且仅基于 `@kairopedia/ui` 实现（缺失原语先沉淀至 `packages/ui` 并在 `ui.kairopedia.com` 建档），不另行维护第二套独立组件体系。
- [x] **暗色模式**：补齐 Kairo-UI 与主站的 Light / Dark / System 主题切换（`ThemeToggle` + 零闪烁首屏脚本）与暖可可暗色配色（含平台图标亮/暗自适应品牌色）。
- [x] **`cmdk` 细节优化**：将「作品直达」权重置于「全站正文」之前，方便按作品名瞬时跳转。
- [x] **开罗全系列作品索引**：基于开罗官网（`kairosoft.net/game/`）、Apple App Store 与 Steam 官方公开元数据完成 **101 款开罗全系列作品（1996–2026）** 基础档案、全平台发售年表（PC / 日区功能机 / iOS / Android / Switch / Switch 2 / Steam / PS4 / Xbox）与官方图标收录。
- [ ] **首批 3 款重点作品实测数据**：人工核对并补全《游戏发展国++》《温泉物语2》《ONE PIECE 海洋盛宴》的完整词条与相性表，逐步标注 `verified: true`。

### P2 社区与多语言
- [ ] **社区贡献流程**：提供 `CONTRIBUTING.md`、GitHub PR 模板与 Issue 表单，支持玩家纠错和补充实测条目。
- [ ] **SEO 与分享图**：基于 Satori / Resvg 自动生成单作品与相性页 OG 分享卡片。
- [ ] **多语言路由**：利用 Schema 中已预留的 `zh-Hans` / `zh-Hant` / `ja` / `en` 字段，逐步开放繁中、日文与英文切换。
