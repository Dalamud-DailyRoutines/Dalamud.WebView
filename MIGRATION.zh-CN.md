# Dalamud WebView 插件迁移与架构指南

[English](MIGRATION.md) | 简体中文

本指南采用树状主题索引组织，便于插件作者与 AI 编程助手快速定位各层规范：

```text
webview-migration
|-- 1. structure  -> 目录规范 / .csproj 配置 / Vite UIRoot 与本地 HMR
|-- 2. host       -> IWebViewProvider / WebWindowOptions / 生命周期钩子 / AddonAnchorController
|-- 3. bridge     -> IWebWindow.Bridge：RPC (invoke) / 事件 / 状态 (IPC) / 二进制流 (MMF)
|-- 4. ui         -> WindowShell / 断点与 12-24 网格 / DX11 材质 / IBackdropEffectService
|-- 5. game       -> RegisterResourceHandler (resourceUrl) / 地图坐标指令 / 主题变量 / CJK 输入法
|-- 6. mapping    -> ImGui -> WebView 常见模式对照表
`-- 7. compat     -> 旧版或上游 Dalamud 反射回退方案（避免 TypeLoadException）
```

---

## 1. structure

将 C# 宿主代码与 Vite + React + TypeScript 前端工程彻底隔离（`UI/` -> `UIRoot/`）。标准目录结构参考 [Plugin.cs](examples/WebViewExample/Plugin.cs)：

```text
MyPlugin/
|-- Plugin.cs                  # 精简 IDalamudPlugin 入口，负责串联 Services、Windows 与 Bridge
|-- Configuration.cs           # 插件持久化配置
|-- Windows/
|   |-- ShowcaseWindowHost.cs  # IWebWindow 生命周期、窗口选项与 VirtualHost / HMR 路由
|   `-- ImGuiInteropWindow.cs  # 可选的 ImGui WindowSystem 共存互操作窗口
|-- Bridge/
|   |-- ExampleContracts.cs    # 路由键、RPC 指令名、状态频道与二进制流常量定义
|   |-- ExampleCommandRouter.cs
|   `-- ExampleStateSyncService.cs
|-- Services/                  # 游戏逻辑、图标资源处理器与 Addon 锚定控制器
|-- UI/                        # Vite + React + TS 前端源码（build.outDir -> '../UIRoot'）
|-- UIRoot/                    # 编译后的静态产物，随插件 DLL 一并打包分发
`-- MyPlugin.csproj
```

参考 [WebViewExample.csproj](examples/WebViewExample/WebViewExample.csproj) 中的 MSBuild 规则及 [ShowcaseWindowHost.cs](examples/WebViewExample/Windows/ShowcaseWindowHost.cs) 的本地热更新配置：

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

- 生产环境 URL：`https://<plugin>.dalamud/index.html#<route>`，对应 `VirtualHostFolderPath = Path.Combine(baseDir, "UIRoot")`。
- 本地开发 HMR URL：通过环境变量覆盖（例如 `WEBVIEWEXAMPLE_DEV_URL=http://localhost:5173/#<route>`），同时 [vite.config.ts](examples/WebViewExample/UI/vite.config.ts) 保持输出 `build.outDir: '../UIRoot'`。

---

## 2. host

面向新版 Dalamud 开发的插件可直接注入 `IWebViewProvider`。推荐的无边框玻璃浮窗默认配置参考 [ShowcaseWindowHost.cs](examples/WebViewExample/Windows/ShowcaseWindowHost.cs)：

```csharp
var win = webViewProvider.CreateWindow(new WebWindowOptions(
    Title: "My Window###MyPluginMain",
    InitialSize: WebWindowSizes.Md, // Sm (480x400), Md (640x460), Lg (840x520) 或自定义 Vector2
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
win.VisibilityChanged += visible => win.IsAudioMuted = !visible;
win.Ready += () => win.Navigate("https://myplugin.dalamud/index.html#main");
```

- **预设尺寸与布局记忆**：可使用 `WebWindowSizes.Sm`（`480x400`）、`WebWindowSizes.Md`（`640x460`）、`WebWindowSizes.Lg`（`840x520`）或任意自定义 `Vector2`。ImGui 的 `FirstUseEver` 会自动在重开/重载间记住位置和大小；临时弹窗可设置 `RememberLayout = false`。
- **正交生命周期钩子、`IsHidden` 与两级回收（`30s + 30s`）**：
  `IWebWindow` 提供 `IsOpen`、`IsHidden`、`IsDormant`、`IsVisible`、`IsFocused` 与边沿去重生命周期事件。
  窗口未打开前默认保持 `Dormant` 状态，不分配任何 CEF 表面。
  需要后台保活（如音频或高频秒开）时设 `IsOpen = true` 与 `IsHidden = true`，即可暂停绘制并豁免闲置 GC。
  `IsOpen = false` 满 30 秒后自动回收表面，归零满 30 秒自动退出 `CEFHost`。
  可调用 `win.ReclaimSurface()` 或 `webViewProvider.CollectIdleSurfaces(true)` 立即执行回收。
  再次打开时自动重建表面并重新水合 `Bridge.SetState` 与二进制流通道。
  插件可以直接组合生命周期钩子实现：
  - **隐藏自动静音**：`win.VisibilityChanged += visible => win.IsAudioMuted = !visible;`
  - **隐藏自动停推高帧流**：在每帧推送前检查 `win.IsVisible`（[ExampleStateSyncService.cs](examples/WebViewExample/Bridge/ExampleStateSyncService.cs)）。
  - **关闭自动落盘**：订阅 `win.Closed += () => config.Save(...)`。
  - **React 前端状态钩子**：使用 `@dalamud-dr/webview/react` 提供的 `useDalamudWindowVisibility()` 与 `useDalamudWindowFocus()`。
- **插件侧 Addon 锚定**：由插件通过 `IGameGui` 读取 `AtkUnitBase` 的实时屏幕坐标与可见性，并在绘制帧同步更新 `win.Position` 与 `win.IsOpen`（[AddonAnchorController.cs](examples/WebViewExample/Services/AddonAnchorController.cs)）。
- **与 ImGui 共存渐进迁移**：原有 ImGui 窗口可继续保留在 `WindowSystem` 中，并与 `IWebWindow` 任意切换前后层级（[ImGuiInteropWindow.cs](examples/WebViewExample/Windows/ImGuiInteropWindow.cs)）。

---

## 3. bridge

所有宿主与前端通信均收口在 `win.Bridge`（`IWebViewBridge`）。请依据数据频率和语义选择对应原语（参考 [ExampleContracts.cs](examples/WebViewExample/Bridge/ExampleContracts.cs)、[ExampleCommandRouter.cs](examples/WebViewExample/Bridge/ExampleCommandRouter.cs)、[ExampleStateSyncService.cs](examples/WebViewExample/Bridge/ExampleStateSyncService.cs) 与 [BridgeView.tsx](examples/WebViewExample/UI/src/views/BridgeView.tsx)）：

| 原语 | C# API (`IWebViewBridge`) | TypeScript (`@dalamud-dr/webview`) | 适用场景 |
| :--- | :--- | :--- | :--- |
| 命令 RPC | `Bridge.RegisterCommand` / `WebCommandException` | `invoke(cmd, payload)` | 用户交互、设置持久化、需要结构化错误返回 |
| 单次事件 | `Bridge.Emit` / `Bridge.Listen` | `emit` / `listen` / `useDalamudEvent` | 单次通知、日志广播、无状态触发 |
| 响应式状态 | `Bridge.SetState(channel, value)` | `useDalamudChannel(ch)` | 低频 JSON 状态快照，重连/首屏自动水合 |
| 共享内存流 | `Bridge.PublishStream(channel, span)` | `channel(ch, { transport: 'stream', decode })` | 高频遥测或二进制快照（3D 坐标、战斗数据） |

- 推荐在单一契约文件（如 `ExampleContracts.cs`）中集中维护所有指令名和频道键，并与前端视图一一对应。

---

## 4. ui

### WindowShell 与无溢出滚动规范
- 完整设计规则矩阵（`shell`、`materials`、`controls`、`runtime`）请参阅 [UI-STYLE.zh-CN.md](UI-STYLE.zh-CN.md)。
- 采用三段式浮动外壳（[window-shell.tsx](packages/ui/src/components/window-shell.tsx)）：可拖拽 `acrylic` Header、自适应 `overflow-hidden` Body 网格、带 SE 缩放手柄的 Footer，折叠时保留 `[data-dalamud-passthrough]`。
- **关键防穿模约束**：保持 Body 为 `overflow-hidden` 并配合 `min-h-0` 网格轨道，确保 DX11 `<Surface>` 卡片严格被裁剪在 `[header.bottom, footer.top]` 范围内。禁止把多个 `<Surface>` 放进外层滚动 Body；需要滚动的列表应在**单张卡片 `<Surface>` 内部**使用 `overflow-y-auto`。

### 浮窗响应式断点与 12 / 24 栏网格
- 断点定义于 [dalamud-ui.css](packages/ui/src/styles/dalamud-ui.css)：`xs: 360px`、`sm: 480px`、`md: 640px`、`lg: 800px`、`xl: 1024px`。
- 简单页面采用 `grid-cols-12`（如 [ChromeView.tsx](examples/WebViewExample/UI/src/views/ChromeView.tsx)、[MaterialsView.tsx](examples/WebViewExample/UI/src/views/MaterialsView.tsx)），高密度多栏页面采用 `grid-cols-24`（如 [HubView.tsx](examples/WebViewExample/UI/src/views/HubView.tsx)、[BridgeView.tsx](examples/WebViewExample/UI/src/views/BridgeView.tsx)、[GameView.tsx](examples/WebViewExample/UI/src/views/GameView.tsx)）。
- 次要工具栏胶囊按钮建议在小于 `md` 或 `lg` 时收入 `WindowShell` 的 `headerOverflow` 折叠面板。

### DX11 材质、声明式指令与动效同步
使用 `<Surface material="...">`（[surface.tsx](packages/ui/src/components/surface.tsx)）及声明式 `data-dalamud-*` 属性：

- **内置材质**：
  - `acrylic`：多 Pass Kawase 模糊与微弱噪点纹理（主面板、Header）。
  - `glass`：DX11 色散折射、菲涅尔边缘高光与鼠标辉光（Hero 卡片、焦点部件）。
  - `gaussian`：无噪点双 Pass 高斯模糊（日志框、JSON 检视器、浮层）。
  - `solid`：高对比不透明纯色底框。
  - `passthrough`：透明穿透开窗（`data-dalamud-passthrough`），将点击与视角拖拽直接透传给游戏。
  - 自定义着色器：注入 `IBackdropEffectService`，通过 `RegisterShader("myShader", pixelShaderBytecode)` 注册编译后的 `ps_5_0` DXBC 像素着色器，并在 DOM 中指定 `data-dalamud-material="myShader"`。
- **交互指令**：`data-dalamud-drag`、`data-dalamud-resize="se"`、`data-dalamud-interactive`（即便窗口 `IsClickthrough = true` 仍保留该区域可点击）、`data-dalamud-no-drag`。
- **动效区域同步**：在带弹簧动画的 `<Surface>` 上绑定 `onUpdate={syncDalamudRegions}` 与 `onAnimationComplete={syncDalamudRegions}`（[motion.ts](packages/ui/src/motion.ts)），让 DX11 模糊区域实时跟随卡片位移缩放。

---

## 5. game

游戏侧联动通过标准插件服务与通信原语解耦实现（[GameView.tsx](examples/WebViewExample/UI/src/views/GameView.tsx)）：

- **Lumina 图标与自定义虚拟资源**：通过 `win.RegisterResourceHandler("icons", handler)`（[ExampleIconResourceHandler.cs](examples/WebViewExample/Services/ExampleIconResourceHandler.cs)）动态解码并缓存 `ITextureProvider` / `IDataManager` 图标为 PNG，前端统一通过 `resourceUrl("icons/20001?hr=1")`（对应 `https://dalamud.local/res/icons/...`）读取。
- **打开游戏地图链接**：在 C# 指令中调用 `framework.RunOnFrameworkThread(() => gameGui.OpenMapWithMapLink(new MapLinkPayload(territoryId, mapId, x, z)))`（[ExampleCommandRouter.cs](examples/WebViewExample/Bridge/ExampleCommandRouter.cs)），前端直接触发 `invoke('game.openMap', ...)`。
- **实时主题令牌**：直接读取 CSS 变量（`--dalamud-accent`、`--dalamud-window-bg`、`--dalamud-border`、`--dalamud-window-rounding`）或订阅 `useDalamudTheme()`，自动跟随玩家的 Dalamud 配色切换。
- **CJK 输入法与键盘捕获**：原生 `<input>` / `<textarea>` 聚焦时自动联动 `WantCaptureKeyboard` 与 IME 候选框定位。

---

## 6. mapping

| ImGui 写法 | WebView 对应写法 | 参考实现 |
| :--- | :--- | :--- |
| `Window` + `WindowSystem` | `IWebWindow` + `<WindowShell>` | [ShowcaseWindowHost.cs](examples/WebViewExample/Windows/ShowcaseWindowHost.cs), [window-shell.tsx](packages/ui/src/components/window-shell.tsx) |
| `DrawConditions` / `IsOpen` | `Opened` / `Closed` / `VisibilityChanged` / `IsVisible` | [ExampleStateSyncService.cs](examples/WebViewExample/Bridge/ExampleStateSyncService.cs) |
| `ImGui.BeginChild` / 分栏 | CSS Grid（`grid-cols-12` / `grid-cols-24`）+ `<Surface>` | [BridgeView.tsx](examples/WebViewExample/UI/src/views/BridgeView.tsx) |
| `ImGui.Button` / `Checkbox` / `Slider` | shadcn `<Button>`、胶囊开关、`<Slider>`、`<Input>` | [HubView.tsx](examples/WebViewExample/UI/src/views/HubView.tsx), [ChromeView.tsx](examples/WebViewExample/UI/src/views/ChromeView.tsx) |
| `IDalamudTextureWrap` 图标 | `RegisterResourceHandler` + `<img src={resourceUrl(...)}>` | [ExampleIconResourceHandler.cs](examples/WebViewExample/Services/ExampleIconResourceHandler.cs), [GameView.tsx](examples/WebViewExample/UI/src/views/GameView.tsx) |
| `ImPlot` / `ImDrawList` 自绘 | HTML5 `<canvas>` / Three.js + `Bridge.PublishStream` | [BridgeView.tsx](examples/WebViewExample/UI/src/views/BridgeView.tsx), [Sandbox3DView.tsx](examples/WebViewExample/UI/src/views/Sandbox3DView.tsx) |
| 手写 `AtkUnitBase` 坐标跟随 | 插件侧 `AddonAnchorController` + `win.Position` | [AddonAnchorController.cs](examples/WebViewExample/Services/AddonAnchorController.cs), [AnchorView.tsx](examples/WebViewExample/UI/src/views/AnchorView.tsx) |

---

## 7. compat

新版 Dalamud 默认内置完整的 WebView 渲染管线。仅面向新版构建的插件无需在创建窗口前额外探测 CEF 或 GPU 能力。

只有当插件需要同时兼容“没有 `IWebViewProvider` 的旧版或上游 Dalamud”并在旧版中自动回退到 ImGui 界面时，才需添加运行时检查：

- **常见陷阱**：绝对不要在主 `Plugin` 类的构造函数参数、字段或内联方法中直接引用 `IWebViewProvider` 或 `IWebWindow` 类型；否则 CLR 在 JIT 加载主类阶段就会直接抛出 `TypeLoadException`，导致版本判断逻辑根本没有机会执行。
- **正确写法**：先从 `IDalamudPluginInterface` 所在程序集反射检查类型是否存在，再将全部 WebView 引用隔离到独立的引导类中，并通过 `[MethodImpl(MethodImplOptions.NoInlining)]` 延迟加载：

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
        ui = pi.Create<WebViewBootstrap>(); // WebViewBootstrap 内部再注入 [PluginService] IWebViewProvider
        return ui is not null;
    }

    private static IDisposable CreateLegacyImGuiUi(IDalamudPluginInterface pi)
        => new LegacyImGuiController(pi);
}
```
