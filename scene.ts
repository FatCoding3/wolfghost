import {snakeBody,snakeHead,snakeSurface} from './snake'
import {wolfMask} from './wolfMask'
import {animateSpirit} from './spiritMotion'
import {statusIconUrl} from './statusIcons'
import {nightBadges,outcomes,type NightEvent} from './nightEvents'
import {winterSky} from './winter'
import {createSightCheck} from './sight'
import {bearing,headYaw,Motion,nextSeat,selectable,type Gesture} from './controls'
import {cameraBack,defaults,type Settings} from './settings'
import {translate} from './i18n'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {colors,defaultProfile,type Animal,type Profile} from './profiles'
import {seats,spare,type View} from './match'

const tau=Math.PI*2
export const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
const clamp=(a:number,max:number)=>Math.max(-max,Math.min(max,a))
const material=new T.MeshStandardMaterial({vertexColors:true,flatShading:true})
const skin=new T.MeshStandardMaterial({vertexColors:true,roughness:.84})
const faded=skin.clone()
faded.transparent=true
faded.opacity=.3
faded.depthWrite=false
// One repeatable, mipmapped tile shared by all avatars. Short tapered strokes
// stay fixed to each moving part, and fade into the base colour at a distance.
let fibreMap:T.CanvasTexture|undefined
function fibres(){
  if(fibreMap)return fibreMap
  const canvas=document.createElement('canvas')
  const size=canvas.width=canvas.height=256
  const ctx=canvas.getContext('2d')!
  let seed=723
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  ctx.fillStyle='#808080'
  ctx.fillRect(0,0,size,size)
  for(let i=0;i<8500;i++){
    const x=random()*size,y=random()*size
    const length=5+random()*15,width=.8+random()*2.5
    const lean=(random()-.5)*6+3*Math.sin(x*tau/size*3+y*tau/size)
    ctx.fillStyle=random()<.5?'#ffffff88':'#00000088'
    for(const dx of [0,x<8?size:-size])for(const dy of [0,-size]){
      const a=x+dx,b=y+dy
      if(a< -8||a>size+8||b< -length)continue
      ctx.beginPath()
      ctx.moveTo(a,b)
      ctx.quadraticCurveTo(a+lean*.25-width,b+length*.4,a+lean,b+length)
      ctx.quadraticCurveTo(a+lean*.25+width,b+length*.4,a,b)
      ctx.fill()
    }
  }
  fibreMap=new T.CanvasTexture(canvas)
  fibreMap.wrapS=fibreMap.wrapT=T.RepeatWrapping
  return fibreMap
}
const plumage=(a:Animal)=>a==='Duck'||a==='Chicken'||a==='Penguin'||a==='Owl'
type Limbed=Exclude<Animal,'Snake'>
const hasCoat=(a:Animal):a is Exclude<Animal,'Snake'|'Frog'|'Elephant'|'Pig'>=>a!=='Snake'&&a!=='Frog'&&a!=='Elephant'&&a!=='Pig'
const fluffy=new T.MeshStandardMaterial({vertexColors:true,roughness:.96})
const fluffyFaded=fluffy.clone()
fluffyFaded.transparent=true
fluffyFaded.opacity=faded.opacity
fluffyFaded.depthWrite=false
for(const surface of [fluffy,fluffyFaded]){
  surface.onBeforeCompile=shader=>{
    shader.uniforms.fibres={value:fibres()}
    shader.uniforms.penguinCream={value:new T.Color(0xfff1d6)}
    const varyings='varying vec4 vCoat; varying vec3 vAxis;\n'
    shader.vertexShader=varyings+'attribute float coatWeight;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       vCoat=vec4(position,coatWeight);
       vAxis=normal;`)
    shader.fragmentShader=varyings+'uniform sampler2D fibres; uniform vec3 penguinCream;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
       if(vCoat.w>0.0){
         float weight=vCoat.w;
         // The penguin cap uses the reserved maximum coat weight.
         if(weight>0.99){
           weight=112.0/255.0;
           vec2 xy=vec2(abs(vCoat.x),vCoat.y);
           float cheek=length((xy-vec2(.249,-.096))/vec2(.223,.33));
           float chin=length((xy-vec2(0.,-.262))/vec2(.432,.197));
           float overlap=max(.18-abs(cheek-chin),0.);
           float edge=min(cheek,chin)-overlap*overlap/(4.*.18);
           float feather=max(.085,fwidth(edge));
           float mask=1.-smoothstep(1.-feather,1.+feather,edge);
           if(vCoat.z>.108) diffuseColor.rgb=mix(diffuseColor.rgb,penguinCream,mask);
         }
         vec3 p=vCoat.xyz*1.45;
         vec3 w=vAxis*vAxis;
         w*=w;
         w/=max(dot(w,vec3(1.0)),0.001);
         vec3 strokes=vec3(texture2D(fibres,p.zy).r,texture2D(fibres,p.xz).r,texture2D(fibres,p.xy).r);
         float grain=dot(strokes,w)-0.5;
         diffuseColor.rgb*=1.0+weight*grain;
       }`)
  }
}
const kitten=(animal:Animal)=>animal==='WhiteCat'||animal==='GrayCat'
const cartoon=(animal:Animal)=>animal==='Duck'||animal==='Fox'||animal==='Tiger'||kitten(animal)
const silhouette=new T.MeshBasicMaterial({color:0x020309,fog:false})
const silhouetteFaded=silhouette.clone()
silhouetteFaded.transparent=true
silhouetteFaded.opacity=faded.opacity
silhouetteFaded.depthWrite=false
// Mix after fog so the last frame matches the unlit night silhouette exactly.
const darkness={value:0}
function twilightSurface(base:T.MeshStandardMaterial){
  const surface=base.clone()
  surface.customProgramCacheKey=()=>base.customProgramCacheKey()+'-twilight'
  surface.onBeforeCompile=(shader,renderer)=>{
    base.onBeforeCompile(shader,renderer)
    shader.uniforms.darkness=darkness
    shader.fragmentShader='uniform float darkness;\n'+shader.fragmentShader.replace(
      '#include <fog_fragment>',
      `#include <fog_fragment>
       gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(2.,3.,9.)/255.,darkness);`)
  }
  return surface
}
const twilightSkin=twilightSurface(skin),twilightFaded=twilightSurface(faded)
const twilightFur=twilightSurface(fluffy),twilightFurFaded=twilightSurface(fluffyFaded)
// Draw the nearest surface once so the hood, mask and eyes don't stack opacity.
const depthOnly=material.clone()
depthOnly.transparent=true
depthOnly.colorWrite=false
const unlit=new T.MeshBasicMaterial({vertexColors:true})
// Bake colored primitives into one mesh per moving part.
class Model {
  fabric=false
  constructor(readonly animal?:Animal){}
  parts:T.BufferGeometry[]=[]
  add(geometry:T.BufferGeometry,color:number,x:number,y:number,z:number,w:number,h:number,d:number,rz=0,ry=0,rx=0){
    const g=geometry.index?geometry.toNonIndexed():geometry
    g.scale(w,h,d).rotateZ(rz).rotateY(ry).rotateX(rx).translate(x,y,z)
    const count=g.attributes.position.count
    if(!g.hasAttribute('color')){
      const c=new T.Color(color),arr=new Float32Array(count*3)
      for(let i=0;i<arr.length;i+=3)c.toArray(arr,i)
      g.setAttribute('color',new T.BufferAttribute(arr,3))
    }
    g.deleteAttribute('uv')
    if(this.animal&&hasCoat(this.animal)){
      const a=this.animal
      const hair=!this.fabric&&(color===builds[a].fur||furColors.has(color))
      const strength=hair?(plumage(a)?112:166):0
      g.setAttribute('coatWeight',new T.BufferAttribute(new Uint8Array(count).fill(strength),1,true))
    }
    this.parts.push(g)
  }
  mesh(parent:T.Object3D,mat:T.Material=material){
    const mesh=new T.Mesh(mergeGeometries(this.parts),mat)
    parent.add(mesh);this.parts=[];return mesh
  }
}
const ball=()=>new T.IcosahedronGeometry(1,1)
function avatarOval(animal:Animal,radius:number){
  if(kitten(animal)||animal==='Hippo'&&radius>.1)return new T.IcosahedronGeometry(1,2)
  if(hasCoat(animal)||radius<=.18)return ball()
  return new T.IcosahedronGeometry(1,radius>.4?4:radius>.32?3:2)
}
const cone=(n=7)=>new T.ConeGeometry(1,1,n)
const cylinder=(r=1,n=8)=>new T.CylinderGeometry(r,1,1,n)
const box=()=>new T.BoxGeometry()
// Shared rest shape for the spirits. The lower edge flares into six wisps.
function spiritModel(){
  const m=new Model()
  const veil=new T.SphereGeometry(1,24,10)
  const pos=veil.attributes.position
  for(let k=0;k<pos.count;k++){
    const y=pos.getY(k),a=Math.atan2(pos.getZ(k),pos.getX(k))
    if(y<0&&y>-.99){
      const radius=.5+.07*y+.1*y*y
      pos.setXYZ(k,radius*Math.cos(a),y*(1.04+.16*Math.cos(a*6)*y*y),radius*Math.sin(a))
    }else if(y<=-.99)pos.setXYZ(k,0,-.78,0)
    else pos.setXYZ(k,pos.getX(k)*.5,y*.49,pos.getZ(k)*.5)
  }
  veil.computeVertexNormals()
  m.add(veil,0xd3fbff,0,0,0,1,1,1)
  const cloth=m.parts[0].attributes
  const tint=new T.Color()
  for(let k=0;k<cloth.position.count;k++){
    const y=cloth.position.getY(k)
    tint.setHex(y<-.8?0x6ba7ee:y<-.4?0x89dcee:0xd3fbff)
    cloth.color.setXYZ(k,tint.r,tint.g,tint.b)
  }
  for(const side of [-1,1]){
    m.add(cone(5),0xacf2ff,side*.29,.38,0,.16,.46,.16,-side*.38)
    m.add(ball(),0x223050,side*.18,.025,.46,.085,.137,.045,0,side*.36)
    m.add(ball(),0xeaffff,side*.17,.074,.506,.024,.033,.018)
    m.add(ball(),0xabf5ff,side*.53,-.39,.18,.116,.205,.16,side*.6)
  }
  m.add(ball(),0x364368,0,-.16,.493,.05,.066,.024)
  m.add(new T.OctahedronGeometry(),0xffd18b,0,-.45,.5,.08,.116,.045)
  return mergeGeometries(m.parts)
}
const spiritMaterial=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.74,depthWrite:false})
const spiritFaded=spiritMaterial.clone()
spiritFaded.opacity=faded.opacity
const forward=new T.Vector3(0,0,1),up=new T.Vector3(0,1,0)
const dark=0x282234,ivory=0xffefcf,gold=0xffaa38
// Secondary fur and feather colours. Bare skin, eyes, beaks and claws stay plain.
const slate=0x858696
const furColors=new Set([slate,ivory,dark,0xfff1d6,0xfff9ec,0x985536,0x814124,0xa2582e,
  0x482638,0x271d2c,0x524d76,0x586076,0x60677c,0x50486d,0xe9dfce,0xf6eddd,
  0xee4e28,0xeac7a4,0x603730,0xce8851,0xb2a8ac,0xad6d45,0xd39da9])
// Shoulder span, forelimb width and relaxed direction vary with the animal.
const kittenBuild={fur:0xffeee5,span:.414,width:.146,spread:-.324,reach:.734}
const builds={
  Fox:     {fur:0xe77532,span:.38,width:.128,spread:-.2,reach:.68},
  Rabbit:  {fur:0xfff3ec,span:.34,width:.125,spread:-.34,reach:.64},
  Panda:   {fur:dark,span:.46,width:.192,spread:-.29,reach:.66},
  Tiger:   {fur:0xf59032,span:.43,width:.163,spread:-.16,reach:.72},
  Owl:     {fur:0x905333,span:.43,width:.21,spread:.2,reach:.24},
  Deer:    {fur:0xc7814c,span:.29,width:.094,spread:-.08,reach:.64},
  WhiteCat:kittenBuild,
  GrayCat: kittenBuild,
  Cat:     {fur:0x8986ad,span:.34,width:.117,spread:-.17,reach:.66},
  Koala:   {fur:0x9faebe,span:.42,width:.166,spread:-.48,reach:.68},
  Frog:    {fur:0x82c94d,span:.31,width:.084,spread:-.09,reach:.82},
  Penguin: {fur:0x363344,span:.47,width:.17,spread:-.155,reach:.405},
  Dog:     {fur:0xd8954a,span:.403,width:.147,spread:-.155,reach:.7},
  Mouse:   {fur:0x9891a2,span:.29,width:.089,spread:-.35,reach:.68},
  Duck:    {fur:0xfff9ed,span:.446,width:.143,spread:0,reach:-1},
  Chicken: {fur:0xd43821,span:.4,width:.18,spread:.28,reach:.29},
  Hippo:   {fur:0xaba0bf,span:.483,width:.15,spread:-.11,reach:.67},
  Elephant:{fur:0x879dbb,span:.465,width:.165,spread:-.12,reach:.69},
  Pig:     {fur:0xffb0af,span:.42,width:.141,spread:-.09,reach:.65}
}
function forelimb(m:Model,animal:Limbed,side:number){
  const {fur,width:w}=builds[animal]
  const oval=(c:number,x:number,y:number,z:number,a:number,b:number,d:number,ry=0)=>
    m.add(ball(),c,x*side,y,z,a,b,d,0,ry*side)
  if(animal==='Duck'){
    // Local +Z runs from the shoulder to the wing tip. Stagger the
    // flight feathers so the folded wing has a scalloped lower edge.
    oval(0xe9dfce,0,.054,.534,.107,.103,.342)
    oval(0xf6eddd,0,-.034,.455,.126,.126,.307)
    oval(fur,0,-.119,.355,.145,.121,.258)
    m.add(new T.IcosahedronGeometry(1,2),fur,0,-.012,.193,.177,.235,.373)
    return
  }
  if(animal==='Chicken'){
    const shade=0xeac7a4
    oval(shade,0,0,.357,.189,.129,.389)
    for(let j=-1;j<=1;j++)oval(fur,j*.103,.055,.467,.087,.096,.304-j*.042,j*.15)
    oval(fur,0,.068,.219,.192,.112,.232)
    return
  }
  if(animal==='Owl'){
    for(let j=-1;j<=1;j++){
      oval(0x603730,j*.123,0,.51,.104,.082,.365-Math.abs(j)*.06,j*.15)
      oval(0xce8851,j*.108,.055,.33,.111,.08,.242,j*.15)
      oval(ivory,j*.108,.13,.38,.046,.018,.071)
    }
    oval(fur,0,0,.173,.237,.15,.29)
    return
  }
  if(animal==='Penguin'){
    // Bow the flipper over the belly and taper the rounded tip along local +Z.
    const wing=new T.SphereGeometry(1,20,16).rotateX(Math.PI/2)
    const pos=wing.attributes.position
    for(let i=0;i<pos.count;i++){
      const z=pos.getZ(i)
      pos.setX(i,pos.getX(i)*(1-.18*z))
      pos.setY(i,pos.getY(i)+.42*(1-z*z))
    }
    wing.computeVertexNormals()
    m.add(wing,0xb2a8ac,0,0,.305,w,.116,.365)
    return
  }
  if(kitten(animal)){
    oval(animal==='GrayCat'?slate:fur,0,0,.26,.16,.16,.34)
    m.add(new T.IcosahedronGeometry(1,3),fur,0,.013,.625,.15,.13,.15)
    for(const j of [-1,0,1])oval(fur,.082*j,.024,.743-.013*j*j,.051,.069,.063)
    return
  }
  oval(fur,-w*.22,0,.112,w,w,.229)
  oval(fur,0,0,.411,w,w,.301)
  if(animal==='Hippo'){
    oval(fur,0,0,.584,.156,.15,.194)
  }else if(animal==='Elephant'){
    oval(fur,0,0,.577,.174,.168,.237)
    for(const j of [-1,0,1])oval(0xe1d4ca,j*.084,.069,.751,.049,.07,.049)
  }else if(animal==='Mouse'){
    oval(0xf5a5a8,0,.019,.658,.101,.086,.146)
  }else if(animal==='Frog'){
    for(let j=-1;j<=1;j++){
      oval(fur,j*.081,.022,.7,.037,.04,.14,j*.4)
      oval(0xe2ee75,j*.128,.024,.814,.051,.052,.052)
    }
  }else if(animal==='Deer'||animal==='Pig'){
    for(const j of [-1,1])oval(dark,j*w*.46,.007,.696,w*.54,w,.137,j*.09)
  }else{
    if(animal==='Tiger'||animal==='Cat'){
      for(const z of [.34,.48])oval(animal==='Tiger'?dark:0x524d76,0,0,z,w*1.055,w*1.055,.042)
    }
    const paw=animal==='Fox'?dark:animal==='Koala'?0x586076:animal==='Panda'?dark:ivory
    oval(paw,0,.016,.65,w*1.06,w*.96,.157)
    for(let j=-1;j<=1;j++)oval(paw,w*.59*j,.04,.739,w*.44,w*.65,.079)
    if(animal==='Koala')for(let j=-1;j<=1;j++)oval(dark,.085*j,.07,.808,.029,.032,.065)
  }
}
// Bend the lower forelimb toward the lap, unfolding around a fixed elbow.
// The sleeve, paws and pads share a mesh and the same bend weights.
function elbowMotion(arm:T.Mesh,finger?:T.Mesh){
  const pos=arm.geometry.getAttribute('position') as T.BufferAttribute
  const straight=pos.array as Float32Array
  const rest=straight.slice()
  const bend=.426,c=Math.cos(bend),s=Math.sin(bend)
  for(let i=0;i<rest.length;i+=3){
    const y=rest[i+1],z=rest[i+2]-.324
    const w=T.MathUtils.smoothstep(z,-.084,.108)
    rest[i+1]+=w*((c-1)*y+s*z)
    rest[i+2]+=w*((c-1)*z-s*y)
  }
  const extended=straight.slice()
  straight.set(rest)
  return (f:number)=>{
    for(let i=1;i<rest.length;i+=3){
      straight[i]=rest[i]+(extended[i]-rest[i])*f
      straight[i+1]=rest[i+1]+(extended[i+1]-rest[i+1])*f
    }
    if(finger){
      const flex=bend*(1-f)
      finger.position.set(0,.056+.415*Math.sin(flex),.324+.415*Math.cos(flex))
      finger.rotation.x=-flex
    }
    pos.needsUpdate=true
  }
}
function makeArms(body:T.Mesh,animal:Limbed,liftCape:ReturnType<typeof capeMotion>){
  const {span,spread,reach}=builds[animal]
  const duck=animal==='Duck'
  const bird=plumage(animal)
  const arms=[-1,1].map(side=>{
    const m=new Model(animal)
    forelimb(m,animal,side)
    const arm=m.mesh(body)
    // Keep the pivot in the breast, above the mass of the folded wing.
    if(duck)arm.geometry.translate(0,-.106,.057)
    if(kitten(animal))arm.position.set(side*.378,1.155,.026)
    else if(animal==='Penguin')arm.position.set(side*(span-.036),1.065,.245)
    else arm.position.set(side*(duck?span:span-.036),duck?1.091:bird?1.119:1.15,duck?.298:bird?.078:.034)
    if(duck)arm.rotation.set(.245,side*3.124,0,'YXZ')
    else arm.quaternion.setFromUnitVectors(forward,new T.Vector3(side*spread,-.76,reach).normalize())
    const rest=arm.quaternion.clone()
    // Wings and cloven hooves point with their own tips.
    const digit=!['Owl','Penguin','Pig','Deer','Frog','Duck','Chicken','Elephant','Hippo'].includes(animal)
    const tip=kitten(animal)?kittenBuild.fur:animal==='Mouse'?0xf5a5a8:animal==='Fox'||animal==='Panda'?dark:animal==='Koala'?0x586076:ivory
    let finger:T.Mesh|undefined
    if(digit){
      m.add(ball(),tip,0,0,.085,.058,.058,.125)
      finger=m.mesh(arm)
      finger.position.set(0,.047,.739)
      finger.visible=false
    }
    const extend=bird?undefined:elbowMotion(arm,finger)
    return {side,arm,finger,rest,extend,reach:0,drape:0,aim:new T.Quaternion(),yaw:0}
  })
  const direction=new T.Vector3(),rotation=new T.Quaternion()
  function pose(target:T.Vector3|undefined,dt:number,reset:boolean){
    if(target)direction.copy(target).sub(body.parent!.position).applyAxisAngle(up,-body.parent!.rotation.y)
    const self=target===body.parent!.position
    const sideToUse=direction.x>=0?1:-1
    for(const joint of arms){
      const {arm,finger,side}=joint
      const pointing=target&&sideToUse===side
      if(!pointing&&!joint.reach&&!joint.drape)continue
      const blend=reset?1:1-Math.exp(-18*dt)
      const previous=joint.reach
      const step=reset?1:dt/(pointing?.32:.39)
      joint.reach=pointing?Math.min(1,previous+step):Math.max(0,previous-step)
      const f=T.MathUtils.smoothstep(joint.reach,0,1)
      // Fabric starts rising under pressure and settles after the arm.
      const lift=f*(1.55-.55*f)
      joint.drape=reset||lift>=joint.drape?lift:lift+(joint.drape-lift)*Math.exp(-14*dt)
      if(joint.drape<.002)joint.drape=0
      if(pointing){
        if(self)direction.set(.12,-1,.52)
        else direction.sub(arm.position)
        const turn=previous?blend:1
        if(duck){
          const yaw=Math.atan2(side*direction.x,direction.z)
          joint.yaw+=(yaw-joint.yaw)*turn
        }else{
          if(!self)direction.y=.089*Math.hypot(direction.x,direction.z)
          rotation.setFromUnitVectors(forward,direction.normalize())
          joint.aim.slerp(rotation,turn)
        }
      }
      if(duck){
        // Unfold laterally before raising the tip, then reverse the arc.
        arm.rotation.set(.245+(self?.84:-.397)*f+.095*Math.sin(Math.PI*f),side*(3.124+(joint.yaw-3.124)*f),0,'YXZ')
      }else{
        arm.quaternion.slerpQuaternions(joint.rest,joint.aim,f)
      }
      if(previous!==joint.reach)joint.extend?.(f)
      if(finger){
        finger.visible=f>.48
        finger.scale.z=T.MathUtils.smoothstep(f,.48,1)
      }
    }
    liftCape(arms[0],arms[1])
  }
  return {pose,parts:arms.flatMap(({arm,finger})=>finger?[arm,finger]:[arm])}
}
function duckFace(m:Model){
  const round=()=>new T.IcosahedronGeometry(1,4)
  m.add(round(),builds.Duck.fur,0,.111,.135,.531,.513,.52)
  for(const side of [-1,1]){
    m.add(ball(),0x30232a,side*.29,.083,.558,.078,.083,.055,0,side*.5)
    m.add(ball(),0xfff7dd,side*.29-.012,.11,.605,.021,.022,.011)
  }
  // Keep the bill broad at its base and curve the tip up in profile.
  const bill=round(),p=bill.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const w=1-.12*z,h=1-.34*z
    p.setXYZ(i,x*w,y*h+.4*z*z+.18*z,z)
    // Transform the smooth sphere normals with the curved bill.
    const n=new T.Vector3(x/w,y/h,z+.12*x*x/w+(.34*y-.8*z-.18)*y/h).normalize()
    bill.attributes.normal.setXYZ(i,n.x,n.y,n.z)
  }
  m.add(bill,0xff9224,0,-.004,.709,.205,.108,.267)
  for(const side of [-1,1])m.add(ball(),0xb86020,side*.078,.096,.735,.014,.009,.022)
}
// Tapered markings follow the front ellipsoid instead of protruding like spikes.
function tigerStripe(m:Model,x:number,y:number,w:number,h:number,angle:number){
  const g=new T.OctahedronGeometry(1,1)
  const p=g.attributes.position,n=g.attributes.normal
  const c=Math.cos(angle),s=Math.sin(angle)
  for(let i=0;i<p.count;i++){
    const u=p.getX(i)*w,v=p.getY(i)*h
    const a=x+c*u-s*v,b=y+s*u+c*v
    const z=.33*Math.sqrt(Math.max(0,1-(a/.5)**2-(b/.46)**2))
    p.setXYZ(i,a,b,.344+z+.019*p.getZ(i))
    n.setXYZ(i,a/.5**2,b/.46**2,z/.33**2)
  }
  g.normalizeNormals()
  m.add(g,0x271d2c,0,0,0,1,1,1)
}
function hippoFace(m:Model){
  const fur=builds.Hippo.fur
  const oval=(color:number,x:number,y:number,z:number,w:number,h:number,d:number,rz=0)=>
    m.add(new T.SphereGeometry(1,16,12),color,x,y,z,w,h,d,rz)
  m.add(new T.SphereGeometry(1,32,20),fur,0,.02,.124,.548,.486,.493)
  m.add(new T.SphereGeometry(1,32,20),0xd39da9,0,-.153,.514,.464,.291,.286)
  for(const side of [-1,1]){
    oval(fur,side*.368,.434,.154,.116,.117,.091)
    oval(0xf6a397,side*.368,.434,.224,.068,.069,.031)
    oval(0x241b26,side*.305,.125,.524,.067,.068,.061)
    oval(0xfff8e2,side*.305-.014,.149,.58,.016,.016,.01)
    oval(0xe8acaf,side*.199,.005,.72,.067,.056,.036)
    oval(0x764550,side*.199,.006,.749,.041,.032,.015)
    oval(0xffedcc,side*.18,-.291,.749,.041,.051,.029,side*.19)
  }
  // Follow the surface of the muzzle so the smile wraps around both cheeks.
  const smile=new T.CatmullRomCurve3(Array.from({length:17},(_,i)=>{
    const t=(i-8)/8,x=.276*t,y=-.268+.059*t*t+.03*t**6
    const z=.514+.286*Math.sqrt(1-(x/.464)**2-((y+.153)/.291)**2)
    return new T.Vector3(x,y,z)
  }))
  m.add(new T.TubeGeometry(smile,24,.009,6,false),0x603948,0,0,0,1,1,1)
}
function penguinFace(m:Model){
  // Mark just the skull for per-pixel cheek shading, leaving eyes and beak plain.
  m.add(new T.SphereGeometry(1,80,48),builds.Penguin.fur,0,0,.108,.577,.524,.536)
  m.parts[0].attributes.coatWeight.array.fill(255)
  for(const side of [-1,1]){
    m.add(new T.SphereGeometry(1,16,12),0x211b29,side*.232,-.045,.602,.057,.069,.045,0,side*.37)
    m.add(ball(),0xfff9ed,side*.246-.012,-.023,.643+side*.004,.015,.016,.009)
  }
  m.add(ball(),0x302733,0,-.15,.67,.105,.05,.107)
  m.add(new T.IcosahedronGeometry(1,2),0x50414a,0,-.114,.675,.134,.066,.117)
}
// Round the tip while keeping the pink inset parallel to the outer ear.
function kittenEar(){
  const ear=new T.IcosahedronGeometry(1,4)
  const p=ear.attributes.position
  for(let i=0;i<p.count;i++){
    const y=p.getY(i)
    p.setX(i,p.getX(i)*(1-.54*y))
    p.setZ(i,p.getZ(i)*(1-.4*y))
  }
  return ear
}
// Bake the bicolor markings into the moving mesh, in its local coordinates.
function grayMarkings(g:T.BufferGeometry,amount:(x:number,y:number,z:number,i:number)=>number){
  const p=g.attributes.position,colors=new Float32Array(p.count*3)
  const white=new T.Color(kittenBuild.fur),gray=new T.Color(slate),tint=new T.Color()
  for(let i=0;i<p.count;i++){
    tint.lerpColors(white,gray,amount(p.getX(i),p.getY(i),p.getZ(i),i)).toArray(colors,i*3)
  }
  g.setAttribute('color',new T.BufferAttribute(colors,3))
}
function animalFace(m:Model,animal:Limbed){
  if(animal==='Penguin')return penguinFace(m)
  if(animal==='Hippo')return hippoFace(m)
  if(animal==='Duck')return duckFace(m)
  const ink=0x221c30,cream=0xfff1d6,pink=0xf18b95
  const fur=animal==='Panda'?0xfff9ec:animal==='Owl'?0x985536:builds[animal].fur
  const oval=(c:number,x:number,y:number,w:number,h:number,z=.6,d=.08,r=0)=>
    m.add(avatarOval(animal,Math.max(w,h)),c,x,y,z,w,h,d,r)
  const gem=(c:number,x:number,y:number,w:number,h:number,z:number,d:number,r=0)=>
    m.add(new T.OctahedronGeometry(),c,x,y,z,w,h,d,r)
  if(kitten(animal)){
    // A broad jaw and narrower forehead give the kitten its rounded cheeks.
    const skull=new T.IcosahedronGeometry(1,animal==='GrayCat'?10:3)
    const p=skull.attributes.position
    for(let i=0;i<p.count;i++){
      const y=p.getY(i)
      p.setX(i,p.getX(i)*(1-.204*y+.104*y*y))
      p.setY(i,y*(1+.094*(1-y*y)))
    }
    // Fade out facet shading towards the chin without changing its silhouette.
    const smooth=skull.attributes.normal.clone()
    skull.computeVertexNormals()
    const normals=skull.attributes.normal
    const n=new T.Vector3(),radial=new T.Vector3()
    for(let i=0;i<normals.count;i++){
      const chin=T.MathUtils.smoothstep(-p.getY(i),.08,.42)
      n.fromBufferAttribute(normals,i)
      n.lerp(radial.fromBufferAttribute(smooth,i),.62+.38*chin).normalize()
      normals.setXYZ(i,n.x,n.y,n.z)
    }
    if(animal==='GrayCat')grayMarkings(skull,(x,y,z)=>{
      // Narrow white blaze widening into the cheeks, with a solid gray nape.
      const edge=.72-2.23*Math.abs(x)+1.12*x*x
      return T.MathUtils.smoothstep(Math.max(y-edge,.16-z),-.085,.085)
    })
    m.add(skull,fur,0,-.024,.145,.596,.471,.522)
  }else if(cartoon(animal)){
    const fox=animal==='Fox'
    m.add(new T.IcosahedronGeometry(1,3),fur,0,0,.076,.517,.518,.49)
    m.add(new T.IcosahedronGeometry(1,3),fur,0,0,.34,fox?.466:.5,.46,.33)
  }else{
    oval(fur,0,0,.517,.518,.076,.49)
    oval(fur,0,0,.48,.46,.34,.33)
  }
  for(const s of [-1,1]){
    const ear=(c:number,x:number,y:number,w:number,h:number,r=0)=>oval(c,x*s,y,w,h,.24,.14,-s*r)
    if(animal==='Dog'){
      oval(0x814124,s*.462,.067,.162,.324,.228,.165,s*.264)
      if(s===1)oval(0xa2582e,.223,.099,.164,.199,.579,.089,-.32)
      oval(cream,s*.093,-.137,.152,.132,.656,.129)
    }else if(animal==='Mouse'){
      ear(fur,.404,.343,.263,.267)
      oval(0xf5a5a8,s*.411,.351,.19,.187,.357,.065)
      for(const k of [-1,1])oval(ink,s*.32,-.124+k*.04,.159,.009,.631,.011,s*k*.16)
      m.add(box(),0xfffcf3,s*.043,-.247,.683,.076,.128,.053)
    }else if(animal==='Chicken'){
      oval(0xa51125,s*.06,-.239,.066,.109,.649,.065,-s*.22)
    }else if(animal==='Elephant'){
      oval(fur,s*.523,.015,.299,.374,.126,.164,-s*.19)
      oval(0xe5a3a3,s*.564,.01,.198,.259,.241,.091,-s*.19)
      m.add(cone(6),ivory,s*.162,-.217,.633,.061,.249,.069,Math.PI+s*.22)
    }else if(animal==='Fox'){
      m.add(cone(12),fur,s*.326,.421,.172,.239,.596,.167,-s*.39)
      m.add(cone(12),0x482638,s*.408,.621,.172,.069,.172,.05,-s*.39)
      m.add(cone(10),0xffbc99,s*.338,.435,.283,.139,.372,.082,-s*.39)
      oval(cream,s*.228,-.174,.273,.14,.503,.131,s*.32)
      m.add(cone(10),cream,s*.414,-.116,.419,.128,.34,.127,-s*1.15)
    }else if(animal==='Rabbit'){
      ear(fur,.21,.49,.14,.35,.22)
      oval(pink,s*.22,.52,.074,.25,.364,.034,-s*.22)
    }else if(animal==='Panda'){
      ear(ink,.35,.365,.176,.176)
      oval(ink,s*.202,.05,.15,.195,.602,.086,s*.57)
    }else if(animal==='Tiger'){
      ear(fur,.34,.35,.158,.173)
      oval(ink,s*.34,.37,.094,.097,.368,.04)
      tigerStripe(m,s*.366,-.059,.104,.04,s*.32)
      tigerStripe(m,s*.345,-.148,.084,.031,s*.27)
      tigerStripe(m,s*.147,.317,.043,.095,s*.32)
    }else if(animal==='Owl'){
      m.add(cone(4),fur,s*.29,.34,.24,.16,.47,.13,-s*.61)
      oval(cream,s*.195,.036,.233,.25,.578,.093)
      oval(0xffad36,s*.195,.05,.161,.163,.663,.044)
    }else if(animal==='Deer'){
      ear(fur,.39,.21,.109,.21,1.02)
      oval(cream,s*.405,.225,.056,.136,.36,.046,-s*1.02)
      oval(0x75412a,s*.245,.48,.054,.26,.16,.065,-s*.29)
      oval(0x75412a,s*.336,.524,.042,.121,.16,.053,-s*.97)
      for(let j=0;j<2;j++)oval(cream,s*(.29+j*.054),-.105+j*.055,.026,.026,.61,.026)
    }else if(kitten(animal)){
      m.add(kittenEar(),animal==='GrayCat'?slate:fur,s*.372,.368,.106,.181,.298,.124,-s*.41)
      m.add(kittenEar(),0xf2909c,s*.39,.373,.19,.127,.236,.065,-s*.41)
      for(const [x,y] of [[.536,-.062],[.512,-.169]]){
        m.add(tuft(0),fur,s*x,y,.218,.079,.126,.096,-s*1.76)
      }
    }else if(animal==='Cat'){
      m.add(cone(4),fur,s*.29,.338,.234,.205,.54,.164,-s*.34)
      m.add(cone(4),pink,s*.3,.392,.326,.121,.303,.082,-s*.34)
      for(const k of [-1,1])oval(cream,s*.336,-.135+k*.045,.163,.013,.637,.015,s*k*.16)
    }else if(animal==='Koala'){
      ear(fur,.46,.225,.239,.241)
      oval(0xffcabe,s*.46,.23,.153,.16,.36,.064)
    }else if(animal==='Frog'){
      oval(fur,s*.236,.298,.198,.207,.397,.15)
      oval(cream,s*.236,.311,.145,.144,.532,.055)
      oval(pink,s*.316,.006,.072,.04,.595,.022)
      oval(0x366239,s*.057,.04,.018,.025,.677,.014)
    }else if(animal==='Pig'){
      ear(pink,.353,.29,.129,.217,.79)
      oval(0xbc576b,s*.374,.314,.07,.119,.358,.046,-s*.79)
    }
    const frog=animal==='Frog',owl=animal==='Owl'
    const x=s*(frog?.236:kitten(animal)?.235:.196),y=frog?.31:kitten(animal)?-.034:.057,z=frog?.59:owl?.712:.689
    const size=owl?.114:.069
    if(cartoon(animal)){
      const fox=animal==='Fox'
      m.add(new T.IcosahedronGeometry(1,2),ink,x,y,.64,fox?.064:size,fox?.078:size*1.21,.05,fox?-s*.32:0,s*.31)
      oval(0xffffff,x-.011,y+.026,.021,.023,.685,.012)
      continue
    }
    oval(ink,x,y,size,size*1.21,z,.045)
    oval(0xffffff,x-.017,y+.032,.021,.025,z+.043,.012)
  }
  if(animal==='Dog'){
    oval(0xee8288,0,-.253,.082,.115,.696,.055)
    oval(ink,0,-.074,.104,.074,.783,.061)
    oval(0xfff4de,-.026,-.05,.027,.012,.841,.008)
  }else if(animal==='Chicken'){
    for(const j of [-1,0,1])oval(0xa51125,j*.129,.494,.099,j===0?.204:.147,.202,.085,-j*.39)
    gem(0xff9925,0,-.092,.163,.109,.706,.146)
  }else if(animal==='Elephant'){
    const trunk=new T.CatmullRomCurve3([
      new T.Vector3(0,.014,.594),new T.Vector3(0,-.179,.74),
      new T.Vector3(.032,-.393,.791),new T.Vector3(.157,-.48,.819),new T.Vector3(.262,-.39,.863)])
    m.add(new T.TubeGeometry(trunk,15,.104,9,false),fur,0,0,0,1,1,1)
    oval(fur,.262,-.39,.109,.097,.863,.103)
    for(const s of [-1,1])oval(0x475571,.27+s*.034,-.356,.021,.023,.954,.013)
  }else if(animal==='Fox'){
    oval(cream,0,-.162,.219,.142,.629,.164)
    oval(fur,0,-.058,.137,.105,.671,.134)
    oval(ink,0,-.084,.083,.055,.805,.049)
    oval(0xa48179,-.018,-.062,.027,.011,.849,.008)
  }else if(animal==='Owl'){
    gem(0xff9735,0,-.107,.097,.128,.704,.12)
  }else if(animal==='Pig'){
    oval(pink,0,-.113,.197,.128,.689,.099)
    for(const s of [-1,1])oval(0x893452,.077*s,-.112,.035,.057,.784,.017)
  }else if(animal==='Koala'){
    oval(ink,0,-.07,.107,.16,.686,.081)
  }else if(animal==='Frog'){
    oval(0xd6ef8b,0,-.218,.318,.128,.607,.063)
  }else if(kitten(animal)){
    for(const s of [-1,1]){
      oval(fur,s*.098,-.21,.106,.095,.643,.094)
      oval(0x81404d,s*.026,-.263,.008,.043,.709,.009,s*.84)
    }
    oval(0x81404d,0,-.206,.007,.04,.713,.009)
    const nose=ball(),p=nose.attributes.position
    for(let i=0;i<p.count;i++)p.setX(i,p.getX(i)*(1+.38*p.getY(i)))
    m.add(nose,0xeb7e91,0,-.145,.724,.07,.048,.043)
  }else{
    for(const s of [-1,1])oval(cream,s*.076,-.144,.121,.108,.652,.083)
    oval(animal==='Rabbit'||animal==='Cat'||animal==='Mouse'?pink:ink,0,-.08,.074,.046,.74,.037)
    if(animal==='Tiger')tigerStripe(m,0,.292,.047,.136,0)
  }
}
// Two open panels meet at the clasp. The short yoke overlaps the longer
// back, leaving the forelimbs free to lift through the front opening.
function cloak(m:Model,animal:Animal,coat:number,width:number,depth:number){
  const snake=animal==='Snake'
  const shoulder=snake?.465:Math.max(width+.1,builds[animal].span+builds[animal].width+.074)+(animal==='Chicken'?.082:animal==='Duck'?.042:0)
  const support=snake||['Owl','Chicken','Duck','Penguin'].includes(animal)?0:.087
  const chest=snake?.26:animal==='Duck'?.59:kitten(animal)?.53:Math.max(.49,depth*1.15)
  const shadow=new T.Color(coat).multiplyScalar(.47).getHex()
  const hem=0xf4bf74
  const cloth:number[]=[],binding:number[]=[],edge:number[]=[]
  for(const side of [-1,1]){
    for(const yoke of [false,true]){
      // Each ring defines height, lateral and front-to-back radii and opening angle.
      const rows=yoke?[
        [1.42,.315,.3,0],[1.283,shoulder*.92,chest*.91,0],
        [1.136,shoulder+.023,chest+.02,.018],[.988,shoulder+.044,chest+.074,.355],
        [.959,shoulder+.051,chest+.08,.389],[.938,shoulder+.054,chest+.082,.41]
      ]:[
        [1.31,shoulder*.75,chest*.7,.09],[1.079,shoulder,chest*.926,1.22],
        [.835,shoulder+.05,chest+.015,1.76],[.524,shoulder+.087,chest+.11,1.83],
        [.494,shoulder+.095,chest+.119,1.84],[.463,shoulder+.10,chest+.126,1.85]
      ]
      if(snake){
        // Narrow collar, a short mantle and two free corners above the coils.
        if(yoke)rows.splice(0,6,[1.393,.193,.245,0],[1.275,.394,.29,0],
          [1.15,.465,.31,.02],[1.092,.492,.312,.53],[1.07,.496,.314,.55],[1.061,.5,.315,.57])
        else rows.splice(0,6,[1.29,.31,.26,.1],[1.13,.408,.249,.39],
          [.923,.485,.332,.57],[.737,.536,.457,.77],[.717,.544,.464,.79],[.707,.551,.472,.8])
      }
      // The duck folds its wings along its flanks. Keep the long panel behind them.
      if(animal==='Duck'&&!yoke){
        rows[1]=[1.12,shoulder*.94,chest*.87,1.98]
        rows[2]=[.868,shoulder+.02,chest+.065,2.56]
        rows[3][3]=2.65
        rows[4][3]=2.66
        rows[5][3]=2.67
      }
      const columns=[0,.037,.15,.3,.47,.65,.83,1.01,1.19,1.37,1.55,1.73,1.91,2.09,2.27,2.45,2.63,2.81,2.99,Math.PI]
      const rings=rows.map(([y,w,d,gap],r)=>columns.map((angle,k)=>{
        const u=angle/Math.PI
        const a=gap+(Math.PI-gap)*u
        // Lift the entire trim evenly to keep its lower edge below its upper edge.
        const drop=Math.min(1,r/3)
        const fold=(k>1&&k%2?1:-1)*drop*(snake?.009:yoke?.014:.032)
        const lift=snake?(yoke?.024-.026*Math.cos(a):.046+.107*u):yoke?.055*Math.sin(a)-.05*Math.cos(a)+support*Math.sin(2*a)**2:.14*(1-u)+.09*Math.pow(u,8)
        return [side*(w+fold)*Math.sin(a),y+drop*lift,(d+fold)*Math.cos(a)]
      }))
      for(let j=1;j<rings.length;j++)for(let k=1;k<columns.length;k++){
        const a=rings[j-1][k-1],b=rings[j][k-1],c=rings[j][k],d=rings[j-1][k]
        const group=j===5?edge:j===4||k===1?binding:cloth
        group.push(...a,...b,...c,...a,...c,...d,...a,...c,...b,...a,...d,...c)
      }
    }
  }
  for(const [points,color] of [[cloth,coat],[binding,hem],[edge,shadow]] as const){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(points,3))
    g.computeVertexNormals()
    // Keep front and back faces separate across the two-sided trim.
    const normal=g.attributes.normal
    const n=new T.Vector3()
    for(let i=0;i<points.length;i+=3){
      const x=points[i],y=points[i+1],z=points[i+2]
      n.set(x/shoulder,.12+1.28*T.MathUtils.smoothstep(y,1.08,1.42),z/chest).normalize()
      const j=i/3
      if(n.x*normal.getX(j)+n.z*normal.getZ(j)<0)n.negate()
      normal.setXYZ(j,n.x,n.y,n.z)
    }
    m.add(g,color,0,0,0,1,1,1)
  }
  // Hammered bronze brooch with a raised rhombus.
  const brooch=snake?1.144:1.077
  m.add(cylinder(1,10),0x8c4727,0,brooch,chest+(snake?.077:.042),.104,.067,.104,0,0,Math.PI/2)
  m.add(cylinder(1,10),0xffc26b,0,brooch,chest+(snake?.12:.082),.084,.024,.084,0,0,Math.PI/2)
  m.add(new T.OctahedronGeometry(),0xad552b,0,brooch,chest+(snake?.137:.099),.044,.066,.031)
}
// Feet and tails share the torso mesh so they add no draw calls.
function seatedBody(m:Model,animal:Limbed,coat:number){
  const {fur}=builds[animal]
  const oval=(c:number,x:number,y:number,z:number,w:number,h:number,d:number,rz=0,rx=0)=>
    m.add(avatarOval(animal,Math.max(w,h,d)),c,x,y,z,w,h,d,rz,0,rx)
  const bird=plumage(animal)
  const stout=animal==='Hippo'||animal==='Elephant'||animal==='Panda'||animal==='Pig'||animal==='Koala'
  const width={Fox:.43,Rabbit:.414,Panda:.584,Tiger:.5,Owl:.503,Deer:.34,Cat:.388,WhiteCat:.482,GrayCat:.482,Koala:.49,Frog:.382,Penguin:.565,Pig:.541,Dog:.468,Mouse:.347,Duck:.5,Chicken:.436,Elephant:.573,Hippo:.548}[animal]
  const depth=animal==='Penguin'?.482:stout?.528:bird?.43:animal==='Deer'?.29:.382
  if(animal==='Duck'){
    m.add(new T.IcosahedronGeometry(1,3),fur,0,.785,.041,.55,.55,.668,0,0,.12)
    oval(fur,0,1.409,.084,.274,.416,.28)
    for(const j of [-1,0,1])oval(fur,j*.121,.841,-.633,.146,.15,.423,0,.39)
  }else if(animal==='Penguin'){
    m.add(new T.IcosahedronGeometry(1,3),0xb2a8ac,0,.794,.047,width,.581,depth)
    m.add(new T.IcosahedronGeometry(1,3),0xfff1d6,0,.745,.266,.374,.485,.305)
  }else if(kitten(animal)){
    m.add(new T.IcosahedronGeometry(1,3),fur,0,.767,.058,width,.456,.46)
  }else if(bird){
    oval(fur,0,.848,0,width,.667,depth)
    const breast=animal==='Chicken'?0xee4e28:ivory
    oval(breast,0,.826,.236,width*.82,.532,.249)
    if(animal==='Owl'){
      for(const j of [-1,0,1])for(const k of [0,1]){
        m.add(new T.OctahedronGeometry(),0xad6d45,j*.17,.68+k*.17,.477-.032*Math.abs(j),.057,.081,.022)
      }
    }
  }else{
    if(animal==='Hippo')m.add(new T.SphereGeometry(1,24,16),fur,0,.856,0,width,.566,depth)
    else if(cartoon(animal))m.add(new T.IcosahedronGeometry(1,2),fur,0,.878,0,width,.566,depth)
    else oval(fur,0,.878,0,width,.566,depth)
    const belly=animal==='Frog'?0xd9ef81:animal==='Pig'?0xffd0c3:ivory
    if(animal==='Hippo')m.add(new T.SphereGeometry(1,24,16),0xfff9ec,0,.768,.283,.427,.41,.28)
    else oval(belly,0,.872,depth*.8,width*.55,.36,depth*.32)
    if(animal==='Panda')oval(dark,0,1.074,0,.51,.212,.489)
  }
  const start=m.parts.reduce((n,g)=>n+g.attributes.position.count,0)
  const first=m.parts.length
  m.fabric=true
  cloak(m,animal,coat,width,depth)
  m.fabric=false
  // Only fabric moves. Leave the brooch and the rest of the body fixed.
  const length=m.parts.slice(first,first+3).reduce((n,g)=>n+g.attributes.position.count,0)
  for(const s of [-1,1]){
    const x=s*width*.66
    if(bird){
      if(animal==='Duck'){
        const orange=0xff9026
        oval(orange,s*.206,.299,.409,.063,.192,.078)
        oval(orange,s*.228,.155,.526,.176,.075,.217)
        for(const j of [-1,0,1])oval(orange,s*.228+j*.095,.16,.666,.082,.064,.117)
      }else if(animal==='Chicken'){
        oval(gold,s*.19,.304,.362,.062,.203,.069)
        for(const j of [-1,0,1])oval(gold,s*.19+j*.085,.139,.505,.047,.05,.185,0,-.1)
      }else if(animal==='Owl'){
        oval(0xb17038,s*.185,.345,.341,.089,.184,.107)
        for(const j of [-1,0,1])oval(gold,s*.185+j*.08,.228,.456,.057,.069,.196)
      }else{
        oval(fur,s*.232,.332,.363,.129,.116,.166)
        for(const j of [-1,0,1])oval(fur,s*.232+j*.075,.28,.476-.029*j*j,.052,.078,.108,0,.41)
      }
    }else if(animal==='Hippo'){
      oval(fur,s*.252,.385,.255,.181,.272,.213)
      oval(fur,s*.252,.22,.41,.19,.134,.224)
      for(const j of [-1,0,1])oval(0xffdeb9,s*.252+j*.104,.174,.61-.034*j*j,.04,.046,.033)
    }else if(animal==='Elephant'){
      oval(fur,s*.29,.476,.352,.236,.255,.328)
      oval(fur,s*.29,.327,.565,.223,.237,.19)
      for(const j of [-1,0,1])oval(0xe1d4ca,s*.29+j*.11,.222,.708,.068,.078,.045)
    }else if(kitten(animal)){
      oval(animal==='GrayCat'?slate:fur,s*.318,.562,.308,.211,.245,.268,-s*.21)
      // Keep the pads on the same tilted plane as the soles.
      const sole=(c:number,u:number,v:number,z:number,w:number,h:number,d:number)=>
        oval(c,s*(.318+u*.96+v*.28),.43+v*.96-u*.28,z,w,h,d,-s*.284)
      sole(fur,0,0,.536,.167,.209,.136)
      sole(0xf18495,0,-.034,.666,.077,.082,.026)
      for(const j of [-1,0,1])sole(0xf18495,.084*j,.103-.031*j*j,.649,.035,.041,.021)
    }else if(animal==='Mouse'){
      oval(fur,x,.51,.297,.136,.215,.28)
      oval(0xf5a5a8,x,.315,.577,.114,.185,.098,-s*.28)
    }else if(animal==='Frog'){
      oval(fur,s*.419,.59,.283,.223,.397,.232,-s*.72)
      oval(0x5d9e42,s*.344,.161,.421,.171,.102,.119)
      oval(0x5d9e42,s*.433,.332,.444,.1,.29,.131,-s*.79)
      for(let j=-1;j<=1;j++){
        oval(fur,s*(.37+j*.113),.135,.56,.062,.049,.224)
        oval(0xddec63,s*(.37+j*.113),.129,.767,.077,.052,.076)
      }
    }else if(animal==='Deer'||animal==='Pig'){
      const w=animal==='Deer'?.094:.152
      oval(fur,x,.612,.32,w*1.34,w*1.52,.33)
      oval(fur,x,.377,.507,w,.267,w,-s*.105)
      for(const j of [-1,1])oval(dark,x+j*w*.56,.153,.563,w*.64,.121,.144)
      if(animal==='Deer')for(let k=0;k<3;k++)oval(ivory,s*.318,.782+k*.075,.091,.035,.038,.033)
    }else{
      const rabbit=animal==='Rabbit',bear=animal==='Koala'||animal==='Panda'
      const foot=animal==='Fox'||animal==='Panda'?dark:animal==='Koala'?0x60677c:ivory
      const w=bear?.216:rabbit?.163:.152
      oval(fur,x,.542,.285,w*1.21,rabbit?.32:.237,.291,-s*.26)
      oval(foot,x,.31,.559,w,rabbit?.32:bear?.23:.182,.194,-s*.168,-.24)
      const pad=animal==='Panda'?0x976477:animal==='Fox'||animal==='Koala'?0xb58a88:0xf89798
      oval(pad,x,.264,.741,w*.54,rabbit?.128:.079,.034)
      for(const j of [-1,0,1])oval(pad,x+j*w*.536,.389+(rabbit?.062:0)-Math.abs(j)*.024,.721,w*.203,.043,.028)
    }
  }
  if(animal==='Dog'||animal==='Mouse'){
    const mouse=animal==='Mouse'
    const tail=new T.CatmullRomCurve3([[0,.707,-.297],[.47,.568,-.361],[.817,.486,-.244],
      [.931,.759,-.246],[.825,.899,-.216]].map(([x,y,z])=>new T.Vector3(x,y,z)))
    m.add(new T.TubeGeometry(tail,16,mouse?.03:.094,7,false),mouse?0xf5a5a8:fur,0,0,0,1,1,1)
    if(!mouse)oval(ivory,.822,.892,-.218,.103,.157,.1,.776)
  }else if(animal==='Fox'){
    m.add(new T.IcosahedronGeometry(1,2),fur,.594,.648,-.209,.256,.532,.268,-.91)
    oval(ivory,.951,.961,-.185,.17,.271,.183,-.58)
  }else if(kitten(animal)){
    const tail=new T.CatmullRomCurve3([
      new T.Vector3(0,.61,-.31),new T.Vector3(.49,.534,-.28),
      new T.Vector3(.728,.68,-.198),new T.Vector3(.785,.844,-.143),new T.Vector3(.727,1.087,-.106)])
    // Round the last rings into a continuous tip along the tail tangent.
    const stem=18,cap=4,sides=12,radius=.12
    const tube=new T.TubeGeometry(tail,stem+cap,radius,sides,false)
    const {position,normal}=tube.attributes
    const t=stem/(stem+cap),tip=tail.getPointAt(t),axis=tail.getTangentAt(t)
    const radial=new T.Vector3(),v=new T.Vector3()
    for(let ring=1;ring<=cap;ring++){
      const angle=ring*Math.PI/(2*cap)
      for(let j=0;j<=sides;j++){
        const base=stem*(sides+1)+j,i=base+ring*(sides+1)
        radial.fromBufferAttribute(normal,base)
        v.copy(radial).multiplyScalar(Math.cos(angle)).addScaledVector(axis,Math.sin(angle))
        normal.setXYZ(i,v.x,v.y,v.z)
        v.multiplyScalar(radius).add(tip)
        position.setXYZ(i,v.x,v.y,v.z)
      }
    }
    if(animal==='GrayCat')grayMarkings(tube,(_x,_y,_z,i)=>i<15*(sides+1)?1:0)
    m.add(tube,fur,0,0,0,1,1,1)
  }else if(animal==='Cat'||animal==='Tiger'||animal==='Pig'){
    const pig=animal==='Pig',r=pig?.036:animal==='Tiger'?.104:.084
    const path=new T.CatmullRomCurve3((pig?
      [[0,.743,-.386],[.43,.664,-.47],[.713,.579,-.43],[.664,.77,-.41],[.548,.672,-.41],[.736,.598,-.39],[.827,.747,-.36]]:
      [[0,.73,-.31],[.46,.644,-.396],[.76,.431,-.227],[.814,.842,-.185],[.717,1.034,-.157]]).map(([x,y,z])=>new T.Vector3(x,y,z)))
    m.add(new T.TubeGeometry(path,18,r,7,false),fur,0,0,0,1,1,1)
    for(const t of pig?[1]:[.51,.69,.85,1]){
      const p=path.getPointAt(t)
      oval(pig?fur:animal==='Tiger'?dark:0x50486d,p.x,p.y,p.z,r*1.08,r*1.08,r*1.08)
    }
  }else if(animal==='Rabbit'||animal==='Deer'||animal==='Panda'){
    const size=animal==='Rabbit'?.205:.129
    oval(ivory,0,.638,-depth,size,size,size)
  }
  return {start,length}
}

// The cloak is baked into the body mesh. Cache the rest pose and weights
// once and upload the fabric range only while the folds are changing.
function capeMotion(body:T.Mesh,animal:Limbed,{start,length}:{start:number,length:number}){
  const position=body.geometry.getAttribute('position') as T.BufferAttribute
  const points=position.array as Float32Array
  const rest=points.slice(start*3,(start+length)*3)
  const {span,width}=builds[animal]
  const weights=new Float32Array(length)
  for(let i=0;i<length;i++){
    const x=Math.abs(rest[3*i]),y=rest[3*i+1],z=rest[3*i+2]
    const shoulder=T.MathUtils.smoothstep(x,.008,span*.54)
    const collar=1-T.MathUtils.smoothstep(y,1.24,1.42)
    const back=T.MathUtils.smoothstep(z,-.44,.025)
    weights[i]=shoulder*collar*back
  }
  // Follow the bearing of each limb. Cloth over the arm rests on its
  // upper surface, while unsupported folds fall away on either side.
  type Joint={arm:T.Mesh,drape:number}
  const axis=new T.Vector3()
  const support=Array.from({length:2},()=>({x:0,z:0,lift:0}))
  function track(joint:Joint,index:number){
    const state=support[index]
    if(!joint.drape&&!state.lift)return false
    axis.copy(forward).applyQuaternion(joint.arm.quaternion)
    const len=Math.hypot(axis.x,axis.z)||1
    const x=axis.x/len,z=axis.z/len
    if(joint.drape===state.lift&&(!state.lift||Math.abs(x-state.x)+Math.abs(z-state.z)<.0001))return false
    state.x=x;state.z=z;state.lift=joint.drape
    return true
  }
  // Layered feathers sit higher than the wing axis.
  const feathers=({Duck:.127,Owl:.218,Chicken:.219} as Partial<Record<Animal,number>>)[animal]
  const clearance=feathers===undefined?width-.009:feathers-.004
  const slope=feathers===undefined?.065:.085
  return (left:Joint,right:Joint)=>{
    const changed=track(left,0)
    if(!track(right,1)&&!changed)return
    for(let i=0;i<length;i++){
      const k=i*3,x=rest[k],y=rest[k+1],z=rest[k+2]
      const side=x<0?0:1
      const axis=support[side]
      const pivot=(side?right:left).arm.position
      const dx=x-pivot.x,dz=z-pivot.z
      const along=Math.max(0,dx*axis.x+dz*axis.z)
      const offset=Math.max(0,dx*dx+dz*dz-along*along)
      const top=pivot.y+clearance+slope*along
      // Keep the collar shaped, but let the hem settle into the fur.
      const hem=1-T.MathUtils.smoothstep(y,1.01,1.22)
      const rise=Math.max(0,top+.49*(y-.957)-y-.014*hem-(1.15+.68*hem)*offset)
      const weight=weights[i]*axis.lift*rise
      points[start*3+k]=x*(1-.23*weight)
      points[start*3+k+1]=y+weight
      points[start*3+k+2]=z*(1-.16*weight)
    }
    position.clearUpdateRanges()
    position.addUpdateRange(start*3,length*3)
    position.needsUpdate=true
  }

}
// A full root and a swept tip let the tufts blend into the cheek.
function tuft(bend=1){
  const g=ball(),p=g.attributes.position,n=g.attributes.normal
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const taper=1-.72*y
    p.setXYZ(i,x*taper+bend*.43*y*y,y,z*taper)
    n.setXYZ(i,x,y*taper+.72*(x*x+z*z)-bend*.86*x*y,z)
  }
  g.normalizeNormals()
  return g
}
function snakeFigure(m:Model,root:T.Group,head:T.Group,coat:number){
  m.add(cylinder(.8,10),0x533943,0,.145,0,.719,.256,.676)
  const start=m.parts.reduce((n,g)=>n+g.attributes.position.count,0)
  cloak(m,'Snake',coat,.36,.26)
  const body=m.mesh(root,skin)
  const motion=snakeBody(body,head,start,snakeSurface(skin,false))
  const skull=new T.Mesh(snakeHead(),snakeSurface(skin,true))
  head.add(skull)
  for(const side of [-1,1]){
    m.add(new T.SphereGeometry(1,16,12),0x201b30,side*.207,.032,.421,.062,.08,.048)
    m.add(ball(),0xfffaff,side*.207-.013,.063,.466,.016,.016,.01)
    m.add(ball(),0x543628,side*.048,-.044,.504,.013,.016,.011)
  }
  const face=m.mesh(head,skin)
  return {body,pose:motion.pose,face,maskedCount:0,parts:[body,face,skull,...motion.parts]}
}
function figure(animal:Animal,coat:number){
  const root=new T.Group()
  const head=new T.Group();head.position.y=1.72;root.add(head)
  const m=new Model(animal)
  m.add(cylinder(.85,12),0x101729,0,.014,0,.86,.025,.76)
  const model=animal==='Snake'?snakeFigure(m,root,head,coat):seatedFigure(m,root,head,animal,coat)
  function dispose(){
    root.removeFromParent()
    for(const part of model.parts)part.geometry.dispose()
  }
  return {root,head,...model,dispose}
}
function seatedFigure(m:Model,root:T.Group,head:T.Group,animal:Limbed,coat:number){
  const seat=animal==='Penguin'?.76:1
  if(kitten(animal)){
    m.add(cylinder(.84,10),0x533943,0,.198,-.12,.699,.39,.58)
  }else{
    m.add(cylinder(.82),0x533943,0,.34*seat,-.12,.56,.64*seat,.48)
    m.add(cylinder(.92),0x291f34,0,.59*seat,-.12,.6*seat,.12*seat,.5)
  }
  const fabric=seatedBody(m,animal,coat)
  const body=m.mesh(root)
  const arms=makeArms(body,animal,capeMotion(body,animal,fabric))
  animalFace(m,animal)
  if(hasCoat(animal)&&!plumage(animal)&&animal!=='Hippo'&&!kitten(animal)){
    const fur=animal==='Panda'?0xfff9ec:builds[animal].fur
    const long=animal==='Fox'||animal==='Cat'||animal==='Koala'
    if(animal!=='Dog'&&animal!=='Mouse'){
      for(const side of [-1,1]){
        for(const [x,y,r] of [[.446,-.101,2.21],[.41,-.184,2.29]]){
          m.add(tuft(-side),fur,x*side,y,.14,.071,long?.129:.105,.119,-side*r)
        }
      }
    }
    if(animal!=='Deer'&&animal!=='Panda'&&animal!=='Mouse'){
      const lean=animal==='Dog'||animal==='Rabbit'?-.85:1
      for(const [x,y,r,h] of [[-.056,.462,.91,.113],[.035,.459,.94,.09]]){
        m.add(tuft(lean),fur,x*lean,y,.116,.063,h,.113,r*lean)
      }
    }
  }
  // Keep the skull and ears first, then append the projecting face details.
  // A draw range hides eyes, whiskers, bills and trunks under the mask in
  // both the colour and depth passes without a second mesh or material.
  const features:T.BufferGeometry[]=[]
  m.parts=m.parts.filter((part,index)=>{
    if(index===0)return true // Base head in both animalFace and duckFace.
    part.computeBoundingBox()
    if(part.boundingBox!.max.z<.49)return true
    features.push(part)
    return false
  })
  const maskedCount=m.parts.reduce((n,g)=>n+g.attributes.position.count,0)
  m.parts.push(...features)
  const face=m.mesh(head)
  const parts=[body,face,...arms.parts]
  const surface=hasCoat(animal)?fluffy:skin
  for(const part of parts)part.material=surface
  return {body,pose:arms.pose,face,maskedCount,parts}
}

export function portraitStudio(){
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true})
  const scene=new T.Scene()
  const key=new T.DirectionalLight(0xfff1db,2.2)
  key.position.set(-3,5,4)
  scene.add(key,new T.HemisphereLight(0xfffaff,0xc2baff,1.85))
  const cam=new T.OrthographicCamera(-1,1,1,-1,.1,10)
  cam.position.set(0,1.25,5)
  return {
    draw(canvas:HTMLCanvasElement,animal:Animal,color:number,icon=false){
      const model=figure(animal,colors[color])
      const half=icon?(animal==='Snake'?.655:.89):1.4
      cam.position.y=icon?(animal==='Snake'?1.58:1.73):1.23
      cam.zoom=1/half
      cam.updateProjectionMatrix()
      model.root.rotation.y=icon||kitten(animal)?0:-.23
      scene.add(model.root)
      renderer.setSize(canvas.width,canvas.height,false)
      renderer.render(scene,cam)
      const ctx=canvas.getContext('2d')!
      ctx.clearRect(0,0,canvas.width,canvas.height)
      ctx.drawImage(renderer.domElement,0,0)
      model.dispose()
    },
    dispose(){renderer.dispose();renderer.forceContextLoss()}
  }
}
function avatar(scene:T.Scene,i:number,spiritGeometry:T.BufferGeometry,animal:Animal,color=i){
  const {root,body,pose,head,face,maskedCount,parts,dispose}=figure(animal,colors[color])
  scene.add(root)
  const label=document.createElement('div');label.className='tag';document.body.append(label)
  const relations=document.createElement('span')
  const caption=document.createTextNode('')
  const meter=document.createElement('span')
  meter.className='speech-meter'
  meter.setAttribute('aria-hidden','true')
  for(let bar=0;bar<5;bar++)meter.append(document.createElement('i'))
  const action=document.createElement('span')
  action.className='player-action'
  const skipBadge=document.createElement('span')
  skipBadge.className='skip-badge'
  const badges=document.createElement('span')
  badges.className='player-badges'
  const icons=document.createElement('span')
  icons.className='status-icons'
  badges.append(skipBadge,action)
  const indicators=document.createElement('span')
  indicators.className='player-indicators'
  indicators.append(meter,relations)
  label.append(indicators,caption,badges,icons)
  const spirit=new T.Mesh(spiritGeometry.clone(),spiritMaterial)
  const positions=spirit.geometry.attributes.position
  if(positions instanceof T.BufferAttribute)positions.setUsage(T.DynamicDrawUsage)
  spirit.geometry.boundingSphere=new T.Sphere(new T.Vector3(),1.6)
  spirit.visible=false
  root.add(spirit)
  const spiritDepth=new T.Mesh(spirit.geometry,depthOnly)
  spiritDepth.renderOrder=-1
  spirit.add(spiritDepth)
  const spiritParts=[spirit]
  const mask=wolfMask()
  if(animal==='Snake'){
    mask.mesh.scale.setScalar(.71)
    mask.mesh.position.z=.108
  }
  head.add(mask.mesh)
  const maskedParts=[...parts,mask.mesh]
  const depthParts=maskedParts.map(part=>{
    const depth=new T.Mesh(part.geometry,depthOnly)
    depth.renderOrder=-1
    depth.visible=false
    part.add(depth)
    return depth
  })
  const solid=body.material,transparent=hasCoat(animal)?fluffyFaded:faded
  const dim=hasCoat(animal)?twilightFur:twilightSkin
  const dimTransparent=hasCoat(animal)?twilightFurFaded:twilightFaded
  function setMasked(active:boolean){
    if(mask.mesh.visible===active)return
    mask.mesh.visible=active
    face.geometry.setDrawRange(0,active?maskedCount:Infinity)
    const depth=animal==='Duck' ? .68 : animal==='Koala' ? .76 : .82
    face.scale.z=active ? depth : 1
  }
  let hiddenAtNight=false
  function setSilhouette(night:boolean,hidden:boolean){
    // Remember who was hidden through dawn. Gameplay visibility still changes
    // immediately, so no private gestures are revealed as the light fades.
    if(night||darkness.value===0)hiddenAtNight=hidden
  }
  function setObstructing(blocked:boolean){
    spirit.material=blocked?spiritFaded:spiritMaterial
    let surface:T.Material=blocked?transparent:solid
    if(hiddenAtNight&&darkness.value>0){
      surface=darkness.value===1?(blocked?silhouetteFaded:silhouette):(blocked?dimTransparent:dim)
    }
    if(body.material===surface)return
    mask.fade(blocked)
    for(const depth of depthParts)depth.visible=blocked
    for(const part of parts){
      part.material=animal==='Snake'&&part.geometry.hasAttribute('uv')?snakeSurface(surface,part.parent===head):surface
    }
    label.style.opacity=blocked?String(faded.opacity):''
  }
  return {animal,color,setMasked,dispose(){spirit.geometry.dispose();dispose()},root,head,label,relations,caption,meter,body,spirit,setSilhouette,setObstructing,
    pose,action,skipBadge,icons,get parts(){return spirit.visible?spiritParts:mask.mesh.visible?maskedParts:parts}}

}
function landscape(scene:T.Scene,treePlane:T.Plane){
  let seed=27
  const random=()=>((seed=seed*16807%2147483647)/2147483647)
  const m=new Model()
  m.add(cylinder(1,64),0xd8e9ff,0,-.17,0,46,.33,46)
  m.add(cylinder(1,32),0xbfdaee,0,-.04,0,5.96,.1,5.96)
  for(let i=0;i<36;i++){
    const a=i*2.4,r=36+random()*8
    const h=6+random()*8
    const peak=Math.cos(a)<0&&Math.abs(Math.sin(a))<.58?h*.49:h
    m.add(cone(7),0x89aacc,r*Math.sin(a),0,r*Math.cos(a),11,peak*2,11,0,a)
    m.add(cone(7),0xe9f5ff,r*Math.sin(a),peak*.77,r*Math.cos(a),5.3,peak*.51,5.3,0,a)
  }
  m.mesh(scene)
  const trees=material.clone()
  trees.clippingPlanes=[treePlane]
  for(let i=0;i<230;i++){
    const a=i*2.4,r=10+random()*25,x=r*Math.sin(a),z=r*Math.cos(a)
    // A break in the treeline frames the moon from the starting seat.
    const gap=z<0&&Math.abs(x)<.61*(5-z)+1
    const h=Math.min(2+random()*6,gap?1.24+.13*(5-z):8)
    const tint=[0x1c5159,0x214c61,0x215965][i%3]
    m.add(cylinder(1,8),0xa8c6df,x,.002,z,h*.18,.02,h*.14,0,a)
    m.add(cylinder(.65,5),0x4b3840,x,h*.29,z,.22,h*.58,.22)
    for(let j=0;j<3;j++){
      const y=h*(.375+j*.204),w=h*(.239-j*.039)
      m.add(cone(7),tint,x,y,z,w,h*.53,w,0,a)
      // Vary the snow line around each tier, keeping shared edge vertices together.
      const cap=cone(7),p=cap.attributes.position
      for(let k=0;k<p.count;k++){
        if(p.getY(k)>=0)continue
        const angle=Math.atan2(p.getX(k),p.getZ(k))
        const sag=.09*Math.sin(angle*3+a+j)+.052*Math.cos(angle*2-a)
        p.setXYZ(k,p.getX(k)*(1+sag),-.5-sag,p.getZ(k)*(1+sag))
      }
      m.add(cap,0xe2f2ff,x,y+.052*h,z,w*.905,h*.474,w*.905,0,a)
    }
  }
  m.mesh(scene,trees)
  for(let i=0;i<75;i++){
    const a=i*2.4,r=6+random()*5
    const x=r*Math.sin(a),z=r*Math.cos(a),w=.7*random(),h=.63*random()
    m.add(cylinder(1,8),0x9ebad0,x,.003,z,w*1.25,.02,.56)
    m.add(new T.DodecahedronGeometry(),0x49607a,x,0,z,w,h,.5)
    m.add(new T.DodecahedronGeometry(),0xe2f2ff,x,h*.46,z,w*.91,h*.63,.46)
  }
  const rocks=m.mesh(scene)
  for(let i=0;i<13;i++){
    const a=i*tau/13
    m.add(new T.DodecahedronGeometry(),0x696071,Math.sin(a)*1.06,.145,Math.cos(a)*1.06,.31,.24,.31,0,a)
    m.add(cylinder(.95,6),0x583636,.43*Math.sin(a),.29,.43*Math.cos(a),.12,1.06,.12,0,0,1.12)
    m.parts.at(-1)!.rotateY(a)
  }
  m.mesh(scene)
  const winter=winterSky(scene,random)
  const light=new T.PointLight(0xff9646,42,14,1.54)
  light.position.y=1.38;scene.add(light)
  const flames:T.Mesh[]=[]
  for(let i=0;i<18;i++){
    const a=i*2.399
    m.add(cone(5),[0xff6a26,0xffb125,0xffeb7d][i%3],0,.47,0,.24,1,.24,.18)
    const flame=m.mesh(scene,unlit)
    flame.position.set(Math.sin(a)*.43,.28,Math.cos(a)*.43)
    flames.push(flame)
  }
  const sparks=new T.BufferGeometry(),coords=new Float32Array(48*3)
  sparks.setAttribute('position',new T.BufferAttribute(coords,3))
  scene.add(new T.Points(sparks,new T.PointsMaterial({color:0xffbf4d,size:.029})))
  const fireRed=new T.Color(0xff5833)
  return (t:number,night:boolean,celebrating=false)=>{
    // Open a longer clearing behind the fire for the second arc.
    treePlane.constant=celebrating?-20:7.8
    rocks.visible=!celebrating
    const blend=winter(t,night)
    light.color.setHex(0xffb879).lerp(fireRed,blend)
    light.distance=14-6.5*blend
    light.intensity=(13+4*blend)*(1+.09*Math.sin(t*13))
    flames.forEach((f,i)=>{f.scale.y=.45+Math.sin(i*1.8+t*5)*.19+(i%4)*.136})
    for(let i=0;i<48;i++){
      const age=(t*.45+i*.689)%1
      coords.set([Math.sin(i*7+t)*.49,age*1.62+.46,Math.cos(i)*.4],i*3)
    }
    sparks.attributes.position.needsUpdate=true
    return blend
  }
}
export type LobbyName={button:HTMLButtonElement,top:number,bottom:number}
export type ResultStage={
  seats:{id:number,front:boolean,label:HTMLElement}[]
  camera:{x:number,y:number,zoom:number}
}

// Seats are fixed in world space. Only the camera and projected tags move.
function seatResults(results:ResultStage,people:ReturnType<typeof avatar>[]){
  for(const person of people){
    person.label.hidden=true
    person.root.visible=false
  }
  for(const front of [true,false]){
    const row=results.seats.filter(seat=>seat.front===front)
    const spacing=front?2.55:row.length<6?3.9:2.1
    // Grow each arc as seats are added so its ends stay clear of the other row.
    const half=(row.length-1)*spacing/2
    const bow=front?Math.max(1.35,.33*half):3.5
    const radius=Math.max(front?6:12,half*half/(2*bow))
    row.forEach(({id},index)=>{
      const person=people[id]
      const {root,head,body,spirit}=person
      const angle=(index*spacing-half)/radius
      const z=(front?-2.65:-14)+radius*(1-Math.cos(angle))
      root.position.set(radius*Math.sin(angle),.012,z)
      root.rotation.y=-angle*.82
      root.visible=body.visible=head.visible=true
      spirit.visible=false
      person.setMasked(false)
      person.setSilhouette(true,false)
      person.setObstructing(!front)
      person.pose(undefined,0,true)
    })
  }
}

export function createScene(canvas:HTMLCanvasElement,onTarget:(i:number)=>void){
  const controller=new AbortController()
  const listen={signal:controller.signal}
  const renderer=new T.WebGLRenderer({canvas,antialias:true})
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(46,1,.06,100)
  // Cut away foreground trees when the camera backs into the forest.
  renderer.localClippingEnabled=true
  const treePlane=new T.Plane(new T.Vector3(0,0,-1),7.8)
  const environment=landscape(scene,treePlane),spiritGeometry=spiritModel()
  const people=seats.map(i=>avatar(scene,i,spiritGeometry,i===0?defaultProfile.animal:'Fox',i===0?defaultProfile.color:i))
  let prefs:Settings=defaults
  let back=cameraBack[defaults.cameraDistance]
  const focus=new T.Vector3()
  const updateSight=createSightCheck()
  let lastPrisoner:number|undefined
  let lastEvents:NightEvent[]|undefined
  let statuses:ReturnType<typeof nightBadges>={}
  const ground=new T.Plane(up,0),aimRay=new T.Raycaster(),aim=new T.Vector2()
  const feet=new T.Mesh(new T.RingGeometry(.69,.74,64),new T.MeshBasicMaterial({
    color:0xffda9d,transparent:true,opacity:.9,depthWrite:false
  }))
  feet.rotation.x=-Math.PI/2
  scene.add(feet)
  // Soft contact shadows on the snow, shared by the whole group.
  const disc=new T.CircleGeometry(1.52,32)
  const shade=new Float32Array(disc.attributes.position.count*4)
  shade[3]=.52
  disc.setAttribute('color',new T.BufferAttribute(shade,4))
  const shadows=new T.InstancedMesh(disc,new T.MeshBasicMaterial({
    transparent:true,vertexColors:true,depthWrite:false
  }),seats.length)
  shadows.visible=false
  scene.add(shadows)
  const laurels=new T.InstancedMesh(mergeGeometries([
    new T.RingGeometry(.92,.97,64),new T.RingGeometry(1.025,1.04,64)
  ]),new T.MeshBasicMaterial({color:0xffce65}),seats.length)
  laurels.visible=false
  scene.add(laurels)
  const resultCam=new T.PerspectiveCamera(52,1,.06,100)
  const resultLight=new T.DirectionalLight(0xffe3b3,1.9)
  resultLight.position.set(-.3,.15,1)
  resultLight.visible=false
  scene.add(resultLight)
  let resultLayout:ResultStage|undefined
  let winnerCount=0
  let layout:number[]|undefined
  let desired=0,tilt=0,yaw=0,pitch=0,prev=0,last=-1
  let drag:number[]|undefined
  let frontCamera=false
  let cursor:{x:number,y:number}|undefined
  let snapped=-1
  let motions=seats.map(()=>new Motion())
  const rotation=new T.Quaternion(),euler=new T.Euler(),point=new T.Vector3()
  function resize(){
    cam.aspect=innerWidth/innerHeight
    cam.fov=Math.max(36,Math.min(64,80/cam.aspect))
    cam.updateProjectionMatrix()
    renderer.setPixelRatio(prefs.economy?Math.min(1,devicePixelRatio*.75):Math.min(1.65,devicePixelRatio))
    renderer.setSize(innerWidth,innerHeight,false)
  }
  resize();addEventListener('resize',resize,listen)
  // Some browsers send a synthetic jump when recentering the pointer.
  let active=false,firstMotion=false
  document.addEventListener('pointerlockchange',()=>{
    active=document.pointerLockElement===canvas
    firstMotion=active
    cursor=undefined
    drag=undefined
  },listen)
  canvas.addEventListener('mousemove',e=>{
    if(!active||document.pointerLockElement!==canvas)return
    if(firstMotion&&(e.movementX||e.movementY)){
      firstMotion=false
      if(Math.hypot(e.movementX,e.movementY)>240)return
    }
    if(!e.movementX&&!e.movementY)return
    snapped=-1
    const speed=.002*prefs.sensitivity/100
    desired+=e.movementX*speed
    if(frontCamera)desired=headYaw(desired)
    tilt=clamp(tilt-e.movementY*speed*(prefs.invertY?-1:1),.68)
  },listen)
  canvas.onpointerdown=e=>{
    if(document.pointerLockElement===canvas)return
    if(!e.isPrimary||e.button!==0)return
    canvas.setPointerCapture(e.pointerId)
    drag=[e.clientX,e.clientY,desired,tilt]
    if(document.activeElement instanceof HTMLElement)document.activeElement.blur()
  }
  canvas.onpointermove=e=>{
    if(!e.isPrimary||document.pointerLockElement===canvas)return
    if(!drag){
      if(e.pointerType==='mouse'){
        cursor={x:e.clientX,y:e.clientY}
        snapped=-1
      }
      return
    }
    cursor=undefined;snapped=-1
    desired=drag[2]+(drag[0]-e.clientX)*1.84*prefs.sensitivity/100/Math.max(470,innerWidth)
    if(frontCamera){
      desired=headYaw(desired)
      drag[0]=e.clientX;drag[2]=desired
    }
    tilt=clamp(drag[3]+(e.clientY-drag[1])/innerHeight*prefs.sensitivity/100*(prefs.invertY?-1:1),.68)
  }
  window.addEventListener('blur',()=>{drag=undefined;cursor=undefined},listen)
  canvas.onlostpointercapture=()=>drag=undefined
  return {
    step(view:View,direction:-1|1){
      const id=nextSeat(view,snapped>=0?snapped:last,direction)
      if(id<0)return
      cursor=undefined;drag=undefined;snapped=id
      desired=yaw+wrap(bearing(view.id,id,view.roster)-yaw)
      tilt=0
      onTarget(id)
    },
    gesture(id:number,kind:Gesture,period?:number){
      return motions[id].play(kind,performance.now(),period)
    },
    configure(next:Settings){
      const changed=prefs.economy!==next.economy
      prefs=next
      if(changed)resize()
    },
    dispose(){
      controller.abort()
      shadows.dispose()
      laurels.dispose()
      people.forEach(p=>p.label.remove())
      scene.traverse(obj=>{
        if(obj instanceof T.Mesh||obj instanceof T.Points){
          obj.geometry.dispose()
          obj.material.dispose()
        }
      })
      silhouette.dispose();silhouetteFaded.dispose()
      twilightFur.dispose();twilightFurFaded.dispose();twilightSkin.dispose();twilightFaded.dispose()
      fluffy.dispose();fluffyFaded.dispose();fibreMap?.dispose()
      skin.dispose();faded.dispose();spiritFaded.dispose();spiritMaterial.dispose()
      renderer.dispose()
    },
    reset(view?:View){
      if(last>=0)people[last].label.classList.remove('target')
      last=-1;onTarget(-1)
      desired=tilt=yaw=pitch=0;drag=undefined;cursor=undefined;snapped=-1
      // On narrow screens the two opposite seats can both be outside the frame.
      if(view&&view.roster.length>1&&view.roster.length%2&&prefs.cameraView==='First person'){
        const offset=Math.PI/(2*view.roster.length)
        if(Math.tan(offset)>cam.aspect*Math.tan(cam.fov*Math.PI/360))desired=yaw=offset
      }
      motions=seats.map(()=>new Motion())
    },
    customize(view?:View,profile?:Profile){
      for(const i of view?.roster??[0]){
        const {animal,color}=view?.looks[i]??profile??defaultProfile
        const old=people[i]
        if(old.animal===animal&&old.color===color)continue
        old.dispose()
        old.label.remove()
        people[i]=avatar(scene,i,spiritGeometry,animal,color)
        if(last===i)people[i].label.classList.add('target')
        layout=undefined
      }
    },
    render(ms:number,v:View,yaws:number[],pitches:number[],speechLevels:Uint8Array,menu:boolean,preview=-1,follow:number|null=null,showFront=false,lobbyName?:LobbyName,reportOpen=false,results?:ResultStage){
      const dt=Math.min(.06,(ms-prev)*.001),t=ms*.001
      prev=ms
      const limitLook=follow===null&&prefs.cameraView==='Front view'
      if(limitLook&&!frontCamera){
        yaw=desired=headYaw(wrap(yaw))
        drag=undefined
      }
      frontCamera=limitLook
      if(snapped>=0&&!selectable(v,snapped))snapped=-1
      if(snapped<0&&document.pointerLockElement===canvas){
        yaw=desired;pitch=tilt
      }else{
        yaw+=(desired-yaw)*(1-Math.exp(-20*dt));pitch+=(tilt-pitch)*(1-Math.exp(-20*dt))
      }
      const night=v.isNight
      darkness.value=environment(t,night,!!results)
      const watching=follow!==null
      const overview=follow===-1
      feet.visible=false
      if(results){
        if(resultLayout!==results){
          resultLayout=results
          winnerCount=results.seats.filter(s=>s.front).length
          resultLight.visible=true
          layout=undefined
          seatResults(results,people)
          const matrix=new T.Matrix4().makeRotationX(-Math.PI/2)
          laurels.visible=shadows.visible=true
          laurels.count=0
          shadows.count=results.seats.length
          results.seats.forEach(({id,front},i)=>{
            const {x,z}=people[id].root.position
            shadows.setMatrixAt(i,matrix.setPosition(x,.016,z))
            if(front)laurels.setMatrixAt(laurels.count++,matrix.setPosition(x,.023,z))
          })
          laurels.instanceMatrix.needsUpdate=true
          laurels.computeBoundingSphere()
          shadows.instanceMatrix.needsUpdate=true
          shadows.computeBoundingSphere()
        }
        const camera=results.camera
        const baseFocal=innerHeight/(2*Math.tan(resultCam.fov*Math.PI/360))
        const retreat=Math.max(0,winnerCount-5)*1.7
        const seatWidth=2.55*baseFocal/(retreat+9.1)
        resultCam.position.set(0,6.8,5.5)
        resultCam.lookAt(0,2.48,-3)
        resultCam.translateZ(retreat)
        resultCam.updateMatrixWorld()
        // Frame the projected ends of both arcs, including room for labels.
        let extent=0
        for(const {id} of results.seats){
          point.copy(people[id].root.position)
          point.y=2.7
          point.applyMatrix4(resultCam.matrixWorldInverse)
          extent=Math.max(extent,(Math.abs(point.x)+1.25)*baseFocal/-point.z)
        }
        const fit=(innerWidth-40)/(2*extent)
        const minimum=Math.min(66,innerWidth/3)/seatWidth
        resultCam.zoom=camera.zoom*Math.max(minimum,Math.min(1,fit))
        const focal=baseFocal*resultCam.zoom
        camera.x=clamp(camera.x,extent*resultCam.zoom)
        camera.y=clamp(camera.y,innerHeight*.38*camera.zoom)
        resultCam.setViewOffset(innerWidth,innerHeight,camera.x,camera.y,innerWidth,innerHeight)
        for(const {id,label,front} of results.seats){
          const {root,head,animal}=people[id]
          head.rotation.set(-.15+.05*Math.sin(t*1.7+id),.14*Math.sin(t+id*2),0)
          head.position.y=1.72+.02*Math.sin(t*2+id)
          if(animal==='Snake')people[id].pose(undefined,dt,false,t+id)
          point.copy(root.position)
          point.y+=animal==='Rabbit'||animal==='Deer'?2.82:2.51
          point.project(resultCam)
          const x=(1+point.x)*innerWidth/2,y=(1-point.y)*innerHeight/2
          const spacing=front?seatWidth*resultCam.zoom:2.1*focal/(retreat+19.3)
          const scale=Math.min(1,Math.max(.68,spacing/(front?142:82)))
          label.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-100%) scale('+scale+')'
          label.style.transformOrigin='bottom center'
          label.style.setProperty('--width',Math.max(36,spacing*.92/scale)+'px')
        }
        if(scene.fog instanceof T.FogExp2)scene.fog.density*=6.4/(10+retreat)
        treePlane.normal.set(0,0,-1)
        renderer.render(scene,resultCam)
        return
      }
      if(resultLayout){
        resultLayout=undefined
        resultLight.visible=false
        laurels.visible=shadows.visible=false
        for(const person of people)person.label.classList.remove('ghost')
      }
      if(menu&&!watching){
        // Leave the fire at the origin and frame just the editable avatar on its right.
        layout=undefined
        const hero=people[0]
        for(const person of people){
          person.label.hidden=true
          person.root.visible=person===hero
        }
        const portrait=cam.aspect<=.9
        const height=portrait?Math.max(6.6,3.85/cam.aspect):Math.max(5.15,7.55/cam.aspect)
        const depth=height/(2*Math.tan(cam.fov*Math.PI/360))
        const x=portrait?1.25:Math.min(2.25,height*cam.aspect*.218)
        const z=portrait?-1.9:-1.25
        const offset=portrait?.245:.23
        cam.position.set(x-offset*height*cam.aspect,1.24+height*(portrait?.184:.17),depth+z)
        cam.rotation.set(-Math.atan(.135*height/depth),0,0)
        treePlane.normal.set(0,0,-1)
        hero.root.position.set(x,0,z)
        hero.root.rotation.y=-.35
        hero.body.visible=hero.head.visible=true
        hero.spirit.visible=false
        hero.head.position.y=1.72+.018*Math.sin(2*t)
        hero.head.rotation.set(.035*Math.sin(t*1.4),.08+.10*Math.sin(.72*t),.025*Math.sin(t),'YXZ')
        hero.pose(undefined,dt,hero.animal!=='Snake',t)
        hero.setMasked(false)
        hero.setSilhouette(false,false)
        hero.setObstructing(false)
        renderer.render(scene,cam)
        return
      }
      if(!watching){yaws[v.id]=wrap(yaw);pitches[v.id]=pitch}
      const ring=v.roster
      if(layout!==ring){
        ring.forEach((id,k)=>{
          const a=k*tau/ring.length
          people[id].root.position.set(-5*Math.sin(a),0,5*Math.cos(a))
          people[id].root.rotation.y=Math.PI-a
        })
        layout=ring
      }
      const anchor=watching&&!overview?follow:watching?0:v.id
      const seatAngle=overview?0:ring.indexOf(anchor)*tau/ring.length
      cam.position.copy(people[anchor].root.position);cam.position.y=1.72
      const third=watching||prefs.cameraView!=='First person'&&!menu
      const front=watching?!overview&&showFront:third&&prefs.cameraView==='Front view'
      const human=v.humans.includes(anchor)
      const fixedView=watching&&!overview&&!v.visibleMotion.includes(anchor)
      const look=fixedView?0:watching&&!overview?(human?yaws[anchor]:Math.sin(t*.84+anchor*6.8)*.72):yaw
      const incline=fixedView?0:watching&&!overview?(human?pitches[anchor]:Math.sin(t*1.28+anchor)*.095):pitch
      // Keep the networked head pose within its normal range while looking down.
      const down=watching||menu||v.phase==='Lobby'?0:T.MathUtils.smoothstep(-pitch,.4,.68)
      const heading=seatAngle+look
      const targetBack=cameraBack[prefs.cameraDistance]
      back=third?back+(targetBack-back)*(1-Math.exp(-15*dt)):targetBack
      treePlane.normal.set(Math.sin(heading),0,-Math.cos(heading))
      if(overview){
        const elevation=.56+clamp(pitch,.43)
        const distance=6.8/Math.sin(Math.atan(Math.tan(cam.fov*Math.PI/360)*Math.min(1,cam.aspect)))
        const depth=distance*Math.cos(elevation)
        cam.position.set(-depth*Math.sin(yaw),1.1+distance*Math.sin(elevation),depth*Math.cos(yaw))
        cam.lookAt(0,1.1,0)
        if(scene.fog instanceof T.FogExp2)scene.fog.density*=Math.min(.85,10/distance)
      }else if(front){
        // Follow the avatar's facing direction, leaving nods and shakes
        // independent of the camera so the player can see the gesture.
        const facing=seatAngle+headYaw(wrap(look))
        const elevation=Math.max(.08,Math.min(.72,.08+incline+Math.max(0,back-3.5)*.045))
        focus.copy(cam.position)
        // Frame the face below the phase banner at close range.
        focus.y=(1.42+Math.max(0,cameraBack.Far-back)*.19)*(1-down)
        cam.position.x+=Math.sin(facing)*back
        cam.position.z-=Math.cos(facing)*back
        cam.position.y+=Math.tan(elevation)*back
        cam.lookAt(focus)
        treePlane.normal.set(-Math.sin(facing),0,Math.cos(facing))
      }else if(third){
        // Intersect the player's horizontal gaze with the circle of seats.
        // Keep the camera on the head's centerline. Raise it just enough
        // for the sight line to clear the hood when looking at a neighbor.
        const dx=Math.sin(heading),dz=-Math.cos(heading)
        const distance=Math.max(1.95,10*Math.cos(look))
        const height=Math.max(back*.43,1.1*(1+back/distance))
        const angle=Math.min(incline,.38)
        const depth=back*Math.cos(angle)+height*Math.sin(angle)
        focus.copy(cam.position)
        focus.x+=dx*distance*Math.cos(angle)
        focus.z+=dz*distance*Math.cos(angle)
        focus.y+=distance*Math.sin(angle)
        focus.lerp(people[anchor].root.position,down)
        cam.position.x-=dx*depth
        cam.position.z-=dz*depth
        cam.position.y+=height*Math.cos(angle)-back*Math.sin(angle)
        cam.lookAt(focus)
      }else cam.rotation.set(T.MathUtils.lerp(pitch,-Math.PI/2,down),-heading,0,'YXZ')
      cam.updateMatrixWorld()
      // In external views the local seat is centered. Keep its editable name
      // above the head without covering the lobby banner or the action buttons.
      if(lobbyName&&third){
        const self=people[v.id]
        point.copy(self.root.position)
        point.y=self.animal==='Rabbit'||self.animal==='Deer'?2.7:2.4
        point.project(cam)
        const y=(1-point.y)*innerHeight/2
        const scale=Math.tan(cam.fov*Math.PI/360)
        const clearance=Math.min(innerHeight*.25,innerHeight/(2*scale*back))
        const anchor=T.MathUtils.clamp(y,lobbyName.top,lobbyName.bottom-clearance)
        if(anchor!==y){
          cam.rotateX(Math.atan(point.y*scale)-Math.atan((1-2*anchor/innerHeight)*scale))
          cam.updateMatrixWorld()
        }
        lobbyName.button.style.setProperty('--head-y',(anchor-7).toFixed(2)+'px')
      }
      const aimX=cursor?cursor.x*2/innerWidth-1:0
      const aimY=cursor?1-cursor.y*2/innerHeight:0
      let target=-1,min=Infinity
      const events=v.dayEvents.length?v.dayEvents:v.nightEvents
      const prisoner=v.detained?v.id:v.interrogation
      if(lastEvents!==events||lastPrisoner!==prisoner){
        lastPrisoner=prisoner
        lastEvents=events
        statuses=nightBadges(events,prisoner)
      }
      people.forEach(({animal,root,head,label,relations,caption,meter,body,spirit,setSilhouette,pose,action,skipBadge,icons},i)=>{
        const skipText=v.visibleSkips.includes(i)?translate(prefs.language,'Skipped'):''
        if(skipBadge.textContent!==skipText)skipBadge.textContent=skipText
        root.visible=ring.includes(i)&&(third||i!==v.id)
        if(!root.visible){label.hidden=true;return}
        const dead=!v.alive[i]
        if(dead!==spirit.visible){
          spirit.visible=dead
          body.visible=head.visible=!dead
          label.classList.toggle('ghost',dead)
        }
        const moving=(watching||!menu)&&v.visibleMotion.includes(i)
        const packMember=v.pack.includes(v.id)&&v.pack.includes(i)
        people[i].setMasked(night&&!dead&&moving&&packMember)
        setSilhouette(night,night&&!dead&&!moving)
        const choice=i===v.id&&preview>=0?preview:moving&&!dead?v.actions[i]:undefined
        const vote=v.phase==='Voting'
        const pointing=choice!=null&&!vote&&(v.alive[choice]||night&&v.channel==='Ghosts')
        const human=v.humans.includes(i),speaking=moving&&speechLevels[i]>0
        const a=human?yaws[i]:Math.sin(t*.84+i*6.8)*.72
        const b=human?pitches[i]:Math.sin(t*1.28+i)*.095
        const motion=motions[i]
        if(dead){
          animateSpirit(spirit,spiritGeometry.attributes.position,moving?motion:null,ms,i,headYaw(a),b)
        }else{
          if(moving){
            const angle=motion.angle(ms)
            const nod=motion.kind==='nod'?angle:0
            const shake=motion.kind==='shake'?angle:0
            rotation.setFromEuler(euler.set(-b+nod,-headYaw(a,shake),-clamp(a*.076,.095),'YXZ'))
            head.quaternion.slerp(rotation,1-Math.exp(-(angle?34:14)*dt))
          }else head.quaternion.identity()
          head.position.y=1.72+(moving?Math.sin(t*2+i)*.014:0)
        }
        pose(pointing?people[choice].root.position:undefined,dt,!moving||dead,moving?t+i:0)
        // Use a fixed seat anchor so breathing and ghost bobbing never move the tag.
        point.copy(root.position);point.y=dead?1.76:1.72;point.project(cam)
        const d=Math.hypot((point.x-aimX)*cam.aspect,point.y-aimY)
        if(Math.abs(point.z)<=1&&Math.abs(point.x)<=1&&Math.abs(point.y)<=1&&d<min&&!watching&&selectable(v,i)){
          min=d;target=i
        }
        point.copy(root.position);point.y=i===v.id&&!front?2.05:2.56
        point.project(cam)
        const hidden=!prefs.labels||(lobbyName&&i===v.id)||watching&&i===follow||(front&&i===v.id&&targetBack<cameraBack.Far)||
          Math.abs(point.z)>1||Math.abs(point.x)>1.25||Math.abs(point.y)>1.15
        if(label.hidden!==hidden)label.hidden=hidden
        if(hidden)return
        // Preserve subpixel motion without adding lag relative to the 3D scene.
        const x=((point.x+1)*innerWidth/2).toFixed(2)
        const tall=!dead&&(animal==='Rabbit'||animal==='Deer')
        const y=((1-point.y)*innerHeight/2-(tall?14:0)).toFixed(2)
        label.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-50%)'
        const name=v.names[i]
        const kinds=reportOpen?undefined:statuses[i]
        const key=kinds?kinds.join(',')+'|'+prefs.language+'|'+name:''
        if(icons.dataset.key!==key){
          icons.dataset.key=key
          icons.replaceChildren(...(kinds??[]).map(kind=>{
            const icon=document.createElement('span')
            icon.className='night-status'
            icon.dataset.kind=kind
            icon.setAttribute('role','img')
            icon.setAttribute('aria-label',translate(prefs.language,outcomes[kind].message,name))
            icon.style.backgroundImage=`url("${statusIconUrl(kind)}")`
            return icon
          }))
        }
        const showMarkers=i!==v.id&&(!dead||!!kinds)
        const wolf=showMarkers&&packMember
        const lover=showMarkers&&v.couple.includes(i)
        const relationKey=wolf||lover?prefs.language+(wolf?'w':'')+(lover?'l':''):''
        if(relations.dataset.key!==relationKey){
          relations.dataset.key=relationKey
          relations.replaceChildren()
          for(const kind of ['wolf','lover'] as const){
            if(!(kind==='wolf'?wolf:lover))continue
            const icon=document.createElement('span')
            icon.className='relation-icon '+kind
            icon.setAttribute('role','img')
            icon.setAttribute('aria-label',translate(prefs.language,kind==='wolf'?'Wolf team':'Lovers'))
            relations.append(icon)
          }
        }
        if(caption.data!==name)caption.data=name
        const status=choice==null?'':vote?translate(prefs.language,choice===spare?'No':'Yes'):
          translate(prefs.language,v.confirmedNominations.includes(i)?'nominateName':'pointingAtName',v.names[choice])
        if(action.textContent!==status)action.textContent=status
        if(speaking)meter.style.setProperty('--level',String(.35+.65*speechLevels[i]/255))
        label.classList.toggle('self',i===v.id)
        label.classList.toggle('speaking',speaking)
      })
      if(snapped>=0)target=snapped
      else if(!watching&&!menu&&v.alive[v.id]){
        aimRay.setFromCamera(aim.set(aimX,aimY),cam)
        const seat=people[v.id].root.position
        if(aimRay.ray.intersectPlane(ground,point)&&point.distanceToSquared(seat)<=.74**2){
          const allowed=v.phase==='Discussion'||((night||v.phase==='Nomination')&&v.choice==null&&v.targets.includes(v.id))
          // Never redirect a blocked self-action to the closest other seat.
          target=allowed?v.id:-1
          feet.visible=allowed
          feet.position.copy(seat).y=.045
        }
      }
      updateSight(cam,people,follow??(menu?-1:target))
      if(target!==last){
        if(last>=0)people[last].label.classList.remove('target')
        if(target>=0)people[target].label.classList.add('target')
        last=target;onTarget(target)
      }
      renderer.render(scene,cam)
    }
  }
}
