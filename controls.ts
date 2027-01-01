import {seats,type View} from './match.ts'

// Seats are equally spaced on a circle. From another seat the angle
// between adjacent players is half their angle at the fire.
export function bearing(me:number,id:number,roster=seats){
  const count=roster.length
  return (((roster.indexOf(id)-roster.indexOf(me)+count)%count)/count-.5)*Math.PI
}
export function selectable(view:View,id:number){
  if(id===view.id)return false
  if(view.phase==='Voting'&&view.dayTargets.length)return view.dayTargets.includes(id)
  return view.targets.length?view.targets.includes(id):!!view.alive[id]
}
export function nextSeat(view:View,current:number,step:-1|1){
  const count=view.roster.length
  const origin=view.roster.indexOf(selectable(view,current)?current:view.id)
  for(let n=1;n<=count;n++){
    const id=view.roster[(origin+n*step+count)%count]
    if(selectable(view,id))return id
  }
  return -1
}

// Limit the resting pose first so looking behind never consumes the shake.
export function headYaw(look:number,shake=0){
  const limit=1.53
  const resting=Math.max(-limit,Math.min(limit,look))
  return Math.max(-limit,Math.min(limit,resting+shake))
}

export type Gesture='nod'|'shake'
export const normalPeriod=560
export const fastestPeriod=180
export class Motion {
  kind:Gesture='nod'
  period=normalPeriod
  private start=-Infinity
  private cycles=1
  private lastTap=-Infinity

  play(kind:Gesture,now:number,period?:number){
    const elapsed=now-this.lastTap
    const same=this.kind===kind
    const phase=(now-this.start)/this.period
    // Continue the current swing when tapping quickly, without resetting
    // the head to neutral on every key down.
    const progress=same&&phase<this.cycles?phase:0
    this.period=period??(same?Math.max(fastestPeriod,Math.min(normalPeriod,elapsed)):normalPeriod)
    this.kind=kind
    this.start=now-progress*this.period
    this.cycles=Math.ceil(progress)+1
    this.lastTap=now
    return this.period
  }
  cyclePhase(now:number){
    const phase=(now-this.start)/this.period
    return phase>=0&&phase<this.cycles?phase%1:0
  }
  angle(now:number){
    const phase=this.cyclePhase(now)
    const wave=Math.sin(phase*Math.PI*2)
    return this.kind==='nod'?wave*.37:wave*(Math.PI/3)
  }
}
