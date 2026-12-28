import {count,type Match} from './match.ts'

// Motion uses a separate unordered channel. Discard poses from a previous group.
const header=4
function packet(token:number,size:number){
  const bytes=new Uint8Array(header+size)
  new DataView(bytes.buffer).setUint32(0,token)
  return bytes
}
export function readMotion(bytes:Uint8Array,token:number,size:number){
  if(bytes.length!==header+size||new DataView(bytes.buffer,bytes.byteOffset).getUint32(0)!==(token>>>0))return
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
    if(game.alive[i]||game.phase==='Night')writePose(bytes,k,yaws[i],pitches[i])
    bytes[k+2]=game.canHear(viewer,i)?speechLevels[i]:0
  }
  return bytes
}

// Spectators get head angles only, without voice levels or game actions.
export function spectatorPacket(night:boolean,humans:number[],yaws:number[],pitches:number[]){
  const bytes=packet(Number(night),count*2)
  for(const i of humans)writePose(bytes,header+i*2,yaws[i],pitches[i])
  return bytes
}
