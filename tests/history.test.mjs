import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match,seats} from '../match.ts'
import {startPlaying} from './start-playing.mjs'
import {publicReports,updateHistory} from '../history.ts'

function setup(){
  const g=new Match()
  startPlaying(g)
  g.roles.fill('Villager')
  g.roles[0]='Werewolf'
  g.roles[1]='Witch'
  g.roles[2]='Hunter'
  return g
}
const view=(g,id=0)=>g.view(id,seats,true)
const advance=g=>g.tick(seats,Infinity)

test('history keeps all report rows across turns, without replaying snapshots, and clears in the lobby',()=>{
  const g=setup()
  const first=view(g)
  g.choose(0,3,g.token)
  g.choose(1,4,g.token)
  advance(g)
  const morning=view(g)
  let rows=updateHistory([],first,morning)
  assert.deepEqual(rows.map(r=>[r.kind,r.name,r.day,r.night]),[['bite',g.names[3],1,true],['poison',g.names[4],1,true]])
  assert.equal(updateHistory(rows,morning,view(g)),rows)
  advance(g)
  g.choose(0,5,g.token)
  advance(g)
  const vote=view(g)
  for(const id of g.living)g.choose(id,5,g.token)
  const second=view(g)
  rows=updateHistory(rows,vote,second)
  assert.equal(rows.length,3)
  assert.deepEqual([rows[0].day,rows[0].night,rows[0].kind,rows[0].role],[1,false,'hanged',undefined])
  assert.equal(updateHistory(rows,second,view(g)),rows)
  assert.deepEqual(updateHistory(rows,second,view(new Match())),[])
})

test('private Hunter notices stay local and the public report arrives after the shot',()=>{
  const g=setup()
  const wolf=view(g),hunter=view(g,2)
  g.choose(0,2,g.token)
  advance(g)
  const beforeShot=view(g,2)
  assert.deepEqual(updateHistory([],wolf,view(g)),[])
  const rows=updateHistory([],hunter,beforeShot)
  assert.equal(rows.length,1)
  assert.equal(rows[0].private,true)
  assert.equal(updateHistory(rows,beforeShot,view(g,2)),rows)
  g.choose(2,5,g.token)
  assert.equal(g.phase,'Discussion')
  assert.deepEqual(updateHistory(rows,beforeShot,view(g,2)).map(r=>r.kind),['bite','shot','shot'])
})

test('holy water and no-majority results are remembered',()=>{
  const g=setup()
  g.roles[4]='Priest'
  advance(g)
  const morning=view(g)
  g.throwWater(4,6,g.token)
  const water=view(g)
  const rows=updateHistory([],morning,water)
  assert.equal(rows[0].name,g.names[4])
  assert.equal(updateHistory(rows,water,view(g)),rows)
  advance(g)
  const nominations=view(g)
  advance(g)
  const result=updateHistory(rows,nominations,view(g))
  assert.equal(result[0].text,'noMajority')
  assert.equal(result[0].day,1)
})

test('notification emphasis follows the name placeholder in either language',async()=>{
  const {noticeParts,announcementParts}=await import('../i18n.ts')
  assert.deepEqual(noticeParts('vi','theVillageVotedToHangName','Dân làng'),
    {before:'Dân làng đã bỏ phiếu treo cổ ',name:'Dân làng',after:'.'})
  assert.deepEqual(announcementParts('en','Seer is Seer.'),{before:'',name:'Seer',after:' is Seer.'})
  assert.deepEqual(announcementParts('vi','Mèo Mướp is Seer.'),{before:'',name:'Mèo Mướp',after:' là Tiên tri.'})
  assert.equal(noticeParts('en','nobodyDiedLastNight','Night').name,'')
})

test('a confirmed inspection is private, immediate and repeatable next night',()=>{
  const g=setup()
  g.roles[3]='Seer'
  g.roles[4]='Wolf Mage'
  g.roles[5]='Seer'
  const before=view(g,3)
  assert.ok(g.point(3,4,g.token))
  assert.equal(view(g,3).secret,'')
  assert.ok(g.choose(3,4,g.token))
  const first=view(g,3)
  assert.equal(first.phase,'Night')
  assert.equal(first.secret,g.names[4]+' · Unknown')
  for(const id of seats)if(id!==3)assert.equal(view(g,id).secret,'')
  const rows=updateHistory([],before,first)
  assert.equal(rows.length,1)
  assert.ok(rows[0].private)
  assert.deepEqual(updateHistory(rows,first,view(g,3)),rows)
  advance(g);advance(g);advance(g)
  const next=view(g,3)
  assert.ok(g.choose(3,4,g.token))
  const again=updateHistory(rows,next,view(g,3))
  assert.equal(again.length,2)
  assert.equal(again[0].day,2)
  g.disconnect(4,seats.filter(i=>i!==4))
  assert.equal(g.choose(3,1,g.token),false)
})

test('multiple attacks on a player share a single history entry',()=>{
  const g=setup()
  const before=view(g)
  for(const actor of [0,1])assert.ok(g.choose(actor,3,g.token))
  advance(g)
  const rows=updateHistory([],before,view(g))
  assert.equal(rows.length,1)
  assert.equal(rows[0].name,g.names[3])
  assert.deepEqual(rows[0].kinds,['bite','poison'])
})

test('holy water reports both outcomes with one icon, including a match-ending kill',()=>{
  for(const wolf of [true,false]){
    const g=setup()
    g.roles[4]='Priest'
    advance(g)
    const before=view(g)
    assert.ok(g.throwWater(4,wolf?0:6,g.token))
    const after=view(g)
    assert.equal(!!after.results,wolf)
    const cards=publicReports(before,after)
    assert.deepEqual(cards.map(c=>[c.kind,c.name,c.text]),[
      ['holy-water',g.names[wolf?0:4],wolf?'holyWaterSuccess':'holyWaterFailure']
    ])
    assert.deepEqual(publicReports(after,view(g)),[])
  }
})

test('holy water, a linked Hunter and a chain of shots each get one public card',()=>{
  const g=setup()
  g.roles[4]='Priest'
  g.roles[5]='Hunter'
  g.lovers=[4,2]
  advance(g)
  const before=view(g)
  assert.ok(g.throwWater(4,6,g.token))
  const first=view(g)
  assert.deepEqual(publicReports(before,first).map(r=>r.kind),['holy-water','heartbreak'])
  assert.ok(g.choose(2,5,g.token))
  assert.ok(g.choose(5,6,g.token))
  const after=view(g)
  assert.deepEqual(publicReports(first,after).map(r=>[r.kind,r.name]),[['shot',g.names[5]],['shot',g.names[6]]])
  assert.deepEqual(publicReports(after,view(g)),[])
})

test('a timeout and linked death get separate cards without replaying at dawn',()=>{
  const g=setup()
  g.lovers=[3,4]
  const before=view(g)
  g.disconnect(3,seats.filter(id=>id!==3))
  const after=view(g)
  assert.deepEqual(publicReports(before,after).map(r=>[r.kind,r.name,r.night]),[
    ['disconnected',g.names[3],true],['heartbreak',g.names[4],true]
  ])
  g.disconnect(4,seats.filter(id=>id!==3&&id!==4))
  assert.deepEqual(publicReports(after,view(g)),[])
  advance(g)
  assert.deepEqual(publicReports(after,view(g)).map(r=>r.kind),['quiet'])
})

test('ending a ballot with holy water keeps linked deaths out of the hanging report',()=>{
  const g=setup()
  g.roles[4]='Priest'
  g.roles[7]='Werewolf'
  g.lovers=[0,3]
  advance(g)
  g.nominees=[5,0]
  g.accused=0
  g.exileVotes.set(5,new Set(g.living))
  g.enter('Voting','',30)
  const before=view(g)
  assert.ok(g.throwWater(4,0,g.token))
  assert.deepEqual(publicReports(before,view(g)).map(r=>r.kind),['holy-water','heartbreak','hanged'])
})
