# Dalamud.WebView

English | [简体中文](README.zh-CN.md)

TypeScript SDK, starter scaffold, 7-window reference plugin, and migration guide for building modern DX11-accelerated WebView overlays in [Dalamud](https://github.com/Dalamud-DailyRoutines/Dalamud) (`window.dalamud` v3 API).

## Repository Layout

```text
Dalamud.WebView
|-- packages/webview/          # @dalamud-dr/webview TypeScript + React Hooks SDK
|-- packages/ui/               # @dalamud-dr/ui shared primitives, Surface, WindowShell, tokens
|-- templates/basic/           # Minimal 1-window starter scaffold (UI -> UIRoot, Bridge RPC, auto-mute)
|-- examples/WebViewExample/   # 7-window showcase covering Chrome, DX11 Materials, Bridge, Game, Anchor & 3D
|-- UI-STYLE.md                # UI & layout conventions specification (English)
|-- UI-STYLE.zh-CN.md          # UI & layout conventions specification (Simplified Chinese)
|-- MIGRATION.md               # Tree-indexed migration & architecture guide (English)
`-- MIGRATION.zh-CN.md         # Tree-indexed migration & architecture guide (Simplified Chinese)
```

## Quick Start

1. **Starter template** ([templates/basic](templates/basic/Plugin.cs)):

   ```bash
   cd templates/basic/UI
   npm install
   npm run build    # outputs compiled assets to ../UIRoot
   ```

   Then build `templates/basic/MyWebViewPlugin.csproj` with .NET 10 (`dotnet build -c Debug`).

2. **Full 7-window reference** ([examples/WebViewExample](examples/WebViewExample/Plugin.cs)):

   ```bash
   cd examples/WebViewExample/UI
   npm install
   npm run build    # outputs compiled assets to ../UIRoot
   ```

   Then build `examples/WebViewExample/WebViewExample.csproj` and run `/wvexample` in game.

3. **Install prebuilt `.tgz` packages from GitHub Releases** (no npm account or PAT needed):

   ```json
   "dependencies": {
     "@dalamud-dr/ui": "https://github.com/Dalamud-DailyRoutines/Dalamud.WebView/releases/download/v0.2.0/dalamud-dr-ui-0.2.0.tgz",
     "@dalamud-dr/webview": "https://github.com/Dalamud-DailyRoutines/Dalamud.WebView/releases/download/v0.2.0/dalamud-dr-webview-0.2.0.tgz"
   }
   ```

## Core Capabilities (v3 API)

- **Scoped Messaging Bridge (`IWebWindow.Bridge`)**: Separate command/RPC (`RegisterCommand` / `invoke`), event (`Emit` / `Listen`), reactive state (`SetState` / `useDalamudChannel`), and binary shared-memory stream (`PublishStream` / `channel(..., { transport: 'stream' })`) channels.
- **Orthogonal Lifecycle & Two-Stage GC (`30s + 30s`)**:
  `IsOpen` governs reclamation (`IsOpen = false` reclaims the CEF surface after 30s and stops `CEFHost` 30s later).
  Set `IsOpen = true` with `IsHidden = true` for warm standby (audio or instant reopen, 0% draw CPU, exempt from GC).
  Subscribe to `Opened`, `Closed`, `VisibilityChanged`, and `FocusChanged` (or React visibility/focus hooks) cleanly.
- **Custom Virtual Resource Handlers**: Expose Lumina textures, synthesized audio, or generated PNGs safely without staging files on disk using `win.RegisterResourceHandler("icons", handler)` paired with `resourceUrl("icons/62119?hr=1")` in UI code.
- **Custom DX11 Backdrop Shaders**: Register compiled `ps_5_0` pixel shaders via `IBackdropEffectService.RegisterShader("myShader", bytecode)` and bind them with `data-dalamud-material="myShader"`.

## Documentation

- [UI-STYLE.md](UI-STYLE.md) ([简体中文](UI-STYLE.zh-CN.md)): `shell`, `materials`, `controls`, and `runtime` conventions for consistent DX11 overlays backed by `@dalamud-dr/ui`.
- [MIGRATION.md](MIGRATION.md) ([简体中文](MIGRATION.zh-CN.md)): `UI`/`UIRoot` conventions, window sizing presets (`WebWindowSizes`), layout persistence (`RememberLayout`), lifecycle hooks, `IWebWindow.Bridge` rules, custom `RegisterResourceHandler`, plugin-side addon anchoring, ImGui mapping table, and legacy Dalamud reflection fallback.
