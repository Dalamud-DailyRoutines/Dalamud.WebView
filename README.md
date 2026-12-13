# Dalamud.WebView

TypeScript SDK, starter scaffold, 7-window reference plugin, and migration guide for building modern DX11-accelerated WebView overlays in [Dalamud](https://github.com/Dalamud-DailyRoutines/Dalamud).

## Repository Layout

```text
Dalamud.WebView
|-- packages/webview/          # @dalamud-dr/webview TypeScript + React Hooks SDK
|-- templates/basic/           # Minimal 1-window starter scaffold (UI -> UIRoot + Ping RPC)
|-- examples/WebViewExample/   # 7-window showcase covering Chrome, DX11 Materials, Bridge, Game, Anchor & 3D
`-- MIGRATION.md               # Tree-indexed migration & architecture guide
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

## Documentation

- Read [MIGRATION.md](MIGRATION.md) for the complete `UI`/`UIRoot` conventions, window sizing presets (`WebWindowSizes`), layout persistence (`RememberLayout`), dual-transport bridge rules, declarative `data-dalamud-*` attributes, ImGui mapping table, and legacy Dalamud reflection fallback.
