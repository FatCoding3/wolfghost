import {count} from './match.ts'

export const volumeDefaults={
  master:100,music:30,ambience:50,effects:70,interfaceVolume:50,
  volume:100,livingVolume:100,ghostVolume:100,micVolume:100
}
export type Volumes=typeof volumeDefaults
export type ListenerMix={living:number,ghosts:number,players:number[]}
export function validPercent(value:unknown):value is number{
  return typeof value==='number'&&Number.isInteger(value)&&value>=0&&value<=100
}
export function validMix(mix:unknown):mix is ListenerMix{
  if(!mix||typeof mix!=='object')return false
  const {living,ghosts,players}=mix as ListenerMix
  return validPercent(living)&&validPercent(ghosts)&&Array.isArray(players)&&players.length===count&&players.every(validPercent)
}
export function speakerGain(mix:ListenerMix|undefined,id:number,speakerAlive:boolean,listenerAlive:boolean){
  if(!mix)return 1
  if(listenerAlive)return mix.players[id]/100
  return (speakerAlive?mix.living:mix.ghosts)*mix.players[id]/10000
}
