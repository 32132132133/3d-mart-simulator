/* 채용 일정 자료 만들기. 공공데이터포털의 '재정경제부_공공기관 채용정보 조회서비스'(15125273)에서 접수 중인 공고를 받아
   필기를 준비하는 사람에게 맞는 것만 골라 작은 파일(jobs1.json) 하나로 만든다. 앱은 이 파일만 받는다.
     DATA_KEY=인증키 node run.mjs docs/gongpil
   jobs1.json 은 잡알리오만(2.3.0, 3.1.0까지의 앱), jobs2.json 은 지방공기업(clean.mjs)까지 더한 것(2.4.0, 3.2.0부터). 지방공기업이 안 되면 앞의 것을 그대로 둔다
   인증키는 환경 변수에만 있다(깃허브 저장소의 비밀값 DATA_KEY). 오류 글에도 나오지 않게 가린다. */
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';

const API='https://apis.data.go.kr/1051000/recruitment/',KEEP=new Set([1,2,3,14,15,16,17,19,20,23]);
const NCS=['','사업관리','경영회계사무','금융보험','교육자연사회과학','법률경찰소방교도국방','보건의료','사회복지종교','문화예술디자인방송','운전운송','영업판매','경비청소','이용숙박여행오락스포츠','음식서비스','건설','기계','재료','화학','섬유의복','전기전자','정보통신','식품가공','인쇄목재가구공예','환경에너지안전','농림어업','연구'];
const HIRE=[['정규직','정'],['무기계약직','공'],['비정규직','비'],['청년인턴(체험형)','체'],['청년인턴(채용형)','채']];
const sp=x=>String(x??'').split(',').map(z=>z.trim()).filter(Boolean);
export const cut=(t,n)=>{t=String(t??'').replace(/\r/g,'').replace(/[ \t\u00a0\u3000]+/g,' ').replace(/ ?\n ?/g,'\n').replace(/\n{2,}/g,'\n').trim();if(t.length<=n)return t;const s=t.slice(0,n),j=s.lastIndexOf('\n');return (j>n*.6?s.slice(0,j):s).trimEnd()+'\n…'};
const ymd=x=>{const m=String(x??'').match(/(\d{4}|\d{2})\D?(\d{2})\D?(\d{2})/);return m?`${m[1].length===2?'20'+m[1]:m[1]}-${m[2]}-${m[3]}`:''};
export const inst=n=>String(n??'').replace(/\((주|재|사|의)\)|㈜|주식회사|재단법인|사단법인|학교법인/g,' ').replace(/\s+/g,' ').trim();

/* 전형 절차 글에 적힌 날짜 뽑기: [날짜, 끝 날짜, 이름]. 필기, 면접, 발표라고 적힌 것만 뽑고 애매하면 버린다 */
export function dates(t,b){
  const out=[],lim=new Date(b+'T00:00Z').getTime(),R=/(?:(?:['’‘]?(20)?(\d{2})\s*[.년]\s*))?(\d{1,2})\s*[.월]\s*(\d{1,2})\s*(?:[.일]|(?=\s*\())/g;
  const mk=(y,m,d)=>{m=+m;d=+d;if(m<1||m>12||d<1||d>31)return '';let Y=y?2000+ +y:+b.slice(0,4);const f=()=>`${Y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;if(!y&&f()<b)Y++;const s=f(),x=new Date(s+'T00:00Z');if(isNaN(x)||x.toISOString().slice(0,10)!==s||x.getTime()<lim||x.getTime()-lim>330*864e5)return '';return s};
  for(const line of String(t).split('\n')){let ctx='',last=null,p=0;R.lastIndex=0;
    for(let m;(m=R.exec(line));){const pre=line.slice(p,m.index),y=m[2],s=mk(y&&+y>=24&&+y<=40?y:'',m[3],m[4]);p=R.lastIndex;
      if(last&&/^\s*(?:\([^)]*\))?[^가-힣]*[~∼-]\s*$/.test(pre)){if(s&&s>last[0]){last[1]=s}last=null;continue}
      if(!s){last=null;continue}
      const k=pre.replace(/\([월화수목금토일]\)/g,'').split(' / ').pop(),aft=line.slice(p,p+22).replace(/^\s*\([월화수목금토일]\)/,'').split(/[\/,]/)[0],kw=/필기|면접|서류|최종|인성|발표/.test(k);if(/접수|제출|기한|임용|입사|등록|공고|이의/.test(k)&&!/발표|필기|면접/.test(k)){last=null;continue}
      const c=/필기/.test(k)?'필기':/면접/.test(k)?'면접':/인성검사/.test(k)?'인성검사':/서류/.test(k)?'서류':/최종/.test(k)?'최종':'';if(c)ctx=c;
      const pub=/발표/.test(k)||!kw&&/^\s*(최종\s*)?합격자\s*발표/.test(aft),nm=pub?(/최종/.test(k+aft)||ctx==='최종'?'최종 발표':(c||ctx)?`${c||ctx} 발표`:'발표'):c==='필기'||c==='면접'||c==='인성검사'?c:'';
      if(!nm||/제출|기한/.test(k)&&!pub){last=null;continue}
      const o=[s,'',nm];out.push(o);last=o}}
  const seen=new Set();return out.filter(o=>{const q=o.join();if(seen.has(q))return false;seen.add(q);return true}).sort((x,y)=>x[0]<y[0]?-1:1).slice(0,12)}

/* API 의 공고 하나(또는 같은 이름을 쓴 seed) → 앱이 쓰는 모양. 안 쓸 공고는 null */
export function norm(r,steps){
  const h=[...new Set(sp(r.hireTypeNmLst).map(x=>(HIRE.find(z=>z[0]===x.replace(/\s/g,''))||[])[1]).filter(Boolean))],
    c=[...new Set((r.ncsCdLst?sp(r.ncsCdLst).map(x=>+x.slice(-3)):sp(r.ncsCdNmLst).map(x=>NCS.indexOf(x.replace(/[^가-힣]/g,'')))).filter(x=>x>0&&x<26))],
    i=+r.recrutPblntSn,b=ymd(r.pbancBgngYmd),e=ymd(r.pbancEndYmd),se=String(r.recrutSeNm??''),t=cut(r.recrutPbancTtl,120).replace(/\n/g,' '),n=inst(r.instNm).slice(0,40);
  if(!i||!b||!e||!n||!t||e<b||!h.some(x=>'정공채체'.includes(x))||!c.some(x=>KEEP.has(x)))return null;
  const s=/신입\s*\+\s*경력/.test(se)?'b':/신입/.test(se)?'n':/경력/.test(se)?'e':'f';if(s==='f')return null;
  const x=cut(r.scrnprcdrMthdExpln,900),o={i,n,t,h:h.join(''),s,c,w:sp(r.workRgnNmLst).map(z=>z.slice(0,6)).slice(0,17),m:Math.max(0,parseInt(String(r.recrutNope??'').replace(/,/g,''))||0),b,e,x,q:cut(r.aplyQlfcCn,500),p:(steps||[]).map(z=>cut(z,40).replace(/\n/g,' ')).filter(Boolean).slice(0,24),d:dates(r.scrnprcdrMthdExpln??'',b)};
  return o}
export const pack=(L,at)=>({v:1,at,l:L.filter(Boolean).sort((x,y)=>x.e<y.e?-1:x.e>y.e?1:x.i-y.i).slice(0,500)});

/* 상세의 전형 단계에서 뽑는 자리 이름. 명세에 항목 이름이 적혀 있지 않아 이름처럼 생긴 것을 찾는다 */
const stepNm=s=>{for(const k of Object.keys(s||{}))if(/(Ttl|Nm)$/.test(k)&&typeof s[k]==='string'&&s[k].trim()&&!/^\d차|^최종$/.test(s[k].trim()))return s[k].trim();return ''};
async function main(dir){const out=dir+'/jobs1.json',out2=dir+'/jobs2.json';
  const key=(process.env.DATA_KEY||'').trim();if(!key){console.log('인증키(DATA_KEY)가 없어서 쉬어요.');return}
  const K=/%[0-9a-f]{2}/i.test(key)?key:encodeURIComponent(key),hide=t=>String(t).split(key).join('***').split(K).join('***'),wait=ms=>new Promise(r=>setTimeout(r,ms));
  const get=async(p,q)=>{let er;for(let j=0;j<4;j++){try{const r=await fetch(`${API}${p}?serviceKey=${K}&resultType=json&${q}`,{signal:AbortSignal.timeout(25000)}),t=await r.text();let o;try{o=JSON.parse(t)}catch(e){throw new Error(`${r.status} ${t.slice(0,200)}`)}if(![0,200].includes(+o.resultCode))throw new Error(o.resultCode===undefined?t.slice(0,200):`${o.resultCode} ${o.resultMsg}`);return o}catch(e){er=e;await wait(1500*(j+1))}}const c=er&&er.cause;throw new Error(hide([er&&er.message,c&&(c.code||c.message),...((c&&c.errors)||[]).map(x=>x.code+' '+x.address)].filter(Boolean).join(' · ')))};
  const L=[];for(let p=1;p<=20;p++){const o=await get('list',`ongoingYn=Y&numOfRows=100&pageNo=${p}`),a=[].concat(o.result||[]).map(x=>x&&x.item||x).filter(Boolean);L.push(...a);if(p===1&&a[0])console.log('항목',Object.keys(a[0]).join(' '));if(a.length<100||L.length>=+o.totalCount)break;await wait(200)}
  let old={l:[]};try{old=JSON.parse(fs.readFileSync(out,'utf8'))}catch(e){}
  const M=new Map(old.l.map(x=>[x.i,x])),R=[];let n=0;for(const r of L){const o=norm(r);if(!o)continue;const z=M.get(o.i);if(z&&z.t===o.t&&z.e===o.e&&z.p.length)o.p=z.p;else if(n<300){n++;try{const d=await get('detail',`sn=${o.i}`),s=[].concat((d.result||{}).steps||[]).flatMap(x=>x&&x.step||x);if(n===1&&s[0])console.log('단계',Object.keys(s[0]).join(' '));o.p=[...new Set(s.map(stepNm).filter(Boolean))].map(x=>x.slice(0,40)).slice(0,24)}catch(e){console.log('상세를 못 받음',o.i,e.message)}await wait(150)}R.push(o)}
  console.log(`접수 중 ${L.length}건 가운데 ${R.length}건`);if(L.length<20)throw new Error('공고가 너무 적어요. 앞의 파일을 그대로 둬요.');
  const at=new Date().toISOString();fs.writeFileSync(out,JSON.stringify(pack(R,at)));
  let c=[];try{c=JSON.parse(fs.readFileSync(out2,'utf8')).l.filter(x=>x.i>=9e8&&x.e>=at.slice(0,10))}catch(e){}try{const {clean}=await import('./clean.mjs'),z=await clean((process.env.CLEAN_KEY||'').trim()||key,c);if(z.bad.length===17&&process.env.CLEAN_KEY){const y=await clean(key,c);if(y.bad.length<17)Object.assign(z,y)}c=z.l}catch(e){console.log('지방공기업을 못 받았어요:',hide(e.message))}
  fs.writeFileSync(out2,JSON.stringify(pack([...R,...c],at)))}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main(process.argv[2]).catch(e=>{console.log('못 만들었어요:',e.message);process.exit(1)});
