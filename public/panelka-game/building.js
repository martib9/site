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
  [17, 17, 1.4, [0, 0, .35, 0, 0], [0, 4], 0x984f35]        // P-44T
];
const finishes = 'dfd4b8 b1bdbb 93ac91 dfac80 c37761 a1afc5 838e99 b4a1a1 d9c07e 638b8a c7b9a2 8d9996 ccb2a0 867e72 e1e3e1'.split(' ');
const hash = n => THREE.MathUtils.euclideanModulo(Math.sin(n * 17.331 + 87.59) * 43758.54, 1);
const tiles = new Map();

// Cache the CPU canvases only. GPU resources belong to each scene.
function paint(key, w, h, draw) {
  if (!tiles.has(key)) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    draw(canvas.getContext('2d'));
    tiles.set(key, canvas);
  }
  const map = new THREE.CanvasTexture(tiles.get(key));
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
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
      rect(light, 0, 2, 52, '#6d4d2b');
      rect(light - 13, 51, 28, 11, '#fffce9');
      c.restore();
    }
  });
}

function roomMaterial(night, rain) {
  return new THREE.ShaderMaterial({
    uniforms: {
      rooms: { value: roomAtlas() },
      night: { value: Number(night) },
      wet: { value: Number(rain) }
    },
    vertexShader: `
      varying vec3 eye;
      varying vec2 coord;
      varying vec3 style;
      void main() {
        mat4 m = modelMatrix * instanceMatrix;
        vec4 p = m * vec4(position, 1.);
        vec3 ray = cameraPosition - p.xyz;
        eye = vec3(dot(ray, normalize(m[0].xyz)), ray.y, dot(ray, normalize(m[2].xyz)));
        coord = uv;
        style = instanceColor;
        gl_Position = projectionMatrix * viewMatrix * p;
      }`,
    fragmentShader: `
      uniform sampler2D rooms;
      uniform float night, wet;
      varying vec3 eye, style;
      varying vec2 coord;
      void main() {
        // Trace the view from the pane to the nearest wall, floor or ceiling.
        vec2 ray = -eye.xy / max(.001, eye.z);
        vec2 origin = (coord - .5) * vec2(.52, .58);
        vec2 hit = (.5 - sign(ray) * origin) / max(abs(ray), vec2(.0001));
        float distanceInRoom = min(.83, min(hit.x, hit.y));
        vec2 wall = origin + ray * distanceInRoom + .5;
        float id = floor(style.g * 7.999);
        vec2 cell = vec2(mod(id, 4.), floor(id / 4.));
        vec3 color = texture2D(rooms, (cell + clamp(wall, .015, .985)) / vec2(4., 2.)).rgb;
        if(distanceInRoom < .83) {
          color = vec3(.56, .39, .24) * (.36 + distanceInRoom * .62);
          if(hit.y < hit.x) color *= ray.y > 0. ? 1.75 : .32;
          else color *= .94 + .06 * cos(distanceInRoom * 135.);
        }
        // Sheer curtains sit just inside the glass.
        float x = coord.x + .05 * ray.x;
        float curtain = step(x, .05 + style.b * .26) + step(.99 - style.g * .24, x);
        color = mix(color, vec3(.72,.58,.41) * (.76 + .24 * cos(x * 114.)), min(1., curtain) * .81);
        vec3 tint = mix(vec3(1.,.72,.47), vec3(.82,1.,1.16), step(.86, style.b));
        vec3 dim = mix(vec3(.085,.12,.17), vec3(.013,.023,.052), night);
        color *= mix(dim, tint * (.32 + night * 1.06 + style.g * .49), style.r);
        vec3 v = normalize(eye);
        float sky = smoothstep(-.17, .14, -v.y + .09 * cos(floor(v.x*23.)));
        vec3 reflection = mix(vec3(.059,.076,.087), vec3(.45,.58,.69), sky);
        reflection *= mix(1., .105, night) * (.34 + .55 * pow(1. - v.z, 3.) + .06 * wet);
        color += reflection * (1. - .49 * style.r);
        // Painted sash, transom and the shadow from the concrete reveal.
        float border = min(min(coord.x, 1.-coord.x), min(coord.y, 1.-coord.y));
        float split = style.b > .62 ? .5 : .35;
        float bar = abs(coord.x - split);
        if(split < .4) bar = min(bar, abs(coord.x - .68));
        if(style.g > .54) bar = min(bar, abs(coord.y - .77));
        // Filter subpixel mullions as the camera recedes.
        float px = min(.18, max(fwidth(coord.x), fwidth(coord.y)));
        float bars = clamp((.017 - bar) / px + .5, 0., min(1., .034 / px));
        float surround = clamp((.043 - border) / px + .5, 0., 1.);
        vec3 sash = mix(vec3(.48,.47,.42), vec3(.065,.079,.095), night) * (.55 + .45 * style.b);
        color *= smoothstep(.005, .103, border) * .65 + .35;
        color = mix(color, sash, max(surround, bars));
        color *= mix(.18, 1., smoothstep(.021 - px * .5, .021 + px * .5, border));
        gl_FragColor = vec4(color, 1.);
        #include <colorspace_fragment>
      }`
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
  const windowMat = roomMaterial(night, rain);
  const materials = {
    wall: new THREE.MeshLambertMaterial({map: panel(worn, type === 9)}),
    trim: new THREE.MeshLambertMaterial(),
    light: new THREE.MeshBasicMaterial(),
    room: windowMat
  };
  const matrix = new THREE.Matrix4(), tint = new THREE.Color();
  // A local facade coordinate system lets the same details wrap the ends.
  let angle = 0, ox = 0, oz = 0;
  function put(kind, x, y, z, w, h, d, color, shade = 1, rotation = 0) {
    if (!batches.has(kind)) batches.set(kind, {matrices: [], colors: []});
    const { matrices, colors } = batches.get(kind);
    matrix.makeRotationY(angle + rotation);
    matrix.scale({x:w, y:h, z:d || 1});
    matrix.setPosition(ox + x*Math.cos(angle) + z*Math.sin(angle), y, oz + z*Math.cos(angle) - x*Math.sin(angle));
    matrix.toArray(matrices, matrices.length);
    tint.set(color).multiplyScalar(shade).toArray(colors, colors.length);
  }
  const box = (...args) => put('trim', ...args);
  const dark = 0x36393a, cap = 0x88867d, ivory = 0xe7e3d6;
  function pane(x, y, z, w, h, seed, rotation = 0, force = false) {
    const style = new THREE.Color().setRGB(Number(force || hash(seed) < s.lights / 100), hash(seed + 47), hash(seed + 231));
    put('room', x, y, z + .018, w, h, 0, style, 1, rotation);
    if (!rotation) box(x, y - h/2, z + .062, w + .13, .065, .18, cap);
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
    box(x, .12, .68, 2.4, .24, 1.4, cap);
    box(x, .065, 1.45, 2.55, .13, .35, cap);
    box(x, 1.26, .07, 1.7, 2.25, .16, dark);
    if (open) put('light', x, 1.26, .16, 1.47, 2.04, .03, 0xffc478);
    const turn = open ? 1.19 : 0;
    const dx = x + .71 - .71 * Math.cos(turn), dz = .2 + .71 * Math.sin(turn);
    box(dx, 1.27, dz, 1.42, 2.05, .07, 0x284746, 1, turn);
    box(dx - .52 * Math.cos(turn) + .05 * Math.sin(turn), 1.3, dz + .52 * Math.sin(turn) + .05 * Math.cos(turn), .06, .48, .07, ivory);
    box(x, 2.54, .82, 2.88, .18, 1.74, cap);
    put('light', x, 2.43, .6, .76, .07, .19, 0xffe6ae);
    sign('door' + e, x + 1.07, 1.84, .04, .48, .34, String(e + 1), '#164260', '#ffffff');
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
    if (s.quality !== 1) {
      for (let j = 1; j <= 4; j++) box(x + (j/5 - .5)*w, y + .62, d, .028, .97, .04, dark);
    }
    if (y + 3 === top) box(x, y + 2.94, d/2, w, .12, d, cap);
  }

  const half = depth/2 - Math.max(...relief) - projection;
  const pitched = type === 4 || type === 9;
  box(0, top/2, 0, width - .03, top, half * 2 - .03, concrete, .67);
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
        box(x, top/2, -(raised + .05)/2, bay, top, raised + .05, paint, .74);
        // Return panels follow the staggered section on both exposed sides.
        for (const side of [-1, 1]) {
          const delta = raised - (relief[k + side] ?? raised);
          if (delta <= 0) continue;
          for (let f = 0; f < floors; f++)
            put('wall', x + side * (bay/2 + .006), f * 3 + 1.5, -delta/2, delta, 3, 0, paint, .80, side * Math.PI/2);
          box(x + side * (bay/2 - .05), top + .17, -delta/2, .14, .35, delta, concrete);
        }
        box(x, .23, .019, bay, .46, .06, dark);
        box(x, top + .17, -.08, bay, .35, .22, concrete);
        box(x, top + .37, -.08, bay, .07, .29, dark);
        if (stair || (type === 6 && k === 1)) box(x + bay/2 - .08, top/2, .09, .088, top, .1, cap);
        for (let f = 0; f < floors; f++) {
          const y = f * 3;
          const seed = e * 1013 + k * 211 + f * 13 + (dir === 1 ? 1 : 13007);
          const shop = !f && dir === 1 && s.shop && k < 2;
          const hasBalcony = f > 0 && balconies.includes(k) && (dir === 1 || k < 2 || type === 3);
          put('wall', x, y + 1.5, .006, bay, 3, 0, paint,
            (worn ? .77 + hash(seed + 93) * .32 : 1) * (hasBalcony ? .62 : 1));
          if (type === 7 || type === 1) box(x, y + 2.78, .035, bay, type === 7 ? .42 : .17, .08, accent);
          if (!f && stair) portal(x, e);
          else if (shop) {
            box(x, 1.25, .08, bay, 2.5, .2, dark);
            pane(x, 1.24, .19, bay - .18, 2.09, seed, 0, true);
            box(x, 2.62, .32, bay, .65, .71, 0x913521);
            if (!k) sign('shop' + e % 3, x + bay/2, 2.62, .683, bay * 1.55, .63, ['ПРОДУКТЫ', 'ЦВЕТЫ', 'БУЛОЧНАЯ'][e % 3], '#9b3820', '#fff1cb');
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
            else if (!stair && s.quality !== 1 && hash(seed + 3) < .16) {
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
  for (const dir of [1,-1]) {
    angle = dir * Math.PI/2;
    ox = dir * width/2;
    oz = 0;
    const length = 2 * (half + relief[0]);
    box(0, .23, .01, length, .46, .05, dark);
    box(0, top + .17, -.06, length, .35, .19, concrete);
    box(0, top + .37, -.06, length, .07, .24, dark);
    for (let f = 0; f < floors; f++) {
      for (let k = 0; k < 4; k++) {
        const x = (k - 1.5) * length/4, seed = f * 189 + k + dir * 356;
        put('wall', x, f * 3 + 1.5, .007, length/4, 3, 0, type === 9 ? accent : concrete, worn ? .76 + hash(seed) * .27 : 1);
        if (k === 0 || k === 3) pane(x, f * 3 + 1.61, .012, 1.58, 1.59, seed);
      }
    }
    const muralHeight=Math.min(top-3.1,10);
    const muralWidth=Math.min(length*.46,muralHeight*.55);
    put('mosaic',0,top*.5+.65,.035,muralWidth,muralHeight,0,0xffffff);
    sign('block', 0, top*.5-muralHeight*.5-.13, .044, 2.09, 1.07, '24', '#204159', '#fdfbf4');
  }

  angle = ox = oz = 0;
  box(0, top + .025, 0, width - .14, .08, half * 2 - .12, dark);
  for (let e = 0; e < entrances; e++) {
    const x = (e + .5) * span - width/2;
    if (!pitched) {
      box(x, top + 1, 0, 3.8, 2, 3.45, concrete, .78);
      box(x, top + 2.06, 0, 4.12, .16, 3.7, dark);
      box(x - .94, top + .97, 1.76, 1.03, 1.91, .1, 0x444948);
      box(x + 1.43, top + 3.8, -.79, .055, 3.45, .055, dark);
      for (let j = 0; j < 3; j++) box(x + 1.43, top + 5.42 - j * .34, -.79, 1.76 - j * .39, .042, .042, dark);
      for (const dx of [-5, 5]) {
        box(x + dx, top + .64, -1.2, 1.37, 1.28, 1.12, cap);
        box(x + dx, top + 1.34, -1.2, 1.51, .1, 1.26, dark);
      }
    } else {
      const roof = new THREE.CylinderGeometry(.001, 1, type === 9 ? 4 : 2.2, 4, 1, false, Math.PI/4);
      const mesh = new THREE.Mesh(roof, new THREE.MeshLambertMaterial({color:type === 9 ? 0x704033 : 0x545e5d, flatShading:true}));
      mesh.scale.set(span / Math.SQRT2, 1, (depth - 1.1) / Math.SQRT2);
      mesh.position.set(x, top + .4 + (type === 9 ? 2 : 1.1), 0);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
  }

  for (const [kind, {matrices, colors}] of batches) {
    const geometry = kind === 'trim' || kind === 'light' ? new THREE.BoxGeometry() : new THREE.PlaneGeometry();
    const mesh = new THREE.InstancedMesh(geometry, materials[kind], colors.length / 3);
    mesh.instanceMatrix.array.set(matrices);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(colors), 3);
    mesh.castShadow = kind === 'trim';
    mesh.receiveShadow = kind === 'trim' || kind === 'wall';
    mesh.name = kind;
    group.add(mesh);
  }
  return group;
}
