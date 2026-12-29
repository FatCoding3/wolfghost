import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match,seats} from '../match.ts'
import {roles} from '../deck.ts'
import {announcement} from '../i18n.ts'
import {updateHistory} from '../history.ts'
import {startPlaying} from './start-playing.mjs'

function setup(){
  const g=new Match()
  assert.ok(startPlaying(g))
  g.roles.fill('Villager')
  g.roles.splice(0,5,'Wolf Mage','Werewolf','Seer','Fortune Teller','Officer')
  return g
}
const view=(g,id=0)=>g.view(id,seats,true)
const advance=g=>g.tick(seats,Infinity)

test('only Seers, Fortune Tellers and Hounds count as Snoops, even after joining the Lovers team',()=>{
  for(const role of roles){
    const g=setup()
    g.roles[2]=role
    g.lovers=[1,2]
    assert.ok(g.detectSnoop(0,2,g.token))
    const result=view(g).secret
    const yes=role==='Seer'||role==='Fortune Teller'||role==='Hound'
    assert.equal(result,yes?'Willow · Snoop':'Willow · Not a Snoop',role)
    assert.equal(announcement('vi',result),yes?'Willow · Kẻ soi mói':'Willow · Không phải Kẻ soi mói',role)
  }
})

test('a check before the bite is private, once a night and independent of the pack vote',()=>{
  const g=setup()
  const before=view(g)
  assert.ok(g.detectSnoop(0,3,g.token))
  const result=view(g)
  assert.deepEqual(result.mageTargets,[])
  assert.equal(result.choice,undefined)
  assert.equal(result.inspectedNight,1)
  assert.equal(g.detectSnoop(0,2,g.token),false)
  assert.equal(updateHistory([],before,result)[0].private,true)
  for(const id of seats.slice(1)){
    assert.equal(view(g,id).secret,'')
    assert.equal(view(g,id).actions[0],undefined)
    assert.equal(view(g,id).inspectedNight,-1)
  }
  assert.ok(g.choose(0,5,g.token))
  advance(g)
  assert.equal(g.alive[5],false)
  assert.equal(g.alive[3],true)
  advance(g);advance(g)
  assert.equal(g.detectSnoop(0,5,g.token),false)
  assert.ok(g.detectSnoop(0,2,g.token))
  assert.equal(view(g).inspectedNight,2)
})

test('checking after voting preserves the visible bite and survives a target disconnect',()=>{
  const g=setup()
  assert.ok(g.choose(0,6,g.token))
  assert.ok(view(g).mageTargets.includes(2))
  assert.ok(g.detectSnoop(0,2,g.token))
  assert.equal(view(g,1).actions[0],6)
  assert.equal(view(g).choice,6)
  g.disconnect(2,seats.filter(i=>i!==2))
  assert.equal(g.detectSnoop(0,3,g.token),false)
  assert.equal(view(g).secret,'Willow · Snoop')
  advance(g)
  assert.equal(g.alive[6],false)
})

test('the host rejects unauthorized, stale, self, daytime and detained checks',()=>{
  const g=setup()
  assert.equal(g.detectSnoop(1,2,g.token),false)
  assert.equal(g.detectSnoop(0,2,g.token-1),false)
  assert.equal(g.detectSnoop(0,0,g.token),false)
  assert.equal(g.detectSnoop(0,99,g.token),false)
  advance(g)
  assert.equal(g.detectSnoop(0,2,g.token),false)
  assert.ok(g.scheduleDetention(4,0,g.token))
  advance(g);advance(g)
  assert.equal(view(g).detained,true)
  assert.deepEqual(view(g).mageTargets,[])
  assert.equal(g.detectSnoop(0,2,g.token),false)
  assert.equal(view(g).secret,'')
})
