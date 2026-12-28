import * as T from './three.js';
import { reflections, probeGLSL } from './lighting.js';
import { weather } from './climate.js';

// One atlas and one draw for the address plates, shop boards, call panels,
// hours, notices and mailbox labels. Dimensions below are working pixels.
function enamel(group,s){
  const c=document.createElement('canvas');
  c.width=1024;c.height=1024;
  const g=c.getContext('2d'),v=[],uv=[],index=[],colour=[];
  const regions=new Map();
  function plate(id,u,t,w,h,paint){
    g.save();g.translate(u,t);g.beginPath();g.rect(0,0,w,h);g.clip();
    paint(w,h);g.restore();regions.set(id,[u,t,w,h]);
  }
  function frame(w,h,bg,fg){
    g.fillStyle=bg;g.fillRect(0,0,w,h);g.strokeStyle=fg;g.lineWidth=2;g.strokeRect(6,6,w-12,h-12);
  }
  function text(txt,x,y,font,ink='#fff3d4',width=1000){
    g.textAlign='center';g.fillStyle=ink;g.font=font;g.fillText(txt,x,y,width);
  }
  const flats=4*s.floors;
  for(let i=0;i<s.entrances;i++)plate(i,i%5*204,Math.floor(i/5)*148,204,148,(w,h)=>{
    frame(w,h,'#103970','#b5cddb');
    text('ПОДЪЕЗД',102,30,'bold 18px Arial');
    text(i+1,102,102,'bold 82px Arial');
    text('кв. '+(flats*i+1)+'–'+(flats*(i+1)),102,130,'bold 18px Arial');
    for(const x of [14,190])for(const y of [14,134]){
      g.fillStyle='#92a0a6';g.beginPath();g.arc(x,y,3,0,Math.PI*2);g.fill();
    }
  });
  plate('notices',0,296,285,340,(w,h)=>{
    frame(w,h,'#303734','#acafa8');g.fillStyle='#937c65';g.fillRect(10,10,w-20,h-20);
    g.fillStyle='#1f405a';g.fillRect(11,10,w-22,39);
    text('ОБЪЯВЛЕНИЯ',w/2,36,'bold 18px Arial');
    for(let i=0;i<5;i++){
      g.save();g.translate(i===4?86:20+i%2*127,i===4?119:58+(i>>1)*135);
      g.rotate(.034*Math.cos(i*44.6));g.fillStyle=['#faf7de','#dde8d9','#e9dfba','#dce9ec','#fff6e2'][i];
      g.fillRect(0,0,117,127);
      text(['СОБРАНИЕ','СУББОТНИК','КАТОК','РЕМОНТ','ВНИМАНИЕ'][i],58,19,'bold 13px Arial',i%2?'#254672':'#75321c');
      g.fillStyle='#595652';
      for(let j=0;j<10;j++)g.fillRect(8,31+j*8,77+21*Math.sin(j*i+54),3);
      g.restore();
    }
  });
  plate('intercom',291,296,153,328,(w,h)=>{
    frame(w,h,'#212623','#626459');g.fillStyle='#73ddb5';g.fillRect(19,18,w-38,29);
    for(let i=0;i<6;i++){g.fillStyle='#0b1011';g.fillRect(22,58+i*8,108,4)}
    for(let i=0;i<12;i++){
      const x=18+42*(i%3),y=125+33*Math.floor(i/3);
      g.fillStyle='#c0bdb4';g.fillRect(x,y,32,25);
      text('123456789*0#'[i],x+16,y+19,'bold 15px Arial','#171a18');
    }
    for(const r of [24,17,11]){
      g.fillStyle=r===17?'#555753':'#a0a59e';g.beginPath();g.arc(77,285,r,0,Math.PI*2);g.fill();
    }
  });
  plate('hours',450,298,309,191,(w,h)=>{
    frame(w,h,'#223c38','#dec583');text('ЕЖЕДНЕВНО',155,62,'bold 35px Arial');
    text('8–22',155,145,'bold 75px Georgia');
  });
  for(let i=0;i<15;i++)plate('flat'+i,459+i%5*95,501+Math.floor(i/5)*42,92,39,(w,h)=>{
    frame(w,h,'#eee4c6','#b0aa99');
    text(Math.max(0,s.open-1)*flats+1+i%flats,46,29,'bold 25px Arial','#232721');
  });
  const panels=[['#742d1e','ПРОДУКТЫ','ОВОЩИ','ФРУКТЫ'],['#24483b','Ц В Е Т Ы','БУКЕТЫ','ДОСТАВКА'],['#7c422b','БУЛОЧНАЯ','ХЛЕБ','ВЫПЕЧКА']];
  for(let i=0;i<3;i++)plate('shop'+i,0,640+i*126,1024,121,(w,h)=>{
    const [bg,title,l,r]=panels[i],fade=g.createLinearGradient(0,0,0,h);
    fade.addColorStop(0,'#1a201d');fade.addColorStop(.31,bg);fade.addColorStop(1,'#111a17');
    frame(w,h,fade,'#c9b17a');g.shadowBlur=6;g.shadowColor='#ffbf5d';
    text(title,w/2,85,'bold 71px Georgia','#fff1bb',568);
    g.shadowBlur=0;text(l,143,72,'23px Georgia');text(r,877,72,'23px Georgia');
  });
  function mark(id,x,y,z,w,h,light=1){
    const [u,t,a,b]=regions.get(id),i=v.length/3;
    v.push(x-w/2,y-h/2,z,x+w/2,y-h/2,z,x+w/2,y+h/2,z,x-w/2,y+h/2,z);
    for(const [p,q] of [[1,b-1],[a-1,b-1],[a-1,1],[1,1]]){
      uv.push((u+p)/1024,1-(t+q)/1024);colour.push(light,light,light);
    }
    index.push(i,i+1,i+2,i,i+2,i+3);
  }
  function finish(){
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(v,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setAttribute('color',new T.Float32BufferAttribute(colour,3));
    geo.setIndex(index);geo.computeVertexNormals();
    const material=new T.MeshLambertMaterial({map,vertexColors:true});
    material.onBeforeCompile=shader=>{
      shader.uniforms.dusk=weather.nightFactor;
      shader.fragmentShader='uniform float dusk;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        outgoingLight+=diffuseColor.rgb*(.17+.28*dusk);
        #include <opaque_fragment>
      `);
    };
    const mesh=new T.Mesh(geo,material);mesh.name='enamel';mesh.receiveShadow=true;group.add(mesh);
  }
  return {mark,finish};
}

// The leaves and flower heads are triangulated once rather than assembled
// from thousands of separate petal meshes. One batch handles the whole shop.
function flowers(group,quality){
  let seed=3847;
  const rand=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  const vertices=[],colors=[],color=new T.Color(),indices=[];
  const tones=[0xc82e32,0xfcac28,0xffc7ba,0xe75057,0xffeed1,0xf6a052,0xf8b5a2,0xa42f44,0xdcdc9f,0xf7a247,0xf6d9bb];
  function vertex(x,y,z,c,m){
    vertices.push(x,y,z);
    color.set(c).multiplyScalar(m).toArray(colors,colors.length);
  }
  function bunch(x,y,z,id){
    const shade=tones[id%tones.length];
    for(let j=0;j<quality*9+10;j++){
      const a=j*2.4,r=.061+rand()*.183,dx=r*Math.sin(a),dz=r*Math.cos(a);
      const n=vertices.length/3,h=.2+rand()*.24;
      const tint=j%3?0x4e762f:0x26492d;
      vertex(x,y+.13,z,tint,.34);
      vertex(x+dx*.61-.038,y+h*.81,z+dz*.66,tint,.85);
      vertex(x+dx,y+h,z+dz,tint,1.3);
      vertex(x+dx*.61+.031,y+h*.75,z+dz*.57,tint,.61);
      indices.push(n,n+1,n+2,n,n+2,n+3);
    }
    for(let j=0;j<quality*3+4;j++){
      const a=j*2.4,r=Math.sqrt(rand())*.175,tint=rand()>.88?0xffdab0:shade;
      const u=x+r*Math.sin(a),v=y+.285+rand()*.206,w=z+r*Math.cos(a),size=.028+.041*rand();
      const start=vertices.length/3,n=quality===1?6:12;
      vertex(u,v,w+size*.43,tint,1.38);
      for(let k=0;k<n;k++){
        const a=k*Math.PI*2/n,l=k%2?size*.51:size;
        vertex(u+Math.cos(a)*l,v+Math.sin(a)*l,w+(k%2?-.023:0)-Math.sin(a)*l*.52,tint,k%2?.61:1.25);
        indices.push(start,start+k+1,start+(k+1)%n+1);
      }
    }
  }
  function finish(){
    if(!vertices.length)return;
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.setIndex(indices);geo.computeVertexNormals();
    const bouquet=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    bouquet.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
        'outgoingLight+=diffuseColor.rgb*.14;\n#include <opaque_fragment>');
    };
    const mesh=new T.Mesh(geo,bouquet);
    mesh.name='florist';mesh.receiveShadow=true;group.add(mesh);
  }
  return {bunch,finish};
}

export function streetfront(group,s,span,base,relief,put,materials){
  const entry=group.userData.entry;
  if(!entry)return;
  const {x,z,open}=entry;
  const {mark,finish}=enamel(group,s);
  const bay=span/5,pipe=0x263936,metal=0x828885,wood=0x654833,bronze=0x594432;
  const historic=s.type>=12,modern=s.type===10||s.type===11;
  const box=(...args)=>put('trim',...args);
  const lamp=(...args)=>put('light',...args);
  const walls=group.userData.walkWalls=[];
  const lights=entry.lights=[{x,y:2.24,z:z+1.04,kind:'canopy'}];
  for(let i=0;i<s.entrances;i++){
    const u=(i-(s.entrances-1)*.5)*span;
    const at=historic?1.427:modern?.287:.051;
    const face=u+(historic?1.18:1.074);
    box(face,1.854,z+at-.017,.503,.375,.029,pipe);
    mark(i,face,1.854,z+at+.006,.493,.36,.91);
    const offset=modern?.32:.186;
    box(u-1.071,1.308,z+offset-.071,.163,.332,.14,metal);
    mark('intercom',u-1.071,1.308,z+offset+.004,.148,.313,.93);
    box(u-1.113,1.944,z+offset-.06,.457,.535,.12,pipe);
    mark('notices',u-1.113,1.944,z+offset+.008,.446,.526,.84);
    if(!historic)for(const d of [-1,1]){
      box(u+d*1.17,2.324,z+.785,.042,.054,1.21,pipe,1,0,-.219);
      box(u+d*1.17,2.323,z+.184,.063,.335,.072,pipe);
    }
  }

  if(open){
    // True 3.4 m lobby, with two-tone paint, stair nosings and sloping rail.
    const inset=historic?0x735542:modern?0x4a5b66:0x34615b,plaster=0xc9bd9e;
    const interior=(u,y,v,w,h,d,c)=>box(x+u,y,z+v,w,h,d,c);
    interior(0,.201,-1.62,2.4,.09,3.55,0x6a645b);
    interior(0,2.63,-1.68,2.4,.127,3.53,plaster);
    interior(0,1.53,-3.4,2.4,3.05,.1,plaster);
    interior(0,1.09,-3.331,2.4,2.14,.056,inset);
    for(const dir of [-1,1]){
      interior(dir*1.16,1.51,-1.68,.083,3.05,3.39,plaster);
      interior(dir*1.116,.733,-1.66,.036,1.46,3.41,inset);
      interior(dir*1.09,1.475,-1.66,.034,.022,3.41,pipe);
      interior(dir*.955,1.21,-.135,.454,2.32,.194,plaster);
      interior(dir*.957,.79,-.245,.454,1.317,.095,inset);
      interior(dir*.827,1.264,.038,.193,2.12,.286,pipe);
    }
    for(let i=0;i<7;i++){
      interior(.384,.32+i*.153,-1.06-.295*i,1.375,.16,.3,0x6a645b);
      interior(.384,.393+i*.153,-.929-.295*i,1.38,.035,.067,0xb9ac9c);
      interior(-.272,.825+i*.153,-.94-.295*i,.026,.92,.026,pipe);
    }
    box(x-.273,1.742,z-1.78,.061,.079,2.47,bronze,1,0,.475);
    interior(-.76,1.32,-1.23,.84,2.36,.1,inset);
    interior(-.75,2.12,-1.16,.78,.524,.025,plaster);
    for(let row=0;row<5;row++)for(let col=0;col<3;col++){
      const u=-.977+col*.232,y=.815+row*.207;
      interior(u,y,-1.072,.228,.201,.172,0x787c77);
      interior(u,y+.045,-.978,.178,.028,.018,0x222522);
      interior(u,y+.069,-.966,.181,.019,.031,metal);
      interior(u-.065,y-.045,-.978,.023,.023,.017,bronze);
      mark('flat'+(col+row*3),x+u+.026,y-.044,z-.972,.074,.035);
    }
    interior(0,2.48,-1.03,.75,.084,.215,metal);
    lamp(x,2.431,z-1.03,.686,.042,.192,0xffeed1);
    interior(.397,2.137,-3.28,1.12,.68,.054,0x33403a);
    lamp(x+.397,2.127,z-3.219,1.04,.571,.06,0x567985);
    for(const u of [-.11,.16,.53,.894])interior(u,2.137,-3.18,.038,.573,.036,plaster);
    lights.push({x:x+.14,y:2.21,z:z-1.03,kind:'stair'},{x:x+.54,y:2.08,z:z-2.47,kind:'stair'});
  }

  const plants=flowers(group,s.quality);
  if(s.shop){
    materials.shopglass=new T.ShaderMaterial({
      uniforms:reflections,transparent:true,depthWrite:false,
      vertexShader:`
        varying vec3 v;
        void main(){
          vec4 wp=modelMatrix*instanceMatrix*vec4(position,1.);
          v=reflect(wp.xyz-cameraPosition,vec3(0.,0.,1.));
          gl_Position=projectionMatrix*viewMatrix*wp;
        }`,
      fragmentShader:probeGLSL+`
        varying vec3 v;
        void main(){
          vec3 env=vec3(.014,.028,.03);
          if(probeReady>.5)env+=textureCube(streetProbe,normalize(v),.62).rgb;
          gl_FragColor=vec4(env,.18+.66*pow(1.-abs(normalize(v).z),2.));
          #include <colorspace_fragment>
        }`
    });
    materials.goods=new T.MeshLambertMaterial({flatShading:true});
    materials.jar=new T.MeshLambertMaterial();
  }
  for(let e=0;s.shop&&e<s.entrances;e++){
    const u=(e-(s.entrances-1)*.5)*span-bay*1.5;
    const v=base+Math.max(relief[0],relief[1])+.015;
    const w=2*bay,kind=e%3,featured=e===(s.open?s.open-1:Math.floor(s.entrances/2));
    const accent=[0x772d21,0x24433d,0x79492c][kind];
    const part=(x,y,z,a,b,c,tint)=>box(x+u,y,z+v,a,b,c,tint);
    const reduced=!featured&&(s.quality===1||s.entrances>4);
    if(featured){
      entry.shop={x:u,z:v,w,kind};
      for(const dx of [-1.6,.01,1.68])lights.push({x:u+dx,y:1.874,z:v-.39,kind:'shop'});
    }
    part(0,1.266,-1.676,w,2.54,.172,accent);
    part(0,2.61,.189,w,.669,.696,accent);
    part(0,2.97,.242,w+.014,.081,.788,s.season===2?0xe1e7eb:pipe);
    part(0,2.295,-.685,w,.123,2.29,bronze);
    part(0,.147,-.632,w,.176,2.21,0x635f56);
    for(const side of [-1,1])part(side*(bay-.068),1.205,-.713,.128,2.24,2.09,accent);
    for(let i=0;i<8;i++)part((i-3.5)*w/8,1.15,-1.532,.042,2.18,.094,wood);
    put('shopglass',u,1.217,v+.096,w-.15,2.035,0,0xffffff);
    mark('shop'+kind,u,2.61,v+.549,w-.024,.596,1.24);
    const door=bay-.593;
    for(let i=0;i<=6;i++)part(-bay+.085+i*(w-1.16)/6,1.217,.129,.054,2.057,.095,pipe);
    part(bay-.074,1.217,.129,.076,2.057,.095,pipe);
    part(door,.477,.128,.912,.49,.06,accent);
    part(door,1.092,.133,.91,.068,.083,bronze);
    part(door-.344,1.162,.184,.053,.51,.069,metal);
    mark('hours',u+door,1.541,v+.173,.483,.31);
    for(let i=0;i<5;i++){
      const t=(i-2)*w*.172;
      part(t,2.15,-.782,.021,.235,.021,pipe);
      put('jar',u+t,2.013,v-.782,.136,.146,.136,accent);
      lamp(u+t,1.948,v-.782,.19,.048,.19,0xffeba9);
    }
    const nx=reduced?6:Math.round((w-1.14)/.486),rows=reduced?2:3;
    for(let j=0;j<rows;j++){
      const y=.43+.42*j,zz=-.24-j*.447;
      part(-.491,y-.093,zz,w-1.13,.188,.46,wood);
      part(-.491,y,zz,w-1.11,.045,.505,0xa37e54);
      for(let i=0;i<nx;i++){
        const dx=-.491+(i+.5-nx*.5)*(w-1.1)/nx;
        if(kind===1){
          put('jar',u+dx,y+.125,v+zz,.144,.244,.144,[0x796f63,0x9b593f,0x8c9283][(i+j)%3]);
          if(!reduced||i%2===0)plants.bunch(u+dx,y+.022,v+zz,i+7*j);
        }else{
          part(dx,y+.054,zz,.429,.073,.408,0x6d4932);
          const n=reduced?1:3;
          for(let m=0;m<n;m++){
            const item=kind===2?0xdf9840:[0xb5351b,0x81963b,0xe68c24,0x773b40][(i+j)%4];
            put('goods',u+dx+(m-(n-1)*.5)*.136,y+.158,v+zz,.091,.092,kind===2?.195:.102,item,1,m*.2);
          }
          if(!reduced)part(dx,y+.076,zz+.216,.129,.052,.025,0xe1d7af);
        }
      }
    }
    if(!reduced){
      for(let j=0;j<4;j++){
        const t=-bay+.753+.447*j;
        part(t,.16,.675,.442,.279,.473,wood);
        for(const y of [.087,.183,.249])part(t,y,.936,.428,.059,.069,0xa88761);
        plants.bunch(u+t,.29,v+.675,j+e*3);
      }
      walls.push({x:u-bay+1.425,z:v+.676,w:1.83,d:.55,h:.84,angle:0});
    }
  }
  plants.finish();
  finish();
}
