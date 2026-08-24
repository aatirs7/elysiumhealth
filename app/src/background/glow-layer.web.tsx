import { useEffect, useState, type ComponentType } from "react";
import { LoadSkiaWeb } from "@shopify/react-native-skia/lib/module/web";

/**
 * Web only, and web is the preview surface, never the product.
 *
 * The Skia module reads CanvasKit off the global AT IMPORT TIME, so nothing
 * may evaluate it until the WASM has landed. This wrapper awaits LoadSkiaWeb
 * and only then require()s the pack. A PLAIN require, deliberately not a
 * dynamic import(): expo export does not reliably emit the async-chunk
 * loader runtime for this project shape, and an import() without a loader
 * dies at runtime as "Requiring unknown module". require keeps everything in
 * the main bundle, where evaluation is simply deferred until this call.
 */
export function GlowLayer() {
  const [Glow, setGlow] = useState<ComponentType | null>(null);

  useEffect(() => {
    let live = true;
    void LoadSkiaWeb({ locateFile: (file: string) => `/static/js/${file}` }).then(
      () => {
        if (!live) return;
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const pack = require("./skia-pack") as typeof import("./skia-pack");
        setGlow(() => pack.Glow);
      },
    );
    return () => {
      live = false;
    };
  }, []);

  return Glow ? <Glow /> : null;
}
