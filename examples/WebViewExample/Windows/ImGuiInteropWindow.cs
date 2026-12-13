using System.Numerics;

using Dalamud.Bindings.ImGui;
using Dalamud.Interface.Windowing;

using WebViewExample.Bridge;

namespace WebViewExample.Windows;

/// <summary>
/// Minimal ImGui interoperability reference window demonstrating two-way host flag sync
/// and Z-order coexistence alongside <see cref="Dalamud.Interface.WebView.IWebWindow"/>.
/// </summary>
internal sealed class ImGuiInteropWindow : Window
{
    private readonly ShowcaseWindowHost windows;

    private int imguiClicks;
    private bool pendingOverlapLayout;

    /// <summary>
    /// Initializes a new instance of the <see cref="ImGuiInteropWindow"/> class.
    /// </summary>
    /// <param name="windows">Showcase WebView window host.</param>
    public ImGuiInteropWindow(ShowcaseWindowHost windows)
        : base(
            "WebViewExample - ImGui Interop###WebViewExampleInterop",
            ImGuiWindowFlags.AlwaysAutoResize)
    {
        this.windows = windows;
        this.SizeConstraints = new WindowSizeConstraints
        {
            MinimumSize = new Vector2(320f, 160f),
            MaximumSize = new Vector2(560f, float.MaxValue),
        };
    }

    /// <summary>Gets total clicks received by the ImGui Z-probe button.</summary>
    public int ImGuiClicks => this.imguiClicks;

    /// <summary>Applies deterministic overlap geometry for Z-order checks.</summary>
    public void ApplyOverlapGeometry()
    {
        this.pendingOverlapLayout = true;
        this.IsOpen = true;
    }

    /// <inheritdoc/>
    public override void PreDraw()
    {
        if (!this.pendingOverlapLayout)
            return;

        this.Position = new Vector2(180f, 140f);
        this.PositionCondition = ImGuiCond.Always;
    }

    /// <inheritdoc/>
    public override void PostDraw()
    {
        if (!this.pendingOverlapLayout)
            return;

        this.pendingOverlapLayout = false;
        this.Position = null;
        this.PositionCondition = ImGuiCond.FirstUseEver;
    }

    /// <inheritdoc/>
    public override void Draw()
    {
        if (ImGui.Button(this.windows.IsMaterialsOpen ? "Close 02 Materials" : "Open 02 Materials"))
            this.windows.ToggleRoute(ExampleContracts.RouteMaterials);

        if (this.windows.MaterialsWindow is { } mat)
        {
            ImGui.SameLine();
            var isPinned = mat.IsPinned;
            if (ImGui.Checkbox("IsPinned", ref isPinned))
                mat.IsPinned = isPinned;

            var opacity = mat.Opacity;
            if (ImGui.SliderFloat("Materials Opacity", ref opacity, 0.2f, 1.0f, "%.2f"))
                mat.Opacity = opacity;
        }
        else
        {
            ImGui.TextDisabled("Open 02 Materials to sync IsPinned and Opacity in two directions.");
        }

        ImGui.Separator();
        if (ImGui.Button($"ImGui Z-Probe Click (+1) [{this.imguiClicks}]", new Vector2(-1f, 34f)))
            this.imguiClicks++;

        ImGui.Separator();
        ImGui.TextUnformatted($"Capabilities: {this.windows.CapabilitiesSummary}");
    }
}
