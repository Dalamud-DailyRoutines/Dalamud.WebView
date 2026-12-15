using System.Numerics;

using Dalamud.Interface.WebView;
using Dalamud.Plugin.Services;

using FFXIVClientStructs.FFXIV.Client.UI;
using FFXIVClientStructs.FFXIV.Component.GUI;

using WebViewExample.Bridge;

namespace WebViewExample.Services;

/// <summary>
/// Edge/corner reference points relative to an in-game native addon frame.
/// </summary>
internal enum ExampleAnchorPoint
{
    TopLeft,
    TopRight,
    BottomLeft,
    BottomRight,
    Center,
}

/// <summary>
/// Demonstrates plugin-side addon anchoring using <see cref="IWebWindow.Position"/> and
/// <see cref="IWebWindow.IsOpen"/> instead of baking addon coupling into Dalamud core.
/// </summary>
internal sealed class AddonAnchorController
{
    private readonly IGameGui gameGui;

    private ExampleAnchorPoint activePoint;
    private Vector2 activeOffset;
    private bool hiddenByAnchor;

    /// <summary>
    /// Initializes a new instance of the <see cref="AddonAnchorController"/> class.
    /// </summary>
    /// <param name="gameGui">Dalamud game GUI service used to query native addons.</param>
    public AddonAnchorController(IGameGui gameGui)
    {
        this.gameGui = gameGui;
    }

    /// <summary>Gets the name of the currently anchored native addon, or <c>null</c> when detached.</summary>
    public string? ActiveAddonName { get; private set; }

    /// <summary>
    /// Attaches <paramref name="win"/> to a native addon corner and broadcasts the updated anchor state.
    /// </summary>
    /// <param name="win">Target showcase window.</param>
    /// <param name="addonName">Native addon name such as <c>_PartyList</c>.</param>
    /// <param name="point">Anchor corner on the target addon.</param>
    /// <param name="offset">Pixel offset relative to the chosen corner.</param>
    public void Attach(IWebWindow win, string addonName, ExampleAnchorPoint point, Vector2 offset)
    {
        this.ActiveAddonName = addonName;
        this.activePoint = point;
        this.activeOffset = offset;
        this.hiddenByAnchor = false;
        win.Bridge.SetState(ExampleContracts.StateAnchorStatus, new { addon = addonName });
    }

    /// <summary>
    /// Detaches any active addon anchor and restores visibility if hidden only due to anchor state.
    /// </summary>
    /// <param name="win">Target showcase window, if created.</param>
    public void Detach(IWebWindow? win)
    {
        this.ActiveAddonName = null;
        if (win is null)
        {
            this.hiddenByAnchor = false;
            return;
        }

        if (this.hiddenByAnchor)
        {
            this.hiddenByAnchor = false;
            win.IsOpen = true;
        }

        win.Bridge.SetState(ExampleContracts.StateAnchorStatus, new { addon = (string?)null });
    }

    /// <summary>
    /// Synchronizes <paramref name="win"/> position and open state with the anchored addon on each draw tick.
    /// </summary>
    /// <param name="win">Target showcase window, if created.</param>
    public unsafe void Update(IWebWindow? win)
    {
        if (string.IsNullOrEmpty(this.ActiveAddonName) || win is null)
            return;

        if (!this.TryGetAddonAnchorPosition(this.ActiveAddonName, this.activePoint, out var anchorPos))
        {
            if (win.IsOpen)
            {
                this.hiddenByAnchor = true;
                win.IsOpen = false;
            }

            return;
        }

        if (this.hiddenByAnchor)
        {
            this.hiddenByAnchor = false;
            win.IsOpen = true;
        }

        if (win.IsOpen)
            win.Position = anchorPos + this.activeOffset;
    }

    private unsafe bool TryGetAddonAnchorPosition(
        string addonName,
        ExampleAnchorPoint point,
        out Vector2 screenPos)
    {
        screenPos = default;
        var addonPtr = this.gameGui.GetAddonByName(addonName, 1);
        var addon = (AtkUnitBase*)addonPtr.Address;
        var hidden = addon == null
            || !addon->IsVisible
            || !addon->IsReady
            || addon->VisibilityFlags != 0
            || addon->ShowHideFlags != 0
            || addon->UiFlagsHideCount != 0
            || addon->Alpha == 0
            || addon->RootNode == null
            || !addon->RootNode->IsVisible()
            || addon->RootNode->Color.A == 0;
        if (!hidden)
        {
            var mod = RaptureAtkModule.Instance();
            if (mod != null && !mod->IsUiVisible && !addon->IgnoreUIDisplayMode)
                hidden = true;
        }

        if (hidden)
            return false;

        var x = (float)addon->GetX();
        var y = (float)addon->GetY();
        var w = addon->GetScaledWidth(true);
        var h = addon->GetScaledHeight(true);
        screenPos = point switch
        {
            ExampleAnchorPoint.TopRight => new Vector2(x + w, y),
            ExampleAnchorPoint.BottomLeft => new Vector2(x, y + h),
            ExampleAnchorPoint.BottomRight => new Vector2(x + w, y + h),
            ExampleAnchorPoint.Center => new Vector2(x + (w * 0.5f), y + (h * 0.5f)),
            _ => new Vector2(x, y),
        };
        return true;
    }
}
