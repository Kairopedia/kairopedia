# Kairopedia 项目进展与路线图

> 最后更新：2026-12-09

本文档记录 Kairopedia（开罗游戏百科）已完成的基础能力、**下一个阶段的首要目标**以及后续演进规划。

---

## 一、已完成阶段性成果（P0 + P1 骨架）

### 1. 工程架构与部署
- **单仓 Monorepo**：pnpm 12 workspace（`catalogs` + `trustPolicy: no-downgrade`）+ Turborepo 2 + TypeScript 6 + `@withxat/eslint-config`。
- **分目录许可证**：
  - 根仓库与 `apps/web`：AGPL-3.0
  - `packages/schema`：MIT
  - `packages/data`：CC BY-SA 4.0（游戏官方图标版权归原权利方所有，仅用于条目识别）
  - `content/guides`：CC BY-NC-SA 4.0
- **CI 与自动部署**：
  - GitHub Actions（`.github/workflows/ci.yml`）负责纯校验（`generate` / `validate` / `test` / `typecheck` / `lint` / `build`）。
  - Cloudflare Workers Builds 监听 `main` 自动构建并发布至 `https://kairopedia.com`（`www.kairopedia.com` 已配置 301 重定向，开启 Worker Previews）。

### 2. Schema 与结构化数据（含真实官方图标）
- `@kairopedia/schema`：基于 Zod v4，自动导出 JSON Schema；已支持 `switch2` 平台、`character` / `dish` / `furniture` / `ingredient` 目录类型、作品主题色 `accent`、App Store ID（`appStoreId`）及本地图标文件名（`icon`）。
- `@kairopedia/data`：完成跨文件 ID 引用校验与图标文件存在性校验，并建立首批 3 款代表作骨架（`verified: false`，待实测补全）：
  - `game-dev-story`（《游戏发展国++》：2 元素研发搭配）
  - `hot-springs-story-2`（《温泉物语2》：3 设施契合辞典）
  - `one-piece-grand-gourmet`（《ONE PIECE 海洋盛宴》：2026 年 10 月新作联名目录）
- **官方 App Store 图标**：从 Apple iTunes API 获取 512×512 官方原图，直接存放在 `packages/data/games/<id>/icon.jpg`，构建前由 `apps/web/scripts/sync-game-icons.mjs` 同步至 `apps/web/public/game-icons/`（构建产物不重复入库）。

### 3. 网站主体与核心交互
- **极简编排风格**：确立了主体参考 `imi` 的极简设计体系（纯白底、8% 细线边框、暖琥珀微光晕、胶囊下划线），避免过度堆叠拟物游戏框，仅以少量像素字体与原创开罗风等距像素插图作为克制点缀。
- **核心交互组件**：
  - 全局命令搜索：接入 `cmdk`（`⌘K` / `/`），聚合作品直达（带官方图标）、相性快捷入口与 Pagefind 中文全站正文检索；移除了首页冗余内联搜索框。
  - 作品图鉴（`/games`）：支持按平台、标签与中 / 日 / 英名称实时筛选。
  - 相性辞典（`/combos`、`/games/[game]/combos`）：支持点击任意元素进行双向反查、评级筛选（`◎ 杰作` / `○ 不错` / `△ 普通` / `× 不佳`）与卡片 / 表格视图切换。

---

## 二、下一个目标（Next Milestone）

### 🎯 精进开罗风像素插画：深化 1:1 临摹复刻与自有插画机制

当前三枚初版原创插图（双层图书馆小岛、堆叠百科书、复古开发桌）已经验证了 2:1 等距像素的方向是正确的，但在细节表现力与「正统开罗味」上仍有明显提升空间。**在推进大规模数据录入与更多页面功能前，先把这件事磨精**：

1. **扩大开罗游戏内真实元素 1:1 临摹样本库**：
   - 室内与生活道具：咖啡店砖墙、玻璃甜点柜、扭蛋机、办公桌电脑与椅子、热气腾腾的料理。
   - 室外与建筑类型：日式旅馆廊道与露天温泉水面反光、透明玻璃温室穹顶、现代商业设施与招牌、海洋船体与波纹。
   - 开罗人物精灵：10×16 / 16×22 比例下的三阶暖桃肤色、发型高光带、1×2 竖眼表情与站姿 / 坐姿 / 行走姿态。
2. **打磨并沉淀复刻机制**：
   - 持续通过 1:1 对比实机截图迭代像素绘制技法，提炼出稳定可控的开罗风调色板、屋顶瓦片纹理、玻璃反光、水面/草地过渡与选色描边（sel-out）规则。
3. **升级 Kairopedia 自有装饰插画体系**：
   - 使用打磨成熟的机制重绘并扩充站点核心插图（首页主岛屿、相性辞典、攻略与 404 装饰插画、以及少量彩蛋微场景），让每一枚点缀插画都经得起放大审视。

详细美术研究笔记见 [design-system.md](./design-system.md)。

---

## 三、后续规划（Backlog）

### P1 内容与体验完善
- [ ] **暗色模式**：参考 `imi` 补齐 Light / Dark / System 主题切换与暗色 OKLCH 配色。
- [ ] **`cmdk` 细节优化**：将「作品直达」权重置于「全站正文」之前，方便按作品名瞬时跳转。
- [ ] **开罗全系列作品索引**：基于 App Store / Steam 官方公开元数据批量建立开罗全作品基础档案与真实图标。
- [ ] **首批 3 款重点作品实测数据**：人工核对并补全《游戏发展国++》《温泉物语2》《ONE PIECE 海洋盛宴》的完整词条与相性表，逐步标注 `verified: true`。

### P2 社区与多语言
- [ ] **社区贡献流程**：提供 `CONTRIBUTING.md`、GitHub PR 模板与 Issue 表单，支持玩家纠错和补充实测条目。
- [ ] **SEO 与分享图**：基于 Satori / Resvg 自动生成单作品与相性页 OG 分享卡片。
- [ ] **多语言路由**：利用 Schema 中已预留的 `zh-Hans` / `zh-Hant` / `ja` / `en` 字段，逐步开放繁中、日文与英文切换。
