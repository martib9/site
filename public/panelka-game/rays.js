import * as T from './three.js';

// March a short ray from each visible surface towards the sun. Test against
// the scene depth at that projected position. Off-screen occluders still
// cast ordinary shadow maps. No additional geometry pass or readback.
export function contactRays(renderer,camera){
  const gl=renderer.getContext();
  let target,enabled=true;
  const size=new T.Vector2();
  const uniforms={
    eyeToWorld:{value:camera.matrixWorld},waterTime:{value:-1},
    sceneColor:{value:null},sceneDepth:{value:null},
    lens:{value:camera.projectionMatrix},inverseLens:{value:camera.projectionMatrixInverse},
    direction:{value:new T.Vector3()},strength:{value:0}
  };
  const filter=new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,
    vertexShader:`
      varying vec2 coord;
      void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      uniform sampler2D sceneColor,sceneDepth;
      uniform mat4 lens,inverseLens,eyeToWorld;
      uniform float waterTime;
      uniform vec3 direction;
      uniform float strength;
      varying vec2 coord;
      float shadow(float depth){
        if(depth>=1.)return 0.;
        vec4 surface=inverseLens*vec4(coord*2.-1.,depth*2.-1.,1.);
        vec3 p=surface.xyz/surface.w;
        if(p.z < -145.)return 0.;
        // Grow bias with pixel footprint. Ignore unrelated foreground
        // geometry and attenuate an intersection near a screen edge.
        float bias=.015-.00062*p.z;
        float hit=0.;
        for(int i=1;i<=8;i++){
          float q=float(i)/8.;
          vec3 ray=p+direction*(bias+.91*q*q);
          vec4 clip=lens*vec4(ray,1.);
          vec2 uv=clip.xy/clip.w*.5+.5;
          vec2 edge=min(uv,1.-uv);
          if(min(edge.x,edge.y)<.001 || ray.z>-.01)break;
          float d=texture2D(sceneDepth,uv).r*2.-1.;
          float behind=lens[3][2]/(d+lens[2][2])-ray.z;
          float collision=smoothstep(bias,2.*bias,behind)*(1.-smoothstep(.17,.43,behind));
          hit=max(hit,collision*(1.-q*.48)*smoothstep(0.,.04,min(edge.x,edge.y)));
        }
        return hit*(1.-smoothstep(65.,145.,-p.z));
      }
      // Near the Moscow City quay, use the actual camera depth to find
      // reflected traffic and moving silhouettes. An off-screen miss keeps
      // the planar capture including buildings behind the camera.
      vec3 waterBounce(vec3 rgb,float depth){
        vec4 v=inverseLens*vec4(coord*2.-1.,depth*2.-1.,1.);
        vec3 p=v.xyz/v.w;
        vec3 w=(eyeToWorld*vec4(p,1.)).xyz;
        if(abs(w.x)>139.9 || w.z< -42.85 || w.z> -28.15 || abs(w.y)>.13)return rgb;
        vec2 ripple=vec2(sin(w.x*4.+w.z*7.+waterTime),cos(w.z*13.+sin(w.x*2.)-waterTime*1.8))*.009;
        vec3 normal=normalize(vec3(ripple.x,1.,ripple.y)*mat3(eyeToWorld));
        vec3 axis=reflect(normalize(p),normal);
        float lo=.09;
        for(int i=1;i<=20;i++){
          float q=float(i)/20.;
          float t=.1+82.*q*q;
          vec3 ray=p+axis*t;
          if(ray.z>-.08)break;
          vec4 clip=lens*vec4(ray,1.);
          vec2 uv=clip.xy/clip.w*.5+.5;
          vec2 edge=min(uv,1.-uv);
          float margin=min(edge.x,edge.y);
          if(margin<.006)break;
          float d=texture2D(sceneDepth,uv).r*2.-1.;
          float diff=-lens[3][2]/(d+lens[2][2])-ray.z;
          if(diff>.075 && diff<.47+(t-lo)*1.12){
            for(int j=0;j<4;j++){
              float halfT=(lo+t)*.5;
              ray=p+axis*halfT;
              clip=lens*vec4(ray,1.);
              uv=clip.xy/clip.w*.5+.5;
              d=texture2D(sceneDepth,uv).r*2.-1.;
              diff=-lens[3][2]/(d+lens[2][2])-ray.z;
              if(diff>0.)t=halfT;else lo=halfT;
            }
            vec3 hit=(eyeToWorld*vec4(ray,1.)).xyz;
            if(hit.y<.14||abs(diff)>.65)break;
            float weight=.43*smoothstep(0.,.09,margin)*(1.-smoothstep(48.,86.,t));
            return mix(rgb,texture2D(sceneColor,uv).rgb*vec3(.76,.88,.97),weight);
          }
          lo=t;
        }
        return rgb;
      }
      void main(){
        vec3 rgb=texture2D(sceneColor,coord).rgb;
        float depth=texture2D(sceneDepth,coord).r;
        if(waterTime>=0.&&depth<1.)rgb=waterBounce(rgb,depth);
        float shade=shadow(depth);
        gl_FragColor=vec4(rgb*(1.-shade*strength),1.);
        #include <colorspace_fragment>
      }`
  });
  const screen=new T.Mesh(new T.PlaneGeometry(2,2),filter);
  screen.frustumCulled=false;
  function release(){
    target?.dispose();target=null;
    uniforms.sceneColor.value=uniforms.sceneDepth.value=null;
  }
  return (scene,sun,quality,night,cloud,waterTime=-1)=>{
    uniforms.waterTime.value=waterTime;
    if(!enabled || quality!==3){
      if(target && quality!==0)release();
      renderer.render(scene,camera);
      return 0;
    }
    renderer.getDrawingBufferSize(size);
    if(!target){
      target=new T.WebGLRenderTarget(size.x,size.y,{
        depthTexture:new T.DepthTexture(size.x,size.y,T.UnsignedIntType),
        colorSpace:T.SRGBColorSpace,samples:Math.min(2,renderer.capabilities.maxSamples)
      });
      uniforms.sceneColor.value=target.texture;
      uniforms.sceneDepth.value=target.depthTexture;
    }
    target.setSize(size.x,size.y);
    renderer.setRenderTarget(target);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){
      renderer.setRenderTarget(null);
      enabled=false;release();
      renderer.render(scene,camera);
      return 0;
    }
    uniforms.direction.value.subVectors(sun.position,sun.target.position).transformDirection(camera.matrixWorldInverse);
    uniforms.strength.value=.41-.18*night-.09*cloud;
    renderer.render(scene,camera);
    renderer.setRenderTarget(null);
    renderer.render(screen,camera);
    return 8;
  };
}
