using Dalamud.Plugin.Services;

using FFXIVClientStructs.FFXIV.Component.GUI;

namespace WebViewExample.Services;

/// <summary>
/// Inspects in-game native UI addon visibility for smart anchor selection.
/// </summary>
internal sealed class AddonInspector
{
    private readonly IGameGui gameGui;

    /// <summary>
    /// Initializes a new instance of the <see cref="AddonInspector"/> class.
    /// </summary>
    /// <param name="gameGui">Dalamud game GUI service.</param>
    public AddonInspector(IGameGui gameGui)
    {
        this.gameGui = gameGui;
    }

    /// <summary>
    /// Returns whether the specified native addon currently exists and is visible.
    /// </summary>
    /// <param name="addonName">Native addon name such as <c>_PartyList</c>.</param>
    /// <param name="index">One-based addon instance index.</param>
    /// <returns><c>true</c> when the addon exists and is visible.</returns>
    public unsafe bool IsAddonVisible(string addonName, int index = 1)
    {
        var addonPtr = this.gameGui.GetAddonByName(addonName, index);
        var addon = (AtkUnitBase*)addonPtr.Address;
        return addon != null && addon->IsVisible;
    }
}
