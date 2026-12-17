# Dalamud WebView UI Style Specification

English | [简体中文](UI-STYLE.zh-CN.md)

Design foundations and architectural conventions for building DX11-accelerated WebView overlays with
`@dalamud-dr/ui` and `@dalamud-dr/webview`.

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

Four structural principles govern every layout and component decision:

- `foundations.similarity` (**Gestalt Law of Similarity & Component-Tree Parity**): Sibling nodes of the same kind
  (action buttons, filter chips, menu items, telemetry spans) share identical scale, typography, padding, and icon
  policy (either all carry leading icons or none do).
- `foundations.hierarchy` (**Apple HIG Hierarchy, Scale Inheritance & Spatial Menus**): Popovers, dropdowns, and child
  cards continue their parent's Z-axis layer and inherit parent `text-xs` control sizing rather than shrinking one
  tier; cascading submenus follow desktop hover-intent with diagonal pointer tolerance and immediate dismissal when
  hovering sibling items; Liquid Glass optics live on active interactive controls rather than static panels.
- `foundations.anatomy` (**Material Design 3 Component Anatomy & Slot Contracts**): Composite primitives (`Table`,
  `ScrollArea`, `SegmentedControl`, `TogglePill`, `Skeleton`, `InlineCode`) own their full clipping, backdrop, divider,
  and scroll-fade contracts rather than ad-hoc wrapper styling; CJK labels use `font-sans` vertically centered with
  `font-mono tabular-nums` figures (`Microsoft YaHei UI` fallback is also declared in `--font-mono`).
- `foundations.clarity` (**Occam's Razor & Single-State Signal**): Encode each state once per item (never pair a
  redundant status dot beside a `Switch`); avoid injecting extra checkmark symbols inside active toggle pills that shift
  sibling widths; omit helper prose whenever badges and controls already communicate state.

### Control Selection Matrix

| Intent | Primitive | Interaction Rule |
| :--- | :--- | :--- |
| Binary ON/OFF | `Switch` | Liquid Glass press stretch; no duplicate dot on same row |
| 1-of-N (`<= 6` options) | `SegmentedControl` | Single-row sliding lens when space allows; optional `badge` |
| 1-of-N (`> 6` or grouped) | `Select` | Group tabs render as single-line `SegmentedControl` in `Popover` |
| Multi-select filter toggles | `TogglePill` | State conveyed via fill/contrast (`aria-pressed`), zero checkmarks |
| Continuous numeric range | `Slider` | Live preview via `onValueChange`; commit via `onValueCommit` |
| Sticky-header table data | `Table` | Rounded clipping, `border-separate`, opaque header + corner fill |
| Scrollable lists and panes | `ScrollArea` | Dynamic top/bottom `maskImage` fade hints on overflow |
| Preload and hydration | `Skeleton` | Geometric placeholders; no bare "Loading..." text |
| Inline slash commands | `InlineCode` | Monospace bordered capsule matching input depth |

---

## `shell`

### `shell.chrome`
- `shell.chrome.three-zone`: Every standalone overlay window uses Header (drag handle + title + actions + fold/close),
  Body (12/24 grid), and Footer (status/telemetry + SE resize handle), with optional compact body-only mode when
  `showFooter={false}`.
- `shell.chrome.header-overflow`: Secondary header pills and filters collapse behind a responsive overflow toggle
  (`md` or `lg`) via `headerOverflow` instead of wrapping the header onto multiple lines.
- `shell.chrome.no-host-clutter`: Keep header badges and footer capsules strictly scoped to the window itself;
  never display unrelated host shortcuts, build timestamps, or raw API version strings in window chrome.

### `shell.layout`
- `shell.layout.grid-12-24`: Body uses an `@container` CSS grid with 12 columns (default) for simple views or 24
  columns (`gridCols={24}`) for dense dashboards and multi-pane inspectors; inner card grids also use `grid-cols-12`
  with `col-span-*`.
- `shell.layout.autospace`: Root text sets `text-autospace: normal;` for optical CJK/Latin spacing; code blocks and
  `.font-mono` tables set `text-autospace: no-autospace;`.
- `shell.layout.no-bleed-scroll`: Root viewports (`html`, `body`, `#root`) are transparent and `overflow: hidden`.
  Place scrollable regions inside `min-h-0` `<Surface>` cards via `<ScrollArea>` (or `<Table>`) rather than scrolling
  the outer grid body, so DX11 blur rects never bleed under headers or footers.
- `shell.layout.breakpoints`: Use overlay-calibrated Tailwind v4 breakpoints in `dalamud-ui.css`:
  `xs: 360px`, `sm: 480px`, `md: 640px`, `lg: 800px`, `xl: 1024px`.

### `shell.sizing`
- `shell.sizing.presets-and-memory`: Prefer `WebWindowSizes` (`Sm` `480x400`, `Md` `640x460`, `Lg` `840x520`) or
  explicit `SizeConstraints` (`MinimumSize` / `MaximumSize`), and set `RememberLayout = true` for persistent windows.

---

## `materials`

### `materials.hierarchy`
- `materials.hierarchy.chrome-vs-content`: Assign DX11 materials by visual role:
  - `acrylic` (`blur=3.2`, `noise=0.12`): window chrome, headers, navigation trays, and toolbar strips.
  - `glass`: focal cards, interactive canvases, and primary content panels above the 3D scene.
  - `gaussian` (`blur=3.6`): secondary cards, inspector logs, and footers without grain texture.
  - `solid`: high-contrast light/editorial surfaces where legibility over busy scenes is mandatory.
  - `passthrough`: intentional transparent cutouts (`data-dalamud-passthrough`) forwarding clicks and camera drag,
    including folded window state.

### `materials.backdrop`
- `materials.backdrop.transparent-root`: Keep page roots transparent (`background: transparent !important`) and declare
  all blurred or refracted regions through `<Surface>` (`data-dalamud-material`).
- `materials.backdrop.sync-regions`: Call `syncDalamudRegions()` (`window.dalamud?.refreshRegions?.()`) on layout
  animations (`onAnimationStart`, `onUpdate`, `onAnimationComplete`) and scroll transitions so DX11 blur rects stay
  locked to DOM coordinates.

### `materials.motion`
- `materials.motion.presets`: Reuse `@dalamud-dr/ui/motion` presets: `SPRING_SNAPPY`, `SPRING_FOLD`,
  `EASE_FOLD_EXIT`, `SPRING_GENTLE`, `STAGGER_CONTAINER`, and `STAGGER_ITEM`.
- `materials.motion.tooltip-chrome`: Popovers and tooltips carry explicit padding, rounded borders, high-contrast
  surfaces (`--ui-surface-popover`), and smooth enter/exit transitions.

---

## `controls`

### `controls.primitives`
- `controls.primitives.shared-ui`: Compose all interfaces from `@dalamud-dr/ui` primitives and semantic `--ui-*` tokens
  following `foundations.*` and the Control Selection Matrix; never keep raw HTML `<select>` controls or ad-hoc CSS
  chip variants in view files.

### `controls.theme`
- `controls.theme.css-tokens-first`: Built-in and shared UI consume semantic `--ui-*` variables projected by the host
  onto both WebViews and ImGui.
- `controls.theme.plugin-opt-out`: Plugins can opt out via `WebWindowOptions { FollowGlobalTheme = false }` in C# or
  scope an isolated subtree via `data-dalamud-theme-scope="isolated"` / local `:root` `--ui-*` overrides.

### `controls.interaction`
- `controls.interaction.hit-testing`: Mark interactive elements inside drag or click-through zones with
  `data-dalamud-interactive=""`, drag bars with `data-dalamud-drag=""`, non-drag controls inside drag headers with
  `data-dalamud-no-drag=""`, and bottom-right resize handles with `data-dalamud-resize="se"`.
- `controls.interaction.compact-capsules`: Render telemetry and state flags as compact `Badge` capsules; hide
  non-essential `footerRight` labels below `sm` unless `keepFooterRightOnCompact` is enabled.

### `controls.i18n`
- `controls.i18n.decoupled-labels`: Shared shell and primitive components expose typed label overrides with English
  defaults (`WindowShellLabels`), keeping localization dictionaries decoupled inside each plugin.

---

## `runtime`

### `runtime.bridge`
- `runtime.bridge.channel-choice`: Route all host/UI communication through `IWebWindow.Bridge`:
  - `Bridge.RegisterCommand` / `invoke`: discrete commands and structured RPC responses.
  - `Bridge.Emit` / `listen`: stateless one-shot notices and logs.
  - `Bridge.SetState` / `useDalamudChannel`: low-frequency JSON state snapshots hydrated on load.
  - `Bridge.PublishStream` / `channel(..., { transport: 'stream' })`: high-rate binary streams (3D entities, telemetry).

### `runtime.lifecycle`
- `runtime.lifecycle.open-hidden-gc`: Keep `IsOpen` as the lifecycle/GC boundary and `IsHidden` as warm standby:
  - `IsOpen = true && IsHidden = false`: active window (`IsVisible` also folds cutscene/GPose/Scroll Lock hide).
  - `IsOpen = true && IsHidden = true`: warm background standby (pauses CEF painting, CPU 0%, exempt from GC).
  - `IsOpen = false`: dormant before first open; closed windows enter 30s Surface GC (`IsDormant = true`), and 30s
    with zero active surfaces stops idle `CEFHost`.
    Call `IWebWindow.ReclaimSurface()` to reclaim a closed plugin window immediately while global GC remains
    internal to Dalamud.
- `runtime.lifecycle.pause-when-hidden`: Subscribe to `IWebWindow.VisibilityChanged` / `FocusChanged` (or
  `useDalamudWindowVisibility()` / `useDalamudWindowFocus()`) to mute audio, pause streams, and suspend render loops
  while hidden.

### `runtime.assets`
- `runtime.assets.virtual-resources`: Serve decoded Lumina textures and generated images through
  `win.RegisterResourceHandler(...)` and `resourceUrl(...)`; never write temporary asset files to disk for WebView use.

### `runtime.storage`
- `runtime.storage.no-local-storage`: Each Dalamud process isolates CEF storage under
  `cefCache/instances/pid_<PID>/` and prunes exited PIDs on restart.
  Never persist settings in browser `localStorage` or `IndexedDB`; persist durable state on C# via `IWebWindow.Bridge`.

---

## Quick Reference

| Domain | Rules | `@dalamud-dr/ui` Export | Reference |
| :--- | :--- | :--- | :--- |
| `foundations` | `similarity`, `hierarchy`, `anatomy`, `clarity` | `Switch`, `SegmentedControl`, `TogglePill`, `Select`, `Table`, `ScrollArea`, `Skeleton`, `InlineCode` | [GameView.tsx](examples/WebViewExample/UI/src/views/GameView.tsx) |
| `shell` | `chrome`, `layout`, `sizing` | `WindowShell`, `DEFAULT_WINDOW_SHELL_LABELS`, `@dalamud-dr/ui/styles.css`, `cn` | [HubView.tsx](examples/WebViewExample/UI/src/views/HubView.tsx), [ChromeView.tsx](examples/WebViewExample/UI/src/views/ChromeView.tsx) |
| `materials` | `hierarchy`, `backdrop`, `motion` | `Surface`, `SPRING_*`, `EASE_FOLD_EXIT`, `STAGGER_*`, `syncDalamudRegions` | [MaterialsView.tsx](examples/WebViewExample/UI/src/views/MaterialsView.tsx) |
| `controls` | `primitives`, `interaction`, `theme`, `i18n` | `Badge`, `Button`, `Input`, `Slider`, `Popover`, `ColorPicker`, `Tooltip`, `Textarea`, `Separator`, `--ui-blur-scale` | [GameView.tsx](examples/WebViewExample/UI/src/views/GameView.tsx) |
| `runtime` | `bridge`, `lifecycle`, `assets`, `storage` | `@dalamud-dr/webview` (`Bridge`, hooks, `resourceUrl`) | [BridgeView.tsx](examples/WebViewExample/UI/src/views/BridgeView.tsx), [Sandbox3DView.tsx](examples/WebViewExample/UI/src/views/Sandbox3DView.tsx) |
