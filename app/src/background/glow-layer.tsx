/**
 * The device path. Skia is linked into the binary, so the glow is an ordinary
 * import with nothing to wait for. The web twin of this file is where the
 * CanvasKit loading dance lives, and it never reaches a build.
 */
export { default as GlowLayer } from "./Glow";
