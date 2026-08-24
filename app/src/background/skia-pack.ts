/**
 * The single lazy Skia chunk for the WEB PREVIEW.
 *
 * Both web layers (glow-layer.web, orb-layer.web) import THIS module rather
 * than Glow and Orb directly, which forces Metro to emit ONE async chunk for
 * everything Skia. With two separate chunks, a screen that mounts both (the
 * welcome: background glow plus spine orb) started two parallel chunk loads
 * and the runtime resolved the second require before its chunk had evaluated:
 * "Requiring unknown module", fetch log showing 200 for every file. One
 * chunk, one load, no race. Native never touches this file.
 */
export { default as Glow } from "./Glow";
export { default as Orb } from "../components/Orb";
