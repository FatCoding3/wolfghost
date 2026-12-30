import {count} from './match.ts'

export const volumeDefaults={
  master:100,music:30,ambience:50,effects:70,interfaceVolume:50,
  volume:100,livingVolume:100,ghostVolume:100,waitingVolume:100,micVolume:100
}
export type Volumes=typeof volumeDefaults
export function validPercent(value:unknown):value is number{
  return typeof value==='number'&&Number.isInteger(value)&&value>=0&&value<=100
}

// Track order in the host's WebRTC offer.
export const voiceGroups=['livingVolume','ghostVolume','waitingVolume'] as const
export function voiceGroup(id:number,alive:boolean){
  return id>=count?2:alive?0:1
}
