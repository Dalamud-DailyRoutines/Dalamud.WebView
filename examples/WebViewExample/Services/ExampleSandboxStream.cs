using System;
using System.Collections.Generic;
using System.Numerics;

using Dalamud.Game.ClientState.Objects.Enums;
using Dalamud.Game.ClientState.Objects.Types;
using Dalamud.Plugin.Services;

using FFXIVClientStructs.FFXIV.Client.Game.Control;
using FFXIVClientStructs.FFXIV.Client.Game.Event;
using FFXIVClientStructs.FFXIV.Client.Game.UI;
using FFXIVClientStructs.FFXIV.Client.LayoutEngine;
using FFXIVClientStructs.FFXIV.Client.LayoutEngine.Layer;
using FFXIVClientStructs.FFXIV.Client.UI.Agent;

using Lumina.Data.Files;
using Lumina.Excel.Sheets;

using LuminaAction = Lumina.Excel.Sheets.Action;
using LuminaMap = Lumina.Excel.Sheets.Map;

namespace WebViewExample.Services;

/// <summary>
/// Packs live FFXIV player, camera, actors, cast AOE telegraphs, waymarks, and duty floor maps
/// into fixed binary buffers for shared-memory WebView streaming.
/// </summary>
internal sealed class ExampleSandboxStream
{
    public const int MaxEntities = 16;
    public const int MaxWaymarks = 8;
    public const int HeaderFloats = 10;
    public const int EntityFloats = 16;
    public const int WaymarkFloats = 4;
    public const int PacketBytes =
        (HeaderFloats + (MaxEntities * EntityFloats) + (MaxWaymarks * WaymarkFloats)) * 4;

    private const int MapTexSize = 256;
    private const int MapHeaderBytes = 24;

    private readonly IClientState clientState;
    private readonly IObjectTable objectTable;
    private readonly ITargetManager targetManager;
    private readonly IDataManager dataManager;
    private readonly byte[] packetBuffer = new byte[PacketBytes];
    private readonly ActorSample[] topActors = new ActorSample[MaxEntities];
    private readonly Dictionary<ulong, Vector3> posById = new(64);

    private uint cachedMapId;
    private bool mapDirty = true;
    private byte[]? cachedMapPacket;
    private string currentZoneName = string.Empty;
    private ushort currentSizeFactor = 100;
    private short currentMapOffsetX;
    private short currentMapOffsetY;
    private bool hasMapTexture;
    private bool currentIsDuty;
    private ArenaCenterInfo currentArenaCenter = ArenaCenterInfo.None;

    private BossMeta? currentBoss;
    private string lastMetaSig = string.Empty;

    /// <summary>Gets the active actor scan radius in yalms.</summary>
    public float MaxRange { get; private set; } = 35f;

    /// <summary>Gets the maximum number of nearby entities packed per packet.</summary>
    public int MaxEntityLimit { get; private set; } = 12;

    /// <summary>
    /// Initializes a new instance of the <see cref="ExampleSandboxStream"/> class.
    /// </summary>
    public ExampleSandboxStream(
        IClientState clientState,
        IObjectTable objectTable,
        ITargetManager targetManager,
        IDataManager dataManager)
    {
        this.clientState = clientState;
        this.objectTable = objectTable;
        this.targetManager = targetManager;
        this.dataManager = dataManager;
    }

    /// <summary>Marks cached map data dirty so the next draw pushes the floor map again.</summary>
    public void InvalidateMapCache() => this.mapDirty = true;

    /// <summary>Updates active scan radius and entity budget to throttle city overhead.</summary>
    public void SetLimits(float range, int maxEntities)
    {
        this.MaxRange = Math.Clamp(range, 15f, 60f);
        this.MaxEntityLimit = Math.Clamp(maxEntities, 4, MaxEntities);
    }

    /// <summary>Populates and returns a read-only span of the latest 3D spatial state.</summary>
    public unsafe ReadOnlySpan<byte> BuildPacket()
    {
        Array.Clear(this.packetBuffer);

        var local = this.objectTable.LocalPlayer;
        if (local is null)
        {
            this.currentBoss = null;
            return this.packetBuffer;
        }

        var playerPos = local.Position;
        var cam = CameraManager.Instance()->GetActiveCamera();
        var cameraDirH = cam != null ? cam->DirH : 0f;
        var targetId = this.targetManager.Target?.GameObjectId ?? 0UL;

        var entityCount = this.CollectNearestActors(local, playerPos, targetId);
        var waymarkCount = this.WriteWaymarks(playerPos);
        this.currentArenaCenter = this.ResolveArenaCenter(playerPos);

        var localJobId = (float)local.ClassJob.RowId;
        var localRole = MapJobRole(local.ClassJob.ValueNullable?.Role ?? 0);

        this.WriteFloat(0, playerPos.X);
        this.WriteFloat(1, playerPos.Y);
        this.WriteFloat(2, playerPos.Z);
        this.WriteFloat(3, local.Rotation);
        this.WriteFloat(4, cameraDirH);
        this.WriteFloat(5, this.clientState.TerritoryType);
        this.WriteFloat(6, entityCount);
        this.WriteFloat(7, waymarkCount);
        this.WriteFloat(8, localJobId);
        this.WriteFloat(9, localRole);

        for (var i = 0; i < entityCount; i++)
        {
            var slot = HeaderFloats + (i * EntityFloats);
            var s = this.topActors[i];
            this.WriteFloat(slot + 0, s.Delta.X);
            this.WriteFloat(slot + 1, s.Delta.Y);
            this.WriteFloat(slot + 2, s.Delta.Z);
            this.WriteFloat(slot + 3, s.Rotation);
            this.WriteFloat(slot + 4, s.HitboxRadius);
            this.WriteFloat(slot + 5, s.Kind);
            this.WriteFloat(slot + 6, s.HpRatio);
            this.WriteFloat(slot + 7, s.CastProg);
            this.WriteFloat(slot + 8, s.CastShape);
            this.WriteFloat(slot + 9, s.CastRange);
            this.WriteFloat(slot + 10, s.CastWidth);
            this.WriteFloat(slot + 11, s.CastDx);
            this.WriteFloat(slot + 12, s.CastDz);
            this.WriteFloat(slot + 13, s.IsBoss);
            this.WriteFloat(slot + 14, s.JobId);
            this.WriteFloat(slot + 15, s.ModelCharaId);
        }

        return this.packetBuffer;
    }

    /// <summary>Builds a floor map texture packet when the active map changes or is invalidated.</summary>
    public bool TryGetUpdatedMapPacket(out ReadOnlySpan<byte> mapPacket)
    {
        var activeMapId = this.ResolveActiveMapId();
        if (activeMapId != 0 && activeMapId != this.cachedMapId)
        {
            this.cachedMapId = activeMapId;
            this.RebuildMapCache(activeMapId);
            this.mapDirty = true;
        }

        if (this.mapDirty && this.cachedMapPacket is { Length: > 0 } packet)
        {
            this.mapDirty = false;
            mapPacket = packet;
            return true;
        }

        mapPacket = default;
        return false;
    }

    /// <summary>Returns an updated metadata payload for zone, Boss HP, and castbar when changed.</summary>
    public bool TryGetUpdatedMeta(out object payload)
    {
        var boss = this.currentBoss;
        var ac = this.currentArenaCenter;
        var sig = string.Create(
            System.Globalization.CultureInfo.InvariantCulture,
            $"{this.currentZoneName}|{this.clientState.TerritoryType}|{this.cachedMapId}|"
            + $"{this.currentSizeFactor}|{this.hasMapTexture}|{this.currentIsDuty}|"
            + $"{ac.Source}|{ac.X:0.0}|{ac.Z:0.0}|{ac.Radius:0.0}|"
            + $"{boss?.Name}|{boss?.Hp}|{boss?.MaxHp}|{boss?.CastName}|{boss?.CastElapsed:0.0}|{boss?.CastTotal:0.0}");

        if (sig == this.lastMetaSig)
        {
            payload = null!;
            return false;
        }

        this.lastMetaSig = sig;
        payload = new
        {
            zoneName = this.currentZoneName,
            territory = this.clientState.TerritoryType,
            mapId = this.cachedMapId,
            sizeFactor = this.currentSizeFactor,
            hasMap = this.hasMapTexture,
            isDuty = this.currentIsDuty,
            arenaCenter = new
            {
                x = ac.X,
                y = ac.Y,
                z = ac.Z,
                radius = ac.Radius,
                source = ac.Source,
            },
            bossName = boss?.Name ?? string.Empty,
            bossHp = boss?.Hp ?? 0u,
            bossMaxHp = boss?.MaxHp ?? 0u,
            castName = boss?.CastName ?? string.Empty,
            castElapsed = boss?.CastElapsed ?? 0f,
            castTotal = boss?.CastTotal ?? 0f,
        };
        return true;
    }

    private int CollectNearestActors(IGameObject local, Vector3 playerPos, ulong targetId)
    {
        this.posById.Clear();
        foreach (var entry in this.objectTable)
            this.posById[entry.GameObjectId] = entry.Position;

        var actionSheet = this.dataManager.GetExcelSheet<LuminaAction>();
        var count = 0;
        var localId = local.GameObjectId;
        var maxRangeSq = this.MaxRange * this.MaxRange;
        var maxLimit = Math.Clamp(this.MaxEntityLimit, 4, MaxEntities);
        BossMeta? bestBoss = null;
        var bestBossScore = -1;

        foreach (var obj in this.objectTable)
        {
            if (obj.GameObjectId == localId)
                continue;

            var isTarget = obj.GameObjectId == targetId;
            var kindCode = isTarget
                ? 1f
                : obj.ObjectKind switch
                {
                    ObjectKind.BattleNpc => 2f,
                    ObjectKind.Pc => 3f,
                    ObjectKind.EventObj or ObjectKind.EventNpc => 4f,
                    _ => 0f,
                };
            if (kindCode <= 0f)
                continue;

            var delta = obj.Position - playerPos;
            var distSq = (delta.X * delta.X) + (delta.Z * delta.Z);
            if (distSq > maxRangeSq && !isTarget)
                continue;

            var sample = this.BuildActorSample(obj, delta, distSq, isTarget, kindCode, playerPos, actionSheet);
            InsertSorted(this.topActors, ref count, maxLimit, sample);

            if (obj is IBattleChara bc && obj.ObjectKind == ObjectKind.BattleNpc && bc.MaxHp > 0)
            {
                var score = isTarget ? 3 : (sample.IsBoss > 0f ? 2 : (sample.CastProg > 0f ? 1 : 0));
                if (score > bestBossScore || (score == bestBossScore && bc.MaxHp > (bestBoss?.MaxHp ?? 0)))
                {
                    bestBossScore = score;
                    var castName = string.Empty;
                    if (bc.IsCasting && actionSheet is not null && actionSheet.TryGetRow(bc.CastActionId, out var act))
                        castName = act.Name.ExtractText();

                    bestBoss = new BossMeta(
                        obj.Name.TextValue,
                        bc.CurrentHp,
                        bc.MaxHp,
                        castName,
                        bc.IsCasting ? bc.CurrentCastTime : 0f,
                        bc.IsCasting ? bc.TotalCastTime : 0f);
                }
            }
        }

        this.currentBoss = bestBoss;
        return count;
    }

    private unsafe ActorSample BuildActorSample(
        IGameObject obj,
        Vector3 delta,
        float distSq,
        bool isTarget,
        float kindCode,
        Vector3 playerPos,
        Lumina.Excel.ExcelSheet<LuminaAction>? actionSheet)
    {
        var hpRatio = 1f;
        var castProg = 0f;
        var castShape = 0f;
        var castRange = 0f;
        var castWidth = 0f;
        var castDx = delta.X;
        var castDz = delta.Z;
        var isBoss = 0f;
        var jobId = obj is ICharacter ch && obj.ObjectKind == ObjectKind.Pc ? (float)ch.ClassJob.RowId : 0f;
        var modelCharaId = 0f;

        if (obj.ObjectKind is ObjectKind.BattleNpc or ObjectKind.EventNpc && obj.Address != nint.Zero)
        {
            var nativeChara = (FFXIVClientStructs.FFXIV.Client.Game.Character.Character*)obj.Address;
            var mc = nativeChara->ModelContainer;
            var rawModelId = mc.ModelCharaId_2 >= 0 ? mc.ModelCharaId_2 : mc.ModelCharaId;
            if (rawModelId > 0)
                modelCharaId = rawModelId;
        }

        if (obj is IBattleChara bc)
        {
            hpRatio = bc.MaxHp > 0 ? Math.Clamp((float)bc.CurrentHp / bc.MaxHp, 0f, 1f) : 1f;
            if (obj.ObjectKind == ObjectKind.BattleNpc
                && (obj.HitboxRadius >= 1.5f || bc.MaxHp >= 5000 || isTarget))
            {
                isBoss = 1f;
            }

            if (bc.IsCasting && bc.TotalCastTime > 0.05f && obj.ObjectKind == ObjectKind.BattleNpc)
            {
                castProg = Math.Clamp(bc.CurrentCastTime / bc.TotalCastTime, 0f, 1f);
                if (actionSheet is not null && actionSheet.TryGetRow(bc.CastActionId, out var act))
                {
                    castShape = MapCastShape(act.CastType, act.EffectRange);
                    castRange = act.EffectRange > 0 ? act.EffectRange : (act.Range > 0 ? act.Range : 6f);
                    castWidth = act.XAxisModifier > 0
                        ? act.XAxisModifier * 0.5f
                        : (castShape == 5f ? MathF.Max(2f, castRange * 0.45f) : 2.5f);
                }
                else
                {
                    castShape = 1f;
                    castRange = 6f;
                    castWidth = 2.5f;
                }

                // Target circles anchor at the ground CastLocation or cast target when available.
                if (castShape == 1f)
                {
                    var nativeBc = (FFXIVClientStructs.FFXIV.Client.Game.Character.BattleChara*)bc.Address;
                    var loc = nativeBc != null && nativeBc->GetCastInfo() != null
                        ? (Vector3)nativeBc->GetCastInfo()->TargetLocation
                        : Vector3.Zero;
                    if (loc.LengthSquared() > 0.01f)
                    {
                        castDx = loc.X - playerPos.X;
                        castDz = loc.Z - playerPos.Z;
                    }
                    else if (bc.CastTargetObjectId != 0
                             && this.posById.TryGetValue(bc.CastTargetObjectId, out var tgtPos))
                    {
                        castDx = tgtPos.X - playerPos.X;
                        castDz = tgtPos.Z - playerPos.Z;
                    }
                }
            }
        }

        // Bias target, casting bosses, and enemies ahead of ambient city PCs.
        var sortKey = isTarget
            ? -10_000f
            : castProg > 0f
                ? -5_000f + distSq
                : Math.Abs(kindCode - 2f) < 0.1f
                    ? -1_000f + distSq
                    : distSq;
        return new ActorSample(
            delta,
            obj.Rotation,
            MathF.Max(0.25f, obj.HitboxRadius),
            kindCode,
            hpRatio,
            castProg,
            castShape,
            castRange,
            castWidth,
            castDx,
            castDz,
            isBoss,
            jobId,
            modelCharaId,
            sortKey);
    }

    private static float MapJobRole(byte role) =>
        role switch
        {
            1 => 1f,
            4 => 2f,
            2 or 3 => 3f,
            _ => 0f,
        };

    private static float MapCastShape(byte castType, byte effectRange)
    {
        return castType switch
        {
            2 => 1f,
            3 => 2f,
            4 or 8 or 12 => 3f,
            5 => 4f,
            10 => 5f,
            _ => effectRange > 0 ? 1f : 0f,
        };
    }

    private unsafe int WriteWaymarks(Vector3 playerPos)
    {
        var mc = MarkingController.Instance();
        if (mc == null)
            return 0;

        var count = 0;
        var markers = mc->FieldMarkers;
        var max = Math.Min(MaxWaymarks, markers.Length);
        for (var i = 0; i < max; i++)
        {
            ref readonly var fm = ref markers[i];
            if (!fm.Active)
                continue;

            var delta = fm.Position - playerPos;
            var slot = HeaderFloats + (MaxEntities * EntityFloats) + (count * WaymarkFloats);
            this.WriteFloat(slot + 0, delta.X);
            this.WriteFloat(slot + 1, delta.Y);
            this.WriteFloat(slot + 2, delta.Z);
            this.WriteFloat(slot + 3, i);
            count++;
        }

        return count;
    }

    private unsafe uint ResolveActiveMapId()
    {
        var agent = AgentMap.Instance();
        if (agent != null && agent->CurrentMapId != 0)
            return agent->CurrentMapId;

        var terrSheet = this.dataManager.GetExcelSheet<TerritoryType>();
        if (terrSheet is not null && terrSheet.TryGetRow(this.clientState.TerritoryType, out var terr))
            return terr.Map.RowId;

        return 0;
    }

    private void RebuildMapCache(uint mapId)
    {
        var terrSheet = this.dataManager.GetExcelSheet<TerritoryType>();
        var mapSheet = this.dataManager.GetExcelSheet<LuminaMap>();
        this.currentZoneName = string.Empty;
        this.hasMapTexture = false;
        this.currentSizeFactor = 100;
        this.currentIsDuty = false;

        var hasCfc = false;
        if (terrSheet is not null && terrSheet.TryGetRow(this.clientState.TerritoryType, out var terr))
        {
            this.currentZoneName = terr.PlaceName.ValueNullable?.Name.ExtractText() ?? string.Empty;
            hasCfc = terr.ContentFinderCondition.RowId != 0;
        }

        if (mapSheet is null || !mapSheet.TryGetRow(mapId, out var mapRow))
        {
            this.currentIsDuty = hasCfc;
            this.cachedMapPacket = null;
            return;
        }

        if (string.IsNullOrEmpty(this.currentZoneName))
            this.currentZoneName = mapRow.PlaceName.ValueNullable?.Name.ExtractText() ?? string.Empty;

        this.currentSizeFactor = mapRow.SizeFactor > 0 ? mapRow.SizeFactor : (ushort)100;
        this.currentMapOffsetX = mapRow.OffsetX;
        this.currentMapOffsetY = mapRow.OffsetY;
        this.currentIsDuty = hasCfc || this.currentSizeFactor >= 300;

        var idStr = mapRow.Id.ExtractText();
        var flat = idStr.Replace("/", string.Empty, StringComparison.Ordinal);
        var texFile = string.IsNullOrEmpty(idStr)
            ? null
            : this.dataManager.GetFile<TexFile>($"ui/map/{idStr}/{flat}_m.tex")
              ?? this.dataManager.GetFile<TexFile>($"ui/map/{idStr}/{flat}_d.tex");

        if (texFile is null || texFile.Header.Width == 0 || texFile.Header.Height == 0)
        {
            this.cachedMapPacket = null;
            return;
        }

        var decoded = texFile.TextureBuffer.Filter(0, 0, TexFile.TextureFormat.B8G8R8A8);
        var srcW = decoded.Width;
        var srcH = decoded.Height;
        var src = decoded.RawData;
        if (srcW <= 0 || srcH <= 0 || src.Length < srcW * srcH * 4)
        {
            this.cachedMapPacket = null;
            return;
        }

        var packet = new byte[MapHeaderBytes + (MapTexSize * MapTexSize * 4)];
        BitConverter.TryWriteBytes(packet.AsSpan(0, 4), (float)MapTexSize);
        BitConverter.TryWriteBytes(packet.AsSpan(4, 4), (float)MapTexSize);
        BitConverter.TryWriteBytes(packet.AsSpan(8, 4), (float)this.currentSizeFactor);
        BitConverter.TryWriteBytes(packet.AsSpan(12, 4), (float)mapRow.OffsetX);
        BitConverter.TryWriteBytes(packet.AsSpan(16, 4), (float)mapRow.OffsetY);
        BitConverter.TryWriteBytes(packet.AsSpan(20, 4), (float)mapId);

        for (var y = 0; y < MapTexSize; y++)
        {
            var sy = Math.Min(srcH - 1, (y * srcH) / MapTexSize);
            var rowBase = sy * srcW;
            var dstRow = MapHeaderBytes + (y * MapTexSize * 4);
            for (var x = 0; x < MapTexSize; x++)
            {
                var sx = Math.Min(srcW - 1, (x * srcW) / MapTexSize);
                var sIdx = (rowBase + sx) * 4;
                var dIdx = dstRow + (x * 4);
                packet[dIdx + 0] = src[sIdx + 2]; // R
                packet[dIdx + 1] = src[sIdx + 1]; // G
                packet[dIdx + 2] = src[sIdx + 0]; // B
                packet[dIdx + 3] = src[sIdx + 3]; // A
            }
        }

        this.cachedMapPacket = packet;
        this.hasMapTexture = true;
    }

    private static void InsertSorted(ActorSample[] arr, ref int count, int maxLimit, in ActorSample item)
    {
        var cap = Math.Min(arr.Length, maxLimit);
        var pos = count < cap ? count : cap - 1;
        if (count == cap && item.SortKey >= arr[pos].SortKey)
            return;

        if (count < cap)
            count++;

        while (pos > 0 && arr[pos - 1].SortKey > item.SortKey)
        {
            arr[pos] = arr[pos - 1];
            pos--;
        }

        arr[pos] = item;
    }

    private unsafe ArenaCenterInfo ResolveArenaCenter(Vector3 playerPos)
    {
        var ef = EventFramework.Instance();
        var icd = ef != null ? ef->GetInstanceContentDirector() : null;
        if (icd != null && icd->LGBEventRange != 0)
        {
            var inst = LayoutWorld.GetLayoutInstanceStatic(InstanceType.EventRange, icd->LGBEventRange);
            var triggerBox = (TriggerBoxLayoutInstance*)inst;
            if (triggerBox != null && TryMatchEventRange(triggerBox, playerPos, 12f, out var pos, out var rad))
                return new ArenaCenterInfo(pos.X, pos.Y, pos.Z, rad, "eventRange");
        }

        var lw = LayoutWorld.Instance();
        if (lw != null
            && lw->ActiveLayout != null
            && lw->ActiveLayout->InstancesByType.TryGetValuePointer(InstanceType.EventRange, out var rangeMap)
            && rangeMap != null
            && rangeMap->Value != null)
        {
            var found = false;
            var bestRad = float.MaxValue;
            var bestPos = Vector3.Zero;
            foreach (var entry in rangeMap->Value->Values)
            {
                if (entry.IsNull)
                    continue;

                var tb = (TriggerBoxLayoutInstance*)entry.Value;
                if (!TryMatchEventRange(tb, playerPos, 6f, out var pos, out var rad))
                    continue;

                if (rad is < 8f or > 75f || rad >= bestRad)
                    continue;

                bestRad = rad;
                bestPos = pos;
                found = true;
            }

            if (found)
                return new ArenaCenterInfo(bestPos.X, bestPos.Y, bestPos.Z, bestRad, "eventRange");
        }

        if (this.currentIsDuty && this.currentSizeFactor >= 200)
        {
            var cx = -(float)this.currentMapOffsetX;
            var cz = -(float)this.currentMapOffsetY;
            var dx = playerPos.X - cx;
            var dz = playerPos.Z - cz;
            if ((dx * dx) + (dz * dz) <= 65f * 65f)
                return new ArenaCenterInfo(cx, playerPos.Y, cz, 22f, "map");
        }

        var mc = MarkingController.Instance();
        if (mc != null)
        {
            var markers = mc->FieldMarkers;
            var max = Math.Min(MaxWaymarks, markers.Length);
            var minX = float.MaxValue;
            var maxX = float.MinValue;
            var minZ = float.MaxValue;
            var maxZ = float.MinValue;
            var sumY = 0f;
            var count = 0;

            for (var i = 0; i < max; i++)
            {
                ref readonly var fm = ref markers[i];
                if (!fm.Active)
                    continue;

                if (fm.Position.X < minX)
                    minX = fm.Position.X;
                if (fm.Position.X > maxX)
                    maxX = fm.Position.X;
                if (fm.Position.Z < minZ)
                    minZ = fm.Position.Z;
                if (fm.Position.Z > maxZ)
                    maxZ = fm.Position.Z;
                sumY += fm.Position.Y;
                count++;
            }

            if (count > 0)
            {
                var midX = (minX + maxX) * 0.5f;
                var midZ = (minZ + maxZ) * 0.5f;
                var dx = playerPos.X - midX;
                var dz = playerPos.Z - midZ;
                if ((dx * dx) + (dz * dz) <= 55f * 55f)
                {
                    var rad = MathF.Max(15f, MathF.Max(maxX - minX, maxZ - minZ) * 0.6f);
                    return new ArenaCenterInfo(midX, sumY / count, midZ, rad, "waymark");
                }
            }
        }

        return ArenaCenterInfo.None;
    }

    private static unsafe bool TryMatchEventRange(
        TriggerBoxLayoutInstance* tb,
        Vector3 playerPos,
        float margin,
        out Vector3 center,
        out float radius)
    {
        center = default;
        radius = 0f;
        if (tb == null || tb->Type is not (ColliderType.Box or ColliderType.Cylinder or ColliderType.Sphere))
            return false;

        var pos = tb->Transform.Translation;
        var rad = MathF.Max(MathF.Abs(tb->Transform.Scale.X), MathF.Abs(tb->Transform.Scale.Z));
        if (rad is < 6f or > 85f || MathF.Abs(playerPos.Y - pos.Y) > 25f)
            return false;

        var dx = playerPos.X - pos.X;
        var dz = playerPos.Z - pos.Z;
        if ((dx * dx) + (dz * dz) > (rad + margin) * (rad + margin))
            return false;

        center = pos;
        radius = rad;
        return true;
    }

    private void WriteFloat(int floatIndex, float value) =>
        BitConverter.TryWriteBytes(this.packetBuffer.AsSpan(floatIndex * 4, 4), value);

    private readonly record struct ArenaCenterInfo(float X, float Y, float Z, float Radius, string Source)
    {
        public static readonly ArenaCenterInfo None = new(0f, 0f, 0f, 0f, "none");
    }

    private sealed record BossMeta(
        string Name,
        uint Hp,
        uint MaxHp,
        string CastName,
        float CastElapsed,
        float CastTotal);

    private readonly record struct ActorSample(
        Vector3 Delta,
        float Rotation,
        float HitboxRadius,
        float Kind,
        float HpRatio,
        float CastProg,
        float CastShape,
        float CastRange,
        float CastWidth,
        float CastDx,
        float CastDz,
        float IsBoss,
        float JobId,
        float ModelCharaId,
        float SortKey);
}
