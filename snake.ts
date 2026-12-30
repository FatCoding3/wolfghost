import * as T from 'three'

const {smoothstep,lerp}=T.MathUtils
const tau=2*Math.PI

// Draw the skin markings independently of the small, low-contrast scale seams.
const olive='#969f40',patch='#414932'
// Place the spots on the outside of each turn. Offset those on the
// inner coil so they don't join the spots in front of them into stripes.
const flankSpots=[
  // Distance along the body, distance around it, half length, half width.
  [.078,.248,.019,.086],[.172,.21,.022,.095],[.222,.25,.019,.096],
  [.279,.252,.017,.081],[.385,.253,.016,.078],[.446,.24,.019,.096],
  [.513,.213,.023,.099],[.583,.243,.021,.104],[.653,.22,.02,.102],
  [.718,.235,.024,.111],[.813,.215,.03,.107],[.917,.237,.015,.09]
]
function marked(head:boolean,u:number,v:number){
  const x=Math.abs(u-.5)
  if(head){
    return ((x-.217)/.079)**2+((v-.287)/.066)**2<1||
      ((x-.195)/.078)**2+((v-.566+.33*(x-.195))/.081)**2<1||
      ((x-.5)/.092)**2+((v-.435)/.113)**2<1
  }
  return flankSpots.some(([along,around,length,width])=>
    ((v-along)/length)**2+((.5-x-around)/width)**2<1)
}

// Broad paired shields meet at the forehead; smaller plates frame the eyes.
function forehead(ctx:CanvasRenderingContext2D){
  ctx.lineJoin='round'
  ctx.lineWidth=.0035
  ctx.strokeStyle='rgba(43,47,19,.34)'
  function plate(color:string,...points:number[][]){
    ctx.fillStyle=color
    ctx.beginPath()
    for(const [x,y] of points)ctx.lineTo(x,y)
    ctx.closePath()
    ctx.fill();ctx.stroke()
  }
  for(const side of [-1,1]){
    ctx.save()
    ctx.translate(.5,0);ctx.scale(side,1)
    plate('#a5aa48',[0,.13],[.16,.13],[.147,.237],[.11,.292],[.07,.28],[0,.2])
    plate('#a2a842',[0,.177],[.069,.177],[.077,.256],[.037,.325],[0,.323])
    plate('#969e3c',[.077,.256],[.11,.292],[.116,.346],[.074,.342],[.049,.383],[.037,.325])
    plate('#a5ab46',[.074,.342],[.116,.346],[.128,.395],[.093,.424],[.049,.383])
    plate('#959c38',[.049,.383],[.093,.424],[.071,.491],[.034,.461],[.03,.414])
    ctx.restore()
  }
  ctx.save()
  ctx.translate(.5,0)
  plate('#a2a745',[-.037,.325],[.037,.325],[.049,.383],[.03,.414],[-.03,.414],[-.049,.383])
  plate('#a9ae4b',[-.03,.414],[.03,.414],[.042,.476],[0,.505],[-.042,.476])
  plate(patch,[-.13,0],[.13,0],[.115,.128],[.087,.189],[0,.205],[-.087,.189],[-.115,.128])
  ctx.restore()
}

function scales(head:boolean){
  const canvas=document.createElement('canvas')
  const w=canvas.width=head?1024:512,h=canvas.height=head?512:2048
  const ctx=canvas.getContext('2d')!
  ctx.fillStyle=olive
  ctx.fillRect(0,0,w,h)
  const rows=head?20:112
  const dy=h/rows
  ctx.lineJoin='round'
  for(let row=rows;row>=0;row--){
    const count=head?Math.round(18+27*Math.sin(Math.PI*row/rows)):21
    const dx=w/count
    for(let i=-1;i<=count;i++){
      const x=(i+.5*(row&1))*dx,y=row*dy
      ctx.fillStyle=marked(head,x/w,y/h)?patch:olive
      ctx.beginPath()
      ctx.moveTo(x-dx*.51,y-dy*.82)
      ctx.lineTo(x+dx*.51,y-dy*.82)
      ctx.lineTo(x+dx*.51,y+dy*.26)
      ctx.quadraticCurveTo(x+dx*.18,y+dy*.76,x,y+dy*.76)
      ctx.quadraticCurveTo(x-dx*.18,y+dy*.76,x-dx*.51,y+dy*.26)
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(x-dx*.5,y-dy*.24)
      ctx.lineTo(x-dx*.5,y+dy*.25)
      ctx.quadraticCurveTo(x-dx*.19,y+dy*.75,x,y+dy*.75)
      ctx.quadraticCurveTo(x+dx*.19,y+dy*.75,x+dx*.5,y+dy*.25)
      ctx.lineWidth=head?2:1.65
      ctx.strokeStyle='rgba(30,37,9,.29)'
      ctx.stroke()
    }
  }
  if(head){
    ctx.save()
    ctx.scale(w,h)
    forehead(ctx)
    ctx.restore()
  }
  ctx.fillStyle='#ffda94'
  if(head){
    ctx.beginPath()
    for(let i=0;i<=w;i++){
      const a=tau*(i/w-.5)
      ctx.lineTo(i,h*(.711-.242*Math.exp(-a*a*2.26)+.01*Math.cos(a*4)))
    }
    ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.fill()
  }else{
    ctx.fillRect(w*.385,0,w*.23,h)
    ctx.strokeStyle='#c99756';ctx.lineWidth=1.25
    for(let y=0;y<h;y+=dy*2.6){
      ctx.beginPath()
      ctx.moveTo(w*.385,y);ctx.quadraticCurveTo(w*.5,y+dy*.6,w*.615,y);ctx.stroke()
    }
  }
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  return texture
}

let maps:T.CanvasTexture[]|undefined
const surfaces=new Map<T.Material,T.Material[]>()
export function snakeSurface(base:T.Material,head:boolean){
  if(!(base instanceof T.MeshStandardMaterial))return base
  maps??=[scales(false),scales(true)]
  if(!surfaces.has(base)){
    surfaces.set(base,maps.map(map=>{
      const surface=base.clone()
      surface.map=map
      surface.vertexColors=false
      surface.onBeforeCompile=base.onBeforeCompile
      surface.customProgramCacheKey=()=>base.customProgramCacheKey()
      return surface
    }))
  }
  return surfaces.get(base)![Number(head)]
}

// Indexed rings with a duplicated seam for the UVs.
function grid(rows:number,cols:number){
  const geometry=new T.BufferGeometry()
  const count=(rows+1)*(cols+1)
  const position=new T.BufferAttribute(new Float32Array(count*3),3)
  const normal=new T.BufferAttribute(new Float32Array(count*3),3)
  const uv=new T.BufferAttribute(new Float32Array(count*2),2)
  const indices:number[]=[]
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const k=j*(cols+1)+i
    uv.setXY(k,i/cols,1-j/rows)
    if(i<cols&&j<rows)indices.push(k,k+cols+1,k+1,k+1,k+cols+1,k+cols+2)
  }
  geometry.setIndex(indices)
  geometry.setAttribute('position',position)
  geometry.setAttribute('normal',normal)
  geometry.setAttribute('uv',uv)
  return {geometry,position,normal}
}

export function snakeHead(){
  const rows=32,cols=48
  const {position,normal,geometry}=grid(rows,cols)
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const a=tau*(i/cols-.5),b=Math.PI*j/rows
    const x=Math.sin(a)*Math.sin(b),y=Math.cos(b),z=Math.cos(a)*Math.sin(b)
    const k=j*(cols+1)+i
    position.setXYZ(k,x*.407,y*.296,.055+z*.414+.045*Math.max(0,z)**3)
    normal.setXYZ(k,x,y*1.38,z)
  }
  geometry.normalizeNormals()
  return geometry
}

const neck=14,coil=62,tail=30,cols=20
const rows=neck+coil+tail
const rings=Array.from({length:cols+1},(_,i)=>{
  const a=tau*(i/cols-.5)
  return {sin:Math.sin(a),cos:Math.cos(a)}
})

export function snakeBody(body:T.Mesh,head:T.Group,clothStart:number,surface:T.Material){
  const {geometry,position,normal}=grid(rows,cols)
  position.setUsage(T.DynamicDrawUsage)
  normal.setUsage(T.DynamicDrawUsage)
  geometry.boundingSphere=new T.Sphere(new T.Vector3(0,.9,0),2.3)
  const tube=new T.Mesh(geometry,surface)
  body.add(tube)
  const centers=Array.from({length:rows+1},()=>new T.Vector3())
  const radius=new Float32Array(rows+1)
  // From the nape, sweep behind the neck and coil once round the stump.
  const spine=new T.CatmullRomCurve3([
    [0,.78,0],[.04,.63,-.255],[.30,.60,-.32],[.45,.56,-.11],
    [.35,.558,.19],[.10,.545,.296],[-.24,.53,.27],[-.47,.504,.07],
    [-.49,.46,-.28],[-.18,.412,-.54],[.26,.407,-.53],[.58,.408,-.24],
    [.64,.398,.15],[.47,.392,.46],[.152,.395,.606]
  ].map(p=>new T.Vector3(...p)))
  for(let i=0;i<=coil;i++){
    spine.getPointAt(i/coil,centers[neck+i])
    radius[neck+i]=lerp(.222,.143,i/coil)
  }
  const points=body.geometry.getAttribute('position') as T.BufferAttribute
  const rest=points.array.slice(clothStart*3)
  const hemWeight=new Float32Array(rest.length/3)
  for(let i=0;i<hemWeight.length;i++)hemWeight[i]=1-smoothstep(rest[3*i+1],.67,1.36)
  const tangent=new T.Vector3(),belly=new T.Vector3(),across=new T.Vector3()
  const direction=new T.Vector3(),look=new T.Vector3()
  const up=new T.Vector3(0,1,0),down=new T.Vector3(0,-1,0)
  let reach=0,yaw=0,bearing=0,dip=0,turn=0,lift=0

  function bend(){
    // Parallel transport avoids sudden twists when the tip turns vertical.
    belly.set(.38*look.x,0,1)
    for(let j=0;j<=rows;j++){
      const p=centers[j]
      tangent.subVectors(centers[Math.min(rows,j+1)],centers[Math.max(0,j-1)]).normalize()
      if(j>=neck&&j<=neck+coil){
        belly.lerp(down,smoothstep(j,neck,neck+5))
      }
      // Recover the ventral stripe under the horizontal tip after a tight turn.
      if(j>neck+coil){
        const u=(j-neck-coil)/tail
        belly.lerp(down,.26*smoothstep(u,.4,.76))
      }
      across.crossVectors(belly,tangent).normalize()
      belly.crossVectors(tangent,across)
      for(let i=0;i<=cols;i++){
        const {cos,sin}=rings[i]
        const x=across.x*sin+belly.x*cos,y=across.y*sin+belly.y*cos,z=across.z*sin+belly.z*cos
        const k=j*(cols+1)+i,r=radius[j]
        position.setXYZ(k,p.x+r*x,p.y+r*y,p.z+r*z)
        normal.setXYZ(k,x,y,z)
      }
    }
    position.needsUpdate=normal.needsUpdate=true
  }

  function pose(target:T.Vector3|undefined,dt:number,reset:boolean,time=0){
    const root=body.parent!
    const blend=reset?1:1-Math.exp(-12*dt)
    const self=target===root.position
    if(target){
      direction.subVectors(target,root.position).applyAxisAngle(up,-root.rotation.y)
      const aim=self?-1.2:Math.atan2(direction.x-.12,direction.z-.82)
      bearing=reach?lerp(bearing,aim,blend):aim
      yaw=reach?lerp(yaw,bearing,blend):aim
      dip=lerp(dip,self?1:0,blend)
    }else if(reset)yaw=bearing=dip=0
    reach=reset?Number(!!target):T.MathUtils.clamp(reach+dt*(target?1.95:-1.69),0,1)
    const f=smoothstep(reach,0,1)
    const breath=Math.sin(time*2)
    look.set(0,0,1).applyQuaternion(head.quaternion)
    const lean=.107*look.x+.025*Math.sin(time*1.58)+.04*f*Math.sin(yaw)
    head.position.x=lean
    head.position.z=.05*look.z+.045*f-.024*look.y
    for(let j=0;j<neck;j++){
      const u=1-j/neck
      centers[j].set(lean*smoothstep(u,0,1),lerp(.78,head.position.y,u),
        head.position.z*u+.044*Math.sin(u*Math.PI))
      radius[j]=.222-.028*u+.004*breath
    }
    // Integrate fixed length segments. Pressure travels from the base out,
    // then the final third straightens along the bearing of the chosen seat.
    for(let i=1;i<=tail;i++){
      const u=i/tail,k=neck+coil+i
      const wave=smoothstep(reach,.14*u,.74+.26*u)
      const uncoil=smoothstep(reach,.08*u,.89+.11*u)
      const curl=dip*2.18*smoothstep(u,.42,1)
      const angle=lerp(-1.28-2.32*u,yaw+curl,smoothstep(u,0,.395)*uncoil)
      const arc=.33*Math.sin(Math.PI*wave)*smoothstep(u,0,.43)
      const pitch=arc+lerp(.024+.148*u+.044*u*u*Math.sin(time*1.82-u*3),.12+1.22*Math.sin(Math.PI*Math.min(1,u*1.42))**2
        -dip*1.15*smoothstep(u,.56,.94)+.023*Math.sin(time*2.5-u*2),wave)
      centers[k].copy(centers[k-1]).addScaledVector(
        tangent.set(Math.sin(angle)*Math.cos(pitch),Math.sin(pitch),Math.cos(angle)*Math.cos(pitch)),1.635/tail)
      radius[k]=.143*(1-u**1.46)**.7
    }
    bend()
    // The clasp follows the chest. The free corners trail the turn and lift.
    turn=lerp(turn,lean,blend)
    lift=lerp(lift,f*Math.sin(yaw),blend)
    for(let k=0;k<rest.length;k+=3){
      const x=rest[k],y=rest[k+1],z=rest[k+2]
      const hem=hemWeight[k/3]
      const flutter=hem*(.024*Math.sin(time*2.3+x*4+z*3)+.4*(lean-turn))
      const raise=.19*Math.max(0,x*lift)*hem
      points.setXYZ(clothStart+k/3,x+lerp(turn,lean,1-hem)*.68+flutter,
        y+.009*breath+raise+flutter*.64,z+.033*f+flutter-.6*raise)
    }
    points.clearUpdateRanges()
    points.addUpdateRange(clothStart*3,rest.length)
    points.needsUpdate=true
  }
  pose(undefined,0,true)
  return {pose,parts:[tube]}
}
