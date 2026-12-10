# Kairo-UI (`@kairopedia/ui`)

面向开罗风格与像素风 Web 应用的 React 19 + Tailwind CSS v4 组件库（MIT 许可），底层基于 **Base UI (`@base-ui/react`)** 无头交互原语，并遵循 `data-slot` / 组合部件（UI SDK）架构规范。

- 📖 完整设计系统规范：[DESIGN.md](./DESIGN.md)
- 🌐 独立交互文档与设计系统展示站：https://ui.kairopedia.com（源码位于 `apps/ui`）

## 设计语言
- **纯正精致像素风**：2px 真阶梯切角像素描边（`pixel-box` / `pixel-window` / `pixel-btn` / `pixel-well` / `pixel-popup`），配暖羊皮纸底（`#FAF6EC`）与暖可可棕描边（`#3A261B`），拒绝刺眼纯黑边框。
- **游戏窗口质感**：内高光 + 底斜角倒角 + 硬边像素投影 + `steps(2)` 干脆按压反馈 + 16×16 整数栅格像素图标（`shapeRendering="crispEdges"`）。
- **像素字体单字重锐利**：`Fusion Pixel 12px SC` + `Silkscreen` 统一锁定 `400` 字重、关闭假粗体，正文与表单值保持无衬线高可读性。

## 已实现组件清单（39 组核心组件 + 20 枚像素图标）
- **操作与反馈**：`Button`、`Badge`、`Kbd`、`Alert`、`Spinner` / `PixelLoader`、`Skeleton`、`Empty`
- **窗口与数据展示**：`Card`（含 `CardTitleBar` 复古窗口标题栏）、`GameIcon`、`Avatar`、`Separator`、`Table`、`Timeline`、`Breadcrumb`、`Pagination`、`Progress`、`Meter`、`ScrollArea`
- **表单与选择（Base UI）**：`Label`、`Field` / `Fieldset`、`Input` / `InputGroup`、`Textarea`、`NumberField`、`Checkbox` / `CheckboxGroup`、`RadioGroup`、`Switch`、`Slider`、`Select`、`Combobox`、`Toggle` / `ToggleGroup`
- **导航、折叠与浮窗（Base UI）**：`Tabs`（`segmented` / `folder` / `underline`）、`Accordion`、`Collapsible`、`Dialog`、`AlertDialog`、`Sheet`、`Popover`、`Tooltip`、`Menu`、`Toast`、`Command` / `CommandDialog`
