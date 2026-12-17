using System;
using System.IO;
using System.Numerics;

using Dalamud.Interface.WebView;
using Dalamud.Interface.Windowing;
using Dalamud.Plugin;
using Dalamud.Plugin.Services;

using WebViewExample.Bridge;
using WebViewExample.Services;

namespace WebViewExample.Windows;

/// <summary>
/// Manages lifecycle, virtual-host/HMR routing, shared state broadcast, and options for showcase
/// WebView windows.
/// </summary>
internal sealed class ShowcaseWindowHost : IDisposable
{
    private readonly IDalamudPluginInterface pluginInterface;
    private readonly IWebViewProvider webViewProvider;
    private readonly ExampleIconResourceHandler iconResourceHandler;
    private readonly string uiRootPath;
    private readonly string? devServerUrl;

    private IWebWindow? hub;
    private IWebWindow? chrome;
    private IWebWindow? materials;
    private IWebWindow? bridge;
    private IWebWindow? game;
    private IWebWindow? anchor;
    private IWebWindow? sandbox;

    /// <summary>
    /// Initializes a new instance of the <see cref="ShowcaseWindowHost"/> class.
    /// </summary>
    /// <param name="pluginInterface">Dalamud plugin interface used to locate UIRoot.</param>
    /// <param name="webViewProvider">Scoped WebView provider service.</param>
    /// <param name="iconResourceHandler">Plugin-side Lumina icon resource handler.</param>
    /// <param name="materialsBlurScale">Initial blur multiplier restored from configuration.</param>
    public ShowcaseWindowHost(
        IDalamudPluginInterface pluginInterface,
        IWebViewProvider webViewProvider,
        ExampleIconResourceHandler iconResourceHandler,
        float materialsBlurScale = 1.0f)
    {
        this.pluginInterface = pluginInterface;
        this.webViewProvider = webViewProvider;
        this.iconResourceHandler = iconResourceHandler;
        this.MaterialsBlurScale = Math.Clamp(materialsBlurScale, 0f, 2f);
        var baseDir = this.pluginInterface.AssemblyLocation.DirectoryName ?? AppContext.BaseDirectory;
        this.uiRootPath = Path.Combine(baseDir, ExampleContracts.UiRootDirName);
        this.devServerUrl = Environment.GetEnvironmentVariable(ExampleContracts.DevServerEnvVar);
    }

    /// <summary>Raised when a showcase window is lazily constructed for route wiring.</summary>
    public event Action<string, IWebWindow>? WindowCreated;

    /// <summary>Gets whether the Control Hub window is open.</summary>
    public bool IsHubOpen => this.hub is { IsOpen: true };

    /// <summary>Gets whether the 01 Chrome &amp; Flags window is open.</summary>
    public bool IsChromeOpen => this.chrome is { IsOpen: true };

    /// <summary>Gets whether the 02 Materials &amp; Motion window is open.</summary>
    public bool IsMaterialsOpen => this.materials is { IsOpen: true };

    /// <summary>Gets whether the 03 Host Bridge window is open.</summary>
    public bool IsBridgeOpen => this.bridge is { IsOpen: true };

    /// <summary>Gets whether the 04 Game Integration window is open.</summary>
    public bool IsGameOpen => this.game is { IsOpen: true };

    /// <summary>Gets whether the 05 Addon Anchor window is open.</summary>
    public bool IsAnchorOpen => this.anchor is { IsOpen: true };

    /// <summary>Gets whether the 06 3D Tactical Diorama window is open.</summary>
    public bool IsSandboxOpen => this.sandbox is { IsOpen: true };

    /// <summary>Gets the 00 Control Hub handle if created.</summary>
    public IWebWindow? HubWindow => this.hub;

    /// <summary>Gets the 02 Materials &amp; Motion handle if created.</summary>
    public IWebWindow? MaterialsWindow => this.materials;

    /// <summary>Gets the 03 Host Bridge handle if created.</summary>
    public IWebWindow? BridgeWindow => this.bridge;

    /// <summary>Gets the 05 Addon Anchor handle if created.</summary>
    public IWebWindow? AnchorWindow => this.anchor;

    /// <summary>Gets the 06 3D Tactical Diorama handle if created.</summary>
    public IWebWindow? SandboxWindow => this.sandbox;

    /// <summary>Gets the blur strength multiplier applied to 02 Materials regions.</summary>
    public float MaterialsBlurScale { get; private set; }

    /// <summary>Gets a compact summary of active WebView runtime capabilities.</summary>
    public string CapabilitiesSummary
    {
        get
        {
            var caps = this.webViewProvider.GetCapabilities();
            return $"CEF installed={caps.IsCEFRuntimeInstalled} zeroCopy={caps.SupportsDX11ZeroCopy}";
        }
    }

    /// <summary>Resolves the URL for a hash route, preferring the dev server when configured.</summary>
    /// <param name="hashRoute">Hash route fragment (for example <c>hub</c> or <c>sandbox</c>).</param>
    /// <returns>Navigable HTTP/HTTPS URL.</returns>
    public string ResolveRouteUrl(string hashRoute) =>
        !string.IsNullOrWhiteSpace(this.devServerUrl)
            ? $"{this.devServerUrl.TrimEnd('/')}/#{hashRoute}"
            : $"https://{ExampleContracts.VirtualHostName}/index.html#{hashRoute}";

    /// <summary>Broadcasts a reactive state channel payload to every instantiated showcase window.</summary>
    /// <param name="channel">State channel name.</param>
    /// <param name="payload">Serializable payload object.</param>
    public void BroadcastState(string channel, object payload)
    {
        this.hub?.Bridge.SetState(channel, payload);
        this.chrome?.Bridge.SetState(channel, payload);
        this.materials?.Bridge.SetState(channel, payload);
        this.bridge?.Bridge.SetState(channel, payload);
        this.game?.Bridge.SetState(channel, payload);
        this.anchor?.Bridge.SetState(channel, payload);
        this.sandbox?.Bridge.SetState(channel, payload);
    }

    /// <summary>Toggles a showcase window by route key (<c>hub</c>, <c>chrome</c>, etc.).</summary>
    /// <param name="route">Route key.</param>
    public void ToggleRoute(string route)
    {
        var win = this.EnsureRouteWindow(route);
        win?.Toggle();
    }

    /// <summary>Opens a showcase window by route key (<c>hub</c>, <c>chrome</c>, etc.).</summary>
    /// <param name="route">Route key.</param>
    public void OpenRoute(string route)
    {
        var win = this.EnsureRouteWindow(route);
        if (win is not null)
            win.IsOpen = true;
    }

    /// <summary>Opens all showcase windows (01..06).</summary>
    public void OpenAllShowcases()
    {
        this.OpenRoute(ExampleContracts.RouteChrome);
        this.OpenRoute(ExampleContracts.RouteMaterials);
        this.OpenRoute(ExampleContracts.RouteBridge);
        this.OpenRoute(ExampleContracts.RouteGame);
        this.OpenRoute(ExampleContracts.RouteAnchor);
        this.OpenRoute(ExampleContracts.RouteSandbox);
    }

    /// <summary>Closes all showcase windows (01..06), optionally keeping the Control Hub.</summary>
    /// <param name="includeHub">True to close the Control Hub window as well.</param>
    public void CloseAll(bool includeHub)
    {
        if (includeHub && this.hub is not null)
            this.hub.IsOpen = false;
        if (this.chrome is not null)
            this.chrome.IsOpen = false;
        if (this.materials is not null)
            this.materials.IsOpen = false;
        if (this.bridge is not null)
            this.bridge.IsOpen = false;
        if (this.game is not null)
            this.game.IsOpen = false;
        if (this.anchor is not null)
            this.anchor.IsOpen = false;
        if (this.sandbox is not null)
            this.sandbox.IsOpen = false;
    }

    /// <summary>Moves 01 Chrome to a deterministic overlap rectangle beside ImGuiInteropWindow.</summary>
    public void PositionChromeForOverlap()
    {
        var win = this.EnsureRouteWindow(ExampleContracts.RouteChrome);
        if (win is null)
            return;

        win.Position = new Vector2(420f, 220f);
        win.Size = new Vector2(560f, 470f);
        win.IsOpen = true;
        win.BringToFront();
    }

    /// <summary>Updates the blur multiplier for 02 Materials and pushes state when created.</summary>
    /// <param name="scale">Multiplier clamped to <c>[0, 2]</c>.</param>
    public void SetMaterialsBlurScale(float scale)
    {
        this.MaterialsBlurScale = Math.Clamp(scale, 0f, 2f);
        this.materials?.Bridge.SetState(
            ExampleContracts.StateMaterialsConfig,
            new { blurScale = this.MaterialsBlurScale });
    }

    /// <summary>Returns the existing or lazily created showcase window for a route.</summary>
    /// <param name="route">Route key.</param>
    /// <returns>The resolved window, or null when <paramref name="route"/> is unknown.</returns>
    public IWebWindow? EnsureRouteWindow(string route) =>
        route switch
        {
            ExampleContracts.RouteHub => this.EnsureWindow(
                ref this.hub,
                "WebViewExample - Control Hub###WebViewExampleHub",
                new Vector2(640f, 460f),
                ExampleContracts.RouteHub,
                Bounds(380f, 360f, 1120f, 840f)),
            ExampleContracts.RouteChrome => this.EnsureWindow(
                ref this.chrome,
                "01 - Chrome & Flags###WebViewExampleChrome",
                new Vector2(560f, 470f),
                ExampleContracts.RouteChrome,
                Bounds(360f, 340f, 1040f, 820f)),
            ExampleContracts.RouteMaterials or "fx" => this.EnsureWindow(
                ref this.materials,
                "02 - Materials & Motion###WebViewExampleMaterials",
                new Vector2(560f, 440f),
                ExampleContracts.RouteMaterials,
                Bounds(360f, 320f, 1100f, 860f)),
            ExampleContracts.RouteBridge => this.EnsureWindow(
                ref this.bridge,
                "03 - Host Bridge###WebViewExampleBridge",
                new Vector2(700f, 430f),
                ExampleContracts.RouteBridge,
                Bounds(380f, 390f, 1150f, 760f)),
            ExampleContracts.RouteGame => this.EnsureWindow(
                ref this.game,
                "04 - Game Integration###WebViewExampleGame",
                new Vector2(640f, 470f),
                ExampleContracts.RouteGame,
                Bounds(380f, 380f, 1100f, 820f)),
            ExampleContracts.RouteAnchor => this.EnsureWindow(
                ref this.anchor,
                "05 - Addon Anchor###WebViewExampleAnchor",
                new Vector2(480f, 235f),
                ExampleContracts.RouteAnchor,
                Bounds(360f, 220f, 860f, 420f)),
            ExampleContracts.RouteSandbox => this.EnsureWindow(
                ref this.sandbox,
                "06 - 3D Tactical Diorama###WebViewExampleSandbox",
                new Vector2(580f, 470f),
                ExampleContracts.RouteSandbox,
                Bounds(400f, 300f, 1400f, 1100f)),
            _ => null,
        };

    /// <inheritdoc/>
    public void Dispose()
    {
        this.hub?.Dispose();
        this.chrome?.Dispose();
        this.materials?.Dispose();
        this.bridge?.Dispose();
        this.game?.Dispose();
        this.anchor?.Dispose();
        this.sandbox?.Dispose();
    }

    private IWebWindow EnsureWindow(
        ref IWebWindow? slot,
        string title,
        Vector2 initialSize,
        string route,
        WindowSizeConstraints? sizeConstraints)
    {
        if (slot is not null)
            return slot;

        var win = this.webViewProvider.CreateWindow(new WebWindowOptions(
            Title: title,
            InitialSize: initialSize,
            SizeConstraints: sizeConstraints,
            VirtualHostName: ExampleContracts.VirtualHostName,
            VirtualHostFolderPath: this.uiRootPath,
            BackgroundColorRgba: 0x00000000)
        {
            ShowTitleBar = false,
            ShowBorder = false,
            TransparentBackground = true,
            AllowBackgroundBlur = true,
        });
        win.RegisterResourceHandler("icons", this.iconResourceHandler.HandleAsync);
        win.VisibilityChanged += visible => win.IsAudioMuted = !visible;
        // navigate once upfront so reopening after idle surface GC preserves route state
        win.Navigate(this.ResolveRouteUrl(route));
        slot = win;
        this.WindowCreated?.Invoke(route, win);
        return win;
    }

    private static WindowSizeConstraints Bounds(float minW, float minH, float maxW, float maxH) =>
        new()
        {
            MinimumSize = new Vector2(minW, minH),
            MaximumSize = new Vector2(maxW, maxH),
        };
}
