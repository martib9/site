import { weather } from './climate.js';
import * as T from './three.js';

// Four original diffuse materials. Keep one GPU copy for the entire district.
// Fold successive tiles over their edges and let the gradients choose mip levels.
const atlas = new T.TextureLoader().load('./surfaces.webp');
atlas.userData.shared = true;
atlas.anisotropy = 4;
const sample = `
  uniform sampler2D surfaces;
  vec3 surface(vec2 tile, vec2 p) {
    vec2 uv = 1. - abs(mod(p, 2.) - 1.);
    return textureGrad(surfaces, tile * .5 + .01 + uv * .48,
                            dFdx(p) * .48, dFdy(p) * .48).rgb;
  }
`;

export function details(shader) {
  shader.uniforms.surfaces = {value:atlas};
  shader.fragmentShader = sample + shader.fragmentShader;
}

// The same metre scale applies to hundreds of different sizes of instanced
// blocks, including the paths, roof parapets, bridge deck and park benches.
export function stonework(material, wet=false, uplight=false) {
  material.onBeforeCompile=shader=>{
    details(shader);
    shader.uniforms.snowDepth=weather.snowDepth;
    shader.uniforms.duskHour=weather.hour;
    const vary='uniform float snowDepth,duskHour; varying vec3 place, axis; varying float topSurface;\n';
    shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      place=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
      axis=abs(normal);
      topSurface=normal.y;
    `);
    shader.fragmentShader=vary+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 uv=axis.y>.5 ? place.xz : vec2(place.x+place.z,place.y);
      bool ground=axis.y>.5 && (place.y<.1 || abs(place.y-6.74)<.01);
      bool path=ground && diffuseColor.g>.205 && diffuseColor.r<.47;
      vec2 tile=path ? vec2(1.) : ground ? vec2(0.) : vec2(0.,1.);
      vec3 tex=surface(tile,uv/(path?3.4:4.7));
      float relief=tex.g-(path?.46:ground?.385:.675);
      diffuseColor.rgb*=clamp(1.+relief*(ground?2.45:1.75),.36,1.56);
      if(topSurface>.96 && place.y>1.8 && !ground){
        float drift=surface(vec2(1.,0.),place.xz*.096).r;
        float cover=smoothstep(.03,.53,snowDepth+.62*(drift-.55));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.67,.75,.81),cover*.91);
      }
      if(!ground) diffuseColor.rgb*=.72+.28*smoothstep(-.1,1.75,place.y);
      if(axis.y>.5 && place.y>5. && diffuseColor.g<.065) {
        float tar=surface(vec2(0.),place.xz*.19).g;
        diffuseColor.rgb*=clamp(.24+tar*2.7,.7,1.68);
      }
      ${wet?'if(ground) diffuseColor.rgb*=.72;':''}
    `).replace('#include <opaque_fragment>',`
      ${uplight?'outgoingLight += (smoothstep(16.5,18.75,duskHour)*(1.-smoothstep(22.5,24.,duskHour))+.21)*diffuseColor.rgb*vec3(.64,.36,.11)*(.42+.7*pow(max(0.,cos(place.x*1.22)),4.))*exp(-.027*place.y);':''}
      #include <opaque_fragment>
    `);
  };
  material.customProgramCacheKey=()=> 'stonework-'+wet+'-'+uplight;
  return material;
}

export function terrain(material,kind,s,depth) {
  material.onBeforeCompile=shader=>{
    details(shader);
    shader.uniforms.streetDepth={value:depth/2};
    shader.vertexShader='varying vec2 groundPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      groundPoint=(modelMatrix*vec4(position,1.)).xz;
    `);
    shader.fragmentShader='varying vec2 groundPoint; uniform float streetDepth;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=groundPoint;
      float variance=surface(vec2(1.,0.),mat2(.72,.69,-.69,.72)*p*.044).g;
      ${kind==='lawn' ? `
        vec3 dirt=surface(vec2(1.,0.),p*.48+vec2(.1,.17));
        float park=abs(p.y+streetDepth+12.)-1.45;
        float pavement=abs(p.y-streetDepth-8.)-5.8;
        float worn=1.-smoothstep(.15,2.4,min(park,pavement)+dirt.g*1.2-.5);
        float patchiness=smoothstep(.26,.55,variance);
        vec3 bare=pow(dirt,vec3(2.2))*vec3(.91,.82,.74);
        diffuseColor.rgb=mix(diffuseColor.rgb,bare,(.06+.4*patchiness+.42*worn));
        diffuseColor.rgb*=clamp(.65+variance*.84,.64,1.26);
      ` : kind==='paving' ? `
        vec3 paver=surface(vec2(1.),p*.31);
        diffuseColor.rgb=mix(diffuseColor.rgb,pow(paver,vec3(2.2)),.74);
      ` : `
        diffuseColor.rgb*=.88+.25*variance;
      `}
    `);
  };
  material.customProgramCacheKey=()=> 'terrain-'+kind+'-'+s.rain;
  return material;
}
