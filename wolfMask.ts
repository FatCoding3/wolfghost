import * as T from 'three'

type Point=[number,number,number]

// Build one half in head-local coordinates, then mirror it across the nose.
function sculpt(){
  const positions:number[]=[],colors:number[]=[],glow:number[]=[]
  for(const side of [-1,1]){
    function vertex([x,y,z]:Point,color:number,emission=0){
      positions.push(side*x,y,z)
      glow.push(emission)
      // Lift reflected light evenly across RGB without changing the eye glow.
      const tint=new T.Color(color)
      if(!emission)tint.multiplyScalar(1.4)
      colors.push(...tint.toArray())
    }
    function facet(color:number,...points:Point[]){
      for(let i=2;i<points.length;i++){
        for(const p of [points[0],points[i-1],points[i]])vertex(p,color)
      }
    }
    const crown:Point=[0,.53,.37],temple:Point=[.32,.44,.34],rim:Point=[.48,.26,.45]
    const cheek:Point=[.565,.01,.48],jaw:Point=[.49,-.25,.49],chin:Point=[.09,-.545,.46]
    const tip:Point=[.47,.69,.26],fold:Point=[.405,.43,.38],ear:Point=[.205,.48,.35]
    facet(0x857392,ear,crown,temple)
    facet(0xd3bbce,tip,ear,fold)
    facet(0xa895b3,fold,ear,temple,rim)
    facet(0x786681,tip,fold,rim)
    const earBase:Point=[.425,.36,.165]
    facet(0x54455e,tip,rim,earBase,ear)
    const brow:Point=[.412,.187,.557],inner:Point=[.04,-.036,.744]
    const bridge:Point=[0,-.06,.75],ridge:Point=[.18,.255,.636]
    facet(0x665977,crown,temple,ridge)
    facet(0x524762,crown,ridge,bridge)
    facet(0x493c58,ridge,inner,bridge)
    facet(0xb5a1bc,temple,rim,brow,ridge)
    facet(0xc4afc7,ridge,brow,inner)
    const a:Point=[.063,-.074,.705],b:Point=[.39,.133,.545]
    const c:Point=[.342,.012,.562],d:Point=[.15,-.126,.683]
    facet(0x382943,inner,brow,b,a)
    facet(0x534460,brow,rim,cheek,c,b)
    facet(0x82718f,inner,a,d,bridge)
    // Nested rings interpolate from the emissive slit to a red halo inside
    // the socket. They share the socket surface and need no bloom pass.
    const socket=[a,b,c,d]
    const slit:Point[]=[[.116,-.064,.692],[.306,.055,.602],[.258,-.016,.63],[.182,-.061,.668]]
    const center:Point=[.211,-.023,.66]
    for(let i=0;i<4;i++){
      const j=(i+1)%4
      vertex(socket[i],0x140919);vertex(socket[j],0x140919);vertex(slit[i],0xa0081c,1)
      vertex(slit[i],0xa0081c,1);vertex(socket[j],0x140919);vertex(slit[j],0xa0081c,1)
      vertex(slit[i],0xff210f,1);vertex(slit[j],0xff210f,1);vertex(center,0xff9461,1)
    }
    const lip:Point=[.24,-.275,.684],edge:Point=[.165,-.286,.734],base:Point=[0,-.276,.805]
    facet(0xb09ab2,cheek,c,d,lip)
    facet(0x907c98,cheek,lip,edge,jaw)
    facet(0x72607c,jaw,edge,chin)
    facet(0x91809b,chin,edge,base,[0,-.545,.471])
    // Wrap the sides back to the same plane as the base of the ear.
    // Share the ear and jaw edges so the original face stays behind the shell.
    const rear=earBase[2]
    const upper:Point=[.571,.218,rear],middle:Point=[.625,.01,rear]
    const lower:Point=[.571,-.252,rear],heel:Point=[.348,-.458,.22]
    const bottom:Point=[0,-.495,.26]
    const corner:Point=[.51,.346,rear]
    facet(0x63536f,rim,earBase,corner,upper)
    facet(0x72617e,rim,upper,middle,cheek)
    facet(0x887592,cheek,middle,lower,jaw)
    facet(0x655570,jaw,lower,heel,chin)
    facet(0x594964,chin,heel,bottom)
    facet(0x594964,chin,bottom,[0,-.545,.471])
    const nose:Point=[0,-.223,.91],wing:Point=[.105,-.142,.878],top:Point=[0,-.109,.893]
    const snarl:Point=[.154,-.226,.796],mouth:Point=[.101,-.28,.794],mid:Point=[0,-.26,.815]
    facet(0xf2d8d2,bridge,d,wing,top)
    facet(0xe5c7c5,d,lip,snarl,wing)
    facet(0xc29eac,wing,snarl,mouth,nose)
    facet(0xe3c1bd,nose,mouth,mid)
    facet(0x443345,top,wing,[0,-.158,.928])
    facet(0x211624,wing,nose,[0,-.158,.928])
    const seam:Point=[.101,-.296,.783]
    facet(0x271828,mid,mouth,seam,base)
    facet(0x271828,mouth,snarl,lip,edge,seam)
    facet(0x99839d,base,seam,edge)
    facet(0xb295a1,snarl,lip,mouth)
    const fang:Point=[.164,-.353,.789],root:Point=[.153,-.236,.813]
    facet(0xffe4cf,fang,root,[.119,-.263,.792])
    facet(0xd7adac,fang,[.19,-.248,.768],root)
    // Gold bezel and raised ruby.
    const high:Point=[0,.37,.569],wide:Point=[.066,.29,.646],low:Point=[0,.21,.68]
    const h:Point=[0,.35,.613],w:Point=[.048,.29,.672],l:Point=[0,.23,.696],peak:Point=[0,.29,.717]
    facet(0x904128,high,wide,[0,.27,.5])
    facet(0x743222,wide,low,[0,.27,.5])
    facet(0xffc156,high,wide,w,h)
    facet(0xe58930,wide,low,l,w)
    facet(side>0?0xe22c1b:0xff6332,h,w,peak)
    facet(side>0?0x880d21:0xb51917,w,l,peak)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.setAttribute('eyeGlow',new T.Float32BufferAttribute(glow,1))
  geometry.computeVertexNormals()
  return geometry
}

const shell=sculpt()
const silver=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.78,flatShading:true})
const faded=silver.clone()
faded.transparent=true
faded.depthWrite=false
faded.opacity=.3
faded.forceSinglePass=true

// Keep the eyes in the same draw call as the shell. Only eye vertices
// contribute emission, so the ruby and bezel follow the scene lighting.
for(const surface of [silver,faded]){
  surface.onBeforeCompile=shader=>{
    const varying='varying float vEyeGlow;\n'
    shader.vertexShader=varying+'attribute float eyeGlow;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n vEyeGlow=eyeGlow;')
    shader.fragmentShader=varying+shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n totalEmissiveRadiance+=vEyeGlow*diffuseColor.rgb;')
  }
}

export function wolfMask(){
  const mesh=new T.Mesh(shell,silver)
  mesh.scale.setScalar(.8)
  mesh.position.set(0,0,.2)
  mesh.visible=false
  return {mesh,fade(blocked:boolean){mesh.material=blocked?faded:silver}}
}
