using System;
using System.IO;
using System.Numerics;

using Dalamud.Game.Command;
using Dalamud.Interface.WebView;
using Dalamud.Interface.Windowing;
using Dalamud.Plugin;
using Dalamud.Plugin.Services;

namespace MyWebViewPlugin;

/// <summary>
/// Minimal starter WebView plugin assembling window setup, virtual-host/HMR routing, and RPC/state channels.
/// </summary>
public sealed class Plugin : IDalamudPlugin
{
    private const string CommandName = "/mywv";
    private const string VirtualHostName = "mywv.dalamud";

    private readonly ICommandManager commandManager;
    private readonly IDalamudPluginInterface pluginInterface;
    private readonly IWebWindow mainWindow;
    private int counter;

    /// <summary>
    /// Initializes a new instance of the <see cref="Plugin"/> class.
    /// </summary>
    public Plugin(
        IDalamudPluginInterface pluginInterface,
        ICommandManager commandManager,
        IWebViewProvider webViewProvider)
    {
        this.pluginInterface = pluginInterface;
        this.commandManager = commandManager;

        var baseDir = this.pluginInterface.AssemblyLocation.DirectoryName ?? AppContext.BaseDirectory;
        var uiRootPath = Path.Combine(baseDir, "UIRoot");
        var devUrl = Environment.GetEnvironmentVariable("MYWEBVIEWPLUGIN_DEV_URL");
        var entryUrl = !string.IsNullOrWhiteSpace(devUrl)
            ? devUrl.TrimEnd('/')
            : $"https://{VirtualHostName}/index.html";

        this.mainWindow = webViewProvider.CreateWindow(new WebWindowOptions(
            Title: "MyWebViewPlugin###MyWebViewMain",
            InitialSize: WebWindowSizes.Sm,
            SizeConstraints: new WindowSizeConstraints
            {
                MinimumSize = new Vector2(360f, 280f),
                MaximumSize = new Vector2(1040f, 800f),
            },
            VirtualHostName: VirtualHostName,
            VirtualHostFolderPath: uiRootPath)
        {
            ShowTitleBar = false,
            ShowBorder = false,
            TransparentBackground = true,
            AllowBackgroundBlur = true,
            RememberLayout = true,
        });

        // navigate once upfront so reopening after idle surface GC preserves route state
        this.mainWindow.Navigate(entryUrl);
        this.mainWindow.VisibilityChanged += visible => this.mainWindow.IsAudioMuted = !visible;
        this.mainWindow.Bridge.RegisterCommand(
            "app.ping",
            _ => new { utc = DateTime.UtcNow.ToString("HH:mm:ss.fff") });
        this.mainWindow.Bridge.RegisterCommand("app.bump", _ =>
        {
            var next = ++this.counter;
            this.mainWindow.Bridge.SetState("app.counter", new { count = next });
            return new { count = next };
        });
        this.mainWindow.Bridge.SetState("app.counter", new { count = this.counter });

        this.commandManager.AddHandler(CommandName, new CommandInfo(this.OnCommand)
        {
            HelpMessage = "Toggle the MyWebViewPlugin starter window (/mywv).",
        });
        this.pluginInterface.UiBuilder.OpenMainUi += this.OnOpenMainUi;
    }

    /// <inheritdoc/>
    public void Dispose()
    {
        this.pluginInterface.UiBuilder.OpenMainUi -= this.OnOpenMainUi;
        this.commandManager.RemoveHandler(CommandName);
        this.mainWindow.Dispose();
    }

    private void OnCommand(string command, string args) =>
        this.mainWindow.Toggle();

    private void OnOpenMainUi() =>
        this.mainWindow.IsOpen = true;
}
