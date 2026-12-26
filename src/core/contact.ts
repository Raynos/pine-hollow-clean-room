// Paired depth horizons in the final HDR pass. Symmetric samples on a
// tilted plane cancel. A nearby surface closing one side takes light away.
// Long discontinuities (a railing against the sky) fall outside the kernel.
export function contactShader(phone: boolean): string {
  return /* glsl */ `
    uniform sampler2D tDepth;
    uniform vec3 uLens; // near, 1-near/far, focal length in render pixels
    uniform float uContact;

    float rangeAt(vec2 p) {
      float raw = texture2D(tDepth,p).r;
      return uLens.x / max(1.0 - raw * uLens.y, 0.00001);
    }
    float horizon(vec2 uv, vec2 offset, float centre, float radius) {
      vec2 delta = centre - vec2(rangeAt(uv + offset), rangeAt(uv - offset));
      vec2 falloff = 1.0 - smoothstep(vec2(0.08),vec2(0.42 + radius * 2.0),abs(delta));
      vec2 slopes = delta * inversesqrt(delta*delta + radius*radius);
      return max(0.0, dot(slopes,falloff) - 0.075);
    }
    vec3 surfaceLight(vec2 uv, vec3 c, float z) {
      if (z < uLens.x * 1.08 || z > 42.0 || uContact <= 0.0) return c;
      vec2 px = 1.0/uRes;
      float footprint = z/uLens.z;
      float extent = clamp(0.24/footprint, 3.0, 20.0);
      // Integer offsets prevent a subpixel offset from moving one side
      // of a pair before the other. Keep directions stable between frames.
      float shade = horizon(uv, vec2(px.x,0.0), z, footprint)
                  + horizon(uv, vec2(0.0,px.y), z, footprint);
      vec2 d = max(vec2(1.0),floor(extent * vec2(0.48,0.34) + 0.5));
      shade += horizon(uv,d*px,z,length(d)*footprint);
      shade += horizon(uv,vec2(-d.y,d.x)*px,z,length(d)*footprint);
      ${phone ? 'shade *= 0.25;' : `
        d = max(vec2(1.0),floor(extent * vec2(0.91,0.24) + 0.5));
        shade += horizon(uv,vec2(d.x,-d.y)*px,z,length(d)*footprint);
        shade += horizon(uv,vec2(d.y,d.x)*px,z,length(d)*footprint);
        shade *= 1.0/6.0;
      `}
      float luma = dot(c,vec3(0.2126,0.7152,0.0722));
      float influence = (1.0 - smoothstep(12.0,42.0,z)) * (1.0 - smoothstep(0.42,2.0,luma));
      return c * (1.0 - min(0.53,shade*0.94) * uContact * influence * vec3(1.0,0.96,0.90));
    }`;
}

// Integrate air up to the first solid surface, in world space. A point on
// the ray looks up through exactly the same gap as the ground below it.
// This keeps the light in the clearing when the camera turns away.
export function forestLightShader(phone: boolean): string {
  const samples = phone ? 4 : 7;
  return /* glsl */ `
    uniform mat4 uEyeToWorld;
    uniform vec3 uSunDir;
    uniform sampler2D uCanopy;
    uniform vec4 uCanopyScale;
    uniform float uAir;
    vec3 forestLight(vec2 uv,float depth) {
      if (uAir < .001 || depth < 4.) return vec3(0.);
      vec3 ray = mat3(uEyeToWorld) * vec3((uv - .5)*uRes/uLens.z,-1.);
      float travel = min(44.,depth*length(ray)) - 4.;
      ray = normalize(ray);
      float stepLen = travel / ${samples}.;
      vec3 samplePos = uEyeToWorld[3].xyz + ray*(4. + .5*stepLen);
      float sun = 0., mist = 0.;
      for (int i=0; i<${samples}; ++i) {
        vec2 ground = samplePos.xz - uSunDir.xz * (samplePos.y - 5.) / uSunDir.y;
        float light = texture2D(uCanopy,ground*uCanopyScale.x + uCanopyScale.y).r;
        // Cold air pools in hollows, breaking over the banks.
        float layer = 7. + 1.8*sin(samplePos.x*.21 - uTime*.13) + 1.26*sin(samplePos.z*.35 - uTime*.18);
        float low = 1. - smoothstep(layer-3.,layer+3.,samplePos.y);
        sun += smoothstep(.35,.89,light) * (.54 + low*.46) * (1. - smoothstep(14.,34.,samplePos.y));
        mist += low * (1. - light*.55);
        samplePos += ray * stepLen;
      }
      float forward = max(0.,dot(uSunDir,ray));
      vec3 light = vec3(1.,.815,.51) * (.00059+.00286*pow(forward,5.)) * sun;
      return (light + vec3(.43,.67,.8) * mist*.00087) * stepLen * uAir;
    }`;
}
