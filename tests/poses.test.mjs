import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match,count} from '../match.ts'
import {posePacket,readMotion,roomPacket,spectatorPacket} from '../poses.ts'

test('each link drops late and duplicate poses while tolerating gaps',()=>{
  const first={},second={}
  const old=posePacket(1,0,0)
  const late=posePacket(1,.2,0)
  const latest=posePacket(1,.4,0)
  assert.ok(readMotion(old,1,2,first))
  assert.ok(readMotion(latest,1,2,first))
  assert.equal(readMotion(late,1,2,first),undefined)
  assert.equal(readMotion(latest,1,2,first),undefined)
  assert.ok(readMotion(late,1,2,second))
})

test('invalid frames do not advance the cursor across spectator and seat changes',()=>{
  const cursor={},game=new Match(),angles=Array(count).fill(0)
  const watch=()=>spectatorPacket(game,[0],angles,angles,new Uint8Array(count))
  const old=watch()
  const room=roomPacket(game,1,[0],angles,angles,new Uint8Array(count))
  const next=watch()
  assert.equal(readMotion(next,game.token,count*3,cursor),undefined)
  assert.equal(readMotion(next,~game.token,count*2,cursor),undefined)
  assert.ok(readMotion(room,game.token,count*3,cursor))
  assert.equal(readMotion(old,~game.token,count*3,cursor),undefined)
  assert.ok(readMotion(next,~game.token,count*3,cursor))
})

test('sequence rollover accepts zero and rejects delayed pre-rollover poses',()=>{
  const cursor={}
  function receive(sequence){
    const bytes=posePacket(1,0,0)
    new DataView(bytes.buffer).setUint32(4,sequence)
    return readMotion(bytes,1,2,cursor)
  }
  assert.ok(receive(0xffffffff))
  assert.ok(receive(0))
  assert.equal(receive(0xfffffffe),undefined)
  assert.ok(receive(1))
})
