using System;

using Dalamud.Configuration;
using Dalamud.Plugin;

namespace WebViewExample;

/// <summary>
/// Persistent plugin preferences for <see cref="Plugin"/>.
/// </summary>
[Serializable]
internal sealed class Configuration : IPluginConfiguration
{
    /// <inheritdoc/>
    public int Version { get; set; } = 1;

    /// <summary>Gets or sets the active UI locale (<c>zh-CN</c> or <c>en-US</c>).</summary>
    public string Locale { get; set; } = string.Empty;

    /// <summary>Gets or sets the blur multiplier for the Materials showcase window.</summary>
    public float MaterialsBlurScale { get; set; } = 1.0f;

    /// <summary>Loads persisted settings and seeds defaults from Dalamud UI language when unset.</summary>
    /// <param name="pluginInterface">Dalamud plugin interface.</param>
    /// <returns>Initialized configuration instance.</returns>
    public static Configuration LoadOrCreate(IDalamudPluginInterface pluginInterface)
    {
        var config = pluginInterface.GetPluginConfig() as Configuration ?? new Configuration();
        if (config.Locale is not ("zh-CN" or "en-US"))
        {
            var uiLang = pluginInterface.UiLanguage ?? string.Empty;
            config.Locale = uiLang.StartsWith("zh", StringComparison.OrdinalIgnoreCase)
                ? "zh-CN"
                : "en-US";
        }

        config.MaterialsBlurScale = Math.Clamp(config.MaterialsBlurScale, 0f, 2f);
        return config;
    }

    /// <summary>Persists current configuration values to Dalamud storage.</summary>
    /// <param name="pluginInterface">Dalamud plugin interface.</param>
    public void Save(IDalamudPluginInterface pluginInterface) =>
        pluginInterface.SavePluginConfig(this);
}
