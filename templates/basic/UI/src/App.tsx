import { Badge, Button, InlineCode, ScrollArea, Surface, WindowShell } from '@dalamud-dr/ui';
import { invoke } from '@dalamud-dr/webview';
import { useDalamudChannel } from '@dalamud-dr/webview/react';
import { Plus, Radio } from 'lucide-react';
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
    <WindowShell
      title="MyWebViewPlugin"
      minWidth={360}
      minHeight={280}
      maxWidth={1040}
      maxHeight={800}
      headerActions={<InlineCode>/mywv</InlineCode>}
      footerLeft={<span className="truncate font-mono">SM 480x400 starter</span>}
      footerRight={<Badge variant="secondary">@dalamud-dr/ui</Badge>}
      onClose={() => window.dalamud?.window?.close()}
    >
      <Surface material="glass" className="col-span-12 flex min-h-0 flex-col overflow-hidden">
        <ScrollArea className="flex flex-1 flex-col justify-between gap-3 p-3.5">
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-[color:var(--ui-text)]">
              Dalamud WebView Starter
            </h2>
            <p className="text-xs text-[color:var(--ui-text-muted)]">
              DX11 glass surface + RPC commands + synced C# counter state.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="default" size="sm" onClick={handlePing}>
              <Radio className="size-3.5" />
              Ping Host
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => invoke('app.bump').catch(() => {})}
            >
              <Plus className="size-3.5" />
              Counter: {counter?.count ?? 0}
            </Button>
          </div>

          <div
            className={[
              'rounded-lg border border-[color:var(--ui-border)] bg-[color:var(--ui-surface-input)]',
              'px-2.5 py-1.5 font-mono text-xs text-[color:var(--ui-text)]',
            ].join(' ')}
          >
            {reply}
          </div>
        </ScrollArea>
      </Surface>
    </WindowShell>
  );
}
