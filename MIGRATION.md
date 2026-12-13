# Dalamud WebView Plugin Migration Guide

Tree index of topics covered in this guide (designed for both human authors and coding agents):

```text
webview-migration
|-- 1. structure  -> directory layout / .csproj / Vite UIRoot & dev HMR
|-- 2. host       -> IWebViewProvider / WebWindowOptions / WebWindowSizes / RememberLayout / Addon Anchor
|-- 3. bridge     -> RPC (invoke) / Events (emit, listen) / State (IPC) / Binary Stream (MMF)
|-- 4. ui         -> WindowShell / breakpoints & 12-24 grid / DX11 materials / data-dalamud-* / Motion sync
|-- 5. game       -> Lumina icons / tooltips & chat links / map links / theme tokens / CJK IME
|-- 6. mapping    -> ImGui -> WebView quick reference table
`-- 7. compat     -> legacy / upstream Dalamud reflection fallback (zero TypeLoadException)
```

---

## 1. structure

Keep C# host code separated from the Vite + React + TypeScript frontend (`UI/` -> `UIRoot/`). Reference layout in [Plugin.cs](examples/WebViewExample/Plugin.cs):

```text
MyPlugin/
|-- Plugin.cs                  # Thin IDalamudPlugin entrypoint wiring Services, Windows, Bridge
|-- Configuration.cs           # Persisted plugin config
|-- Windows/
|   |-- ShowcaseWindowHost.cs  # IWebWindow lifecycle, options, VirtualHost / HMR routing
|   `-- ImGuiInteropWindow.cs  # Optional ImGui WindowSystem interop
|-- Bridge/
|   |-- ExampleContracts.cs    # Route IDs, RPC command names, state & stream channel keys
|   |-- ExampleCommandRouter.cs
|   `-- ExampleStateSyncService.cs
|-- Services/                  # Game logic with zero WebView / UI transport coupling
|-- UI/                        # Vite + React + TS source (build.outDir -> '../UIRoot')
|-- UIRoot/                    # Compiled static assets shipped alongside the plugin DLL
`-- MyPlugin.csproj
```

MSBuild rules from [WebViewExample.csproj](examples/WebViewExample/WebViewExample.csproj) and dev HMR routing in [ShowcaseWindowHost.cs](examples/WebViewExample/Windows/ShowcaseWindowHost.cs):

```xml
<PropertyGroup>
    <DefaultItemExcludes>$(DefaultItemExcludes);UI\**;UIRoot\**</DefaultItemExcludes>
</PropertyGroup>
<ItemGroup>
    <Content Include="UIRoot\**\*">
        <CopyToOutputDirectory>PreserveNewest</CopyToOutputDirectory>
    </Content>
</ItemGroup>
```

- Production URL: `https://<plugin>.dalamud/index.html#<route>` backed by `VirtualHostFolderPath = Path.Combine(baseDir, "UIRoot")`.
- Local HMR URL: override via an env var (such as `WEBVIEWEXAMPLE_DEV_URL=http://localhost:5173/#<route>`) while [vite.config.ts](examples/WebViewExample/UI/vite.config.ts) outputs `build.outDir: '../UIRoot'`.

---

## 2. host

Inject `IWebViewProvider` directly in plugins targeting current Dalamud builds. Recommended frameless glass window defaults ([ShowcaseWindowHost.cs](examples/WebViewExample/Windows/ShowcaseWindowHost.cs)):

```csharp
var win = webViewProvider.CreateWindow(new WebWindowOptions(
    Title: "My Window###MyPluginMain",
    InitialSize: WebWindowSizes.Md, // Sm (480x400), Md (640x460), Lg (840x520), or new Vector2(w, h)
    SizeConstraints: new WindowSizeConstraints
    {
        MinimumSize = new Vector2(380f, 360f),
        MaximumSize = new Vector2(1120f, 840f),
    },
    VirtualHostName: "myplugin.dalamud",
    VirtualHostFolderPath: uiRootPath)
{
    ShowTitleBar = false,
    ShowBorder = false,
    TransparentBackground = true,
    AllowBackgroundBlur = true,
    RememberLayout = true,
});
win.Ready += () => win.Navigate("https://myplugin.dalamud/index.html#main");
```

- **Size presets & memory**: Use `WebWindowSizes.Sm` (`480x400`), `WebWindowSizes.Md` (`640x460`), `WebWindowSizes.Lg` (`840x520`), or any custom `Vector2`. ImGui `FirstUseEver` persists user size and position automatically across reloads; set `RememberLayout = false` for temporary popups.
- **Addon anchoring**: Call `win.AnchorToAddon("_PartyList", offset, WebAddonAnchorPoint.TopLeft)` and `win.ClearAddonAnchor()` (sample in [AnchorView.tsx](examples/WebViewExample/UI/src/views/AnchorView.tsx)).
- **ImGui coexistence**: Keep legacy ImGui windows in `WindowSystem` side by side with `IWebWindow` when migrating incrementally ([ImGuiInteropWindow.cs](examples/WebViewExample/Windows/ImGuiInteropWindow.cs)).

---

## 3. bridge

Pick the transport that matches update frequency and semantics (references: [ExampleContracts.cs](examples/WebViewExample/Bridge/ExampleContracts.cs), [ExampleCommandRouter.cs](examples/WebViewExample/Bridge/ExampleCommandRouter.cs), [ExampleStateSyncService.cs](examples/WebViewExample/Bridge/ExampleStateSyncService.cs), [BridgeView.tsx](examples/WebViewExample/UI/src/views/BridgeView.tsx)):

| Primitive | C# API | TypeScript (`@dalamud-dr/webview`) | Use when |
| :--- | :--- | :--- | :--- |
| RPC | `RegisterCommand` / `WebCommandException` | `invoke(cmd, payload)` | User actions, settings save, structured errors |
| Events | `Emit` / `Listen` | `emit` / `useDalamudEvent` | One-shot notices, logs, stateless triggers |
| State (IPC) | `SetState(channel, value)` | `useDalamudChannel(ch)` | Low-frequency JSON snapshots, auto-hydrated |
| Stream (MMF) | `PublishStream(channel, span)` | `channel(ch, { transport: 'stream', decode })` | High-rate telemetry or binary packets (3D, combat) |

- Always define channel and command names in one contracts file (`ExampleContracts.cs`) shared conceptually with the UI.

---

## 4. ui

### WindowShell & No-Bleed Scroll Invariant
- Use the 3-band floating shell ([window-shell.tsx](examples/WebViewExample/UI/src/components/ui/window-shell.tsx)): draggable `acrylic` Header, `overflow-hidden` grid Body, Footer with SE resize handle, and `[data-dalamud-passthrough]` when folded.
- **Critical layout rule**: Keep the WindowShell Body `overflow-hidden` with explicit `min-h-0` grid tracks so DX11 `<Surface>` cards always stay strictly within `[header.bottom, footer.top]`. Never wrap multiple `<Surface>` cards inside an outer scrollable body container; put `overflow-y-auto` **inside** each individual `<Surface>` when list content can grow.

### Overlay Breakpoints & 12 / 24-Column Grid
- Defined in [dalamud-ui.css](examples/WebViewExample/UI/src/styles/dalamud-ui.css): `xs: 360px`, `sm: 480px`, `md: 640px`, `lg: 800px`, `xl: 1024px`.
- Simple layouts use `grid-cols-12` ([ChromeView.tsx](examples/WebViewExample/UI/src/views/ChromeView.tsx), [MaterialsView.tsx](examples/WebViewExample/UI/src/views/MaterialsView.tsx)); dense split layouts use `grid-cols-24` ([HubView.tsx](examples/WebViewExample/UI/src/views/HubView.tsx), [BridgeView.tsx](examples/WebViewExample/UI/src/views/BridgeView.tsx), [GameView.tsx](examples/WebViewExample/UI/src/views/GameView.tsx)).
- Collapse secondary toolbar pills into `WindowShell`'s `headerOverflow` drawer below `md` or `lg`.

### DX11 Materials, Declarative Directives & Motion Sync
Use `<Surface material="...">` ([surface.tsx](examples/WebViewExample/UI/src/components/ui/surface.tsx)) and declarative `data-dalamud-*` DOM attributes:

- **Materials**:
  - `acrylic`: multi-pass Kawase blur with subtle grain noise (primary panels, headers).
  - `glass`: DX11 chromatic refraction, Fresnel bevel highlights, and cursor glow (hero cards, focal widgets).
  - `gaussian`: two-pass separable blur without grain (logs, JSON inspectors, overlays).
  - `solid`: opaque high-contrast background strip (`border`/`bg`).
  - `passthrough`: zero-fill cutout (`data-dalamud-passthrough`) forwarding clicks and camera drag straight to the game.
  - Custom shader: register compiled `ps_5_0` DXBC via `IWebViewProvider.RegisterBackdropShader("myShader", bytes)` and reference `data-dalamud-material="myShader"`.
- **Interactive directives**: `data-dalamud-drag`, `data-dalamud-resize="se"`, `data-dalamud-interactive` (allows interaction even when `Clickthrough = true`), `data-dalamud-no-drag`.
- **Motion sync**: Hook `onUpdate={syncDalamudRegions}` and `onAnimationComplete={syncDalamudRegions}` ([motion.ts](examples/WebViewExample/UI/src/lib/motion.ts)) on animated `<Surface>` cards so DX11 blur masks track spring transitions frame-by-frame.

---

## 5. game

Game-native integrations in [GameView.tsx](examples/WebViewExample/UI/src/views/GameView.tsx):

- **Icons**: `iconUrl(iconId, { hq })` resolves via `https://dalamud.local/icon/...` from Lumina assets without bundling PNGs.
- **Native Hover Tooltips & Chat Links**: Attach `data-dalamud-item="<id>"`, `data-dalamud-action="<id>"`, `data-dalamud-hq`, and `data-dalamud-link="true"` on DOM elements to trigger native FFXIV tooltips (`HoveredItem`) and click-to-link automatically.
- **Map Links**: Call `openMap(territoryId, mapId, x, y)`.
- **Live Theme Tokens**: Read CSS variables (`--dalamud-accent`, `--dalamud-window-bg`, `--dalamud-border`, `--dalamud-window-rounding`) or `useDalamudTheme()` so WebView accents follow user Dalamud themes.
- **CJK IME & Keyboard Capture**: Native `<input>` / `<textarea>` focus automatically drives `WantCaptureKeyboard` and external IME candidate positioning.

---

## 6. mapping

| ImGui Pattern | WebView Equivalent | Reference |
| :--- | :--- | :--- |
| `Window` + `WindowSystem` | `IWebWindow` + `<WindowShell>` | [ShowcaseWindowHost.cs](examples/WebViewExample/Windows/ShowcaseWindowHost.cs), [window-shell.tsx](examples/WebViewExample/UI/src/components/ui/window-shell.tsx) |
| `ImGui.BeginChild` / Columns | CSS Grid (`grid-cols-12` / `grid-cols-24`) + `<Surface>` | [BridgeView.tsx](examples/WebViewExample/UI/src/views/BridgeView.tsx) |
| `ImGui.Button` / `Checkbox` / `Slider` | shadcn `<Button>`, pill toggles, `<Slider>`, `<Input>` | [HubView.tsx](examples/WebViewExample/UI/src/views/HubView.tsx), [ChromeView.tsx](examples/WebViewExample/UI/src/views/ChromeView.tsx) |
| `IDalamudTextureWrap` icons | `<img src={iconUrl(id)}>` | [GameView.tsx](examples/WebViewExample/UI/src/views/GameView.tsx) |
| `ImGui.SetTooltip` on item | `data-dalamud-item` + `data-dalamud-link` | [GameView.tsx](examples/WebViewExample/UI/src/views/GameView.tsx) |
| `ImPlot` / `ImDrawList` canvas | HTML5 `<canvas>` / Three.js + `PublishStream` | [BridgeView.tsx](examples/WebViewExample/UI/src/views/BridgeView.tsx), [Sandbox3DView.tsx](examples/WebViewExample/UI/src/views/Sandbox3DView.tsx) |
| Manual `AtkUnitBase` position math | `win.AnchorToAddon(...)` | [AnchorView.tsx](examples/WebViewExample/UI/src/views/AnchorView.tsx) |

---

## 7. compat

WebView rendering is built-in by default on modern Dalamud builds. Plugins targeting current Dalamud do **not** need runtime CEF or GPU capability probing before creating `IWebWindow` instances.

Only add a compatibility guard when a dual-target plugin must still load and run (falling back to ImGui) on older or upstream Dalamud releases that lack `IWebViewProvider`:

- **Pitfall**: Never reference `IWebViewProvider` or `IWebWindow` in the main `Plugin` class constructor parameters, fields, or inline methods. Otherwise the CLR throws `TypeLoadException` during plugin construction on older Dalamud assemblies before any runtime check executes.
- **Pattern**: Probe the type on `IDalamudPluginInterface`'s assembly first, and isolate all WebView references inside a separate helper class initialized behind a `[MethodImpl(MethodImplOptions.NoInlining)]` call:

```csharp
using System;
using System.Runtime.CompilerServices;
using Dalamud.Plugin;

public sealed class Plugin : IDalamudPlugin
{
    private readonly IDisposable? activeUi;

    public Plugin(IDalamudPluginInterface pluginInterface)
    {
        var hasWebView = typeof(IDalamudPluginInterface).Assembly
            .GetType("Dalamud.Plugin.Services.IWebViewProvider") is not null;

        this.activeUi = hasWebView && TryCreateWebUi(pluginInterface, out var webUi)
            ? webUi
            : CreateLegacyImGuiUi(pluginInterface);
    }

    public void Dispose() => this.activeUi?.Dispose();

    [MethodImpl(MethodImplOptions.NoInlining)]
    private static bool TryCreateWebUi(IDalamudPluginInterface pi, out IDisposable? ui)
    {
        ui = pi.Create<WebViewBootstrap>(); // WebViewBootstrap declares [PluginService] IWebViewProvider
        return ui is not null;
    }

    private static IDisposable CreateLegacyImGuiUi(IDalamudPluginInterface pi)
        => new LegacyImGuiController(pi);
}
```
