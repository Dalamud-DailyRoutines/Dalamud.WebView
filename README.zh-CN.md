# Dalamud.WebView

[English](README.md) | 简体中文

用于基于 [Dalamud](https://github.com/Dalamud-DailyRoutines/Dalamud) 构建现代 DX11 加速 WebView 浮窗的 TypeScript SDK、单窗口脚手架、7 窗口参考示例与迁移指南（对应 `window.dalamud` v3 API）。

## 仓库结构

```text
Dalamud.WebView
|-- packages/webview/          # @dalamud-dr/webview TypeScript 与 React Hooks SDK
|-- packages/ui/               # @dalamud-dr/ui 公共基础组件、Surface、WindowShell 与浮窗令牌
|-- templates/basic/           # 最小单窗口入门模板（UI -> UIRoot、Bridge RPC、隐藏自动静音）
|-- examples/WebViewExample/   # 7 窗口完整示例：Chrome、DX11 材质、Bridge、游戏联动、插件锚定与 3D 沙盘
|-- UI-STYLE.md                # UI 与布局规范（English）
|-- UI-STYLE.zh-CN.md          # UI 与布局规范（简体中文）
|-- MIGRATION.md               # 树状索引架构与迁移指南（English）
`-- MIGRATION.zh-CN.md         # 树状索引架构与迁移指南（简体中文）
```

## 快速开始

1. **入门模板**（[templates/basic](templates/basic/Plugin.cs)）：

   ```bash
   cd templates/basic/UI
   npm install
   npm run build    # 编译产物输出到 ../UIRoot
   ```

   随后使用 .NET 10 构建 `templates/basic/MyWebViewPlugin.csproj`（`dotnet build -c Debug`）。

2. **7 窗口完整参考示例**（[examples/WebViewExample](examples/WebViewExample/Plugin.cs)）：

   ```bash
   cd examples/WebViewExample/UI
   npm install
   npm run build    # 编译产物输出到 ../UIRoot
   ```

   随后构建 `examples/WebViewExample/WebViewExample.csproj`，在游戏内输入 `/wvexample` 打开控制台。

3. **直接通过 GitHub Release `.tgz` 安装共享包**（无需 npm 账号或 PAT 认证）：

   ```json
   "dependencies": {
     "@dalamud-dr/ui": "https://github.com/Dalamud-DailyRoutines/Dalamud.WebView/releases/download/v0.2.0/dalamud-dr-ui-0.2.0.tgz",
     "@dalamud-dr/webview": "https://github.com/Dalamud-DailyRoutines/Dalamud.WebView/releases/download/v0.2.0/dalamud-dr-webview-0.2.0.tgz"
   }
   ```

## 核心能力（v3 API）

- **职责分离的通信桥（`IWebWindow.Bridge`）**：统一通过 `win.Bridge` 访问命令 RPC（`RegisterCommand` / `invoke`）、单次事件（`Emit` / `Listen`）、低频响应式状态（`SetState` / `useDalamudChannel`）以及高频二进制共享内存流（`PublishStream` / `channel(..., { transport: 'stream' })`）。
- **正交生命周期与两级回收（`30s + 30s`）**：
  `IsOpen = false` 满 30 秒回收 CEF 表面，全部表面归零满 30 秒自动关闭空闲 `CEFHost`。
  需要后台音频或秒开常驻时设 `IsOpen = true` + `IsHidden = true`（暂停绘制，CPU 归零且豁免 GC）。
  配合 `Opened`、`Closed`、`VisibilityChanged`、`FocusChanged` 与 React 可见性/焦点钩子即可驱动静音与保存。
- **自定义虚拟资源处理器**：通过 `win.RegisterResourceHandler("icons", handler)` 配合前端 `resourceUrl("icons/62119?hr=1")` 按需提供 Lumina 图标或动态生成资源，无需写入本地磁盘缓存。
- **自定义 DX11 背景着色器**：注入 `IBackdropEffectService`，调用 `RegisterShader("myShader", bytecode)` 注册编译后的 `ps_5_0` DXBC 字节码并在 DOM 中绑定 `data-dalamud-material="myShader"`。

## 文档索引

- [UI-STYLE.zh-CN.md](UI-STYLE.zh-CN.md)（[English](UI-STYLE.md)）：涵盖 `shell`、`materials`、`controls` 与 `runtime` 四层 UI 规范，对应共享包 `@dalamud-dr/ui`。
- [MIGRATION.zh-CN.md](MIGRATION.zh-CN.md)（[English](MIGRATION.md)）：完整涵盖 `UI`/`UIRoot` 目录规范、预设尺寸（`WebWindowSizes`）、布局记忆（`RememberLayout`）、生命周期钩子、`IWebWindow.Bridge` 选型、`RegisterResourceHandler` 图标服务、插件侧 Addon 锚定、ImGui 对照表及旧版 Dalamud 反射回退方案。
