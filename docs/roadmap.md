# Kairopedia 项目进展与路线图

> 最后更新：2026-12-17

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
- `@kairopedia/schema`：基于 Zod v4，自动导出 JSON Schema；已支持 `switch2` 平台、`character` / `dish` / `furniture` / `ingredient` 目录类型、作品主题色 `accent`、App Store 条目列表（`appStore`：日版 / 国际版 / 国区代理版 / DX / SP / Arcade 各条目的 ID、上架地区、首发日、收费方式与支持语言）及本地图标文件名（`icon`）。
- `@kairopedia/data`：完成跨文件 ID 引用校验与图标文件存在性校验，并建立首批 3 款代表作骨架：
  - `game-dev-story`（《游戏发展国++》：2 元素研发搭配）
  - `hot-springs-story-2`（《温泉物语2》：两座设施之间的相性）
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

## 二、像素小人生成器

`packages/pixel` 现在只做一件事：给 `/maker` 画开罗风像素小人。`python3 -m kairopixel.maker` 把每个零件画成一张 sprite sheet，写到 `apps/web/public/pixel/maker/`，零件清单写到 `apps/web/src/lib/figure-parts.json`。页面只把选中的图层叠起来。

此前用来对照原作的测绘、基准评分、场景和家具生成都已从仓库移除，站点上的场景插图也已撤下。

---

## 三、后续规划（Backlog）

### P1 内容与体验完善
- [x] **百科主站组件层全面切换至 Kairo-UI**：`apps/web` 的全部界面组件直接统一且仅基于 `@kairopedia/ui` 实现（缺失原语先沉淀至 `packages/ui` 并在 `ui.kairopedia.com` 建档），不另行维护第二套独立组件体系。
- [x] **暗色模式**：补齐 Kairo-UI 与主站的 Light / Dark / System 主题切换（`ThemeToggle` + 零闪烁首屏脚本）与暖可可暗色配色（含平台图标亮/暗自适应品牌色）。
- [x] **`cmdk` 细节优化**：将「作品直达」权重置于「全站正文」之前，方便按作品名瞬时跳转。
- [x] **开罗全系列作品索引**：基于开罗官网（`kairosoft.net/game/`）、Apple App Store 与 Steam 官方公开元数据完成 **101 款开罗全系列作品（1996–2026）** 基础档案、全平台发售年表（PC / 功能机 / iOS / Android / Switch / Switch 2 / Steam / PS4 / Xbox）与官方图标收录。
- [x] **建立[资料补录清单](../packages/data/README.md#生成补录清单)**：通过覆盖率脚本汇总全站 101 款作品的收录分区、分类条数与来源完整度，辅助分批补录。进度见 [XAT-497](https://linear.app/xat/issue/XAT-497)。
- [x] **分批补录图鉴与相性**：[XAT-501](https://linear.app/xat/issue/XAT-501) 首批 7 款新增 497 条图鉴、68 组相性。第二批补录《朋友艺能社》19 件周边、《开拓神秘岛》91 种怪物和《冲刺！赛车物语2》62 件零件。均附逐条出处，待实机核验。
- [x] **替换示例数据**：《温泉物语2》按[相性辞典](https://wikiwiki.jp/kairoparknew/onsen2/05)整理 56 条规则，按和室与洋室展开为 65 对；《ONE PIECE 海洋盛宴》补录[草帽一行人](https://wikiwiki.jp/kairoparknew/op-restaurant/07)的 10 名伙伴及能力。均待实机核验。
- [x] **[首批 3 款重点作品](https://linear.app/xat/issue/XAT-500)**：《游戏开发物语》补齐 295 条图鉴与 551 组相性的逐条出处，按日文攻略保留 79 种题材，未混入其他资料中的「跳绳」「宇宙」。《口袋学院物语3》将 30 名教师从角色表分出并补充聘用条件，核对 66 组景点。《温泉物语2》新增 109 条客层，牛仔和滑雪情侣的解锁条件有来源分歧，待实测。
- [x] **第三批资料整理（10 款）**：7 款新增 314 条船内设施、职业、赛事和温泉建筑记录。3 款重点作品新增 24 个投资景点、5 种开发方针和 7 条问答，补充 12 种广告的效果，以及 28 项研究、6 座设施和 10 个社团的资料。后续需核对原版与 DX 差异、景点投资额和社团活动室的开放时间。
- [x] **第四批资料整理（15 款）**：12 款新增 688 条图鉴、957 组动画相性、666 组电影相性和 43 组专业楼层。3 款重点作品新增 6 种招募方式，补充 8 个职业的能力换算、41 项竞赛条件、50 项设施费用和 24 处景点升级点数。两条线共新增 18 条问答。电影原表缺少 3 个题材的 18 格评级，未推算。
- [x] **第五批资料整理（20 款）**：[17 款作品](https://linear.app/xat/issue/XAT-501)新增 680 条图鉴，涵盖竞赛、设施、列车、食谱和研究等。《创造都市岛物语》84 条竞赛记录中，12 条标为未使用。[3 款重点作品](https://linear.app/xat/issue/XAT-500)新增 11 种主机部件、146 件办公室装饰和 24 张菜谱，补充 83 个职业的就业条件和 43 项技能的教师名单。共新增 23 条问答，估算数值待实测。
- [x] **第六批资料整理（25 款）**：22 款新增 1,280 条图鉴，包括甜品配方、服装搭配、动物获取和职业条件。3 款重点作品新增 131 条、补充 52 条，支持按题材反查培训、按科目对比特别授课、按旅馆等级查解锁内容。共新增 28 条问答。游艺机与大学进修的能力变化、散步达人和教练的出现条件有来源分歧，待实测。
- [x] **第七批资料整理（30 款）**：[27 款作品](https://linear.app/xat/issue/XAT-501)新增 1,850 条图鉴，包括店铺服务、请愿、配方和设施。[3 款重点作品](https://linear.app/xat/issue/XAT-500)新增 197 条委托与特邀客记录、36 项成就和 1 项活动，补充 52 条已有资料。共新增 33 条问答。仅有一个图鉴分类的作品从 32 款减至 25 款。治愈之森的委托等级和历史手稿的奖励金额有来源分歧，待实测。
- [x] **第八批资料整理（35 款）**：[25 款单分类作品](https://linear.app/xat/issue/XAT-501)中，23 款新增 387 条图鉴。《CARD CHANGE》只补接牌实例，《古书店》只补收购问答，未据单张截图推断商品清单。另 7 款新增 687 条图鉴。[3 款重点作品](https://linear.app/xat/issue/XAT-500)新增 115 条道具记录，补充 103 条招募、外包、收获与设施资料。共新增 50 条问答。101 款中有 99 款覆盖多个分类，仍有 13 款不足 10 条图鉴。早期版本的截图只作示例，招募分组差异待实测。
- [x] **第九批资料整理（40 款）**：[13 款资料较少的作品](https://linear.app/xat/issue/XAT-501)新增 21 条图鉴，其中《古书店》和功能机《游戏发展途上国2》仅补问答。另 24 款新增 1,285 条图鉴和 305 组组合，包括 171 组设施搭档、32 组专卖楼层、47 条小巷和 55 组游轮设施相性与剧院解锁。[3 款重点作品](https://linear.app/xat/issue/XAT-500)新增 30 条员工、10 套服装，补充 64 名学生和 24 个平台的资料。共新增 45 条问答。图鉴不足 10 条的作品从 13 款减至 9 款，VR GIRL 退市时间与游轮部分相性仍待实测。

- [x] **第十批资料整理（45 款）**：[42 款常规作品](https://linear.app/xat/issue/XAT-501)新增 2,263 条图鉴、3,694 组组合和 49 条问答，支持组合反查的作品从 14 款增至 25 款。《幸福公寓物语》的专用房组合按 DX 版整理，《社交游戏梦物语》仅收录部分双项 B 级搭配。[3 款重点作品](https://linear.app/xat/issue/XAT-500)补全 45 名员工、24 个景点和 30 名教师的资料，新增 6 条问答。仍有 4 款不足 10 条图鉴：《CARD CHANGE》、功能机《游戏发展途上国2》、《漫画奥之细道2》和《古书店》。
- [x] **第十一批资料整理（50 款）**：[47 款常规作品](https://linear.app/xat/issue/XAT-501)新增 1,858 条图鉴，补充 77 道菜的菜单数据，新增 53 条问答。8 款餐饮相关作品新增 7,952 条配方与搭配记录，区分开发所需材料与推荐食材。《箱庭铁道物语》按设施对合并 636 条效果，形成 558 组可反查的搭配。[3 款重点作品](https://linear.app/xat/issue/XAT-500)补充 12 种广告、109 个客层、68 座设施的数据及 6 条问答。仅《CARD CHANGE》不足 10 条图鉴，未据截图推断补牌规则。

- [x] **第十二批资料整理（55 款）**：优先补解锁条件、成本、收益和布局，早期冷门作品保留档案，暂不追求图鉴全覆盖。[52 款作品](https://linear.app/xat/issue/XAT-501)新增 3,051 条图鉴和 57 条问答。《都市大亨物语》专业街、《探险异星飞行队》景点、《森丘露营地物语》访客购物偏好和《珍宝机场物语》店铺销售比例共新增 654 组反查，推测项单独标明。[3 款重点作品](https://linear.app/xat/issue/XAT-500)完善 190 条开发方针、设施收费契合度与竞赛点数记录，新增 6 条问答。全站 38 款支持反查，新增资料待实机验证。

- [x] **第十三批攻略深化（15 款）**：[12 款经营与冒险作品](https://linear.app/xat/issue/XAT-501)和[3 款重点作品](https://linear.app/xat/issue/XAT-500)各新增 3 条问答，串联解锁顺序、预算和布局。新增 251 条图鉴、172 组反查：《魔王城物语》可按道具找喜欢它的怪物，《冒险村物语2》可按设施找赠送者，《南国度假岛物语》可按购买后的目的地找商品和店铺。共 41 款支持反查。资料未列出的赠送时机不作推断，新增内容待实机验证。

- [x] **全量词条、问答与官方简中对齐**：101 款作品完成三大分区——**77 款主作品库**（76 已发售 + 1 待发售）、**8 款暂无简中**（`/unlocalized` 仅基础档案）、**16 款早期档案**（`/archive` 仅基础档案）；主线已发售 76 作 100% 覆盖词条（53,112 条）与玩法问答（独立 Tab），重录《飞空艇探险物语》并统一全量词条出处为游戏本体数据或 WikiWiki。
- [x] **图鉴配图管线与版权隔离**：70 款作品（含 66 款买断单机 / 主机 / DX 全清与 4 款偏单机 F2P，共发布 16,475 张无损 WebP），集中隔离于 `kairosoft-assets/` 并附版权与撤下说明；页头与刊头接入游戏内角色。
- [x] **纯移动端 F2P 细分标记**：剩余 10 款纯移动端 F2P 作品已拆分为 **4 款偏单机免费内购**（`f2p`：`bonbon-cakery`、`dream-town-story`、`pocket-league-story-2`、`magicians-saga`）与 **6 款强联网网游**（`online`：`kingdom-adventurers`、`quest-town-saga`、`the-ramen-sensei-2`、`grand-prix-story-2`、`skyforce-unite`、`social-dev-story`，已标注「联网网游」分类并暂缓推进）。
- [x] **站点新板块与编者吐槽**：上线 `/archive`（早期档案）、`/unlocalized`（暂无简中）、`/devlog`（开发日志）、`/maker`（像素小人生成器），切换粉色书本站点图标，支持词条编者吐槽（`editorComment` + 25 款表情）。
- [x] **4 款偏单机 F2P 补图与官中对齐**：《创意蛋糕店》（v2.2.8，111 图）、《魔法师大冒险》（v1.4.2，361 图）、《冠军足球2》（v2.2.8，316 图）、《箱庭都市》（v2.3.1，836 图）全部完成配图提取与官方简繁译名对齐；排除无官中作品与暂缓的 6 款网游后，主线作品暂译清理收官。
- [x] **数据溯源与构建工具升级**：全量游戏文件来源条目强制校验 `sourceVersion`（平台与版本号），移除不再需要的 `verified` 实机复核字段；部署工具链由 `wrangler` 迁移至 Cloudflare `cf` CLI（`cloudflare.config.ts`）。

### 当前剩余 P1 待办

- [ ] **低覆盖率作品补图**：提升 11 款覆盖率低于 10% 作品的出图比例（6 款 `online` 强联网网游继续暂缓）。
- [ ] **新作建档**：待《乌龙派出所~阿两的商店街物语~》发售后建档。
- [ ] **内容充实**：扩充长文攻略（当前 1 篇）、站点资讯（当前 0 篇）、Devlog 与词条编者吐槽。

### P2 体验与多语言
- [ ] **SEO 与分享图**：基于 Satori / Resvg 自动生成单作品与相性页 OG 分享卡片。
- [ ] **多语言路由**：利用 Schema 中已预留的 `zh-Hans` / `zh-Hant` / `ja` / `en` 字段，逐步开放繁中、日文与英文切换。

### Backlog（后续再定）
- [ ] **社区贡献机制**：待 P1 收尾与 P2 落地后再评估具体形式（纠错反馈、玩家投稿或 GitHub PR / Issue 模板等）。
