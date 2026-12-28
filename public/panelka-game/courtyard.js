import { stonework } from './surfaces.js';
import * as T from './three.js';

// Share geometry across playground components and overhead line supports.
export function courtyard(group,width,depth,quality,autumn,random) {
  const posts=[],boards=[],rings=[];
  const red=0xad422e,blue=0x266177,cream=0xe0b75b,steel=0x454947;
  const up=new T.Vector3(0,1,0);
  function tube(a,b,r,color){
    const from=new T.Vector3(...a),to=new T.Vector3(...b);
    const delta=to.clone().sub(from);
    const m=new T.Matrix4().compose(from.lerp(to,.5),
      new T.Quaternion().setFromUnitVectors(up,delta.clone().normalize()),
      new T.Vector3(r,delta.length(),r));
    posts.push([m,color]);
  }
  function box(x,y,z,w,h,d,color){
    boards.push([new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z),color]);
  }
  const z=depth/2+20;
  box(1,-.032,z,22,.046,10,autumn?0x9c8356:0x958867);
  box(1,-.028,z+5.9,82,.046,1.8,0x868379);
  for(const x of [-9,11])box(x,-.025,z-1,2,.046,13.8,0x878478);
  // Two A-frames, truss, chains and a pair of timber seats.
  for(const x of [3,8])for(const side of [-1,1]){
    tube([x,0,z+side*1.35],[x,2.95,z],.085,blue);
    tube([x,1.15,z-.83],[x,1.15,z+.83],.04,cream);
  }
  tube([2.8,2.95,z],[8.2,2.95,z],.09,red);
  for(const x of [4.35,6.65]){
    for(const side of [-1,1]){
      const dx=x+side*.44;
      tube([dx,.62,z],[dx,2.93,z],.025,steel);
      tube([dx,.62,z],[dx,1.22,z],.045,red);
    }
    box(x,.62,z,1.09,.12,.48,cream);
    box(x,.85,z-.19,1.04,.4,.09,red);
  }
  // Arched climbing ladder.
  let previous;
  for(let i=0;i<=12;i++){
    const a=i*Math.PI/12,x=-5+2.05*Math.cos(a),y=1.86*Math.sin(a);
    for(const edge of [z-.85,z+.85]) if(previous)
      tube([previous.x,previous.y,edge],[x,y,edge],.066,red);
    tube([x,y,z-.85],[x,y,z+.85],.042,i%2?blue:cream);
    previous={x,y};
  }
  box(0,.08,z+1,3.8,.18,3.8,0xc0a779);
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8;
    rings.push([new T.Matrix4().makeRotationY(a).setPosition(Math.sin(a)*2,.1,z+1+Math.cos(a)*2),[blue,red,cream,steel][i%4]]);
  }
  for(const x of [-6,6]){
    for(const dx of [-1,1])box(x+dx,.38,z+4,.12,.82,.55,steel);
    for(let i=0;i<3;i++)box(x,.5,z+3.83+i*.2,2.8,.08,.18,0x916044);
    box(x,.94,z+4.24,2.8,.37,.09,0x995033);
  }

  // Shift the play area away from the camera toolbar in the opening view.
  for(const items of [boards,posts,rings])for(const [m] of items)m.elements[12]+=5;
  const road=depth/2+8, start=Math.min(width*.37,10);
  const cables=[];
  function sag(x1,y1,z1,x2,y2,z2,sagDepth){
    const steps=quality===1?6:14;
    let last=[x1,y1,z1];
    for(let k=1;k<=steps;k++){
      const t=k/steps;
      const next=[x1+(x2-x1)*t,y1+(y2-y1)*t-4*t*(1-t)*sagDepth,z1+(z2-z1)*t];
      cables.push(...last,...next);
      last=next;
    }
  }
  for(let k=-7;k<=7;k++){
    const x=start+k*24;
    tube([x,0,road+4.3],[x,7.3,road+4.3],.072,steel);
    sag(x,7,road-4.21,x,7,road+4.3,.27);
    for(const lane of [-1.85,1.85])for(const offset of [-.32,.32]){
      const zz=road+lane+offset;
      tube([x,6.41,zz],[x,6.82,zz],.024,steel);
      tube([x,6.53,zz],[x,6.68,zz],.067,0xd1c4a4);
      if(k<7)sag(x,6.41,zz,x+24,6.41,zz,.21);
    }
  }
  const wires=new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(cables,3)),
    new T.LineBasicMaterial({color:0x252928,transparent:true,opacity:.6,depthWrite:false}));
  group.add(wires);
  for(const [items,geometry] of [[boards,new T.BoxGeometry()],[posts,new T.CylinderGeometry(1,1,1,8)],[rings,new T.TorusGeometry(.34,.115,6,14)]]){
    const mesh=new T.InstancedMesh(geometry,stonework(new T.MeshLambertMaterial()),items.length);
    items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new T.Color(c));});
    mesh.receiveShadow=true;mesh.castShadow=quality>1;
    group.add(mesh);
  }

  // A single flock, with individually phased wing beats and banking.
  const count=quality===1?9:17;
  const body=new T.InstancedMesh(new T.SphereGeometry(1,7,5),new T.MeshLambertMaterial({color:0x3c4149}),count);
  const wing=new T.BufferGeometry();
  wing.setAttribute('position',new T.Float32BufferAttribute([
    0,0,.1, .24,.015,.1, .46,-.04,-.11, 0,0,.1, .46,-.04,-.11, .13,0,-.12
  ],3));
  wing.computeVertexNormals();
  const wings=new T.InstancedMesh(wing,new T.MeshLambertMaterial({color:0x585965,side:T.DoubleSide}),count*2);
  group.add(body,wings);
  for(const mesh of [body,wings]){
    mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  }
  const birds=Array.from({length:count},()=>[random()*7-3.5,random()*2,random()*4]);
  const bodyScale=new T.Vector3(.085,.085,.20),wingScale=new T.Vector3();
  const pose=new T.Object3D(),m=new T.Matrix4(),rotation=new T.Matrix4();
  return (camera,time,height)=>{
    wires.material.opacity=T.MathUtils.clamp(1.05-camera.position.length()*.006,.12,.73);
    const phase=time%23;
    birds.forEach(([dx,dy,lag],i)=>{
      const t=Math.max(0,phase-lag*.24);
      const a=t/22*Math.PI*2;
      const lift=Math.min(1,t/2,(22-t)/2);
      const spread=Math.max(0,Math.min(1,lift));
      pose.position.set(dx+23*Math.sin(a)+dx*spread,
        height+.53+(dy+6+4*Math.sin(a*2))*spread,
        depth/2-1.6+20*(1-Math.cos(a))+lag*spread);
      if(t>=22)pose.position.set(dx,height+.53,depth/2-1.6);
      pose.rotation.set(0,Math.PI/2-a,.28*spread);
      pose.updateMatrix();
      body.setMatrixAt(i,m.copy(pose.matrix).scale(bodyScale));
      for(const side of [0,1]){
        const flap=.9*Math.sin(t*29+i)*spread;
        rotation.makeRotationZ(flap).scale(wingScale.set(.15+.85*spread,1,1));
        if(side)rotation.premultiply(m.makeRotationY(Math.PI));
        wings.setMatrixAt(2*i+side,m.multiplyMatrices(pose.matrix,rotation));
      }
    });
    body.instanceMatrix.needsUpdate=wings.instanceMatrix.needsUpdate=true;
  };
}

// A small articulated rig in metres. Clothing, hands, shoes and faces share
// one instanced mesh. Each figure follows a path at its own stride cadence.
export function residents(group,s,width,depth) {
  const count=s.quality===1?20:36;
  const forms=new T.InstancedMesh(new T.SphereGeometry(1,8,6),
    new T.MeshLambertMaterial(),(count+5)*22);
  forms.frustumCulled=false;
  forms.instanceMatrix.setUsage(T.DynamicDrawUsage);
  if(s.night){
    forms.material.onBeforeCompile=shader=>{
      shader.uniforms.street={value:new T.Vector2(depth/2+5.4,Math.min(width*.37,10))};
      shader.vertexShader='uniform vec2 street; varying float lamp;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vec2 delta=instanceMatrix[3].xz-street.yx;
        delta.x=mod(delta.x+12.,24.)-12.;
        lamp=exp(-dot(delta,delta)*.023)*(.6+.4*normal.y);
      `);
      shader.fragmentShader='varying float lamp;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        outgoingLight+=diffuseColor.rgb*vec3(.92,.56,.27)*lamp;
        #include <opaque_fragment>
      `);
    };
  }
  group.add(forms);
  const shadows=new T.InstancedMesh(new T.CircleGeometry(1,12).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color:0x151423,transparent:true,opacity:.27,depthWrite:false}),count+5);
  shadows.frustumCulled=false;
  group.add(shadows);
  const cloth=[0x903d32,0x354651,0xd39844,0x455448,0x292b37,0x9b7c65,0x738a97,0x5d4558];
  const skin=[0xc99471,0xe3b48e,0x976548,0xd9a17c];
  const hair=[0x33231a,0x5d4035,0xa4845e,0x292728];
  const root=new T.Matrix4(),local=new T.Matrix4(),pose=new T.Object3D();
  const color=new T.Color(), play=depth/2+20;
  let index=0,paint=true;
  function part(x,y,z,rx,ry,rz,c,tilt=0){
    pose.position.set(x,y,z);
    pose.rotation.set(tilt,0,0);
    pose.scale.set(rx,ry,rz);
    pose.updateMatrix();
    forms.setMatrixAt(index,local.multiplyMatrices(root,pose.matrix));
    if(paint)forms.setColorAt(index,color.set(c));
    index++;
  }
  function person(i,x,y,z,yaw,scale,phase,child=false,kick=0) {
    const stride=Math.sin(phase),lift=Math.abs(Math.cos(phase));
    const shirt=child?[0xdd5242,0xf6c02f,0x497dbf,0xca4565,0x248278][i-count]:cloth[(i*3)%8];
    const pants=i%2?0x22334b:0x343338, face=skin[i%4];
    root.makeRotationY(yaw).setPosition(x,y+.028*scale*lift,z);
    root.scale(pose.scale.setScalar(scale));
    shadows.setMatrixAt(i,local.makeScale(.31*scale,1,.47*scale).setPosition(x,y+.008,z));
    const heavy=s.season===2;
    part(0,1.18,0,heavy?.265:.227,.365,heavy?.181:.148,shirt);
    part(0,1.39,.015,.254,.142,.144,shirt);
    part(0,.965,0,.207,.142,.14,pants);
    part(0,1.53,0,.078,.115,.08,face);
    part(0,1.67,.02,.114,.146,.119,face);
    part(0,1.75,-.004,.127,.097,.139,heavy?cloth[(i+2)%8]:hair[i%4]);
    if(i%3===0)part(0,1.24,-.174,.17,.22,.077,0x473b32);
    if(heavy)part(0,1.49,0,.154,.075,.148,cloth[(i+3)%8]);
    for(const side of [-1,1]){
      const thigh=side*stride*.43+(side===1?kick:0);
      const shin=thigh-.62*Math.max(0,side*Math.cos(phase));
      const ax=side*.105,knee=.94-.425*Math.cos(thigh),kz=.425*Math.sin(thigh);
      part(ax,(.94+knee)/2,kz/2,.103,.257,.107,pants,-thigh);
      const foot=Math.max(.083,knee-.432*Math.cos(shin)),fz=kz+.432*Math.sin(shin);
      part(ax,(knee+foot)/2,(kz+fz)/2,.077,.251,.082,pants,-shin);
      part(ax,foot-.01,fz+.047,.086,.073,.15,i%3?0x242329:0xc2bbb1);
      const arm=-side*stride*.43;
      const ex=side*.255,ey=1.39-.3*Math.cos(arm),ez=.3*Math.sin(arm);
      part(ex,1.39-(1.39-ey)*.5,ez*.5,.076,.187,.079,shirt,-arm);
      const hy=ey-.266*Math.cos(arm+.38),hz=ez+.266*Math.sin(arm+.38);
      part(ex,(hy+ey)/2,(hz+ez)/2,.062,.157,.068,s.season===0?face:shirt,-arm-.38);
      part(ex,hy,hz,.054,.072,.054,face);
    }
  }
  group.userData.stats={walkers:count,children:5};
  return time=>{
    index=0;
    for(let i=0;i<count;i++){
      const side=i%2?1:-1, direction=i%4<2?1:-1;
      const speed=1.02+((i*13)%7)*.09;
      const distance=time*speed;
      const x=direction*((i*37.19+distance+62)%124-62);
      const z=depth/2+8+side*(4.62+(direction+1)*.43);
      person(i,x,.135,z,direction*Math.PI/2,.89+(i%6)*.035,distance*4.55+i);
    }
    // Two children trade a ball, three follow a loop around the sandpit.
    const ball=Math.sin(time*1.78);
    for(let i=0;i<2;i++){
      const side=i?1:-1;
      person(count+i,5+side*2.35,0,play-2.95,-side*Math.PI/2,.68,
        .15*Math.sin(time*4),true,.78*Math.pow(Math.max(0,side*ball),18));
    }
    for(let i=0;i<3;i++){
      const a=time*.82+i*2.094;
      person(count+2+i,5+2.55*Math.cos(a),0,play+1+2.4*Math.sin(a),-a,.62+i*.036,time*11+i,true);
    }
    root.identity();
    part(5+1.98*ball,.145+.34*(1-ball*ball),play-2.94,.145,.145,.145,0xe0ded2);
    forms.count=index;forms.instanceMatrix.needsUpdate=shadows.instanceMatrix.needsUpdate=true;
    paint=false;
  };
}
