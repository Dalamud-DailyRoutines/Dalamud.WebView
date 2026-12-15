namespace WebViewExample.Bridge;

/// <summary>
/// Shared constants, route IDs, and channel identifiers between C# host and UI views.
/// </summary>
internal static class ExampleContracts
{
    public const string VirtualHostName = "wvexample.dalamud";
    public const string UiRootDirName = "UIRoot";
    public const string DevServerEnvVar = "WEBVIEWEXAMPLE_DEV_URL";

    public const string RouteHub = "hub";
    public const string RouteChrome = "chrome";
    public const string RouteMaterials = "materials";
    public const string RouteBridge = "bridge";
    public const string RouteGame = "game";
    public const string RouteAnchor = "anchor";
    public const string RouteSandbox = "sandbox";

    public const string CmdHubAction = "example.hub.action";
    public const string CmdSetLocale = "example.setLocale";
    public const string CmdPing = "example.ping";
    public const string CmdBumpCounter = "example.bumpCounter";
    public const string CmdBridgeStreamConfig = "example.bridge.streamConfig";
    public const string CmdSetMaterialsBlurScale = "example.materials.setBlurScale";
    public const string CmdAnchor = "example.anchor";
    public const string CmdSandboxConfig = "example.sandbox.config";
    public const string CmdSandboxModel = "example.sandbox.model";
    public const string CmdOpenMap = "game.openMap";

    public const string EventEcho = "example.echo";
    public const string EventNotice = "example.notice";

    public const string StateLocale = "example.locale";
    public const string StateHubStatus = "example.hub.status";
    public const string StateMaterialsConfig = "example.materials.config";
    public const string StateCounter = "example.counter";
    public const string StateBridgeStreamConfig = "example.bridge.streamConfig";
    public const string StateAnchorStatus = "example.anchor.status";
    public const string StateSandboxMeta = "example.sandbox.meta";

    public const string StreamMetrics = "example.metrics";
    public const string StreamSandbox = "example.sandbox";
    public const string StreamSandboxMap = "example.sandbox.map";
}

/// <summary>Rolling frame-time summary exposed to Hub status.</summary>
/// <param name="AvgFps">Mean frame rate over the rolling sample window.</param>
/// <param name="AvgMs">Mean frame delta in milliseconds.</param>
/// <param name="P95Ms">95th-percentile frame delta in milliseconds.</param>
/// <param name="FrameHistory">Ordered frame delta samples for sparklines.</param>
internal readonly record struct MetricsSnapshot(float AvgFps, float AvgMs, float P95Ms, float[] FrameHistory);
