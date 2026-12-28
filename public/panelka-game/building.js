import { streetfront } from './streetfront.js';
import { casing, dressed, displayAtlas } from './joinery.js';
import { weather } from './climate.js';
import { reflections, probeGLSL } from './lighting.js';
import { details, stonework } from './surfaces.js';
import * as THREE from './three.js';

// Architectural interpretations. One section spans five bays, with the
// stairwell in the middle. Positive relief moves a bay towards the street.
const sections = [
  // width, overall depth, balcony projection, bay relief, balcony locations, accent
  [15, 13.6, 1.15, [0, 0, .14, 0, 0], [0, 3], 0x789592],      // 1-464
  [16, 15, 1.3, [0, 0, .8, 0, 0], [0, 1, 3, 4], 0x9d6450],   // 121
  [17, 17, 1.4, [1.3, 0, .32, 0, 1.3], [0, 4], 0x905043],   // P-44
  [14, 16, 1.95, [0, 0, 1.85, 0, 0], [0, 1, 3, 4], 0xa58461], // II-68
  [15, 13, .86, [0, 0, 0, 0, 0], [1, 3], 0x7d8470],         // 1-515
  [18, 18, 1.3, [0, 2, 0, 2, 0], [1, 3], 0x627684],         // P-3
  [18, 19, 1.6, [2.4, .9, 0, .9, 2.4], [1, 3], 0x9f7756],   // KOPE
  [16, 15, 1.1, [0, 0, .5, 0, 0], [0, 3], 0xa78252],        // II-49
  [16, 17, 1.3, [1.8, 1.8, 0, 1.8, 1.8], [0, 4], 0x688887], // P-46
  [17, 17, 1.4, [0, 0, .35, 0, 0], [0, 4], 0x984f35],       // P-44T
  [18, 19, .45, [.38, 0, .35, 0, .38], [], 0x383e44],       // Glass tower
  [20, 23, 1.65, [0,.48,.72,.48,0], [], 0x5c4b3b],          // Terraced
  [17, 15, .95, [.47,0,.25,0,.47], [0,4], 0xc3ac88],        // Tenement
  [19, 19, 1.1, [1.06,0,.72,0,1.06], [1,3], 0xc8bc9e]       // Stalinist
];
const finishes = 'dfd4b8 b1bdbb 93ac91 dfac80 c37761 a1afc5 838e99 b4a1a1 d9c07e 638b8a c7b9a2 8d9996 ccb2a0 867e72 e1e3e1'.split(' ');
const hash = n => THREE.MathUtils.euclideanModulo(Math.sin(n * 17.331 + 87.59) * 43758.54, 1);
const tiles = new Map();

// The catalogue, editable block and adjoining residential rows share a
// bounded set of immutable textures across changes of district and weather.
function paint(key, w, h, draw) {
  if (!tiles.has(key)) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    draw(canvas.getContext('2d'));
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    map.userData.shared = true;
    tiles.set(key, map);
  }
  return tiles.get(key);
}

function panel(worn, brick) {
  return paint('concrete' + worn + brick, 256, 256, ctx => {
    const image = ctx.createImageData(256, 256);
    for (let i = 0; i < 65536; i++) {
      const x = i % 256, y = i >> 8;
      let v = 233 + (hash(i) - .5) * (worn ? 62 : 34);
      if (worn) v += 7 * Math.sin(x * .12 + Math.cos(y * .08)) + 6 * Math.cos(y * .06 + x * .02);
      if (brick && (y % 7 === 0 || (x + 10 * (Math.floor(y / 7) % 2)) % 20 === 0)) v -= 50;
      image.data.set([v, v, v, 255], i * 4);
    }
    ctx.putImageData(image, 0, 0);
    if (worn) {
      for (let i = 0; i < 114; i++) {
        const y = i % 2 ? 0 : 191;
        const x = 256 * hash(i + 82);
        const length = hash(i) * (y ? 65 : 106);
        const fade = ctx.createLinearGradient(0, y, 0, y + length);
        fade.addColorStop(0, 'rgba(63,45,31,.14)');
        fade.addColorStop(1, 'rgba(63,45,31,0)');
        ctx.fillStyle = fade;
        ctx.fillRect(x, y, 1 + hash(i + 785) * 9, length);
      }
    }
    for (const [size, color] of [[15, '#261f190d'], [6, '#2b211b18'], [2, '#302d2988']]) {
      ctx.lineWidth = size;
      ctx.strokeStyle = color;
      ctx.strokeRect(0, 0, 256, 256);
    }
    ctx.fillStyle = '#ffffff88';
    ctx.fillRect(2, 2, 1, 252);
    ctx.fillRect(2, 2, 252, 1);
  });
}

// Eight back walls. Each cell has a distinct wallpaper, light source,
// furniture layout and silhouette. The GPU projects these into room boxes.
function roomAtlas() {
  return paint('apartments', 1024, 512, c => {
    for (let i = 0; i < 8; i++) {
      c.save();
      c.translate(i % 4 * 256, Math.floor(i / 4) * 256);
      c.beginPath();
      c.rect(0, 0, 256, 256);
      c.clip();
      const rect = (x, y, w, h, color) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
      rect(0, 0, 256, 256, ['#ffe3bd', '#f4c18b', '#e3ceb5', '#f9edd8'][i % 4]);
      for (let x = 0; x < 256; x += 8 + i) rect(x, 0, 3, 256, '#906a5120');
      rect(0, 232, 256, 24, '#8e674a');
      rect(0, 0, 256, 8, '#b39b74');
      const shelf = i % 2 ? 187 : 6;
      rect(shelf, 41, 63, 206, '#674833');
      for (let y = 44; y < 220; y += 38) {
        rect(shelf + 3, y, 57, 34, '#372e24');
        for (let j = 0; j < 9; j++) {
          const h = 13 + hash(i * 5 + y + j) * 20;
          rect(shelf + 4 + j * 6, y + 34 - h, 5, h, ['#967056', '#b09979', '#644943', '#5f665e'][j % 4]);
        }
      }
      const x = i % 2 ? 15 : 91;
      if (i % 3 === 0) {
        rect(x, 47, 143, 64, '#ebe4cb');
        rect(x + 2, 112, 139, 57, '#b1a282');
        rect(x, 165, 143, 81, '#70503b');
        rect(x - 2, 162, 147, 6, '#f5ead1');
        for (let j = 1; j < 4; j++) rect(x + 35 * j, 47, 2, 64, '#766654');
        rect(x + 30, 147, 24, 15, '#40342b');
      } else {
        rect(x + 24, 76, 80, 52, '#503524');
        rect(x + 29, 81, 70, 42, i % 2 ? '#829193' : '#c0a885');
        rect(x + 29, 107, 70, 16, '#6d654a');
        rect(x, 165, 151, 68, '#684133');
        rect(x + 8, 159, 134, 43, i % 2 ? '#ac7657' : '#65746e');
        rect(x + 18, 171, 33, 25, '#d4ae80');
        rect(x + 8, 203, 134, 16, '#9b6f4f');
      }
      const light = 85 + hash(i + 92) * 86;
      const glow = c.createRadialGradient(light, 61, 4, light, 65, 165);
      glow.addColorStop(0, '#fffde9ee');
      glow.addColorStop(.42, '#ffcb784a');
      glow.addColorStop(1, '#3c230798');
      rect(0, 0, 256, 256, glow);
      if(i===2 || i===5){
        const vignette=c.createLinearGradient(0,0,256,0);
        vignette.addColorStop(0,'#3b211944');vignette.addColorStop(1,'#3b2119aa');
        rect(0,0,256,256,vignette);
      }
      c.restore();
    }
  });
}

// Each elevation reflects a tiled panorama. Sampling along the reflected
// view ray keeps adjoining panes coherent as the viewer orbits the block.
function surroundings(night, snow) {
  return paint('street-reflection'+night+snow,1024,512,c=>{
    const sky=c.createLinearGradient(0,0,0,512);
    sky.addColorStop(0,night?'#132540':'#6da1c1');
    sky.addColorStop(.47,night?'#425d7d':'#fff4dd');
    sky.addColorStop(.53,night?'#2a3039':snow?'#d6e5ec':'#777665');
    sky.addColorStop(1,night?'#080f17':snow?'#c5d3da':'#453f33');
    c.fillStyle=sky;c.fillRect(0,0,1024,512);
    for(let i=0;i<20;i++){
      const x=i*56-10, y=238-Math.round(hash(145+i)*13)*9;
      c.fillStyle=night?'#111b29':['#75838b','#8b8b8c','#9f9890'][i%3];
      c.fillRect(x,y,52,289-y);
      c.fillRect(x+12,y-7,13,7);
      c.fillStyle=night?'#0c121d':'#575c61';
      c.fillRect(x+43,y,9,289-y);
      for(let f=y+4;f<282;f+=9) for(let j=2;j<43;j+=7) {
        c.fillStyle=night && hash(x+j*37+f)>.65?'#ffd18e':night?'#1e2d39':'#444e58';
        c.fillRect(x+j,f,4,5);
      }
    }
    for(let i=0;i<180;i++){
      const x=hash(i)*1024, y=294-hash(i*3)*38;
      c.fillStyle=night?'#06121cdd':snow?'#77828add':'#383e32dd';
      c.fillRect(x,y,2,317-y);
      c.beginPath();c.arc(x,y,5+hash(i+81)*9,0,Math.PI*2);c.fill();
    }
  });
}

// Foreground light fittings and plants occupy a second plane inside each
// room. The cutout layer moves faster than the far wall when seen obliquely.
function furnishings() {
  return paint('furnishings',1024,512,c=>{
    for(let i=0;i<8;i++){
      c.save();
      c.translate(i%4*256,Math.floor(i/4)*256);
      const x=72+hash(732+i)*112;
      c.fillStyle='#534230';c.fillRect(x-1,0,2,79);
      const glow=c.createRadialGradient(x,81,3,x,81,63);
      glow.addColorStop(0,'#fffadaec');glow.addColorStop(.35,'#ffd37b68');glow.addColorStop(1,'#ffd37b00');
      c.fillStyle=glow;c.fillRect(x-63,18,126,126);
      c.fillStyle='#fff8c7';c.beginPath();c.ellipse(x,81,17,9,0,0,Math.PI*2);c.fill();
      c.fillStyle=i%3?'#eba958':'#ffedd0';
      c.beginPath();c.moveTo(x-15,68);c.lineTo(x+15,68);c.lineTo(x+24,84);c.lineTo(x-24,84);c.fill();
      if(i%3===0){
        c.fillStyle='#312721';c.fillRect(42,185,173,9);
        c.fillRect(50,193,7,63);c.fillRect(199,193,7,63);
        c.fillStyle='#976138';c.fillRect(145,146,4,36);
        c.fillRect(143,146,25,4);c.fillRect(163,146,4,24);
        c.fillStyle='#eed5b0';c.fillRect(62,171,13,14);
        c.fillRect(88,174,11,11);
        c.restore();continue;
      }
      const p= i%2?184:80;
      c.fillStyle='#523d2d';c.fillRect(p-29,197,58,8);c.fillRect(p-24,202,5,54);c.fillRect(p+18,202,5,54);
      for(let j=0;j<21;j++){
        const a=hash(j+i*39)*2.7-1.35;
        const y=188-hash(j*11+i+3)*47;
        c.strokeStyle='#343720';c.beginPath();c.moveTo(p,184);c.lineTo(p+a*16,y);c.stroke();
        c.fillStyle=j%3?'#394323':'#555731';
        c.beginPath();c.ellipse(p+a*16,y,5,13,a,0,Math.PI*2);c.fill();
      }
      c.fillStyle='#ab5e36';c.fillRect(p-13,178,26,19);
      c.fillStyle='#d48354';c.fillRect(p-15,176,30,4);
      c.restore();
    }
  });
}

export function roomMaterial(night, rain, snow, tower, district=0, preview=false) {
  return new THREE.ShaderMaterial({
    fog:true,
    uniforms: {
      ...reflections,
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      rooms: { value: roomAtlas() },
      displays: { value: displayAtlas() },
      streets: { value: surroundings(night,snow) },
      furniture: { value: furnishings() },
      tower: { value: Number(tower) },
      night: preview ? {value:0} : weather.nightFactor,
      hour: preview ? {value:15} : weather.hour,
      district: {value:district},
      wet: preview ? {value:0} : weather.wetness
    },
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec3 eye, centre, bounce;
      varying vec2 coord;
      varying vec3 style;
      void main() {
        mat4 m = modelMatrix * instanceMatrix;
        vec4 p = m * vec4(position, 1.);
        vec3 ray = cameraPosition - p.xyz;
        bounce=reflect(-ray,normalize(m[2].xyz));
        eye = vec3(dot(ray, normalize(m[0].xyz)), ray.y, dot(ray, normalize(m[2].xyz)));
        centre = vec3(dot(p.xyz, normalize(m[0].xyz)), p.y, 0.);
        coord = uv;
        style = instanceColor;
        vec4 mvPosition = viewMatrix * p;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <fog_pars_fragment>
      ${probeGLSL}
      uniform sampler2D rooms, streets, furniture, displays;
      uniform float night, wet, tower, hour, district;
      varying vec3 eye, style, centre, bounce;
      varying vec2 coord;
      void main() {
        // Trace the view from the pane to the nearest wall, floor or ceiling.
        vec2 ray = -eye.xy / max(.001, eye.z);
        vec2 origin = (coord - .5) * vec2(.52, .58);
        vec2 hit = (.5 - sign(ray) * origin) / max(abs(ray), vec2(.0001));
        float distanceInRoom = min(.66, min(hit.x, hit.y));
        vec2 wall = origin + ray * distanceInRoom + .5;
        float id = floor(style.g * 7.999);
        vec2 cell = vec2(mod(id, 4.), floor(id / 4.));
        vec3 color = texture2D(rooms, (cell + clamp(wall, .015, .985)) / vec2(4., 2.)).rgb;
        if(distanceInRoom < .66) {
          color = vec3(.56, .39, .24) * (.36 + distanceInRoom * .62);
          if(hit.y < hit.x) color *= ray.y > 0. ? 1.75 : .32;
          else color *= .94 + .06 * cos(distanceInRoom * 135.);
        }
        vec2 fg = origin + ray * .29 + .5;
        if(distanceInRoom > .29) {
          vec4 layer=texture2D(furniture, (cell + clamp(fg,.01,.99)) / vec2(4.,2.));
          color=mix(color, layer.rgb, layer.a);
        }
        color*=.81+.22*smoothstep(-.3,.21,coord.y);
        // Sheer curtains sit just inside the glass.
        float x = coord.x + .05 * ray.x + .013 * sin(coord.y * 6. + style.b*4.);
        float curtain = step(x, .05 + style.b * .26) + step(.99 - style.g * .24, x);
        color = mix(color, vec3(.72,.58,.41) * (.76 + .24 * cos(x * 114.)), min(1., curtain) * .81);
        float blind = step(.87,style.g) * smoothstep(.5,.52,coord.y + style.b * .48);
        color=mix(color, vec3(.38,.34,.29) * (.8+.14*sin(coord.y*128.)),blind);
        float sheer=step(.49,style.g)*step(style.g,.61);
        color=mix(color,vec3(.74,.67,.59)*(.93+.07*cos(x*132.)),sheer*.34);
        vec3 tint = mix(vec3(1.,.72,.47), vec3(.82,1.,1.16), step(.86, style.b));
        tint=mix(tint,vec3(.6,.81,1.3),step(style.b,.072));
        vec3 dim = mix(vec3(.085,.12,.17), vec3(.013,.023,.052), night);
        // Individual flats follow staggered supper and bedtime schedules.
        float supper=smoothstep(16.+style.g*2.,17.+style.g*2.,hour);
        float awake=1.-smoothstep(21.+style.b*2.,22.+style.b*2.,hour);
        float occupation=hour<5.?smoothstep(.59,.87,style.b):mix(awake,1.,.35);
        if(hour<5.)occupation=max(occupation,(1.-smoothstep(.2,1.3,hour))*style.b*.5);
        float lit=style.r*mix(.72,1.,supper)*occupation;
        color *= mix(dim, tint * (.32 + night * 1.33 + style.g * .32 + .39*supper), lit);
        // Codes 2–7 select a commercial or civic use. Shallow fixture
        // bays sit close to the glass, beyond a second row of mullions.
        if(style.r>1.5){
          bool vestibule=style.r>7.5;
          float index=style.r-(vestibule?5.:2.);
          vec2 coords=vec2(mod(index,3.),floor(index/3.));
          vec2 shelf=(coord-.5)*vec2(.81,.8)+.5+ray*.154;
          if(vestibule)shelf=vec2(.04+.92*(style.g+.25*coord.x),.11+.79*coord.y)+ray*.082;
          else shelf.x+=.12*(style.g-.5);
          vec3 stock=texture2D(displays,(coords+clamp(shelf,.006,.994))/vec2(3.,2.)).rgb;
          float off=max(abs(shelf.x-.5),abs(shelf.y-.5));
          float occupied=index<3.||index>4.5?1.:mix(.96,.075,night);
          if(vestibule)stock*=vec3(.42,.51,.64);
          color=mix(stock,vec3(.09,.077,.055),smoothstep(.48,.52,off))*occupied;
          color*=.72+night*.35;
          lit=occupied;
        }
        vec3 v = normalize(eye);
        vec2 reflected = centre.xy - eye.xy * 41. / max(eye.z,4.);
        vec2 uv=vec2(fract(reflected.x/232.),clamp(.37 + reflected.y/115.,.01,.99));
        vec2 bow=(coord-.5)*(.012+.014*style.g);
        if(district==2.)uv+=bow;
        vec3 reflection=texture2D(streets,uv).rgb;
        if(probeReady>.5) {
          vec3 reflectedScene=textureCube(streetProbe,normalize(bounce)+(district==2.?vec3(bow,0.):vec3(0.)), .56).rgb;
          reflection=mix(reflection,reflectedScene,.71);
        }
        float fresnel=.18 + .84 * pow(1.-clamp(v.z,0.,1.),4.);
        float reflectance=fresnel + .13 * wet + tower*.29 + style.b*.07;
        reflection*=mix(vec3(1.),vec3(.67,.87,1.),tower);
        color=mix(color,reflection,clamp(reflectance,0.,.94)*(1.-lit*.56));
        color+=.029 * (1.-night) * vec3(.28,.48,.62) * (.75+tower*.6);
        if(district==2.){
          float wash=sin(coord.x*67.+style.b*41.+.08*sin(coord.y*13.));
          color*=1.-.085*smoothstep(.62,1.,wash)*smoothstep(.05,.4,coord.y);
        }
        // Rare sun glints fall across individual panes.
        float glint=max(0.,dot(v,normalize(vec3(.59,-.34,1.))));
        color+=vec3(.85,.65,.38)*pow(glint,185.)*(1.-night)*(1.-wet);
        // Painted sash, transom and the shadow from the concrete reveal.
        float border = min(min(coord.x, 1.-coord.x), min(coord.y, 1.-coord.y));
        float split = style.b > .62 ? .5 : .35;
        float bar = abs(coord.x - split);
        if(split < .4) bar = min(bar, abs(coord.x - .68));
        if(style.g > .54) bar = min(bar, abs(coord.y - .77));
        // Filter subpixel mullions as the camera recedes.
        float px = min(.18, max(fwidth(coord.x), fwidth(coord.y)));
        float bars = clamp((mix(.014,.007,tower) - bar) / px + .5, 0., min(1., .034 / px));
        float surround = clamp((mix(.038,.012,tower) - border) / px + .5, 0., 1.);
        vec3 sash = mix(vec3(.48,.47,.42), vec3(.065,.079,.095), night) * (.55 + .45 * style.b);
        sash=mix(sash,vec3(.026,.029,.031),tower);
        color *= smoothstep(.005, .103, border) * .65 + .35;
        color = mix(color, sash, max(surround, bars));
        color *= mix(.18, 1., smoothstep(.021 - px * .5, .021 + px * .5, border));
        gl_FragColor = vec4(color, 1.);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  });
}

// Vertex-driven facade shading keeps memory bounded regardless of building
// size. Different panel rows pick different washes and drip patterns.
function ageing(material, worn, night, district) {
  material.onBeforeCompile=shader=>{
    details(shader);
    shader.vertexShader='varying vec2 localUV; varying vec3 localPosition; varying float wallSeed;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      localUV=uv;
      localPosition=(instanceMatrix*vec4(position,1.)).xyz;
      wallSeed=fract(sin(dot(instanceMatrix[3].xyz,vec3(12.45,3.546,2.1)))*179.64);
      #ifdef USE_MAP
        if(wallSeed<.5)vMapUv.x=1.-vMapUv.x;
      #endif
    `);
    shader.fragmentShader='varying vec2 localUV; varying vec3 localPosition; varying float wallSeed;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float y=localPosition.y;
      float u=localPosition.x+localPosition.z;
      float grime=sin(u*2.7+sin(u*3.1)+sin(y*1.6))*.5+.5;
      vec3 plaster=surface(vec2(0.,1.),vec2(u*.34+.32*wallSeed,-y*.32));
      diffuseColor.rgb*=clamp(1.+(plaster.g-.68)*${worn?'1.85':'.93'},.48,1.35);
      float foot=1.-smoothstep(.15,2.+grime,y);
      diffuseColor.rgb*=1.-foot*.28;
      ${worn ? `
        float salt=sin(u*34.+sin(u*7.5))*sin(u*13.+y*.21)*.5+.5;
        float streak=clamp(salt*.37+.63*grime+wallSeed*.11,0.,1.);
        diffuseColor.rgb*=1.-streak*streak*.32;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.14,.12,.08),foot*salt*.32);
      ` : ''}
      ${[
        `// Resealed edges stand out against old panel joints.
         float seal=min(min(localUV.x,1.-localUV.x),min(localUV.y,1.-localUV.y));
         float seam=1.-smoothstep(.005,.013+fwidth(seal),seal);
         vec3 mastic=mix(vec3(.085,.074,.052),vec3(.68,.65,.56),step(.74,wallSeed));
         diffuseColor.rgb=mix(diffuseColor.rgb,mastic,seam*.71);`,
        `// Flaking plaster at the plinth and streaks below metal joints.
         float exposed=foot*smoothstep(.33,.61,grime*.36+plaster.r*.44+.23*wallSeed);
         vec2 brick=fract(vec2(u*3.1+floor(y*7.)*.5,y*7.));
         vec3 clay=mix(vec3(.28,.224,.17),vec3(.21,.089,.056),step(.066,min(brick.x,brick.y)));
         diffuseColor.rgb=mix(diffuseColor.rgb,clay,exposed);
         float drip=exp(-abs(localUV.x-.03)*38.)*(.46+.47*grime);
         diffuseColor.rgb*=1.-vec3(.46,.29,.26)*drip;`,
        `float wash=sin(43.*u+sin(u*9.)+.045*y);
         diffuseColor.rgb*=1.-.08*smoothstep(.63,1.,wash);`,
        `// Mud around the first course and torn blue protective film.
         diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.125,.068,.035),foot*grime*.72);
         float film=step(.81,wallSeed)*(1.-smoothstep(.09,.12,localUV.x+.064*grime-.02*localUV.y));
         diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.12,.36,.53),film*.57);`
      ][district]}
      // Ambient occlusion on the lintel, sill and returns.
      vec2 distanceFromWindow=abs(localUV-vec2(.5,.53))-vec2(.295,.263);
      float rim=length(max(distanceFromWindow,0.));
      diffuseColor.rgb*=1.-.33*exp(-rim*24.);
      ${night ? 'diffuseColor.rgb*=1.+.26*exp(-rim*9.);' : ''}
    `);
  };
  material.customProgramCacheKey=()=> 'age-'+Number(worn)+'-'+Number(night)+'-'+district;
}

function patina(worn) {
  return paint('patina'+worn,256,256,c=>{
    c.fillStyle='#f6f5f2';c.fillRect(0,0,256,256);
    for(let i=0;i<6700;i++){
      c.fillStyle=i%3?'#392c1c19':'#ffffff41';
      c.fillRect(hash(i+3)*256,hash(i+44)*256,1,1+hash(i+87)*1.8);
    }
    const edge=c.createLinearGradient(0,0,0,256);
    edge.addColorStop(0,'#1c130a4d');edge.addColorStop(.045,'#301e0700');
    edge.addColorStop(.72,'#301e0700');edge.addColorStop(1,'#4c391935');
    c.fillStyle=edge;c.fillRect(0,0,256,256);
    if(worn)for(let i=0;i<28;i++){
      const x=hash(i+21)*256,y=hash(i+43)*55;
      const run=c.createLinearGradient(0,0,0,y+45);
      run.addColorStop(0,'#58413035');run.addColorStop(1,'#68533b00');
      c.fillStyle=run;c.fillRect(x,0,3+hash(i+24)*6,y+45);
      c.fillStyle='#7052374d';c.fillRect(x,0,hash(i+73)*6,hash(i+94)*4);
    }
  });
}

export function building(s) {
  const {type, entrances, floors, night, rain, worn} = s;
  const [span, depth, projection, relief, balconies, accent] = sections[type];
  const width = entrances * span, bay = span / 5, top = floors * 3;
  const concrete = parseInt(finishes[s.finish], 16);
  const group = new THREE.Group();
  // Scale the complete shell and its contents from the ground datum together.
  group.scale.y = s.height / 300;
  group.userData = {width, height: floors * s.height / 100, depth};
  const batches = new Map();
  const winter=s.season===2, tower=type===10, terrace=type===11, historic=type>=12;
  const windowMat = roomMaterial(night, rain, winter, tower,s.district,s.preview);
  const surface=panel(worn,type===9 || type===12);
  const materials = {
    wall: s.quality===1 ? new THREE.MeshLambertMaterial({map:surface})
      : new THREE.MeshStandardMaterial({map:surface,bumpMap:surface,bumpScale:.0018,roughness:rain?.68:.91}),
    trim: dressed(stonework(new THREE.MeshLambertMaterial({map:patina(worn)})),s.quality===1||s.simplifyTrim),
    light: new THREE.MeshBasicMaterial(),
    ...(terrace ? {
      glass:new THREE.MeshLambertMaterial({transparent:true,opacity:.39,depthWrite:false,side:THREE.DoubleSide}),
      shrub:new THREE.MeshLambertMaterial({flatShading:true})
    } : {}),
    room: windowMat
  };
  ageing(materials.wall,worn,night,s.district??0);
  const matrix = new THREE.Matrix4(), tint = new THREE.Color();
  // A local facade coordinate system lets the same details wrap the ends.
  let angle = 0, ox = 0, oz = 0;
  const pitch=new THREE.Matrix4();
  function put(kind, x, y, z, w, h, d, color, shade = 1, rotation = 0, tilt = 0) {
    if (!batches.has(kind)) batches.set(kind, {matrices: [], colors: []});
    const { matrices, colors } = batches.get(kind);
    matrix.makeRotationY(angle + rotation);
    if(tilt)matrix.multiply(pitch.makeRotationX(tilt));
    matrix.scale({x:w, y:h, z:d || 1});
    matrix.setPosition(ox + x*Math.cos(angle) + z*Math.sin(angle), y, oz + z*Math.cos(angle) - x*Math.sin(angle));
    matrix.toArray(matrices, matrices.length);
    tint.set(color).multiplyScalar(shade).toArray(colors, colors.length);
  }
  const box = (...args) => put('trim', ...args);
  const dark = 0x36393a, cap = 0x88867d, ivory = 0xe7e3d6;
  function pane(x, y, z, w, h, seed, rotation = 0, force = false) {
    const style = new THREE.Color().setRGB(force || Number(hash(seed) < s.lights / 100), hash(seed + 47), hash(seed + 231));
    put('room', x, y, z + .018, w, h, 0, style, 1, rotation);
    const low=(!s.neighbour||!s.simplifyTrim)&&(y<3 || (!s.neighbour && y<7) || (fullDetail&&y<6));
    if(!rotation && low && !s.preview){
      if(!materials.casing)materials.casing=new THREE.MeshLambertMaterial({vertexColors:true});
      const tint=force||tower||terrace?0x40484c:historic?stone:hash(seed+186)>.2?0xe9e5d7:0x715946;
      const lip=force?.124:historic?.136:tower?.07:.114;
      put('casing',x,y,z+.016,w*1.042,h*1.043,lip,tint);
      if(!s.simplifyTrim){
        const split=hash(seed+231)>.62?.5:.35;
        box(x+w*(split-.5),y,z+lip*.62,.039,h,.045,tint);
        if(split<.4)box(x+.18*w,y,z+lip*.62,.039,h,.045,tint);
        if(hash(seed+47)>.54)box(x,y+.27*h,z+lip*.62,w,.039,.045,tint);
      }
    }
    if (!rotation && !tower) {
      box(x,y-h/2,z+.065,w+.13,.066,.19,winter?snow:cap);
      if(!low && fullDetail && !historic && h<1.8 && w<2.8){
        const frame=hash(seed+186)>.2?ivory:0x665547;
        for(const dir of [-1,1])box(x+dir*(w/2+.011),y,z+.046,.05,h+.085,.1,frame);
        box(x,y+h/2,z+.037,w+.097,.075,.088,frame);
      }
    }
  }
  // Cornices accumulate snow on the most exposed surfaces only.
  const snow=0xe6edf2;
  const accentLamp=night?0xffdc9a:0xc2b7a4;
  const exposed=(x,y,z,w,h,d,color)=>{
    box(x,y,z,w,h,d,color);
    if(winter)box(x,y+h/2+.033,z,w+.025,.07,d+.025,snow);
  };
  const fullDetail=s.quality!==1 && floors*entrances<115 && !s.simplifyTrim;
  const stone=type===12?0xefe2c7:0xd9cbb0;
  const bronze=0x5c4d42;
  function classicBay(x,y,seed,withBalcony,k){
    const prewar=type===12;
    const w=prewar?1.53:1.75,h=prewar?1.95:1.86;
    const sill=y+(withBalcony?.21:.58);
    const head=y+2.52;
    const inset=k===0 || k===4;
    const trimColor=inset?stone:0xc9bca6;
    const openingHeight=withBalcony?head-sill:h;
    box(x,head-openingHeight/2,.032,w+.12,openingHeight+.14,.042,0x423930);
    pane(x,head-openingHeight/2,.055,w,openingHeight,seed);
    for(const dir of [-1,1]){
      box(x+dir*(w/2+.095),y+1.54,.095,.15,2.13,.19,trimColor);
      if(inset)box(x+dir*(bay/2-.19),y+1.5,.1,.33,3,.25,stone);
      if(fullDetail){
        box(x+dir*(w/2+.096),head-.08,.175,.24,.21,.23,stone);
        if(inset)box(x+dir*(bay/2-.19),y+2.75,.15,.45,.21,.35,stone);
      }
    }
    exposed(x,head+.1,.134,w+.49,.18,.32,stone);
    if(prewar){
      box(x,head+.145,.21,.33,.32,.24,0xf5ebd7);
      if(fullDetail)box(x,head+.29,.178,w+.6,.08,.37,trimColor);
    }
    if(!withBalcony)exposed(x,y+.51,.11,w+.49,.14,.33,trimColor);
    if(withBalcony){
      const d=projection, edge=w*.5+.29;
      exposed(x,y+.085,d/2,edge*2+.16,.17,d+.1,stone);
      const railColor=prewar?0x282729:stone;
      for(const side of [-1,1]) {
        box(x+side*edge,y+1.05,d/2,.065,.09,d,railColor);
        box(x+side*edge,y+.61,d,.098,.96,.095,railColor);
      }
      box(x,y+1.05,d,edge*2+.09,.08,.085,railColor);
      const segments=fullDetail?10:5;
      for(let j=1;j<segments;j++)
        box(x+edge*(j*2/segments-1),y+.6,d,prewar?.036:.105,.92,.065,railColor);
      if(prewar && fullDetail)box(x,y+.78,d,edge*2,.035,.075,railColor);
    }
  }

  function modernBay(x,y,seed,k,f){
    const frame=0x272e35;
    if(tower){
      // A broken rhythm of solid spandrels, bronze fins and two-storey ribs.
      const band=f%4===0;
      const w=bay-.18;
      pane(x,y+1.5,.015,w,2.66,seed);
      box(x,y+.105,.107,bay,.23,.22,band?concrete:frame);
      box(x-bay/2+.073,y+1.5,.144,.147,3,.29,k===2?concrete:frame);
      box(x+.47,y+1.5,.062,.047,2.88,.085,bronze);
      if(k===0 || k===4)box(x+(k===0?-1:1)*1.23,y+1.5,.175,.21,3,.38,concrete);
      if(band)exposed(x,y+.15,.23,bay,.065,.47,frame);
      return;
    }
    const w=bay-.54,d=projection-.09;
    pane(x,y+1.43,.013,w,2.44,seed);
    box(x+bay/2-.17,y+1.5,.19,.3,3,.39,bronze);
    if(f===0)return;
    exposed(x,y+.078,d/2,bay,.155,d+.25,ivory);
    box(x,y+1.08,d,bay,.063,.078,frame);
    box(x,y+.56,d,.057,1,.057,frame);
    box(x-bay/2+.027,y+.56,d,.054,1,.054,frame);
    // Fritted blue-green balustrades, with a planter on alternate decks.
    put('glass',x,y+.6,d-.03,bay-.065,.88,0,0x5b8590);
    if(k===0 || k===4){
      const edge=x+(k===0?-1:1)*bay*.5;
      box(edge,y+1.08,d*.5,.065,.065,d,frame);
      box(edge,y+.61,d,.057,1,.057,frame);
      put('glass',edge,y+.6,d*.5,d,.88,0,0x597781,1,k===0?-Math.PI/2:Math.PI/2);
    }
    if(k%2===0){
      const px=x-.9;
      box(px,y+.36,d-.45,1.22,.44,.49,0x5c4b38);
      for(let j=0;j<(fullDetail?4:2);j++){
        const size=.28+hash(j+seed)*.39;
        put('shrub',px+(fullDetail?-.45+j*.3:-.28+j*.56),y+.55,d-.45,fullDetail?.32:.44,size,.29,
          winter?0xa2ada7:s.season===1?0x8c6332:0x42633b);
      }
    }
  }

  function sign(key, x, y, z, w, h, text, bg, fg) {
    if (!materials[key]) {
      const map = paint(key, 256, 96, c => {
        c.fillStyle = bg;
        c.fillRect(0, 0, 256, 96);
        c.fillStyle = fg;
        c.textAlign = 'center';
        c.font = 'bold 68px Arial';
        c.fillText(text, 128, 72, 226);
      });
      materials[key] = new THREE.MeshBasicMaterial({map});
    }
    put(key, x, y, z, w, h, 0, 0xffffff);
  }
  function portal(x, e) {
    const open = e + 1 === s.open;
    if(open || !s.open && e===Math.floor(entrances/2))group.userData.entry={x,z:oz,open};
    box(x, .12, .68, 2.4, .24, 1.4, cap);
    box(x, .065, 1.45, 2.55, .13, .35, cap);
    if(!open||!detailed)box(x, 1.26, .07, 1.7, 2.25, .16, dark);
    const turn = open ? 1.19 : 0;
    const dx = x + .71 - .71 * Math.cos(turn), dz = .2 + .71 * Math.sin(turn);
    const doorColor=historic?0x583f30:tower||terrace?0x343e45:0x284746;
    const leaf=(offset,y,fwd,w,h,d,c)=>box(dx+offset*Math.cos(turn)+fwd*Math.sin(turn),y,
      dz-offset*Math.sin(turn)+fwd*Math.cos(turn),w,h,d,c,1,turn);
    leaf(0,1.27,0,1.42,2.05,.07,doorColor);
    if(!s.simplifyTrim||!s.neighbour){
      leaf(0,1.725,.044,.98,.91,.057,0x172327);
      leaf(0,1.725,.078,.91,.83,.021,0x53676e);
      leaf(0,1.725,.093,.05,.84,.025,doorColor);
      leaf(0,.438,.057,1.31,.2,.043,0x717777);
      leaf(0,1.017,.053,.5,.089,.036,0x1b2628);
      for(const y of [.66,1.91])leaf(.68,y,.039,.055,.16,.051,0x494848);
    }
    box(dx - .52 * Math.cos(turn) + .05 * Math.sin(turn), 1.3, dz + .52 * Math.sin(turn) + .05 * Math.cos(turn), .06, .48, .07, ivory);
    const modern=tower||terrace;
    exposed(x, 2.54, .82, 2.88, .18, 1.74, historic?stone:modern?0x33404a:cap);
    if(modern){
      for(const a of [-1,1]){
        box(x+a*1.27,1.34,.102,.755,2.68,.178,dark);
        box(x+a*1.27,1.33,.215,.67,2.19,.068,0x3e5962);
        box(x+a*1.56,1.34,.24,.055,2.63,.19,0xac9f87);
        box(x+a*1.27,1.19,.267,.68,.052,.047,0xbcbaa8);
      }
      put('light',x,2.492,1.741,2.893,.034,.02,0xcbeaef);
      box(x,2.712,.38,3.43,.123,1.16,0x434a4b);
    }else if(historic){
      for(const a of [-1,1]){
        box(x+a*1.18,.43,1.28,.45,.38,.45,stone);
        box(x+a*1.18,.73,1.28,.35,.095,.35,bronze);
        box(x+a*1.18,2.11,1.28,.34,.094,.36,bronze);
        leaf(a*.29,.777,.076,.458,.287,.056,0x382519);
        leaf(a*.29,.777,.113,.382,.212,.04,0x6e5134);
      }
      exposed(x,2.718,.83,3.012,.107,1.88,stone);
      for(let j=-5;j<=5;j++)box(x+j*.251,2.658,1.714,.146,.11,.129,stone);
    }
    if(!s.simplifyTrim||!s.neighbour){
      box(x,.23,1.346,2.45,.045,.089,0xb7b4a1);
      box(x,.131,1.624,2.57,.026,.067,0x928e7d);
      box(x,.255,.859,1.39,.025,.79,0x343738);
      for(let i=-4;i<=4;i++)box(x+i*.14,.271,.859,.036,.012,.73,0x616668);
      for(const a of [-1,1]){
        box(x+a*1.198,.992,.923,.057,.063,1.325,dark);
        for(const z of [.33,1.53])box(x+a*1.198,.56,z,.055,.898,.056,dark);
        box(x+a*1.385,2.63,.829,.056,.12,1.78,dark);
        box(x+a*.81,1.31,.139,.144,2.32,.316,historic?stone:cap);
      }
      box(x,2.571,1.701,2.893,.146,.069,historic?bronze:dark);
      box(x,2.615,1.74,2.918,.031,.023,0xc0c0b9);
    }
    if(historic)for(const d of [-1,1]){
      box(x+1.18*d,1.22,1.28,.27,2.45,.27,stone);
      box(x+1.18*d,2.33,1.28,.42,.22,.42,stone);
    }
    if(night){
      put('spill',x,.26,1.45,3.22,1,4.2,0xffaf55);
      put('spill',x,.02,2.1,5.4,1,4.5,0xffb258);
      put('wash',x,1.41,.335,3.1,2.26,0,0xffc36f);
    }
    if(!s.simplifyTrim){
      // Painted entry casing, intercom and panel joints.
      for(const side of [-1,1]){
        box(x+side*.82,1.35,.17,.08,2.23,.12,0x3c5453);
        box(x+side*1.14,2.35,.52,.06,.085,.94,0x4d5153);
      }
      box(x,2.43,.62,.94,.096,.27,0x494848);
      box(x,2.36,.62,.76,.072,.19,accentLamp);
    }
    put('light', x, 2.35, .63, .76, .07, .19, 0xffe6ae);
    if(!s.neighbour&&!detailed)sign('door' + e, x + (historic?1.18:1.07), 1.84, historic?1.427:modern?.287:.04, .48, .34, String(e + 1), '#164260', '#ffffff');
  }
  function balcony(x, y, seed) {
    const full = [1,3,6,7].includes(type);
    const w = full ? bay : bay * (type === 4 ? .71 : .9);
    const d = projection;
    const glazed = type === 1 || (type !== 3 && hash(seed + 112) > .67);
    const paint = hash(seed + 612) > .58 ? accent : concrete;
    box(x, y + .07, d/2, w, .15, d, cap);
    box(x, y + .62, d - .045, w, .88, .09, paint, .78);
    box(x, y + 1.12, d - .04, w, .06, .08, dark);
    for (const dir of [-1, 1]) {
      const end = x + dir * (w/2 - .045);
      const high = [2,3,5,6].includes(type) || glazed;
      box(end, y + (high ? 1.5 : .6), d/2, .085, high ? 3 : 1, d, high ? concrete : paint, .7);
    }
    if (glazed) {
      pane(x, y + 1.99, d - .12, w - .15, 1.81, seed + 812);
    }
    if (fullDetail) {
      for (let j = 1; j <= 4; j++) box(x + (j/5 - .5)*w, y + .62, d, .028, .97, .04, dark);
    }
    if(!glazed && winter)box(x,y+1.17,d-.04,w+.03,.07,.155,snow);
    if(!glazed && fullDetail && hash(seed+4)>.58){
      box(x-w*.18,y+1.18,d-.08,w*.43,.24,.22,0x8c4930);
      if(!winter){
        if(!materials.shrub)materials.shrub=new THREE.MeshLambertMaterial({flatShading:true});
        for(let i=0;i<6;i++){
          const bud=x-w*.36+i*w*.07;
          const h=.085+hash(i+seed)*.124;
          put('shrub',bud,y+1.31,d-.08,.169,h,.147,i%2?0x465b2a:0x708338);
          if(i%2===0)put('shrub',bud,y+1.31+h,d-.021,.085,.069,.076,seed%2?0xdf5642:0xe98e83);
        }
      }
    }
    if (y + 3 === top) exposed(x, y + 2.94, d/2, w, .12, d, cap);
  }

  const setBack=f=>terrace ? Math.min(4,Math.floor(f/2)*1.05) : 0;
  const base=depth/2-Math.max(...relief)-projection;
  const half=base-setBack(floors-1);
  const pitched = type === 4 || type === 9;
  const detailed=!s.neighbour&&!s.preview;
  const cut=detailed&&(s.open||s.shop);
  // Remove only the lower front course from the shell. Its real openings
  // also transmit the sun and cast the correct edges into the shadow map.
  if(cut){
    if(top>3)box(0,(top+3)/2,0,width-.03,top-3,half*2-.03,concrete,.67);
    box(0,1.5,-1.85,width-.03,3,half*2-3.73,concrete,.67);
  }else box(0, top/2, 0, width - .03, top, half * 2 - .03, concrete, .67);
  for (const dir of [1,-1]) {
    angle = dir === 1 ? 0 : Math.PI;
    for (let e = 0; e < entrances; e++) {
      const center = (e + .5) * span - width/2;
      for (let k = 0; k < 5; k++) {
        const x = center + (k - 2) * bay;
        const stair = k === 2 && dir === 1;
        const raised = relief[k];
        oz = dir * (half + raised);
        const paint = (stair && type !== 0) || (type === 9 && k !== 2) ? accent : concrete;
        const hatch=detailed&&stair&&s.open===e+1;
        const windowShop=detailed&&dir===1&&s.shop&&k<2;
        const hole=hatch||windowShop;
        const bottom=hole?3:0;
        if(!terrace&&top>bottom)box(x,(top+bottom)/2,-(raised+.05)/2,bay,top-bottom,raised+.05,paint,.74);
        // Return panels follow the staggered section on both exposed sides.
        for (const side of [-1, 1]) {
          const delta = raised - (relief[k + side] ?? raised);
          if (delta <= 0) continue;
          for (let f = windowShop?1:0; f < floors; f++)
            put('wall', x + side * (bay/2 + .006), f * 3 + 1.5, base-setBack(f)-half-delta/2, delta, 3, 0, paint, .80, side * Math.PI/2);
          box(x + side * (bay/2 - .05), top + .17, -delta/2, .14, .35, delta, concrete);
        }
        if(!hole)box(x, .23, .019+base-half, bay, .46, .06, dark);
        if(!hole&&!stair&&!tower&&!terrace&&!s.preview){
          box(x,.479,.054,bay,.076,.144,historic?stone:cap);
          if(!(dir===1&&s.shop&&k<2)&&(k+e)%2===0){
            box(x,.248,.085,.94,.278,.119,0x14191c);
            for(let j=0;j<3;j++)box(x,.171+j*.07,.144,.91,.024,.044,cap);
          }
          if(k===4&&!s.simplifyTrim){
            box(x+bay*.454,top*.5,.135,.091,top,.096,historic?bronze:cap);
            for(let i=0;i<Math.min(4,floors);i++)box(x+bay*.454,.58+i*3,.122,.161,.083,.194,dark);
          }
        }
        box(x, top + .17, -.08, bay, .35, .22, concrete);
        box(x, top + .37, -.08, bay, .07, .29, winter?snow:dark);
        if(historic){
          exposed(x,top+.27,.14,bay,.21,.8,stone);
          box(x,top+.04,.07,bay,.23,.47,stone);
          for(let j=-3;j<=3;j++)box(x+j*bay/7,top-.12,.13,.17,.19,.32,stone);
          if(floors>2)exposed(x,3,.22,bay,.21,.59,stone);
        }
        if (stair || (type === 6 && k === 1)) box(x + bay/2 - .08, top/2, .09, .088, top, .1, cap);
        for (let f = 0; f < floors; f++) {
          const y = f * 3;
          if(terrace){
            const extra=base-setBack(f)-half+raised+.04;
            oz=dir*(half+extra-.04);
            if(f||!hole)box(x,y+1.5,-extra/2,bay,3,extra,concrete,.82);
          }
          const seed = (s.neighbour || 0) * 1429 + e * 1013 + k * 211 + f * 13 + (dir === 1 ? 1 : 13007);
          const shop = !f && dir === 1 && s.shop && k < 2;
          const hasBalcony = f > 0 && balconies.includes(k) && (dir === 1 || k < 2 || type === 3);
          if(!f&&windowShop)continue;
          if(!f&&hatch){
            const margin=(bay-1.446)/2;
            for(const side of [-1,1]){
              const u=x+side*(bay-margin)/2;
              box(u,1.26,-.091,margin,2.52,.184,paint);
              put('wall',u,1.26,.006,margin,2.52,0,paint);
            }
            box(x,2.64,-.095,bay,.72,.188,paint);
            put('wall',x,2.64,.006,bay,.72,0,paint);
          }else put('wall', x, y + 1.5, .006, bay, 3, 0, paint,
            (worn ? .77 + hash(seed + 93) * .32 : 1) * (hasBalcony ? .62 : 1));
          if (type === 7 || type === 1) box(x, y + 2.78, .035, bay, type === 7 ? .42 : .17, .08, accent);
          if (!f && stair) portal(x, e);
          else if (shop) {
            box(x, 1.25, .08, bay, 2.5, .2, dark);
            pane(x, 1.24, .19, bay - .18, 2.09, seed, 0, 2+e%3);
            const fascia=[0x772d21,0x36554a,0x9a653d][e%3];
            box(x,2.62,.32,bay,.65,.71,fascia);
            box(x,2.933,.401,bay,.087,.88,winter?snow:0x40434a);
            box(x,2.297,.433,bay,.085,.84,0x262524);
            put('light',x,2.238,.551,bay-.27,.045,.1,0xffdb9c);
            box(x,.111,.274,bay,.225,.48,0x5c5753);
            if(k===1){
              // Narrow street door and a translucent kick panel.
              box(x+.46,1.19,.347,.082,2.13,.14,dark);
              box(x+bay/2-.117,1.19,.347,.082,2.13,.14,dark);
              box(x+.591,1.18,.439,.052,.61,.09,ivory);
              box(x+.876,.076,.586,1.48,.152,.8,cap);
            }
            if (!k) sign('shop' + e % 3, x + bay/2, 2.62, .683, bay * 1.55, .63, ['ПРОДУКТЫ', 'ЦВЕТЫ', 'БУЛОЧНАЯ'][e % 3], ['#772d21','#36554a','#9a653d'][e%3], '#fff1cb');
          } else if(tower||terrace){
            modernBay(x,y,seed,k,f);
          } else if(historic){
            classicBay(x,y,seed,f>0 && balconies.includes(k) && (type===13 || f%2===1),k);
          } else if (type === 9 && (k === 1 || k === 3) && f) {
            box(x, y + 1.5, .49, 1.72, 3, 1, ivory);
            pane(x, y + 1.57, 1, 1.64, 1.69, seed);
            for (const side of [-1,1]) {
              box(x + side * 1.18, y + 1.5, .48, 1.2, 3, .11, ivory, 1, side);
              pane(x + side * 1.24, y + 1.57, .52, 1.1, 1.69, seed, side);
            }
          } else {
            const h = stair ? (type === 2 || type === 8 ? 2.49 : 1.45) : 1.59;
            pane(x, y + (stair ? 1.34 : 1.61), .006, stair ? 1.12 : bay * .62, h, seed);
            if (hasBalcony) balcony(x, y, seed);
            else if (!stair && fullDetail && hash(seed + 3) < .16) {
              box(x + .52, y + .48, .19, .79, .46, .39, ivory);
              box(x + .64, y + .48, .397, .39, .38, .025, dark);
              for (let j = 0; j < 5; j++) box(x + .64, y + .35 + j * .065, .415, .4, .018, .02, cap);
            }
          }
        }
      }
    }
  }

  // Glazed ceramic tesserae form a sunburst between the end-wall windows.
  if(type<10 && !s.neighbour){
  const mosaic=paint('sunburst',384,768,c=>{
    c.fillStyle='#504b40';c.fillRect(0,0,384,768);
    for(let i=0;i<48;i++)for(let j=0;j<96;j++){
      const x=i-24,y=j-33,r=Math.hypot(x,y);
      const ray=Math.floor((Math.atan2(y,x)+Math.PI)*10/Math.PI);
      const band=j>63+7*Math.sin(i/9);
      let color=r<12?'#ed9f40':r<14?'#f7dab1':ray%2?'#1f516b':'#367e8e';
      if(band)color=['#e6bf82','#ab4c33','#23475e'][Math.floor((j+7*Math.cos(i/8))/6)%3];
      c.fillStyle=color;c.fillRect(i*8,j*8,7.5,7.5);
      c.fillStyle=hash(i+48*j)>.5?'#ffffff21':'#18121b21';
      c.fillRect(i*8,j*8,7,7);
    }
  });
  materials.mosaic=new THREE.MeshLambertMaterial({map:mosaic});
  }
  for (const dir of [1,-1]) {
    angle = dir * Math.PI/2;
    ox = dir * width/2;
    oz = 0;
    const length = 2 * (half + relief[0]);
    box(0, .23, .01, length+2*(base-half), .46, .05, dark);
    box(0, top + .17, -.06, length, .35, .19, concrete);
    box(0, top + .37, -.06, length, .07, .24, winter?snow:dark);
    if(historic){
      exposed(0,top+.27,.14,length,.21,.8,stone);
      box(0,top+.04,.07,length,.23,.47,stone);
      if(floors>2)exposed(0,3,.22,length,.21,.59,stone);
    }
    for (let f = 0; f < floors; f++) {
      for (let k = 0; k < 4; k++) {
        const sideLength=length+2*(base-setBack(f)-half);
        const x = (k - 1.5) * sideLength/4, seed = f * 189 + k + dir * 356;
        put('wall', x, f * 3 + 1.5, .007, sideLength/4, 3, 0, type === 9 ? accent : concrete, worn ? .76 + hash(seed) * .27 : 1);
        if(tower){
          const w=sideLength/4;
          pane(x,f*3+1.5,.012,w-.17,2.65,seed);
          box(x-w/2+.051,f*3+1.5,.12,.1,3,.22,dark);
          box(x,f*3+.105,.104,w,.23,.21,f%4===0?concrete:dark);
        }else if(historic){
          classicBay(x,f*3,seed,false,1);
        }else if (k === 0 || k === 3) pane(x, f * 3 + 1.61, .012, 1.58, 1.59, seed);
      }
    }
    const muralHeight=Math.min(top-3.1,10);
    const muralWidth=Math.min(length*.46,muralHeight*.55);
    if(materials.mosaic)put('mosaic',0,top*.5+.65,.035,muralWidth,muralHeight,0,0xffffff);
    if(!tower && !historic && !s.neighbour)sign('block', 0, top*.5-muralHeight*.5-.13, .044, 2.09, 1.07, '24', '#204159', '#fdfbf4');
  }

  angle = ox = oz = 0;
  box(0, top + .025, 0, width - .14, .08, half * 2 - .12, winter?snow:dark);
  if(!pitched && !winter && !historic){
    // Bitumen rolls, perimeter flashing and a cable run across the roof.
    for(let i=1;i<half*2-.25;i++)
      box(0,top+.071,i-half,width-.31,.016,.038,0x202426);
    box(0,top+.138,half-1.44,width-.59,.074,.115,0x767572);
    for(let dx=1-width/2;dx<width/2;dx+=3.2)
      box(dx,top+.115,half-1.44,.14,.118,.24,0x48494a);
  }
  for (let e = 0; e < entrances; e++) {
    const x = (e + .5) * span - width/2;
    if(!pitched&&!s.simplifyTrim&&!s.preview){
      if(!historic){
        // Flashing, vents and raised pipe spools are visible over the parapet.
        const level=tower?top+1.86:top+.12;
        for(const a of [-1,1]){
          const u=x+a*(span*.34),z=half*.41;
          box(u,level+.095,z,1.12,.19,.95,0x353c3e);
          box(u,level+.4,z,.94,.64,.79,0x747778);
          for(let j=0;j<4;j++)box(u,level+.24+j*.09,z+.41,.77,.037,.06,0x25292b);
          exposed(u,level+.777,z,1.15,.095,.99,0x4e5656);
          box(u,level+.34,z-.69,.123,.59,.133,0x3e4144);
          box(u,level+.62,z-.544,.123,.112,.41,0x3e4144);
          if(tower||terrace){
            box(u,level+.13,-2.61,2.52,.234,1.69,0x242c32);
            for(let k=0;k<8;k++)box(u-.994+.284*k,level+.27,-2.61,.17,.057,1.53,0x747879);
          }
        }
      }else{
        // Standing seams follow the hipped roof pitch up to the ridge.
        const run=(depth-1.5)*.185,slope=Math.atan2(1.94,run);
        for(const a of [-1,1])for(let k=-6;k<=6;k++)
          box(x+k*.845,top+1.405,a*(depth-1.5)*.4075,.03,.046,Math.hypot(run,1.94),winter?snow:0x34433f,1,0,a*slope);
      }
    }
    if(tower){
      box(x,top+.87,0,span-2.6,1.73,2*half-2.6,0x32424b);
      exposed(x,top+1.76,0,span-2.37,.17,2*half-2.37,concrete);
      for(let j=-7;j<=7;j++){
        for(const side of [1,-1])box(x+j,top+.9,side*(half-1.23),.1,1.62,.17,bronze);
      }
      exposed(x-2,top+2.2,-1,6,.83,4.5,0x636b71);
    } else if(terrace){
      exposed(x,top+.9,0,span*.52,1.8,5.2,bronze);
      exposed(x,top+1.83,0,span*.54,.14,5.54,ivory);
    } else if(historic){
      const prewar=type===12;
      const roofColor=winter?snow:prewar?0x445752:0x566258;
      const roof=new THREE.Mesh(
        new THREE.CylinderGeometry(.63,1,1.94,4,1,false,Math.PI/4),
        new THREE.MeshLambertMaterial({color:roofColor,flatShading:true}));
      roof.position.set(x,top+1.38,0);
      roof.scale.set(span/Math.SQRT2,1,(depth-1.5)/Math.SQRT2);
      roof.castShadow=roof.receiveShadow=true;
      group.add(roof);
      for(const dx of [-5,5]){
        box(x+dx,top+2.15,0,1.08,2.33,1.1,0x9e775b);
        exposed(x+dx,top+3.33,0,1.25,.18,1.24,dark);
      }
      if(prewar) {
        for(const side of [-1,1])for(const dx of [-4,0,4]){
          const z=side*(half-1.19);
          box(x+dx,top+1.12,z,1.7,1.45,1.61,stone);
          box(x+dx,top+1.1,z+side*.82,1.17,.93,.068,0x35464e);
          exposed(x+dx,top+1.87,z,1.98,.16,2,roofColor);
        }
      } else {
        const central=e===Math.floor((entrances-1)/2);
        if(central || e===entrances-1 || e===0){
          const crown=central?3.7:2.5;
          box(x,top+crown/2,0,7,crown,depth-2.9,concrete);
          exposed(x,top+crown,0,7.6,.33,depth-2.3,stone);
          for(const side of [-1,1])for(let j=-2;j<=2;j++){
            box(x+j*1.25,top+crown-.87,side*(depth/2-1.44),.84,1.12,.11,dark);
          }
          if(central){
            exposed(x,top+crown+.58,0,4,1.17,5,stone);
            box(x,top+crown+2.59,0,.13,3.2,.13,bronze);
          }
        }
      }
    } else if (!pitched) {
      box(x, top + 1, 0, 3.8, 2, 3.45, concrete, .78);
      exposed(x, top + 2.06, 0, 4.12, .16, 3.7, dark);
      box(x - .94, top + .97, 1.76, 1.03, 1.91, .1, 0x444948);
      for(const side of [-1,1]){
        for(let l=0;l<4;l++)box(x+.57,top+.91+l*.14,side*1.742,1.16,.08,.063,0x46484a);
        box(x+side*1.75,top+1.06,1.744,.078,2.04,.061,0x737572);
      }
      box(x-1.16,top+1.02,1.834,.045,.32,.067,ivory);
      box(x + 1.43, top + 3.8, -.79, .055, 3.45, .055, dark);
      for (let j = 0; j < 3; j++) box(x + 1.43, top + 5.42 - j * .34, -.79, 1.76 - j * .39, .042, .042, dark);
      for (const dx of [-5, 5]) {
        box(x + dx, top + .64, -1.2, 1.37, 1.28, 1.12, cap);
        exposed(x + dx, top + 1.34, -1.2, 1.51, .1, 1.26, dark);
      }
    } else {
      const roof = new THREE.CylinderGeometry(.001, 1, type === 9 ? 4 : 2.2, 4, 1, false, Math.PI/4);
      const mesh = new THREE.Mesh(roof, new THREE.MeshLambertMaterial({color:winter?snow:type === 9 ? 0x704033 : 0x545e5d, flatShading:true}));
      mesh.scale.set(span / Math.SQRT2, 1, (depth - 1.1) / Math.SQRT2);
      mesh.position.set(x, top + .4 + (type === 9 ? 2 : 1.1), 0);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
  }

  if(detailed){
    angle=ox=oz=0;
    streetfront(group,s,span,base,relief,put,materials);
  }
  if(night){
    const map=paint('entrance-glow',128,128,c=>{
      const g=c.createRadialGradient(64,64,3,64,64,64);
      g.addColorStop(0,'white');g.addColorStop(.4,'#ffdea477');g.addColorStop(1,'#ffdfaa00');
      c.fillStyle=g;c.fillRect(0,0,128,128);
    });
    materials.wash=new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,opacity:.083,blending:THREE.AdditiveBlending});
    materials.spill=new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,opacity:.15,blending:THREE.AdditiveBlending});
  }
  for (const [kind, {matrices, colors}] of batches) {
    const geometry = kind==='casing'?casing():kind==='spill' ? new THREE.PlaneGeometry().rotateX(-Math.PI/2) :
      kind==='jar'?new THREE.CylinderGeometry(.96,.72,1,s.quality===1?6:10):
      kind==='shrub'||kind==='goods' ? new THREE.IcosahedronGeometry(1,0) :
      kind === 'trim' || kind === 'light' ? new THREE.BoxGeometry() : new THREE.PlaneGeometry();
    const mesh = new THREE.InstancedMesh(geometry, materials[kind], colors.length / 3);
    mesh.instanceMatrix.array.set(matrices);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(colors), 3);
    mesh.castShadow = kind === 'trim'||kind==='casing';
    mesh.receiveShadow = ['trim','wall','casing','goods','jar'].includes(kind);
    mesh.name = kind;
    group.add(mesh);
  }
  return group;
}
