/* 끝난 채용의 결과를 쌓는다. 날마다 한 번(jobs.yml).
     DATA_KEY=인증키 node hist.mjs 상태파일.json.gz [한 번에 볼 공고 수]
   상태 P[번호]=[기관, 기관코드, 제목, 접수 시작, 마감, 뽑는 사람, 고용 형태, 구분, 직무 분야, 전형 절차 글]  필기가 있는 신입 정규직·채용형 공고만(2018년부터)
        S[번호]=[본 날, 다 나왔으면 1, [[자리 이름, [[응시, 합격, 확정일], …]], …]]  2023년부터
   목록은 공공데이터포털 API 에서 받는다. 단계별 인원은 잡알리오 공고 화면이 먼저이고, 화면에서 못 읽으면 API 의 상세로 받는다
   (API 는 기관이 마지막 단계까지 다 적은 공고만 인원을 준다. 화면은 도중의 것도 나온다) */
import fs from 'node:fs';import zlib from 'node:zlib';import {pathToFileURL} from 'node:url';
import {inst,cut} from './run.mjs';
const API='https://apis.data.go.kr/1051000/recruitment/',KEEP=new Set([1,2,3,14,15,16,17,19,20,23]),wait=ms=>new Promise(r=>setTimeout(r,ms)),SK=/주택관리공단/;
export const WR=/필기|직업기초|NCS|직무수행능력|직무능력검사|직무역량|직무지식|전공시험|종합직무|논술/;
const D8=x=>{x=String(x??'');return /^\d{8}$/.test(x)?`${x.slice(0,4)}-${x.slice(4,6)}-${x.slice(6)}`:''},T=()=>new Date(Date.now()+324e5).toISOString().slice(0,10),ago=(d,n)=>new Date(Date.parse(d)-n*864e5).toISOString().slice(0,10);
export function keep(r){const h=String(r.hireTypeNmLst??'').replace(/비정규직/g,''),s=String(r.recrutSeNm??''),c=String(r.ncsCdLst??'').split(',').map(z=>+z.trim().slice(-3)).filter(Boolean);
  if(!/정규직|채용형/.test(h)||/경력/.test(s)&&!/신입/.test(s)||!c.some(z=>KEEP.has(z))||SK.test(r.instNm)||!WR.test(r.scrnprcdrMthdExpln??''))return null;
  return [inst(r.instNm),r.pblntInstCd||'',cut(r.recrutPbancTtl,120).replace(/\n/g,' '),D8(r.pbancBgngYmd),D8(r.pbancEndYmd),+r.recrutNope||0,(/정규직/.test(h)?'정':'')+(/채용형/.test(h)?'채':''),/경력/.test(s)?'b':'n',c,cut(r.scrnprcdrMthdExpln,1400)]}
const tx=t=>t.replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&').replace(/\s+/g,' ').trim(),nn=t=>{const m=String(t).replace(/,/g,'').match(/\d+/);return m?+m[0]:null};
/* 공고 화면의 '전형단계별 채용정보' 표 */
export const page=h=>[...h.matchAll(/<table>(?:(?!<\/table>)[\s\S])*?class="interviewName"[\s\S]*?<\/table>/g)].map(([t])=>[tx((t.match(/class="interviewName">([\s\S]*?)<\/th>/)||[])[1]||''),[...t.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map(r=>[...r[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(c=>tx(c[1]))).filter(r=>r.length===4).map(r=>[nn(r[2]),nn(r[1]),(r[3].match(/\d{4}\.\d\d\.\d\d/)||[''])[0].replace(/\./g,'-')])]);
export const steps=s=>{const U=new Map();for(const x of s||[]){const k=x.sortNo+'|'+x.recrutPbancTtl;if(!U.has(k))U.set(k,[tx(String(x.recrutPbancTtl??'')),[]]);U.get(k)[1].push([x.aplyNope??null,x.recrutNope??null,D8(x.rsnOcrnYmd)])}return [...U.values()]};
export const full=u=>u.length>0&&u.every(([,s])=>s.length&&s.at(-1)[1]!==null);
/* 언제 다시 볼까: 다 나온 것은 안 본다. 마감하고 2주부터, 넉 달까지는 이틀마다, 1년까지는 열흘마다, 그 뒤는 두 달마다 */
export function due(p,s,t){if(p[3]<'2023-01-01')return 0;const n=(Date.parse(t)-Date.parse(p[4]))/864e5;if(!(n>=14))return 0;if(!s)return 3;if(s[1])return 0;const g=(Date.parse(t)-Date.parse(s[0]))/864e5;return n<130?g>=2?2:0:n<380?g>=10?1:0:n<800&&g>=60?1:0}
async function main(f,max){
  const key=(process.env.DATA_KEY||'').trim();if(!key){console.log('인증키가 없어서 쉬어요.');return}
  const K=/%[0-9a-f]{2}/i.test(key)?key:encodeURIComponent(key),hide=t=>String(t).split(key).join('***').split(K).join('***'),t=T();
  const api=async(p,q)=>{let er;for(let j=0;j<5;j++)try{const r=await fetch(`${API}${p}?serviceKey=${K}&resultType=json&${q}`,{signal:AbortSignal.timeout(60000)}),o=JSON.parse(await r.text());if(+o.resultCode!==200)throw new Error(o.resultMsg||'모름');return o}catch(e){er=e;await wait(2000*(j+1))}throw new Error(hide([er.message,er.cause&&er.cause.code].join(' ')))};
  let H={v:1,at:'',P:{},S:{}};try{H=JSON.parse(zlib.gunzipSync(fs.readFileSync(f)))}catch(e){console.log('처음부터')}
  /* 목록: 처음은 모두, 그다음은 넉 달 치 */
  let n=0,nw=0;for(let p=1;p<=140;p++){const o=await api('list',`numOfRows=1000&pageNo=${p}${H.at?'&pbancBgngYmd='+ago(t,120):''}`),a=o.result||[];n+=a.length;for(const r of a){const z=keep(r);if(z){if(!H.P[r.recrutPblntSn])nw++;H.P[r.recrutPblntSn]=z}}if(a.length<1000||n>=+o.totalCount)break;await wait(300)}
  H.at=t;console.log(`목록 ${n}건, 필기 있는 신입 공고 ${Object.keys(H.P).length}건(새것 ${nw})`);
  const Q=Object.entries(H.P).map(([i,p])=>[i,due(p,H.S[i],t),p[4]]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]||(a[2]<b[2]?1:-1)).slice(0,max);let ok=0,un=0,ap=0,bad=0;
  const one=async i=>{let u=null;for(let j=0;j<3&&!u;j++)try{const r=await fetch('https://job.alio.go.kr/recruitview.do?idx='+i,{signal:AbortSignal.timeout(30000),headers:{'user-agent':'gongpil-stat (+https://github.com/32132132133/3d-mart-simulator)'}}),h=await r.text();if(/tab-2/.test(h))u=page(h);else throw 0}catch(e){await wait(3000*(j+1))}
    if(!u||!u.length)try{const d=await api('detail','sn='+i);u=steps((d.result||{}).steps);ap++}catch(e){}
    if(!u){bad++;return}const s=H.S[i];if(!u.length&&s&&s[2].length)u=s[2];H.S[i]=[t,full(u)?1:0,u];ok++;if(full(u))un++};
  const work=async()=>{for(;Q.length&&bad<40;){await one(Q.shift()[0]);await wait(1500)}};await Promise.all([work(),work()]);
  console.log(`결과 본 것 ${ok}(API ${ap}), 다 나온 것 ${un}, 못 받은 것 ${bad}`);fs.writeFileSync(f,zlib.gzipSync(JSON.stringify(H),{level:9}))}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main(process.argv[2],+process.argv[3]||250).catch(e=>{console.log('못 했어요:',e.message);process.exit(1)});
