# Kairo-UI Design System (`DESIGN.md`)

> **Package**: `@kairopedia/ui` (`MIT`)  
> **Site**: `https://ui.kairopedia.com`  
> **Foundation**: `@base-ui/react` (`1.9.x`) + Tailwind CSS v4 + UI SDK `data-slot` conventions

本文件是 **Kairo-UI** 与 Kairopedia 主站（`apps/web`）唯一的视觉与交互设计规范（同时面向人类设计师、前端工程师与 AI Coding Agent）。所有新增组件、主题扩展与页面落地均须遵循本文档约束。站点有哪些页面、每页放什么见 [docs/prd.md](../../docs/prd.md)。

---

## 1. Visual Philosophy（视觉哲学）

**Refined Soft-Pixel Field Guide（轻盈精装像素风）**——把「精装图鉴手册的克制优雅」作为日常内容基底，把「开罗游戏的像素触感与可爱气质」凝练在字标、图标、交互按压与浮层点缀中：

1. **90% 轻盈留白 + 10% 像素点缀**：常规信息容器（卡片、表格、输入框、元数据标签）坚持 `1px` 温润暖棕细边（`--kairo-border-hairline`）与无框暖浅底色块，彻底杜绝满屏粗黑外框造成的视觉压迫；将高对比像素描边与立体触感留给主操作按钮、浮层弹窗与极少数强调模块。
2. **微凸 2px 像素底沿，拒绝模糊弥散阴影**：默认纸卡使用纯白 `#FFFFFF` 浮于暖纸画布 `#FAF8F3` 之上，底部配 `2px` 无模糊平直像素底沿（`0 2px 0 0 rgb(68 50 28 / 0.065)`），兼顾现代图鉴的轻盈与掌机卡带的微触感；需要经典重像素游戏框时通过 `<Card variant="window">`（`pixel-frame`）显式开启。
3. **像素字点缀 + 无衬线正文**：品牌字标、栏目眉标、年份戳、按钮与语义徽章使用锁定 `400` 单字重的像素字体；正文、词条名与表单输入值坚持现代无衬线字体，确保百科与高频查表场景久看不累。
4. **干脆步进触感**：悬停抬升、按压下沉与加载动画使用 `steps(2)` / `steps(8)` 步进节奏，保留开罗风清脆爽快的交互反馈。

---

## 2. Color System & Semantic Tokens（色彩系统与语义 Token）

所有颜色定义于 [src/styles/theme.css](src/styles/theme.css)，并通过 `@theme inline` 映射为 Tailwind CSS v4 语义颜色类。

### 2.1 Surface & Hairlines（画布、纸面与三级边框）
| Token | Light | Dark | Tailwind Class | 用途 |
|---|---|---|---|---|
| `--kairo-canvas` | `#FAF8F3` | `#1A1512` | `bg-kairo-canvas` | 整站暖纸 / 暖可可画布底色 |
| `--kairo-paper` | `#FFFFFF` | `#241E19` | `bg-kairo-paper` | 默认卡片、输入框、表格与浮层表面 |
| `--kairo-surface` | `#F4EFE4` | `#2E2620` | `bg-kairo-surface` | 无框次级标签、表头、按键底色、代码片段 |
| `--kairo-surface-deep` | `#EAE1CF` | `#3A3028` | `bg-kairo-surface-deep` | 进度空轨、滑块底轨、骨架屏底色 |
| `--kairo-border-hairline` | `#E4DAC7` | `#3D332A` | `border-kairo-border-hairline` | **默认结构边框**（卡片、输入框、表格、分隔线） |
| `--kairo-border-soft` | `#CBBCA3` | `#57493C` | `border-kairo-border-soft` | 浮层边框、次级强化分割线 |
| `--kairo-border-accent` | `#E5B769` | `#C98A2E` | `border-kairo-border-accent` | 悬停态与交互激活暖琥珀细边 |
| `--kairo-ink` | `#2C2119` | `#F3EADC` | `text-kairo-ink` | 主文字色、分段选中态与显式 `pixel-frame` 外框 |
| `--kairo-ink-muted` | `#766658` | `#B1A18F` | `text-kairo-ink-muted` | 副标题、说明文本与次级图标 |
| `--kairo-on-accent` | `#2C2119` | `#2C2119` | `text-kairo-on-accent` | 高亮暖色实心底（`amber` / `sky` / `emerald`）上的恒定深可可文字色 |

### 2.2 Kairosoft Semantic Accents（主题与状态强调色）
| 语义 | 主色 Token | 浅底 Token | 深字 Token | 典型场景 |
|---|---|---|---|---|
| **Amber（主品牌 / 杰作）** | `--kairo-amber` (`#F59E0B`) | `--kairo-amber-soft` (`#FEF3C7`) | `--kairo-amber-ink` (`#451A03`) / `--kairo-amber-deep` (`#B45309`) | Primary 按钮、焦点环、`◎ 杰作` |
| **Sky（晴空 / 情报 / 新作）** | `--kairo-sky` (`#38BDF8`) | `--kairo-sky-soft` (`#E0F2FE`) | `--kairo-sky-deep` (`#0369A1`) | 信息提示、`NEW` 徽章、抽屉抬头、海洋题材 |
| **Rose（樱粉 / 收藏 / 温泉）** | `--kairo-rose` (`#FB7185`) | `--kairo-rose-soft` (`#FFE4E6`) | `--kairo-rose-deep` (`#BE123C`) | 确认弹框抬头、收藏开关、温泉题材 |
| **Emerald（草绿 / 已实测）** | `--kairo-emerald` (`#34D399`) | `--kairo-emerald-soft` (`#D1FAE5`) | `--kairo-emerald-deep` (`#047857`) | Switch 激活、成功提示、`✓ 已实测`、`○ 不错` |
| **Violet（紫罗兰 / 联名）** | `--kairo-violet` (`#A78BFA`) | `--kairo-violet-soft` (`#EDE9FE`) | `--kairo-violet-deep` (`#6D28D9`) | 联名徽章、专题模块 |
| **Danger（警示 / 危险）** | `--kairo-danger` (`#EF4444`) | `--kairo-danger-soft` (`#FEE2E2`) | `--kairo-danger-deep` (`#B91C1C`) | 删除操作、错误提示 |

### 2.3 Contrast & Pairing Rules（对比度约束）
- 亮琥珀 / 晴空 / 草绿实心按钮底（`bg-kairo-amber` / `bg-kairo-sky` / `bg-kairo-emerald`）统一搭配恒定深可可字 `text-kairo-on-accent`（`#2C2119`），**严禁配纯白字**；浅琥珀柔底（`bg-kairo-amber-soft`）搭配随主题切换的 `text-kairo-amber-ink`。
- 暗色模式通过 `html.dark` / `html[data-theme="dark"]` 激活，提供 `<ThemeToggle mode="menu" | "segmented" />` 与零闪烁首屏脚本 `KAIRO_THEME_INIT_SCRIPT`（支持 `light` / `dark` / `system` 三态持久化）。
- 常规元数据徽章（如平台标签 `iOS / Switch`、作品标签）使用 `Badge variant="default"`（无边框暖浅底），严禁给满屏次级标签套深色粗外框。

---

## 3. Surface & Elevation Grammar（表面与层级语法）

Kairo-UI 通过声明式 `@utility` 类区隔「日常轻盈层」「交互触感层」与「可选经典像素窗」：

| Utility Class | 几何与投影构造 | 适用组件 |
|---|---|---|
| `pixel-box` | `1px` `--kairo-border-hairline` + `5px` 利落小圆角 | `Avatar`、`EmptyIcon`、色卡块与内嵌小框 |
| `pixel-chip-ink` | `1px` `--kairo-border-hairline` + `4px` 圆角 + `1px` 极轻底沿 | `Badge`、`Kbd`、键盘快捷键提示芯片 |
| `pixel-window` | `1px` `--kairo-border-hairline` + `6px` 利落微圆角 + `2px` 平直暖底沿 | 默认 `Card`、`Table`、`Alert`、`AccordionItem`、`Empty`、`Fieldset` |
| `pixel-window-hover` | 在 `pixel-window` 基础上，悬停 `steps(2)` 上浮 `1px` 并亮起暖琥珀细边与底沿 | 可点击卡片、`TimelineContent` |
| `pixel-frame` | 经典真 `2px` `--kairo-ink` 阶梯切角描边 + 内斜角 + 硬投影（**按需显式开启**） | `<Card variant="window">` 特色游戏风装饰窗口 |
| `pixel-popup` | `1px` `--kairo-border-soft` + `8px` 微圆角 + 平直底沿与克制浮层抬升 | `Dialog`、`AlertDialog`、`Sheet`、`CommandDialog`、`NavigationMenuPopup`、`Popover`、`Menu`、`Select`、`Combobox`、`Toast` |
| `pixel-btn` | 立体微高光 + `2px` 底部按压沿，按下 `60ms steps(2)` 下沉 `1px` | 主操作按钮（`primary` / 语义彩色按钮） |
| `pixel-btn-subtle` | `1px` `--kairo-border-hairline` + `1px` 极轻底沿，悬停点亮琥珀细边 | 次级按钮、筛选芯片、`outline` / `secondary`、`SelectTrigger` |
| `pixel-well` | `1px` `--kairo-border-hairline` + `1px` 极轻内凹槽 | `Input`、`Textarea`、`NumberField`、`ProgressTrack`、`MeterTrack`、`SliderTrack`、`Switch`、`Checkbox`、`Radio` |
| `pixel-gauge-stripes` | `6px / 2px` 像素条纹填充纹理 | `ProgressIndicator`、`MeterIndicator`、`SliderIndicator` |
| `pixel-dither` | `4×4` 像素抖动斜纹底 | `Skeleton` 骨架屏占位纹理 |
| `pixel-dot-grid` | `18px` 步距极淡暖棕点阵 | 文档站 Hero、生成器预览等轻量装饰底纹 |
| `kairo-prose` | 基于 `--kairo-*` Token 的长文、表格、引用与代码块排版 | 攻略正文、开发日志、规范文档渲染 |
| `no-scrollbar` | 隐藏横向/纵向滚动条但保留滚动交互 | 移动端横向滑轨（年鉴卡片条、实机截图条） |

### 3.1 Layering Stack（Z-Index 层级）
- `z-10`：表格冻结的首列
- `z-20`：页内吸顶条（如生成器在手机上的预览）
- `z-30`：吸顶顶栏（Sticky Header）
- `z-50`：模态窗口（`Dialog` / `AlertDialog` / `Sheet` / `CommandDialog`）与定位浮层
- `z-60`：全局通知视口（`ToastViewport`）

### 3.2 Page Frame（主站页面框架）
- **画幅**：内容区最宽 `max-w-5xl`（1024px），左右内边距 16px，`sm` 起 24px。作品页头的主题色底带可以通栏，里面的内容仍守这个宽度。
- **顶栏**：毛玻璃吸顶，高 52px（`h-13`），`sm` 起 56px（`h-14`）。页内吸顶元素用 `top-13 sm:top-14` 贴在顶栏下面；桌面侧栏吸顶用 `md:top-20`，留出一点间距。
- **作品主题色**：作品页按 `game.accent`（`amber` / `emerald` / `rose` / `sky` / `violet`）给页头底带、眉标、统计数字、Tab 下划线和反查器的选中态换色，映射集中在 `@kairopedia/ui` 的 `ACCENT_STYLE`（[src/lib/accent.ts](src/lib/accent.ts)，由 `KAIRO_ACCENTS` 枚举作品主题色）；首页作品卡上的「◎ 组合数」徽章也用这个颜色。其余界面一律用琥珀。
- **游戏图标**：只用官方图标（App Store 应用图标，早期作品用官方精灵图），经 `GameIcon` 渲染，不拿自绘图标代替作品本身。
- **像素插图与角色精灵**：只按整数倍缩放，加 `pixel-art`（最近邻插值）；需要随屏宽换倍数时，用 `--pixel-unit` 变量控制。词条配图按 2× 显示，放不下的缩到能完整显示，每个像素仍占整数个屏幕像素；最大的图做不到，改为撑满可用空间。图鉴的卡片和表格、反查页和它的要素弹窗统一用 `CatalogImage`，宽高最多 144px，图鉴卡片因此一样宽；详情弹窗和词条页用 `pixel-fit`，有多宽就用多宽。

### 3.3 Mobile Rounded Drawers（移动端底部抽屉）
- `CommandDialog`（默认 `mobileDrawer = true`）与 `Sheet`（按需传 `mobileDrawer`）在小屏设备自动切换为基于 `rounded-drawer` 的原生手势底部抽屉，通过 `--rounded-drawer-*` Token 继承当前浅色/暗色暖纸语义。
- 为兼容 Safari 底部工具栏与 iOS 状态栏染色：抽屉关闭时强制卸载（`keepMounted: false`），并在打开期间通过 [src/lib/drawer-scroll.ts](src/lib/drawer-scroll.ts)（`pinPageUnderDrawer`）锁定页面滚动位置并计算 `--kairo-drawer-toolbar-clearance`，避免输入或虚拟键盘弹出时页面抖动或内容被底部工具栏遮挡。

---

## 4. Typography & Pixel Font Discipline（字体与单字重规范）

### 4.1 字体栈分工
| 角色 | CSS / Class | 字体栈 | 字重规则 |
|---|---|---|---|
| **像素中文/主展示** | `font-pixel` | `'Fusion Pixel 12px Proportional SC', 'Silkscreen', ui-monospace, monospace` | **严格锁定 `400`** |
| **像素英文/数字/代码标签** | `font-pixel-en` | `'Silkscreen', 'Fusion Pixel 12px Proportional SC', ui-monospace, monospace` | **严格锁定 `400`** |
| **12px 以下的中文小标签** | `font-label` | 2 倍及以上的屏幕用 `Fusion Pixel 12px Proportional SC`，其余用 `font-sans`（`--kairo-font-label`） | 像素字时锁定 `400` |
| **现代正文/输入/表格内容** | `font-sans` | `'Hanken Grotesk Variable', -apple-system, PingFang SC, Hiragino Sans GB, Noto Sans SC, Microsoft YaHei, system-ui, sans-serif`（`--kairo-font-sans`） | `400` / `500` / `600` |
| **等宽代码** | `font-mono` | `ui-monospace, SFMono-Regular, SF Mono, Menlo, monospace` | `400` |

### 4.2 零假粗体硬性约束
`Fusion Pixel 12px Proportional SC` 仅提供 `400` 单字重。全站仅导入 `Silkscreen 400` 与 `Fusion Pixel 400`，并由 `@kairopedia/ui/styles.css` 在 `@layer base` 自动锁定 `font-weight: 400; font-synthesis: none; -webkit-font-smoothing: none;`。

### 4.3 像素字最小 12px
`Fusion Pixel` 按 12px 网格绘制，缩到 10–11px 后在 1 倍屏和 125% 缩放下会糊成色块，在 2 倍及以上的屏幕上仍然清楚。能显示中文的 `font-pixel` 只用 `12px` 及以上；更小的标签用 `<Badge size="sm">`（`font-label` 11px，行高 14px：小数或奇数行高会让无衬线中文偏上）或直接用 `font-label`。`font-label` 由 `resolution` 媒体查询切换：像素比达到 2 用像素字，低于 2 用 `font-sans`，不需要脚本。只含英文和数字的 `font-pixel-en`（Silkscreen）不受此限。

### 4.4 字体加载
宿主应用在全局样式里导入 `@fontsource-variable/hanken-grotesk/wght.css`、`@fontsource/silkscreen/400.css` 与 `@fontsource/fusion-pixel-12px-proportional-sc/400.css`。中文正文不加载网络字体，直接用系统字体。

---

## 5. Motion, Iconography & SDK Architecture（动效、图标与封装规范）

- **步进动效**：按钮按下 `60ms steps(2)` 下沉 `1px`；交互卡悬停 `80ms steps(2)` 抬升 `1px`；`Spinner` 使用 `0.8s steps(8)`，`Skeleton` 使用 `1s steps(2)`。
- **像素图标与贴纸（[src/icons.tsx](src/icons.tsx)、[src/stickers.tsx](src/stickers.tsx)）**：控件图标绘制于 `16×16` 整数像素网格（`shapeRendering="crispEdges"`），统一采用 **2px 基础线宽** 与 1–2px 安全边距，包含 `PixelBookLogoIcon` 站点书本标志、24 枚基础 UI 图标（含日/月/系统主题图标）与 10 枚游戏平台像素图标（`iOS` / `Android` / `Switch` / `Switch 2` / `Steam` / `PS4` / `Xbox` / `PC` / `功能机` / `Web`，统一通过 `<PlatformIcon platform="..." tone="brand" | "current" />` 映射，默认通过 `--kairo-platform-*` CSS 变量在浅色/暗色下自动启用高辨识度平台品牌色，高亮底色按钮可切 `tone="current"` 继承文字色）；25 枚编者吐槽像素贴纸统一绘制于 `20×20` 整数像素网格（默认 `2×` 输出 `40×40`，头像比例与底线完全对齐），通过 `<EditorSticker name="..." />`（`@kairopedia/ui/stickers`）无损矢量输出；官方游戏图标通过 `GameIcon` 统一渲染为圆润微边（`rounded-xl ring-1 ring-kairo-ink/10`），不强切官方圆角（复古 `.gif` 精灵图自动启用 `object-contain pixel-art` 保留原像素比例）。页脚底纹另有 12 枚 `9×9` 装饰剪影（`PixelFooter*Icon`，书、星、心、硬币、房屋、树、掌机、皇冠、奖杯、放大镜、宝石、音符），只作平铺点缀，不拿来当控件图标；`footerPatternSvg()` 用同一套格子排出 `160×160` 的单色平铺，宿主用 CSS mask 上色。
- **焦点框**：键盘焦点统一是 2px `--kairo-amber-deep` 实线。`theme.css` 的基础层给所有 `:focus-visible` 元素兜底，组件自己的 `focus-visible:outline-*` 只用来调整 offset；只有跳转目标这类非控件（如 `<main tabindex="-1">`）才去掉焦点框。
- **链接箭头**：站内链接用 `PixelArrowRightIcon`（→）；`PixelArrowUpRightIcon`（↗）只用于在新标签页打开的站外链接，如商店页、官网和参考资料。
- **数字格式**：计数、金额和数值显示时加千分位（`53,112`），编号、ID 和年份不加（`10000`、`2025`）。
- **UI SDK 隔离**：`@kairopedia/ui`（`packages/ui/src/components`）共封装 43 组组件模块（含 `NavigationMenu`、`ThemeToggle` 等）。业务应用（`apps/web`、`apps/ui`）只从 `@kairopedia/ui` 导入组件、图标、贴纸与样式，不直接引用 `@base-ui/react` 或 `cmdk`，不另行维护第二套平行 UI 样式。

---

## 6. Do's & Don'ts（正反例速查）

| Do（推荐做法） | Don't（严禁做法） |
|---|---|
| 日常卡片与表单默认使用 `1px` `--kairo-border-hairline` 轻细边 | 给满屏普通卡片、平台标签与词条都套 `2px` 深黑框与厚阴影 |
| 常规页面直接用干净 `<Card>` + 眉标/标题建立层级 | 给每个区块都堆砌高饱和度铆钉 `CardTitleBar` 弹窗顶条 |
| 平台标签与元数据用 `Badge variant="default"`（无框暖浅底） | 用深色外框包裹每一枚小标签导致视觉过载 |
| 仅在需要突出复古游戏彩蛋时显式使用 `<Card variant="window">` | 把整个百科长文与列表变成高反差像素黑框墙 |
| 用像素字号（`12px`/`18px`/`24px`）建立层次，正文保持 `font-sans` | 给 `font-pixel` 叠加 `font-bold` 或通篇正文使用像素字 |
| 宿主应用统一只通过 `@kairopedia/ui` 构建界面 | 在主站另建一套重复的按钮、卡片或搜索弹窗组件 |
