# Dalamud WebView UI 风格规范

[English](UI-STYLE.md) | 简体中文

基于 `@dalamud-dr/ui` 与 `@dalamud-dr/webview` 构建 DX11 加速 WebView 浮窗的设计原理与工程规范。

```text
ui-style
|-- foundations -> similarity / hierarchy / anatomy / clarity
|-- shell       -> chrome / layout / sizing
|-- materials   -> hierarchy / backdrop / motion
|-- controls    -> primitives / interaction / theme / i18n
`-- runtime     -> bridge / lifecycle / assets / storage
```

---

## `foundations`

以四项标准设计原则统领所有界面与组件树决策：

- `foundations.similarity`（**格式塔相似律与组件树同级一致**）：DOM/组件树中同一类别的平级节点（按钮、筛选胶囊、菜单项、
  遥测标签）必须保持一致的尺寸、字号、内边距与图标策略（要么全部带前导图标，要么全部纯文字）。
- `foundations.hierarchy`（**Apple HIG 层级继承与空间菜单**）：弹出层与子卡片在 Z 轴上延续父级界面，统一继承父级的
  `text-xs` 控件尺度而不能缩小一级；级联子菜单遵循桌面端悬浮意图（支持斜向移动容差，移入同级其它项时立即收起）；
  Liquid Glass 光学质感集中应用于可滑动/可切换的活动交互控件，而非铺满大面积静止面板。
- `foundations.anatomy`（**Material Design 3 组件解剖与插槽契约**）：复合原语（`Table`、`ScrollArea`、`SegmentedControl`、
  `TogglePill`、`Skeleton`、`InlineCode`）由组件自身完整持有圆角裁剪、遮罩、吸顶底衬与分割线契约，不在业务层手搓壳样式；
  中英混排时中文标题使用 `font-sans` 与 `font-mono tabular-nums` 垂直居中对齐（`--font-mono` 同时内置 `Microsoft YaHei UI` 回退）。
- `foundations.clarity`（**奥卡姆剃刀与单信号原则**）：同一条记录的同一个状态只保留一种清晰控件（右侧有 `Switch` 时不再于
  左侧叠放状态圆点）；多选激活仅靠填充与对比度表达，不额外塞入对勾符号挤动相邻按钮；徽章和控件已自明语义时不写多余说明文字。

### 控件选型矩阵

| 交互语义 | 标准原语 | 结构约束 |
| :--- | :--- | :--- |
| 二元 ON/OFF 开关 | `Switch` | 滑块采用 Liquid Glass 按压弹性形变；同行禁止叠放状态圆点 |
| 互斥 N 选 1（`<= 6` 项） | `SegmentedControl` | 空间允许时保持单行平滑切换；可选配数值 `badge` |
| 互斥 N 选 1（`> 6` 项或需分组） | `Select` | 分组页签在 `Popover` 顶部以单行 `SegmentedControl` 呈现 |
| 独立多选筛选开关 | `TogglePill` | 纯靠 Liquid Glass 蓝/透明对比态区分（`aria-pressed`），不插入 `✓` 图标 |
| 连续数值范围调节 | `Slider` | 拖动时用 `onValueChange` 预览，松手或键盘步进由 `onValueCommit` 提交重操作 |
| 吸顶表头数据表格 | `Table` | 自带外层圆角隔离裁剪、`border-separate`、不透明 `--ui-surface-table-header` 与滚动条顶角底衬 |
| 纵向可滚动列表与面板 | `ScrollArea` | 自动检测上下溢出并注入渐隐 `maskImage` |
| 首屏预加载与桥接水合占位 | `Skeleton` | 贴合最终卡片/行布局的骨架占位，替代纯文本“Loading...”和突跳 |
| 行内指令与路径展示 | `InlineCode` | 等宽带边框内联代码胶囊 |

---

## `shell`

### `shell.chrome`
- `shell.chrome.three-zone`：独立浮窗默认采用三段式外壳：Header（拖拽栏 + 标题 + 动作 + 折叠/关闭）、Body（12/24 栏网格）
  和 Footer（状态信息 + 右下角缩放手柄）；仅在需要极简结构时通过 `showFooter={false}` 隐藏底部栏。
- `shell.chrome.header-overflow`：次要操作胶囊和筛选开关通过 `headerOverflow` 在小于 `md` 或 `lg` 断点时收纳入可折叠抽屉，
  禁止让 Header 换行堆叠。
- `shell.chrome.no-host-clutter`：Header 徽章与 Footer 胶囊只展示与当前窗口直接相关的状态，禁止加入无关的宿主跳转或
  冗余构建信息。

### `shell.layout`
- `shell.layout.grid-12-24`：Body 使用 `@container` CSS Grid 布局，常规界面使用 12 栏，高密度面板和双栏检视器使用 24 栏
  （`gridCols={24}`）；卡片内部多列网格同样统一采用 `grid-cols-12` + `col-span-*`。
- `shell.layout.autospace`：正文根容器启用 `text-autospace: normal;` 自动为中英文混排插入光学间距；代码与 `.font-mono` 表格
  使用 `text-autospace: no-autospace;` 保持列对齐。
- `shell.layout.no-bleed-scroll`：页面根节点（`html`、`body`、`#root`）必须保持透明与 `overflow: hidden`。
  可滚动区域应放置在带 `min-h-0` 的 `<Surface>` 内部并使用 `<ScrollArea>`（或 `<Table>`），
  防止 DX11 背景模糊穿透 Header/Footer。
- `shell.layout.breakpoints`：统一使用 `dalamud-ui.css` 定义的浮窗断点：`xs: 360px`、`sm: 480px`、`md: 640px`、
  `lg: 800px`、`xl: 1024px`。

### `shell.sizing`
- `shell.sizing.presets-and-memory`：优先使用 `WebWindowSizes` 预设尺寸（`Sm` `480x400`、`Md` `640x460`、`Lg` `840x520`）或
  显式 `SizeConstraints`（`MinimumSize` / `MaximumSize`），并对常驻工具窗启用 `RememberLayout = true`。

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
- `materials.backdrop.sync-regions`：在布局动效（`onAnimationStart`、`onUpdate`、`onAnimationComplete`）和滚动切换上调用
  `syncDalamudRegions()`（`window.dalamud?.refreshRegions?.()`），确保 DX11 模糊矩形逐帧紧贴 DOM 边界。

### `materials.motion`
- `materials.motion.presets`：统一使用 `@dalamud-dr/ui/motion` 导出的动效常量：`SPRING_SNAPPY`、`SPRING_FOLD`、
  `EASE_FOLD_EXIT`、`SPRING_GENTLE`、`STAGGER_CONTAINER` 与 `STAGGER_ITEM`。
- `materials.motion.tooltip-chrome`：浮层提示与 Tooltip 必须具备明确的内边距、圆角边框、高对比度浮层背景
  （`--ui-surface-popover`）以及进出场动效。

---

## `controls`

### `controls.primitives`
- `controls.primitives.shared-ui`：全部界面依据 `foundations.*` 与控件选型矩阵使用 `@dalamud-dr/ui` 导出组件与 `--ui-*` 语义
  令牌组装，禁止在业务页面保留原生 HTML `<select>` 或零散内联按钮样式。

### `controls.theme`
- `controls.theme.css-tokens-first`：界面消费统一的 `--ui-*` CSS 主题令牌，由宿主下发并同步至经典 ImGui。
- `controls.theme.plugin-opt-out`：插件可通过 C# 侧 `FollowGlobalTheme = false` 或前端 `data-dalamud-theme-scope="isolated"`
  局部覆写 `--ui-*` 自由脱离全局主题。

### `controls.interaction`
- `controls.interaction.hit-testing`：拖拽栏或穿透区域内的可点击控件标记 `data-dalamud-interactive=""`，拖拽条使用
  `data-dalamud-drag=""`，拖拽区内的非拖拽元素使用 `data-dalamud-no-drag=""`，右下角缩放柄使用 `data-dalamud-resize="se"`。
- `controls.interaction.compact-capsules`：实时指标与状态标记使用紧凑胶囊 `Badge`；除非启用 `keepFooterRightOnCompact`，
  `footerRight` 会在窄窗口下自动隐藏。

### `controls.i18n`
- `controls.i18n.decoupled-labels`：公共外壳和基础组件通过 `WindowShellLabels` 等属性接收本地化文案并提供英文默认值，将多语
  言字典完全保留在各自插件内部。

---

## `runtime`

### `runtime.bridge`
- `runtime.bridge.channel-choice`：宿主与前端通信收口到 `IWebWindow.Bridge`：
  - `Bridge.RegisterCommand` / `invoke`：命令 RPC 与结构化返回。
  - `Bridge.Emit` / `listen`：无状态单次事件广播与日志通知。
  - `Bridge.SetState` / `useDalamudChannel`：低频响应式 JSON 状态快照，支持首屏自动水合。
  - `Bridge.PublishStream` / `channel(..., { transport: 'stream' })`：高频二进制共享内存流（3D 实体、实时遥测）。

### `runtime.lifecycle`
- `runtime.lifecycle.open-hidden-gc`：以 `IsOpen` 作为可回收生命周期边界，以 `IsHidden` 作为开发者控制的后台热驻留开关：
  - `IsOpen = true && IsHidden = false`：正常窗口（`IsVisible` 额外叠加过场、GPose 与隐藏 UI 状态）。
  - `IsOpen = true && IsHidden = true`：后台热驻留（暂停离屏绘制、CPU 归零且豁免闲置 GC）。
  - `IsOpen = false`：未打开前保持 `Dormant`；关窗满 30s 自动回收 CEF 表面（`IsDormant = true`），全部窗口归零满 30s
    自动关闭 `CEFHost`。
    可调用 `IWebWindow.ReclaimSurface()` 或 `IWebViewProvider.CollectIdleSurfaces(true)` 立即执行回收。
- `runtime.lifecycle.pause-when-hidden`：订阅 `IWebWindow.VisibilityChanged` / `FocusChanged`（或 React 钩子
  `useDalamudWindowVisibility()` / `useDalamudWindowFocus()`），在窗口不可见时自动静音并暂停高频推流与渲染循环。

### `runtime.assets`
- `runtime.assets.virtual-resources`：通过 `win.RegisterResourceHandler(...)` 配合 `resourceUrl(...)` 动态提供 Lumina 图标与
  生成图像，禁止向磁盘写入临时图片缓存。

### `runtime.storage`
- `runtime.storage.no-local-storage`：每个 Dalamud 进程将 CEF 缓存隔离在 `cefCache/instances/pid_<PID>/`，
  重启后清理已退出进程的目录。
  禁止使用浏览器 `localStorage` / `IndexedDB` 持久化配置，所有状态均须经 `IWebWindow.Bridge` 写回 C# 宿主。

---

## 快速索引

| 域 | 规则组 | `@dalamud-dr/ui` 导出 | 参考示例视图 |
| :--- | :--- | :--- | :--- |
| `foundations` | `similarity`, `hierarchy`, `anatomy`, `clarity` | `Switch`, `SegmentedControl`, `TogglePill`, `Select`, `Table`, `ScrollArea`, `Skeleton`, `InlineCode` | [GameView.tsx](examples/WebViewExample/UI/src/views/GameView.tsx) |
| `shell` | `chrome`, `layout`, `sizing` | `WindowShell`, `DEFAULT_WINDOW_SHELL_LABELS`, `@dalamud-dr/ui/styles.css`, `cn` | [HubView.tsx](examples/WebViewExample/UI/src/views/HubView.tsx), [ChromeView.tsx](examples/WebViewExample/UI/src/views/ChromeView.tsx) |
| `materials` | `hierarchy`, `backdrop`, `motion` | `Surface`, `SPRING_*`, `EASE_FOLD_EXIT`, `STAGGER_*`, `syncDalamudRegions` | [MaterialsView.tsx](examples/WebViewExample/UI/src/views/MaterialsView.tsx) |
| `controls` | `primitives`, `interaction`, `theme`, `i18n` | `Badge`, `Button`, `Input`, `Slider`, `Popover`, `ColorPicker`, `Tooltip`, `Textarea`, `Separator`, `--ui-blur-scale` | [GameView.tsx](examples/WebViewExample/UI/src/views/GameView.tsx) |
| `runtime` | `bridge`, `lifecycle`, `assets`, `storage` | `@dalamud-dr/webview` (`Bridge`, hooks, `resourceUrl`) | [BridgeView.tsx](examples/WebViewExample/UI/src/views/BridgeView.tsx), [Sandbox3DView.tsx](examples/WebViewExample/UI/src/views/Sandbox3DView.tsx) |
