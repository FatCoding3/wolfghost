import {count,seats,type Match} from './match.ts'
import {animals,type Profile} from './profiles.ts'

export const maxWaiting=64
export const hostWaitingSeat=count+maxWaiting
export const pendingSeat=hostWaitingSeat+1
// Seat zero stays reserved so the host can always return from the waiting room.
export function guestSeat(game:Match){
  if(game.phase==='Lobby')return seats.find(i=>i!==0&&!game.roster.includes(i))
}
export type WaitingSeat=Profile & {id:number}
export type WaitingView={
  id:number,table:(WaitingSeat & {bot:boolean,alive:boolean})[],lobby:boolean,night:boolean,queued:boolean
}
export function waitingSeat(id:number,profile?:Profile):WaitingSeat{
  const animal=animals[(id-count)%animals.length]
  return {id,...(profile??{name:animal+' '+(id-count+1),animal,color:(id*7+2)%count})}
}
// Keep the spectator roster separate from role and action data. Never send a player's View.
export function waitingTable(game:Match){
  return {
    lobby:game.phase==='Lobby',night:game.isNight,
    table:game.roster.map(i=>({id:i,bot:game.bots.includes(i),alive:game.alive[i],name:game.names[i],animal:game.looks[i].animal,color:game.looks[i].color}))
  }
}
export function roomCanHear(match:Match,listener:number,speaker:number){
  if(listener===speaker||listener>=pendingSeat||speaker>=pendingSeat)return false
  if(listener<count&&speaker<count)return match.canHear(listener,speaker)
  if(speaker<count)return match.allowed(speaker)
  return listener>=count||match.phase==='Lobby'
}
