/**
 * The living glow, as one fullscreen SkSL fragment pass.
 *
 * Four soft radial lobes in pink, blue, gold and peach drift over the base at
 * long, mutually prime periods so the field never visibly loops. Slow enough to
 * be felt rather than watched.
 *
 * WHY A RUNTIME SHADER RATHER THAN BLURRED CIRCLES. Four Skia circles under a
 * blur filter is the obvious first attempt and it is what the prototype step
 * uses to judge the colours. It is also an offscreen pass plus a large blur
 * kernel every frame, which is the expensive way to draw something this simple.
 * A squared exponential falloff computed per fragment is one pass, no offscreen
 * buffer, no filter, and it gives exact control over the lobe size and edge.
 *
 * THE LIGHT AND DARK DIFFERENCE IS OPTICAL, not a brightness setting. It is the
 * `u_screen` uniform and it is the single most important line in this file. See
 * the note on `Glow.screen` in tokens.ts.
 *
 * Aspect correction: distances are measured in units of the SHORTER screen
 * edge, so a lobe is a circle on a tall phone rather than an ellipse.
 */
export const GLOW_SKSL = `
uniform float2 u_resolution;
uniform float  u_time;
uniform float4 u_c0;
uniform float4 u_c1;
uniform float4 u_c2;
uniform float4 u_c3;
uniform float  u_sigma;
uniform float  u_opacity;
uniform float  u_screen;
uniform float4 u_base;

// A squared exponential falloff. Smooth to the horizon, no visible edge, and
// far cheaper than the gaussian blur it stands in for.
float lobe(float2 p, float2 centre, float sigma) {
  float2 d = p - centre;
  float r2 = dot(d, d);
  return exp(-r2 / (2.0 * sigma * sigma));
}

half4 main(float2 fragCoord) {
  float shorter = min(u_resolution.x, u_resolution.y);
  float2 p = fragCoord / shorter;
  float2 span = u_resolution / shorter;

  float t = u_time;

  // Four centres on long mutually prime periods (41, 53, 59, 67 seconds), so
  // the composition never returns to the same arrangement within a session.
  float2 c0 = float2(0.28 + 0.10 * sin(t / 41.0), 0.24 + 0.08 * cos(t / 53.0));
  float2 c1 = float2(span.x - 0.22 + 0.09 * cos(t / 53.0), 0.38 + 0.10 * sin(t / 59.0));
  float2 c2 = float2(0.22 + 0.08 * sin(t / 59.0), span.y - 0.30 + 0.09 * cos(t / 67.0));
  float2 c3 = float2(span.x - 0.30 + 0.10 * cos(t / 67.0), span.y - 0.20 + 0.08 * sin(t / 41.0));

  float s = u_sigma;

  float w0 = lobe(p, c0, s) * u_c0.a;
  float w1 = lobe(p, c1, s) * u_c1.a;
  float w2 = lobe(p, c2, s) * u_c2.a;
  float w3 = lobe(p, c3, s) * u_c3.a;

  float3 lit =
      u_c0.rgb * w0 + u_c1.rgb * w1 + u_c2.rgb * w2 + u_c3.rgb * w3;
  float cover = w0 + w1 + w2 + w3;

  float3 base = u_base.rgb;

  // Screened: 1 - (1 - base)(1 - lit). How light behaves on a dark surface, and
  // why dark glows instead of merely being lighter.
  float3 screened = 1.0 - (1.0 - base) * (1.0 - clamp(lit, 0.0, 1.0));

  // Over: the lobes sit on the base at their own coverage. On a bright ground
  // this preserves hue where screening would race everything to white.
  float3 over = mix(base, lit / max(cover, 0.0001), clamp(cover, 0.0, 1.0));

  float3 colour = mix(over, screened, u_screen);
  float3 outColour = mix(base, colour, u_opacity);

  return half4(outColour, 1.0);
}
`;
