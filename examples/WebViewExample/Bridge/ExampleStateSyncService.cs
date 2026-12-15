using System;
using System.Diagnostics;

using WebViewExample.Services;
using WebViewExample.Windows;

namespace WebViewExample.Bridge;

/// <summary>
/// Publishes frame-paced binary streams and throttled JSON state snapshots to open showcase windows.
/// </summary>
internal sealed class ExampleStateSyncService
{
    private readonly ShowcaseWindowHost windows;
    private readonly BenchmarkService benchmark;
    private readonly ExampleSandboxStream sandboxStream;
    private readonly ExampleCommandRouter router;
    private byte[] streamMetricsBuffer = new byte[16];

    private int streamFrameCounter;
    private long lastStreamStamp;
    private long lastSandboxTickMs;
    private long lastSandboxMetaTickMs;
    private long lastHubTickMs;

    /// <summary>
    /// Initializes a new instance of the <see cref="ExampleStateSyncService"/> class.
    /// </summary>
    /// <param name="windows">Showcase WebView window host.</param>
    /// <param name="benchmark">Frame-time metrics provider.</param>
    /// <param name="sandboxStream">Live 3D sandbox serializer.</param>
    /// <param name="router">Command router providing Hub status snapshots.</param>
    public ExampleStateSyncService(
        ShowcaseWindowHost windows,
        BenchmarkService benchmark,
        ExampleSandboxStream sandboxStream,
        ExampleCommandRouter router)
    {
        this.windows = windows;
        this.benchmark = benchmark;
        this.sandboxStream = sandboxStream;
        this.router = router;
    }

    /// <summary>Publishes active streams and state channels for the current UI draw tick.</summary>
    public void TickOnDraw()
    {
        var nowMs = Environment.TickCount64;
        if (this.windows.BridgeWindow is { IsVisible: true } bridge)
        {
            var rateHz = this.router.BridgeStreamRateHz;
            var payloadBytes = this.router.BridgeStreamPayloadBytes;
            var nowStamp = Stopwatch.GetTimestamp();
            var elapsedSec = (nowStamp - this.lastStreamStamp) / (double)Stopwatch.Frequency;
            if (rateHz <= 0 || elapsedSec >= (1.0 / rateHz) - 0.0005)
            {
                this.lastStreamStamp = nowStamp;
                if (this.streamMetricsBuffer.Length != payloadBytes)
                {
                    this.streamMetricsBuffer = new byte[payloadBytes];
                    for (var i = 16; i < payloadBytes - 1; i++)
                        this.streamMetricsBuffer[i] = (byte)(i & 0xFF);
                }

                this.streamFrameCounter++;
                BitConverter.TryWriteBytes(this.streamMetricsBuffer.AsSpan(0, 4), this.benchmark.LatestAvgFps);
                BitConverter.TryWriteBytes(this.streamMetricsBuffer.AsSpan(4, 4), this.benchmark.LatestFrameMs);
                BitConverter.TryWriteBytes(
                    this.streamMetricsBuffer.AsSpan(8, 4),
                    (float)(nowMs % 3_600_000L) / 1000f);
                BitConverter.TryWriteBytes(this.streamMetricsBuffer.AsSpan(12, 4), (float)this.streamFrameCounter);
                if (payloadBytes > 16)
                    this.streamMetricsBuffer[payloadBytes - 1] = (byte)(this.streamFrameCounter & 0xFF);

                bridge.Bridge.PublishStream(ExampleContracts.StreamMetrics, this.streamMetricsBuffer);
            }
        }

        if (this.windows.SandboxWindow is { IsVisible: true } sandbox && nowMs - this.lastSandboxTickMs >= 33)
        {
            this.lastSandboxTickMs = nowMs;
            sandbox.Bridge.PublishStream(ExampleContracts.StreamSandbox, this.sandboxStream.BuildPacket());
            if (this.sandboxStream.TryGetUpdatedMapPacket(out var mapPacket))
                sandbox.Bridge.PublishStream(ExampleContracts.StreamSandboxMap, mapPacket);

            if (nowMs - this.lastSandboxMetaTickMs >= 250)
            {
                this.lastSandboxMetaTickMs = nowMs;
                if (this.sandboxStream.TryGetUpdatedMeta(out var meta))
                    sandbox.Bridge.SetState(ExampleContracts.StateSandboxMeta, meta);
            }
        }

        if (this.windows.HubWindow is { IsVisible: true } hub && nowMs - this.lastHubTickMs >= 250)
        {
            this.lastHubTickMs = nowMs;
            hub.Bridge.SetState(ExampleContracts.StateHubStatus, this.router.BuildHubStatusPayload());
        }
    }
}
