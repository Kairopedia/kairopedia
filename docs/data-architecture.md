# Kairopedia 数据架构与内容规范

本文档说明 Kairopedia 的数据分层、目录约定、App Store 官方图标同步流程以及内容校对红线。

---

## 一、四层职责划分与许可证

| 层级 | 路径 | 职责 | 许可证 |
|---|---|---|---|
| Schema 层 | `packages/schema` | Zod v4 类型定义与 JSON Schema 自动生成，是所有 JSON 数据的唯一契约 | MIT |
| 结构化数据层 | `packages/data` | 客观、公开可收集的实体与组合数据（游戏档案、要素目录、相性表、系列关联） | CC BY-SA 4.0（游戏原文、图标、官方媒体和相性缩略图归 © Kairosoft 等原权利方，不适用 CC BY-SA） |
| 攻略与资讯层 | `content/guides` | 原创攻略、新手思路、机制解析与发售资讯（MDX） | CC BY-NC-SA 4.0 |
| 展示与工具层 | `apps/web` | Astro 7 静态站点 + React 19 交互岛（`cmdk` 搜索、图鉴筛选、相性双向反查） | AGPL-3.0 |

将 `packages/data` 与 `content/guides` 分开管理与授权，既能让客观结构化数据保持开放共享，又能保护原创长文攻略不被无署名商业搬运。

---

## 二、游戏数据目录约定

每款游戏位于 `packages/data/games/<game-id>/`（`<game-id>` 必须与 `game.json` 的 `id` 一致，使用小写 kebab-case）：

```text
packages/data/games/hot-springs-story-2/
├── game.json         # 作品基础档案（多语言名称、其他译名 otherNames、平台发售、App Store 条目、series、标签、icon 等）
├── combo-icons/      # 从游戏中提取的图鉴配图与 manifest.json（© Kairosoft，不适用 CC BY-SA 4.0）
├── facilities.json   # 要素目录（catalogFileSchema，如 genre / theme / facility / dish / character）
└── combos.json       # 相性 / 契合组合表（combosFileSchema，支持 2 元素、3 设施等任意长度组合）
```

### 两层 Tab 与 `catalogTypes` 建表原则

| 层级 | 内容 | 决定方式 |
|---|---|---|
| 页面级 Tab | 概览、图鉴、相性、玩法问答、攻略 | 全站统一，由 `game-header.astro` 按 `hasCombos`、图鉴条目数、问答数和攻略数动态显示 |
| 图鉴分类 Tab | 设施、道具、角色、料理……（`game.catalogTypes`） | 逐作不同，仅在实际已有对应数据文件后才声明 |

判断标准只有一条：**能独立成表、有稳定 `id` 和数值的实体**才进入 `catalogTypes`；组合与相性统一走 `hasCombos` + `combos.json`（不重复加入 `catalogTypeSchema`）；玩法机制问答走 `content/guides/basics/<game-id>.json`；没有稳定条目的剧情对话、继承说明或规划器不建图鉴表。

### 自动化校验（`pnpm validate` / `pnpm test`）
由 [packages/data/src/validate.ts](../packages/data/src/validate.ts) 执行，保证以下约束全部通过才会放行 CI：
1. 所有 JSON 严格符合 `@kairopedia/schema` 的 Zod 校验（含 `kairosoft-assets/official/<game-id>/media.json` 校验 `official.schema.json`）。
2. `game.id` 必须与目录名完全一致且全局唯一；`media.json` 中的 `game` 字段也须匹配目录名。
3. `game.catalogTypes` 与目录中实际存在的目录 JSON 文件严格双向匹配。
4. 若声明了 `game.icon` 或 `official.screenshots[*].file`，对应图片文件必须真实存在于 `kairosoft-assets/icons/` 或 `kairosoft-assets/official/<game-id>/` 中。没有私有子模块时跳过这项检查，设置 `KAIROPEDIA_REQUIRE_ASSETS=1` 后缺失即报错。
5. `combos.json` 中每条组合引用的每个 `participant`（`type` + `id`）必须在对应目录 JSON 中真实存在，杜绝死链与拼写错位。

---

## 三、官方图标与隔离媒体同步机制

为了保证单一数据源（不在 `packages/data` 与 `apps/web/public` 重复提交二进制图片）：

1. 图标原图保存在私有子模块的 `kairosoft-assets/icons/<game-id>.<ext>`，官方截图与官方简介保存在 `kairosoft-assets/official/<game-id>/`。
2. `apps/web/public/game-icons/` 与 `apps/web/public/game-media/` 已加入根 `.gitignore`。
3. `pnpm dev` 和 `pnpm build` 会先执行 [apps/web/scripts/sync-game-icons.mjs](../apps/web/scripts/sync-game-icons.mjs)，从原图生成最长边不超过 192 像素的 `apps/web/public/game-icons/<game-id>.webp`，满足最大 64 像素图标的三倍屏显示。GIF 保留原格式，官方截图原样复制到 `apps/web/public/game-media/<game-id>/<file>`。

### 官方媒体与简介收录规则（`official/media.json`）

- **官方简介语言优先级**：优先收录 Steam 中文介绍（`zh-Hans`）；无 Steam 中文则取 App Store 国区简体中文（`zh-Hans`）或台区繁体中文（`zh-Hant`）；无公开中文商店页的作品（如 PC / 功能机早期作品与少数仅日服作）保留日文原文（`ja`）。
- **商店图片处理**：每款按 Steam、iPhone（App Store 标准版）、Android（Google Play）的顺序，把该商店页面展示的图片写入 `screenshots`，宣传图和实机图都收，但同一商店有竖图就只留竖图，没有竖图才留横图。作品页按 `source` 分组，一个商店一个标签，横图和竖图放在同一组里各自保持比例；默认展示第一组，只有一组时隐藏切换栏。同一画面的平板加宽版和双倍分辨率副本不重复收。画面语言按简体中文、繁体中文、日文的顺序取第一套真正存在的：App Store 以截图文件名的 `_sc`、`_tc`、`_ja` 为准，页面语言退回英文时不算；Google Play 按同一顺序读公开页面，三种语言拿到同一套图时只收一次。国区代理版的宣传图不收。图片等比缩放后转为 WebP；复古 PC/功能机像素图采用无损 WebP 以保留像素锐利度。
- **版权隔离**：`kairosoft-assets/official/**`、`kairosoft-assets/icons/*` 与本机的 `games/*/combo-icons/**` 均在 `official/media.json`、`packages/data/README.md` 与展示页面显著标明 `© Kairosoft`（联名作含对应 IP 权利方），明确排除出 CC BY-SA 4.0 许可范围。

### App Store 条目（`game.appStore`）

同一款作品在 App Store 上可能有多个独立条目：不少老作品的日版和国际版是两个 App，另有 DX 版、SP 版与 Apple Arcade 的「+」版。每个条目单独记录，只收相对稳定的客观事实：

| 字段 | 含义 |
|---|---|
| `id` | App Store 数字 ID，链接为 `https://apps.apple.com/app/id<id>` |
| `name` | 可选；条目在商店中的名称（不含副标题）与作品对应语言名称不同时填写。国区条目填写后，作品页头会显示「国服名」 |
| `edition` | `standard` 标准版 / `dx` / `sp` / `plus`（Apple Arcade 的「+」版） |
| `releaseDate` | 条目首次上架日期，取 Apple 返回的 UTC 日期，与 `releases` 中 iOS 日期口径一致 |
| `storefronts` | 已核对的日区 `jp`、美区 `us`、台区 `tw`、国区 `cn` 中可下载的地区；日版、国际版与国区版靠这一字段区分 |
| `pricing` | `paid` 买断 / `free` 免费 / `apple-arcade` 订阅 |
| `inAppPurchases` | 详情页是否列出 App 内购买 |
| `languages` | 支持语言，使用 `ja`、`en`、`zh-Hans`、`zh-Hant` 等语言标签 |

国区没有 Kairosoft 自己发行的条目，现有国区条目都是雷霆游戏代理发行的简体中文版；雷霆的合集启动器《开罗游戏世界》不对应单款作品，不收录。

第一项固定为日区可下载的标准版条目，作品页的 App Store 按钮链接此项；其余条目按版本与上架日期排列。评分、排行、版本号、容量等实时波动数据与玩家评价仍不入库；独立 `summary` 为百科编者整理的简短概括，`official/media.json` 中的官方简介与截图归原权利方所有。

### 版本（`game.editions`）

同一款作品的 DX 版、SP 版、Apple Arcade「+」版等版本共用一个作品页，不另建目录和网址。重制作、续作，以及有自己整套数据的早期版本（如 PC 版、功能机版）仍单独建目录，用 `series` 关联。

| 字段 | 含义 |
|---|---|
| `id` | 版本标识。有 App Store 条目的版本与 `appStore[].edition` 一致（`dx`、`sp`、`plus`）；需要描述原版时用 `standard` |
| `label` | 徽标文字，如「DX 版」「SP 版」「原版」 |
| `platforms` | 该版本上架的平台 |
| `releaseDate` | 该版本首次上架日期 |
| `summary` | 编者整理的版本区别，只写有出处的内容 |
| `source` / `note` | 出处与备注 |

- 校验规则：`appStore` 中每个非 `standard` 的版本都必须在 `editions` 中声明；同一版本 `id` 不能重复。
- 图鉴条目和组合只在部分版本出现时，填写 `editions: ["dx"]` 等版本 `id`，页面会显示「仅 DX 版」标记；各版本都有的条目不填。引用的版本 `id` 必须已在 `game.editions` 中声明。
- 作品页概览显示「版本区别」一节；搜索会收录「作品名 + DX / SP / +」的叫法。

---

## 四、数据诚实标注与版权原则

- **按字段核对玩法资料**：图鉴、相性组合和玩法问答优先采用本作 Switch 或 APK 的数据表、语言包与说明书，其次采用 WikiWiki.jp。其他资料只作交叉核对。无法确认的字段不收录，整条没有依据时删去条目及依赖它的组合和问答。名称有依据不代表数值也有依据。
- **中文名称以官方国际版为准**：作品主标题（`names.zh-Hans` / `names.zh-Hant`）取开罗官网 KairoPark（`kairopark.jp/android/en/`）列出的简体、繁体中文名；游戏内的术语（类型、内容、职业、培训等）取国际版（Steam / Google Play / App Store）的中文文本。早期通行译名等其他叫法记入 `otherNames`，不采用国区代理版的改名。

- **出处溯源透明**：所有条目均通过 `source` 与 `sourceVersion` 标注数据来源与版本；直接提取自本作 Switch / APK 游戏文件与语言包的条目以游戏本体为准，无需额外人工实机复核，仅第三方攻略或推测项需在 `source` / `note` 中注明。
- **禁止搬运洗稿**：不直接复制粘贴 `wikiwiki.jp`、B站 Wiki 或贴吧的整段攻略文案与原始大表；客观游戏数值经核实后按本站 Schema 独立结构化录入，攻略文章全部坚持原创。
- **商标与素材边界**：本站是非营利粉丝站。App Store 官方图标、官方截图和从游戏中提取的图鉴配图只用于识别作品、词条和角色，`/about` 注明素材归 © Kairosoft 及相应权利方所有，页脚保留非官方粉丝站声明。页头头像和首页走动的小人使用图鉴里的游戏角色像素图，点开可看角色出自哪款游戏；其余装饰插画与 UI 图标原创绘制。
