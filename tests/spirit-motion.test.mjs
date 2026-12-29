import {test} from 'node:test'
import assert from 'node:assert/strict'
import {BufferGeometry,Float32BufferAttribute,Mesh} from 'three'
import {Motion,fastestPeriod,normalPeriod} from '../controls.ts'
import {animateSpirit} from '../spiritMotion.ts'

const rest=new Float32BufferAttribute([0,0,.5,0,-1.14,.2],3)
function ghost(){
  return new Mesh(new BufferGeometry().setAttribute('position',rest.clone()))
}

for(const kind of ['nod','shake']){
  test('ghost '+kind+' accelerates without restarting, including for remote viewers',()=>{
    const local=new Motion(),remote=new Motion()
    const avatar=ghost(),other=ghost()
    const sample=(mesh,motion,ms)=>{
      animateSpirit(mesh,rest,motion,ms,0,0,0)
      return [...mesh.geometry.attributes.position.array]
    }
    for(const [time,period] of [[0,normalPeriod],[320,320],[535,215],[655,fastestPeriod]]){
      const before=sample(avatar,local,time)
      assert.equal(local.play(kind,time),period)
      remote.play(kind,time,period)
      assert.deepEqual(sample(avatar,local,time),before)
      assert.deepEqual(sample(avatar,local,time+45),sample(other,remote,time+45))
    }
    assert.equal(local.play(kind==='nod'?'shake':'nod',690),normalPeriod)
  })
}

test('the face leads the tail and hidden ghosts immediately return to rest',()=>{
  const avatar=ghost(),still=ghost(),motion=new Motion()
  motion.play('nod',0)
  const ms=normalPeriod*.47
  animateSpirit(avatar,rest,motion,ms,0,0,0)
  animateSpirit(still,rest,new Motion(),ms,0,0,0)
  const pos=avatar.geometry.attributes.position
  assert.ok(pos.getY(0)<-.18)
  assert.ok(Math.abs(pos.getY(1)-still.geometry.attributes.position.getY(1))<.01)
  assert.equal(still.geometry.attributes.position.getY(0),0)
  animateSpirit(avatar,rest,null,ms+1,0,.8,.4)
  assert.deepEqual(pos.array,rest.array)
  assert.equal(avatar.position.y,1.76)
  assert.equal(avatar.rotation.y,0)
})

test('the face turns in both directions while the tail stays close to center',()=>{
  const avatar=ghost(),motion=new Motion()
  motion.play('shake',0)
  for(const sign of [-1,1]){
    animateSpirit(avatar,rest,motion,normalPeriod*(sign<0?.25:.75),0,0,0)
    const pos=avatar.geometry.attributes.position
    assert.ok(sign*pos.getX(0)>.24)
    assert.ok(Math.abs(pos.getX(1))<.12)
  }
})
