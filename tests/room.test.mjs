import {test} from 'node:test'
import assert from 'node:assert/strict'
import {InvitationRoom} from '../relay/room.mjs'
import {privateIce} from '../ice.ts'

function roomFixture(){
  const kv=new Map(),sockets=[]
  kv.put=kv.set
  const ctx={
    storage:{kv,setAlarm(){},deleteAll(){kv.clear()}},
    getWebSockets:tag=>sockets.filter(s=>!tag||s.state.id===tag)
  }
  const add=id=>{
    const ws={
      readyState:1,state:{id,messages:0},received:[],
      send(raw){this.received.push(JSON.parse(raw))},
      close(){this.readyState=3},
      serializeAttachment(state){this.state=structuredClone(state)},
      deserializeAttachment(){return structuredClone(this.state)}
    }
    sockets.push(ws)
    return ws
  }
  return {add,room:new InvitationRoom(ctx,{TURN_KEY_ID:'test',TURN_KEY_API_TOKEN:'test'})}
}

test('guest code never sends a password or grants credentials in the response',async t=>{
  const token=crypto.randomUUID()
  const fetch=t.mock.method(globalThis,'fetch',async()=>Response.json({ticket:token,code:'ABC234'}))
  const join=await privateIce('https://example.org/ice','unused',undefined,'ABC234')
  const options=fetch.mock.calls[0].arguments[1]
  assert.equal(options.headers.Authorization,undefined)
  assert.equal(options.body,'ABC234')
  assert.equal(join.config,undefined)
  assert.equal(join.ticket,'ABC234.'+token)
  assert.equal(join.socketURL,'wss://example.org/room')
})
test('the code stays valid with a connected host and dies on disconnect',async()=>{
  const {room,add}=roomFixture()
  const post=path=>room.fetch(new Request('https://room/'+path,{method:'POST'}))
  assert.equal(post('join').status,404)
  assert.equal(post('create').status,200)
  const host=add('host'),guest=add(crypto.randomUUID())
  assert.equal(post('create').status,409)
  await room.alarm()
  assert.equal(post('join').status,200)
  assert.equal(guest.readyState,1)
  host.close()
  await room.webSocketClose(host)
  assert.equal(guest.readyState,3)
  assert.equal(post('join').status,404)
})
test('only the host can start a waiting guest and signals stay isolated',async t=>{
  const {room,add}=roomFixture()
  const host=add('host'),id=crypto.randomUUID(),guest=add(id),other=add(crypto.randomUUID())
  const send=(ws,type,data)=>room.webSocketMessage(ws,JSON.stringify({id,type,data}))
  const provider=t.mock.method(globalThis,'fetch',async()=>Response.json({iceServers:[{username:'u',credential:'p'}]}))
  await send(host,'wait',{position:1,reason:'playing'})
  await send(other,'start')
  assert.equal(provider.mock.callCount(),0)
  assert.equal(guest.received[0].data.position,1)
  await send(host,'start')
  assert.equal(provider.mock.callCount(),1)
  assert.equal(guest.received[1].data.credential,'p')
  await send(guest,'signal',{type:'answer',sdp:'test'})
  assert.equal(host.received.at(-1).data.sdp,'test')
  assert.equal(other.received.length,0)
  await send(guest,'signal',{candidate:'candidate:x typ host'})
  assert.equal(guest.readyState,3)
})
