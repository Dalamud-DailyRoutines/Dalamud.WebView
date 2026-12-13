using System;
using System.Buffers.Binary;
using System.Collections.Generic;
using System.IO;
using System.Numerics;

using Dalamud.Plugin.Services;

using Lumina.Data;
using Lumina.Data.Parsing;
using Lumina.Excel.Sheets;

namespace WebViewExample.Services;

/// <summary>
/// Extracts low-detail native Lumina .mdl geometry directly from raw decompressed buffers for Three.js.
/// </summary>
internal sealed class ExampleModelCache
{
    private const int MaxCacheEntries = 64;
    private const int MaxVertices = 12_000;
    private const int MaxTriangles = 18_000;
    private const int FileHeaderBytes = 0x44;
    private const int ElementIdBytes = 32;
    private const float PosQuantScale = 256f;

    private static readonly string[] DemihumanParts = ["_top", "_met", "_dwn", "_glv", "_sho"];

    private readonly IDataManager dataManager;
    private readonly IPluginLog log;
    private readonly Dictionary<int, ModelPayload?> cache = new(32);

    /// <summary>
    /// Initializes a new instance of the <see cref="ExampleModelCache"/> class.
    /// </summary>
    public ExampleModelCache(IDataManager dataManager, IPluginLog log)
    {
        this.dataManager = dataManager;
        this.log = log;
    }

    /// <summary>
    /// Returns a cached or newly decoded quantized LOD 2/1/0 geometry payload for the given ModelChara ID.
    /// </summary>
    public object GetOrBuildModelPayload(int modelCharaId)
    {
        if (modelCharaId <= 0)
            return new { ok = false };

        if (this.cache.TryGetValue(modelCharaId, out var cached))
            return cached is not null ? ToResponse(cached) : new { ok = false };

        if (this.cache.Count >= MaxCacheEntries)
            this.cache.Clear();

        var built = this.BuildPayload(modelCharaId);
        this.cache[modelCharaId] = built;
        return built is not null ? ToResponse(built) : new { ok = false };
    }

    private static object ToResponse(ModelPayload p) =>
        new
        {
            ok = true,
            modelCharaId = p.ModelCharaId,
            vertCount = p.VertCount,
            triCount = p.TriCount,
            height = p.Height,
            radius = p.Radius,
            dataB64 = p.DataB64,
        };

    private ModelPayload? BuildPayload(int modelCharaId)
    {
        var sheet = this.dataManager.GetExcelSheet<ModelChara>();
        if (sheet is null || !sheet.TryGetRow((uint)modelCharaId, out var row))
            return null;

        var paths = ResolveCandidatePaths(row);
        if (paths.Count == 0)
            return null;

        var positions = new List<Vector3>(1024);
        var normals = new List<Vector3>(1024);
        var indices = new List<ushort>(3072);

        foreach (var path in paths)
            this.AppendLowestLodRawMdl(path, positions, normals, indices);

        if (positions.Count == 0 || indices.Count < 3)
            return null;

        var minY = float.MaxValue;
        var maxY = float.MinValue;
        var maxXzSq = 0f;
        foreach (var p in positions)
        {
            if (p.Y < minY)
                minY = p.Y;
            if (p.Y > maxY)
                maxY = p.Y;
            var xzSq = (p.X * p.X) + (p.Z * p.Z);
            if (xzSq > maxXzSq)
                maxXzSq = xzSq;
        }

        if (!float.IsFinite(minY) || !float.IsFinite(maxY))
            return null;

        var vertCount = positions.Count;
        var triCount = indices.Count / 3;
        var posBytes = vertCount * 6;
        var normBytes = vertCount * 3;
        var idxBytes = triCount * 6;
        var buffer = new byte[posBytes + normBytes + idxBytes];

        for (var i = 0; i < vertCount; i++)
        {
            var p = positions[i];
            var qx = (short)Math.Clamp((int)MathF.Round(p.X * PosQuantScale), short.MinValue, short.MaxValue);
            var qy = (short)Math.Clamp((int)MathF.Round((p.Y - minY) * PosQuantScale), short.MinValue, short.MaxValue);
            var qz = (short)Math.Clamp((int)MathF.Round(p.Z * PosQuantScale), short.MinValue, short.MaxValue);
            var pOff = i * 6;
            BinaryPrimitives.WriteInt16LittleEndian(buffer.AsSpan(pOff, 2), qx);
            BinaryPrimitives.WriteInt16LittleEndian(buffer.AsSpan(pOff + 2, 2), qy);
            BinaryPrimitives.WriteInt16LittleEndian(buffer.AsSpan(pOff + 4, 2), qz);

            var n = normals[i];
            if (n.LengthSquared() > 1e-6f)
                n = Vector3.Normalize(n);
            else
                n = Vector3.UnitY;
            var nOff = posBytes + (i * 3);
            buffer[nOff + 0] = unchecked((byte)(sbyte)Math.Clamp((int)MathF.Round(n.X * 127f), -127, 127));
            buffer[nOff + 1] = unchecked((byte)(sbyte)Math.Clamp((int)MathF.Round(n.Y * 127f), -127, 127));
            buffer[nOff + 2] = unchecked((byte)(sbyte)Math.Clamp((int)MathF.Round(n.Z * 127f), -127, 127));
        }

        for (var i = 0; i < triCount * 3; i++)
            BinaryPrimitives.WriteUInt16LittleEndian(buffer.AsSpan(posBytes + normBytes + (i * 2), 2), indices[i]);

        return new ModelPayload(
            modelCharaId,
            vertCount,
            triCount,
            MathF.Max(0.25f, maxY - minY),
            MathF.Max(0.25f, MathF.Sqrt(maxXzSq)),
            Convert.ToBase64String(buffer));
    }

    private static List<string> ResolveCandidatePaths(ModelChara row)
    {
        var list = new List<string>(5);
        switch (row.Type)
        {
            case 3:
                list.Add(
                    $"chara/monster/m{row.Model:D4}/obj/body/b{row.Base:D4}/model/"
                    + $"m{row.Model:D4}b{row.Base:D4}.mdl");
                break;
            case 2:
                foreach (var part in DemihumanParts)
                {
                    list.Add(
                        $"chara/demihuman/d{row.Model:D4}/obj/equipment/e{row.Base:D4}/model/"
                        + $"d{row.Model:D4}e{row.Base:D4}{part}.mdl");
                }

                break;
            case 4:
                list.Add(
                    $"chara/weapon/w{row.Model:D4}/obj/body/b{row.Base:D4}/model/"
                    + $"w{row.Model:D4}b{row.Base:D4}.mdl");
                break;
        }

        return list;
    }

    private void AppendLowestLodRawMdl(
        string path,
        List<Vector3> positions,
        List<Vector3> normals,
        List<ushort> indices)
    {
        FileResource? file;
        try
        {
            file = this.dataManager.GetFile(path);
        }
        catch (Exception ex) when (ex is ArgumentException or InvalidOperationException or EndOfStreamException)
        {
            this.log.Debug(ex, "[WebViewExample] Failed reading raw mdl file path={Path}", path);
            return;
        }

        if (file?.Data is null || file.Data.Length < FileHeaderBytes)
            return;

        try
        {
            var data = file.Data;
            using var br = new LuminaBinaryReader(data);
            var fileHeader = MdlStructs.ModelFileHeader.Read(br);

            var declCount = fileHeader.VertexDeclarationCount;
            var vertexDecls = new MdlStructs.VertexDeclarationStruct[declCount];
            for (var i = 0; i < declCount; i++)
                vertexDecls[i] = MdlStructs.VertexDeclarationStruct.Read(br);

            var runtimeStart = FileHeaderBytes + (long)fileHeader.StackSize;
            if (runtimeStart < 0 || runtimeStart + 8 > data.Length)
                return;

            br.BaseStream.Position = runtimeStart;
            _ = br.ReadUInt16(); // stringCount
            _ = br.ReadUInt16(); // padding
            var stringSize = br.ReadUInt32();
            if (br.BaseStream.Position + stringSize > data.Length)
                return;

            br.BaseStream.Position += stringSize;

            var modelHeader = br.ReadStructure<MdlStructs.ModelHeader>();
            var elemSkip = (long)modelHeader.ElementIdCount * ElementIdBytes;
            if (br.BaseStream.Position + elemSkip > data.Length)
                return;

            br.BaseStream.Position += elemSkip;
            var lods = br.ReadStructuresAsArray<MdlStructs.LodStruct>(3);
            MdlStructs.ExtraLodStruct[]? extraLods = modelHeader.ExtraLodEnabled
                ? br.ReadStructuresAsArray<MdlStructs.ExtraLodStruct>(3)
                : null;

            if (modelHeader.MeshCount > 512)
            {
                this.log.Debug(
                    "[WebViewExample] Unexpected mdl header path={Path} ver={Ver:X8} "
                    + "stack={Stack} rt={Rt} meshes={Meshes}",
                    path,
                    fileHeader.Version,
                    fileHeader.StackSize,
                    fileHeader.RuntimeSize,
                    modelHeader.MeshCount);
                return;
            }

            var meshes = new MdlStructs.MeshStruct[modelHeader.MeshCount];
            for (var i = 0; i < modelHeader.MeshCount; i++)
                meshes[i] = MdlStructs.MeshStruct.Read(br);

            var maxLod = Math.Min(2, Math.Max(0, fileHeader.LodCount - 1));
            for (var lod = maxLod; lod >= 0; lod--)
            {
                if (fileHeader.VertexBufferSize[lod] == 0
                    || fileHeader.IndexBufferSize[lod] == 0
                    || fileHeader.VertexOffset[lod] == 0
                    || fileHeader.IndexOffset[lod] == 0
                    || lods[lod].MeshCount == 0)
                {
                    continue;
                }

                var added = this.ExtractLodMeshes(
                    path,
                    data,
                    fileHeader,
                    vertexDecls,
                    meshes,
                    lods[lod].MeshIndex,
                    lods[lod].MeshCount,
                    lod,
                    positions,
                    normals,
                    indices);

                if (extraLods is not null && extraLods[lod].GlassMeshCount > 0)
                {
                    added |= this.ExtractLodMeshes(
                        path,
                        data,
                        fileHeader,
                        vertexDecls,
                        meshes,
                        extraLods[lod].GlassMeshIndex,
                        extraLods[lod].GlassMeshCount,
                        lod,
                        positions,
                        normals,
                        indices);
                }

                if (added)
                    break;
            }
        }
        catch (Exception ex) when (
            ex is ArgumentException or ArgumentOutOfRangeException or InvalidOperationException
                or EndOfStreamException or IndexOutOfRangeException)
        {
            this.log.Debug(ex, "[WebViewExample] Failed parsing raw mdl prefix path={Path}", path);
        }
    }

    private bool ExtractLodMeshes(
        string path,
        byte[] data,
        in MdlStructs.ModelFileHeader fileHeader,
        MdlStructs.VertexDeclarationStruct[] vertexDecls,
        MdlStructs.MeshStruct[] meshes,
        int startMesh,
        int meshCount,
        int lod,
        List<Vector3> positions,
        List<Vector3> normals,
        List<ushort> indices)
    {
        var added = false;
        var span = data.AsSpan();
        var endMesh = startMesh + meshCount;

        for (var m = startMesh; m < endMesh; m++)
        {
            if (m < 0 || m >= meshes.Length || m >= vertexDecls.Length)
                continue;

            var mesh = meshes[m];
            var decl = vertexDecls[m].VertexElements;
            if (decl is null || mesh.VertexCount == 0 || mesh.IndexCount < 3)
                continue;

            if (!TryFindElement(decl, 0, out var posElem))
                continue;

            var hasNormal = TryFindElement(decl, 3, out var normElem);
            if (posElem.Stream >= 3 || (hasNormal && normElem.Stream >= 3))
                continue;

            var posStride = mesh.VertexBufferStride[posElem.Stream];
            var posElemSize = GetElementByteSize(posElem.Type);
            if (posStride == 0 || posElemSize == 0 || posElem.Offset + posElemSize > posStride)
            {
                this.log.Debug(
                    "[WebViewExample] Unsupported pos vertex layout path={Path} "
                    + "mesh={Mesh} type={Type} stride={Stride}",
                    path,
                    m,
                    posElem.Type,
                    posStride);
                continue;
            }

            var vBase = (long)fileHeader.VertexOffset[lod] + mesh.VertexBufferOffset[posElem.Stream];
            var vBytesNeeded = ((long)(mesh.VertexCount - 1) * posStride) + posElem.Offset + posElemSize;
            var iBase = (long)fileHeader.IndexOffset[lod] + ((long)mesh.StartIndex * 2);
            var usableIdxCount = ((int)mesh.IndexCount / 3) * 3;
            var iBytesNeeded = (long)usableIdxCount * 2;
            if (vBase < 0 || vBase + vBytesNeeded > data.Length || iBase < 0 || iBase + iBytesNeeded > data.Length)
                continue;

            if (positions.Count + mesh.VertexCount > MaxVertices)
                break;

            if ((indices.Count / 3) + (usableIdxCount / 3) > MaxTriangles)
                break;

            long normBase = 0;
            int normStride = 0;
            int normSize = 0;
            if (hasNormal)
            {
                normStride = mesh.VertexBufferStride[normElem.Stream];
                normSize = GetElementByteSize(normElem.Type);
                normBase = (long)fileHeader.VertexOffset[lod] + mesh.VertexBufferOffset[normElem.Stream];
                var normBytes = ((long)(mesh.VertexCount - 1) * normStride) + normElem.Offset + normSize;
                if (normStride == 0
                    || normSize == 0
                    || normElem.Offset + normSize > normStride
                    || normBase < 0
                    || normBase + normBytes > data.Length)
                {
                    hasNormal = false;
                }
            }

            var baseVertex = positions.Count;
            for (var v = 0; v < mesh.VertexCount; v++)
            {
                var pSlice = span.Slice((int)(vBase + ((long)v * posStride) + posElem.Offset), posElemSize);
                positions.Add(ReadVector3(pSlice, posElem.Type));

                if (hasNormal)
                {
                    var nSlice = span.Slice((int)(normBase + ((long)v * normStride) + normElem.Offset), normSize);
                    normals.Add(ReadVector3(nSlice, normElem.Type));
                }
                else
                {
                    normals.Add(Vector3.UnitY);
                }
            }

            for (var i = 0; i < usableIdxCount; i++)
            {
                var rawIdx = BinaryPrimitives.ReadUInt16LittleEndian(span.Slice((int)(iBase + ((long)i * 2)), 2));
                var clamped = rawIdx < mesh.VertexCount ? rawIdx : (ushort)0;
                indices.Add((ushort)(baseVertex + clamped));
            }

            added = true;
        }

        return added;
    }

    private static bool TryFindElement(
        MdlStructs.VertexElement[] elements,
        byte usage,
        out MdlStructs.VertexElement found)
    {
        foreach (var el in elements)
        {
            if (el.Usage == usage)
            {
                found = el;
                return true;
            }
        }

        found = default;
        return false;
    }

    private static int GetElementByteSize(byte vertexType) =>
        vertexType switch
        {
            2 => 12,
            3 => 16,
            8 => 4,
            13 => 4,
            14 => 8,
            _ => 0,
        };

    private static Vector3 ReadVector3(ReadOnlySpan<byte> src, byte vertexType) =>
        vertexType switch
        {
            2 or 3 => new Vector3(
                BinaryPrimitives.ReadSingleLittleEndian(src[..4]),
                BinaryPrimitives.ReadSingleLittleEndian(src.Slice(4, 4)),
                BinaryPrimitives.ReadSingleLittleEndian(src.Slice(8, 4))),
            8 => new Vector3(
                (src[0] / 127.5f) - 1f,
                (src[1] / 127.5f) - 1f,
                (src[2] / 127.5f) - 1f),
            13 => new Vector3(
                (float)BinaryPrimitives.ReadHalfLittleEndian(src[..2]),
                (float)BinaryPrimitives.ReadHalfLittleEndian(src.Slice(2, 2)),
                0f),
            14 => new Vector3(
                (float)BinaryPrimitives.ReadHalfLittleEndian(src[..2]),
                (float)BinaryPrimitives.ReadHalfLittleEndian(src.Slice(2, 2)),
                (float)BinaryPrimitives.ReadHalfLittleEndian(src.Slice(4, 2))),
            _ => Vector3.Zero,
        };

    private sealed record ModelPayload(
        int ModelCharaId,
        int VertCount,
        int TriCount,
        float Height,
        float Radius,
        string DataB64);
}
