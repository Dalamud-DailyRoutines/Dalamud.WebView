using System;
using System.Buffers.Binary;
using System.Collections.Concurrent;
using System.IO;
using System.IO.Compression;
using System.Threading;
using System.Threading.Tasks;

using Dalamud.Interface.Textures;
using Dalamud.Interface.WebView;
using Dalamud.Plugin.Services;

using Lumina.Data.Files;

namespace WebViewExample.Services;

/// <summary>
/// Serves Lumina game icons as cached PNG payloads via <see cref="IWebWindow.RegisterResourceHandler"/>
/// under <c>https://dalamud.local/res/icons/&lt;iconId&gt;[?hq=1&amp;hr=1]</c>.
/// </summary>
internal sealed class ExampleIconResourceHandler
{
    private static readonly byte[] PngSignature = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
    private static readonly uint[] CrcTable = BuildCrcTable();

    private readonly ITextureProvider textureProvider;
    private readonly IDataManager dataManager;
    private readonly ConcurrentDictionary<string, byte[]> cache = new(StringComparer.Ordinal);

    /// <summary>
    /// Initializes a new instance of the <see cref="ExampleIconResourceHandler"/> class.
    /// </summary>
    /// <param name="textureProvider">Dalamud texture provider used to resolve game icon paths.</param>
    /// <param name="dataManager">Dalamud data manager used to read Lumina tex files.</param>
    public ExampleIconResourceHandler(ITextureProvider textureProvider, IDataManager dataManager)
    {
        this.textureProvider = textureProvider;
        this.dataManager = dataManager;
    }

    /// <summary>
    /// Resolves <c>icons/&lt;iconId&gt;</c> into a PNG <see cref="WebResourceResponse"/>.
    /// </summary>
    /// <param name="request">Incoming resource request with path relative to the <c>icons</c> prefix.</param>
    /// <param name="ct">Cancellation token.</param>
    /// <returns>PNG response, or <c>null</c> for HTTP 404.</returns>
    public ValueTask<WebResourceResponse?> HandleAsync(WebResourceRequest request, CancellationToken ct)
    {
        var segment = request.Path.Trim('/');
        if (!uint.TryParse(segment, out var iconId) || iconId == 0)
            return ValueTask.FromResult<WebResourceResponse?>(null);

        ParseQuery(request.Query, out var isHq, out var hiRes);
        var key = $"{iconId}_{(isHq ? 1 : 0)}_{(hiRes ? 1 : 0)}";
        if (this.cache.TryGetValue(key, out var cached))
            return ValueTask.FromResult<WebResourceResponse?>(CreatePngResponse(cached));

        var lookup = new GameIconLookup(iconId, isHq, hiRes);
        if (!this.textureProvider.TryGetIconPath(lookup, out var texPath) || string.IsNullOrEmpty(texPath))
            return ValueTask.FromResult<WebResourceResponse?>(null);

        var texFile = this.dataManager.GetFile<TexFile>(texPath);
        if (texFile is null || texFile.Header.Width == 0 || texFile.Header.Height == 0)
            return ValueTask.FromResult<WebResourceResponse?>(null);

        var png = EncodeBgraToPng(texFile.ImageData, texFile.Header.Width, texFile.Header.Height);
        if (png.Length == 0)
            return ValueTask.FromResult<WebResourceResponse?>(null);

        this.cache.TryAdd(key, png);
        return ValueTask.FromResult<WebResourceResponse?>(CreatePngResponse(png));
    }

    private static WebResourceResponse CreatePngResponse(byte[] png) =>
        new(png, "image/png", 200, "public, max-age=86400");

    private static void ParseQuery(string query, out bool isHq, out bool hiRes)
    {
        isHq = false;
        hiRes = false;
        if (string.IsNullOrEmpty(query))
            return;

        var trimmed = query.TrimStart('?');
        foreach (var part in trimmed.Split('&', StringSplitOptions.RemoveEmptyEntries))
        {
            if (string.Equals(part, "hq=1", StringComparison.OrdinalIgnoreCase)
                || string.Equals(part, "hq=true", StringComparison.OrdinalIgnoreCase))
            {
                isHq = true;
            }
            else if (string.Equals(part, "hr=1", StringComparison.OrdinalIgnoreCase)
                || string.Equals(part, "hr=true", StringComparison.OrdinalIgnoreCase))
            {
                hiRes = true;
            }
        }
    }

    private static byte[] EncodeBgraToPng(ReadOnlySpan<byte> bgra, int width, int height)
    {
        if (width <= 0 || height <= 0 || bgra.Length < width * height * 4)
            return [];

        using var ms = new MemoryStream(width * height);
        ms.Write(PngSignature);

        Span<byte> ihdr = stackalloc byte[13];
        BinaryPrimitives.WriteInt32BigEndian(ihdr[..4], width);
        BinaryPrimitives.WriteInt32BigEndian(ihdr[4..8], height);
        ihdr[8] = 8;  // Bit depth
        ihdr[9] = 6;  // Color type: RGBA
        ihdr[10] = 0; // Compression
        ihdr[11] = 0; // Filter
        ihdr[12] = 0; // Interlace
        WriteChunk(ms, "IHDR"u8, ihdr);

        using var compressed = new MemoryStream();
        using (var zlib = new ZLibStream(compressed, CompressionLevel.Fastest, leaveOpen: true))
        {
            var stride = width * 4;
            var row = new byte[stride + 1];
            row[0] = 0; // Filter type: None
            for (var y = 0; y < height; y++)
            {
                var srcRow = y * stride;
                for (var x = 0; x < width; x++)
                {
                    var s = srcRow + (x * 4);
                    var d = 1 + (x * 4);
                    row[d] = bgra[s + 2];
                    row[d + 1] = bgra[s + 1];
                    row[d + 2] = bgra[s];
                    row[d + 3] = bgra[s + 3];
                }

                zlib.Write(row);
            }
        }

        WriteChunk(ms, "IDAT"u8, compressed.ToArray());
        WriteChunk(ms, "IEND"u8, []);
        return ms.ToArray();
    }

    private static void WriteChunk(Stream dst, ReadOnlySpan<byte> type4, ReadOnlySpan<byte> data)
    {
        Span<byte> lenBuf = stackalloc byte[4];
        BinaryPrimitives.WriteInt32BigEndian(lenBuf, data.Length);
        dst.Write(lenBuf);
        dst.Write(type4);
        if (!data.IsEmpty)
            dst.Write(data);

        var crc = 0xFFFFFFFFu;
        crc = UpdateCrc(crc, type4);
        crc = UpdateCrc(crc, data);
        BinaryPrimitives.WriteUInt32BigEndian(lenBuf, crc ^ 0xFFFFFFFFu);
        dst.Write(lenBuf);
    }

    private static uint UpdateCrc(uint crc, ReadOnlySpan<byte> data)
    {
        foreach (var b in data)
            crc = CrcTable[(crc ^ b) & 0xFF] ^ (crc >> 8);
        return crc;
    }

    private static uint[] BuildCrcTable()
    {
        var table = new uint[256];
        for (uint n = 0; n < 256; n++)
        {
            var c = n;
            for (var k = 0; k < 8; k++)
                c = (c & 1) != 0 ? 0xEDB88320u ^ (c >> 1) : c >> 1;
            table[n] = c;
        }

        return table;
    }
}
