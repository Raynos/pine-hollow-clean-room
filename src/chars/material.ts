// The character material: one patched MeshStandardMaterial for every person. Cloth, leather, skin,
// metal, eyes, hair and wood are a per-vertex id; the shader adds grain and wear from the rest
// position, the face's lips, brows and lash line from coordinates baked where the face is made
// (bible 7.5), wrap light with a grey fill (2.10), the hood as an occluder of the sun (7.7), and an
// eye glint that follows the sun. Light comes from the scene's own lights; nothing is renderer-specific
// beyond the patch hooks of src/core/gfx.ts.
import * as THREE from 'three';
import { envMap, patchMaterial } from '../core/gfx';

/** The room's sky, ground and sun as the fill sees them; `syncCharLight` copies them from the live lights. */
export const charLight = {
  uCharSky: { value: new THREE.Color(0.65, 0.83, 1.07) }, uCharGround: { value: new THREE.Color(0.25, 0.21, 0.14) }, uCharSun: { value: new THREE.Color(5.2, 4.0, 2.7) }, uCharLift: { value: new THREE.Color(0, 0, 0) },
};
export function syncCharLight(hemi: THREE.HemisphereLight, sun: THREE.Light): void {
  charLight.uCharSky.value.copy(hemi.color).multiplyScalar(hemi.intensity);
  charLight.uCharGround.value.copy(hemi.groundColor).multiplyScalar(hemi.intensity);
  charLight.uCharSun.value.copy(sun.color).multiplyScalar(sun.visible ? sun.intensity : 0);
  // underground the only fill is a dim hemisphere, and a person in dark wool is a black cut-out against a lit wall:
  // people get a warm fill of their own there, as if every hall's lamps reached them
  charLight.uCharLift.value.setRGB(1.0, 0.8, 0.58).multiplyScalar(Math.max(0, 1 - hemi.intensity) * 0.9);
}
export interface CharU {
  uHoodAxis: { value: THREE.Vector3 }; uHair: { value: THREE.Color }; uDbg: { value: number };
  /** Fractional jaw opening, driven from the recorded performance. */
  uSpeech: { value: number };
  /** Inner brow, raised cheek, asymmetric smile, rounded vowel. */
  uFace: { value: THREE.Vector4 };
  uWeathered: { value: number };
  /** World-space amber cutting and its strength, only on the person handling it. */
  uHeldLight: { value: THREE.Vector4 };
  /** eye centre x, half width, upper height, lower height */ uEyeA: { value: THREE.Vector4 };
  /** corner tilt, mouth line y, lip half width, brow y */ uEyeB: { value: THREE.Vector4 };
}
const NOISE = /* glsl */ `
  float phH( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
  float phN( vec3 x ) { vec3 i = floor( x ); vec3 f = fract( x ); f = f * f * ( 3.0 - 2.0 * f );
    return mix( mix( mix( phH( i ), phH( i + vec3( 1, 0, 0 ) ), f.x ), mix( phH( i + vec3( 0, 1, 0 ) ), phH( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
                mix( mix( phH( i + vec3( 0, 0, 1 ) ), phH( i + vec3( 1, 0, 1 ) ), f.x ), mix( phH( i + vec3( 0, 1, 1 ) ), phH( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }`;

/** Enemy people (src/world/personrig.ts): the creature skin's hit flash, death dissolve and amber veins
 *  (src/world/rigs.ts skinMaterial), shared by every material of one person so all of it goes together. */
export interface CharFx { uGlow: { value: THREE.Color }; uGlowAmt: { value: number }; uFlash: { value: number }; uDissolve: { value: number }; /** veins in the cloth: 0 none */ uVein: { value: number } }
const FX_DISSOLVE = /* glsl */ `
      float phDn = phN( vRest * 7.0 ) * 0.7 + phN( vRest * 19.0 ) * 0.3;
      if ( uDissolve > 0.0 && phDn < uDissolve * 1.15 - 0.08 ) discard;`;
const FX_END = /* glsl */ `
      {
        float vn = abs( phN( vRest * 5.5 + 3.1 ) - 0.5 ) + abs( phN( vRest * 13.0 ) - 0.5 ) * 0.35;
        float veins = ( 1.0 - smoothstep( 0.0, 0.05, vn ) ) * smoothstep( 0.35, 0.6, phN( vRest * 2.3 + 7.0 ) ) * uVein * step( vMsk.w, -1.5 );   // in the cloak's weave only (its sheet marks w -2)
        float pulse = 0.7 + 0.3 * sin( uTime * 2.2 + vRest.y * 3.0 + vRest.z * 2.0 );
        float edge = uDissolve > 0.0 ? ( 1.0 - smoothstep( 0.0, 0.12, phDn - ( uDissolve * 1.15 - 0.08 ) ) ) : 0.0;
        outgoingLight += uGlow * ( veins * pulse * 2.6 * uGlowAmt + edge * 9.0 );
        // (on a person a flat flash blanks the face and the clothes: the figure brightens and its rim flares)
        { float fr = 1.0 - abs( dot( normalize( normal ), normalize( vViewPosition ) ) ); outgoingLight = outgoingLight * ( 1.0 + uFlash * 1.5 ) + vec3( 1.0, 0.8, 0.55 ) * uFlash * ( 0.008 + 0.11 * fr * fr ); }
      }`;

export function charMaterial(o: { double?: boolean; canopy?: boolean; fx?: CharFx } = {}): { mat: THREE.MeshStandardMaterial; u: CharU } {
  const u: CharU = {
    uSpeech: { value: 0 },
    uFace: { value: new THREE.Vector4(0,0,0,0) },
    uWeathered: { value: 0 },
    uHeldLight: { value: new THREE.Vector4(0,0,0,0) },
    uHoodAxis: { value: new THREE.Vector3(0, 0, 1) }, uHair: { value: new THREE.Color(0x2a1c12) }, uDbg: { value: 0 },
    uEyeA: { value: new THREE.Vector4(0.031, 0.0138, 0.0058, 0.004) }, uEyeB: { value: new THREE.Vector4(0.0012, -0.0758, 0.0255, 0.0195) },
  };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: o.double ? THREE.DoubleSide : THREE.FrontSide, envMap: envMap(), envMapIntensity: 0.35 });
  const fx = o.fx;
  patchMaterial(mat, {
    key: 'char11' + (o.double ? 'd' : '') + (fx ? 'fx' : ''), canopy: o.canopy ?? true, uniforms: { ...charLight, ...(u as unknown as Record<string, THREE.IUniform>), ...(fx as unknown as Record<string, THREE.IUniform> ?? {}) },
    vertexPars: 'uniform float uSpeech; uniform vec4 uFace; attribute vec3 aRest; attribute float aMat; attribute vec4 aMsk; varying vec3 vRest; varying float vMat; varying vec4 vMsk; varying vec3 vDbg;',
    vertexMain: /* glsl */ `vRest = aRest; vMat = aMat; vMsk = aMsk; vDbg = vec3( 0.0 );
      if ( abs( aMat - 2.0 ) < 0.5 && aMsk.w > -0.15 ) {
        float x=aMsk.z, ax=abs(x);
        float y = aMsk.w > .15 ? (aMsk.w > .25 ? -.0766 : -.075) : aMsk.w;
        float below = 1.0-smoothstep(-.0765,-.0751,y);
        float mouth = 1.0-smoothstep(.006,.021,ax);
        float chin = 1.0-smoothstep(.016,.056,ax);
        float lower = mix(mouth,chin,1.0-smoothstep(-.098,-.076,y));
        float roundLip = (1.0-smoothstep(.007,.017,abs(y+.076))) * (1.0-smoothstep(.013,.035,ax));
        float corners = (1.0-smoothstep(.004,.018,abs(y+.076))) * (1.0-smoothstep(.004,.021,abs(ax-.022)));
        float seal = (1.0-smoothstep(.001,.004,abs(y+.0758))) * mouth;
        transformed.y += (below-.5)*.00164*seal - .012*uSpeech*lower*below;
        transformed.z += .0038*uFace.w*roundLip - .002*uSpeech*lower*below;
        transformed.x -= .23*x*uFace.w*roundLip;
        transformed.y += .0046*corners*uFace.z*(x>.0?1.0:.75);
        transformed.y += .0048*uFace.x*(1.0-smoothstep(.016,.041,ax))*(1.0-smoothstep(.005,.017,abs(y-.019)));
        transformed.y += .0023*uFace.y*(1.0-smoothstep(.006,.032,abs(ax-.04)))*(1.0-smoothstep(.005,.017,abs(y+.014)));
      }
#ifdef USE_SKINNING
      for ( int k = 0; k < 4; k ++ ) { float b = skinIndex[ k ]; vDbg += skinWeight[ k ] * ( 0.5 + 0.5 * cos( b * 2.4 + vec3( 0.0, 2.1, 4.2 ) ) ); }
#endif`,
    fragmentPars: `float faceSq(float x){return x*x;}
uniform float uWeathered; uniform vec4 uHeldLight; uniform vec3 uCharSky; uniform vec3 uCharGround; uniform vec3 uCharSun; uniform vec3 uCharLift; uniform vec3 uHoodAxis; uniform vec3 uHair; uniform float uDbg; uniform vec4 uEyeA; uniform vec4 uEyeB;
varying vec3 vRest; varying float vMat; varying vec4 vMsk; varying vec3 vDbg;\n${NOISE}${fx ? '\nuniform vec3 uGlow; uniform float uGlowAmt; uniform float uFlash; uniform float uDissolve; uniform float uVein;' : ''}`,
    fragmentNormal: (fx ? FX_DISSOLVE : '') + /* glsl */ `
      float cm = vMat; vec3 rp = vRest;
      float chN1 = phN( rp * 11.0 ), chN2 = phN( rp * 43.0 );
      float chPx = length( fwidth( rp ) );
      float chFine = 1.0 - smoothstep( 0.0012, 0.004, chPx );   // grain only where it is several pixels wide
      float chH = 0.0, chLip = 0.0, chHair = 0.5; vec3 chMask = vec3( 0.0 );
      if ( cm < 0.5 ) {
        float weave = phN( rp * vec3( 700.0, 260.0, 700.0 ) );
        // wool: felted in blotches, pilled, never one flat colour; a worn cloth is greyer than its dye
        float felt = phN( rp * 150.0 ) * 0.6 + phN( rp * 340.0 ) * 0.4;
        float pill = smoothstep( 0.7, 0.9, phN( rp * 900.0 ) ) * chFine;
        diffuseColor.rgb = mix( vec3( dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ) ), diffuseColor.rgb, 0.74 );
        diffuseColor.rgb *= ( 0.72 + 0.5 * chN1 ) * ( 0.86 + 0.28 * chN2 ) * ( 0.66 + 0.68 * felt ) * mix( 1.0, 0.82 + 0.36 * weave, chFine ) * ( 1.0 + 0.5 * pill ) * ( 1.0 - 0.3 * uWet );
        chH = ( chN1 - 0.5 ) * 0.004 + ( chN2 - 0.5 ) * 0.0015 + ( felt - 0.5 ) * 0.0011 + ( weave - 0.5 ) * 0.0005 * chFine;
        // Two woven bands of ochre above the ranger's worn hem. The length
        // and width coordinates follow the sheet even while it doubles back.
        if (vMsk.w < -2.5) {
          float u = 4.0 + vMsk.w, v = vMsk.z;
          float d = min(min(u,1.0-u), 0.928-v);
          float band = 1.0 - smoothstep(.006, .011, min(abs(d-.024), abs(d-.057)*1.8));
          float wear = clamp(.4*chN2 + .65*felt, .22, .84);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.43,.185,.054)*wear, band);
          diffuseColor.rgb *= mix(.65,1.0,smoothstep(-.012,.014,d));
        }
        if ( vMsk.w < -1.5 && vMsk.z > 0.9 - 0.035 * phN( vec3( rp.x * 23.0, 0.5, rp.z * 23.0 ) ) ) {
          float rag = phN( vec3( rp.x * 70.0, 0.5, rp.z * 70.0 ) ) * 0.65 + phN( vec3( rp.x * 260.0, 0.5, rp.z * 260.0 ) ) * 0.35;
          if ( vMsk.z > 0.9 + 0.1 * rag ) discard;
          diffuseColor.rgb *= 0.78;
        }
        roughnessFactor = 0.95 - 0.3 * uWet;
      } else if ( cm < 1.5 ) {
        float scuff = smoothstep( 0.5, 0.8, phN( rp * 27.0 + 3.7 ) * 0.6 + phN( rp * 90.0 ) * 0.4 ), grain = phN( rp * 520.0 );
        float crease = smoothstep( 0.6, 0.8, phN( vec3( rp.x * 60.0, rp.y * 210.0, rp.z * 60.0 ) ) );
        diffuseColor.rgb *= ( 0.74 + 0.48 * chN1 ) * ( 0.86 + 0.28 * chN2 ) * ( 1.0 - 0.3 * crease ) * mix( 1.0, 0.8 + 0.4 * grain, chFine );
        diffuseColor.rgb = mix( diffuseColor.rgb, dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ) * vec3( 1.9, 1.55, 1.2 ) + 0.01, scuff * 0.32 );   // a scuff is paler and greyer, never redder
        chH = ( chN2 - 0.5 ) * 0.0016 - crease * 0.0009 + ( grain - 0.5 ) * 0.0005 * chFine;
        roughnessFactor = 0.66 - 0.16 * scuff - 0.2 * uWet;
      } else if ( cm < 2.5 ) {
        roughnessFactor = 0.6;
        diffuseColor.rgb *= 0.96 + 0.08 * chN2;
        // skin is paler and pinker than its flat colour says: part of it goes to its own grey, tinted rose
        diffuseColor.rgb = mix( diffuseColor.rgb, dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ) * vec3( 1.16, 0.98, 0.92 ), 0.34 );
        if ( vMsk.w > -0.5 && vMsk.w < .15 ) {
          float ax = abs( vMsk.z ), fy = vMsk.w, dx = ax - uEyeA.x;
          float q = clamp( 1.0 - ( dx / uEyeA.y ) * ( dx / uEyeA.y ), 0.0, 1.0 );
          float yu = uEyeA.z * pow( q, .62 ) + uEyeB.x * dx / uEyeA.y, yl = - uEyeA.w * pow( q, .55 ) + uEyeB.x * dx / uEyeA.y;
          float lash = ( 1.0 - smoothstep( 0.00016, 0.00165, abs( fy - yu - 0.0002 ) ) ) * smoothstep( 0.0, 0.25, q );
          float lowl = ( 1.0 - smoothstep( 0.0002, 0.0012, abs( fy - yl ) ) ) * smoothstep( 0.0, 0.3, q );
          diffuseColor.rgb *= ( 1.0 - 0.88 * lash ) * ( 1.0 - 0.34 * lowl );
          float sock = exp( - faceSq( dx / 0.021 ) - faceSq( ( fy - 0.004 ) / 0.013 ) );
          diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.66, 0.56, 0.56 ), 0.68 * sock );
          // Sparse hairs near the bridge stand up. Those past the arch
          // taper down toward the temple. Soften individual hairs at distance.
          float by = uEyeB.w + .0033*smoothstep(.006,.035,ax) - .0056*smoothstep(.033,.055,ax) + .00084*sign(vMsk.z);
          float arch = smoothstep(.012,.049,ax), browY = fy - by;
          float fibre = phN(vec3((ax-browY*(.36+arch*1.8))*1280.,fy*350.,sign(vMsk.z)));
          float bth = mix(.0039,.0015,arch) + (fibre-.5)*chFine*.003;
          float brow = (1.-smoothstep(.0002,bth+.0011,abs(browY))) * smoothstep(.006,.016,ax) * (1.-smoothstep(.043,.056,ax));
          brow *= mix(.85,.64+.48*fibre,chFine);
          diffuseColor.rgb = mix(diffuseColor.rgb, uHair*.44, min(1.,brow));
          float lq = clamp( 1.0 - ( vMsk.z / uEyeB.z ) * ( vMsk.z / uEyeB.z ), 0.0, 1.0 );
          float my = uEyeB.y + 0.0012 * ( 1.0 - lq );
          float up = 0.0064 * pow( lq, 0.6 ) - 0.0013 * exp( - faceSq( vMsk.z / 0.0045 ) ), lo = 0.0088 * pow( lq, 0.75 );
          float lipU = smoothstep( my - 0.0003, my + 0.0006, fy ) * ( 1.0 - smoothstep( my + up - 0.0012, my + up + 0.0004, fy ) );
          float lipL = ( 1.0 - smoothstep( my - 0.0006, my + 0.0003, fy ) ) * smoothstep( my - lo - 0.0004, my - lo + 0.0016, fy );
          chLip = ( lipU + lipL ) * step( 0.001, lq );
          diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.78, 0.45, 0.43 ), 0.92 * chLip );
          float part = ( 1.0 - smoothstep( 0.0, 0.0011, abs( fy - my ) ) ) * smoothstep( 0.0, 0.2, lq );
          diffuseColor.rgb *= 1.0 - 0.55 * part;
          // blood under the skin: cheeks and the nose redder, thin skin under the eye darker and cooler, the lid's
          // crease, a paler forehead; then blotches and pores, so no patch of face is one flat colour
          float pore = phN( rp * 1100.0 ), blot = phN( rp * 95.0 + 7.0 );
          float cheek = exp( - faceSq( ( ax - 0.043 ) / 0.021 ) - faceSq( ( fy + 0.03 ) / 0.021 ) );
          float nose = exp( - faceSq( ax / 0.013 ) - faceSq( ( fy + 0.04 ) / 0.013 ) );
          diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 1.12, 0.83, 0.79 ), min( 1.0, 0.55 * cheek + 0.5 * nose ) * ( 0.7 + 0.6 * blot ) );
          float under = exp( - faceSq( dx / 0.015 ) - faceSq( ( fy + 0.0125 ) / 0.0055 ) );
          diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.83, 0.78, 0.83 ), 0.5 * under );
          float crease = ( 1.0 - smoothstep( 0.0004, 0.0018, abs( fy - yu - 0.0042 ) ) ) * smoothstep( 0.0, 0.4, q );
          diffuseColor.rgb *= 1.0 - 0.3 * crease;
          float brow0 = exp( - faceSq( ( fy - 0.05 ) / 0.03 ) );
          diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 1.04, 1.0, 0.9 ), 0.5 * brow0 );
          diffuseColor.rgb *= .97 + .066 * blot + .043 * (pore-.5)*chFine;
          chH = (pore-.5)*.00013*chFine;
          roughnessFactor = .56 - .18*chLip - .12 * min(1.,nose+.5*brow0) + .09*(pore-.5)*chFine;
          // what a face's own shape shadows, painted in (there is no ambient occlusion this fine): the nostrils,
          // under the nose, the crease beside its wings, the fold down to the mouth, under the lower lip
          float nostril = exp( - faceSq( ( ax - 0.0085 ) / 0.0042 ) - faceSq( ( fy + 0.0545 ) / 0.0028 ) );
          float underNose = exp( - faceSq( ax / 0.016 ) - faceSq( ( fy + 0.0605 ) / 0.0045 ) );
          float alar = exp( - faceSq( ( ax - 0.0205 ) / 0.004 ) - faceSq( ( fy + 0.049 ) / 0.008 ) );
          float fold = exp( - faceSq( ( ax - ( 0.022 + ( - 0.05 - fy ) * 0.35 ) ) / 0.0035 ) ) * smoothstep( - 0.085, - 0.07, fy ) * ( 1.0 - smoothstep( - 0.056, - 0.048, fy ) );
          float underLip = exp( - faceSq( ax / 0.014 ) - faceSq( ( fy + 0.0895 ) / 0.004 ) );
          float shade = clamp( 0.75 * nostril + 0.3 * underNose + 0.28 * alar + 0.14 * fold + 0.22 * underLip, 0.0, 1.0 );
          diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.42, 0.22, 0.18 ), shade );   // shadow in skin is red, never grey
          float frk = smoothstep( 0.66, 0.78, phN( rp * 640.0 + 11.0 ) ) * ( 0.2 + 0.8 * min( 1.0, cheek + 0.9 * nose + 0.3 * brow0 ) ) * ( 1.0 - chLip );
          diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.74, 0.58, 0.48 ), 0.34 * frk );
          if (uWeathered > .0) {
            float wind = smoothstep(.25,.75,blot)*min(1.,cheek+nose+.2);
            float fleck = smoothstep(.62,.8,phN(rp*315.+.46)) * min(1.,cheek+nose+.22);
            float corner = smoothstep(.041,.047,ax)*(1.-smoothstep(.048,.065,ax));
            float lines = 1.-smoothstep(.0002,.0014,min(abs(fy+.005+(.048-ax)*.22),abs(fy+.01-(.048-ax)*.46)));
            float scar = (1.-smoothstep(.0004,.0017,abs(vMsk.z-.039+fy*.29))) * (1.-smoothstep(.007,.016,abs(fy-.019)));
            diffuseColor.rgb *= 1. + uWeathered*(vec3(.04,-.08,-.09)*wind - .16*fleck - .24*corner*lines - .23*under - .17*fold);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.49,.3,.22),.84*scar);
          }
          chMask = vec3( sock + lash, chLip, brow );
        }
      } else if ( cm < 3.5 ) {
        float mw = smoothstep( 0.55, 0.85, phN( rp * 60.0 ) ), ms = phN( vec3( rp.x * 600.0, rp.y * 40.0, rp.z * 600.0 ) );
        roughnessFactor = 0.42 + 0.2 * chN2 + 0.14 * ( ms - 0.5 ); metalnessFactor = 0.5;   // a rough, dark iron: full metal only mirrors the blue fill light
        diffuseColor.rgb *= ( 0.7 + 0.4 * chN1 ) * ( 0.85 + 0.3 * ms ) * vec3( 1.0, 0.93, 0.82 );
        diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 1.6 + 0.02, mw * 0.4 );
      } else if ( cm < 4.5 ) {
        roughnessFactor = .15;
        diffuseColor.rgb *= 1.0 - .63 * smoothstep(-.001, .005, vMsk.w);
        diffuseColor.rgb *= mix(vec3(1.),vec3(1.,.74,.67),smoothstep(.007,.013,abs(abs(vMsk.z)-uEyeA.x)));
      } else if ( cm < 5.5 ) {
        float st = phN( vec3( rp.x * 420.0, rp.y * 46.0, rp.z * 420.0 ) ), lock = phN( vec3( rp.x * 95.0, rp.y * 9.0, rp.z * 95.0 ) );
        // a thin edge (the fringe, where a beard begins on the cheek) is strands with skin between them, not a cut line
        if (vMsk.z > .01 && mix(.56,st,chFine*.54) < vMsk.z) discard;
        diffuseColor.rgb *= ( 0.55 + 0.9 * st ) * ( 0.66 + 0.68 * lock ); chH = ( st - 0.5 ) * 0.0008 + ( lock - 0.5 ) * 0.002; roughnessFactor = 0.5; chHair = st;
      } else {
        float gr = phN( vec3( rp.x * 40.0, rp.y * 40.0, rp.z * 40.0 ) + phN( rp * 9.0 ) * 3.0 );
        float fig = phN( vec3( rp.x * 300.0, rp.y * 300.0, rp.z * 18.0 ) ) * 0.5 + phN( vec3( rp.x * 18.0, rp.y * 300.0, rp.z * 300.0 ) ) * 0.5;
        float dent = smoothstep( 0.78, 0.9, phN( rp * 130.0 ) );
        diffuseColor.rgb *= ( 0.62 + 0.5 * gr ) * ( 0.7 + 0.6 * fig ) * ( 1.0 - 0.5 * dent );
        chH = ( fig - 0.5 ) * 0.0006 - dent * 0.0008; roughnessFactor = 0.46 + 0.2 * fig;
      }
      {
        vec3 dp1 = dFdx( - vViewPosition ), dp2 = dFdy( - vViewPosition ); float d1 = dFdx( chH ), d2 = dFdy( chH );
        vec3 r1 = cross( dp2, normal ), r2 = cross( normal, dp1 ); float det = dot( dp1, r1 );
        vec3 gr = sign( det ) * ( d1 * r1 + d2 * r2 );
        normal = normalize( abs( det ) * normal - gr * ( gl_FrontFacing ? 1.0 : -1.0 ) );
      }`,
    fragmentEnd: /* glsl */ `
      {
        float wrap = cm < 0.5 ? 0.45 : cm < 1.5 ? 0.25 : cm < 2.5 ? 0.45 : ( cm > 4.5 && cm < 5.5 ) ? 0.4 : 0.0;
        float hs = 1.0;
        if ( vMsk.y > 0.001 ) {
          // the hood is a cone round its opening: a point deep inside sees the sun only near the axis
          float al = mix( 1.48, 0.62, vMsk.y );
          hs = smoothstep( cos( al + 0.17 ), cos( max( al - 0.17, 0.0 ) ), dot( phSunDir, uHoodAxis ) );
          outgoingLight -= ( reflectedLight.directDiffuse + reflectedLight.directSpecular ) * ( 1.0 - hs );
        }
        outgoingLight -= reflectedLight.indirectDiffuse * ( 1.0 - vMsk.x );
        vec3 sunV = normalize( mat3( viewMatrix ) * phSunDir );
        float ndl = dot( normal, sunV );
        float rnd = clamp( ( ndl + wrap ) / ( wrap + 1.0 ), 0.0, 1.0 ) - max( ndl, 0.0 );
        vec3 fill0 = uCharSky * 0.55 + uCharGround * 0.6;
        vec3 fill = mix( fill0, vec3( dot( fill0, vec3( 0.3, 0.5, 0.2 ) ) ), 0.7 ) * wrap * 0.75;
        vec3 base = diffuseColor.rgb, lift = mix( base, sqrt( base ), 0.22 );
#ifdef PH_CANOPY
        float open = smoothstep( 0.5, 0.9, phCanopyShade() );
#else
        float open = 1.0;
#endif
        outgoingLight += ( base * uCharSun * rnd * 0.35 * open * hs + lift * ( fill + uCharLift * ( 0.6 + 0.4 * normal.y ) ) * vMsk.x ) * RECIPROCAL_PI;
        if ( uHeldLight.w > 0.0 ) {
          vec3 amber = ( viewMatrix * vec4( uHeldLight.xyz, 1.0 ) ).xyz + vViewPosition;
          float wrap = max( 0.0, 0.23 + 0.77 * dot( normalize( amber ), normal ) );
          outgoingLight += base * vec3( 1., 0.46, 0.09 ) * ( uHeldLight.w * wrap / ( 1.0 + 19.0 * dot( amber, amber ) ) );
        }
        if ( cm > 1.5 && cm < 2.5 ) outgoingLight += base * vec3( 0.5, 0.12, 0.06 ) * uCharSun * rnd * 0.25 * open * hs * RECIPROCAL_PI;
        vec3 vdir = normalize( vViewPosition );
        float rim = pow( 1.0 - saturate( dot( normal, vdir ) ), 3.0 );
        if ( cm < 0.5 ) outgoingLight += rim * uCharSky * 0.05 * vMsk.x;
        if ( cm > 3.5 && cm < 4.5 ) {
          float sky = dot( uCharSky, vec3( 0.3333 ) );
          vec3 lw = normalize( mat3( viewMatrix ) * normalize( phSunDir + vec3( 0.0, 0.7, 0.0 ) ) );
          float gl = pow( max( dot( normal, normalize( lw + vdir ) ), 0.0 ), 260.0 );
          vec3 reflection = normalize(vdir + vec3(-.245,.178,0.));
          float wet = max(0.,dot(normal,reflection));
          // A small reflection of a gap in the canopy, widened and dimmed
          // in the shoulder view to avoid the single-pixel strobe.
          float glint = mix(.16,1.17,chFine)*pow(wet,mix(37.,335.,chFine));
          outgoingLight += vec3(.91,.96,1.) * (gl*.44+glint) * (.35+.65*hs) * sky + base*.28*sky*RECIPROCAL_PI;
        }
        if ( cm > 4.5 && cm < 5.5 ) {
          // hair shines in a band across its strands, which run down the head
          vec3 upV = normalize( mat3( viewMatrix ) * vec3( 0.0, 1.0, 0.0 ) );
          vec3 tg = normalize( upV - normal * dot( upV, normal ) + normal * ( chHair - 0.5 ) * 0.4 );
          vec3 lh = normalize( mat3( viewMatrix ) * normalize( phSunDir + vec3( 0.0, 0.9, 0.0 ) ) );
          float th = dot( tg, normalize( lh + vdir ) );
          float band = pow( max( 1.0 - th * th, 0.0 ), 30.0 );
          outgoingLight += ( base * 2.4 + 0.012 ) * band * ( uCharSun * 0.04 * open * hs + uCharSky * 0.4 + uCharLift * 0.3 ) * vMsk.x * RECIPROCAL_PI;
        }
        if ( uDbg > 3.5 ) outgoingLight = vDbg * 0.6;
        else if ( uDbg > 2.5 ) outgoingLight = mix( vec3( 0.12 ), vec3( 0.9, 0.1, 0.8 ), chMask.x ) + vec3( 0.0, 0.8, 0.0 ) * chMask.y + vec3( 0.0, 0.2, 1.0 ) * chMask.z + vec3( 0.7, 0.2, 0.0 ) * vMsk.y;
        else if ( uDbg > 1.5 ) outgoingLight = outgoingLight / max( base, vec3( 0.02 ) ) * 0.18;
        else if ( uDbg > 0.5 ) outgoingLight = ( normal * 0.5 + 0.5 ) * 0.6;
      }` + (fx ? FX_END : ''),
  });
  return { mat, u };
}
