import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {snakeBody} from '../snake.ts'

function rig(){
  const root=new T.Group(),head=new T.Group()
  const body=new T.Mesh(new T.BoxGeometry())
  root.add(head,body)
  head.position.y=1.72
  const {pose,parts:[tube]}=snakeBody(body,head,0,body.material)
  const vertices=tube.geometry.attributes.position
  const tip=()=>new T.Vector3().fromBufferAttribute(vertices,vertices.count-1)
  return {pose,root,head,vertices,tip,cloth:body.geometry.attributes.position.array}
}

test('tail tracks a seat in local space and retracts after pointing at self',()=>{
  const {pose,root,vertices,tip}=rig()
  root.rotation.y=Math.PI/2
  root.position.set(5,0,0)
  const rest=tip()
  for(const side of [1,-1]){
    const seat=new T.Vector3(0,0,-side*5)
    for(let i=0;i<60;i++)pose(seat,1/60,false,i/60)
    assert.ok(tip().x*side>.6)
    assert.ok(tip().y>rest.y+.4)
    assert.ok(vertices.array.every(Number.isFinite))
  }
  const high=tip().y
  for(let i=0;i<60;i++)pose(root.position,1/60,false,i/60)
  assert.ok(tip().y<high-.25)
  for(let i=0;i<60;i++)pose(undefined,1/60,false,0)
  assert.ok(tip().distanceTo(rest)<1e-5)
})

test('hidden pose resets the neck, tail and moving cape without leaking the last gesture',()=>{
  const {pose,head,vertices,cloth}=rig()
  const rest=vertices.array.slice(),drape=cloth.slice()
  head.rotation.y=1
  pose(new T.Vector3(5,0,5),.06,false,2)
  assert.notDeepEqual(vertices.array,rest)
  assert.notDeepEqual(cloth,drape)
  head.quaternion.identity()
  pose(undefined,.016,true)
  assert.deepEqual(vertices.array,rest)
  assert.deepEqual(cloth,drape)
})
