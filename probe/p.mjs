import fs from 'node:fs';import zlib from 'node:zlib';
const key=process.env.DATA_KEY.trim(),K=/%[0-9a-f]{2}/i.test(key)?key:encodeURIComponent(key),hide=t=>String(t).split(key).join('***').split(K).join('***');
const X={};for(let i=1;i<=18;i++){const s='0070'+String(i).padStart(2,'0');let all='',n=0;for(let p=1;p<=20;p++){let t='';for(let j=0;j<5;j++)try{const r=await fetch(`https://apis.data.go.kr/B551982/openApiEmployInfo/openXmlEmployInfo?serviceKey=${K}&type=xml&sidoCd=${s}&pageNo=${p}&numOfRows=100`,{signal:AbortSignal.timeout(60000)});t=await r.text();break}catch(e){console.log('다시',s,e.cause&&e.cause.code||e.message);await new Promise(r=>setTimeout(r,3000))}
const k=(t.match(/<item>/g)||[]).length;n+=k;all+=t;if(p===1)console.log('클린아이',s,t.length,k,hide(t).slice(0,260).replace(/\s+/g,' '));if(k<100)break}X[s]=all;console.log('  모두',s,n)}
fs.writeFileSync('probe/clean.json.gz',zlib.gzipSync(hide(JSON.stringify(X))));
