using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Diagnostics;
using System.IO;
using System.Text.Json;

using Dalamud.Plugin.Services;

using WebViewExample.Bridge;

namespace WebViewExample.Services;

/// <summary>
/// Tracks rolling frame-time metrics and executes timed CPU/memory benchmark runs.
/// </summary>
internal sealed class BenchmarkService
{
    private const int RollingWindowSize = 120;

    private readonly IPluginLog log;
    private readonly float[] rollingFrameMs = new float[RollingWindowSize];
    private readonly List<double> benchSamplesMs = [];

    private int rollingIndex;
    private int rollingCount;
    private bool benchRunning;
    private Stopwatch? benchTimer;
    private double benchDurationSec;
    private double benchLastCpuSec;

    /// <summary>
    /// Initializes a new instance of the <see cref="BenchmarkService"/> class.
    /// </summary>
    /// <param name="log">Plugin log service.</param>
    public BenchmarkService(IPluginLog log)
    {
        this.log = log;
    }

    /// <summary>Gets the latest sampled frame time in milliseconds.</summary>
    public float LatestFrameMs { get; private set; } = 16.6f;

    /// <summary>Gets the exponential moving average FPS.</summary>
    public float LatestAvgFps { get; private set; } = 60f;

    /// <summary>Gets whether a timed benchmark pass is currently active.</summary>
    public bool IsRunning => this.benchRunning;

    /// <summary>Records one frame delta in milliseconds.</summary>
    /// <param name="dtMs">Frame delta time in milliseconds.</param>
    public void RecordFrame(float dtMs)
    {
        if (dtMs is <= 0.05f or >= 1000f)
            return;

        this.LatestFrameMs = dtMs;
        this.LatestAvgFps = this.LatestAvgFps <= 0f
            ? (1000f / dtMs)
            : ((this.LatestAvgFps * 0.9f) + ((1000f / dtMs) * 0.1f));
        this.rollingFrameMs[this.rollingIndex] = dtMs;
        this.rollingIndex = (this.rollingIndex + 1) % RollingWindowSize;
        this.rollingCount = Math.Min(RollingWindowSize, this.rollingCount + 1);
        if (this.benchRunning)
            this.benchSamplesMs.Add(dtMs);
    }

    /// <summary>Returns rolling frame-time percentiles for the Hub and ImGui HUD.</summary>
    /// <returns>Rolling frame-time snapshot.</returns>
    public MetricsSnapshot GetMetricsSnapshot()
    {
        var count = this.rollingCount;
        if (count == 0)
            return new MetricsSnapshot(0f, 0f, 0f, []);

        var copy = new float[count];
        var sum = 0f;
        for (var i = 0; i < count; i++)
        {
            var idx = (this.rollingIndex - count + i + RollingWindowSize) % RollingWindowSize;
            var val = this.rollingFrameMs[idx];
            copy[i] = val;
            sum += val;
        }

        var avgMs = sum / count;
        var sorted = (float[])copy.Clone();
        Array.Sort(sorted);
        var p95Ms = sorted[Math.Min(count - 1, (int)(count * 0.95f))];
        var avgFps = avgMs > 0.01f ? 1000f / avgMs : 0f;
        return new MetricsSnapshot(avgFps, avgMs, p95Ms, copy);
    }

    /// <summary>Starts a frame-time and CPU benchmark pass over the given duration in seconds.</summary>
    /// <param name="durationSeconds">Benchmark duration clamped between 1 and 60 seconds.</param>
    public void Start(int durationSeconds)
    {
        this.benchSamplesMs.Clear();
        this.benchDurationSec = Math.Clamp(durationSeconds, 1, 60);
        this.benchTimer = Stopwatch.StartNew();
        this.benchLastCpuSec = Process.GetCurrentProcess().TotalProcessorTime.TotalSeconds;
        this.benchRunning = true;
        this.log.Information("[WebViewExample] Benchmark started duration={Sec}s", this.benchDurationSec);
    }

    /// <summary>Finalizes and writes the benchmark JSON report when the active timer expires.</summary>
    /// <param name="configDir">Plugin configuration directory.</param>
    /// <param name="capabilities">Current WebView capability summary.</param>
    /// <param name="imguiClicks">Total ImGui Z-probe clicks recorded.</param>
    public void FinishIfDue(string configDir, string capabilities, int imguiClicks)
    {
        if (!this.benchRunning
            || this.benchTimer is not { } timer
            || timer.Elapsed.TotalSeconds < this.benchDurationSec)
        {
            return;
        }

        this.Finish(timer.Elapsed.TotalSeconds, configDir, capabilities, imguiClicks);
    }

    private void Finish(
        double elapsedSec,
        string configDir,
        string capabilities,
        int imguiClicks)
    {
        this.benchRunning = false;
        this.benchTimer?.Stop();

        var cpuNow = Process.GetCurrentProcess().TotalProcessorTime.TotalSeconds;
        var cpuPct = elapsedSec > 0 ? ((cpuNow - this.benchLastCpuSec) / elapsedSec) * 100.0 : 0.0;

        this.benchSamplesMs.Sort();
        var count = this.benchSamplesMs.Count;
        double avgMs = 0, p50Ms = 0, p95Ms = 0, p99Ms = 0, avgFps = 0;
        if (count > 0)
        {
            double sum = 0;
            foreach (var sample in this.benchSamplesMs)
                sum += sample;

            avgMs = sum / count;
            p50Ms = this.benchSamplesMs[(int)(count * 0.50)];
            p95Ms = this.benchSamplesMs[Math.Min(count - 1, (int)(count * 0.95))];
            p99Ms = this.benchSamplesMs[Math.Min(count - 1, (int)(count * 0.99))];
            avgFps = avgMs > 0.01 ? 1000.0 / avgMs : 0.0;
        }

        using var proc = Process.GetCurrentProcess();
        var (cefCount, cefWsMb, cefPrivMb) = SumProcessMemory("Dalamud.CefHost", "CefSharp.BrowserSubprocess");

        var report = new
        {
            timestampUtc = DateTime.UtcNow,
            elapsedSec = Math.Round(elapsedSec, 2),
            frames = count,
            avgFps = Math.Round(avgFps, 1),
            avgMs = Math.Round(avgMs, 2),
            p50Ms = Math.Round(p50Ms, 2),
            p95Ms = Math.Round(p95Ms, 2),
            p99Ms = Math.Round(p99Ms, 2),
            processCpuPctOneCore = Math.Round(cpuPct, 1),
            ffxivWorkingSetMb = Math.Round(proc.WorkingSet64 / (1024.0 * 1024.0), 1),
            ffxivPrivateMb = Math.Round(proc.PrivateMemorySize64 / (1024.0 * 1024.0), 1),
            managedGcMb = Math.Round(GC.GetTotalMemory(false) / (1024.0 * 1024.0), 1),
            cefProcs = cefCount,
            cefWorkingSetMb = Math.Round(cefWsMb, 1),
            cefPrivateMb = Math.Round(cefPrivMb, 1),
            capabilities,
            imguiClicks,
        };

        try
        {
            var outPath = Path.Combine(configDir, "wvexample_bench.json");
            Directory.CreateDirectory(configDir);
            var json = JsonSerializer.Serialize(report, new JsonSerializerOptions { WriteIndented = true });
            File.WriteAllText(outPath, json);
            this.log.Information(
                "[WebViewExample] Bench saved path={Path} fps={Fps:F1} avg={Avg:F2}ms p95={P95:F2}ms cpu={Cpu:F1}%",
                outPath,
                avgFps,
                avgMs,
                p95Ms,
                cpuPct);
        }
        catch (IOException ex)
        {
            this.log.Warning(ex, "[WebViewExample] Failed writing bench report");
        }
    }

    private static (int Count, double WsMb, double PrivMb) SumProcessMemory(params string[] names)
    {
        var count = 0;
        double ws = 0;
        double priv = 0;
        foreach (var name in names)
        {
            foreach (var p in Process.GetProcessesByName(name))
            {
                using (p)
                {
                    try
                    {
                        count++;
                        ws += p.WorkingSet64 / (1024.0 * 1024.0);
                        priv += p.PrivateMemorySize64 / (1024.0 * 1024.0);
                    }
                    catch (Exception ex) when (ex is InvalidOperationException or Win32Exception)
                    {
                        // Ignore processes exiting concurrently.
                    }
                }
            }
        }

        return (count, ws, priv);
    }
}
