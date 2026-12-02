export const SPHERE_SIZE = 72;

export const LIQUID_SHADER = `
uniform float time;
uniform float fill;
uniform float bubbleTime;
uniform float tilt;
uniform float3 liquidColor;
uniform float3 lightColor;

half4 main(float2 position) {
  float2 uv = position / ${SPHERE_SIZE}.0;
  // Rotate about the circle's center into gravity-aligned coordinates. A rotated
  // circular segment has the same area at every angle, so tilt cannot change fill.
  float2 centered = uv - float2(0.5);
  float c = cos(tilt);
  float s = sin(tilt);
  uv = float2(c * centered.x - s * centered.y, s * centered.x + c * centered.y) + float2(0.5);
  float level = clamp(fill, 0.01, 1.0);
  // Taper waves at both endpoints: a visible meniscus at 1%, a full circle at 100%.
  float amplitude = min(0.018, min(level * 0.22, (1.0 - level) * 0.5));
  float surface = 1.0 - level + amplitude * (sin(uv.x * 9.0 + time * 0.65)
    + 0.35 * sin(uv.x * 15.0 - time * 0.4));
  float rearSurface = 1.0 - level + amplitude * sin(uv.x * 8.0 - time * 0.45 + 1.8) - amplitude * 0.55;
  float front = smoothstep(surface - 0.002, surface + 0.002, uv.y);
  float rear = smoothstep(rearSurface - 0.002, rearSurface + 0.002, uv.y);
  float3 color = mix(lightColor, liquidColor, 0.035);
  color = mix(color, mix(lightColor, liquidColor, 0.38), rear);
  float glow = exp(-max(uv.y - surface, 0.0) * 28.0) * 0.28;
  float3 liquid = mix(liquidColor, lightColor, glow + 0.08 * (1.0 - uv.x));
  color = mix(color, liquid, front);

  for (int i = 0; i < 5; i++) {
    float seed = float(i);
    float phase = fract(bubbleTime * (0.035 + seed * 0.004) + seed * 0.213);
    float2 center = float2(0.22 + seed * 0.14 + 0.012 * sin(time * 0.5 + seed), 1.04 - phase * 1.12);
    float radius = 0.007 + 0.002 * mod(seed, 3.0);
    float bubble = 1.0 - smoothstep(radius - 0.002, radius + 0.002, distance(uv, center));
    float submerged = smoothstep(surface + 0.008, surface + 0.028, center.y);
    color = mix(color, lightColor, bubble * submerged * front * 0.38);
  }
  return half4(color, 1.0);
}
`;
