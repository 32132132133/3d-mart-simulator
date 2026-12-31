/* 지방공기업 공고(클린아이 채용정보, 공공데이터포털 15159757) → 앱이 쓰는 모양. 번호는 잡알리오와 안 겹치게 9억을 더한다(앱의 '원문 보기'가 이걸로 어느 사이트인지 안다) */
import {dates,inst,cut} from './run.mjs';
export const BASE=900000000;
const SIDO=['서울','부산','대구','인천','광주','대전','울산','경기','강원','충북','충남','전북','전남','경북','경남','제주','세종'];
const NM=['','사업관리','경영회계사무','금융보험','교육자연사회과학','법률경찰소방교도국방','보건의료','사회복지종교','문화예술디자인방송','운전운송','영업판매','경비청소','이용숙박여행오락스포츠','음식서비스','건설','기계','재료','화학','섬유의복','전기전자','정보통신','식품가공','인쇄목재가구공예','환경에너지안전','농림어업','연구'];
const TY={일반정규직:'정',무기계약직:'공',인턴:'체'};
const un=t=>String(t??'').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&amp;/g,'&'),v=t=>{t=un(t).trim();return /^(null|-|없음|해당없음|\.)$/i.test(t)?'':t};
export const items=x=>[...String(x).matchAll(/<item>([\s\S]*?)<\/item>/g)].map(m=>Object.fromEntries([...m[1].matchAll(/<(\w+)>([\s\S]*?)<\/\1>/g)].map(k=>[k[1],v(k[2])])));
/* 제목과 직무 글에서 분야를 짐작한다 */
const G=[[2,/사무|행정|경영|회계|총무|인사|일반직|역무/],[15,/기계|설비/],[19,/전기|전자|통신설비/],[14,/토목|건축|건설|조경/],[20,/전산|정보통신|IT|통신/],[17,/화공|화학/],[23,/환경|에너지|안전관리|산업안전/],[3,/금융|보증/]];
export function normC(r,sd){
  const n=inst(r.ENT_NAME).slice(0,40),t=cut(r.ENT_TITLE,120).replace(/\n/g,' ').replace(/^[-\s]+/,'').replace(/\s*-\s{2,}-?\s*/g,' '),b=r.PUB_DATE||'',e=r.PUB_END_DATE||'',ty=/체험/.test(t)?'체':/채용형|채용연계/.test(t)?'채':/공무직|무기계약|기간제|계약직/.test(t)&&!/일반직|정규직/.test(t)?/공무직|무기계약/.test(t)?'공':'':TY[r.JOB_TYPE],no=+r.NO,po=r.POSITION||'',all=[t,po,r.DUTY_DETAIL].join(' ');
  if(!no||!n||!t||!ty||!/^\d{4}-\d\d-\d\d$/.test(b)||!/^\d{4}-\d\d-\d\d$/.test(e)||e<b)return null;
  if(/합격자|결과\s*(발표|공고|안내)|임용\s*(등록|예정|후보)|채용\s*(취소|철회)/.test(t))return null; /* 끝난 채용의 알림도 공고로 올라온다 */
  if(/의료|병원/.test(r.ENT_KIND+n)&&!/행정|사무|전기|기계|전산/.test(all))return null;
  if(/의사|전문의|간호|약사|조리|환경미화|미화원|요양|보육|경비원|보안요원|강사|지도자/.test(t+po))return null;
  if(/임원|사장|이사장|원장|대표이사|상임이사|본부장|단장|센터장|관장|팀장|실장/.test(po+' '+t)&&!/신입|일반직|공개경쟁/.test(t))return null;
  const c0=NM.indexOf((r.ENT_RECRUIT||'').replace(/[^가-힣]/g,'')),c=new Set(c0>0?[c0]:[]);for(const [k,R] of G)if(R.test(t+' '+po+' '+(r.DUTY_DETAIL||'').slice(0,200)))c.add(k);
  const vague=c0<1&&![...c].some(k=>k!==2)||c0===-1&&!c.size;if(vague&&/공개|신규|직원|신입|정규|채용/.test(t)){c.add(2);c.add(15);c.add(19)}
  if(!c.size||[...c].every(k=>[4,5,6,7,8,9,10,11,12,13,24,25].includes(k)))return null;
  const s=/신입\s*\+\s*경력/.test(r.EMPLOY_GB)?'b':/신입/.test(r.EMPLOY_GB)?'n':'e',x=[r.JUDGE_METHOD,r.JOB_SEEK_ETC].filter(z=>z&&!/참조|참고/.test(z)||z&&z.length>30).join('\n').replace(/\s*(?:-\)|→|➝)\s*/g,' → '),q=[[r.ENT_LICENSE1,r.ENT_LICENSE2,r.ENT_LICENSE3,r.ENT_LICENSE4].filter(Boolean).length?'자격증: '+[r.ENT_LICENSE1,r.ENT_LICENSE2,r.ENT_LICENSE3,r.ENT_LICENSE4].filter(Boolean).join(', '):'',r.LOCAL_YN==='Y'?'지역 제한: '+(r.LOCAL_REASON||r.LOCAL_NAME||'공고문을 확인하세요'):'',r.SPECIAL_ITEM?'우대: '+r.SPECIAL_ITEM:''].filter(Boolean).join('\n');
  const o={i:BASE+no,n,t,h:ty,s,c:[...c].sort((x,y)=>x-y),w:[SIDO[sd-1]].filter(Boolean),m:Math.min(99999,parseInt(String(r.EMPLOY_NUM).replace(/[^\d]/g,''))||0),b,e,x:cut(x,900),q:cut(q,500),p:po?[po.slice(0,40)]:[],d:dates(x,b)};if(vague)o.z=1;if(/만원|억/.test(r.YEARINCOME||''))o.y=r.YEARINCOME.slice(0,20);if(r.LOCAL_YN==='Y')o.r=1;return o}
/* 17개 시도를 모두 받는다. 하나라도 끝내 못 받으면 그 시도는 앞의 것을 쓴다 */
export async function clean(key,old){
  const K=/%[0-9a-f]{2}/i.test(key)?key:encodeURIComponent(key),R=[],seen=new Set();let bad=[],n=0;
  for(let i=1;i<=17;i++){const sd='0070'+String(i).padStart(2,'0');let ok=0;for(let p=1;p<=9;p++){let t='';for(let j=0;j<4;j++)try{const r=await fetch(`https://apis.data.go.kr/B551982/openApiEmployInfo/openXmlEmployInfo?serviceKey=${K}&type=xml&sidoCd=${sd}&pageNo=${p}&numOfRows=100`,{signal:AbortSignal.timeout(30000)});t=await r.text();if(/<resultCode>\s*(0|3)\s*</.test(t))break;t=''}catch(e){t='';await new Promise(r=>setTimeout(r,1500*(j+1)))}
      if(!t){ok=0;break}ok=1;const a=items(t);n+=a.length;for(const r of a){const o=normC(r,i);if(o&&!seen.has(o.i)){seen.add(o.i);R.push(o)}}if(a.length<100)break}
    if(!ok){bad.push(sd);for(const o of old||[])if(o.i>=BASE&&o.w[0]===SIDO[i-1]&&!seen.has(o.i)){seen.add(o.i);R.push(o)}}}
  /* 같은 공고를 다시 올린 것은 나중 것만 */
  R.sort((a,b)=>b.i-a.i);const tw=new Set(),D=R.filter(o=>{const k=o.n+'|'+o.t+'|'+o.w[0];if(tw.has(k))return false;tw.add(k);return true});R.length=0;R.push(...D);
  console.log(`지방공기업 ${n}건 가운데 ${R.length}건${bad.length?', 못 받은 시도 '+bad.join(' '):''}`);return {l:R,bad}}
