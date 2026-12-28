import { reflections, probeGLSL } from './lighting.js';
import * as T from './three.js';

// Local vehicle coordinates use +X forward, +Y up, with all dimensions in
// metres. Wheel centres, sculpted arches and the rolling model share one rig.
export const tyreRadius=.32, axle=1.34, track=.783;

export function shell(){
  const p=[],rgb=[],idx=[],surface=[],color=new T.Color();
  // Surface 0 is trim, 1 is lacquer and 2 is glass. All three are batched.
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
    box(0xe4e5e0,sign*2.286,.47,0,.022,.112,.494);
    for(let k=-3;k<=3;k++)
      box(charcoal,sign*2.299,.474,k*.058,.006,.062,k%2?.037:.021);
  }
  box(charcoal,2.282,.35,0,.024,.1,.79);
  box(chrome,2.26,.716,0,.027,.014,.82);
  if(!far){
    for(let i=0;i<3;i++)box(0x51575a,2.257,.596+i*.041,0,.011,.014,.729);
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
      box(charcoal,1.225,baseline+.038,side*.36,.036,.025,.59);
    }
    for(const x of [-.855,.032])box(chrome,x,belt-.098,side*.897,.166,.035,.038);
    box(charcoal,.777,baseline+.049,side*.868,.124,.058,.191);
    box(lacquer,.82,baseline+.092,side*.949,.15,.097,.152,1);
    box(glass,.742,baseline+.092,side*.949,.013,.072,.126,2);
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
    const edge=b+sign*.044;
    quad(lacquer,[edge,highest,.68*sign],[edge,highest,-.68*sign],
         [b-sign*.16,height,-.63*sign],[b-sign*.16,height,.63*sign],1);
  }
  for(const side of [1,-1]){
    const ring=(x,t)=>[x,highest+.065*t,side*(.692-.089*t)];
    const p=[ring(top-.044,0),ring(front+.044,0),ring(front-.16,1),ring(top+.16,1)];
    if(side<0)p.reverse();
    quad(lacquer,...p,1);
  }
  quad(lacquer,[top+.16,height,.603],[front-.16,height,.603],
    [front-.16,height,-.603],[top+.16,height,-.603],1);
  return finish();
}

export function lights(night,parked=false){
  const {box,finish}=shell();
  for(const side of [-1,1]){
    const head=parked?0x929ca2:night?0xfff8df:0xe9eff0;
    const tail=parked?0x851d19:night?0xff3218:0xb12e27;
    box(head,2.26,.649,.559*side,.036,.074,.318);
    box(head,2.26,.696,.705*side,.036,.045,.045);
    box(tail,-2.263,.667,.536*side,.035,.075,.341);
    box(tail,-2.263,.619,.666*side,.035,.061,.092);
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
    if(i%4===0)quad(i===0?0x878988:0xe3e4de,point(.19,a,.122),point(.19,b,.122),point(.038,b+.22,.125),point(.038,a+.22,.125));
  }
  return finish();
}

// The paint tint only affects body panels. Smooth glass and lacquer share a
// view-dependent sky and ground highlight without another reflection pass.
export function finishMaterial(night,spacing=24,offset=10){
  const m=new T.MeshPhongMaterial({vertexColors:true,specular:0x42484e,shininess:54});
  m.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float surface; varying float coating; varying vec3 panelPosition; varying float vRoadX;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>',`
      coating=surface;
      panelPosition=position;
      vRoadX=instanceMatrix[3].x+position.x*instanceMatrix[0].x;
      vColor=color;
      if(surface==1.)vColor*=instanceColor;
    `);
    Object.assign(shader.uniforms,reflections,{streetLights:{value:new T.Vector2(spacing,offset)}});

    shader.fragmentShader=probeGLSL+'uniform vec2 streetLights; varying float coating; varying vec3 panelPosition; varying float vRoadX;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 eyeRay=normalize(vViewPosition);
      vec3 reflected=inverseTransformDirection(reflect(-eyeRay,normal),viewMatrix);
      float facing=clamp(dot(normal,eyeRay),0.,1.);
      float fresnel=pow(1.-facing,3.);
      vec3 sky=mix(vec3(.045,.044,.042),vec3(.39,.55,.72),smoothstep(-.06,.48,reflected.y));
      float ribbon=smoothstep(.01,.13,reflected.y)*(1.-smoothstep(.15,.31,reflected.y));
      sky+=vec3(.44,.4,.34)*ribbon;
      if(coating>1.5){
        // Broken silhouettes of buildings and bright clouds on tinted glass.
        float bearing=atan(reflected.z,reflected.x);
        float horizon=.33+.24*sin(floor(bearing*4.)*2.7);
        vec2 pane=fract(vec2(bearing*14.,reflected.y*16.));
        float windowMask=step(.24,pane.x)*step(.37,pane.y);
        vec3 facade=mix(vec3(.135,.157,.18),vec3(.035,.057,.086),windowMask);
        sky=mix(facade,sky,smoothstep(horizon-.013,horizon+.013,reflected.y));
        sky*=.78+.22*smoothstep(.15,.83,reflected.y+.15*sin(bearing*6.));
      }
      if(coating>1.5){
        float edge=smoothstep(.90,1.24,panelPosition.y);
        outgoingLight*=.35+.44*edge;
        reflected.y+=.118*(panelPosition.y-1.09);
        reflected.x+=.051*panelPosition.x;
      }
      float shine=coating>1.5?.23+.38*fresnel:coating>.5?.058+.14*fresnel:.007;
      sky*=${night?'.077':'1.'};
      if(probeReady>.5)sky=mix(sky,textureCube(streetProbe,reflected,coating>1.5?.7:1.65).rgb,.73);
      outgoingLight+=sky*shine*1.18;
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
  const lamps=night && repeat(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`varying vec2 p;void main(){
      p=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;void main(){
      gl_FragColor=vec4(1.,.79,.51,.34*exp(-16.*dot(p,p)));}`
  }),count);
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
      if(lamps)lamps.setMatrixAt(i,m.makeScale(8,1,3.8).setPosition(x+direction*4.8,deck+.03,z));
      local.makeRotationZ(-distance/tyreRadius);
      for(let j=0;j<4;j++){
        if(j===2)local.multiply(mirror);
        local.setPosition(j%2?-axle:axle,tyreRadius,j<2?track:-track);
        tyres.setMatrixAt(4*i+j,m.multiplyMatrices(pose,local));
      }
    }
    if(lamps){lamps.visible=nightFactor>.03;lamps.instanceMatrix.needsUpdate=true;}
    for(const mesh of [...bodies,signals,shadows,tyres])mesh.instanceMatrix.needsUpdate=true;
  };
}
