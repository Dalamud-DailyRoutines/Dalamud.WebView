using System;
using System.Numerics;
using System.Text.Json;

using Dalamud.Game.Text.SeStringHandling.Payloads;
using Dalamud.Interface.WebView;
using Dalamud.Plugin;
using Dalamud.Plugin.Services;

using WebViewExample.Services;
using WebViewExample.Windows;

namespace WebViewExample.Bridge;

/// <summary>
/// Wires typed WebView RPC commands, event listeners, and locale broadcasting
/// between <see cref="ShowcaseWindowHost"/> and domain services.
/// </summary>
internal sealed class ExampleCommandRouter
{
    private readonly IDalamudPluginInterface pluginInterface;
    private readonly IFramework framework;
    private readonly IGameGui gameGui;
    private readonly Configuration config;
    private readonly ShowcaseWindowHost windows;
    private readonly ImGuiInteropWindow peerWindow;
    private readonly BenchmarkService benchmark;
    private readonly AddonInspector addonInspector;
    private readonly AddonAnchorController anchorController;
    private readonly ExampleSandboxStream sandboxStream;
    private readonly ExampleModelCache modelCache;

    private int ipcCounter;

    /// <summary>Gets the active target rate (Hz) for the 03 Bridge shared stream (0 means Max).</summary>
    public int BridgeStreamRateHz { get; private set; } = 30;

    /// <summary>Gets the active payload byte size for the 03 Bridge shared stream.</summary>
    public int BridgeStreamPayloadBytes { get; private set; } = 16;

    /// <summary>
    /// Initializes a new instance of the <see cref="ExampleCommandRouter"/> class.
    /// </summary>
    /// <param name="pluginInterface">Plugin interface for configuration persistence.</param>
    /// <param name="framework">Dalamud framework service for main-thread game calls.</param>
    /// <param name="gameGui">Dalamud game GUI service for opening map links.</param>
    /// <param name="config">Persisted plugin configuration.</param>
    /// <param name="windows">Showcase WebView window host.</param>
    /// <param name="peerWindow">ImGui interoperability window.</param>
    /// <param name="benchmark">Benchmark service.</param>
    /// <param name="addonInspector">In-game addon visibility inspector.</param>
    /// <param name="anchorController">Plugin-side addon anchor tracker.</param>
    /// <param name="sandboxStream">Live 3D sandbox binary serializer.</param>
    /// <param name="modelCache">Native Lumina model extractor.</param>
    public ExampleCommandRouter(
        IDalamudPluginInterface pluginInterface,
        IFramework framework,
        IGameGui gameGui,
        Configuration config,
        ShowcaseWindowHost windows,
        ImGuiInteropWindow peerWindow,
        BenchmarkService benchmark,
        AddonInspector addonInspector,
        AddonAnchorController anchorController,
        ExampleSandboxStream sandboxStream,
        ExampleModelCache modelCache)
    {
        this.pluginInterface = pluginInterface;
        this.framework = framework;
        this.gameGui = gameGui;
        this.config = config;
        this.windows = windows;
        this.peerWindow = peerWindow;
        this.benchmark = benchmark;
        this.addonInspector = addonInspector;
        this.anchorController = anchorController;
        this.sandboxStream = sandboxStream;
        this.modelCache = modelCache;

        this.windows.WindowCreated += this.OnWindowCreated;
    }

    /// <summary>Updates and broadcasts the active UI locale across all showcase windows.</summary>
    /// <param name="requestedLocale">Requested locale code (<c>zh-CN</c> or <c>en-US</c>).</param>
    /// <returns>Normalized active locale code.</returns>
    public string SetLocale(string? requestedLocale)
    {
        var normalized = string.Equals(requestedLocale, "zh-CN", StringComparison.OrdinalIgnoreCase)
            ? "zh-CN"
            : "en-US";
        this.config.Locale = normalized;
        this.config.Save(this.pluginInterface);
        this.windows.BroadcastState(ExampleContracts.StateLocale, new { locale = normalized });
        return normalized;
    }

    /// <summary>Builds the Control Hub status snapshot payload.</summary>
    /// <returns>Serializable status object matching <c>HubStatus</c> in UI.</returns>
    public object BuildHubStatusPayload()
    {
        var snap = this.benchmark.GetMetricsSnapshot();
        return new
        {
            fps = snap.AvgFps,
            avgMs = snap.AvgMs,
            p95Ms = snap.P95Ms,
            benchRunning = this.benchmark.IsRunning,
            blurScale = this.windows.MaterialsBlurScale,
            capabilities = this.windows.CapabilitiesSummary,
            locale = this.config.Locale,
            openWindows = new
            {
                chrome = this.windows.IsChromeOpen,
                materials = this.windows.IsMaterialsOpen,
                bridge = this.windows.IsBridgeOpen,
                game = this.windows.IsGameOpen,
                anchor = this.windows.IsAnchorOpen,
                sandbox = this.windows.IsSandboxOpen,
                peer = this.peerWindow.IsOpen,
            },
        };
    }

    private void OnWindowCreated(string route, IWebWindow win)
    {
        win.Bridge.SetState(ExampleContracts.StateLocale, new { locale = this.config.Locale });
        win.Bridge.RegisterCommand(ExampleContracts.CmdSetLocale, payload =>
        {
            var next = payload.ValueKind == JsonValueKind.Object
                       && payload.TryGetProperty("locale", out var lp)
                       && lp.ValueKind == JsonValueKind.String
                ? lp.GetString()
                : null;
            return new { locale = this.SetLocale(next) };
        });

        switch (route)
        {
            case ExampleContracts.RouteHub:
                this.WireHubWindow(win);
                break;
            case ExampleContracts.RouteMaterials:
                this.WireMaterialsWindow(win);
                break;
            case ExampleContracts.RouteBridge:
                this.WireBridgeWindow(win);
                break;
            case ExampleContracts.RouteGame:
                this.WireGameWindow(win);
                break;
            case ExampleContracts.RouteAnchor:
                this.WireAnchorWindow(win);
                break;
            case ExampleContracts.RouteSandbox:
                this.WireSandboxWindow(win);
                break;
        }
    }

    private void WireHubWindow(IWebWindow win)
    {
        win.Bridge.RegisterCommand(ExampleContracts.CmdHubAction, payload => this.HandleHubAction(win, payload));
        win.Bridge.SetState(ExampleContracts.StateHubStatus, this.BuildHubStatusPayload());
    }

    private void WireBridgeWindow(IWebWindow win)
    {
        win.Bridge.RegisterCommand(ExampleContracts.CmdPing, payload =>
        {
            if (payload.ValueKind == JsonValueKind.Object
                && payload.TryGetProperty("fail", out var failProp)
                && failProp.ValueKind == JsonValueKind.True)
            {
                throw new WebCommandException(
                    "EXAMPLE_SIMULATED_ERROR",
                    "Simulated structured command error",
                    new { source = "WebViewExample" });
            }

            return new
            {
                sentAt = payload.ValueKind == JsonValueKind.Object
                         && payload.TryGetProperty("sentAt", out var sp)
                         && sp.ValueKind == JsonValueKind.Number
                    ? sp.GetDouble()
                    : 0.0,
                hostUtc = DateTime.UtcNow.ToString("HH:mm:ss.fff"),
            };
        });
        win.Bridge.RegisterCommand(ExampleContracts.CmdBumpCounter, _ =>
        {
            var next = ++this.ipcCounter;
            win.Bridge.SetState(ExampleContracts.StateCounter, new { count = next });
            return new { count = next };
        });
        _ = win.Bridge.Listen(ExampleContracts.EventEcho, payload => win.Bridge.Emit(ExampleContracts.EventNotice, new
        {
            hostUtc = DateTime.UtcNow.ToString("HH:mm:ss"),
            echo = payload,
        }));
        win.Bridge.SetState(
            ExampleContracts.StateBridgeStreamConfig,
            new { rateHz = this.BridgeStreamRateHz, payloadBytes = this.BridgeStreamPayloadBytes });
        win.Bridge.RegisterCommand(ExampleContracts.CmdBridgeStreamConfig, payload =>
        {
            if (payload.ValueKind == JsonValueKind.Object)
            {
                if (payload.TryGetProperty("rateHz", out var rp) && rp.ValueKind == JsonValueKind.Number)
                {
                    var reqRate = rp.GetInt32();
                    if (reqRate is 0 or 15 or 30 or 60)
                        this.BridgeStreamRateHz = reqRate;
                }

                if (payload.TryGetProperty("payloadBytes", out var bp) && bp.ValueKind == JsonValueKind.Number)
                {
                    var reqBytes = bp.GetInt32();
                    if (reqBytes is 16 or 1024 or 16384 or 65536 or 262144)
                        this.BridgeStreamPayloadBytes = reqBytes;
                }
            }

            var snapshot = new
            {
                rateHz = this.BridgeStreamRateHz,
                payloadBytes = this.BridgeStreamPayloadBytes,
            };
            win.Bridge.SetState(ExampleContracts.StateBridgeStreamConfig, snapshot);
            return snapshot;
        });
        win.Bridge.SetState(ExampleContracts.StateCounter, new { count = this.ipcCounter });
    }

    private void WireMaterialsWindow(IWebWindow win)
    {
        win.Bridge.SetState(
            ExampleContracts.StateMaterialsConfig,
            new { blurScale = this.windows.MaterialsBlurScale });
        win.Bridge.RegisterCommand(ExampleContracts.CmdSetMaterialsBlurScale, payload =>
        {
            var scale = payload.ValueKind == JsonValueKind.Object
                        && payload.TryGetProperty("value", out var vp)
                        && vp.ValueKind == JsonValueKind.Number
                ? (float)vp.GetDouble()
                : this.windows.MaterialsBlurScale;
            this.windows.SetMaterialsBlurScale(scale);
            this.config.MaterialsBlurScale = this.windows.MaterialsBlurScale;
            this.config.Save(this.pluginInterface);
            return new { blurScale = this.windows.MaterialsBlurScale };
        });
    }

    private void WireGameWindow(IWebWindow win)
    {
        win.Bridge.RegisterCommand(ExampleContracts.CmdOpenMap, async payload =>
        {
            if (payload.ValueKind != JsonValueKind.Object)
                return new { opened = false };

            var territoryId = payload.TryGetProperty("territoryId", out var tp) && tp.ValueKind == JsonValueKind.Number
                ? tp.GetUInt32()
                : 0u;
            var mapId = payload.TryGetProperty("mapId", out var mp) && mp.ValueKind == JsonValueKind.Number
                ? mp.GetUInt32()
                : 0u;
            var x = payload.TryGetProperty("x", out var xp) && xp.ValueKind == JsonValueKind.Number
                ? (float)xp.GetDouble()
                : 0f;
            var z = payload.TryGetProperty("z", out var zp) && zp.ValueKind == JsonValueKind.Number
                ? (float)zp.GetDouble()
                : 0f;
            if (territoryId == 0 || mapId == 0)
                return new { opened = false };

            var opened = await this.framework.RunOnFrameworkThread(
                () => this.gameGui.OpenMapWithMapLink(new MapLinkPayload(territoryId, mapId, x, z)));
            return new { opened };
        });
    }

    private void WireAnchorWindow(IWebWindow win)
    {
        win.Bridge.SetState(
            ExampleContracts.StateAnchorStatus,
            new { addon = this.anchorController.ActiveAddonName });
        win.Bridge.RegisterCommand(ExampleContracts.CmdAnchor, payload =>
        {
            var addon = payload.ValueKind == JsonValueKind.Object
                        && payload.TryGetProperty("addon", out var ap)
                        && ap.ValueKind == JsonValueKind.String
                ? ap.GetString()
                : null;
            if (string.IsNullOrWhiteSpace(addon) || addon == "clear")
            {
                this.anchorController.Detach(win);
                return new { anchored = false, addon = (string?)null };
            }

            if (addon == "auto")
                addon = this.addonInspector.IsAddonVisible("_PartyList") ? "_PartyList" : "_NaviMap";

            var ptName = payload.TryGetProperty("point", out var pp) && pp.ValueKind == JsonValueKind.String
                ? pp.GetString()
                : null;
            var point = ptName switch
            {
                "TopRight" => ExampleAnchorPoint.TopRight,
                "BottomLeft" => ExampleAnchorPoint.BottomLeft,
                "BottomRight" => ExampleAnchorPoint.BottomRight,
                _ => ExampleAnchorPoint.TopLeft,
            };
            var offset = point switch
            {
                ExampleAnchorPoint.TopRight => new Vector2(10f, 0f),
                ExampleAnchorPoint.BottomLeft => new Vector2(0f, 10f),
                ExampleAnchorPoint.BottomRight => new Vector2(10f, 10f),
                _ => new Vector2(-(win.Size?.X ?? 460f) - 10f, 0f),
            };
            this.anchorController.Attach(win, addon, point, offset);
            return new { anchored = true, addon };
        });
    }

    private void WireSandboxWindow(IWebWindow win)
    {
        win.Ready += () => this.sandboxStream.InvalidateMapCache();
        win.Bridge.RegisterCommand(ExampleContracts.CmdSandboxConfig, payload =>
        {
            var range = payload.ValueKind == JsonValueKind.Object
                        && payload.TryGetProperty("range", out var rp)
                        && rp.ValueKind == JsonValueKind.Number
                ? (float)rp.GetDouble()
                : this.sandboxStream.MaxRange;
            var cap = payload.ValueKind == JsonValueKind.Object
                      && payload.TryGetProperty("maxEntities", out var cp)
                      && cp.ValueKind == JsonValueKind.Number
                ? cp.GetInt32()
                : this.sandboxStream.MaxEntityLimit;
            this.sandboxStream.SetLimits(range, cap);
            return new { range = this.sandboxStream.MaxRange, maxEntities = this.sandboxStream.MaxEntityLimit };
        });
        win.Bridge.RegisterCommand(ExampleContracts.CmdSandboxModel, payload =>
        {
            var modelCharaId = payload.ValueKind == JsonValueKind.Object
                               && payload.TryGetProperty("modelCharaId", out var mp)
                               && mp.ValueKind == JsonValueKind.Number
                ? mp.GetInt32()
                : 0;
            return this.modelCache.GetOrBuildModelPayload(modelCharaId);
        });
    }

    private object HandleHubAction(IWebWindow hubWindow, JsonElement payload)
    {
        var action = payload.ValueKind == JsonValueKind.Object
                     && payload.TryGetProperty("action", out var ap)
                     && ap.ValueKind == JsonValueKind.String
            ? ap.GetString()
            : null;
        switch (action)
        {
            case "toggle":
            {
                var target = payload.TryGetProperty("target", out var tp) && tp.ValueKind == JsonValueKind.String
                    ? tp.GetString()?.ToLowerInvariant()
                    : null;
                if (target is not null)
                    this.ToggleTarget(target);
                break;
            }

            case "openAll":
                this.windows.OpenAllShowcases();
                break;
            case "closeAll":
                this.windows.CloseAll(includeHub: false);
                this.peerWindow.IsOpen = false;
                break;
            case "overlap":
                this.peerWindow.ApplyOverlapGeometry();
                this.windows.PositionChromeForOverlap();
                break;
            case "bench":
                this.benchmark.Start(5);
                break;
            case "setLocale" when payload.TryGetProperty("locale", out var lp)
                                  && lp.ValueKind == JsonValueKind.String:
                this.SetLocale(lp.GetString());
                break;
            case "setSize" when payload.TryGetProperty("width", out var wp)
                                && payload.TryGetProperty("height", out var hp)
                                && wp.ValueKind == JsonValueKind.Number
                                && hp.ValueKind == JsonValueKind.Number:
                hubWindow.Size = new Vector2(
                    Math.Clamp((float)wp.GetDouble(), 360f, 1280f),
                    Math.Clamp((float)hp.GetDouble(), 300f, 960f));
                break;
        }

        hubWindow.Bridge.SetState(ExampleContracts.StateHubStatus, this.BuildHubStatusPayload());
        return new { ok = true };
    }

    private void ToggleTarget(string target)
    {
        if (target == "peer")
            this.peerWindow.Toggle();
        else
            this.windows.ToggleRoute(target);
    }
}
