# Kairo-UI (`@kairopedia/ui`)

面向开罗风格与像素风 Web 应用的 React 19 + Tailwind CSS v4 组件库（MIT 许可），底层基于 **Base UI (`@base-ui/react`)** 无头交互原语，并遵循 `data-slot` / 组合部件（UI SDK）架构规范。

- 📖 完整设计系统规范：[DESIGN.md](./DESIGN.md)
- 🌐 独立交互文档与设计系统展示站：https://ui.kairopedia.com（源码位于 `apps/ui`）

## 设计语言
- **90% 暖纸轻盈留白 + 10% 像素触感点缀**：默认精装纸卡（`pixel-window`）采用 1px 温润暖棕细边（`#E4DAC7`）+ 2px 平直底沿，仅在需要游戏窗仪式感时按需开启真 2px 阶梯切角像素窗（`<Card variant="window">` / `pixel-frame`）。
- **像素交互触感**：主操作按钮采用 `steps(2)` 干脆按压反馈，配合 16×16 整数栅格像素图标（`shapeRendering="crispEdges"`）与游戏平台像素图标集（`PlatformIcon`）。
- **像素字体单字重锐利**：`Fusion Pixel 12px SC` + `Silkscreen` 统一锁定 `400` 字重、关闭假粗体，正文与表单值保持无衬线高可读性。

## 已实现组件清单（39 组核心组件 + 21 枚 UI 图标 + 10 枚平台图标）
- **操作与反馈**：`Button`、`Badge`、`Kbd`、`Alert`、`Spinner` / `PixelLoader`、`Skeleton`、`Empty`
- **窗口与数据展示**：`Card`（含 `CardTitleBar` 复古窗口标题栏）、`GameIcon`、`Avatar`、`Separator`、`Table`、`Timeline`、`Breadcrumb`、`Pagination`、`Progress`、`Meter`、`ScrollArea`
- **表单与选择（Base UI）**：`Label`、`Field` / `Fieldset`、`Input` / `InputGroup`、`Textarea`、`NumberField`、`Checkbox` / `CheckboxGroup`、`RadioGroup`、`Switch`、`Slider`、`Select`、`Combobox`、`Toggle` / `ToggleGroup`
- **导航、折叠与浮窗（Base UI）**：`Tabs`（`segmented` / `folder` / `underline`）、`Accordion`、`Collapsible`、`Dialog`、`AlertDialog`、`Sheet`、`Popover`、`Tooltip`、`Menu`、`Toast`、`Command` / `CommandDialog`
- **像素图标集**：21 枚基础 UI 图标 + 10 枚游戏平台像素图标（`iOS` / `Android` / `Switch` / `Switch 2` / `Steam` / `PS4` / `Xbox` / `PC` / `日区功能机` / `Web`）与统一 `<PlatformIcon platform="..." />` 映射组件
