# Dalamud WebView UI Style Specification

English | [简体中文](UI-STYLE.zh-CN.md)

Design and architecture conventions for building modern DX11-accelerated WebView overlays with
`@dalamud-dr/ui` and `@dalamud-dr/webview`.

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
- `shell.chrome.three-zone`: Every standalone overlay window uses Header (drag handle + title + actions + fold/close),
  Body (12/24 grid), and Footer (status/telemetry + SE resize handle), with optional compact body-only mode when
  `showFooter={false}`.
- `shell.chrome.header-overflow`: Secondary header pills and filters collapse behind a responsive overflow toggle
  (`md` or `lg`) via `headerOverflow` instead of wrapping the header onto multiple lines.
- `shell.chrome.no-host-clutter`: Keep header badges and footer capsules strictly scoped to the window itself;
  never display unrelated host shortcuts, build timestamps, or raw API version strings in window chrome.

### `shell.layout`
- `shell.layout.grid-12-24`: Body uses an `@container` CSS grid with 12 columns (default) for simple views or 24
  columns (`gridCols={24}`) for dense dashboards and multi-pane inspectors; inner card grids must also use 12/24
  spans (`grid-cols-12` with `col-span-*`) instead of ad-hoc arbitrary column counts.
- `shell.layout.autospace`: Root text sets `text-autospace: normal;` for automatic CJK/Latin spacing; code blocks and
  `.font-mono` tables set `text-autospace: no-autospace;`.
- `shell.layout.no-bleed-scroll`: Root viewports (`html`, `body`, `#root`) are transparent and `overflow: hidden`.
  Place scrollable regions inside individual `min-h-0` `<Surface>` cards rather than scrolling the outer grid body,
  so DX11 blur regions never bleed under the header or footer.
- `shell.layout.scroll-fade`: Wrap vertical scroll lists and panes in `<ScrollArea>` so overflowing edges apply dynamic
  top/bottom fade masks instead of hard-clipping against container borders.
- `shell.layout.breakpoints`: Use overlay-calibrated Tailwind v4 breakpoints defined in `@dalamud-dr/ui/styles.css`:
  `xs: 360px`, `sm: 480px`, `md: 640px`, `lg: 800px`, `xl: 1024px`.

### `shell.sizing`
- `shell.sizing.presets-and-memory`: Prefer `WebWindowSizes` (`Sm` `480x400`, `Md` `640x460`, `Lg` `840x520`) or
  explicit `SizeConstraints` (`MinimumSize` / `MaximumSize`), and set `RememberLayout = true` for persistent user windows.

---

## `materials`

### `materials.hierarchy`
- `materials.hierarchy.chrome-vs-content`: Assign DX11 materials by visual role:
  - `acrylic` (`blur=3.2`, `noise=0.12`): window chrome, headers, navigation trays, and toolbar strips.
  - `glass`: focal cards, interactive canvases, and primary content panels above the 3D scene.
  - `gaussian` (`blur=3.6`): secondary cards, inspector logs, and footers without grain texture.
  - `solid`: high-contrast light/editorial surfaces where legibility over busy scenes is mandatory.
  - `passthrough`: intentional transparent cutouts (`data-dalamud-passthrough`) that forward clicks and camera drag
    to the game, including folded window state.

### `materials.backdrop`
- `materials.backdrop.transparent-root`: Keep page roots transparent (`background: transparent !important`) and declare
  all blurred or refracted regions through `<Surface>` (`data-dalamud-material`).
- `materials.backdrop.sync-regions`: Call `syncDalamudRegions()` (`window.dalamud?.refreshRegions?.()`) on layout
  animations (`onAnimationStart`, `onUpdate`, `onAnimationComplete`) and scroll events so DX11 blur rects stay locked
  to DOM coordinates frame-by-frame.

### `materials.motion`
- `materials.motion.presets`: Reuse the standardized motion tokens exported by `@dalamud-dr/ui/motion`:
  `SPRING_SNAPPY`, `SPRING_FOLD`, `EASE_FOLD_EXIT`, `SPRING_GENTLE`, `STAGGER_CONTAINER`, and `STAGGER_ITEM`,
  ensuring fold, expand, and card entrance transitions stay cohesive without clipping or hit-test lag.
- `materials.motion.tooltip-chrome`: Popovers and floating tooltips must carry explicit padding, rounded surface
  borders, clear contrast against the backdrop, and smooth enter/exit transitions.

---

## `controls`

### `controls.primitives`
- `controls.primitives.shared-ui`: Compose interfaces from `@dalamud-dr/ui` primitives (`WindowShell`, `Surface`,
  `Badge`, `Button`, `Input`, `Slider`, `Switch`, `SegmentedControl`, `Select`, `Popover`, `ColorPicker`) and semantic
  CSS theme tokens (`--ui-*`) instead of raw native `<select>` elements or ad-hoc inline button styles.
- `controls.primitives.liquid-glass-active`: Keep tracks muted and apply Liquid Glass spring thumbs/capsules to active
  controls (`Switch`, `SegmentedControl`) rather than turning every static surface into high-refraction glass.
- `controls.primitives.sibling-parity`: Treat UI as a component/DOM tree where sibling nodes of the same category
  (buttons, filter chips, menu items, telemetry spans) share identical scale, typography, padding, and icon policy
  (all-with-icon or none); opened popovers and cards inherit their parent's control scale. Use `<SegmentedControl>`
  for mutually exclusive 1-of-N selection, and express independent multi-select filter pills via fill/contrast state
  instead of injecting extra checkmark symbols on activation that shift sibling layout.
- `controls.primitives.single-state-signal`: Apply Occam's razor -- express each state once per item (never pair a
  redundant status dot with a `Switch` on the same row) and omit helper prose when badges and controls speak clearly.
- `controls.primitives.skeleton-loading`: Render structural `<Skeleton>` placeholders matching final card/row geometry
  during preload and initial bridge hydration instead of plain "Loading..." text or empty jumping containers.

### `controls.theme`
- `controls.theme.css-tokens-first`: Built-in and shared UI read semantic `--ui-*` CSS variables (`--ui-accent`,
  `--ui-surface-acrylic`, `--ui-surface-gaussian`, `--ui-text`, `--ui-border`, `--ui-radius-shell`), projected by the
  host from the global WebUI theme onto both WebViews and ImGui.
- `controls.theme.plugin-opt-out`: Global host theme styles are injected via a low-priority stylesheet; plugins can opt
  out completely with `WebWindowOptions { FollowGlobalTheme = false }` or scope an isolated subtree via
  `data-dalamud-theme-scope="isolated"` / local `:root` `--ui-*` overrides.

### `controls.interaction`
- `controls.interaction.hit-testing`: Mark interactive controls inside drag or click-through zones with
  `data-dalamud-interactive=""`, drag bars with `data-dalamud-drag=""`, non-drag controls inside drag headers with
  `data-dalamud-no-drag=""`, and bottom-right resize handles with `data-dalamud-resize="se"`.
- `controls.interaction.compact-capsules`: Render live metrics and state flags as compact pill `Badge` components;
  hide non-essential `footerRight` labels automatically below `sm` unless `keepFooterRightOnCompact` is enabled.

### `controls.i18n`
- `controls.i18n.decoupled-labels`: Shared shell and primitive components expose typed label overrides with English
  defaults (`WindowShellLabels`), keeping plugin localization dictionaries decoupled inside each plugin.

---

## `runtime`

### `runtime.bridge`
- `runtime.bridge.channel-choice`: Access all host/UI messaging via `IWebWindow.Bridge`:
  - `Bridge.RegisterCommand` / `invoke`: discrete user actions and structured RPC responses.
  - `Bridge.Emit` / `listen`: stateless one-shot notices and logs.
  - `Bridge.SetState` / `useDalamudChannel`: low-frequency JSON state snapshots hydrated on load.
  - `Bridge.PublishStream` / `channel(..., { transport: 'stream' })`: high-rate binary streams (3D entities, telemetry).

### `runtime.lifecycle`
- `runtime.lifecycle.pause-when-hidden`: Subscribe to `IWebWindow.VisibilityChanged` / `FocusChanged` in C# (or
  `useDalamudWindowVisibility()` / `useDalamudWindowFocus()` in React) to mute audio (`IsAudioMuted = !visible`),
  pause high-frequency streams, and suspend 3D/canvas render loops whenever the window is hidden.

### `runtime.assets`
- `runtime.assets.virtual-resources`: Serve decoded Lumina textures and generated binary assets through
  `win.RegisterResourceHandler(...)` and `resourceUrl(...)`; never write temporary asset files to disk for WebView use.

### `runtime.storage`
- `runtime.storage.no-local-storage`: Each Dalamud process isolates CEF storage under
  `cefCache/instances/pid_<PID>/` and prunes exited PID directories on restart. Never persist user settings or cache
  critical state in browser `localStorage` or `IndexedDB`; persist durable state on the C# host through `IWebWindow.Bridge`.

---

## Quick Reference

| Domain | Rule Group | `@dalamud-dr/ui` Export | Reference Window |
| :--- | :--- | :--- | :--- |
| `shell` | `chrome`, `layout` | `WindowShell`, `ScrollArea`, `DEFAULT_WINDOW_SHELL_LABELS`, `dalamud-ui.css`, `cn` | [HubView.tsx](examples/WebViewExample/UI/src/views/HubView.tsx), [ChromeView.tsx](examples/WebViewExample/UI/src/views/ChromeView.tsx) |
| `materials` | `hierarchy`, `backdrop`, `motion` | `Surface`, `SPRING_*`, `EASE_FOLD_EXIT`, `STAGGER_*`, `syncDalamudRegions` | [MaterialsView.tsx](examples/WebViewExample/UI/src/views/MaterialsView.tsx) |
| `controls` | `primitives`, `interaction`, `theme`, `i18n` | `Badge`, `Button`, `InlineCode`, `Input`, `Skeleton`, `Slider`, `Switch`, `SegmentedControl`, `Select`, `Popover`, `ColorPicker`, `--ui-blur-scale` | [GameView.tsx](examples/WebViewExample/UI/src/views/GameView.tsx) |
| `runtime` | `bridge`, `lifecycle`, `assets`, `storage` | `@dalamud-dr/webview` (`Bridge`, hooks, `resourceUrl`) | [BridgeView.tsx](examples/WebViewExample/UI/src/views/BridgeView.tsx), [Sandbox3DView.tsx](examples/WebViewExample/UI/src/views/Sandbox3DView.tsx) |
