import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Voice} from '../voice.ts'
import {Match,seats} from '../match.ts'

function setup(t){
  let now=0
  t.mock.method(performance,'now',()=>now)
  const voice=new Voice()
  voice.mic={enabled:false}
  voice.muted=false
  // Minimal audio graph with a continuously speaking remote participant.
  const node=()=>({connect(to){return to},disconnect(){},gain:{},pan:{setTargetAtTime(){}}})
  voice.context={createGain:node,createStereoPanner:node}
  voice.buses.set(0,node())
  voice.sources.set(1,{node:node(),meter:{getFloatTimeDomainData(samples){samples.fill(.3)}},level:0})
  const match=new Match()
  match.roles.fill('Villager')
  match.alive.fill(true)
  match.alive[0]=match.alive[1]=false
  const gate=()=>voice.gate(match.view(0,seats,true))
  const update=()=>voice.update(match,[])
  return {voice,match,gate,update,advance:ms=>now+=ms}
}

test('pause routing and speaking indicators without muting the mic at every night boundary even for unchanged Ghosts',t=>{
  const {voice,match,gate,update,advance}=setup(t)
  match.enter('Discussion','',30)
  gate()
  assert.deepEqual(update(),[1])
  for(const step of ['Pairing','Lovers','Hunt','Discussion','Hunt','Discussion']){
    if(step==='Discussion')match.enter('Discussion','',30)
    else match.night(step)
    gate()
    assert.equal(voice.mic.enabled,true)
    assert.deepEqual(update(),[])
    assert.equal(voice.sources.get(1).level,0)
    assert.equal(voice.paths.size,0)
    advance(999)
    gate()
    assert.equal(voice.mic.enabled,true)
    assert.deepEqual(update(),[])
    advance(1)
    assert.deepEqual(update(),[1])
    assert.equal(voice.paths.size,1)
    assert.equal(voice.mic.enabled,true)
  }
})

test('fast night transitions restart the pause and preserve an open mic across channels',t=>{
  const {voice,match,gate,update,advance}=setup(t)
  match.alive.fill(true)
  match.lovers=[0,1]
  match.roles[0]=match.roles[1]='Werewolf'
  match.night('Pairing')
  gate()
  assert.equal(voice.mic.enabled,false)
  assert.equal(voice.muted,false)
  match.night('Lovers')
  gate()
  assert.equal(voice.mic.enabled,true)
  advance(400)
  match.night('Hunt')
  gate()
  advance(600)
  assert.deepEqual(update(),[])
  assert.equal(voice.mic.enabled,true)
  advance(400)
  assert.deepEqual(update(),[1])
  match.enter('Discussion','',30)
  gate()
  assert.equal(voice.mic.enabled,true)
  assert.deepEqual(update(),[])
  advance(1000)
  assert.deepEqual(update(),[1])
})

test('leaving interrogation preserves manual mute and held push-to-talk',t=>{
  const {voice,match,gate}=setup(t)
  match.alive.fill(true)
  match.roles[0]='Officer'
  for(const mode of ['open','muted','held']){
    match.enter('Discussion','',30)
    match.prisoners.set(0,1)
    match.officers.set(1,0)
    match.night('Hunt')
    assert.equal(match.channel(0),'Interrogation')
    voice.muted=mode==='muted'
    voice.push=voice.pressed=mode==='held'
    gate()
    match.enter('Discussion','',30)
    gate()
    assert.equal(voice.mic.enabled,mode!=='muted')
    assert.equal(voice.muted,mode==='muted')
  }
})

test('push-to-talk stays pressed and daytime transitions keep their shorter pause',t=>{
  const {voice,match,gate,update,advance}=setup(t)
  voice.push=true
  match.enter('Discussion','',30)
  gate()
  voice.pressed=true
  gate()
  match.enter('Nomination','',30)
  gate()
  advance(649)
  assert.deepEqual(update(),[])
  assert.equal(voice.mic.enabled,true)
  advance(1)
  assert.deepEqual(update(),[1])
  match.night('Hunt')
  gate()
  assert.equal(voice.mic.enabled,true)
  assert.deepEqual(update(),[])
  voice.pressed=false
  gate()
  advance(1000)
  assert.deepEqual(update(),[1])
  assert.equal(voice.mic.enabled,false)
})
