import * as T from './three.js';

// A shared view from street level for specular highlights. Refresh only
// after an edit settles, never during an orbit or on the economy tier.
export const reflections={streetProbe:{value:null},probeReady:{value:0}};
export const probeGLSL=`
  uniform samplerCube streetProbe;
  uniform float probeReady;
`;

export function streetCapture(renderer,world){
  let cube, next=Infinity;
  function refresh(){
    next=performance.now()+240;
  }
  function invalidate(){
    reflections.streetProbe.value=null;
    reflections.probeReady.value=0;
    refresh();
  }
  function capture(s,depth,mirror){
    if(s.preview || s.quality===1 || performance.now()<next)return;
    const size=s.quality===3?256:128;
    if(!cube || cube.renderTarget.width!==size){
      cube?.renderTarget.dispose();
      const target=new T.WebGLCubeRenderTarget(size,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
      target.texture.userData.shared=true;
      cube=new T.CubeCamera(.35,1000,target);
    }
    // Never sample the render target while writing it, or recurse into
    // the wet road's planar reflection.
    invalidate();
    cube.position.set(0,4.2,depth*.5+8);
    if(mirror)mirror.visible=false;
    cube.update(renderer,world);
    if(mirror)mirror.visible=true;
    reflections.streetProbe.value=cube.renderTarget.texture;
    reflections.probeReady.value=1;
    next=Infinity;
  }
  return {refresh,invalidate,capture};
}

// Soft foundation shading out to the second row, with a projected shadow
// where the directional shadow camera stops. Ground plane only.
export function foundations(group,s,width,depth,height){
  const blocks=group.userData.obstacles.filter(b=>Math.abs(b.x)<200 && Math.abs(b.z)<180 && b.w<100);
  const central={x:0,z:0,w:width,d:depth-1.6,h:height};
  if(s.quality===1)blocks.push(central);
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=s.quality===1?768:1024;
  const c=canvas.getContext('2d');
  const scale=canvas.width/480;
  c.translate(canvas.width/2,canvas.height/2);
  c.scale(scale,scale);
  function paint(){
    c.clearRect(-240,-240,480,480);
    const light=s.night?.04:s.rain?.085:s.quality===1?.27:.185;
    c.fillStyle='rgba(16,23,37,'+light+')';
    for(const {x,z,w,d,h} of blocks){
      const dx=Math.min(52,h*1.14),dz=-dx*.83;
      const a=x-w/2,b=x+w/2,l=z-d/2,r=z+d/2;
      c.beginPath();c.moveTo(a,l);c.lineTo(a+dx,l+dz);c.lineTo(b+dx,l+dz);
      c.lineTo(b+dx,r+dz);c.lineTo(b,r);c.lineTo(a,r);c.closePath();c.fill();
    }
    for(const {x,z,w,d} of blocks){
      for(let i=1;i<=5;i++){
        const gap=.24*i*i;
        c.fillStyle='rgba(12,17,26,'+(.16-i*.024)+')';
        c.fillRect(x-w*.5-gap,z-d*.5-gap,w+2*gap,d+2*gap);
      }
    }
  }
  paint();
  const map=new T.CanvasTexture(canvas);
  const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,fog:false,opacity:.91});
  const mesh=new T.Mesh(new T.PlaneGeometry(480,480),mat);
  mesh.rotation.x=-Math.PI/2;
  mesh.position.y=.065;
  if(s.quality===1)group.userData.updateShade=h=>{
    if(h===central.h)return;
    central.h=h;
    paint();
    map.needsUpdate=true;
  };
  mesh.renderOrder=-3;
  group.add(mesh);
}
