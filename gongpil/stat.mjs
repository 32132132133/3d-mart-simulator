/* 쌓은 채용 결과(hist.mjs)로 통계를 낸다: node stat.mjs 상태파일.json.gz units.json 나올파일.json
   units.json: 앱의 시험 열쇠 → 잡알리오의 자리 이름(손으로 확인해 둔 것). 나머지는 이름과 숫자로 저절로 고른다 */
import fs from 'node:fs';import zlib from 'node:zlib';import {pathToFileURL} from 'node:url';
export const nz=t=>String(t).toLowerCase().replace(/20\d\d년?|[\s()\[\]{}<>·,.\-_/:|~]|채용형|인턴|신입|일반모집|일반전형|공개경쟁|직원/g,'');
/* 자리 이름 → 앱의 분야. s 사무, e 전기, m 기계. 여러 분야를 함께 뽑으면 여럿 */
const FD={e:/전기|전자|배전|송변전|전력|(?<!전)기전(?!자)|계측/,m:/기계|(?<!전)기전(?!자)/,s:/사무|행정|경영|경제|회계|법정|법학|법률|상경|통상|무역|인문|상담|금융|재무|세무|총무|역무|운영직|고객|사업관리|일반직군|대졸일반|종합직/},OT=/토목|건축|화학|화공|환경|ict|전산|정보|통신(?!설비)|it|원자력|조경|안전|보건|산림|디자인|연구|개발직|데이터|ai|지질|도시|수의|축산|농|식품|간호|의료|약|심리|사서|기록물|홍보|방송|디지털|보안|선박|항해|기관사|해양|운전|차량|궤도|신호|소방|시설/;
const EX=/장애|보훈|고졸|자립|북한|다문화|경력단절|취약|제한경쟁|특별전형|지역전문|취업지원|유공|이전지역|전문계약|변호사|회계사|노무사|세무사|감정평가|변리사|약사|박사|석사|기능인재|마이스터|특성화|체험|무기계약|공무직|별정|경력|촉탁|지역모집|이공계|고교|사회형평/;
export const field=(t,only)=>{const z=nz(t),f=Object.keys(FD).filter(k=>FD[k].test(z));if(f.includes('s')&&(f.length>1||OT.test(z))&&!/사무|행정|경영|경제|회계|법정|상경/.test(z))f.splice(f.indexOf('s'),1);return f},general=t=>!EX.test(t);
/* 전형 절차 글과 숫자로 '필기'가 몇 번째 단계인지 찾는다. 못 정하면 -1 */
const KD=[['d',/서류|원서|지원서\s*심사/],['w',/필기|직업기초|NCS\s*(?:필기|평가|검사|시험|기반\s*필기)|직무수행능력|직무능력검사|직무역량검사|직무역량평가|직무지식|전공시험|종합직무|논술/i],['p',/체력|실기|체육|인성|인적성|AI면접|역량검사|온라인/i],['i',/면접|구술|토론|발표\s*심사/]];
export function wstep(x,S){ // S = [[응시, 합격], …]
  const n=S.length;if(n<2)return -1;const seq=[];const T=String(x).replace(/https?:\S+/g,' ').replace(/NCS\s*(?:기반)?\s*(?:입사\s*)?지원서|NCS\s*기반의?\s*(?!필기)/g,' ');
  /* 'N차' 로 적은 글이면 그 번호를 쓴다 */
  const num={};{const W=KD[1][1],I=KD[3][1],at=[];let k=1,pos=0;for(;k<7;k++){const m=new RegExp(k+'\\s*(?:차|단계)(?!\\s*[·,]\\s*\\d)').exec(T.slice(pos));if(!m)break;at.push(pos+m.index);pos+=m.index+m[0].length}
    /* 'N차'마다 다음 번호까지의 글을 보고 필기인지 면접인지 가른다 */
    if(at.length>1)at.forEach((a,x)=>{const z=T.slice(a,at[x+1]??a+260),w=z.search(W),v=z.search(I);num[x]=w>=0&&(v<0||w<v)?'w':v>=0?'i':'d'})}
  for(const m of T.matchAll(/서류\s*(?:전형|심사|평가|검증|합격)|서류|필기|직업기초|직무수행능력|직무역량검사|직무지식|면접|체력|실기/g)){const c=KD.find(([,r])=>r.test(m[0]))[0];if(!seq.includes(c))seq.push(c)}
  /* 줄 머리의 번호(1. 2. ①)로 나눠 적은 글이면 그 제목의 차례가 먼저다 */
  const hd=[];for(const m of T.matchAll(/^\s*(?:\[?\d[.)\]]|[①-⑨]|[가-바]\.|\[|\(|□|■|○|ㅇ|▶|◆)\s*([^\n:]{2,30})/gm)){const c=(KD.find(([,r])=>r.test(m[1]))||[])[0];if(c&&'dwi'.includes(c)&&!hd.includes(c))hd.push(c)}
  const can=[];for(let i=0;i<n-1;i++){const [a,b]=S[i];if(a>0&&b>0&&b<=a)can.push(i)}
  let w=-1;if(hd.length>1&&hd.includes('w')&&hd.includes('i')&&hd.indexOf('w')<hd.indexOf('i'))w=n===2?0:hd.indexOf('w');if(w<0)for(const k in num)if(num[k]==='w'){w=+k;break}
  if(w<0){const q=seq.filter(c=>'dwi'.includes(c));w=q.indexOf('w');if(w<0)return -1;if(n===2)w=0}
  if(w>n-2)w=n-2;if(can.includes(w)&&!(w===0&&n>2&&S[0][1]/S[0][0]>.8&&can.includes(1)))return w;return -1}
/* 공고 하나 → 자리마다 [이름, 필기 응시, 필기 합격, 지원, 서류 합격, 최종 합격, 필기 확정일]. 글로 못 정하면 같은 공고의 다른 자리가 정해진 단계를 쓴다 */
export function units(p,u){const L=u.map(([t,s])=>{const S=s.filter(z=>z[0]!==null||z[1]!==null);return[t,s,s.length>1?wstep(p[9],s):-1]}),cn={};for(const l of L)if(l[2]>=0)cn[l[2]]=(cn[l[2]]||0)+1;const md=Object.keys(cn).sort((a,b)=>cn[b]-cn[a])[0];
  return L.map(([t,s,w])=>{if(w<0&&md!==undefined&&+md<s.length-1)w=+md;if(w<0)return null;let z=s[w];/* 거의 다 붙는 단계는 인성검사나 자격 확인이다. 다음 단계가 진짜 필기다 */if(z&&z[1]/z[0]>.85&&w+1<=s.length-2&&s[w+1][0]>0&&s[w+1][1]/s[w+1][0]<.6)z=s[++w];if(!z||!(z[0]>0)||!(z[1]>0)||z[1]>z[0])return null;return[t,z[0],z[1],w?s[0][0]||0:0,w?s[w-1][1]||0:0,s.at(-1)[1]||0,z[2]]}).filter(Boolean)}
/* ── 통계 ── */
const phi=x=>{const t=1/(1+.2316419*Math.abs(x)),d=.3989423*Math.exp(-x*x/2),p=d*t*(.3193815+t*(-.3565638+t*(1.781478+t*(-1.821256+t*1.330274))));return x>0?1-p:p},zinv=p=>{let a=-6,b=6;for(let i=0;i<50;i++){const m=(a+b)/2;if(phi(m)<p)a=m;else b=m}return(a+b)/2};
export const zcut=(n,k)=>zinv(Math.min(.995,Math.max(.03,1-(k-.5)/n)));
const DN=d=>Math.round(Date.parse(d+'T00:00Z')/864e5),med=a=>{a=[...a].sort((x,y)=>x-y);const n=a.length;return n?n%2?a[n>>1]:(a[n/2-1]+a[n/2])/2:0};
/* 두 이름이 얼마나 닮았나(두 글자씩) */
export const sim=(a,b)=>{const g=t=>{t=nz(t).replace(/\d급|갑|을|대졸수준|정규직|일반직/g,'');const s=new Map();for(let i=0;i<Math.max(1,t.length-1);i++){const k=t.slice(i,i+2);s.set(k,(s.get(k)||0)+1)}return s},A=g(a),B=g(b);let c=0,x=0,y=0;for(const [k,v] of A){x+=v;c+=Math.min(v,B.get(k)||0)}for(const v of B.values())y+=v;return x+y?2*c/(x+y):0};
/* 앱의 시험 하나가 이 공고의 어느 자리인가. T 는 그 시험의 지난 자리 이름들, O 는 같은 기관의 다른 시험의 이름들 */
export function pickU(U,T,O,f){
  const ex=U.filter(u=>T.some(t=>nz(t)===nz(u[0])));if(ex.length===1)return ex[0];if(ex.length)return ex.sort((a,b)=>b[1]-a[1])[0];
  const C=U.filter(u=>general(u[0])&&(field(u[0]).includes(f)||!field(u[0]).length)).map(u=>[u,Math.max(...T.map(t=>sim(t,u[0]))),Math.max(0,...O.map(t=>sim(t,u[0])))]).filter(c=>c[1]>=.5&&c[1]>=c[2]).sort((a,b)=>b[1]-a[1]);
  if(!C.length||C.length>1&&C[0][1]-C[1][1]<.08)return null;return C[0][0]}
/* 전형 글에서 필기 과목: N 직업기초능력, M 전공. [N 비중, M 비중, 글에 비중이 적혀 있나] */
export function subj(x){let T=String(x).replace(/\s+/g,' ');const a=T.search(KD[1][1]);if(a<0)return null;let s=T.slice(Math.max(0,a-10));const e=s.slice(12).search(/면접\s*(?:전형|시험|심사|평가|[:(])|\d\s*차\s*면접/);if(e>0)s=s.slice(0,e+12);
  const N=/직업기초|직업공통|NCS/.test(s),M=/직무수행능력|직무지식|직무시험|직무전공|전공(?!자|\s*무관|\s*제한)|직무역량검사|직무능력평가/.test(s);if(!N&&!M)return null;if(!N||!M)return[N?100:0,M?100:0,0];
  const g=r=>{const m=s.match(r);return m?+m[1]:0},n=g(/(?:직업기초|직업공통|NCS)[^()\d]{0,14}\(?\s*(\d{2,3})\s*(?:점|%)/),m=g(/(?:직무수행능력|직무지식|직무시험|직무전공|전공|직무능력)[^()\d]{0,14}\(?\s*(\d{2,3})\s*(?:점|%)/);
  if(n&&m&&n+m<=400&&n/(n+m)>.1&&n/(n+m)<.9)return[Math.round(n/(n+m)*1000)/10,Math.round(m/(n+m)*1000)/10,1];return[50,50,0]}
const ym=d=>d.slice(0,7);
/* 앞으로 뽑을 철: 지난 1년에 공고가 있던 때마다, 그 앞 두 해의 같은 철(±30일)에도 있었는지 센다. [예상 달, 몇 해 내리(1~3)] */
export function next(W,t){const o=[];for(const w of W){const d=w[0]+365;if(d<t-20||d>t+345||W.some(x=>Math.abs(x[0]-d)<=45))continue; /* 벌써 나온 철은 뺀다 */o.push([d,1+[1,2].filter(j=>W.some(x=>Math.abs(x[0]-(w[0]-365*j))<=30)).length])}const q=[];for(const x of o.sort((a,b)=>a[0]-b[0])){const l=q.at(-1);if(l&&x[0]-l[0]<=45){if(x[1]>l[1])q[q.length-1]=x}else q.push(x)}return q.map(([d,c])=>[new Date(d*864e5).toISOString().slice(0,7),c])}
const waves=L=>{const o=[];for(const [d,h] of L.sort((a,b)=>a[0]-b[0])){const l=o.at(-1);if(l&&d-l[1]<=30){l[1]=d;l[2]+=h}else o.push([d,d,h])}return o};
/* 공고 전체가 고졸, 보훈, 장애인 같은 제한경쟁이면 경쟁률에 넣지 않는다 */
const S1=/고졸|보훈|장애인|자립준비|북한이탈|다문화|사회형평|취약계층|마이스터|특성화고|지역전문사원|기능인재/,S2=/\(\s*(?:국가)?(?:고졸|보훈|장애인?|보훈제한경쟁|보훈대상자|장애,\s*보훈)\s*(?:수준|제한|특별)?[^)]{0,6}\)/;
export const special=(t,n)=>{const z=String(t).split(n).join('').replace(/\[[^\]]*\]|보훈(?:병원|교육연구원|복지의료공단)|장애인(?:고용공단|체육회|개발원|기업\S*)/g,'');return S1.test(z)&&(S2.test(z)&&!/일반\s*[,/·]|대졸/.test(z)||!/일반|대졸|포함|사무|기술|통합|체험형|\([^)]*,/.test(z))};
/* 앱의 셈에 쓰는 세 값도 날마다 지난 기록으로 다시 잰다.
   mu: 분야마다 경쟁률(합격선의 자리 z)의 평균, v: 앞의 회차들로 다음 회차의 z 를 맞혔을 때의 틀린 정도(제곱 평균), p: 같은 철에 1·2·3년 내리 뽑은 곳이 다음 해에도 그 철에 뽑은 [맞은 수, 모두] */
const MN=d=>+d.slice(0,4)*12+ +d.slice(5,7);
export const blend=(R,mu,t)=>{let a=.3,b=.3*mu;for(const r of R){if(r[4]<5||r[5]/r[4]>.9)continue;const w=.5**(Math.max(0,t-MN(r[0]))/24)*r[4]/(r[4]+20);a+=w;b+=w*zcut(r[4],r[5])}return b/a};
export function gauge(S,WV,t){const mu={},R2=x=>Math.round(x*1e3)/1e3;for(const f of 'sem'){const Z=S.filter(s=>s.f===f).flatMap(s=>s.r).filter(r=>r[4]>=20&&r[5]>1&&r[5]/r[4]<.85).map(r=>zcut(r[4],r[5]));mu[f]=R2(Z.reduce((a,x)=>a+x,0)/(Z.length||1))}
  let e=0,n=0;for(const s of S)for(let j=0;j<s.r.length-1;j++){const r=s.r[j];if(r[4]<40||r[5]<2||r[5]/r[4]>.85)continue;const d=blend(s.r.slice(j+1),mu[s.f],MN(r[0]))-zcut(r[4],r[5]);e+=d*d;n++}
  const p=[[0,0],[0,0],[0,0]],near=(W,d)=>W.some(x=>Math.abs(x[0]-d)<=30);for(const W of WV)for(const [d] of W){if(d+395>t||d<t-365*4)continue;let c=0;while(c<2&&near(W,d-365*(c+1)))c++;p[c][1]++;if(near(W,d+365))p[c][0]++}
  return{mu,v:R2(e/(n||1)),n,p}}
export function build(H,US,today){
  const WV=[],t=DN(today),FC={s:[2,3],e:[19],m:[15]},FN={s:'사무',e:'전기',m:'기계'},G=[],Q={},X={},A={s:[],e:[],m:[]},I=[],by=new Map();
  for(const i in H.P){const p=H.P[i];if(!p[3])continue;const k=p[1]||p[0];if(!by.has(k))by.set(k,[]);by.get(k).push([+i,p,H.S[i]?units(p,H.S[i][2]):[],special(p[2],p[0])])}
  for(const L of by.values())L.sort((a,b)=>a[1][3]<b[1][3]?1:-1);
  const row=(i,p,u)=>[ym(p[3]),i,u[3],u[4],u[1],u[2],u[5]],nm=n=>String(n).replace(/\(.*?\)|\s|주식회사/g,''),code=new Map();for(const [k,L] of by)for(const l of L)if(!code.has(nm(l[1][0])))code.set(nm(l[1][0]),k);
  /* 1. 앱에 있는 시험: 지난 자리 이름과 짝을 지어 회차를 잇는다 */
  const used=new Set();for(const k in US){const s=US[k],c=s.c||code.get(nm(s.n))||([...code].find(([n])=>n.length>5&&nm(s.n).length>5&&n.endsWith(nm(s.n)))||[])[1];if(!c||!by.has(c))continue;used.add(c+s.f);const O=Object.entries(US).filter(([j,z])=>j!==k&&z.n===s.n&&z.f===s.f).flatMap(([,z])=>z.t),r=[];
    for(const [i,p,U,sp] of by.get(c)){if(!U.length||sp)continue;let u=null;if(s.a){const V=U.filter(x=>general(x[0])||s.t.some(t=>nz(t)===nz(x[0])));u=V.length?V.sort((a,b)=>b[1]-a[1])[0]:null;if(u&&!s.t.some(t=>sim(t,u[0])>.6))u=null}
      else if(s.t.length)u=pickU(U,s.t,O,s.f);else{const V=U.filter(x=>general(x[0])&&field(x[0]).includes(s.f));if(V.length){u=['',...[1,2,3,4,5].map(j=>V.reduce((a,x)=>a+x[j],0))];if(V.length>1&&!G.includes(k))G.push(k)}}
      if(u&&u[1]>=5&&(u[2]/u[1]<=.9||s.t.some(x=>nz(x)===nz(u[0]))))r.push(row(i,p,u))}
    if(r.length)Q[k]=r.slice(0,8)}
  /* 2. 앱에 없던 기관: 같은 분야의 일반 자리를 더해 새 시험으로 넣는다. 최근 2년 반 안에 필기가 있었고 응시가 20명을 넘은 곳만 */
  for(const [c,L] of by)for(const f of 'sem'){if(used.has(c+f))continue;const r=[];let sb=null;for(const [i,p,U,sp] of L){const V=sp?[]:U.filter(x=>general(x[0])&&field(x[0]).includes(f));if(!V.length)continue;const u=['',...[1,2,3,4,5].map(j=>V.reduce((a,x)=>a+x[j],0))];if(u[1]<20||u[2]<2||u[2]/u[1]>.85)continue;r.push(row(i,p,u));if(!sb)sb=subj(p[9])}
    if(!r.length||!sb||t-DN(r[0][0]+'-15')>913)continue;const k='a'+String(c).toLowerCase().replace(/[^a-z0-9]/g,'')+'-'+f,xk=sb.join('_');X[xk]=X[xk]||{p:[...(sb[0]?[['N',sb[0],50]]:[]),...(sb[1]?[['M',sb[1],50]]:[])],c:sb[2],nc:'의사소통 수리 문제해결 자원관리'};A[f].push({k,n:L[0][1][0],j:FN[f],x:xk,r:r.slice(0,8)})}
  /* 3. 기관마다: 분야별 뽑는 철과 해마다 최종 합격한 사람 */
  for(const [c,L] of by){const o={};for(const f of 'sem'){const W=waves(L.filter(([,p,U,sp])=>!sp&&(p[8].some(z=>FC[f].includes(z))||U.some(u=>field(u[0]).includes(f)))).map(([,p])=>[DN(p[3]),p[5]]));WV.push(W);if(!W.length||t-W.at(-1)[0]>1100)continue;
      const Y={};for(const [,p,U] of L){const y=+p[3].slice(0,4);if(y<2023)continue;for(const u of U)if(field(u[0]).includes(f)){const z=Y[y]||(Y[y]=[0,0,0]);z[0]+=u[5];if(general(u[0])){z[1]+=u[1];z[2]+=u[2]}}}
      const n=next(W,t).slice(0,3),ys=new Set(W.map(w=>new Date(w[0]*864e5).getUTCFullYear())),y0=+today.slice(0,4),cy=[0,1,2].filter(j=>W.some(w=>t-w[0]>365*j&&t-w[0]<=365*(j+1))).length;o[f]={w:W.slice(-8).map(w=>ym(new Date(w[0]*864e5).toISOString())),x:n,y:cy,h:Object.entries(Y).map(([y,z])=>[+y,...z])}}
    if(Object.keys(o).length)I.push([L[0][1][0],c,o])}
  /* 4. 분야 전체: 해마다 공고 수, 최종 합격, 필기 경쟁률의 가운데 값, 달마다 공고 수(최근 3년) */
  const Z={};for(const f of 'sem'){const y={},m=Array(12).fill(0);for(const L of by.values())for(const [,p,U] of L){const V=U.filter(u=>field(u[0]).includes(f));if(!p[8].some(z=>FC[f].includes(z))&&!V.length)continue;const k=p[3].slice(0,4),o=y[k]||(y[k]=[0,0,[]]);o[0]++;for(const u of V)o[1]+=u[5];const g=V.filter(u=>general(u[0])),n=g.reduce((a,u)=>a+u[1],0),q=g.reduce((a,u)=>a+u[2],0);if(n>=20&&q&&q/n<.85)o[2].push(n/q);if(t-DN(p[3])<=1095)m[+p[3].slice(5,7)-1]++}
    Z[f]={y:Object.entries(y).map(([k,o])=>[+k,o[0],k<'2023'?0:o[1],Math.round(med(o[2])*10)/10,o[2].length]),m}}
  const SR=[...Object.entries(Q).map(([k,r])=>({f:k.match(/-([sem])\d*$/)[1],r})),...['s','e','m'].flatMap(f=>A[f].map(q=>({f,r:q.r})))];
  return{v:1,d:today,k:gauge(SR,WV,t),b:'https://job.alio.go.kr/recruitview.do?idx=',q:Q,x:X,...A,o:I,z:Z,g:G}}
const main=(f,u,out)=>{const H=JSON.parse(zlib.gunzipSync(fs.readFileSync(f))),US=JSON.parse(fs.readFileSync(u)),o=build(H,US,new Date(Date.now()+324e5).toISOString().slice(0,10));let old=null;try{old=JSON.parse(fs.readFileSync(out,'utf8'))}catch(e){}
  const n=Object.keys(o.q).length;console.log(`앱의 시험 ${n}개, 새 시험 사무 ${o.s.length} 전기 ${o.e.length} 기계 ${o.m.length}, 기관 ${o.o.length}`);if(n<100||o.o.length<100)throw new Error('통계가 너무 적어요. 앞의 파일을 그대로 둬요.');
  if(old&&JSON.stringify({...old,d:0})===JSON.stringify({...o,d:0})){console.log('바뀐 것이 없어요');return}fs.writeFileSync(out,JSON.stringify(o));console.log('크기',fs.statSync(out).size)};
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main(...process.argv.slice(2,5));
