import type {
  DalamudChannelApi,
  DalamudChannelOptions,
  DalamudIconUrlOptions,
  DalamudRuntimeApi,
  DalamudThemeTokens,
  DalamudWindowApi,
  DalamudWindowState,
} from './types';

export const FALLBACK_WINDOW_STATE: DalamudWindowState = Object.freeze({
  isOpen: true,
  isTopMost: false,
  isPinned: false,
  isClickthrough: false,
  opacity: 1.0,
  backgroundBlurFactor: null,
  showTitleBar: true,
  showBorder: true,
  allowResize: true,
  isFocused: false,
  isExternalViewport: false,
  isDevToolsOpen: false,
  addonAnchor: null,
});

export const FALLBACK_THEME_TOKENS: DalamudThemeTokens = Object.freeze({
  colorScheme: 'dark',
  windowBg: 'rgba(15, 17, 23, 0.94)',
  childBg: 'rgba(20, 23, 31, 0.72)',
  text: '#f3f4f8',
  textMuted: '#9aa4b8',
  border: 'rgba(255, 255, 255, 0.14)',
  accent: '#4a85e6',
  accentHover: '#5e96f2',
  accentActive: '#3a72cf',
  header: 'rgba(56, 98, 170, 0.45)',
  frameBg: 'rgba(34, 40, 54, 0.72)',
  windowRounding: 8,
  frameRounding: 4,
  scale: 1,
  fontSize: 13,
});

export function getDalamud(): DalamudRuntimeApi | undefined {
  return typeof window !== 'undefined' ? window.dalamud : undefined;
}

export function getCurrentWindow(): DalamudWindowApi | undefined {
  return getDalamud()?.window;
}

export function getWindowSnapshot(): DalamudWindowState {
  const win = getCurrentWindow();
  return win ? win.getSnapshot() : FALLBACK_WINDOW_STATE;
}

export function subscribeWindow(listener: () => void): () => void {
  const win = getCurrentWindow();
  return win ? win.subscribe(() => listener()) : () => {};
}

export function getThemeSnapshot(): DalamudThemeTokens {
  const runtime = getDalamud();
  return runtime?.theme ? runtime.theme.getSnapshot() : FALLBACK_THEME_TOKENS;
}

export function subscribeTheme(listener: () => void): () => void {
  const runtime = getDalamud();
  return runtime?.theme ? runtime.theme.subscribe(() => listener()) : () => {};
}

export function invoke<T = unknown>(command: string, payload?: unknown): Promise<T> {
  const runtime = getDalamud();
  if (!runtime) {
    return Promise.reject(new Error(`Dalamud runtime unavailable for command: ${command}`));
  }
  return runtime.invoke<T>(command, payload);
}

export function listen<T = unknown>(
  eventName: string,
  handler: (payload: T, eventName: string) => void,
): () => void {
  const runtime = getDalamud();
  return runtime?.events ? runtime.events.listen(eventName, handler) : () => {};
}

export function once<T = unknown>(
  eventName: string,
  handler: (payload: T, eventName: string) => void,
): () => void {
  const runtime = getDalamud();
  return runtime?.events ? runtime.events.once(eventName, handler) : () => {};
}

export function emit(eventName: string, payload?: unknown): void {
  getDalamud()?.events?.emit(eventName, payload);
}

export function channel<T = unknown>(
  name: string,
  options?: DalamudChannelOptions<T>,
): DalamudChannelApi<T> {
  const runtime = getDalamud();
  if (runtime?.channel) {
    return runtime.channel<T>(name, options);
  }
  const fallback = options?.initialValue;
  return Object.freeze({
    transport: options?.transport === 'stream' ? 'stream' : 'ipc',
    getSnapshot: () => fallback,
    subscribe: () => () => {},
  });
}

export function iconUrl(iconId: number, options?: DalamudIconUrlOptions): string {
  const runtime = getDalamud();
  if (runtime?.assets) {
    return runtime.assets.iconUrl(iconId, options);
  }
  const q: string[] = [];
  if (options?.hq) q.push('hq=1');
  if (options?.hr !== false) q.push('hr=1');
  return `https://dalamud.local/icon/${Math.max(0, Number(iconId) || 0)}${q.length ? `?${q.join('&')}` : ''}`;
}

export function linkItem(itemId: number, hq = false): void {
  getDalamud()?.game?.linkItem(itemId, hq);
}

export function openMap(territoryId: number, mapId: number, x: number, z: number): void {
  getDalamud()?.game?.openMap(territoryId, mapId, x, z);
}

export type * from './types';
