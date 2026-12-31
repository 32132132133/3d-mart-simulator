import fs from 'node:fs';import zlib from 'node:zlib';
const key=process.env.DATA_KEY.trim(),K=/%[0-9a-f]{2}/i.test(key)?key:encodeURIComponent(key),hide=t=>String(t).split(key).join('***').split(K).join('***');let rem='';
const get=async(p,n=6)=>{for(let j=0;j<n;j++)try{const r=await fetch(`https://apis.data.go.kr/1051000/recruitment/${p}&serviceKey=${K}&resultType=json`,{signal:AbortSignal.timeout(60000)}),t=await r.text();rem=r.headers.get('x-ratelimit-remaining');const o=JSON.parse(t);if(+o.resultCode!==200)throw new Error(hide(t).slice(0,200));return o}catch(e){console.log('다시',p,e.cause&&e.cause.code||hide(e.message));await new Promise(r=>setTimeout(r,3000))}return null};
const ids=JSON.parse(fs.readFileSync('probe/ids.json')),D={};for(const i of ids){const o=await get('detail?sn='+i);if(o)D[i]=o.result}console.log('상세',ids.length,Object.keys(D).length,'남은',rem);
fs.writeFileSync('probe/det.json.gz',zlib.gzipSync(hide(JSON.stringify(D))));
// 전체 목록(끝난 것 포함)을 줄여서
const L=[];let tot=0;for(let p=1;p<=130;p++){const o=await get(`list?numOfRows=1000&pageNo=${p}`);if(!o)break;tot=o.totalCount;for(const r of o.result){const {files,steps,disqlfcRsn,prefCn,prefCondCn,nonatchRsn,aplyQlfcCn,srcUrl,...z}=r;z.scrnprcdrMthdExpln=String(z.scrnprcdrMthdExpln||'').slice(0,700);L.push(z)}if(p%20===0)console.log(p,L.length,'남은',rem);if(o.result.length<1000)break}
console.log('목록',L.length,tot,'남은',rem);const g=zlib.gzipSync(hide(L.map(x=>JSON.stringify(x)).join('\n')),{level:9});console.log('크기',g.length);
for(let i=0;i*4e7<g.length;i++)fs.writeFileSync(`probe/list.${i}.gz`,g.subarray(i*4e7,(i+1)*4e7));
