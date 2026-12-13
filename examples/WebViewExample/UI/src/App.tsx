import { MotionConfig } from 'motion/react';
import { useEffect, useState } from 'react';
import { useI18n } from '@/i18n/useI18n';
import { AnchorView } from '@/views/AnchorView';
import { BridgeView } from '@/views/BridgeView';
import { ChromeView } from '@/views/ChromeView';
import { GameView } from '@/views/GameView';
import { HubView } from '@/views/HubView';
import { MaterialsView } from '@/views/MaterialsView';
import { Sandbox3DView } from '@/views/Sandbox3DView';

type ShowcaseRoute =
  | 'hub'
  | 'chrome'
  | 'materials'
  | 'bridge'
  | 'game'
  | 'anchor'
  | 'sandbox';

const VALID_ROUTES = new Set<ShowcaseRoute>([
  'hub',
  'chrome',
  'materials',
  'bridge',
  'game',
  'anchor',
  'sandbox',
]);

function parseRoute(): ShowcaseRoute {
  const raw = window.location.hash.replace(/^#\/?/, '').toLowerCase() as ShowcaseRoute;
  return VALID_ROUTES.has(raw) ? raw : 'hub';
}

export function App() {
  const [route, setRoute] = useState<ShowcaseRoute>(parseRoute);
  const { t } = useI18n();

  useEffect(() => {
    const onHash = () => setRoute(parseRoute());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    document.title = t.routes[route];
  }, [route, t]);

  return (
    <MotionConfig reducedMotion="user">
      {route === 'hub' && <HubView />}
      {route === 'chrome' && <ChromeView />}
      {route === 'materials' && <MaterialsView />}
      {route === 'bridge' && <BridgeView />}
      {route === 'game' && <GameView />}
      {route === 'anchor' && <AnchorView />}
      {route === 'sandbox' && <Sandbox3DView />}
    </MotionConfig>
  );
}
