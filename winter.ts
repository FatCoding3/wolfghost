import * as T from 'three'

// The sky rotates with the world but stays at infinity as the camera moves.
export function winterSky(scene:T.Scene,random:()=>number){
  const night={value:0}
  const solarAxis={value:new T.Vector3()}
  const lunarAxis={value:new T.Vector3()}
  const sky=new T.Mesh(new T.SphereGeometry(80,40,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{night,solarAxis,lunarAxis},
    vertexShader:`varying vec3 dir;
      void main(){
        dir=position;
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      }`,
    fragmentShader:`varying vec3 dir;
      uniform float night;
      uniform vec3 solarAxis,lunarAxis;
      float hash(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float vapor(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
                   mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      float spot(vec2 p,vec2 centre,float r){
        return 1.-smoothstep(r*.76,r,length(p-centre));
      }
      void main(){
        vec3 d=normalize(dir);
        float y=max(d.y,0.);
        float dusk=smoothstep(0.,.57,night);
        float dark=smoothstep(.44,1.,night);
        vec3 day=mix(vec3(.57,.65,.68),vec3(.09,.155,.22),smoothstep(.0,.36,y));
        day=mix(day,vec3(.033,.061,.11),smoothstep(.28,.85,y));
        vec3 twilight=mix(vec3(1.,.32,.095),vec3(.17,.054,.17),smoothstep(.04,.32,y));
        twilight=mix(twilight,vec3(.017,.015,.08),smoothstep(.25,.66,y));
        vec3 midnight=mix(vec3(.057,.0025,.009),vec3(.006,.0008,.008),smoothstep(0.,.36,y));
        midnight=mix(midnight,vec3(.001,.0004,.004),smoothstep(.3,.8,y));
        vec3 col=mix(mix(day,twilight,dusk),midnight,dark);
        if(dusk<1.){
          float r=length(d-solarAxis);
          // Clouds soften the halo but leave the solar core bright.
          vec2 uv=d.xz/max(y,.05)*1.6;
          float cloud=.54*vapor(uv)+.29*vapor(uv*2.7)+.17*vapor(uv*6.8);
          cloud=smoothstep(.25,.78,cloud);
          cloud*=(1.-dusk)*smoothstep(.05,.19,y)*(1.-smoothstep(.42,.79,y));
          col*=1.-.36*cloud;
          float core=1.-smoothstep(.037,.043,r);
          float edge=max(0.,r-.038);
          float halo=1.15*exp(-48.*edge)+.52*exp(-10.*edge);
          vec3 sunlight=vec3(1.7)*core+vec3(1.,.74,.34)*halo*(1.-.32*cloud);
          col+=sunlight*(1.-smoothstep(.62,1.,dusk));
        }
        if(dark>0.){
          vec3 axis=lunarAxis;
          float r=length(d-axis);
          col+=vec3(.68,.012,.014)*exp(-15.*r)*dark;
          if(r<.083){
            vec3 right=normalize(cross(axis,vec3(0.,1.,0.)));
            vec2 p=vec2(dot(d,right),dot(d,cross(right,axis)))/.08;
            vec2 q=p+.08*sin(13.*p.yx+sin(p*19.))+.035*cos(p.yx*32.);
            float maria=spot(q,vec2(-.38,.26),.37)+spot(q,vec2(-.12,.46),.2)
              +spot(q,vec2(-.56,-.12),.2)+spot(q,vec2(.32,.11),.25)
              +spot(q,vec2(.51,.38),.15)+spot(q,vec2(.23,-.54),.11);
            vec3 moon=mix(vec3(1.,.055,.045),vec3(.84,.003,.009),.5-.48*p.y);
            moon*=1.-.23*min(maria,1.);
            moon+=vec3(.34,.055,.034)*smoothstep(.9,1.,length(p));
            col=mix(col,moon,smoothstep(0.,.38,dark)*(1.-smoothstep(.079,.081,r)));
          }
        }
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  }))
  sky.renderOrder=-2
  scene.add(sky)
  const stars=[]
  for(let i=0;i<1700;i++){
    const a=random()*Math.PI*2,h=.1+random()*1.4
    const x=Math.sin(a),z=Math.cos(a)
    if(z<0&&Math.abs(x)<.57&&h<.35)continue
    stars.push(40*x,40*h,40*z)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(stars,3))
  const starlight=new T.Points(g,new T.PointsMaterial({color:0xffd2cd,size:.102,fog:false,transparent:true,depthWrite:false}))
  starlight.onBeforeRender=(_renderer,_scene,camera)=>{
    starlight.position.copy(camera.position)
    starlight.updateMatrixWorld()
  }
  scene.add(starlight)
  const fog=new T.FogExp2(0x98acb9,.037)
  scene.fog=fog
  const hemi=new T.HemisphereLight()
  const sun=new T.DirectionalLight()
  scene.add(hemi,sun)
  const sunset=new T.Color(0xffab78),haze=new T.Color(0xd58380)
  const moonlight=new T.Color(0xff253b),mist=new T.Color(0x410e20)
  const skyRed=new T.Color(0xff6077),groundRed=new T.Color(0x933653)
  let progress=0,previous:number|undefined
  // Switch sides only at rest or below the horizon. A skipped transition
  // can then reverse mid-arc without teleporting either disc.
  let sunSide=-1,moonSide=1
  function arc(axis:T.Vector3,restX:number,side:number,travel:number){
    const x=T.MathUtils.lerp(restX,side*.63,travel)
    const height=.254-.31*travel*travel
    axis.set(x,height,-1).normalize()
  }
  return (time:number,dark:boolean)=>{
    // Reversing during a skip continues from the current light level.
    const elapsed=previous===undefined?0:Math.max(0,time-previous)
    previous=time
    progress=T.MathUtils.clamp(progress+(dark?1:-1)*elapsed/3.6,0,1)
    night.value=progress
    const dusk=T.MathUtils.smoothstep(progress,0,.57)
    const red=T.MathUtils.smoothstep(progress,.44,1)
    const blend=T.MathUtils.smoothstep(progress,0,1)
    if(dusk===1)sunSide=1
    else if(dusk===0)sunSide=-1
    if(red===0)moonSide=1
    else if(red===1)moonSide=-1
    arc(solarAxis.value,.34,sunSide,dusk)
    arc(lunarAxis.value,-.36,moonSide,1-red)
    sun.position.copy(solarAxis.value).multiplyScalar(1-dusk).addScaledVector(lunarAxis.value,red)
    sun.position.z-=dusk*(1-red)
    sun.position.y+=.62-.42*dusk+.42*red
    starlight.material.opacity=T.MathUtils.smoothstep(progress,.47,.92)
    starlight.visible=starlight.material.opacity>0
    fog.density=T.MathUtils.lerp(.048,.037,dusk)
    fog.color.setHex(0x98acb9).lerp(haze,dusk).lerp(mist,red)
    hemi.color.setHex(0xd7e3f2).lerp(sunset,dusk).lerp(skyRed,red)
    hemi.groundColor.setHex(0x91a7c2).lerp(groundRed,blend)
    hemi.intensity=T.MathUtils.lerp(1.55,.19,blend)
    sun.color.setHex(0xfff5de).lerp(sunset,dusk).lerp(moonlight,red)
    sun.intensity=1.14-.66*dusk-.1*red
    return blend
  }
}
