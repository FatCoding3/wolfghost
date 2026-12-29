import {test} from 'node:test'
import assert from 'node:assert/strict'
import {waitingTable} from '../waiting.ts'
import {Match,seats} from '../match.ts'
import {nightBadges,outcomes,reportCards,reportMessage,reportTitle} from '../nightEvents.ts'
import {translate,noticeParts} from '../i18n.ts'
import {existsSync} from 'node:fs'
import {startPlaying} from './start-playing.mjs'

function night(){
  const game=new Match()
  startPlaying(game)
  game.roles.fill('Villager')
  game.roles.splice(0,9,'Werewolf','Guardian','Witch','Serial Killer','Enchanter','Medium','Hunter','Officer','Missionary')
  return game
}
const events=(g,id=0)=>g.view(id,seats,true).nightEvents
const advance=g=>g.tick(seats,Infinity)

test('the public report shows both blocked attacks without exposing private actions',()=>{
  const g=night()
  for(const [actor,target] of [[0,10],[1,10],[2,10],[3,11],[4,12],[8,13]])assert.ok(g.choose(actor,target,g.token))
  assert.deepEqual(events(g),[])
  advance(g)
  const expected=[{kind:'sparedBite',target:10},{kind:'stab',target:11},{kind:'sparedPoison',target:10},{kind:'silence',target:12}]
  for(const id of seats)assert.deepEqual(events(g,id),expected)
  assert.deepEqual(nightBadges(events(g)),{10:['sparedBite','sparedPoison'],11:['stab'],12:['silence']})
  advance(g)
  assert.deepEqual(events(g),expected)
  advance(g)
  assert.deepEqual(events(g),[])
})

test('dawn waits for the last Hunter shot and includes linked deaths and revivals',()=>{
  const g=night()
  g.lovers=[10,11]
  g.alive[14]=false
  assert.ok(g.choose(5,14,g.token))
  assert.ok(g.choose(0,6,g.token))
  advance(g)
  assert.equal(g.phase,'Hunter shot')
  assert.deepEqual(events(g),[])
  assert.ok(g.choose(6,10,g.token))
  assert.deepEqual(events(g),[{kind:'bite',target:6},{kind:'revived',target:14},{kind:'shot',target:10},{kind:'heartbreak',target:11}])
})

test('a day interruption does not reopen or change the report',()=>{
  const g=night()
  g.roles[9]='Priest'
  g.lovers=[6,9]
  advance(g)
  const expected=[{kind:'quiet',target:-1}]
  assert.deepEqual(events(g),expected)
  assert.deepEqual(nightBadges(events(g)),{})
  assert.ok(g.throwWater(9,11,g.token))
  assert.equal(g.view(6,seats,true).isNight,false)
  assert.deepEqual(g.view(6,seats,true).waterResult,{victim:9,wolf:false})
  assert.equal(waitingTable(g).night,false)
  assert.deepEqual(events(g),expected)
  assert.ok(g.choose(6,12,g.token))
  assert.deepEqual(events(g),expected)
  assert.ok(g.scheduleDetention(7,13,g.token))
  advance(g);advance(g)
  assert.ok(g.choose(7,13,g.token))
  advance(g)
  assert.deepEqual(events(g),[{kind:'execution',target:13}])
})

test('each card has five seconds reserved until the last reader finishes',()=>{
  const g=night()
  g.choose(0,10,g.token)
  g.choose(2,11,g.token)
  advance(g)
  const deadline=g.deadline
  g.beginReport([0,2])
  assert.equal(g.deadline,deadline+10000)
  assert.equal(g.finishReport(0,g.token),false)
  assert.equal(g.finishReport(2,g.token-1),false)
  assert.equal(g.finishReport(2,g.token),true)
  assert.ok(g.deadline<=Date.now()+g.setup.durations.Discussion*1000)
})

test('every outcome has artwork and Vietnamese copy',()=>{
  for(const [kind,card] of Object.entries(outcomes)){
    assert.ok(existsSync(new URL('../status-icons/'+kind+'.svg',import.meta.url)))
    for(const text of [card.title,card.message])assert.notEqual(translate('vi',text,'X'),translate('en',text,'X'))
  }
})

test('one potion saves the same player from every simultaneous attack',()=>{
  for(const attackers of [[2],[3],[0,2,3]]){
    const g=night()
    assert.ok(g.decideHeal(2,true,g.token))
    for(const actor of attackers)assert.ok(g.choose(actor,10,g.token))
    advance(g)
    assert.ok(g.alive[10])
    assert.deepEqual(events(g).map(e=>e.kind),attackers.length===3?
      ['sparedBite','sparedStab','sparedPoison']:[attackers[0]===2?'sparedPoison':'sparedStab'])
    advance(g);advance(g)
    assert.equal(g.view(2,seats,true).potions.askHeal,false)
  }
})

test('the Guardian blocks poison and a knife attack without spending a potion',()=>{
  const g=night()
  assert.ok(g.decideHeal(2,true,g.token))
  for(const actor of [1,2,3])assert.ok(g.choose(actor,10,g.token))
  advance(g)
  assert.ok(g.alive[10])
  assert.deepEqual(events(g),[{kind:'sparedStab',target:10},{kind:'sparedPoison',target:10}])
  advance(g);advance(g)
  assert.equal(g.view(2,seats,true).potions.askHeal,true)
  assert.equal(g.view(2,seats,true).potions.poison,false)
  assert.equal(g.choose(1,10,g.token),false)
})

test('one potion prioritizes knife attacks over poison on a different player',()=>{
  const g=night()
  assert.ok(g.decideHeal(2,true,g.token))
  assert.ok(g.choose(2,10,g.token))
  assert.ok(g.choose(3,11,g.token))
  advance(g)
  assert.equal(g.alive[10],false)
  assert.ok(g.alive[11])
})

function voteOut(g,target){
  advance(g)
  advance(g)
  assert.ok(g.choose(0,target,g.token))
  advance(g)
  for(const id of g.living)assert.ok(g.choose(id,target,g.token))
}

test('the day report waits for chained Hunter shots and reports the hanging without a role',()=>{
  const g=night()
  g.roles[9]='Hunter'
  voteOut(g,6)
  const day=()=>g.view(1,seats,true).dayEvents
  assert.equal(g.phase,'Hunter shot')
  assert.deepEqual(day(),[])
  assert.ok(g.choose(6,9,g.token))
  assert.deepEqual(day(),[])
  assert.ok(g.choose(9,10,g.token))
  assert.equal(g.phase,'Night')
  assert.deepEqual(day(),[{kind:'hanged',target:6},{kind:'shot',target:9},{kind:'shot',target:10}])
  assert.deepEqual(nightBadges(day()),{6:['hanged'],9:['shot'],10:['shot']})
  const deadline=g.deadline
  g.beginReport([0])
  assert.equal(g.deadline,deadline+15000)
  assert.ok(g.finishReport(0,g.token))
  assert.ok(g.deadline<=Date.now()+g.setup.durations.Hunt*1000)
  advance(g)
  assert.deepEqual(day(),[])
  assert.deepEqual(events(g),[{kind:'quiet',target:-1}])
})

test('the hanging is reported when it ends the game or when a Hunter skips',()=>{
  const g=night()
  g.roles[9]='Jester'
  voteOut(g,9)
  assert.equal(g.phase,'Jester wins')
  assert.deepEqual(g.view(0,seats,true).dayEvents,[{kind:'hanged',target:9}])
  const h=night()
  voteOut(h,6)
  advance(h)
  assert.deepEqual(h.view(0,seats,true).dayEvents,[{kind:'hanged',target:6}])
})

test('detention is announced at dusk and not repeated at dawn',()=>{
  const g=night()
  advance(g)
  assert.ok(g.scheduleDetention(7,10,g.token))
  advance(g);advance(g)
  const report=g.view(0,seats,true).dayEvents
  assert.deepEqual(report,[{kind:'detained',target:10}])
  assert.deepEqual(nightBadges(report,10),{10:['detained']})
  assert.deepEqual(events(g),[])
  assert.equal(g.view(0,seats,true).interrogation,undefined)
  assert.equal(g.view(7,seats,true).interrogation,10)
  assert.ok(g.view(10,seats,true).detained)
  advance(g)
  assert.deepEqual(events(g),[{kind:'quiet',target:-1}])
})

for(const atNight of [true,false]){
  test('chained Hunter shots keep the '+(atNight?'night':'day')+' scene and defer announcements',()=>{
    const g=night()
    g.roles[9]='Hunter'
    if(atNight){
      assert.ok(g.choose(0,6,g.token))
      advance(g)
    }else voteOut(g,6)
    for(const [hunter,target] of [[6,9],[9,10]]){
      assert.equal(g.phase,'Hunter shot')
      assert.equal(waitingTable(g).night,atNight)
      for(const id of seats){
        const v=g.view(id,seats,true)
        assert.equal(v.day,1)
        assert.equal(v.isNight,atNight)
        assert.equal(v.phase,'Hunter shot')
        assert.equal(v.hunter,id===hunter?hunter:-1)
        assert.equal(v.shotByHunter,id===hunter&&hunter===9)
        assert.equal(v.news,'')
        assert.equal(v.linkedDeath,-1)
        assert.deepEqual(v.dayEvents,[])
        if(atNight)assert.deepEqual(v.nightEvents,[])
        assert.deepEqual(v.targets,id===hunter?g.living:[])
      }
      assert.ok(g.choose(hunter,target,g.token))
    }
    const result=g.view(0,seats,true)
    assert.equal(result.phase,atNight?'Discussion':'Night')
    assert.equal(result.isNight,!atNight)
    assert.equal(waitingTable(g).night,!atNight)
    assert.deepEqual((atNight?result.nightEvents:result.dayEvents).map(e=>e.kind),
      [atNight?'bite':'hanged','shot','shot'])
  })
}

test('a ballot immediately reveals holy water to everyone without waiting for dusk',()=>{
  const g=night()
  g.roles[9]='Priest'
  advance(g);advance(g)
  assert.ok(g.choose(9,11,g.token))
  advance(g)
  assert.equal(g.phase,'Voting')
  assert.ok(g.throwWater(9,0,g.token))
  for(const i of seats){
    const view=g.view(i,seats,true)
    assert.deepEqual(view.waterResult,{victim:0,wolf:true})
    assert.deepEqual(view.dayEvents,[])
  }
})

test('only the winning detention is public before the Lovers turn',()=>{
  const g=night()
  g.lovers=[11,12]
  g.roles[9]='Officer'
  advance(g)
  assert.ok(g.scheduleDetention(7,10,g.token))
  assert.ok(g.scheduleDetention(9,10,g.token))
  assert.deepEqual(g.view(0,seats,true).dayEvents,[])
  advance(g);advance(g)
  assert.equal(g.nightStep,'Lovers')
  for(const i of seats)assert.deepEqual(g.view(i,seats,true).dayEvents,[{kind:'detained',target:10}])
  assert.equal(g.view(10,seats,true).interrogation,undefined)
  advance(g)
  assert.equal(g.view(10,seats,true).interrogation,undefined)
  assert.equal(g.view(10,seats,true).detained,true)
  assert.equal(g.view(7,seats,true).interrogation,10)
  assert.equal(g.view(9,seats,true).arrestsLeft,2)
  assert.deepEqual(g.view(0,seats,true).dayEvents,[{kind:'detained',target:10}])
})

test('ghosts show all fatal attacks and duplicate icons are suppressed',()=>{
  const g=night()
  for(const actor of [0,2,3])assert.ok(g.choose(actor,10,g.token))
  advance(g)
  assert.equal(g.alive[10],false)
  assert.deepEqual(nightBadges([...events(g),...events(g)]),{10:['bite','stab','poison']})
})

test('one card per death preserves first appearance, all causes and reading time',()=>{
  const g=night()
  for(const [actor,target] of [[0,10],[3,11],[2,10]])assert.ok(g.choose(actor,target,g.token))
  advance(g)
  const cards=reportCards([...events(g),...events(g)])
  assert.deepEqual(cards.map(c=>[c.target,c.kinds]),[[10,['bite','poison']],[11,['stab']]])
  const deadline=g.deadline
  g.beginReport([1])
  assert.equal(g.deadline,deadline+10000)
  assert.equal(reportCards([{kind:'quiet',target:-1}]).length,1)
  assert.equal(reportCards([{kind:'hanged',target:1,role:'Hunter'}])[0].role,undefined)
})

test('survived attacks share a card and silence stays separate',()=>{
  const g=night()
  for(const actor of [0,1,2,3,4])assert.ok(g.choose(actor,10,g.token))
  advance(g)
  assert.deepEqual(reportCards(events(g)).map(c=>c.kinds),[['sparedBite','sparedStab','sparedPoison'],['silence']])
  const deadline=g.deadline
  g.beginReport([1])
  assert.equal(g.deadline,deadline+10000)
})

test('the death notice lists every cause once and keeps other events separate',()=>{
  const cards=reportCards(['bite','poison','bite','silence'].map(kind=>({kind,target:3})))
  assert.deepEqual(cards.map(c=>c.kinds),[['bite','poison'],['silence']])
  const {message,causes}=reportMessage(cards[0].kinds)
  assert.deepEqual(noticeParts('vi',message,'Bơ',undefined,causes),
    {before:'',name:'Bơ',after:' đã chết vì vết cắn của sói và thuốc độc của Phù thủy.'})
  assert.equal(noticeParts('en',message,'Ash',undefined,causes).after,' died from a wolf bite and the Witch’s poison.')
})

test('survival groups are per player, separate from fatal causes and localized',()=>{
  const cards=reportCards([
    {kind:'sparedBite',target:3},{kind:'sparedStab',target:4},{kind:'sparedPoison',target:3},
    {kind:'sparedBite',target:3},{kind:'execution',target:3}
  ])
  assert.deepEqual(cards.map(c=>c.kinds),[['sparedBite','sparedPoison'],['sparedStab'],['execution']])
  assert.equal(translate('vi',reportTitle(cards[0].kinds)),'Thoát chết')
  const {message,causes}=reportMessage(cards[0].kinds)
  assert.equal(noticeParts('vi',message,'Mây',undefined,causes).after,
    ' đã sống sót sau khi bị sói cắn và bị Phù thủy đầu độc.')
})
