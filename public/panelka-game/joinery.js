import * as T from './three.js';

// A swept moulding. Each loop has a different setback, tint and chamfer.
// One instanced draw handles jambs, head and bottom rail, even on side walls.
export function casing(){
  const p=[],rgb=[],idx=[];
  const loop=[[.512,-.08,.44],[.512,.74,.72],[.503,.98,.98],[.477,.98,1],
    [.471,.82,.62],[.466,.37,.45],[.453,.36,.95],[.453,.13,.36]];
  for(const [r,z,c] of loop){
    for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      p.push(x*r,y*r,z);rgb.push(c,c,c);
    }
  }
  for(let i=0;i<loop.length-1;i++)for(let j=0;j<4;j++){
    const a=4*i+j,b=4*i+(j+1)%4;
    idx.push(a,b,b+4,a,b+4,a+4);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geo.setIndex(idx);geo.computeVertexNormals();
  return geo;
}

// Add narrow rolled edges and a skirt of weathering to the repeated box
// batches. The normal perturbation is in metres, independent of box size.
export function dressed(material,economy=false,masonry=false){
  if(economy&&!masonry)return material;
  const before=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>key+'-arrises-'+economy+'-'+masonry;
  material.onBeforeCompile=shader=>{
    before(shader);
    const vary='varying vec3 buildPoint; varying vec2 edgeOffset,faceSize;\n';
    shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      buildPoint=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
      vec3 dims=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      faceSize=(abs(normal.y)>.5?dims.xz:abs(normal.z)>.5?dims.xy:dims.zy);
      edgeOffset=uv*faceSize;
    `);
    shader.fragmentShader=vary+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 faceUV=vec2(buildPoint.x+buildPoint.z,buildPoint.y);
        ${masonry?`
        // Staggering follows the brick courses, including on returns.
        if(diffuseColor.r>diffuseColor.g*1.72 && buildPoint.y>.05){
          vec2 bond=faceUV/vec2(.274,.093);
          bond.x+=.5*mod(floor(bond.y),2.);
          float variance=fract(sin(dot(floor(bond),vec2(23.8,74.9)))*523.7);
          vec2 joint=abs(fract(bond)-.5);
          float detail=1.-smoothstep(.21,1.1,fwidth(faceUV.y)*10.);
          float grout=smoothstep(.42,.49,max(joint.x*.91,joint.y));
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*(.82+.31*variance)+vec3(.069,.048,.036)*grout,detail);
        }`:''}
        float groundStain=1.-smoothstep(.04,.67,buildPoint.y+.04*sin(faceUV.x*21.));
        diffuseColor.rgb*=1.-groundStain*.24*step(.06,buildPoint.y);
      `)
      .replace('#include <normal_fragment_begin>',`
        #include <normal_fragment_begin>
        ${economy?'':`
        // edgeOffset measures face position from the lower left. Use its
        // derivatives to rotate the apparent highlight on opposing edges.
        vec2 edgeDist=min(edgeOffset,faceSize-edgeOffset);
        float nearEdge=min(edgeDist.x,edgeDist.y);
        vec2 slope=vec2(dFdx(nearEdge),dFdy(nearEdge));
        float bevel=(1.-smoothstep(.001,.022,nearEdge))*(1.-smoothstep(.019,.086,length(slope)));
        normal=normalize(normal-vec3(slope,0.)*(.44*bevel/max(.0001,length(slope))));
        diffuseColor.rgb*=1.+.11*bevel;`}
      `);
  };
  return material;
}

// A small, shared six-cell interior atlas. The top row is used by shops,
// the bottom by schools, the kindergarten and mall. There are no photo assets.
let displays;
export function displayAtlas(){
  if(displays)return displays;
  const tile=document.createElement('canvas');
  tile.width=1152;tile.height=768;
  const c=tile.getContext('2d');
  let seed=942;
  const rnd=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  const palette=['#bd4a22','#f7a737','#953925','#477555','#7b8b31','#904e65','#ece4ca'];
  const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
  const oval=(x,y,w,h,col,a=0)=>{c.fillStyle=col;c.beginPath();c.ellipse(x,y,w,h,a,0,Math.PI*2);c.fill()};
  for(let n=0;n<6;n++){
    c.save();c.translate(n%3*384,n>2?0:384);
    c.beginPath();c.rect(0,0,384,384);c.clip();
    const wall=c.createLinearGradient(0,0,0,384);
    wall.addColorStop(0,'#52483b');wall.addColorStop(.24,'#eddbad');
    wall.addColorStop(.73,n===3?'#98ac8b':'#b39971');wall.addColorStop(1,'#755842');
    rect(0,0,384,384,wall);
    for(let i=0;i<3;i++){
      const glow=c.createRadialGradient(64+128*i,74,3,64+128*i,74,77);
      glow.addColorStop(0,'#fff6b8ee');glow.addColorStop(1,'#ffe58f00');
      rect(128*i-11,0,154,151,glow);rect(21+i*128,67,86,5,'#ffffe4');
    }
    if(n===0||n===2||n===5){
      rect(16,87,352,237,n===2?'#72472c':'#594d43');
      for(let j=0;j<5;j++){
        const y=130+j*44;
        rect(19,y,347,5,'#d7c4a4');
        for(let x=23;x<342;x+=13+rnd()*5){
          const h=14+rnd()*23;
          if(n===2){
            oval(x+7,y-14,6,16,'#d59041',.46);oval(x+8,y-16,3,12,'#ffc460',.46);
          }else{
            rect(x,y-h,11,h,palette[Math.floor(rnd()*7)]);
            rect(x+2,y-h+5,7,5,'#f8eab9');rect(x+3,y-h-3,5,4,'#352f23');
          }
          if(rnd()<.42)rect(x+2,y+1,9,4,'#f3d87c');
        }
      }
      for(const x of [18,131,246,359])rect(x,87,6,235,'#413929');
    }else if(n===1){
      for(let j=0;j<2;j++)for(let i=0;i<5;i++){
        const x=43+i*73,y=195+j*87;
        rect(x-19,y,38,53,'#754a3a');
        for(let k=0;k<41;k++){
          oval(x+48*rnd()-24,y-36*rnd(),6,22,rnd()>.5?'#30452d':'#677134',rnd()*2-1);
          oval(x+rnd()*53-26,y-28-rnd()*31,6,7,palette[[0,1,5,6][(i+j+k%2)%4]]);
        }
        rect(x-39,y+53,84,8,'#51311d');
      }
    }else{
      rect(38,94,308,113,'#59422b');rect(45,99,294,101,n===3?'#244f42':'#dfce9e');
      if(n===3){c.fillStyle='#efe5ba';c.font='italic 22px Georgia';c.fillText('a² + b² = c²',104,154);}
      else for(let j=0;j<8;j++)rect(52+35*j,137,26,34,palette[j%7]);
      for(let i=0;i<4;i++){
        const x=9+i*96;
        for(let j=0;j<2;j++){
          const y=231+j*45;
          rect(x,y,85,11,'#cc9656');rect(x+3,y+11,4,43,'#282820');rect(x+76,y+11,4,43,'#282820');
          rect(x+24,y+6,44,13,n===3?'#845332':palette[(i+j*2)%7]);
        }
      }
    }
    c.restore();
  }
  displays=new T.CanvasTexture(tile);
  displays.colorSpace=T.SRGBColorSpace;displays.userData.shared=true;displays.anisotropy=4;
  return displays;
}
