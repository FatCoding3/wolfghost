import {count, type Match} from './match.ts'
import {animals,type Profile} from './profiles.ts'

export const maxWaiting=64
export const pendingSeat=count+maxWaiting
export type WaitingSeat=Profile & {id:number}
export type WaitingView={
  id:number,table:(WaitingSeat & {bot:boolean})[],lobby:boolean,night:boolean,queued:boolean
}
export function waitingSeat(id:number,profile?:Profile):WaitingSeat{
  const animal=animals[(id-count)%animals.length]
  return {id,...(profile??{name:animal+' '+(id-count+1),animal,color:(id*7+2)%count})}
}
// Keep the spectator roster separate from role and action data. Never send a player's View.
export function waitingTable(game:Match){
  return {
    lobby:game.phase==='Lobby',night:game.phase==='Night',
    table:game.roster.map(i=>({id:i,bot:game.bots.includes(i),name:game.names[i],animal:game.looks[i].animal,color:game.looks[i].color}))
  }
}
export function roomCanHear(match:Match,listener:number,speaker:number){
  if(listener===speaker||listener>=pendingSeat||speaker>=pendingSeat)return false
  if(listener<count&&speaker<count)return match.canHear(listener,speaker)
  return match.phase==='Lobby'||listener>=count&&speaker>=count
}
