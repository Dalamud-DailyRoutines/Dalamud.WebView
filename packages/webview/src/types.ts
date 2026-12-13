export interface DalamudCommandErrorLike extends Error {
  readonly code: string;
  readonly details?: unknown;
}

export interface DalamudExternalStore<T> {
  getSnapshot: () => T;
  subscribe: (listener: () => void) => () => void;
}

export interface DalamudWindowState {
  readonly isOpen: boolean;
  readonly isTopMost: boolean;
  readonly isPinned: boolean;
  readonly isClickthrough: boolean;
  readonly opacity: number;
  readonly backgroundBlurFactor: number | null;
  readonly showTitleBar: boolean;
  readonly showBorder: boolean;
  readonly allowResize: boolean;
  readonly isFocused: boolean;
  readonly isExternalViewport: boolean;
  readonly isDevToolsOpen?: boolean;
  readonly addonAnchor?: string | null;
  readonly width?: number;
  readonly height?: number;
  readonly minWidth?: number;
  readonly minHeight?: number;
  readonly maxWidth?: number;
  readonly maxHeight?: number;
}

export interface DalamudWindowApi {
  getSnapshot: () => DalamudWindowState;
  subscribe: (listener: (state: DalamudWindowState) => void) => () => void;
  setTopMost: (topMost: boolean) => void;
  setPinned: (pinned: boolean) => void;
  setClickthrough: (clickthrough: boolean) => void;
  setOpacity: (opacity: number) => void;
  setBackgroundBlur: (factor: number | null) => void;
  setShowTitleBar: (visible: boolean) => void;
  setShowBorder: (visible: boolean) => void;
  setResizable: (resizable: boolean) => void;
  beginDrag: () => void;
  beginResize: (edge?: string) => void;
  openDevTools: () => void;
  closeDevTools?: () => void;
  toggleDevTools?: () => void;
  setSize?: (width: number, height: number) => void;
  setSizeConstraints?: (bounds: {
    minWidth?: number;
    minHeight?: number;
    maxWidth?: number;
    maxHeight?: number;
  } | null) => void;
  close: () => void;
}

export interface DalamudEventsApi {
  listen: <T = unknown>(
    eventName: string,
    listener: (payload: T, eventName: string) => void,
  ) => () => void;
  once: <T = unknown>(
    eventName: string,
    listener: (payload: T, eventName: string) => void,
  ) => () => void;
  emit: (eventName: string, payload?: unknown) => void;
}

export interface DalamudStateApi {
  get: <T = unknown>(channel: string) => T | undefined;
  subscribe: <T = unknown>(
    channel: string,
    listener: (value: T | undefined, channel: string) => void,
  ) => () => void;
}

export interface DalamudStreamSnapshot {
  readonly seq: number;
  readonly length: number;
  readonly buffer: ArrayBuffer;
}

export interface DalamudStreamApi {
  getLatest: (channel: string) => DalamudStreamSnapshot | null;
  subscribe: (
    channel: string,
    listener: (snapshot: DalamudStreamSnapshot, channel: string) => void,
  ) => () => void;
}

export interface DalamudChannelOptions<T = unknown> {
  transport?: 'ipc' | 'stream';
  decode?: (view: DataView, raw: ArrayBuffer) => T;
  initialValue?: T;
}

export interface DalamudChannelApi<T = unknown> {
  readonly transport: 'ipc' | 'stream';
  getSnapshot: () => T | undefined;
  subscribe: (listener: (value: T | undefined, channel: string) => void) => () => void;
}

export interface DalamudThemeTokens {
  readonly colorScheme: string;
  readonly windowBg: string;
  readonly childBg: string;
  readonly text: string;
  readonly textMuted: string;
  readonly border: string;
  readonly accent: string;
  readonly accentHover: string;
  readonly accentActive: string;
  readonly header: string;
  readonly frameBg: string;
  readonly windowRounding: number;
  readonly frameRounding: number;
  readonly scale: number;
  readonly fontSize: number;
}

export interface DalamudThemeApi {
  getSnapshot: () => DalamudThemeTokens;
  subscribe: (listener: (theme: DalamudThemeTokens) => void) => () => void;
}

export interface DalamudIconUrlOptions {
  hq?: boolean;
  hr?: boolean;
}

export interface DalamudAssetsApi {
  iconUrl: (iconId: number, options?: DalamudIconUrlOptions) => string;
}

export interface DalamudGameApi {
  linkItem: (itemId: number, hq?: boolean) => void;
  openMap: (territoryId: number, mapId: number, x: number, z: number) => void;
}

export interface DalamudRuntimeApi {
  readonly version: number;
  readonly CommandError: new (
    code?: string,
    message?: string,
    details?: unknown,
  ) => DalamudCommandErrorLike;
  readonly window: DalamudWindowApi;
  readonly events: DalamudEventsApi;
  readonly state: DalamudStateApi;
  readonly stream: DalamudStreamApi;
  readonly theme: DalamudThemeApi;
  readonly assets: DalamudAssetsApi;
  readonly game: DalamudGameApi;
  channel: <T = unknown>(
    channel: string,
    options?: DalamudChannelOptions<T>,
  ) => DalamudChannelApi<T>;
  invoke: <T = unknown>(command: string, payload?: unknown) => Promise<T>;
  refreshRegions: () => void;
}

declare global {
  interface Window {
    dalamud?: DalamudRuntimeApi;
  }
}
