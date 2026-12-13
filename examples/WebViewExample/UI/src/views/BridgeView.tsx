import { channel, emit, invoke } from '@dalamud-dr/webview';
import { useDalamudChannel, useDalamudEvent } from '@dalamud-dr/webview/react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Surface } from '@/components/ui/surface';
import { WindowShell } from '@/components/ui/window-shell';
import { useI18n } from '@/i18n/useI18n';
import { SPRING_SNAPPY, STAGGER_ITEM } from '@/lib/motion';

interface MetricsSample {
  fps: number;
  ms: number;
  seq: number;
  bytes: number;
  tailOk: boolean;
}

interface StreamConfig {
  rateHz: number;
  payloadBytes: number;
}

interface StreamTelemetry {
  sample: MetricsSample;
  rxHz: number;
  bytesPerSec: number;
}

const RATE_PRESETS = [15, 30, 60, 0] as const;
const PAYLOAD_PRESETS = [16, 1024, 16384, 65536, 262144] as const;

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)}MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)}KB`;
  return `${bytes}B`;
}

function formatThroughput(bytesPerSec: number): string {
  if (bytesPerSec >= 1024 * 1024) return `${(bytesPerSec / (1024 * 1024)).toFixed(2)} MB/s`;
  if (bytesPerSec >= 1024) return `${(bytesPerSec / 1024).toFixed(1)} KB/s`;
  return `${Math.round(bytesPerSec)} B/s`;
}

export function BridgeView() {
  const { t } = useI18n();
  const [rpcOut, setRpcOut] = useState('Ready');
  const [events, setEvents] = useState<{ id: number; text: string }[]>([]);
  const [echoSeq, setEchoSeq] = useState(0);
  const [telemetry, setTelemetry] = useState<StreamTelemetry | null>(null);
  const historyRef = useRef<number[]>([]);
  const rxWindowRef = useRef<{ t: number; bytes: number }[]>([]);
  const lastUiPushRef = useRef(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const counter = useDalamudChannel<{ count: number }>('example.counter', {
    initialValue: { count: 0 },
  });
  const streamConfig = useDalamudChannel<StreamConfig>('example.bridge.streamConfig', {
    initialValue: { rateHz: 30, payloadBytes: 16 },
  });

  useDalamudEvent<{ hostUtc?: string; echo?: unknown }>('example.notice', (ev) => {
    const line = `[${ev?.hostUtc ?? '?'}] notice: ${JSON.stringify(ev?.echo)}`;
    setEvents((prev) => [{ id: Date.now() + Math.random(), text: line }, ...prev].slice(0, 12));
  });

  const metricsChannel = useMemo(
    () =>
      channel<MetricsSample>('example.metrics', {
        transport: 'stream',
        decode: (view) => {
          const seq = view.getFloat32(12, true);
          const bytes = view.byteLength;
          return {
            fps: view.getFloat32(0, true),
            ms: view.getFloat32(4, true),
            seq,
            bytes,
            tailOk: bytes <= 16 || view.getUint8(bytes - 1) === (Math.trunc(seq) & 0xff),
          };
        },
      }),
    [],
  );

  useEffect(() => {
    const draw = (sample: MetricsSample | undefined) => {
      if (!sample) return;
      const now = performance.now();
      const win = rxWindowRef.current;
      win.push({ t: now, bytes: sample.bytes });
      const cutoff = now - 1000;
      while (win.length > 0 && win[0].t < cutoff) win.shift();

      const elapsedSec = win.length > 1 ? Math.max(0.1, (now - win[0].t) / 1000) : 1;
      const rxHz = win.length > 1 ? (win.length - 1) / elapsedSec : win.length;
      const totalBytes = win.reduce((acc, item) => acc + item.bytes, 0);
      const bytesPerSec = win.length > 1 ? totalBytes / elapsedSec : sample.bytes;

      const hist = historyRef.current;
      hist.push(sample.fps);
      if (hist.length > 72) hist.shift();

      if (now - lastUiPushRef.current >= 90 || sample.bytes > 16) {
        lastUiPushRef.current = now;
        setTelemetry({ sample, rxHz, bytesPerSec });
      }

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = '#60a5fa';
      ctx.lineWidth = 2;
      ctx.beginPath();
      const maxFps = Math.max(120, ...hist);
      hist.forEach((v, i) => {
        const x = (i / Math.max(1, hist.length - 1)) * (canvas.width - 8) + 4;
        const y = canvas.height - 6 - (Math.min(v, maxFps) / maxFps) * (canvas.height - 12);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    };

    draw(metricsChannel.getSnapshot());
    return metricsChannel.subscribe(draw);
  }, [metricsChannel]);

  const applyStreamConfig = (next: Partial<StreamConfig>) => {
    rxWindowRef.current = [];
    lastUiPushRef.current = 0;
    invoke('example.bridge.streamConfig', next).catch(() => {});
  };

  const handlePing = async () => {
    const t0 = performance.now();
    try {
      const res = await invoke<{ hostUtc?: string }>('example.ping', { sentAt: t0 });
      setRpcOut(
        `OK RTT=${(performance.now() - t0).toFixed(2)}ms utc=${res?.hostUtc ?? ''}`,
      );
    } catch (e) {
      const err = e as { code?: string; message?: string };
      setRpcOut(`ERR [${err.code ?? 'ERR'}] ${err.message ?? ''}`);
    }
  };

  const handleFail = async () => {
    try {
      await invoke('example.ping', { fail: true });
    } catch (e) {
      const err = e as { code?: string; message?: string; details?: unknown };
      setRpcOut(
        `CommandError code=${err.code} msg="${err.message}" details=${JSON.stringify(err.details)}`,
      );
    }
  };

  const handleEcho = () => {
    const next = echoSeq + 1;
    setEchoSeq(next);
    emit('example.echo', { seq: next });
  };

  const count = counter?.count ?? 0;
  const activeRate = streamConfig?.rateHz ?? 30;
  const activeBytes = streamConfig?.payloadBytes ?? 16;
  const rateText = activeRate === 0 ? t.bridge.rateMax : `${activeRate}Hz`;
  const sizeText = formatBytes(activeBytes);

  return (
    <WindowShell
      index="03"
      title={t.bridge.title}
      gridCols={12}
      bodyClassName="grid-rows-[minmax(0,1fr)_auto] overflow-hidden md:grid-cols-24 md:grid-rows-1"
      footerMaterial="gaussian"
      footerLeft={
        <span className="inline-flex items-center gap-1.5 truncate text-slate-200">
          <span className="size-2 shrink-0 rounded-full bg-emerald-400" />
          <span className="truncate">
            {t.bridge.footerStatus} · {rateText} / {sizeText}
          </span>
        </span>
      }
      footerRight={<Badge variant="outline">{t.bridge.footerRight}</Badge>}
    >
      <Surface
        material="acrylic"
        blur={4.8}
        noise={0.14}
        variants={STAGGER_ITEM}
        className="col-span-12 md:col-span-12 min-h-0 flex flex-col gap-1.5 sm:gap-2 overflow-hidden p-2.5 sm:p-3"
      >
        <h4 className="m-0 text-xs font-bold text-sky-300">
          {t.bridge.sectionRpc}
        </h4>
        <div className="flex flex-wrap gap-1.5">
          <Button id="btnPing" size="xs" onClick={handlePing}>
            {t.bridge.btnPing}
          </Button>
          <Button id="btnFail" variant="destructive" size="xs" onClick={handleFail}>
            {t.bridge.btnFail}
          </Button>
          <Button id="btnEcho" variant="secondary" size="xs" onClick={handleEcho}>
            {t.bridge.btnEmit}
          </Button>
        </div>
        <div id="rpcOut" className="truncate font-mono text-[11px] text-slate-200">
          {rpcOut}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto rounded-lg border border-white/10 bg-black/45 p-2 font-mono text-[11px] text-slate-300">
          {events.length === 0 ? (
            <span className="text-muted-foreground">{t.bridge.waitingEvents}</span>
          ) : (
            <AnimatePresence initial={false}>
              {events.map((ev) => (
                <motion.div
                  key={ev.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0 }}
                  transition={SPRING_SNAPPY}
                  className="py-0.5"
                >
                  {ev.text}
                </motion.div>
              ))}
            </AnimatePresence>
          )}
        </div>
      </Surface>

      <Surface
        material="glass"
        refraction={14}
        chroma={2.0}
        edge={22}
        tint="#6ea8ff18"
        glow="#7cc4ff"
        glowStrength={0.35}
        variants={STAGGER_ITEM}
        className="col-span-12 md:col-span-12 min-h-0 flex flex-col justify-between gap-1.5 sm:gap-2 overflow-hidden p-2.5 sm:p-3"
      >
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <h4 className="m-0 text-xs font-bold text-sky-200">{t.bridge.sectionTransport}</h4>
            <div className="flex items-center gap-1.5">
              <Button
                id="btnBump"
                size="xs"
                onClick={() => invoke('example.bumpCounter').catch(() => {})}
              >
                {t.bridge.btnBump}
              </Button>
              <span className="font-mono text-xs text-muted-foreground">{t.bridge.countLabel}</span>
              <motion.span
                key={count}
                initial={{ scale: 1.35, color: '#7dd3fc' }}
                animate={{ scale: 1, color: '#ffffff' }}
                transition={SPRING_SNAPPY}
                className="rounded-md bg-white/15 px-2 py-0.5 font-mono text-xs font-bold"
              >
                {count}
              </motion.span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1 text-[10.5px]">
            <span className="mr-1 font-semibold text-sky-200/85">{t.bridge.rateLabel}</span>
            {RATE_PRESETS.map((hz) => (
              <Button
                key={hz}
                variant={activeRate === hz ? 'pillActive' : 'pill'}
                size="xs"
                onClick={() => applyStreamConfig({ rateHz: hz })}
              >
                {hz === 0 ? t.bridge.rateMax : `${hz}Hz`}
              </Button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1 text-[10.5px]">
            <span className="mr-1 font-semibold text-sky-200/85">{t.bridge.payloadLabel}</span>
            {PAYLOAD_PRESETS.map((bytes) => (
              <Button
                key={bytes}
                variant={activeBytes === bytes ? 'pillActive' : 'pill'}
                size="xs"
                onClick={() => applyStreamConfig({ payloadBytes: bytes })}
              >
                {formatBytes(bytes)}
              </Button>
            ))}
          </div>

          <div id="streamStat" className="truncate font-mono text-[11px] text-sky-100">
            {telemetry
              ? `${telemetry.rxHz.toFixed(1)}Hz | ${formatThroughput(telemetry.bytesPerSec)} | ${formatBytes(telemetry.sample.bytes)} | #${telemetry.sample.seq.toFixed(0)}${telemetry.sample.tailOk ? ' OK' : ' ERR'}`
              : t.bridge.streamWaiting}
          </div>
        </div>
        <canvas
          ref={canvasRef}
          width={260}
          height={72}
          className="h-12 md:h-18 w-full rounded-lg border border-white/15 bg-black/45"
        />
      </Surface>
    </WindowShell>
  );
}
