# Dalamud WebView UI 风格规范

[English](UI-STYLE.md) | 简体中文

基于 `@dalamud-dr/ui` 与 `@dalamud-dr/webview` 构建 DX11 加速 WebView 浮窗的设计与结构规范。

```text
ui-style
|-- shell     -> chrome / layout / sizing
|-- materials -> hierarchy / backdrop / motion
|-- controls  -> primitives / interaction / theme / i18n
`-- runtime   -> bridge / lifecycle / assets / storage
```

---

## `shell`

### `shell.chrome`
- `shell.chrome.three-zone`：独立浮窗默认采用三段式外壳：Header（拖拽栏 + 标题 + 动作 + 折叠/关闭）、Body（12/24 栏网格）
  和 Footer（状态信息 + 右下角缩放手柄）；仅在需要极简结构时通过 `showFooter={false}` 隐藏底部栏。
- `shell.chrome.header-overflow`：次要操作胶囊和筛选开关通过 `headerOverflow` 在小于 `md` 或 `lg` 断点时收纳入
  可折叠抽屉，禁止让 Header 换行堆叠。
- `shell.chrome.no-host-clutter`：Header 徽章与 Footer 胶囊只展示与当前窗口直接相关的状态，禁止在窗口框架中加入
  无关的宿主跳转、构建时间戳或冗余底层版本号文案。

### `shell.layout`
- `shell.layout.grid-12-24`：Body 使用 `@container` CSS Grid 布局，常规界面使用 12 栏，高密度面板和双栏检视器使用
  24 栏（`gridCols={24}`）；卡片内部多列卡片网格同样统一采用 `grid-cols-12` + `col-span-*`。
- `shell.layout.autospace`：正文根容器启用 `text-autospace: normal;` 自动为中英文混排插入光学间距；代码堆栈与
  `.font-mono` 数据表格使用 `text-autospace: no-autospace;` 保持列对齐。
- `shell.layout.no-bleed-scroll`：页面根节点（`html`、`body`、`#root`）必须保持透明与 `overflow: hidden`。
  需要滚动的列表或正文必须在设置了 `min-h-0` 的单张 `<Surface>` 内部滚动，禁止滚动外层网格容器，
  确保 DX11 背景材质严格裁剪在 Header 与 Footer 之间而不穿模溢出。
- `shell.layout.scroll-fade`：使用 `<ScrollArea>` 包裹纵向滚动列表与内容面板，通过动态顶部/底部渐隐遮罩提示存在
  裁剪溢出，避免列表内容在容器边缘生硬切断。
- `shell.layout.breakpoints`：统一使用 `@dalamud-dr/ui/styles.css` 定义的浮窗断点：`xs: 360px`、`sm: 480px`、
  `md: 640px`、`lg: 800px`、`xl: 1024px`。

### `shell.sizing`
- `shell.sizing.presets-and-memory`：优先使用 `WebWindowSizes` 预设尺寸（`Sm` `480x400`、`Md` `640x460`、`Lg`
  `840x520`）或显式 `SizeConstraints`（`MinimumSize` / `MaximumSize`），并对常驻工具窗启用 `RememberLayout = true`。

---

## `materials`

### `materials.hierarchy`
- `materials.hierarchy.chrome-vs-content`：按视觉层级分配 DX11 背景材质：
  - `acrylic`（`blur=3.2`, `noise=0.12`）：窗口外框、Header、侧边导航托盘与工具栏。
  - `glass`：核心展示卡片、交互式画布以及游戏画面上方的主内容区。
  - `gaussian`（`blur=3.6`）：日志框、只读数据检视器与 Footer（无噪点纹理）。
  - `solid`：在复杂游戏背景下必须保持高对比度的浅色或阅读型卡片。
  - `passthrough`：显式点击穿透开窗（`data-dalamud-passthrough`），包括窗口折叠状态，将点击与视角拖拽直接透传给游戏。

### `materials.backdrop`
- `materials.backdrop.transparent-root`：禁止绘制不透明整页背景；所有透明与模糊区域都应通过 `<Surface>`
  （`data-dalamud-material`）向宿主声明。
- `materials.backdrop.sync-regions`：在布局动效（`onAnimationStart`、`onUpdate`、`onAnimationComplete`）和滚动事件上
  调用 `syncDalamudRegions()`（`window.dalamud?.refreshRegions?.()`），确保 DX11 模糊矩形逐帧紧贴 DOM 边界。

### `materials.motion`
- `materials.motion.presets`：统一使用 `@dalamud-dr/ui/motion` 导出的动效常量：`SPRING_SNAPPY`、`SPRING_FOLD`、
  `EASE_FOLD_EXIT`、`SPRING_GENTLE`、`STAGGER_CONTAINER` 与 `STAGGER_ITEM`，保证折叠、展开与卡片入场顺滑不卡顿。
- `materials.motion.tooltip-chrome`：浮层提示与 Tooltip 必须具备明确的内边距、圆角边框、与背景区分的对比度以及进出场动效。

---

## `controls`

### `controls.primitives`
- `controls.primitives.shared-ui`：统一使用 `@dalamud-dr/ui` 导出的基础组件（`WindowShell`、`Surface`、`Badge`、
  `Button`、`Input`、`Slider`、`Switch`、`SegmentedControl`、`Select`、`Popover`、`ColorPicker`）与 `--ui-*` 语义令牌，
  禁止保留原生 HTML `<select>` 或零散自定义控件。
- `controls.primitives.liquid-glass-active`：底槽保持克制的常规半透材质，仅在可滑动的活动滑块/选中胶囊（`Switch`、
  `SegmentedControl`）上使用 Liquid Glass 质感与弹簧动效。
- `controls.primitives.sibling-parity`：以组件/DOM 树视角约束同级节点：同一类平级控件（按钮、筛选胶囊、菜单项、
  遥测文本）必须保持一致的字号、内边距、高度与图标策略（要么统一带图标，要么全无）；展开的浮层与卡片应继承父级控件尺
  度而非自动缩小一级。互斥的 N 选 1 切换统一使用 `<SegmentedControl>`，独立多选筛选胶囊仅通过填充与对比度表达激活态，
  禁止在激活时临时插入对勾符号导致同级元素错位。
- `controls.primitives.single-state-signal`：遵循奥卡姆剃刀原则，每个条目只用一种明确控件表达同一状态（例如右侧
  已有开关 `Switch` 时不再于左侧叠加红绿状态圆点），徽章与控件已自明语义时不堆砌辅助说明文字。
- `controls.primitives.skeleton-loading`：首屏预加载与桥接数据水合阶段优先渲染贴合最终布局几何结构的 `<Skeleton>`
  骨架占位，替代纯文本“Loading...”或空白容器导致的布局突跳。

### `controls.theme`
- `controls.theme.css-tokens-first`：界面组件消费统一的 `--ui-*` CSS 主题令牌（`--ui-accent`、`--ui-surface-acrylic`、
  `--ui-surface-gaussian`、`--ui-text`、`--ui-border`、`--ui-radius-shell`），由宿主权威下发并投影至经典 ImGui。
- `controls.theme.plugin-opt-out`：宿主以低优先级 `<style>` 注入全局主题；插件可通过 C# 侧 `FollowGlobalTheme = false`
  或前端 `data-dalamud-theme-scope="isolated"` / 局部覆写 `--ui-*` 自由脱离全局皮肤。

### `controls.interaction`
- `controls.interaction.hit-testing`：拖拽栏或穿透区域内的可点击控件必须标记 `data-dalamud-interactive=""`，拖拽条使用
  `data-dalamud-drag=""`，拖拽区内的非拖拽元素使用 `data-dalamud-no-drag=""`，右下角缩放柄使用 `data-dalamud-resize="se"`。
- `controls.interaction.compact-capsules`：实时指标与状态标记使用紧凑胶囊 `Badge`；除非启用 `keepFooterRightOnCompact`，
  `footerRight` 会在窄窗口下自动隐藏以防止底部栏拥挤。

### `controls.i18n`
- `controls.i18n.decoupled-labels`：公共外壳和基础组件通过 `WindowShellLabels` 等可选属性接收本地化文案并提供英文默认值，
  将多语言字典完全保留在各自插件内部。

---

## `runtime`

### `runtime.bridge`
- `runtime.bridge.channel-choice`：宿主与前端通信全部收口到 `IWebWindow.Bridge`：
  - `Bridge.RegisterCommand` / `invoke`：用户触发的命令 RPC 与结构化错误返回。
  - `Bridge.Emit` / `listen`：无状态单次事件广播与日志通知。
  - `Bridge.SetState` / `useDalamudChannel`：低频响应式 JSON 状态快照，支持首屏自动水合。
  - `Bridge.PublishStream` / `channel(..., { transport: 'stream' })`：高频二进制共享内存流（3D 实体、实时遥测）。

### `runtime.lifecycle`
- `runtime.lifecycle.pause-when-hidden`：在 C# 侧订阅 `IWebWindow.VisibilityChanged` / `FocusChanged`（或在 React 中使用
  `useDalamudWindowVisibility()` / `useDalamudWindowFocus()`），在窗口不可见时自动静音（`IsAudioMuted = !visible`）、
  暂停高频推流并停止 3D/Canvas 渲染循环。

### `runtime.assets`
- `runtime.assets.virtual-resources`：通过 `win.RegisterResourceHandler(...)` 配合 `resourceUrl(...)` 动态提供 Lumina
  图标与生成图像，禁止向磁盘写入临时图片缓存供 WebView 读取。

### `runtime.storage`
- `runtime.storage.no-local-storage`：每个 Dalamud 进程会把 CEF 缓存隔离在 `cefCache/instances/pid_<PID>/`，并在重启后
  清理已退出进程的缓存目录。禁止使用浏览器 `localStorage` 或 `IndexedDB` 持久化配置或状态，所有耐久数据均须通过 `IWebWindow.Bridge` 写回 C# 宿主配置。

---

## 快速索引

| 域 | 规则组 | `@dalamud-dr/ui` 导出 | 参考示例视图 |
| :--- | :--- | :--- | :--- |
| `shell` | `chrome`, `layout` | `WindowShell`, `ScrollArea`, `DEFAULT_WINDOW_SHELL_LABELS`, `dalamud-ui.css`, `cn` | [HubView.tsx](examples/WebViewExample/UI/src/views/HubView.tsx), [ChromeView.tsx](examples/WebViewExample/UI/src/views/ChromeView.tsx) |
| `materials` | `hierarchy`, `backdrop`, `motion` | `Surface`, `SPRING_*`, `EASE_FOLD_EXIT`, `STAGGER_*`, `syncDalamudRegions` | [MaterialsView.tsx](examples/WebViewExample/UI/src/views/MaterialsView.tsx) |
| `controls` | `primitives`, `interaction`, `theme`, `i18n` | `Badge`, `Button`, `InlineCode`, `Input`, `Skeleton`, `Slider`, `Switch`, `SegmentedControl`, `Select`, `Popover`, `ColorPicker`, `--ui-blur-scale` | [GameView.tsx](examples/WebViewExample/UI/src/views/GameView.tsx) |
| `runtime` | `bridge`, `lifecycle`, `assets`, `storage` | `@dalamud-dr/webview` (`Bridge`, hooks, `resourceUrl`) | [BridgeView.tsx](examples/WebViewExample/UI/src/views/BridgeView.tsx), [Sandbox3DView.tsx](examples/WebViewExample/UI/src/views/Sandbox3DView.tsx) |
