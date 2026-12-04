// Use on the things the first-person camera holds a hand's width from the lens: a plain colour reads as
// plastic there. Each surface kind gets what handling does to it, drawn in the part's own space so it
// stays put while the weapon sways:
//   metal: bluing rubbed to bare steel on every edge and in patches, fine scratches along the bore, pits
//   wood: pores and dings, a dry rubbed edge, an oiled sheen that breaks with the grain
//   leather: pebbled grain, creases, pale scuffs on the knuckles and edges
//   cloth: a woven thread
// Edges are found from how fast the normal turns across a pixel, so no part needs marking up.
import * as THREE from 'three';
import { patchMaterial } from '../core/gfx';

export type Wear = 'metal' | 'wood' | 'leather' | 'cloth';

const PARS = /* glsl */ `
varying vec3 vWearP;
float wrH( vec3 p ) { p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) ); p += dot( p, p.yzx + 33.33 ); return fract( ( p.x + p.y ) * p.z ); }
float wrN( vec3 p ) {
  vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( mix( wrH( i ), wrH( i + vec3( 1, 0, 0 ) ), f.x ), mix( wrH( i + vec3( 0, 1, 0 ) ), wrH( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
              mix( mix( wrH( i + vec3( 0, 0, 1 ) ), wrH( i + vec3( 1, 0, 1 ) ), f.x ), mix( wrH( i + vec3( 0, 1, 1 ) ), wrH( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z );
}
// distance to the nearest cell point: the pebble of a hide
float wrCell( vec3 p ) {
  vec3 i = floor( p ), f = fract( p ); float d = 1.0;
  for ( int z = -1; z <= 1; z++ ) for ( int y = -1; y <= 1; y++ ) for ( int x = -1; x <= 1; x++ ) {
    vec3 g = vec3( float( x ), float( y ), float( z ) );
    vec3 o = vec3( wrH( i + g ), wrH( i + g + 17.3 ), wrH( i + g + 41.7 ) );
    d = min( d, length( g + o - f ) );
  }
  return d;
}
// 1 while a detail of f cycles a metre is wider than a few pixels, 0 once it is finer than the pixel grid: finer
// than that it does not blur away, it sparkles (white dashes down a barrel, studs on a glove)
float wrLod( float f ) { return 1.0 - smoothstep( 0.16, 0.42, f * length( fwidth( vWearP ) ) ); }
// how sharply the surface turns here, in radians per metre: about 80 on a barrel, 500 on a bevel
float wrEdge( vec3 n ) { return length( fwidth( n ) ) / max( length( fwidth( vViewPosition ) ), 1e-6 ); }
// tilts the normal by the slope of a height h (metres of relief per metre do not matter here: k sets it)
vec3 wrBump( vec3 n, float h, float k ) {
  vec3 dp1 = dFdx( vViewPosition ), dp2 = dFdy( vViewPosition );
  vec3 r1 = cross( dp2, n ), r2 = cross( n, dp1 );
  float det = dot( dp1, r1 );
  vec3 g = ( dFdx( h ) * r1 + dFdy( h ) * r2 ) * sign( det );
  return normalize( abs( det ) * n - k * g );
}
`;

const BODY: Record<Wear, string> = {
  metal: /* glsl */ `{
  vec3 p = vWearP;
  float edge = smoothstep( 110.0, 420.0, wrEdge( normal ) );
  float blot = wrN( p * 34.0 ) * 0.55 + wrN( p * 120.0 ) * 0.45;
  float scr = mix( 0.5, wrN( vec3( p.x * 800.0, p.y * 800.0, p.z * 40.0 ) ), wrLod( 800.0 ) );
  float fine = mix( 0.5, wrN( p * 1000.0 ), wrLod( 1000.0 ) );
  float pit = smoothstep( 0.76, 0.92, wrN( p * 420.0 ) ) * wrLod( 420.0 );
  float rub = clamp( edge * ( 0.45 + 0.9 * blot ) + smoothstep( 0.6, 0.86, blot ) * 0.5 + smoothstep( 0.8, 0.95, scr ) * 0.35, 0.0, 1.0 );
  vec3 bare = vec3( 0.36, 0.37, 0.38 ) * ( 0.8 + 0.4 * fine );
  diffuseColor.rgb = mix( diffuseColor.rgb * ( 0.72 + 0.56 * blot ), max( diffuseColor.rgb, bare ), rub * WEAR );
  diffuseColor.rgb *= 1.0 - 0.55 * pit;
  roughnessFactor = clamp( roughnessFactor + ( scr - 0.5 ) * 0.34 + ( fine - 0.5 ) * 0.2 + pit * 0.35 - rub * 0.1, 0.12, 1.0 );
  normal = wrBump( normal, scr * 0.5 + fine * 0.3 - pit, 0.00018 );
}`,
  wood: /* glsl */ `{
  vec3 p = vWearP;
  float edge = smoothstep( 60.0, 260.0, wrEdge( normal ) );
  float pore = smoothstep( 0.6, 0.9, wrN( vec3( p.x * 800.0, p.y * 800.0, p.z * 70.0 ) ) ) * wrLod( 800.0 ) * 0.7;
  float streak = wrN( vec3( p.x * 260.0, p.y * 260.0, p.z * 9.0 ) );
  float blot = wrN( p * 26.0 );
  float ding = smoothstep( 0.8, 0.92, wrN( p * 150.0 ) ) * smoothstep( 0.45, 0.7, wrN( p * 31.0 + 9.0 ) ) * wrLod( 150.0 );
  diffuseColor.rgb = mix( vec3( dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ) ), diffuseColor.rgb, 0.8 );   // walnut is brown, not orange
  diffuseColor.rgb *= ( 0.7 + 0.5 * streak ) * ( 0.84 + 0.3 * blot ) * ( 1.0 - 0.4 * pore );
  diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 1.5 + vec3( 0.03, 0.022, 0.012 ), edge * ( 0.3 + 0.5 * blot ) * WEAR );
  diffuseColor.rgb *= 1.0 - 0.6 * ding;
  roughnessFactor = clamp( roughnessFactor + ( streak - 0.5 ) * 0.3 + pore * 0.3 + ding * 0.3 + edge * 0.4, 0.3, 1.0 );   // (a rubbed edge is dry: at 0.15 the sun drew a white dashed line down every bevel of a stock)
  normal = wrBump( normal, streak * 0.4 - pore - ding * 2.0, 0.00022 );
}`,
  leather: /* glsl */ `{
  vec3 p = vWearP;
  float edge = smoothstep( 70.0, 300.0, wrEdge( normal ) );
  float gone = smoothstep( 0.35, 0.9, length( fwidth( p * 700.0 ) ) );   // the pebble is gone past its own pixel size
  float cell = wrCell( p * 700.0 );
  float grain = mix( smoothstep( 0.05, 0.5, cell ), 0.6, gone );
  float crease = smoothstep( 0.62, 0.8, wrN( vec3( p.x * 420.0, p.y * 130.0, p.z * 130.0 ) ) );
  // worked leather folds: broad wrinkles across the part, deep enough to shade
  float wr = wrN( vec3( p.x * 16.0, p.y * 110.0, p.z * 150.0 ) + wrN( p * 30.0 ) * 0.5 ), fold = ( 1.0 - smoothstep( 0.0, 0.1, abs( wr - 0.5 ) ) );   // soft creases across the part, where the noise crosses its middle
  float blot = wrN( p * 60.0 ) * 0.6 + wrN( p * 210.0 ) * 0.4;
  float scuff = clamp( edge * ( 0.3 + blot ) + smoothstep( 0.55, 0.85, wrN( p * 18.0 + 3.0 ) ) * 0.3, 0.0, 1.0 );   // (rubbed in palm-wide patches: by the fine blotches it was pale dots, like studs)
  diffuseColor.rgb *= ( 0.82 + 0.24 * grain ) * ( 0.8 + 0.4 * blot ) * ( 1.0 - 0.14 * crease ) * ( 1.0 - 0.3 * fold );
  diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 1.45 + vec3( 0.02, 0.016, 0.012 ), scuff * WEAR );
  roughnessFactor = clamp( roughnessFactor + ( 0.5 - grain ) * 0.14 + scuff * 0.22 - ( 1.0 - scuff ) * 0.08, 0.3, 1.0 );
  normal = wrBump( normal, grain * 0.8 - crease * 0.6, 0.0002 * ( 1.0 - gone ) );
  normal = wrBump( normal, -fold, 0.0004 );
}`,
  cloth: /* glsl */ `{
  vec3 p = vWearP * 1500.0;
  float warp = sin( p.x + sin( p.z * 0.5 ) * 0.6 ) * sin( p.y ), weft = sin( p.y + 1.57 ) * sin( p.z );
  float weave = 0.5 + 0.25 * ( warp + weft );
  float slub = wrN( vWearP * vec3( 900.0, 140.0, 140.0 ) ) * 0.6 + wrN( vWearP * 60.0 ) * 0.4;
  float fade = length( fwidth( p ) );                       // the thread is gone past its own pixel size
  weave = mix( weave, 0.5, smoothstep( 1.2, 3.0, fade ) );
  // a sleeve hangs in folds: soft rings across the arm (the part's long axis is y), deep enough to shade
  float wr = wrN( vec3( vWearP.x * 14.0, vWearP.y * 46.0, vWearP.z * 14.0 ) + wrN( vWearP * 21.0 ) * 0.7 );
  float fold = smoothstep( 0.3, 0.7, wr );
  diffuseColor.rgb *= ( 0.76 + 0.4 * weave ) * ( 0.78 + 0.44 * slub ) * ( 0.62 + 0.5 * fold );
  normal = wrBump( normal, weave, 0.0003 * ( 1.0 - smoothstep( 1.2, 3.0, fade ) ) );
  normal = wrBump( normal, fold, 0.004 );
}`,
};

/** Gives a plain standard material the wear of its kind. `amount` 0..1.5 scales rubbed edges and scuffs. */
export function worn<T extends THREE.MeshStandardMaterial>(mat: T, kind: Wear, amount = 1): T {
  return patchMaterial(mat, {
    key: `wear3:${kind}:${amount}`,
    vertexPars: 'varying vec3 vWearP;',
    vertexMain: 'vWearP = position;',
    fragmentPars: PARS,
    fragmentNormal: BODY[kind].replace(/WEAR/g, amount.toFixed(2)),
  });
}
