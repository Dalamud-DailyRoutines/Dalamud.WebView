using System;

using Dalamud.Game.Command;
using Dalamud.Plugin;
using Dalamud.Plugin.Services;

using WebViewExample.Bridge;
using WebViewExample.Services;
using WebViewExample.Windows;

namespace WebViewExample;

/// <summary>
/// Reference Dalamud WebView plugin entrypoint assembling Services, Windows, and Bridge layers.
/// </summary>
public sealed class Plugin : IDalamudPlugin
{
    private const string CommandName = "/wvexample";

    private readonly IDalamudPluginInterface pluginInterface;
    private readonly ICommandManager commandManager;
    private readonly IFramework framework;
    private readonly Dalamud.Interface.Windowing.WindowSystem windowSystem = new("WebViewExample");

    private readonly Configuration config;
    private readonly ShowcaseWindowHost windows;
    private readonly ImGuiInteropWindow peerWindow;
    private readonly BenchmarkService benchmark;
    private readonly AddonAnchorController anchorController;
    private readonly ExampleCommandRouter router;
    private readonly ExampleStateSyncService stateSync;

    /// <summary>
    /// Initializes a new instance of the <see cref="Plugin"/> class.
    /// </summary>
    public Plugin(
        IDalamudPluginInterface pluginInterface,
        ICommandManager commandManager,
        IFramework framework,
        IPluginLog log,
        IWebViewProvider webViewProvider,
        IGameGui gameGui,
        IClientState clientState,
        IObjectTable objectTable,
        ITargetManager targetManager,
        IDataManager dataManager,
        ITextureProvider textureProvider)
    {
        this.pluginInterface = pluginInterface;
        this.commandManager = commandManager;
        this.framework = framework;

        this.config = Configuration.LoadOrCreate(this.pluginInterface);
        this.benchmark = new BenchmarkService(log);
        var addonInspector = new AddonInspector(gameGui);
        this.anchorController = new AddonAnchorController(gameGui);
        var iconResourceHandler = new ExampleIconResourceHandler(textureProvider, dataManager);
        var sandboxStream = new ExampleSandboxStream(clientState, objectTable, targetManager, dataManager);
        var modelCache = new ExampleModelCache(dataManager, log);

        this.windows = new ShowcaseWindowHost(
            this.pluginInterface,
            webViewProvider,
            iconResourceHandler,
            this.config.MaterialsBlurScale);
        this.peerWindow = new ImGuiInteropWindow(this.windows)
        {
            IsOpen = false,
        };
        this.router = new ExampleCommandRouter(
            this.pluginInterface,
            this.framework,
            gameGui,
            this.config,
            this.windows,
            this.peerWindow,
            this.benchmark,
            addonInspector,
            this.anchorController,
            sandboxStream,
            modelCache);
        this.stateSync = new ExampleStateSyncService(this.windows, this.benchmark, sandboxStream, this.router);

        this.windowSystem.AddWindow(this.peerWindow);
        this.commandManager.AddHandler(CommandName, new CommandInfo(this.OnCommand)
        {
            HelpMessage =
                "WebViewExample (/wvexample [open hub|chrome|materials|bridge|game|anchor|sandbox|all|"
                + "close|interop|locale|bench]).",
        });

        this.pluginInterface.UiBuilder.Draw += this.OnDraw;
        this.pluginInterface.UiBuilder.OpenMainUi += this.OnOpenMainUi;
        this.framework.Update += this.OnFrameworkUpdate;
    }

    /// <inheritdoc/>
    public void Dispose()
    {
        this.framework.Update -= this.OnFrameworkUpdate;
        this.pluginInterface.UiBuilder.OpenMainUi -= this.OnOpenMainUi;
        this.pluginInterface.UiBuilder.Draw -= this.OnDraw;
        this.commandManager.RemoveHandler(CommandName);

        this.windowSystem.RemoveAllWindows();
        this.windows.Dispose();
    }

    private void OnCommand(string command, string args)
    {
        var parts = args.Trim().Split(' ', StringSplitOptions.RemoveEmptyEntries);
        if (parts.Length == 0)
        {
            this.windows.ToggleRoute(ExampleContracts.RouteHub);
            return;
        }

        var sub = parts[0].ToLowerInvariant();
        if (sub is "interop" or "peer")
        {
            this.peerWindow.Toggle();
            return;
        }

        if (sub == "open")
        {
            var which = parts.Length > 1 ? parts[1].ToLowerInvariant() : ExampleContracts.RouteHub;
            if (which == "all")
            {
                this.windows.OpenRoute(ExampleContracts.RouteHub);
                this.windows.OpenAllShowcases();
            }
            else
            {
                this.windows.OpenRoute(which);
            }

            return;
        }

        if (sub == "close")
        {
            this.windows.CloseAll(includeHub: true);
            this.peerWindow.IsOpen = false;
            return;
        }

        if (sub == "locale" && parts.Length > 1)
        {
            this.router.SetLocale(parts[1]);
            return;
        }

        if (sub == "layout" && parts.Length > 1 && parts[1].Equals("overlap", StringComparison.OrdinalIgnoreCase))
        {
            this.peerWindow.ApplyOverlapGeometry();
            this.windows.PositionChromeForOverlap();
            return;
        }

        if (sub == "bench")
        {
            var sec = parts.Length > 1 && int.TryParse(parts[1], out var parsed) ? parsed : 5;
            this.benchmark.Start(sec);
        }
    }

    private void OnDraw()
    {
        this.anchorController.Update(this.windows.AnchorWindow);
        this.stateSync.TickOnDraw();
        this.windowSystem.Draw();
    }

    private void OnOpenMainUi() =>
        this.windows.OpenRoute(ExampleContracts.RouteHub);

    private void OnFrameworkUpdate(IFramework framework)
    {
        this.benchmark.RecordFrame((float)framework.UpdateDelta.TotalMilliseconds);
        this.benchmark.FinishIfDue(
            this.pluginInterface.ConfigDirectory.FullName,
            this.windows.CapabilitiesSummary,
            this.peerWindow.ImGuiClicks);
    }
}
