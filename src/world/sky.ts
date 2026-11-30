// Sky dome: morning gradient, sun disc + halo, high cirrus, melting into the same fog the world uses.
import * as THREE from 'three';
import { SUN_DIR, shared } from '../core/gfx';

export class Sky {
  readonly mesh: THREE.Mesh;
  private mat: THREE.ShaderMaterial;
  constructor(fog: THREE.Fog) {
    this.mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
      uniforms: { uFogColor: { value: fog.color }, uScatter: { value: 1 }, uTime: shared.uTime, uSun: { value: SUN_DIR } },
      vertexShader: /* glsl */ `varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * vec4( mat3( viewMatrix ) * position, 1.0 ); gl_Position = p.xyww; }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uFogColor; uniform float uScatter; uniform float uTime; uniform vec3 uSun; varying vec3 vDir;
        float hash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
        float noise( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
          return mix( mix( hash( i ), hash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( hash( i + vec2( 0.0, 1.0 ) ), hash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y ); }
        float fbm( vec2 p ) { float a = 0.5, s = 0.0; for ( int i = 0; i < 4; i ++ ) { s += a * noise( p ); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
        void main() {
          vec3 d = normalize( vDir );
          float h = max( d.y, 0.0 );
          float s = max( dot( d, uSun ), 0.0 );
          vec3 zen = vec3( 0.2, 0.42, 0.86 ) * 1.5;
          vec3 hor = vec3( 0.86, 0.88, 0.86 ) * 2.0;
          vec3 sky = mix( hor, zen, pow( h, 0.42 ) );
          float s2 = s * s, s8 = s2 * s2 * s2 * s2;
          sky += vec3( 1.0, 0.62, 0.3 ) * ( s8 * 1.2 + s8 * s8 * s8 * s8 * 4.0 ) * uScatter;
          // cirrus
          vec2 cuv = d.xz / ( d.y + 0.18 );
          float c = fbm( cuv * vec2( 1.1, 2.4 ) + vec2( uTime * 0.003, 0.0 ) );
          float cl = smoothstep( 0.48, 0.82, c ) * smoothstep( 0.03, 0.3, d.y );
          sky = mix( sky, vec3( 2.4, 2.1, 1.8 ) * ( 0.7 + s8 ), cl * 0.55 );
          // sun disc
          sky += vec3( 90.0, 62.0, 34.0 ) * smoothstep( 0.99955, 0.9998, s ) * uScatter;
          // haze toward the horizon
          vec3 fogC = uFogColor + vec3( 1.0, 0.62, 0.3 ) * ( s8 * 0.9 + s8 * s8 * s8 * s8 * 2.2 ) * uScatter;
          sky = mix( sky, fogC * 1.25, exp( - h * 5.5 ) * 0.92 );
          if ( d.y < 0.0 ) sky = mix( sky, fogC, smoothstep( 0.0, -0.12, d.y ) );
          gl_FragColor = vec4( sky, 1.0 );
        }`,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), this.mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = -10;
  }
  update(fog: THREE.Fog): void { this.mat.uniforms.uScatter.value = fog.near; }
}
