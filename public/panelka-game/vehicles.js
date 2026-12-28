import { reflections, probeGLSL } from './lighting.js';
import * as T from './three.js';

// Local vehicle coordinates use +X forward, +Y up, with all dimensions in
// metres. Wheel centres, sculpted arches and the rolling model share one rig.
export const tyreRadius=.32, axle=1.34, track=.783;

export function shell(){
  const p=[],rgb=[],idx=[],surface=[],color=new T.Color();
  // Batched surfaces: trim, lacquer, glass, number plate and brightwork.
  function quad(c,a,b,d,e,kind=0,light=1){
    const first=p.length/3;
    color.set(c).multiplyScalar(light);
    for(const v of [a,b,d,e]){
      p.push(...v);rgb.push(color.r,color.g,color.b);surface.push(kind);
    }
    idx.push(first,first+1,first+2,first,first+2,first+3);
  }
  function box(c,x,y,z,w,h,d,kind=0){
    const l=x-w*.5,r=x+w*.5,b=y-h*.5,t=y+h*.5,f=z+d*.5,k=z-d*.5;
    quad(c,[l,b,f],[r,b,f],[r,t,f],[l,t,f],kind);
    quad(c,[r,b,k],[l,b,k],[l,t,k],[r,t,k],kind);
    quad(c,[r,b,f],[r,b,k],[r,t,k],[r,t,f],kind);
    quad(c,[l,b,k],[l,b,f],[l,t,f],[l,t,k],kind);
    quad(c,[l,t,f],[r,t,f],[r,t,k],[l,t,k],kind);
    quad(c,[l,b,k],[r,b,k],[r,b,f],[l,b,f],kind);
  }
  function finish(){
    const geo=new T.BufferGeometry();
    geo.setIndex(idx);
    for(const [name,arr,size] of [['position',p,3],['color',rgb,3],['surface',surface,1]])
      geo.setAttribute(name,new T.Float32BufferAttribute(arr,size));
    geo.computeVertexNormals();
    // Blend only the continuous paint skin. Keep door shut lines, rubber,
    // aluminium trim and lamp housings sharp, even at matching positions.
    const normal=geo.attributes.normal, smooth=new Map(), n=new T.Vector3();
    for(let i=0;i<surface.length;i++)if(surface[i]===1 || surface[i]===2){
      const key=surface[i]+':'+(surface[i]===2 && Math.abs(normal.getZ(i))>.85)+':'+p.slice(i*3,i*3+3).map(v=>Math.round(v*1000)).join('/');
      if(!smooth.has(key))smooth.set(key,[]);
      smooth.get(key).push(i);
    }
    const avg=new T.Vector3();
    for(const seam of smooth.values()){
      if(seam.length<2)continue;
      avg.set(0,0,0);
      for(const i of seam)avg.add(n.fromBufferAttribute(normal,i));
      avg.normalize();
      for(const i of seam){
        n.fromBufferAttribute(normal,i);
        if(n.dot(avg)<(surface[i]===2?.94:.62))continue;
        n.lerp(avg,surface[i]===2?1:.9).normalize();
        normal.setXYZ(i,n.x,n.y,n.z);
      }
    }
    return geo;
  }
  return {quad,box,finish};
}

const charcoal=0x171b1f, chrome=0xb3babf, glass=0x1d2c38, lacquer=0xffffff;
export function coachwork(model,far=false){
  const {quad,box,finish}=shell();
  // Notchback, long-roof estate, crossover, low fastback.
  const [back,top,front,height,belt]=[
    [-1.61,-.95,.49,1.435,.885],[-2.13,-1.85,.54,1.555,.934],
    [-2.08,-1.66,.47,1.656,1.003],[-1.88,-1.02,.37,1.405,.897]
  ][model];
  const tall=model===1 || model===2;
  const samples=[-2.24,-2.21,-2.16,-2.09,-1.97,-1.74,-.94,0,.94,1.74,1.99,2.09,2.16,2.21,2.24];
  const facets=far?6:11;
  for(const x of [-axle,axle])for(let i=0;i<=facets;i++)
    samples.push(x-.367*Math.cos(i*Math.PI/facets));
  samples.sort((a,b)=>a-b);
  function slice(x){
    const tip=Math.max(0,Math.abs(x)-1.96)/.28;
    const w=.907-.147*tip*tip;
    const t=belt-.087*tip*tip-.018*x-.047*Math.max(0,x-1);
    const a=Math.abs(Math.abs(x)-axle);
    const low=a>.368?.195:tyreRadius+Math.sqrt(Math.max(0,.367**2-a*a));
    return [[x,low,w-.038],[x,low+.031,w-.005],[x,Math.min(belt-.149,t-.02),w],[x,t,w-.035],[x,t+.049,w-.112],[x,t+.067,0]];
  }
  // Loft the outer skin over real wheel openings, rounding the shoulders.
  for(let i=1;i<samples.length;i++){
    const a=slice(samples[i-1]),b=slice(samples[i]);
    for(const side of [1,-1]){
      const flip=([x,y,z])=>[x,y,z*side];
      for(let j=0;j<a.length-1;j++){
        const points=[flip(a[j]),flip(b[j]),flip(b[j+1]),flip(a[j+1])];
        if(side<0)points.reverse();
        quad(j===0?charcoal:lacquer,...points,j===0?0:1,[1,.68,.96,1.18,1][j]);
      }
    }
  }
  box(charcoal,0,.395,0,4.35,.405,1.43);
  for(const sign of [-1,1]){
    const x=sign*2.24;
    const topEdge=slice(x);
    for(let i=0;i<5;i++){
      const [a,b]=[topEdge[i],topEdge[i+1]];
      const points=[[x,a[1],a[2]],[x,a[1],-a[2]],[x,b[1],-b[2]],[x,b[1],b[2]]];
      if(sign<0)points.reverse();
      quad(lacquer,...points,1);
    }
    box(charcoal,x,.269,0,.069,.071,1.46);
    box(chrome,x+sign*.036,.318,0,.009,.012,1.36);
    for(const side of [-1,1]){
      box(charcoal,x+sign*.036,.382,side*.567,.017,.089,.235);
      box(0x7d848a,x+sign*.047,.389,side*.589,.012,.029,.126);
    }
    box(lacquer,x,.436,0,.066,.184,1.506,1);
    box(charcoal,x,.637,0,.025,.166,1.43);
    box(charcoal,sign*2.286,.47,0,.022,.129,.538);
    const plate=(u,y)=>[sign*2.298,y,-sign*u];
    quad(0xffffff,plate(-.26,.414),plate(.26,.414),plate(.26,.526),plate(-.26,.526),3);
    if(!far){
      // Embossed line where the bumper meets the painted panel.
      for(const row of [.525,.226]){
        const bounds=[1.99,2.09,2.16,2.21,2.24];
        for(let i=1;i<bounds.length;i++)for(const d of [1,-1]){
          const edge=(x,y)=>[x*sign,y,d*(.913-.147*((x-1.96)/.28)**2)];
          const a=bounds[i-1],b=bounds[i],ps=[edge(a,row),edge(b,row),edge(b,row+.008),edge(a,row+.008)];
          if(sign*d<0)ps.reverse();
          quad(0x282e2e,...ps);
        }
      }
    }
  }
  box(charcoal,2.282,.35,0,.024,.1,.79);
  box(chrome,2.26,.716,0,.027,.014,.82);
  if(!far){
    for(let i=0;i<4;i++)box(0x85898a,2.257,.579+i*.036,0,.011,.009,.729,4);
    for(let k=-8;k<=8;k++)box(0x404547,2.295,.352,.04*k,.009,.089,.009);
    box(0x191d21,2.27,.644,0,.023,.092,.116);
    box(chrome,2.287,.647,0,.012,.031,.083,4);
    for(const d of [1,-1]){
      const ridge=(x,z)=>[x,slice(x)[4][1]+.023-.018*z/.795,d*z];
      const ps=[ridge(1.245,.638),ridge(1.98,.555),ridge(1.98,.565),ridge(1.245,.648)];
      if(d>0)ps.reverse();
      quad(0x343b3c,...ps);
    }
    box(0x383c40,-2.059,.282,.543,.368,.067,.153);
    box(0x333333,-2.052,.282,.543,.394,.052,.125);
  }
  box(charcoal,-2.26,.747,0,.043,.052,1.43);

  // The roof profile is common to the side windows, pillars and windshields.
  const baseline=belt+.025, highest=height-.065, baseFront=1.23;
  const shape=(x,t,side,offset=0)=>[x,baseline+t*(highest-baseline)-x*(1-t)*.021,side*(.83-.155*t+offset)];
  for(const side of [-1,1]){
    function panel(c,l,r,L,R,lo=0,hi=1,offset=0,kind=0){
      const ps=[shape(l,lo,side,offset),shape(r,lo,side,offset),shape(R,hi,side,offset),shape(L,hi,side,offset)];
      if(side===-1)ps.reverse();
      quad(c,...ps,kind);
    }
    panel(glass,back,baseFront,top,front,0,1,0,2);
    panel(lacquer,back,back+(tall?.17:.31),top,top+.137,0,1,.012,1);
    panel(lacquer,baseFront-.082,baseFront,front-.071,front,0,1,.012,1);
    panel(charcoal,-.197,-.101,-.29,-.178,0,1,.016);
    if(tall)panel(charcoal,-1.21,-1.135,-1.25,-1.17,0,1,.012);
    panel(chrome,back,baseFront,back+.02,baseFront-.024,.01,.054,.014);
    box(charcoal,.01,.206,side*.859,1.87,.08,.08);
    if(!far){
      // Door grooves follow the shoulder and lower sill facets.
      for(const x of [-.898,-.147,.871]){
        const rows=slice(x);
        for(let i=1;i<=2;i++){
          const [,y,z]=rows[i],[,Y,Z]=rows[i+1];
          const v=[[x-.006,y,side*(z+.004)],[x+.006,y,side*(z+.004)],
            [x+.006,Y,side*(Z+.004)],[x-.006,Y,side*(Z+.004)]];
          if(side<0)v.reverse();
          quad(0x272b2c,...v);
        }
      }
      box(charcoal,0,.308,side*.906,1.94,.043,.012);
      box(chrome,0,.337,side*.91,1.89,.019,.016);
      panel(charcoal,top+.067*(back-top),front+.067*(baseFront-front),top,front,.933,1,.005);
      panel(charcoal,baseFront-.114,baseFront-.083,front-.105,front-.07,0,1,.011);
      panel(charcoal,-.145,-.12,-.229,-.205,0,1,.019);
    }
    for(const x of [-.763,.017]){
      box(0x333333,x,belt-.104,side*.901,.172,.042,.016);
      box(chrome,x,belt-.092,side*.916,.149,.026,.027,4);
    }
    box(charcoal,.777,baseline+.049,side*.868,.124,.058,.191);
    box(lacquer,.82,baseline+.092,side*.949,.15,.097,.152,1);
    box(glass,.742,baseline+.092,side*.949,.013,.072,.126,4);
    box(charcoal,.817,baseline+.052,side*.958,.151,.033,.166);
    box(0xee8c21,1.831,.705,side*.901,.113,.039,.017);
    box(0x9d1c17,-1.98,.7,side*.89,.158,.082,.023);
    if(tall && !far)box(charcoal,(front+top)/2,height+.022,side*.525,front-top-.21,.047,.045);
  }
  for(const sign of [1,-1]){
    const a=sign>0?baseFront:back,b=sign>0?front:top;
    const pane=(u,v)=>{
      const [x,,z]=shape(a+(b-a)*v,v,u);
      return [x+sign*.043*(1-u*u),baseline+v*(highest-baseline)-a*(1-v)*.021,z];
    };
    for(let j=0;j<6;j++){
      const u=1-j/3,U=1-(j+1)/3;
      const ps=[pane(u,0),pane(U,0),pane(U,1),pane(u,1)];
      if(sign<0)ps.reverse();
      quad(glass,...ps,2);
    }
    if(!far){
      function band(c,l,r,L,R,v,V){
        const q=(u,t)=>{const a=pane(u,t);a[0]+=sign*.008;return a;};
        const ps=[q(r,v),q(l,v),q(L,V),q(R,V)];
        if(sign<0)ps.reverse();
        quad(c,...ps);
      }
      for(let j=0;j<6;j++){
        const u=j/3-1,U=(j+1)/3-1;
        band(charcoal,u,U,u,U,.946,1);
        band(charcoal,u,U,u,U,0,.082);
      }
      for(const u of [-.96,1])band(charcoal,u-.04,u,u-.04,u,.05,.97);
      if(sign>0)for(const u of [-.91,.014]){
        band(0x11161a,u+.55,u+.604,u+.06,u+.125,.064,.163);
        band(0x161a1d,u,u+.73,u,u+.73,.14,.164);
      }
    }
    // Loft the rolled edge from the exact windshield contour to the crown.
    for(let i=0;i<6;i++){
      const row=u=>[pane(u,1),[b+sign*(.01-.054*u*u),height-.021,u*.655],[b-sign*.16,height,u*.603]];
      const l=row(i/3-1),r=row((i+1)/3-1);
      for(let j=0;j<2;j++){
        const ps=[r[j],l[j],l[j+1],r[j+1]];
        if(sign<0)ps.reverse();
        quad(lacquer,...ps,1);
      }
    }
  }
  for(const d of [1,-1]){
    const row=(x,s)=>[[x,highest,d*.675],[x-.044*s,height-.021,d*.655],[x-.16*s,height,d*.603]];
    const l=row(top,-1),r=row(front,1);
    for(let j=0;j<2;j++){
      const ps=[l[j],r[j],r[j+1],l[j+1]];
      if(d<0)ps.reverse();
      quad(lacquer,...ps,1);
    }
  }
  for(let i=0;i<6;i++){
    const z=.603*(1-i/3),Z=.603*(1-(i+1)/3);
    quad(lacquer,[top+.16,height,z],[front-.16,height,z],
      [front-.16,height,Z],[top+.16,height,Z],1);
  }
  return finish();
}

export function lights(night,parked=false){
  const {quad,finish}=shell();
  for(const side of [-1,1]){
    const head=parked?0x929ca2:night?0xfff8df:0xe9eff0;
    const tail=parked?0x851d19:night?0xff3218:0xb12e27;
    function strip(c,d,x,l,r,y,h,rise=0){
      const ps=[[x*d,y,l*side],[x*d,y+rise,r*side],[x*d,y+h+rise,r*side],[x*d,y+h,l*side]];
      if(d*side>0)ps.reverse();
      quad(c,...ps);
    }
    strip(0x272a2e,1,2.267,.373,.722,.566,.123,.039);
    strip(parked?0x62727e:0x9ca7b0,1,2.269,.39,.709,.58,.094,.035);
    strip(head,1,2.271,.4,.7,.65,.021,.034);
    strip(head,1,2.271,.678,.7,.623,.066);
    strip(0xe99633,1,2.273,.405,.453,.59,.049);
    for(const z of [.511,.617]){
      const lens=(a,r)=>[2.273,.639+(z-.511)*.12+r*Math.sin(a),side*(z+r*Math.cos(a))];
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4,b=a+Math.PI/4;
        const ps=[lens(a,.042),lens(b,.042),lens(b,.031),lens(a,.031)];
        if(side>0)ps.reverse();
        quad(i<4?0x596777:0xd9e1df,...ps);
      }
      strip(head,1,2.272,z-.032,z+.032,.607+(z-.511)*.12,.064);
    }
    strip(0x631513,-1,2.268,.344,.721,.569,.13,.021);
    strip(tail,-1,2.27,.363,.704,.649,.037,.021);
    strip(tail,-1,2.27,.62,.705,.599,.082,.01);
    strip(0xccccbf,-1,2.27,.395,.57,.6,.028,.008);
    strip(0xec8638,-1,2.27,.576,.611,.607,.031);
  }
  return finish();
}

export function wheel(far=false){
  const {quad,finish}=shell();
  const point=(r,a,z)=>[r*Math.cos(a),r*Math.sin(a),z];
  const tyre=0x17181a;
  const rings=far?[[tyreRadius,-.104],[tyreRadius,.103],[.19,.107],[.001,.109]]:
    [[.291,-.104],[tyreRadius,-.078],[tyreRadius,.078],[.299,.101],
     [.257,.113],[.211,.113],[.201,.119],[.183,.112],[.049,.108],[0,.126]];
  const shades=far?[tyre,0x1d1e20,0x747674]:[tyre,tyre,tyre,0x27282b,0x202124,0xbec1bc,0xcfd1d2,0x31343b,0x9c9e9f];
  const sides=far?16:24;
  for(let i=0;i<sides;i++){
    const a=i*Math.PI*2/sides,b=(i+1)*Math.PI*2/sides;
    for(let k=1;k<rings.length;k++){
      const [r,z]=rings[k-1],[R,Z]=rings[k];
      quad(shades[k-1],point(r,a,z),point(r,b,z),point(R,b,Z),point(R,a,Z));
    }
    if(i%4===0){
      quad(i===0?0x878988:0xe3e4de,point(.19,a,.122),point(.19,a+.16,.122),point(.038,b+.22,.125),point(.038,a+.22,.125));
      if(!far){
        quad(0x898e92,point(.189,a-.21,.122),point(.189,a-.126,.122),point(.06,b+.123,.126),point(.06,a+.123,.126));
        quad(0x34383b,point(.047,a+.23,.127),point(.047,b+.23,.127),point(.032,b+.23,.127),point(.032,a+.23,.127));
      }
    }
  }
  return finish();
}

// The paint tint only affects body panels. Smooth glass and lacquer share a
// view-dependent sky and ground highlight without another reflection pass.
export function finishMaterial(night,spacing=24,offset=10){
  const m=new T.MeshPhongMaterial({vertexColors:true,specular:0x42484e,shininess:54});
  // One reusable atlas for both plates of every vehicle. The instance id
  // keeps a stable registration as a vehicle drives between street lights.
  if(!finishMaterial.registry){
    const sheet=document.createElement('canvas');
    sheet.width=256;sheet.height=512;
    const g=sheet.getContext('2d');g.scale(.5,.5);
    const registrations=['А 364 ОК','Х 204 ТМ','С 578 ОО','В 451 КТ','Р 265 ЕН','М 412 РК','Е 863 УВ','Т 717 СА'];
    g.fillStyle='#eeeede';g.fillRect(0,0,512,1024);
    registrations.forEach((plate,i)=>{
      const y=128*i+12;
      g.fillStyle='#16191f';g.font='bold 92px Arial';g.fillText(plate,16,y+85,348);
      g.fillRect(378,y,6,104);g.font='bold 56px Arial';g.fillText(['777','97','50','99'][i%4],393,y+55,103);
      g.font='bold 25px Arial';g.fillText('RUS',392,y+90);
      g.fillStyle='#174da5';g.fillRect(451,y+75,41,9);
      g.fillStyle='#b53226';g.fillRect(451,y+84,41,9);
    });
    const map=new T.CanvasTexture(sheet);
    map.colorSpace=T.SRGBColorSpace;map.userData.shared=true;
    finishMaterial.registry=map;
  }
  const carVaryings='varying vec3 cabinRay; varying vec2 carInfo; varying float coating; varying vec3 panelPosition; varying float vRoadX;\n';
  m.onBeforeCompile=shader=>{
    shader.uniforms.plates={value:finishMaterial.registry};
    shader.vertexShader='attribute float surface; '+carVaryings+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>',`
      mat4 pose=modelMatrix*instanceMatrix;
      cabinRay=(cameraPosition-pose[3].xyz)*mat3(pose)-position;
      // The parking slab raises stationary vehicles by 18 mm.
      carInfo=vec2(mod(float(gl_InstanceID)+floor(instanceColor.g*12.),8.),step(.0001,abs(instanceMatrix[3].y-.018)));
      coating=surface;
      panelPosition=position;
      vRoadX=instanceMatrix[3].x+position.x*instanceMatrix[0].x;
      vColor=color;
      if(surface==1.)vColor*=instanceColor;
    `);
    Object.assign(shader.uniforms,reflections,{streetLights:{value:new T.Vector2(spacing,offset)}});

    shader.fragmentShader=probeGLSL+carVaryings+`
      uniform vec2 streetLights;
      uniform sampler2D plates;
      // Analytic upholstery and driver silhouettes viewed through tinted glass.
      float cushion(vec3 pos,vec3 ray,vec3 radius) {
        vec3 p=pos/radius;
        vec3 v=normalize(ray/radius);
        vec3 delta=p-v*max(0.,dot(p,v));
        return 1.-smoothstep(.84,1.,dot(delta,delta));
      }
    `+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 eyeRay=normalize(vViewPosition);
      vec3 reflected=inverseTransformDirection(reflect(-eyeRay,normal),viewMatrix);
      float facing=clamp(dot(normal,eyeRay),0.,1.);
      float fresnel=pow(1.-facing,3.);
      vec3 sky=mix(vec3(.045,.044,.042),vec3(.39,.55,.72),smoothstep(-.06,.48,reflected.y));
      float ribbon=smoothstep(.01,.13,reflected.y)*(1.-smoothstep(.15,.31,reflected.y));
      sky+=vec3(.44,.4,.34)*ribbon;
      if(abs(coating-2.)<.1){
        // Broken silhouettes of buildings and bright clouds on tinted glass.
        float bearing=atan(reflected.z,reflected.x);
        float horizon=.33+.24*sin(floor(bearing*4.)*2.7);
        vec2 pane=fract(vec2(bearing*14.,reflected.y*16.));
        float windowMask=step(.24,pane.x)*step(.37,pane.y);
        vec3 facade=mix(vec3(.135,.157,.18),vec3(.035,.057,.086),windowMask);
        sky=mix(facade,sky,smoothstep(horizon-.013,horizon+.013,reflected.y));
        sky*=.78+.22*smoothstep(.15,.83,reflected.y+.15*sin(bearing*6.));
      }
      if(abs(coating-2.)<.1){
        float edge=smoothstep(.90,1.24,panelPosition.y);
        outgoingLight*=.35+.44*edge;
        if(dot(cabinRay,cabinRay)<1100.){
          vec3 ray=normalize(cabinRay);
          float cloth=0.;
          for(int i=0;i<2;i++){
            vec3 p=panelPosition-vec3(.035,.82,i==0?-.395:.395);
            cloth=max(cloth,cushion(p,ray,vec3(.131,.31,.248)));
            cloth=max(cloth,cushion(p-vec3(-.052,.343,0.),ray,vec3(.088,.115,.149)));
          }
          vec3 head=panelPosition-vec3(.245,1.161,-.395);
          float driver=carInfo.y*cushion(head,ray,vec3(.111,.148,.11));
          float jacket=carInfo.y*cushion(head+vec3(-.039,.292,0.),ray,vec3(.165,.23,.234));
          for(int i=0;i<2;i++){
            vec3 arm=head-vec3(.245,-.183,i==0?-.159:.159);
            jacket=max(jacket,carInfo.y*cushion(arm,ray,vec3(.246,.066,.059)));
          }
          float mask=max(cloth,max(jacket,driver));
          vec3 face=head-ray*dot(head,ray);
          vec3 skin=mix(vec3(.084,.05,.028),vec3(.009),smoothstep(.006,.059,face.y-.19*face.x));
          skin*=.46+.54*smoothstep(-.046,.072,face.x+.087*ray.x);
          outgoingLight=mix(outgoingLight+.041*edge, mix(vec3(.006,.009,.013),skin,driver),mask);
          outgoingLight*=${night?'.23':'1.'};
        }
        reflected.y+=.118*(panelPosition.y-1.09);
        reflected.x+=.051*panelPosition.x;
      }
      float shine=coating>3.5?.62:coating>2.5?0.:coating>1.5?.16+.38*fresnel:coating>.5?.058+.14*fresnel:.007;
      sky*=${night?'.077':'1.'};
      if(probeReady>.5)sky=mix(sky,textureCube(streetProbe,reflected,coating>1.5?.7:1.65).rgb,.73);
      outgoingLight+=sky*shine*1.18;
      if(abs(coating-3.)<.1){
        vec2 st=vec2(.5-sign(panelPosition.x)*panelPosition.z/.52,
                     (7.5-carInfo.x+(panelPosition.y-.47)/.134)/8.);
        outgoingLight*=texture2D(plates,st).rgb;
      }
      outgoingLight*=.6+.4*smoothstep(.16,.59,panelPosition.y);
      ${night?`
        float lamp=mod(vRoadX-streetLights.y+.5*streetLights.x,streetLights.x)-.5*streetLights.x;
        float falloff=exp(-lamp*lamp*.036);
        outgoingLight+=diffuseColor.rgb*vec3(.59,.29,.11)*falloff;
      `:''}
      #include <opaque_fragment>
    `);
  };
  m.customProgramCacheKey=()=> 'vehicle-finish-'+Number(night);
  return m;
}

// Screen-door fade keeps opaque meshes in the depth buffer. Bounding the fade
// to the last section of road avoids low-precision transparency sorting.
export function fadeAtEnds(material,half){
  if(material.userData.fadeAtEnds)return material;
  material.userData.fadeAtEnds=true;
  const before=material.onBeforeCompile, key=material.customProgramCacheKey();
  material.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer);
    shader.vertexShader='varying float endpoint;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      endpoint=1.-smoothstep(${(half-21).toFixed(2)},${(half-5).toFixed(2)},abs((modelMatrix*instanceMatrix)[3].x));
    `);
    shader.fragmentShader='varying float endpoint;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
      #include <clipping_planes_fragment>
      if(endpoint<1. && endpoint<=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837)))))discard;
    `);
  };
  material.customProgramCacheKey=()=>key+'-end-'+half;
  return material;
}

export function ringTraffic(group,night,economy,halfSpan=270){
  const count=economy?18:30;
  function repeat(geometry,material,n){
    const mesh=new T.InstancedMesh(geometry,fadeAtEnds(material,halfSpan),n);
    mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    group.add(mesh);
    return mesh;
  }
  const paint=finishMaterial(night,15,0);
  const bodies=[0,2].map(model=>repeat(coachwork(model,economy),paint,count));
  const signals=repeat(lights(night),new T.MeshBasicMaterial({vertexColors:true}),count);
  const tyres=repeat(wheel(economy),new T.MeshLambertMaterial({vertexColors:true}),count*4);
  const shadows=repeat(new T.PlaneGeometry(4.32,1.81).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color:0x15191c}),count);
  signals.name='ringLamps';
  tyres.name='ringTyres';
  const palette=[0x243849,0x939fa1,0x753121,0xdedbcf,0x272d2e,0x405769,0xc0ad96];
  const traffic=[];
  bodies.forEach(mesh=>mesh.count=0);
  for(let i=0;i<count;i++){
    const mesh=bodies[(i+(i>>1))%2];
    const index=mesh.count++;
    mesh.setColorAt(index,new T.Color(palette[(i*9)%palette.length]));
    const direction=i%2?1:-1;
    const lane=i%3?4.48:1.55;
    traffic.push({mesh,index,direction,lane});
  }
  const pose=new T.Matrix4(),local=new T.Matrix4(),m=new T.Matrix4();
  const mirror=new T.Matrix4().makeRotationY(Math.PI);
  const deck=6.74;
  return (time,nightFactor=Number(night))=>{
    for(let i=0;i<count;i++){
      const {mesh,index,direction,lane}=traffic[i];
      const distance=time*(lane>3?11.2:14.3);
      const x=direction*((Math.floor(i/2)*4*halfSpan/count+distance)%(2*halfSpan)-halfSpan);
      const z=-53+direction*lane;
      pose.makeRotationY(direction===1?0:Math.PI).setPosition(x,deck,z);
      mesh.setMatrixAt(index,pose);signals.setMatrixAt(i,pose);
      shadows.setMatrixAt(i,m.makeTranslation(x,deck+.018,z));

      local.makeRotationZ(-distance/tyreRadius);
      for(let j=0;j<4;j++){
        if(j===2)local.multiply(mirror);
        local.setPosition(j%2?-axle:axle,tyreRadius,j<2?track:-track);
        tyres.setMatrixAt(4*i+j,m.multiplyMatrices(pose,local));
      }
    }

    for(const mesh of [...bodies,signals,shadows,tyres])mesh.instanceMatrix.needsUpdate=true;
  };
}
