import { useEffect, useState, type ComponentType } from "react";
import { LoadSkiaWeb } from "@shopify/react-native-skia/lib/module/web";

/**
 * Web only. Same shape and same reasoning as glow-layer.web.tsx: await the
 * WASM, then a plain require of the shared pack. See that file for why this
 * is not a dynamic import.
 */
export function OrbLayer({ colour }: { colour: string }) {
  const [Orb, setOrb] = useState<ComponentType<{ colour: string }> | null>(null);

  useEffect(() => {
    let live = true;
    void LoadSkiaWeb({ locateFile: (file: string) => `/static/js/${file}` }).then(
      () => {
        if (!live) return;
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const pack = require("../background/skia-pack") as typeof import("../background/skia-pack");
        setOrb(() => pack.Orb);
      },
    );
    return () => {
      live = false;
    };
  }, []);

  return Orb ? <Orb colour={colour} /> : null;
}
