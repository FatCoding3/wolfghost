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
  voice.groupGains=[node(),node(),node()]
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

test('waiting guest hears living discussion and waiting voices while host still hears ghosts',t=>{
  const {voice,match,gate,update}=setup(t)
  const listener=seats.length
  match.alive[2]=true
  match.enter('Discussion','',30)
  gate()
  voice.outputs.set(listener,{})
  voice.buses.set(listener,voice.groupGains)
  const gain={setTargetAtTime(v){this.value=v},setValueAtTime(v){this.value=v}}
  voice.sources.set(2,{...voice.sources.get(1),element:{},node:{...voice.sources.get(1).node,gain,context:{currentTime:0}}})
  voice.sources.set(listener+1,voice.sources.get(1))
  voice.setPlayerLevels(seats.map(i=>i===2?50:100))
  update()
  // The host is a ghost and hears both players, but cannot hear the waiting guest.
  const routes=()=>Array.from(voice.paths.values(),path=>path.group)
  assert.deepEqual(routes(),[1,0,0,2])
  assert.equal(gain.value,.5)
  voice.setPlayerLevels(seats.map(i=>i===2?0:100))
  update()
  assert.equal(gain.value,0)
  assert.deepEqual(routes(),[1,2])
  voice.setPlayerLevels(seats.map(i=>i===2?50:100))
  match.alive[2]=false
  update()
  assert.equal(gain.value,.5)
  assert.deepEqual(routes().sort(),[1,1,2])
})

test('group sliders adjust local gain without changing outgoing levels',t=>{
  const {voice}=setup(t)
  const values=[]
  voice.groupGains=Array.from({length:3},(_,i)=>({context:{currentTime:0},gain:{setTargetAtTime:v=>values[i]=v}}))
  voice.setGroupVolumes({livingVolume:80,ghostVolume:30,waitingVolume:0})
  assert.deepEqual(values,[.8,.3,0])
})

test('a spectator taking a seat keeps all three tracks but loses the old routing',t=>{
  const {voice}=setup(t)
  let stopped=0
  const outputs=Array.from({length:3},()=>({stream:{getTracks:()=>[{stop:()=>stopped++}]}}))
  const listener=seats.length
  voice.outputs.set(listener,outputs)
  voice.move(listener,3)
  assert.equal(voice.outputs.get(3),outputs)
  assert.equal(voice.outputs.has(listener),false)
  assert.equal(stopped,0)
  voice.remove(3)
  assert.equal(stopped,3)
})
