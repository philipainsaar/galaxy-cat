'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

// Attach only the tinsel and bells to the active scene background.
// Snowfall is intentionally mounted separately ABOVE the full interface.
export default function SeasonalLayerPortal({ children }) {
  const [target, setTarget] = useState(null);

  useEffect(() => {
    const chooseHost = () =>
      document.querySelector('.shoppingIntroSplash') ||
      document.querySelector('.mainExperienceFadeIn');

    function updateHost() {
      const next = chooseHost();
      setTarget((previous) => previous === next ? previous : next);
    }

    updateHost();
    const observer = new MutationObserver(updateHost);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  if (!target) return null;

  // Intro: background at base, splash canvases 1/auto, text/controls 4+.
  // Main: background at 0, WebGL canvas at 2, interactive UI at 10+.
  const layerIndex = target.classList.contains('shoppingIntroSplash') ? 3 : 1;

  return createPortal(
    <div
      data-seasonal-background-layer="true"
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100%',
        height: '100dvh',
        zIndex: layerIndex,
        pointerEvents: 'none',
        overflow: 'hidden',
        isolation: 'isolate',
      }}
    >
      {children}
    </div>,
    target,
  );
}
