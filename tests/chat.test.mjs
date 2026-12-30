import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../match.ts'
import {appendChat,chatStage,playerChat,sameStage} from '../chat.ts'
import {translate} from '../i18n.ts'

const night={phase:'Night',channel:'Pack',isNight:true,day:1,nightStep:'Hunt'}
const day={...night,phase:'Discussion',channel:'Village',isNight:false}

test('chat keeps earlier messages and groups consecutive lines by phase and day',()=>{
  const groups=[]
  for(let i=0;i<100;i++)appendChat(groups,chatStage(night,null),'[Pack] Ash: '+i)
  appendChat(groups,chatStage(day,null),'[Village] Ivy: Hi')
  appendChat(groups,chatStage({...night,day:2},null),'[Pack] Ash: Hi')
  assert.deepEqual(groups.map(g=>g.lines.length),[100,1,1])
  assert.equal(groups[0].lines[0],'[Pack] Ash: 0')
  assert.deepEqual(groups.map(({stage:s})=>translate('vi',s.period,String(s.day))+' · '+translate('vi',s.title)),
    ['Đêm 1 · Phe sói','Ngày 1 · Thảo luận','Đêm 2 · Phe sói'])
})

test('chat separates private audiences and uses only waiting room context for spectators',()=>{
  const pack=chatStage(night,null)
  for(const channel of ['Interrogation','Lovers','Ghosts','Silent']){
    assert.equal(sameStage(pack,chatStage({...night,channel},null)),false)
  }
  assert.equal(chatStage(night,{lobby:false}).title,'Waiting room')
  assert.equal(chatStage(day,{lobby:true}).title,'Lobby')
  assert.equal(sameStage(chatStage(day,null),chatStage({...day,phase:'Voting'},null)),false)
})

function chatRoom(){
  const game=new Match()
  game.roster=[0,1,2,3,4,5]
  game.alive[0]=game.alive[1]=false
  game.roles[2]='Medium'
  game.roles[3]='Werewolf'
  game.roles[4]='Officer'
  game.enter('Discussion','',60)
  return game
}

test('ghosts receive public village text one way, never private night channels',()=>{
  const game=chatRoom()
  assert.deepEqual(playerChat(game,5,'hello').recipients,game.roster)
  assert.equal(playerChat(game,5,'hello').stage.title,'Discussion')
  assert.deepEqual(playerChat(game,0,'secret').recipients,[0,1])
  assert.equal(playerChat(game,0,'wrong pane',true),undefined)
  game.night('Hunt')
  assert.deepEqual(playerChat(game,3,'pack').recipients,[3])
  assert.equal(playerChat(game,5,'silent'),undefined)
  game.lovers=[2,5]
  game.night('Lovers')
  assert.deepEqual(playerChat(game,2,'private').recipients,[2,5])
  assert.equal(playerChat(game,0,'unavailable',true),undefined)
})

test('only explicit replies reach a Medium, and all exchanges use the left pane',()=>{
  const game=chatRoom()
  game.night('Hunt')
  assert.equal(game.view(0,game.roster,true).mediumChat,true)
  const secret=playerChat(game,1,'ghosts only')
  assert.equal(secret.stage.title,'Ghosts')
  assert.deepEqual(secret.recipients,[0,1])
  assert.ok(game.canHear(2,1))
  for(const message of [playerChat(game,2,'question'),playerChat(game,0,'answer',true)]){
    assert.equal(message.stage.title,'mediumAndGhosts')
    assert.equal(message.stage.period,'nightName')
    assert.deepEqual(message.recipients,[0,1,2])
  }
  assert.equal(playerChat(game,3,'forged reply',true),undefined)
  game.prisoners.set(4,2)
  game.officers.set(2,4)
  assert.equal(game.view(0,game.roster,true).mediumChat,false)
  assert.deepEqual(playerChat(game,2,'interrogation').recipients,[2,4])
  assert.equal(playerChat(game,0,'blocked',true),undefined)
  assert.deepEqual(playerChat(game,0,'still private').recipients,[0,1])
})

test('revived players stop receiving private ghost text and dead Mediums cannot open a session',()=>{
  const game=chatRoom()
  game.night('Hunt')
  game.alive[0]=true
  game.alive[2]=false
  assert.equal(game.mediumChatOpen,false)
  assert.deepEqual(playerChat(game,1,'private').recipients,[1,2])
  assert.equal(playerChat(game,1,'no living Medium',true),undefined)
  game.enter('Village wins','',0)
  assert.deepEqual(playerChat(game,1,'everyone').recipients,game.roster)
})
