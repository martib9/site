import * as T from './three.js';

// The renderer owns one world. Reuse these uniforms across sky, ground,
// windows and trees, including when a new district replaces the old one.
export const weather = {
  hour: { value: 15 },
  sunDirection: { value: new T.Vector3() },
  nightFactor: { value: 0 },
  wetness: { value: 0 },
  snowDepth: { value: 0 },
  cloudCover: { value: 0 },
  windTime: { value: 0 },
  sunset: { value: 0 },
  horizon: { value: new T.Color() },
  zenith: { value: new T.Color() },
  cloudLight: { value: new T.Color() }
};

const noise = new Uint8Array(256 * 256);
for (let i=0, seed=596; i<noise.length; i++) {
  seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
  noise[i] = seed >>> 24;
}
const cloudMap = new T.DataTexture(noise,256,256,T.RedFormat);
cloudMap.wrapS = cloudMap.wrapT = T.RepeatWrapping;
cloudMap.magFilter = T.LinearFilter;
cloudMap.minFilter = T.LinearMipmapLinearFilter;
cloudMap.generateMipmaps = cloudMap.needsUpdate = true;
cloudMap.userData.shared = true;

export function sky() {
  return new T.Mesh(new T.SphereGeometry(860,32,16),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    uniforms:{ ...weather, tex:{value:cloudMap} },
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 ray;
      uniform sampler2D tex;
      uniform vec3 horizon, zenith, sunDirection, cloudLight;
      uniform float windTime, cloudCover, nightFactor, sunset;
      void main(){
        vec3 d=normalize(ray);
        float h=max(0.,d.y);
        float facing=max(0.,dot(d,sunDirection));
        float glare=pow(facing,14.);
        vec3 air=mix(horizon,zenith,smoothstep(-.04,.52,h));
        air+=sunset*vec3(.62,.19,.05)*glare*exp(-h*4.);
        vec2 uv=.015*d.xz/(h+.082);
        vec2 drift=vec2(.00039,.00008)*windTime;
        // Two banks drift at different speeds, with a denser advancing edge.
        float n=.50*texture2D(tex,uv+drift).r+
                .27*texture2D(tex,uv*2.15+1.93*drift).r+
                .15*texture2D(tex,uv*4.4+4.18*drift).r+
                .08*texture2D(tex,uv*9.2+8.76*drift).r;
        float front=cloudCover*(.82+.18*cos(d.x*3.1+cloudCover*5.));
        float bank=smoothstep(.43,.68,n+.24*front);
        float rim=smoothstep(.50,.57,n)*(1.-smoothstep(.57,.68,n));
        vec3 cloud=cloudLight*(.76+.32*n+.21*rim*glare)*(1.-front*.38);
        float disc=smoothstep(.99989,.99996,facing);
        vec3 light=mix(vec3(1.,.86,.64),vec3(.61,.77,1.),nightFactor);
        air+=light*(disc*1.35+(.35*glare+1.14*pow(facing,200.))*(1.-.84*nightFactor))*(1.-cloudCover*.95);
        vec3 col=mix(air,cloud,bank*smoothstep(-.03,.22,h));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  }));
}

// Reuse the terrain's existing world-space variation mask and material
// sample. Snow retreats from footpaths first and mud collects by the kerb.
export function cover(material, kind, s) {
  const compile=material.onBeforeCompile;
  const key=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>key+'-cover-'+s.season;
  material.onBeforeCompile=shader=>{
    compile(shader);
    Object.assign(shader.uniforms,weather);
    shader.fragmentShader='uniform float wetness,snowDepth;\n'+shader.fragmentShader
      .replace('#include <alphamap_fragment>',`
        float edge=abs(abs(p.y-streetDepth-8.)-5.8);
        float grit=variance*.68+.32*fract(sin(dot(floor(p*8.),vec2(33.54,51.87)))*3858.);
        float soak=smoothstep(.05,.45,wetness+.40-grit);
        diffuseColor.rgb*=1.-.36*soak*wetness;
        ${s.season===2?`
          float slush=1.-smoothstep(.12,1.8,edge+grit-.75);
          float drift=smoothstep(.19,.62,snowDepth-grit*.70);
          ${kind==='paving'?`
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.82,.87),drift*.47);
          `:`
            vec3 trampled=mix(vec3(.30,.25,.20),diffuseColor.rgb,.66-.64*slush);
            diffuseColor.rgb=mix(trampled,diffuseColor.rgb,drift*(1.-.71*slush));
          `}
        `:s.season===3 && kind==='lawn'?`
          float path=abs(p.y+streetDepth+7.+p.x*.31+variance*.55);
          float trail=1.-smoothstep(.15,.83,path+grit*.31);
          vec3 soil=bare*(.95-.52*wetness);
          diffuseColor.rgb=mix(diffuseColor.rgb,soil,.20+.72*trail);
          float mound=.18*sin(p.x*1.07+p.y*.41)+.22*cos(p.y*.93-p.x*.28);
          float thaw=smoothstep(.29,.41,snowDepth+mound+(grit-.5)*.24);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.69,.75,.80),thaw*(1.-trail)*.87);
        `:''}
        #include <alphamap_fragment>
      `);
  };
  return material;
}

let lastTime, lastSeason, lastDistrict, minute, shadowTime;
const mix=T.MathUtils.lerp, smooth=T.MathUtils.smoothstep;
const tint=new T.Color();
const shadowDirection=new T.Vector3();
const palette=(out,day,dusk,night,sunset,dark)=>{
  out.set(day).lerp(tint.set(dusk),sunset).lerp(tint.set(night),dark);
};

export function climate(s, elapsed, sun, ambient, fog) {
  const dt=Math.max(0,Math.min(.15,elapsed-(lastTime??elapsed)));
  lastTime=elapsed;
  const winter=s.season===2, spring=s.season===3;
  const changed=lastDistrict!==s.district || lastSeason!==s.season;
  const w=weather;
  if(changed){
    w.snowDepth.value=winter?.42:spring?.25:0;
    w.wetness.value=spring?.48:0;
    w.cloudCover.value=s.rain?.67:0;
    lastDistrict=s.district;
    lastSeason=s.season;
  }
  const toward=(uniform,target,rate)=>{
    uniform.value=mix(uniform.value,target,1-Math.exp(-rate*dt));
    if(Math.abs(target-uniform.value)<.001)uniform.value=target;
    return uniform.value;
  };
  const rain=toward(w.cloudCover,Number(s.rain),.72);
  const wet=toward(w.wetness,s.rain&&!winter?1:spring?.31:0,s.rain?.48:.23);
  const snow=toward(w.snowDepth,winter?(s.rain?1:.42):spring?.06:0,winter?.30:.16);
  w.windTime.value+=dt*(1+rain*2.5);
  // Interpolate single-minute clock ticks. A scrub or preset goes directly
  // to the chosen light. Use the short path through midnight.
  const goal=s.minutes??(s.night?1320:900);
  const delta=(goal-(minute??goal)+2160)%1440-720;
  minute=!s.running||changed||minute==null||Math.abs(delta)>3
    ? goal : (minute+delta*(1-Math.exp(-16*dt))+1440)%1440;
  const hour=w.hour.value=minute/60;
  const above=Math.min(hour-6,20-hour);
  const dark=w.nightFactor.value=1-smooth(above,-1.35,.72);
  const sunset=w.sunset.value=(1-smooth(Math.abs(above),0,2.4))*(1-rain*.8);
  const day=smooth(above,0,4.7);
  // The Sleeper courtyard faces the late sun. Ease its offset back to
  // zero after dusk so the light direction is continuous at midnight.
  const west=s.district===0?.97*(smooth(hour,14,20)-smooth(hour,20,24)):0;
  const angle=(hour-13)*Math.PI/12+.35-west;
  const elevation=.075+day*(winter?.38:s.season===1?.51:.62)+.47*smooth(-above,0,3.8);
  const dir=w.sunDirection.value.set(-Math.sin(angle)*Math.cos(elevation),
    Math.sin(elevation),Math.cos(angle)*Math.cos(elevation));
  sun.position.copy(sun.target.position).addScaledVector(dir,176);
  palette(sun.color,s.season===1?0xffddaa:0xffebcc,0xff8845,0xaac7fa,sunset,dark);
  sun.color.lerp(tint.set(0xd7e9fd),rain*.55);
  sun.intensity=mix((1.05+day*2.68)*(1-rain*.72),.49,dark);
  palette(ambient.color,0xbad7ff,0xd7c0ba,0x8db6ff,sunset,dark);
  ambient.color.lerp(tint.set(0xd7e7f2),rain*.73*(1-dark));
  palette(ambient.groundColor,winter?0xd9e5ed:0xb99f85,0xbd8166,0xa67662,sunset,dark);
  ambient.intensity=mix(1.54+rain*.64-sunset*.24,.67,dark);
  palette(w.horizon.value,winter?0xd4e1eb:s.season===1?0xf1d3ac:0xc2d5e0,
    0xffb188,s.district===2?0x1d385d:0x1c2a43,sunset,dark);
  w.horizon.value.lerp(tint.set(winter?0xe0e7f0:0x9faeb9),rain*(1-dark));
  fog.color.copy(w.horizon.value);
  palette(w.zenith.value,0x32699a,0x484578,0x040a18,sunset,dark);
  w.zenith.value.lerp(tint.set(0x506075),rain*(1-dark));
  palette(w.cloudLight.value,0xfff4e3,0xfc9965,0x293c58,sunset,dark);
  w.cloudLight.value.lerp(tint.set(0xd8e3f2),rain*(1-dark));
  Object.assign(climate.profile,{minutes:goal,running:s.running,nightFactor:dark,
    wetness:wet,snowDepth:snow,cloudCover:rain,sunHeight:dir.y});
  // Track continuous direct light, limiting expensive shadow-map passes.
  const move=shadowDirection.distanceToSquared(dir);
  if(changed || (!s.running && move>1e-10) || (elapsed-shadowTime>.25 && move>.00001)){
    shadowTime=elapsed;
    shadowDirection.copy(dir);
    return true;
  }
  return false;
}
climate.profile={};
