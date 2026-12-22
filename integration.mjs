import {api} from './api.mjs'
import {once} from 'node:events'
import assert from 'node:assert/strict'
const rows=[], results=new Map()
const server=api({
 insert:r=>rows.push(...r),history:()=>rows,get:id=>results.get(id),
 put:r=>results.set(r.device_id,r),alert:()=>{}
},async b=>{
 const r=await fetch('http://127.0.0.1:8000/predict',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)})
 assert.ok(r.ok)
 return r.json()
})
server.listen(0,'127.0.0.1')
await once(server,'listening')
try{
 const url='http://127.0.0.1:'+server.address().port+'/api/'
 const data=Array.from({length:24},(_,i)=>({device_id:1,timestamp:new Date(Date.now()-(23-i)*3600000),vibration:10+i/2,temperature:40+i/2,pressure:100-i/2}))
 const r=await fetch(url+'sensors/ingest',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
 assert.ok(r.ok)
 const f=await (await fetch(url+'predict/1')).json()
 assert.equal(f.trend.length,24)
 assert.ok(Math.abs(f.baseline+Object.values(f.shap).reduce((a,b)=>a+b)-f.risk)<1e-6)
 console.log('Integration passed',f.risk)
}finally{server.close()}
