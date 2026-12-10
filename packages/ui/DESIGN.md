# Kairo-UI Design System (`DESIGN.md`)

> **Package**: `@kairopedia/ui` (`MIT`)  
> **Site**: `https://ui.kairopedia.com`  
> **Foundation**: `@base-ui/react` (`1.9.x`) + Tailwind CSS v4 + UI SDK `data-slot` conventions

本文件是 **Kairo-UI** 的唯一视觉与交互设计规范（同时面向人类设计师、前端工程师与 AI Coding Agent）。所有新增组件、主题扩展与页面落地均须遵循本文档约束。

---

## 1. Visual Philosophy（视觉哲学）

**Refined Kairosoft Pixel Craft（精致暖调像素工艺）**——在纯正复古游戏窗口质感与现代信息产品的可读性之间取得精确平衡：

1. **暖调可可描边，拒绝刺眼纯黑**：灵感源自开罗游戏实机像素规范——用深可可棕 `#3A261B`（`--kairo-ink`）与暖羊皮纸底 `#FAF6EC`（`--kairo-canvas`）替代生硬的 `#000000` / `#FFFFFF` 高反差，让纯像素风依然温暖、可爱、久看不累。
2. **真 2px 阶梯切角，禁用模糊圆角**：所有像素容器与控件严格保持 `border-radius: 0`，通过四边外扩 `2px` 阴影留出精准 `2×2` 切角，确保任意分辨率下边缘都像原生像素画般利落。
3. **像素字装饰 + 无衬线正文**：装饰标题、按钮、徽章、数值与标签使用锁定 `400` 单字重的像素字体；长段正文、表单输入值与高密度表格正文坚持现代无衬线字体，确保百科与工具场景下的长期阅读舒适度。
4. **干脆步进触感，拒绝软绵动效**：所有悬停抬升、按压下沉与加载帧均使用离散 `steps(2)` / `steps(8)` 步进节奏，复刻经典掌机/主机菜单清脆的物理反馈。

---

## 2. Color System & Semantic Tokens（色彩系统与语义 Token）

所有颜色定义于 [src/styles/theme.css](src/styles/theme.css)，同时通过 `@theme inline` 映射为 Tailwind CSS v4 语义颜色类（如 `bg-kairo-paper`、`text-kairo-ink`）。

### 2.1 Surface & Ink（画布、窗口与墨色）
| Token | Hex / Value | Tailwind Class | 用途 |
|---|---|---|---|
| `--kairo-canvas` | `#FAF6EC` | `bg-kairo-canvas` | 整站暖羊皮纸画布底色 |
| `--kairo-paper` | `#FFFDF8` | `bg-kairo-paper` | 游戏窗口、卡片、输入框与浮窗主体表面 |
| `--kairo-surface` | `#F2E9D6` | `bg-kairo-surface` | 次级面板、表格表头、控件槽底、标签页托盘 |
| `--kairo-surface-deep` | `#E6D8BE` | `bg-kairo-surface-deep` | 进度槽空轨、滑块轨道、骨架屏底色 |
| `--kairo-ink` | `#3A261B` | `text-kairo-ink` | 主文字色与全站 2px 像素外框描边色 |
| `--kairo-ink-muted` | `#786250` | `text-kairo-ink-muted` | 副标题、占位符、辅助说明与次级图标 |
| `--kairo-border-soft` | `#CBB89D` | `border-kairo-border-soft` | 窗口内部分隔线与虚线（不做外框） |
| `--kairo-highlight` | `#FFFFFF` | — | 窗口与按钮左上角 2px 像素内高光 |
| `--kairo-bevel` | `#E4D5BC` | `bg-kairo-bevel` | 窗口右下角 2px 像素内斜角倒角 |
| `--kairo-shadow` | `rgb(58 38 27 / 0.22)` | — | 硬边像素投影（严禁使用高斯模糊） |

### 2.2 Kairosoft Semantic Accents（主题与状态强调色）
| 语义 | 主色 Token | 浅底 Token | 深字 Token | 典型场景 |
|---|---|---|---|---|
| **Amber（主品牌 / 杰作）** | `--kairo-amber` (`#F59E0B`) | `--kairo-amber-soft` (`#FEF3C7`) | `--kairo-amber-ink` (`#451A03`) / `--kairo-amber-deep` (`#B45309`) | Primary 按钮、焦点环、`◎ 杰作`、默认标题栏 |
| **Sky（晴空 / 情报 / 新作）** | `--kairo-sky` (`#38BDF8`) | `--kairo-sky-soft` (`#E0F2FE`) | `--kairo-sky-deep` (`#0369A1`) | 信息提示、`NEW` 徽章、抽屉标题栏、海洋主题作品 |
| **Rose（樱粉 / 收藏 / 温泉）** | `--kairo-rose` (`#FB7185`) | `--kairo-rose-soft` (`#FFE4E6`) | `--kairo-rose-deep` (`#BE123C`) | 确认弹框抬头、收藏开关、温泉主题作品 |
| **Emerald（草绿 / 已实测）** | `--kairo-emerald` (`#34D399`) | `--kairo-emerald-soft` (`#D1FAE5`) | `--kairo-emerald-deep` (`#047857`) | Switch 激活、成功提示、`✓ 已实测`、`○ 不错` |
| **Violet（紫罗兰 / 联名）** | `--kairo-violet` (`#A78BFA`) | `--kairo-violet-soft` (`#EDE9FE`) | `--kairo-violet-deep` (`#6D28D9`) | 联名徽章、专题模块标题栏 |
| **Danger（警示 / 危险）** | `--kairo-danger` (`#EF4444`) | `--kairo-danger-soft` (`#FEE2E2`) | `--kairo-danger-deep` (`#B91C1C`) | 删除操作、错误提示、负面相性 |

### 2.3 Contrast & Pairing Rules（对比度约束）
- 浅黄底（`bg-kairo-amber`）上必须使用深棕字 `text-kairo-amber-ink`（`#451A03`），**严禁在亮琥珀底上放纯白字**。
- `bg-kairo-sky` 与 `bg-kairo-emerald` 按钮使用 `text-kairo-ink` 深棕字；`bg-kairo-rose`、`bg-kairo-violet`、`bg-kairo-danger`、`bg-kairo-ink` 使用 `text-white` / `text-kairo-paper`。

---

## 3. Pixel Geometry & Elevation Grammar（像素几何与层级语法）

Kairo-UI 通过 7 个声明式 `@utility` 类构成完整的像素表面体系，所有组件不得私自手写圆角阴影：

| Utility Class | 几何构造 | 适用组件 |
|---|---|---|
| `pixel-box` | 四边 `2px` `--kairo-ink` 阶梯切角描边，无投影 | 头像、游戏图标、内嵌小块、图标格子、轮廓徽章 |
| `pixel-window` | `2px` 阶梯描边 + 左上 `2px` 白高光 + 右下 `2px` 暖倒角 + `2px 4px` 硬投影 | `Card`、`Fieldset`、`Table`、`Alert`、`AccordionItem`、`Empty` |
| `pixel-window-hover` | 在 `pixel-window` 基础上，悬停时 `steps(2)` 左上抬升 `1px` 并点亮暖琥珀投影 | 可点击卡片、`TimelineContent` |
| `pixel-popup` | 在 `pixel-window` 基础上加深 `4px 6px` 硬投影（`rgb(58 38 27 / 0.28)`） | `Dialog`、`AlertDialog`、`Sheet`、`Popover`、`Menu`、`Select`、`Combobox`、`Toast`、`CommandDialog` |
| `pixel-btn` | `2px` 阶梯描边 + 内高光/底斜角 + `0 4px` 底部投影；`:active` / `[data-pressed]` 时下沉 `translateY(2px)` 且投影收至 `0 2px` | `Button`、`SelectTrigger`、`Toggle`、`SliderThumb` |
| `pixel-well` | `2px` 阶梯描边 + 左上 `2px` 内凹暗影 + 右下 `2px` 内亮边 | `Input`、`Textarea`、`NumberFieldGroup`、`ProgressTrack`、`MeterTrack`、`SliderTrack`、`Switch`、`Checkbox`、`RadioItem`、`TabsList (segmented)` |
| `pixel-chip-ink` | `2px` 阶梯描边 + 轻盈 `0 2px` 像素底影 | `Badge`、`Kbd`、`TooltipPopup` |

### 3.1 Layering Stack（Z-Index 层级）
- `z-30`：吸顶顶栏（Sticky Header）
- `z-50`：模态窗口（`Dialog` / `AlertDialog` / `Sheet` / `CommandDialog`）与定位浮层（`Select` / `Combobox` / `Menu` / `Popover` / `Tooltip`）
- `z-60`：全局通知视口（`ToastViewport`，保证模态窗口打开时通知依然清晰置顶）

---

## 4. Typography & Pixel Font Discipline（字体与单字重规范）

### 4.1 字体栈分工
| 角色 | CSS / Class | 字体栈 | 字重规则 |
|---|---|---|---|
| **像素中文/主展示** | `font-pixel` | `'Fusion Pixel 12px Proportional SC', 'Silkscreen', ui-monospace, monospace` | **严格锁定 `400`** |
| **像素英文/数字/代码标签** | `font-pixel-en` | `'Silkscreen', 'Fusion Pixel 12px Proportional SC', ui-monospace, monospace` | **严格锁定 `400`** |
| **现代正文/输入/表格内容** | `font-sans` | `'Hanken Grotesk', PingFang SC, Hiragino Sans GB, Noto Sans SC, system-ui, sans-serif` | `400` / `500` / `600` |
| **等宽代码** | `font-mono` | `ui-monospace, SFMono-Regular, SF Mono, Menlo, monospace` | `400` |

### 4.2 零假粗体硬性约束
`Fusion Pixel 12px Proportional SC` 仅提供 `400` 单字重。为了杜绝中英文混排时出现粗细不均或浏览器合成假粗体发虚：
1. 宿主应用仅导入 `@fontsource/fusion-pixel-12px-proportional-sc/400.css` 与 `@fontsource/silkscreen/400.css`（**禁止导入 `silkscreen/700.css`**）。
2. 全局基础层强制：
   ```css
   :is(.font-pixel, .font-pixel-en) {
   	font-weight: 400;
   	font-synthesis: none;
   	-webkit-font-smoothing: none;
   	-moz-osx-font-smoothing: auto;
   }
   ```
3. 视觉层级一律通过像素友好字号拉开：`12px`（标签/按钮/表头）、`14px`（窗口标题）、`18px`（区块标题）、`24px`（页面主标题）。

---

## 5. Motion & Tactile Physics（步进动效规范）

- **悬停与按压**：`60ms–80ms steps(2)`，按钮按下位移 `translateY(2px)`，交互窗口悬停抬升 `translate(-1px, -1px)`。
- **加载指示**：
  - `Spinner`：`animate-kairo-spin`（`0.8s steps(8) infinite`）
  - `Skeleton` / 光标：`animate-kairo-blink`（`1s steps(2) infinite`）
- **进度与数值条**：`pixel-gauge-stripes` 叠加 `8px` 步距竖向分割纹，呈现经典游戏 HP/EXP 格状槽效果。
- **禁止**：不对像素卡片与按钮使用长时弹性缩放（`spring` / `bounce`）或大半径模糊阴影。

---

## 6. Iconography & Pixel Art Rules（图标与插画规范）

- **UI 图标（[src/icons.tsx](src/icons.tsx)）**：全部绘制在 `16×16` 整数像素网格内，强制 `shapeRendering="crispEdges"`、`fill="currentColor"`，笔画遵循 `2px` 基准厚度。
- **位图像素插画**：始终添加 `pixel-art`（`image-rendering: pixelated; image-rendering: crisp-edges;`）并以原生整数倍尺寸展示。
- **第三方作品图标**：通过 `GameIcon` 组件统一套用 `pixel-box` 阶梯像素框，不混用圆角阴影风格。

---

## 7. Component SDK Architecture（组件封装规范）

Kairo-UI 底层由 **`@base-ui/react`** 承担 WAI-ARIA、焦点管理、键盘导航与 Portal 定位，上层按 **UI SDK 规范** 封装为独立可发布包 `@kairopedia/ui`：

1. **封装隔离**：业务应用（如 `apps/web`、`apps/ui`）只从 `@kairopedia/ui` 导入组件与样式，不直接引用 `@base-ui/react`，保障未来迁移原语或独立发包时的零耦合。
2. **统一 `data-slot` 契约**：每个组件根节点与子部件必须显式标注 `data-slot="<part-name>"`（如 `data-slot="button"`、`data-slot="card-titlebar"`、`data-slot="select-popup"`），辅以 `data-variant` / `data-size` / `data-tone` 供样式覆写与自动化测试定位。
3. **无障碍与键盘默认完整**：
   - 所有交互元素具备清晰可见的 `:focus-visible` 琥珀像素焦点框（`outline-2 outline-kairo-amber-deep`）。
   - `Dialog` / `AlertDialog` / `Sheet` / `Menu` / `Select` / `Combobox` / `Tabs` / `Accordion` 完整支持方向键、`Enter`、`Space` 与 `Escape`。

---

## 8. Do's & Don'ts（正反例速查）

| Do（推荐做法） | Don't（严禁做法） |
|---|---|
| 使用 `--kairo-ink` (`#3A261B`) 做像素边框与主墨色 | 使用纯黑 `#000000` 或冷灰 `#94a3b8` 做像素边框 |
| 复用 `pixel-window` / `pixel-btn` / `pixel-well` 阶梯切角类 | 给像素组件混加 `rounded-xl` 或高斯模糊 `shadow-lg` |
| 用字号（`12px` / `18px` / `24px`）区分像素文字层级 | 给 `font-pixel` / `font-pixel-en` 叠加 `font-bold` |
| 在 `CardTitleBar` 搭配语义色并确保高对比文字 | 在浅琥珀 `bg-kairo-amber` 上写白色文字 |
| 正文段落与输入框值使用 `font-sans` 保证可读性 | 把整篇长文攻略或表格密文全部写成像素字体 |
| 宿主通过 `@import '@kairopedia/ui/styles.css'` 引入主题 | 在业务代码中直接导入 `@base-ui/react` 绕过 Kairo-UI |
