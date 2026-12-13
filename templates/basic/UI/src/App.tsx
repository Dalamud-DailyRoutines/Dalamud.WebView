import { invoke } from '@dalamud-dr/webview';
import { useDalamudChannel } from '@dalamud-dr/webview/react';
import { useState } from 'react';

export function App() {
  const counter = useDalamudChannel<{ count: number }>('app.counter', {
    initialValue: { count: 0 },
  });
  const [reply, setReply] = useState('Ready');

  const handlePing = async () => {
    try {
      const res = await invoke<{ utc?: string }>('app.ping');
      setReply(`Host UTC: ${res?.utc ?? '-'}`);
    } catch (err) {
      setReply(`Error: ${(err as Error).message}`);
    }
  };

  return (
    <div data-dalamud-window="" className="flex h-full w-full flex-col gap-2.5 overflow-hidden p-3">
      <div
        data-dalamud-drag=""
        data-dalamud-material="acrylic"
        data-dalamud-blur="3.2"
        className="flex shrink-0 cursor-move items-center justify-between rounded-xl border border-white/18 bg-[rgba(18,20,28,0.52)] px-3 py-2"
      >
        <span className="text-xs font-bold tracking-tight text-white">MyWebViewPlugin</span>
        <button
          type="button"
          onClick={() => window.dalamud?.window?.close()}
          className="cursor-pointer rounded-md bg-white/15 px-2 py-0.5 text-xs font-semibold text-white hover:bg-rose-500/80"
        >
          Close
        </button>
      </div>

      <div
        data-dalamud-material="glass"
        data-dalamud-refraction="14"
        data-dalamud-chroma="2.0"
        data-dalamud-edge="22"
        className="flex min-h-0 flex-1 flex-col justify-between gap-3 overflow-y-auto rounded-2xl border border-white/35 bg-white/8 p-3.5"
      >
        <div>
          <h2 className="text-sm font-bold text-white">Dalamud WebView Starter</h2>
          <p className="mt-1 text-xs text-slate-200/85">
            DX11 glass surface + RPC commands + synced C# counter state.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-dalamud-interactive=""
            onClick={handlePing}
            className="cursor-pointer rounded-lg bg-[#3b78e7] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#4e88f0]"
          >
            Ping Host
          </button>
          <button
            type="button"
            data-dalamud-interactive=""
            onClick={() => invoke('app.bump').catch(() => {})}
            className="cursor-pointer rounded-lg border border-white/20 bg-white/12 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
          >
            Counter: {counter?.count ?? 0}
          </button>
        </div>

        <div className="rounded-lg border border-white/15 bg-black/35 px-2.5 py-1.5 font-mono text-[11px] text-sky-200">
          {reply}
        </div>
      </div>

      <div
        data-dalamud-material="gaussian"
        data-dalamud-blur="3.6"
        className="relative flex shrink-0 items-center justify-between rounded-xl border border-white/20 bg-[rgba(24,28,40,0.34)] py-1.5 pr-7 pl-3 text-[11px] text-slate-200"
      >
        <span>SM 480x400 starter</span>
        <span>@dalamud-dr/webview</span>
        <div
          data-dalamud-resize="se"
          className="absolute right-1.5 bottom-1.5 h-3 w-3 cursor-nwse-resize rounded-br border-r-2 border-b-2 border-white/60"
        />
      </div>
    </div>
  );
}
