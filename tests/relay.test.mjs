import {test} from 'node:test'
import assert from 'node:assert/strict'
import {defaultIce,privateIce} from '../ice.ts'
import worker from '../relay/worker.mjs'

const url='https://relay.example/ice'
const env={
  GAME_ORIGIN:'https://game.example',GROUP_PASSWORD:'123456789012345678901234',
  TURN_KEY_ID:'key',TURN_KEY_API_TOKEN:'private-token',
  REQUESTS:{limit:async()=>({success:true})}
}
function request(password=env.GROUP_PASSWORD,origin=env.GAME_ORIGIN){
  return new Request(url,{method:'POST',headers:{Origin:origin,Authorization:'Bearer '+password}})
}

test('default ICE permits only TURN even if no relay is available',()=>{
  const servers=[{urls:'stun:example.org'}]
  assert.deepEqual(defaultIce(servers),{iceTransportPolicy:'relay',iceServers:[]})
  servers.push({urls:['stun:example.org','turn:example.org'],username:'a',credential:'b'})
  assert.deepEqual(defaultIce(servers),{iceTransportPolicy:'relay',iceServers:[
    {urls:['turn:example.org'],username:'a',credential:'b'}
  ]})
})
test('relay rejects unauthorized or throttled requests before contacting provider',async t=>{
  const upstream=t.mock.method(globalThis,'fetch',async()=>Response.error())
  assert.equal((await worker.fetch(request('bad'),env)).status,401)
  assert.equal((await worker.fetch(request(undefined,'null'),env)).status,403)
  assert.equal((await worker.fetch(request(),{...env,REQUESTS:{limit:async()=>({success:false})}})).status,429)
  assert.equal((await worker.fetch(request(),{...env,GROUP_PASSWORD:''})).status,503)
  assert.equal(upstream.mock.callCount(),0)
})
test('worker only returns temporary credentials and handles provider failure',async t=>{
  const temp={username:'u',credential:'p'}
  const upstream=t.mock.method(globalThis,'fetch',async()=>Response.json({iceServers:[{urls:'stun:example.org'},{...temp,extra:'hidden'}]}))
  const res=await worker.fetch(request(),env)
  assert.equal(res.headers.get('Cache-Control'),'no-store')
  assert.equal(res.headers.get('Access-Control-Allow-Origin'),env.GAME_ORIGIN)
  assert.deepEqual(await res.json(),temp)
  assert.equal(JSON.parse(upstream.mock.calls[0].arguments[1].body).ttl,14400)
  upstream.mock.mockImplementation(async()=>Response.error())
  assert.equal((await worker.fetch(request(),env)).status,502)
})
test('private ICE uses HTTPS without redirects and provides UDP and TLS',async t=>{
  const upstream=t.mock.method(globalThis,'fetch',async()=>Response.json({username:'u',credential:'p'}))
  await assert.rejects(privateIce('http://relay.example/ice','test'))
  assert.equal(upstream.mock.callCount(),0)
  const config=await privateIce(url,'test')
  assert.equal(upstream.mock.calls[0].arguments[1].redirect,'error')
  assert.equal(config.iceTransportPolicy,'relay')
  const turn=config.iceServers[0]
  assert.ok(turn.urls.includes('turns:turn.cloudflare.com:443?transport=tcp'))
  assert.ok(turn.urls.some(u=>u.endsWith('transport=udp')))
  upstream.mock.mockImplementation(async()=>Response.json({}))
  await assert.rejects(privateIce(url,'test'))
})
test('dashboard cap requires opt-in and limits authenticated requests per instance',async t=>{
  const upstream=t.mock.method(globalThis,'fetch',async()=>Response.json({iceServers:[{username:'u',credential:'p'}]}))
  const settings={...env,REQUESTS:undefined}
  assert.equal((await worker.fetch(request(),settings)).status,503)
  settings.RATE_LIMIT_MODE='instance'
  t.mock.method(Date,'now',()=>60000)
  assert.equal((await worker.fetch(request('bad'),settings)).status,401)
  for(let i=0;i<30;i++)assert.equal((await worker.fetch(request(),settings)).status,200)
  assert.equal((await worker.fetch(request(),settings)).status,429)
  assert.equal(upstream.mock.callCount(),30)
})
test('short group secrets report a configuration error before authentication',async t=>{
  const upstream=t.mock.method(globalThis,'fetch',async()=>Response.error())
  assert.equal((await worker.fetch(request(),{...env,GROUP_PASSWORD:'x'.repeat(23)})).status,503)
  assert.equal(upstream.mock.callCount(),0)
  for(const status of [401,429,502,503]){
    upstream.mock.mockImplementation(async()=>new Response(null,{status}))
    await assert.rejects(privateIce(url,'test'),{status})
  }
})
