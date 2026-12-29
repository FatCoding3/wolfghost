import {MathUtils,type BufferAttribute,type InterleavedBufferAttribute,type Mesh} from 'three'
import type {Motion} from './controls.ts'

// A small lift before the dip and a softer rebound afterwards.
function pulse(u:number,center:number,width:number){
  const d=(u-center)/width
  return Math.exp(-d*d)
}
function swing(motion:Motion,ms:number){
  const u=motion.cyclePhase(ms)
  if(!u)return 0
  if(motion.kind==='shake')return .77*Math.sin(2*Math.PI*u)*Math.sin(Math.PI*u)**.65
  return -.095*pulse(u,.16,.105)+.41*pulse(u,.47,.175)-.065*pulse(u,.76,.12)
}

export function animateSpirit(spirit:Mesh,rest:BufferAttribute|InterleavedBufferAttribute,
  motion:Motion|null,ms:number,seat:number,yaw:number,pitch:number){
  const pos=spirit.geometry.attributes.position
  if(!motion){
    if(spirit.userData.animated){
      pos.array.set(rest.array)
      pos.needsUpdate=true
      spirit.userData.animated=false
    }
    spirit.position.y=1.76
    spirit.rotation.set(0,0,0)
    return
  }
  spirit.userData.animated=true
  const t=ms/1000,beat=t*2.35+seat
  const shake=motion.kind==='shake'
  const now=swing(motion,ms)
  // Keep the tail a fraction of a swing behind even at the fastest tap rate.
  const delay=motion.period/800
  const lag=swing(motion,ms-210*delay)-.56*now
  spirit.position.y=1.76+.072*Math.sin(beat)-(shake?0:.078*now)
  spirit.rotation.set(-pitch,-yaw,0)
  for(let i=0;i<pos.count;i++){
    const x=rest.getX(i),y=rest.getY(i),z=rest.getZ(i)
    const tail=MathUtils.smoothstep(-y,.27,1.14)
    const head=MathUtils.smoothstep(y,-1.05,-.27)
    const angle=head===1?now:head*swing(motion,ms-135*delay*(1-head))
    const c=Math.cos(angle),s=Math.sin(angle)
    let X=x,Y=y,Z=z
    if(shake){
      X=x*c-z*s+tail*.099*lag
      Z=x*s+z*c
    }else{
      Y=y*c-z*s
      Z=y*s+z*c+tail*.24*lag
    }
    if(tail){
      X+=tail*.047*Math.sin(beat+Y*1.7)
      Y+=tail*(.034*Math.sin(t*3.14+seat+x*5+z*3)-.061*Math.sin(beat+.76))
      Z+=tail*.042*Math.cos(beat+Y*2)
    }
    pos.setXYZ(i,X,Y,Z)
  }
  pos.needsUpdate=true
}
