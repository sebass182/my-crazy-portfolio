// GLSL for the lab (see engine.ts). Colours are sRGB values written as they are.

/* Particles. aSeed = four random numbers per particle, aUv = its cell in the portrait grid. Each shape is computed here from
   those, and the four are blended by uW (blob, tunnel, portrait, galaxy). While two shapes are mixing the particles scatter. */
export const particleVert = /* glsl */ `
attribute vec4 aSeed;
attribute vec2 aUv;
uniform float uTime, uCamZ, uProj, uAspect, uFit, uIntro, uTunnelLen, uVel;
uniform vec4 uW;
uniform sampler2D uPortrait;
uniform float uPortraitOn, uPortraitRot, uPortraitDim, uPortraitPoint;
uniform vec3 uPortraitPos, uGalaxyPos, uAccent;
uniform vec2 uPortraitSize, uMouse;
uniform float uGalaxyScale, uMouseForce;
varying vec3 vColor;
varying float vAlpha;
varying float vSolid;

const float TAU = 6.2831853;

vec3 palette(float t) { // the classic site's four blobs: yellow, cyan, peach, lilac
  vec3 a = vec3(0.953, 1.0, 0.18), b = vec3(0.56, 0.957, 1.0), c = vec3(1.0, 0.804, 0.741), d = vec3(0.827, 0.784, 1.0);
  t = fract(t) * 4.0;
  if (t < 1.0) return mix(a, b, t);
  if (t < 2.0) return mix(b, c, t - 1.0);
  if (t < 3.0) return mix(c, d, t - 2.0);
  return mix(d, a, t - 3.0);
}
float wob(vec3 p) { return sin(p.x * 1.7 + uTime * 0.55) * sin(p.y * 2.1 - uTime * 0.4) * sin(p.z * 1.3 + uTime * 0.47); }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

void main() {
  // 1. blob: a sphere whose skin breathes
  float th = aSeed.x * TAU;
  float ph = acos(2.0 * aSeed.y - 1.0);
  vec3 dir = vec3(sin(ph) * cos(th), cos(ph), sin(ph) * sin(th));
  float lump = wob(dir * 1.6) * 0.42 + wob(dir * 3.4 + 4.0) * 0.16;
  float shell = mix(0.72, 1.0, pow(aSeed.z, 0.3));
  float grow = uIntro * uIntro * (3.0 - 2.0 * uIntro);
  vec3 pBlob = dir * (1.55 + lump) * shell * uFit * mix(0.05, 1.0, grow);
  pBlob.xz = rot(uTime * 0.12) * pBlob.xz;
  pBlob.xy = rot(0.35) * pBlob.xy;

  // 2. tunnel: dust wrapped around the camera, still in the world while the camera flies through it
  float ang = aSeed.x * TAU + aSeed.z * 3.0;
  float rad = 1.9 + pow(aSeed.y, 0.8) * 7.5;
  float ahead = mod(3.0 + aSeed.w * uTunnelLen + uCamZ, uTunnelLen); // 0 = just behind the camera … len = far ahead
  vec3 pTun = vec3(cos(ang) * rad, sin(ang) * rad, uCamZ + 3.0 - ahead);

  // 3. portrait: the photo as a relief of points, each one the colour of its pixel
  vec4 px = mix(vec4(1.0), texture2D(uPortrait, aUv), uPortraitOn);
  float lum = dot(px.rgb, vec3(0.299, 0.587, 0.114));
  vec3 pl = vec3((aUv.x - 0.5) * uPortraitSize.x, (aUv.y - 0.5) * uPortraitSize.y, (lum - 0.5) * 0.5);
  pl.z += sin(uTime * 1.1 + aUv.y * 7.0 + aSeed.x * 2.0) * 0.035;
  pl.xz = rot(uPortraitRot) * pl.xz;
  vec3 pPor = uPortraitPos + pl;

  // 4. galaxy: three arms, tilted towards the camera
  float gr = 0.45 + pow(aSeed.y, 0.65) * 3.6;
  float arm = floor(aSeed.x * 3.0) / 3.0 * TAU;
  float ga = arm + gr * 1.25 + (aSeed.z - 0.5) * 2.3 * (1.0 - gr / 5.2) - uTime * 0.06;
  vec3 pg = vec3(cos(ga) * gr, (aSeed.w - 0.5) * 0.55 * exp(-gr * 0.35), sin(ga) * gr) * uGalaxyScale;
  pg.yz = rot(1.2) * pg.yz;
  pg.xy = rot(-0.28) * pg.xy;
  vec3 pGal = uGalaxyPos + pg;

  vec3 pos = pBlob * uW.x + pTun * uW.y + pPor * uW.z + pGal * uW.w;
  float mixing = 1.0 - dot(uW, uW); // 0 when one shape rules, up to 0.75 in the middle of a change
  pos += (aSeed.zwx - 0.5) * mixing * 3.2;

  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;

  // the pointer pushes the particles away, on screen
  vec2 away = (gl_Position.xy / gl_Position.w - uMouse) * vec2(uAspect, 1.0);
  float push = (1.0 - smoothstep(0.0, 0.42, length(away))) * uMouseForce * (1.0 - uW.z * 0.6);
  gl_Position.xy += normalize(away + 1e-5) / vec2(uAspect, 1.0) * push * 0.16 * gl_Position.w;

  float size = mix(0.012, 0.03, aSeed.w * aSeed.w) * uW.x + mix(0.02, 0.05, aSeed.z * aSeed.z) * (1.0 + abs(uVel) * 0.7) * uW.y
             + uPortraitPoint * uW.z + mix(0.012, 0.032, aSeed.w * aSeed.w) * uW.w;
  gl_PointSize = min(64.0, size * uProj / max(0.4, -mv.z));

  vec3 pal = palette(aSeed.x * 0.6 + aSeed.y * 0.4 + uTime * 0.015);
  vec3 skin = palette(dir.y * 0.33 + dir.x * 0.22 + lump * 0.5 + uTime * 0.03 + aSeed.w * 0.06); // the blob wears the four colours in bands
  vec3 dust = mix(pal, uAccent, 0.72);
  vColor = skin * uW.x + dust * uW.y + px.rgb * uW.z + palette(gr * 0.13 + aSeed.x * 0.12 + uTime * 0.01) * uW.w;

  float farFade = (1.0 - smoothstep(uTunnelLen * 0.55, uTunnelLen, ahead)) * smoothstep(1.0, 4.5, ahead);
  vAlpha = uW.x * 0.42 * grow + uW.y * 0.5 * farFade + uW.z * px.a * uPortraitDim + uW.w * 0.5;
  vSolid = uW.z; // the portrait covers what is behind it; everything else adds its light
}
`

export const particleFrag = /* glsl */ `
precision highp float;
varying vec3 vColor;
varying float vAlpha;
varying float vSolid;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = (1.0 - smoothstep(mix(0.12, 0.34, vSolid), 0.5, d)) * vAlpha;
  if (a < 0.01) discard;
  gl_FragColor = vec4(vColor * a, a * vSolid);
}
`

// A screen: a sheet that bows with the scroll speed, splits its colours a little, and has rounded corners.
export const planeVert = /* glsl */ `
uniform float uVel, uTime, uSeed;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec3 p = position;
  float cx = uv.x - 0.5, cy = uv.y - 0.5;
  p.z -= cy * cy * uVel * 1.7;
  p.z += sin(uv.x * 3.14159) * abs(uVel) * 0.14;
  p.z += sin(uTime * 0.7 + uSeed + uv.x * 2.5) * 0.014;
  p.y += cx * cx * uVel * 0.22;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`

export const planeFrag = /* glsl */ `
precision highp float;
uniform sampler2D uMap;
uniform float uAlpha, uLight, uVel, uAspect, uRadius;
varying vec2 vUv;
float box(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
void main() {
  float s = uVel * 0.014;
  vec3 col = vec3(texture2D(uMap, vUv + vec2(0.0, s)).r, texture2D(uMap, vUv).g, texture2D(uMap, vUv - vec2(0.0, s)).b);
  float d = box((vUv - 0.5) * vec2(uAspect, 1.0), vec2(uAspect, 1.0) * 0.5, uRadius);
  float a = (1.0 - smoothstep(-0.003, 0.003, d)) * uAlpha;
  if (a < 0.004) discard;
  gl_FragColor = vec4(col * uLight, a);
}
`

export const postVert = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`

export const postFrag = /* glsl */ `
precision highp float;
uniform sampler2D tDiffuse;
uniform float uVel, uTime;
uniform vec2 uRes;
uniform vec3 uAccent;
varying vec2 vUv;
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
void main() {
  vec2 c = vUv - 0.5;
  float r2 = dot(c, c);
  float sp = abs(uVel);
  vec2 uv = vUv - c * r2 * 0.1 * sp; // the edges pull in as the scroll speeds up
  float ca = (0.0012 + sp * 0.01) * (0.3 + r2 * 3.0);
  vec3 col = vec3(texture2D(tDiffuse, uv + c * ca).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - c * ca).b);
  col += uAccent * 0.085 * (1.0 - smoothstep(0.0, 0.75, length(c - vec2(0.0, -0.62)))); // a glow from below, in the project's colour
  col *= 1.0 - r2 * 0.85;
  col += (hash(vUv * uRes + fract(uTime) * 91.7) - 0.5) * 0.045;
  gl_FragColor = vec4(col, 1.0);
}
`
