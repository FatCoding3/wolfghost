import {test} from 'node:test'
import assert from 'node:assert/strict'
import {ReconnectSeats} from '../reconnect.ts'
import {Match,seats} from '../match.ts'
import {startPlaying} from './start-playing.mjs'

test('only the original seat key restores a disconnected player before 30 seconds',()=>{
  const room=new ReconnectSeats()
  const key=room.reserve(3)
  room.offline(3,1000)
  assert.equal(room.resume('wrong',2000),undefined)
  assert.deepEqual([...room.waiting],[3])
  assert.equal(room.resume(key,30999),3)
  assert.deepEqual([...room.waiting],[])
  assert.deepEqual(room.expired(31000),[])
  room.release(3)
  const replacement=room.reserve(3)
  room.offline(3,40000)
  assert.equal(room.resume(key,40001),undefined)
  assert.equal(room.resume(replacement,40002),3)
})

test('a timeout removes the missing player and their lover only once',()=>{
  const g=new Match(),room=new ReconnectSeats()
  startPlaying(g)
  g.roles.fill('Villager')
  g.roles[0]='Werewolf'
  g.lovers=[2,3]
  const key=room.reserve(2)
  room.reserve(4)
  room.offline(2,0)
  room.offline(4,1000)
  room.offline(2,1500)
  const expire=now=>{
    for(const id of room.expired(now))g.disconnect(id,seats.filter(i=>i!==id))
  }
  expire(29999)
  assert.ok(g.alive[2]&&g.alive[3])
  assert.equal(room.resume(key,30000),undefined)
  expire(30000)
  assert.ok(!g.alive[2]&&!g.alive[3]&&g.alive[4])
  assert.deepEqual(room.expired(30001),[])
  assert.deepEqual(room.expired(31000),[4])
})
