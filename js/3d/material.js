/* ============================================================================
   KITOZ BURGER — Food shading
   ----------------------------------------------------------------------------
   Every ingredient is a physical material whose colour, gloss and surface
   relief are computed per pixel from 3D noise. No textures to download, and no
   seams, because nothing depends on UV mapping.

   Two extra terms make a stack of food read as a stack:
   • analytic ambient occlusion — each layer is treated as a disc, so the gap
     between two layers goes dark and opens up again as the burger comes apart
   • a wrapped-light term for things light passes through (cheese, tomato …)
   ========================================================================== */
import * as THREE from "../../vendor/three.js";

export const MAX_DISCS = 20;

/** Shared by every food material; the stage updates these once per frame. */
export const shared = {
  uDisc: { value: Array.from({ length: MAX_DISCS }, () => new THREE.Vector4(0, 0, 0, 0)) },
  uInv: { value: new THREE.Matrix4() },
  uKeyDir: { value: new THREE.Vector3(0.4, 0.8, 0.5) },
};

/** "#rrggbb" -> linear-light vec3 literal, so shader colours match CSS colours. */
export function rgb(hex) {
  const c = new THREE.Color(hex);
  return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`;
}

const NOISE = /* glsl */ `
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
float vn(vec3 p){
  vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+17.1; a*=.5; } return s; }
float fbm2(vec3 p){ return .62*vn(p)+.38*vn(p*2.1+9.7); }
float ridge(vec3 p){ float a=.5,s=0.; for(int i=0;i<3;i++){ s+=a*(1.-abs(2.*vn(p)-1.)); p=p*2.1+5.3; a*=.5; } return s; }
`;

/**
 * @param {object} o
 * @param {string} o.height  GLSL body returning surface relief at p (object units)
 * @param {string} o.color   GLSL body; sets `col` (linear rgb) and `rough`
 * @param {number} [o.sss]   how much light bleeds through, 0–1
 */
export function food(o) {
  const mat = new THREE.MeshPhysicalMaterial({
    roughness: 0.6,
    clearcoat: o.clearcoat || 0,
    clearcoatRoughness: o.clearcoatRoughness ?? 0.3,
    sheen: o.sheen || 0,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color(o.sheenColor || "#ffffff"),
    side: o.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    envMapIntensity: o.env ?? 1,
    specularIntensity: o.spec ?? 1,
  });
  const lift = { value: 0 };
  mat.userData.lift = lift; // 0–1: brightens a layer while its name is hovered

  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, { uLift: lift });
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>
        varying vec3 vP; varying vec3 vN0; varying vec3 vB; uniform mat4 uInv;`)
      .replace("#include <project_vertex>", `#include <project_vertex>
        vP = position; vN0 = normal;
        vec4 bp = vec4(transformed,1.);
        #ifdef USE_INSTANCING
          bp = instanceMatrix * bp;
        #endif
        vB = (uInv * modelMatrix * bp).xyz;`);

    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec3 vP; varying vec3 vN0; varying vec3 vB;
        uniform mat4 uInv; uniform vec4 uDisc[${MAX_DISCS}]; uniform vec3 uKeyDir; uniform float uLift;
        ${NOISE}
        float foodH(vec3 p){ ${o.height || "return 0.;"} }
        void foodC(vec3 p, vec3 n, float h, inout vec3 col, inout float rough){ ${o.color} }
        float foodAO(vec3 p, vec3 n){
          float r=length(p.xz), up=1., dn=1.;
          for(int i=0;i<${MAX_DISCS};i++){
            vec4 d=uDisc[i];
            if(d.w<.01) continue;
            float dy=d.x-p.y, g=abs(dy)-d.z;
            if(g<=.004) continue;
            float e=d.y-r, occ=(.5+.5*e/sqrt(e*e+g*g+.0016))*d.w;
            float f=clamp(n.y*sign(dy)*.55+.5,0.,1.);
            if(dy>0.) up=min(up,1.-occ*f); else dn=min(dn,1.-occ*f);
          }
          return clamp(up*dn,.03,1.);
        }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float fH=foodH(vP); vec3 fCol=vec3(.5); float fRough=.6;
        foodC(vP, normalize(vN0), fH, fCol, fRough);
        diffuseColor.rgb=fCol;`)
      .replace("#include <roughnessmap_fragment>", `float roughnessFactor=clamp(fRough,.05,1.);`)
      .replace("#include <normal_fragment_maps>", `
        {
          vec3 sp=-vViewPosition, sx=dFdx(sp), sy=dFdy(sp), px=dFdx(vP), py=dFdy(vP);
          float k=length(sx)/max(length(px),1e-6);
          vec2 dH=vec2(foodH(vP+px)-fH, foodH(vP+py)-fH)*k;
          vec3 R1=cross(sy,normal), R2=cross(normal,sx);
          float det=dot(sx,R1)*faceDirection;
          normal=normalize(abs(det)*normal - sign(det)*(dH.x*R1+dH.y*R2));
        }`)
      .replace("#include <aomap_fragment>", `
        {
          vec3 wn=inverseTransformDirection(normal,viewMatrix);
          vec3 bn=normalize(mat3(uInv)*wn);
          float ao=foodAO(vB,bn);
          vec3 aoc=pow(vec3(ao),vec3(1.)-.6*clamp(fCol,0.,1.)); aoc*=mix(vec3(1.,.70,.52),vec3(1.),smoothstep(0.,.8,ao));   // light bounces between bright layers
          reflectedLight.indirectDiffuse*=aoc;
          reflectedLight.indirectSpecular*=ao;
          reflectedLight.directDiffuse*=mix(vec3(1.),aoc,.45);
          reflectedLight.directSpecular*=mix(1.,ao,.6);
          #ifdef USE_CLEARCOAT
            clearcoatSpecularIndirect*=ao; clearcoatSpecularDirect*=mix(1.,ao,.6);
          #endif
          float wrap=pow(clamp(dot(wn,uKeyDir)*.5+.5,0.,1.),1.5);
          totalEmissiveRadiance+=fCol*aoc*(wrap*${(o.sss || 0).toFixed(3)} + uLift*.55);
        }`);
  };
  mat.customProgramCacheKey = () => o.name;
  mat.name = o.name;
  return mat;
}
