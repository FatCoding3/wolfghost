import {waitingCanReceive} from './waiting.ts'
import {count,type Match} from './match.ts'

// Motion uses a separate unordered channel. Discard poses from a previous group.
export const motionHz=30
const header=8
let sequence=0
function packet(token:number,size:number){
  const bytes=new Uint8Array(header+size)
  const view=new DataView(bytes.buffer)
  view.setUint32(0,token)
  view.setUint32(4,sequence)
  sequence=(sequence+1)>>>0
  return bytes
}
// Keep one cursor per incoming link across phase and spectator transitions.
// Gaps are expected since room packets are built separately for each viewer.
type MotionCursor={last?:number}
export function readMotion(bytes:Uint8Array,token:number,size:number,cursor:MotionCursor){
  if(bytes.length!==header+size)return
  const view=new DataView(bytes.buffer,bytes.byteOffset)
  if(view.getUint32(0)!==(token>>>0))return
  const next=view.getUint32(4)
  if(cursor.last!==undefined){
    const delta=(next-cursor.last)>>>0
    if(delta===0||delta>=0x80000000)return
  }
  cursor.last=next
  return bytes.subarray(header)
}
function writePose(bytes:Uint8Array,k:number,yaw:number,pitch:number){
  bytes[k]=128+Math.round(yaw*127/Math.PI)
  bytes[k+1]=128+Math.round(pitch*127/.68)
}
export function posePacket(token:number,yaw:number,pitch:number){
  const bytes=packet(token,2)
  writePose(bytes,header,yaw,pitch)
  return bytes
}
export function roomPacket(game:Match,viewer:number,humans:number[],yaws:number[],pitches:number[],speechLevels:Uint8Array){
  const bytes=packet(game.token,count*3)
  for(const i of humans){
    if(!game.seesMotion(viewer,i))continue
    const k=header+i*3
    writePose(bytes,k,yaws[i],pitches[i])
    bytes[k+2]=game.canHear(viewer,i)?speechLevels[i]:0
  }
  return bytes
}

// Distinguish the public stream from a seat's packets, even in the same turn.
export function spectatorPacket(game:Match,humans:number[],yaws:number[],pitches:number[],speechLevels:Uint8Array){
  if(game.isNight)return
  const bytes=packet(~game.token,count*3)
  for(const i of humans)if(game.alive[i]){
    const k=header+i*3
    writePose(bytes,k,yaws[i],pitches[i])
    if(waitingCanReceive(game,i))bytes[k+2]=speechLevels[i]
  }
  return bytes
}
