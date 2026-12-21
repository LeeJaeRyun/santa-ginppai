// 벡터 스프라이트: 모든 캐릭터·배경을 SVG로 그려 이미지로 만든다
const SPR=(()=>{
const OL='#1c1813';
const R=Math.PI/180;

// 해병대 디지털 무늬
const CAMO=(()=>{let s='',seed=11;const r=()=>(seed=(seed*9301+49297)%233280)/233280;
  const cols=['#2a2926','#5b6157','#c4c7c0','#6e6a58'];
  for(let i=0;i<46;i++){const c=cols[i%4],x=Math.floor(r()*10)*2,y=Math.floor(r()*10)*2,w=2+Math.floor(r()*3)*2,h=2+Math.floor(r()*2)*2;
    s+=`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
    if(x+w>20)s+=`<rect x="${x-20}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
    if(y+h>20)s+=`<rect x="${x}" y="${y-20}" width="${w}" height="${h}" fill="${c}"/>`}
  return s})();
const DEFS=`<defs><pattern id="cm" width="20" height="20" patternUnits="userSpaceOnUse"><rect width="20" height="20" fill="#958f79"/>${CAMO}</pattern>
<filter id="dk"><feColorMatrix type="matrix" values=".62 0 0 0 0 0 .62 0 0 0 0 0 .66 0 0 0 0 0 1 0"/></filter>
<linearGradient id="fg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d8d1c3"/></linearGradient>
<radialGradient id="cg" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#ef3a4e"/><stop offset=".55" stop-color="#c8102e"/><stop offset="1" stop-color="#860a1d"/></radialGradient>
<radialGradient id="sk" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#ffdcc2"/><stop offset="1" stop-color="#e6a681"/></radialGradient></defs>`;

const imgs=[];
function img(w,h,body,scale=2){
  const s=`<svg xmlns="http://www.w3.org/2000/svg" width="${w*scale}" height="${h*scale}" viewBox="0 0 ${w} ${h}">${DEFS}${body}</svg>`;
  const i=new Image();i.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s);imgs.push(i);return i;
}
function shade(hex,k){const n=parseInt(hex.slice(1),16);const f=v=>Math.max(0,Math.min(255,Math.round(k<0?v*(1+k):v+(255-v)*k)));
  return '#'+[n>>16,(n>>8)&255,n&255].map(f).map(v=>v.toString(16).padStart(2,'0')).join('')}

// ---------- 해병 (계급별 스킨) ----------
// K = {tier:0병사(생활복)|1부사관|2위관|3영관|4장군, ins:계급장 개수, hgc:황근출}
// 해병 생활복: 빨강 + 노랑 파이핑
const SKIN_N='#e8b48c',SKIN_H='#b97a4f',RED='#b3121e',RED_D='#7c0b13',YEL='#ffcd00';
const UNI=[
  {kind:'track'},
  {kind:'camo',vest:1},
  {kind:'camo',harness:1},
  {kind:'tunic',top:'#5d6842',pants:'#4f5937'},
  {kind:'tunic',top:'#2f3825',pants:'#283020',gen:1}
];
const uni=K=>K.hgc?{kind:'bare'}:UNI[K.tier];
// ---------- 황근출 해병: 상탈 근육, 눌러쓴 팔각모, 붉은 안광 ----------
const HS='#b06a35',HSD='#5e3214',HSL='#f3bd7e';
function hgcArm(a1,a2){return `<g transform="rotate(${a1})">
  <path d="M-9.5 -6 Q-13 8 -8.5 25 L8.5 25 Q14 11 10.5 -6 Q0 -11 -9.5 -6Z" fill="${HS}" stroke="${OL}" stroke-width="2.2"/>
  <path d="M5 -1 Q11.5 7 8 18" stroke="${HSL}" stroke-width="2.6" fill="none" opacity=".6" stroke-linecap="round"/>
  <path d="M-6 3 Q-8 12 -5 20" stroke="${HSD}" stroke-width="1.3" fill="none" opacity=".7"/>
  <g transform="translate(0 22) rotate(${a2})">
   <path d="M-8.4 -5 Q-10 8 -6.6 20 L6.6 20 Q10 7 8.4 -5Z" fill="${HS}" stroke="${OL}" stroke-width="2.2"/>
   <path d="M3 -1 Q7 6 4.5 14" stroke="${HSL}" stroke-width="2" fill="none" opacity=".5" stroke-linecap="round"/>
   <path d="M-3 2 Q0 7 -2 13" stroke="${HSD}" stroke-width="1.1" fill="none" opacity=".7"/>
   <circle cx="0" cy="23.5" r="7.6" fill="${HS}" stroke="${OL}" stroke-width="2"/>
   <path d="M-3.5 20 Q0 18.5 3.5 20" stroke="${HSD}" stroke-width="1.1" fill="none"/>
  </g></g>`}
function hgcTorso(){return `<path d="M-17 4 Q-19 -16 -28 -45 Q-22 -63 3 -64 Q29 -63 33 -46 Q26 -17 20 4 Z" fill="${HS}" stroke="${OL}" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M-17 4 Q-19 -16 -28 -45 Q-23 -57 -14 -61 Q-17 -30 -10 4Z" fill="#000" opacity=".28"/>
  <path d="M1 -51 Q15 -57 29 -46 Q30 -34 17 -31 Q5 -31 1 -38Z" fill="${HSL}" opacity=".45"/>
  <path d="M1 -37 Q13 -28 28 -36" stroke="${HSD}" stroke-width="2" fill="none" stroke-linecap="round"/>
  <path d="M1 -52 V-37" stroke="${HSD}" stroke-width="1.3" opacity=".6"/>
  <path d="M9 -27 V-4 M2 -25 Q9 -22.5 17 -26 M2 -17 Q9 -14.5 17 -18 M3 -9.5 Q9 -7.5 16 -10" stroke="${HSD}" stroke-width="1.4" fill="none" opacity=".85" stroke-linecap="round"/>
  <path d="M23 -31 Q21 -16 22 -1" stroke="${HSD}" stroke-width="1.3" fill="none" opacity=".6"/>
  <path d="M15 -50 Q22 -49 26 -44" stroke="#fff" opacity=".6" stroke-width="2.2" stroke-linecap="round" fill="none"/>
  <path d="M5 -22 l3 -1 M12 -14 l3 -1 M6 -6 l2.5 -.8" stroke="#fff" opacity=".55" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M-18.5 -4 H21.5 L21 7 H-18Z" fill="url(#cm)" stroke="${OL}" stroke-width="1.8"/>
  <rect x="-19" y="-6" width="41" height="5" rx="1" fill="#2b2a24" stroke="${OL}" stroke-width="1.3"/>
  <rect x="10" y="-7.2" width="8" height="7.4" rx="1" fill="#c9a13a" stroke="${OL}" stroke-width="1.1"/>`}
function hgcNeck(){return `<path d="M-17 -55 Q-8 -59 -6 -71 L15 -71 Q17 -60 27 -53 Q6 -50 -17 -55Z" fill="${HS}" stroke="${OL}" stroke-width="2" stroke-linejoin="round"/>
  <path d="M14 -69 Q9 -61 4 -56" stroke="${HSD}" stroke-width="1.6" fill="none"/>
  <path d="M-5 -68 Q-8 -61 -14 -57" stroke="#000" opacity=".25" stroke-width="3" fill="none"/>
  <path d="M17 -62 Q22 -57 26 -54" stroke="${HSL}" opacity=".6" stroke-width="1.8" fill="none"/>`}
const HHEAD='M-13 -8 Q-14 -17 -3 -17.5 L7 -17.5 Q15 -16 15.5 -7 L16.8 3 Q17.4 13.5 9.5 18 L-2 18.5 Q-12 15.5 -13.6 5 Z';
function hgcFace(f){
  let s=`<path d="${HHEAD}" fill="${HS}" stroke="${OL}" stroke-width="2.2" stroke-linejoin="round"/>
  <path d="M-13.6 3 Q-11.5 13.5 -2 18.5 L-4 11 Q-9.5 9 -10.5 1Z" fill="#000" opacity=".2"/>
  <path d="M-8 -4 Q-3.6 -6 -2.6 1 Q-3 7 -7.6 6.4 Q-9.4 1 -8 -4Z" fill="${HS}" stroke="${OL}" stroke-width="1.5"/>
  <path d="M-6.3 -1 Q-4.8 1 -5.8 3.6" stroke="${OL}" stroke-width=".9" fill="none"/>
  <path d="M15.3 -2 L19.2 5 L15.8 6.2" fill="${HS}" stroke="${OL}" stroke-width="1.6" stroke-linejoin="round"/>
  <path d="M3 13 Q9 17 15.5 13.5" stroke="${HSD}" stroke-width="1.4" fill="none" opacity=".7"/>
  <path d="M12 6 Q14.5 4 16.5 6" stroke="${HSL}" stroke-width="1.6" fill="none" opacity=".7"/>
  <path d="M-3 -2 L16.8 -2 L17.2 5 Q8 6.5 -3 4Z" fill="#120804" opacity=".7"/>`;
  // 입
  if(f==='shock')s+=`<path d="M9 8 L16.5 8 L16 14 L9.5 13.5Z" fill="#2a0a06" stroke="${OL}" stroke-width="1.3"/>`;
  else if(f==='sweat')s+=`<path d="M8.5 10 L16.8 9.6" stroke="#4a1a0c" stroke-width="2.6" stroke-linecap="round"/><path d="M8.5 11.6 L16.6 11.4" stroke="${HSD}" stroke-width="1" opacity=".7"/>`;
  else if(f==='sneaky')s+=`<path d="M8 10.5 Q12.5 9.6 17 7.6 Q14.5 12.4 9 12.4Z" fill="#6e2a14" stroke="${OL}" stroke-width="1.1"/>`;
  else s+=`<path d="M8 9.6 Q12.5 8.4 16.8 9.8 Q13 13 8.6 11.8Z" fill="#6e2a14" stroke="${OL}" stroke-width="1.1"/>`;
  // 붉은 안광
  const g=f==='shock'?1.4:1;
  s+=`<ellipse cx="10.5" cy="2" rx="${6.5*g}" ry="${3*g}" fill="#ff2a1a" opacity=".35"/>
  <path d="M6.6 2.4 L10 0.8 L${22+6*g} ${-1.6-g} L10 3.6Z" fill="#ff3a22"/>
  <path d="M8 2.1 L12.5 1.3" stroke="#ffe0d4" stroke-width="1" stroke-linecap="round"/>`;
  if(f==='sweat')s+=`<path d="M-12 -12 Q-15.5 -6 -12 -4 Q-8.5 -6 -12 -12Z" fill="#9fdcff" stroke="#2a6f99" stroke-width=".9"/><path d="M18.5 -1 Q16.3 3 18.5 4.4 Q20.7 3 18.5 -1Z" fill="#9fdcff" stroke="#2a6f99" stroke-width=".9"/>`;
  // 눌러쓴 팔각모 + 빨간 명찰
  s+=`<g transform="translate(0 4.5) scale(1.06)">
   <path d="M-15 -6 L-14.5 -22 L-10 -28.5 L12 -28.5 L16.5 -22 L16.5 -6 Z" fill="url(#cm)" stroke="${OL}" stroke-width="2" stroke-linejoin="round"/>
   <path d="M-10 -28.5 L-10.5 -6 M12 -28.5 L12 -6 M-14.5 -22 L16.5 -22" stroke="${OL}" stroke-width=".9" opacity=".45" fill="none"/>
   <rect x="-15" y="-11" width="31.5" height="5" fill="#000" opacity=".25"/>
   <path d="M10 -7 Q23.5 -8.8 27.5 -4 Q18 -1.8 7 -3 Z" fill="#33322b" stroke="${OL}" stroke-width="1.6" stroke-linejoin="round"/>
   <rect x="-5.5" y="-21.5" width="17" height="7.6" rx=".8" fill="#b3121e" stroke="#5c070c" stroke-width=".8"/>
   <text x="3" y="-15.8" font-size="5.2" font-weight="900" font-family="'Malgun Gothic','Apple SD Gothic Neo',sans-serif" text-anchor="middle" fill="#ffd23f">황근출</text>
  </g>`;
  return s;
}

// 계급장: 병사=가로줄, 부사관=갈매기, 위관=다이아몬드, 영관=무궁화, 장군=별
function insig(t,n,x,y,s=1){
  const off=i=>(i-(n-1)/2);let o='';
  if(t===0){const h=n*1.8;for(let i=0;i<n;i++)o+=`<rect x="-3.4" y="${(-h/2+i*1.8+.35).toFixed(2)}" width="6.8" height="1.1" fill="#151515"/>`}
  else if(t===1){const h=n*2.1;for(let i=0;i<n;i++){const y=-h/2+i*2.1;o+=`<path d="M-3.4 ${y.toFixed(2)} L0 ${(y+2).toFixed(2)} L3.4 ${y.toFixed(2)}" stroke="${YEL}" stroke-width="1.2" fill="none" stroke-linejoin="round"/>`}}
  else if(t===2){for(let i=0;i<n;i++){const c=off(i)*4.2;o+=`<path d="M${c} -2.3 L${c+1.7} 0 L${c} 2.3 L${c-1.7} 0Z" fill="#eef1f5" stroke="#6f7680" stroke-width=".45"/>`}}
  else if(t===3){for(let i=0;i<n;i++){const c=off(i)*4.6;for(let k=0;k<5;k++){const a=-Math.PI/2+k*Math.PI*2/5;o+=`<circle cx="${(c+Math.cos(a)*1.15).toFixed(2)}" cy="${(Math.sin(a)*1.15).toFixed(2)}" r=".95" fill="${YEL}" stroke="#8a6410" stroke-width=".25"/>`}o+=`<circle cx="${c}" cy="0" r=".65" fill="#b5651d"/>`}}
  else{for(let i=0;i<n;i++){const c=off(i)*4.6;let d='';for(let k=0;k<10;k++){const a=-Math.PI/2+k*Math.PI/5,r=k%2?.85:2.2;d+=`${k?'L':'M'}${(c+Math.cos(a)*r).toFixed(2)} ${(Math.sin(a)*r).toFixed(2)}`}o+=`<path d="${d}Z" fill="#eef1f5" stroke="#6f7680" stroke-width=".4"/>`}}
  return `<g transform="translate(${x} ${y}) scale(${s})">${o}</g>`;
}
// 해병대 엠블럼(독수리·지구·닻) 약식
function ega(x,y,s=1){return `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-3.6 -3.4 Q0 -5.4 3.6 -3.4 L2 -2.6 Q0 -3.4 -2 -2.6Z" fill="${YEL}"/><circle cx="0" cy=".4" r="2.5" fill="none" stroke="${YEL}" stroke-width=".9"/><path d="M-2.4 .4 H2.4 M0 -2 V2.9" stroke="${YEL}" stroke-width=".6"/><path d="M0 1.2 V4.4 M-1.8 3.4 Q0 5.2 1.8 3.4" stroke="${YEL}" stroke-width=".8" fill="none" stroke-linecap="round"/></g>`}
function pantsFill(U){return U.kind==='track'?RED:U.kind==='camo'||U.kind==='bare'?'url(#cm)':U.pants}
function leg(hx,a1,a2,K){
  const U=uni(K),P=pantsFill(U),red=P===RED;
  let foot;
  if(U.kind==='camo'||U.kind==='bare')foot=`<ellipse cx="0" cy="21" rx="8.6" ry="4" fill="${P}" stroke="${OL}" stroke-width="1.6"/>
   <path d="M-7.5 23 L5 23 Q17.5 24.5 18.5 32 L18.5 36 L-7.5 36 Z" fill="#26211c" stroke="${OL}" stroke-width="2" stroke-linejoin="round"/>
   <rect x="-7.5" y="33.5" width="26" height="3.2" rx="1" fill="#0d0c0b"/>
   <path d="M1 26.5 L11 28" stroke="#6a6258" stroke-width="1.3" stroke-linecap="round"/>`;
  else if(U.kind==='tunic')foot=`<path d="M-7.3 27 L5 27 Q17.5 28 18.5 33 L18.5 36 L-7.3 36Z" fill="#0f0f0f" stroke="${OL}" stroke-width="2" stroke-linejoin="round"/><path d="M6 29.5 Q12 29.5 15.5 32" stroke="#fff" opacity=".5" stroke-width="1.2" fill="none"/>`;
  else foot=`<path d="M-7.6 24.5 L3 24.5 Q16.5 25.5 19 31.5 L19 34 L-7.6 34Z" fill="#1f232b" stroke="${OL}" stroke-width="2" stroke-linejoin="round"/>
   <path d="M2 26.5 L5 29.5 M5.5 26.2 L8.5 29.6 M9 27 L11.5 30" stroke="#cfd3da" stroke-width=".9"/>
   <rect x="-8" y="33" width="27.5" height="3.6" rx="1.4" fill="#ece8dc" stroke="${OL}" stroke-width="1.4"/>`;
  const stripe=(y1,y2)=>red?`<path d="M2.2 ${y1} V${y2}" stroke="${YEL}" stroke-width="1.7"/>`:'';
  return `<g transform="translate(${hx} 0) rotate(${a1})">
  <rect x="-7.8" y="-7" width="15.6" height="40" rx="6" fill="${P}" stroke="${OL}" stroke-width="2"/>${stripe(-5,32)}
  ${red?'<path d="M-4 0 Q-5 14 -3.5 28" stroke="#000" opacity=".16" stroke-width="3" fill="none"/>':''}
  <g transform="translate(0 30) rotate(${a2})">
   <rect x="-7.2" y="-6" width="14.4" height="${U.kind==='camo'||U.kind==='bare'?31:U.kind==='tunic'?35:33}" rx="5.5" fill="${P}" stroke="${OL}" stroke-width="2"/>${stripe(-4,24)}
   ${red?`<rect x="-7.4" y="22" width="14.8" height="4" rx="1.5" fill="${RED_D}"/>`:''}
   ${foot}
  </g></g>`;
}
function arm(a1,a2,K){
  const U=uni(K);
  if(U.kind==='bare')return hgcArm(a1,a2);
  if(U.kind==='tee'){const sk=SKIN_H;return `<g transform="rotate(${a1})">
  <path d="M-8 -3 Q-9.5 10 -6.5 24 L6.5 24 Q9.5 10 8 -3 Z" fill="${sk}" stroke="${OL}" stroke-width="2"/>
  <path d="M2 2 Q6 10 3 18" stroke="#8a5630" stroke-width="1.1" fill="none" opacity=".7"/>
  <path d="M-8.8 -7 H8.8 V8.5 Q0 11.5 -8.8 8.5Z" fill="url(#cm)" stroke="${OL}" stroke-width="1.9"/>
  <g transform="translate(0 22) rotate(${a2})">
   <path d="M-7 -5 Q-7.8 8 -5.6 20 L5.6 20 Q7.8 8 7 -5 Z" fill="${sk}" stroke="${OL}" stroke-width="2"/>
   <path d="M-2.5 3 Q1 8 -1 14" stroke="#8a5630" stroke-width="1" fill="none" opacity=".6"/>
   <circle cx="0" cy="23" r="6.6" fill="${sk}" stroke="${OL}" stroke-width="1.8"/>
  </g></g>`}
  if(U.kind==='track')return `<g transform="rotate(${a1})">
  <rect x="-6.6" y="-6" width="13.2" height="30" rx="6" fill="${RED}" stroke="${OL}" stroke-width="2"/>
  <path d="M-3.6 -4 V24" stroke="${YEL}" stroke-width="1.6"/>
  <g transform="translate(0 22) rotate(${a2})">
   <rect x="-6" y="-5" width="12" height="24" rx="5.5" fill="${RED}" stroke="${OL}" stroke-width="2"/>
   <path d="M-3.2 -3 V15" stroke="${YEL}" stroke-width="1.5"/>
   <rect x="-6" y="14" width="12" height="5" rx="1.6" fill="${RED_D}" stroke="${OL}" stroke-width="1.3"/>
   <circle cx="0" cy="23.5" r="5.6" fill="${SKIN_N}" stroke="${OL}" stroke-width="1.8"/>
  </g></g>`;
  const top=U.kind==='camo'?'url(#cm)':U.top,hand=U.gen?'#f4f1e8':SKIN_N;
  const stripe=U.gen?`<rect x="-6.3" y="13.6" width="12.6" height="1.3" fill="#e7c35a"/><rect x="-6.3" y="16" width="12.6" height="1.3" fill="#e7c35a"/>`:U.kind==='tunic'?`<rect x="-6.3" y="14.6" width="12.6" height="1.3" fill="#e7c35a"/>`:'';
  return `<g transform="rotate(${a1})">
  <rect x="-6" y="-6" width="12" height="30" rx="6" fill="${top}" stroke="${OL}" stroke-width="2"/>
  <g transform="translate(0 22) rotate(${a2})">
   <rect x="-5.6" y="-5" width="11.2" height="25" rx="5.6" fill="${top}" stroke="${OL}" stroke-width="2"/>
   <rect x="-6.3" y="13" width="12.6" height="5.5" rx="2" fill="${top}" stroke="${OL}" stroke-width="1.4"/>${stripe}
   <circle cx="0" cy="23" r="5.6" fill="${hand}" stroke="${OL}" stroke-width="1.8"/>
  </g></g>`;
}
function ribbons(rows){
  const C=[['#c8102e','#f2c14e','#3d7bd9'],['#2f8f5b','#fff','#c8102e'],['#f2c14e','#3d7bd9','#2f8f5b']];let o='';
  for(let r=0;r<rows;r++)for(let i=0;i<3;i++)o+=`<rect x="${8+i*3.2}" y="${-45.5+r*2.3}" width="3.1" height="2.1" fill="${C[r][i]}" stroke="${OL}" stroke-width=".3"/>`;
  return o;
}
const BODY='M-17 4 Q-21.5 -28 -16 -51 Q-4 -60 11 -57 Q22.5 -52 20.5 -28 L18.5 4 Z';
function torso(K){
  const U=uni(K);let s='';
  if(U.kind==='bare')return hgcTorso();
  if(U.kind==='tee')return `<path d="M-20 3 Q-25.5 -28 -19 -53 Q-4 -62.5 13 -59.5 Q26.5 -53.5 24 -28 L21 3 Z" fill="url(#cm)" stroke="${OL}" stroke-width="2.2" stroke-linejoin="round"/>
   <path d="M-20 3 Q-25.5 -28 -19 -53 Q-15 -56 -11 -57.5 Q-16.5 -28 -13 3Z" fill="#000" opacity=".24"/>
   <path d="M4 -40 Q14 -37 22 -41" stroke="#000" opacity=".25" stroke-width="1.6" fill="none"/>
   <path d="M-20 -3 H21.5 L21 7 H-19.5Z" fill="${RED}" stroke="${OL}" stroke-width="1.8"/>
   <path d="M-19.6 -3.2 H21.4" stroke="${RED_D}" stroke-width="2.4"/>`;
  if(U.kind==='track'){
    s+=`<path d="${BODY}" fill="${RED}" stroke="${OL}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M-17 4 Q-21.5 -28 -16 -51 Q-12 -54 -8.5 -55 Q-13.5 -28 -10 4Z" fill="#000" opacity=".22"/>
    <path d="M2.5 -52 Q4 -26 2.5 0" stroke="${YEL}" stroke-width="1.8" fill="none"/>
    <path d="M18.3 -46 Q20.6 -26 18.6 2" stroke="#3a0408" stroke-width="1.3" fill="none"/>
    <path d="M14 -40 Q17 -34 13 -27" stroke="#fff" opacity=".14" stroke-width="3" fill="none"/>
    ${ega(11,-40,1.05)}
    <rect x="-17.6" y="-3" width="36.6" height="6.8" rx="2" fill="${RED_D}" stroke="${OL}" stroke-width="1.6"/>
    <path d="M-15 -1 V2.6 M-10 -1 V2.6 M-5 -1 V2.6 M0 -1 V2.6 M5 -1 V2.6 M10 -1 V2.6 M15 -1 V2.6" stroke="#000" opacity=".25" stroke-width=".8"/>`;
    return s;
  }
  const tag=`<rect x="0.5" y="-34.5" width="17" height="7.4" rx="1" fill="#d0122f" stroke="#6d0816" stroke-width="1"/>
   <text x="9" y="-28.7" font-size="5.8" font-weight="900" font-family="'Malgun Gothic','Apple SD Gothic Neo',sans-serif" text-anchor="middle" fill="#ffd23f">해병</text>`;
  if(U.kind==='tunic'){
    s+=`<path d="M-16 6 Q-20.5 -28 -15 -50 Q-4 -58.5 10 -56 Q21.5 -51 19.5 -28 L17.5 6 Z" fill="${U.top}" stroke="${OL}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M-16 6 Q-20.5 -28 -15 -50 Q-11 -53 -8 -54 Q-12.5 -28 -9 6Z" fill="#000" opacity=".22"/>
    <path d="M0.5 -55.5 L6 -43 L11 -55.5Z" fill="#ece6d3" stroke="${OL}" stroke-width=".9"/>
    <path d="M5 -50 L6 -37 L7 -50Z" fill="${U.gen?'#7a0c1c':'#2a2a20'}" stroke="${OL}" stroke-width=".6"/>
    <path d="M-2 -55 L6 -35.5 L13.5 -53.5" fill="none" stroke="${OL}" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M-2 -55 L6 -35.5 L-1 -45Z" fill="#000" opacity=".14"/>`;
    for(const y of [-28,-18,-8])s+=`<circle cx="13.5" cy="${y}" r="1.5" fill="#e7c35a" stroke="#7a5a10" stroke-width=".5"/>`;
    s+=ribbons(U.gen?3:2);
    s+=tag.replace('y="-34.5"','y="-35.5"').replace('y="-28.7"','y="-29.7"');
    s+=`<path d="M1 -23 H16 V-14 H1Z" fill="#000" opacity=".1" stroke="${OL}" stroke-width=".7"/>`;
    s+=`<rect x="-17.5" y="-6.5" width="37" height="6.5" rx="1.5" fill="${U.gen?'#c9a13a':'#4a3520'}" stroke="${OL}" stroke-width="1.5"/><rect x="10" y="-7.6" width="7" height="8.6" rx="1.2" fill="#e7c35a" stroke="${OL}" stroke-width="1.1"/>`;
    if(U.gen)s+=`<path d="M11 -55 Q3 -42 12.5 -34 Q19 -42 15 -53" stroke="#f2c14e" stroke-width="1.7" fill="none"/><path d="M13 -55 Q7 -45 13.5 -39" stroke="#f2c14e" stroke-width="1.2" fill="none"/><circle cx="12.5" cy="-33.5" r="1.3" fill="#f2c14e"/>`;
    s+=`<rect x="-4" y="-58.5" width="17" height="5" rx="1.6" fill="${U.gen?'#1b2014':'#3f482a'}" stroke="${OL}" stroke-width=".9"/>${insig(K.tier,K.ins,4.5,-56,.5)}`;
    return s;
  }
  s+=`<path d="${BODY}" fill="url(#cm)" stroke="${OL}" stroke-width="2.2" stroke-linejoin="round"/>
   <path d="M-17 4 Q-21.5 -28 -16 -51 Q-12 -54 -8.5 -55 Q-13.5 -28 -10 4Z" fill="#000" opacity=".22"/>`;
  if(U.vest)s+=`<path d="M-12.5 2 L-13.5 -45 Q-4 -51 6 -51 L18.5 -45 L17.5 2 Z" fill="#4a4d40" stroke="${OL}" stroke-width="1.8" stroke-linejoin="round"/>
   <path d="M-12 -30 H17.5 M-12 -14 H17.5" stroke="#34362c" stroke-width="1.2"/>
   <rect x="1.5" y="-21" width="7.5" height="9.5" rx="1.2" fill="#3e4136" stroke="${OL}" stroke-width="1"/><rect x="10" y="-21" width="7.5" height="9.5" rx="1.2" fill="#3e4136" stroke="${OL}" stroke-width="1"/>
   <path d="M-11 -45 L-15 -70" stroke="#1d1d1d" stroke-width="1.3" stroke-linecap="round"/><rect x="-14" y="-48" width="5" height="9" rx="1" fill="#2a2a24" stroke="${OL}" stroke-width=".8"/>`;
  if(U.harness)s+=`<path d="M-10 -52 L-6 0 M12 -54.5 L14.5 0" stroke="#3b3a2c" stroke-width="2.8"/>
   <rect x="5" y="-24" width="11" height="7.5" rx="2" fill="#1d1d1d" stroke="${OL}" stroke-width="1"/><circle cx="7.8" cy="-16" r="2.2" fill="#333" stroke="${OL}" stroke-width=".6"/><circle cx="13.2" cy="-16" r="2.2" fill="#333" stroke="${OL}" stroke-width=".6"/>`;
  s+=`<rect x="2.5" y="-48" width="13" height="9.5" rx="1" fill="#2f3024" stroke="${OL}" stroke-width=".8"/>${insig(K.tier,K.ins,9,-43.2,.72)}`;
  s+=tag;
  s+=`<rect x="-17.5" y="-6.5" width="37" height="7.5" rx="1.5" fill="#3d3b2c" stroke="${OL}" stroke-width="1.6"/>
   <rect x="9" y="-8" width="7.5" height="10.5" rx="1.2" fill="#a29c80" stroke="${OL}" stroke-width="1.2"/>`;
  if(U.harness)s+=`<path d="M-17 -5 L-10.5 -5 L-10.5 11 L-16 11Z" fill="#3a2a18" stroke="${OL}" stroke-width="1.1"/>`;
  return s;
}
// 각진 옆얼굴 + 상고머리
const HEAD='M-12.5 -7 Q-13.5 -16 -3 -16.5 L6 -16.5 Q14 -15.5 14.2 -7 L14.6 2 Q14.4 11.5 8 15.2 L-1 15.6 Q-10.5 13.5 -12.6 5 Z';
function face(f,K){
  if(K.hgc)return hgcFace(f);
  const U=uni(K),H=K.hgc,bare=U.kind==='track'||U.kind==='tee';
  const base=H?SKIN_H:SKIN_N,skin=f==='shock'?(H?'#d6a882':'#f2d6bf'):base;
  const hair=U.gen?'#9c9c9c':'#191613';
  let s=`<path d="${HEAD}" fill="${skin}" stroke="${OL}" stroke-width="2" stroke-linejoin="round"/>
  <path d="M-12.5 2 Q-11 12 -1 15.6 L-3 10 Q-9 8 -10 0Z" fill="#000" opacity=".1"/>
  <path d="M-7.6 -4 Q-3.5 -6 -2.5 1 Q-3 7 -7.4 6.2 Q-9 1 -7.6 -4Z" fill="${skin}" stroke="${OL}" stroke-width="1.5"/>
  <path d="M-6 -1 Q-4.6 1 -5.6 3.6" stroke="${OL}" stroke-width=".9" fill="none"/>`;
  if(bare)s+=`<path d="M-12.6 -7 Q-13.4 -16.2 -3 -17.6 L6.5 -17.6 Q13.6 -16.8 14.2 -9.5 L12 -10.5 Q4 -12.6 -3.5 -11.6 Q-9.5 -10.8 -12.6 -7Z" fill="${hair}" stroke="${OL}" stroke-width="1.6" stroke-linejoin="round"/>
   <path d="M-12.6 -7 Q-11 -10.6 -3.5 -11.4 L-2 -4.5 Q-4 -7.5 -8 -6.5 L-12.2 -2Z" fill="${hair}" opacity=".3"/>`;
  else s+=`<path d="M-12.5 -6 Q-12.8 -1 -11.5 3 L-9 -3Z" fill="${hair}" opacity=".55"/>`;
  s+=`<path d="M14 -2.5 L17.8 4.5 L14.2 5.6" fill="${skin}" stroke="${OL}" stroke-width="1.6" stroke-linejoin="round"/>
  <path d="M8.5 11.6 Q11 12.6 13.8 10.6" stroke="#000" opacity=".12" stroke-width="2" fill="none"/>`;
  const shades=U.gen;
  const brow=d=>`<path d="${d}" stroke="${U.gen?'#7d7d7d':'#191613'}" stroke-width="${H?3.4:2.6}" stroke-linecap="square"/>`;
  const eye=(x,y,w,h)=>shades?'':`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx=".6" fill="#141414"/>`;
  if(f==='normal'){s+=eye(6.4,-3.4,3,2.6)+brow('M3.6 -7.4 L11.6 -6.8');s+=H?`<path d="M6 9.2 L13.8 8.4 Q12 12.4 7.4 11.4Z" fill="#fff" stroke="${OL}" stroke-width="1.1" stroke-linejoin="round"/>`:`<path d="M7.5 9.6 L13.4 9" stroke="${OL}" stroke-width="1.6" stroke-linecap="round"/>`}
  if(f==='sneaky'){s+=eye(7,-2.6,3.4,1.6)+brow('M3.6 -5.6 L12 -4.6');s+=H?`<path d="M6 9.6 L14 7.6 Q12.6 12 7.6 11.6Z" fill="#fff" stroke="${OL}" stroke-width="1.1" stroke-linejoin="round"/>`:`<path d="M7 10 Q11 10.6 13.8 7.8" stroke="${OL}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`}
  if(f==='sweat'){s+=(shades?'':`<rect x="5.6" y="-4.4" width="4.6" height="4.4" fill="#fff" stroke="${OL}" stroke-width="1"/><rect x="8" y="-3.4" width="1.8" height="2.4" fill="#141414"/>`)+brow('M3.6 -9 L11.4 -7.2');
    s+=`<path d="M7 10.4 l1.6 -1.3 l1.6 1.3 l1.6 -1.3 l1.6 1.3" stroke="${OL}" stroke-width="1.3" fill="none"/>
    <path d="M-12 -13 Q-15.5 -7 -12 -5 Q-8.5 -7 -12 -13Z" fill="#9fdcff" stroke="#2a6f99" stroke-width=".9"/>
    <path d="M17.4 -10 Q15.2 -6 17.4 -4.6 Q19.6 -6 17.4 -10Z" fill="#9fdcff" stroke="#2a6f99" stroke-width=".9"/>`}
  if(f==='shock'){s+=(shades?'':`<rect x="5.2" y="-5" width="5" height="5" fill="#fff" stroke="${OL}" stroke-width="1"/><rect x="7.2" y="-3.4" width="1.6" height="1.6" fill="#141414"/>`)+brow('M3.4 -10.6 L11.6 -10.6');
    s+=`<rect x="8" y="7.6" width="5" height="5.4" rx="1" fill="#3a1010" stroke="${OL}" stroke-width="1.2"/>`}
  if(shades)s+=`<path d="M3 -4.6 L14.4 -4.6 Q14.4 1.8 9 2 Q4 2 3 -4.6Z" fill="#14181f" stroke="#c9a13a" stroke-width="1"/><path d="M5.4 -3.2 L9.4 -3.6" stroke="#fff" opacity=".55" stroke-width=".8"/>`;
  if(K.tier===3&&!H)s+=`<path d="M8 6 Q11 4.8 14.8 6.2" stroke="#191613" stroke-width="2" fill="none" stroke-linecap="round"/>`;
  if(bare)return s;
  if(U.kind==='tunic'){
    s+=`<path d="M-16 -7 Q-19.5 -19.5 -11 -26 Q4 -30.5 21.5 -25 Q25.5 -18 19 -8 Z" fill="${U.top}" stroke="${OL}" stroke-width="2" stroke-linejoin="round"/>
    <path d="M-12 -24 Q4 -28.5 19 -23.5" stroke="#fff" opacity=".15" stroke-width="2" fill="none"/>
    <rect x="-15.5" y="-12" width="34.5" height="5.2" fill="#1e2216" stroke="${OL}" stroke-width="1"/>
    <path d="M8 -7.2 Q22 -8.8 28.5 -3.6 Q19 -1 6 -3 Z" fill="#111" stroke="${OL}" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M12 -6 Q20 -6.5 25 -4" stroke="#fff" opacity=".35" stroke-width=".9" fill="none"/>
    <path d="M-6 -6.4 Q8 -3.4 20 -6.4" stroke="#e7c35a" stroke-width="1" fill="none"/>
    ${ega(6.5,-18,1.15)}`;
    if(U.gen)s+=`<path d="M9.5 -5.6 q2 -1.8 4 0 q2 -1.8 4 0 q2 -1.8 4 0 q1.6 -1.4 3.2 .2" stroke="#f2c14e" stroke-width="1.2" fill="none"/>${insig(4,K.ins,1,-9.4,.48)}`;
    return s;
  }
  // 팔각모
  s+=`<path d="M-15 -6 L-14.5 -22 L-10 -28.5 L12 -28.5 L16.5 -22 L16.5 -6 Z" fill="url(#cm)" stroke="${OL}" stroke-width="2" stroke-linejoin="round"/>
    <path d="M-10 -28.5 L-10.5 -6 M12 -28.5 L12 -6 M-14.5 -22 L16.5 -22" stroke="${OL}" stroke-width=".9" opacity=".45" fill="none"/>
    <rect x="-15" y="-10.5" width="31.5" height="4.5" fill="#000" opacity=".2"/>
    <path d="M10 -7 Q22.5 -8.8 26.5 -4.5 Q18 -2.3 8 -3.4 Z" fill="#33322b" stroke="${OL}" stroke-width="1.6" stroke-linejoin="round"/>
    <rect x="-4" y="-20" width="13" height="8" rx="1" fill="#1d1d18" opacity=".85"/>${insig(K.tier,K.ins,2.5,-16,.62)}`;
  return s;
}
function marine(P,K,scale=2){
  const fb=30*Math.cos(P.legs[0][0]*R)+36*Math.cos((P.legs[0][0]+P.legs[0][1])*R);
  const ff=30*Math.cos(P.legs[1][0]*R)+36*Math.cos((P.legs[1][0]+P.legs[1][1])*R);
  const hipY=214-Math.max(fb,ff);
  const T=`translate(70 ${hipY}) rotate(${P.lean})`;
  const U=uni(K),sk=K.hgc?SKIN_H:'#dca57e';
  let neck=`<path d="M-3.5 -63 L9.5 -63 L10.5 -51 L-4.5 -51Z" fill="${sk}" stroke="${OL}" stroke-width="1.6"/>`;
  if(U.kind==='track')neck+=`<path d="M-6 -57.5 Q3 -61 13 -57.5 L13.4 -51.5 Q3 -55 -6.4 -51.5Z" fill="${RED}" stroke="${OL}" stroke-width="1.6" stroke-linejoin="round"/><path d="M-6 -57.5 Q3 -61 13 -57.5" stroke="${YEL}" stroke-width="1.3" fill="none"/><path d="M12.6 -57 V-48" stroke="#d9d4c4" stroke-width="1.2"/>`;
  if(U.kind==='bare')neck=hgcNeck();
  else if(U.kind==='tee')neck+=`<path d="M-6.5 -56 Q3 -50.5 13.5 -56.5" stroke="${OL}" stroke-width="2.6" fill="none"/>`;
  else if(U.kind==='camo')neck+=`<path d="M-7 -55.5 L3 -47 L11.5 -56.5" fill="url(#cm)" stroke="${OL}" stroke-width="1.8" stroke-linejoin="round"/>`;
  const body=`<g transform="${T}"><g transform="translate(-2 -46)" filter="url(#dk)">${arm(...P.arms[0],K)}</g></g>
  <g transform="translate(70 ${hipY})"><g filter="url(#dk)">${leg(-3,...P.legs[0],K)}</g>${leg(3,...P.legs[1],K)}</g>
  <g transform="${T}">${torso(K)}${neck}
   <g transform="translate(${K.hgc?4:3} ${K.hgc?-77:-73})${K.hgc?' scale(1.14)':''}">${face(P.face,K)}</g>
   <g transform="translate(4 -46)">${arm(...P.arms[1],K)}</g>
  </g>`;
  const [a1,a2]=P.arms[1];
  let hx=4-22*Math.sin(a1*R)-23*Math.sin((a1+a2)*R),hy=-46+22*Math.cos(a1*R)+23*Math.cos((a1+a2)*R);
  const L=P.lean*R;const rx=hx*Math.cos(L)-hy*Math.sin(L),ry=hx*Math.sin(L)+hy*Math.cos(L);
  return {img:img(140,220,body,scale),hand:[rx,ry+hipY-214]};
}
function pose(kind,i=0){
  const p=i/8*Math.PI*2,s=Math.sin(p),c=Math.cos(p),M=Math.max;
  const idleL=[[5,3],[-5,3]];
  const sneakL=[[30*s,14+32*M(0,-c)],[-30*s,14+32*M(0,c)]];
  const runL=[[42*s,20+52*M(0,-c)],[-42*s,20+52*M(0,c)]];
  const hug=[[-38,-72],[-52,-62]];
  switch(kind){
    case 'idle':return{lean:2,legs:idleL,arms:[[10,-12],[-6,-14]],face:'normal'};
    case 'cidle':return{lean:3,legs:idleL,arms:hug,face:'normal'};
    case 'sneak':return{lean:16,legs:sneakL,arms:[[-35-10*s,-95],[-55+10*s,-90]],face:'sneaky'};
    case 'run':return{lean:14,legs:runL,arms:[[-48*s,-72],[48*s,-72]],face:'sneaky'};
    case 'csneak':return{lean:8,legs:sneakL,arms:hug,face:'sneaky'};
    case 'crun':return{lean:10,legs:runL,arms:hug,face:'sneaky'};
    case 'freeze':return{...pose('sneak',2),face:'sweat'};
    case 'cfreeze':return{...pose('csneak',2),face:'sweat'};
    case 'shock':return{lean:-7,legs:idleL,arms:[[150,12],[208,-12]],face:'shock'};
    case 'flex':return{lean:-3,legs:[[9,2],[-9,2]],arms:[[-22,-24],[26,-40]],face:'normal'};
    case 'salute':return{lean:0,legs:[[3,2],[-3,2]],arms:[[235,-43],[-4,-10]],face:'normal'};
  }
}
const SETS=new Map();
function set(K){
  const key=`${K.tier}-${K.ins}-${K.hgc?1:0}`;
  if(SETS.has(key))return SETS.get(key);
  const M={};
  for(const k of ['sneak','run','csneak','crun'])M[k]=Array.from({length:8},(_,i)=>marine(pose(k,i),K));
  for(const k of ['idle','cidle','freeze','cfreeze','shock'])M[k]=[marine(pose(k),K)];
  SETS.set(key,M);return M;
}
function card(K){return marine(pose(K.hgc?'flex':'salute'),K,7).img}
function badge(t,n){return img(44,16,`<rect x="1" y="1" width="42" height="14" fill="${t===0?'#cdbf8f':'#262a1c'}" stroke="${OL}" stroke-width="1.2"/>${insig(t,n,22,8,t===0?1.45:1.35)}`,10)}


// ---------- 산타 ----------
function cloud(a,fill='url(#fg)'){return a.map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${OL}" stroke-width="2.2"/>`).join('')+a.map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r-2.1}" fill="${fill}"/>`).join('')}
function fluff(x,y,w,h){const n=Math.max(2,Math.round(w/(h*.72))),a=[];for(let i=0;i<=n;i++)a.push([x+h/2+i*(w-h)/n,y+h/2,h/2]);
  return cloud(a)+`<rect x="${x+h/2}" y="${y+2.2}" width="${w-h}" height="${h-4.4}" fill="url(#fg)"/>`}
function sleeve(d){return `<path d="${d}" fill="none" stroke="${OL}" stroke-width="27" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#b80e29" stroke-width="22" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#e23347" stroke-width="7" stroke-linecap="round" opacity=".45" transform="translate(-2 -4)"/>`}
function glove(x,y){return `<circle cx="${x}" cy="${y}" r="11.5" fill="#f3efe6" stroke="${OL}" stroke-width="2.2"/><path d="M${x-5} ${y+3} q5 4 10 0" stroke="#bdb5a5" stroke-width="1.5" fill="none"/>`}
function cuff(x,y){return `<ellipse cx="${x}" cy="${y}" rx="12" ry="6.5" fill="url(#fg)" stroke="${OL}" stroke-width="2"/>`}
function santa(st,f=0){
  const front=st==='watch'||st==='caught';
  let s=`<rect x="92" y="232" width="24" height="40" fill="#8e0b1f" stroke="${OL}" stroke-width="2"/><rect x="126" y="232" width="24" height="40" fill="#8e0b1f" stroke="${OL}" stroke-width="2"/>
  <path d="M80 268 Q82 260 96 260 L118 260 L118 292 L78 292 Q72 292 74 284Z" fill="#1b1b1b" stroke="${OL}" stroke-width="2.2"/>
  <path d="M162 268 Q160 260 146 260 L124 260 L124 292 L164 292 Q170 292 168 284Z" fill="#1b1b1b" stroke="${OL}" stroke-width="2.2"/>
  <ellipse cx="90" cy="272" rx="7" ry="3" fill="#fff" opacity=".25"/><ellipse cx="152" cy="272" rx="7" ry="3" fill="#fff" opacity=".25"/>
  <path d="M62 160 Q57 250 66 262 L176 262 Q185 250 180 160 Q173 116 121 111 Q69 116 62 160 Z" fill="url(#cg)" stroke="${OL}" stroke-width="2.6"/>`;
  if(front)s+=`<rect x="110" y="116" width="22" height="136" fill="url(#fg)" stroke="${OL}" stroke-width="2"/>`;
  else s+=`<path d="M121 120 L121 192 M121 212 L121 250" stroke="#7a0818" stroke-width="2" opacity=".6"/>`;
  s+=`<rect x="61" y="193" width="120" height="19" fill="#1d1d1d" stroke="${OL}" stroke-width="2"/>`;
  if(front)s+=`<rect x="106" y="188" width="30" height="29" rx="4" fill="#f2c14e" stroke="${OL}" stroke-width="2"/><rect x="113.5" y="195.5" width="15" height="14" rx="2" fill="#1d1d1d"/><rect x="109" y="190" width="5" height="25" rx="2" fill="#fff" opacity=".35"/>`;
  s+=fluff(62,246,118,21)+fluff(82,106,78,19);
  // 팔
  if(st==='watch'){s+=sleeve('M72 132 Q36 162 58 192')+sleeve('M170 132 Q206 162 184 192')+cuff(58,186)+cuff(184,186)+glove(58,198)+glove(184,198)}
  else if(st==='caught'){s+=sleeve('M74 134 Q46 126 22 118')+sleeve('M170 132 Q206 162 184 192')+cuff(28,120)+cuff(184,186)+glove(16,117)+`<rect x="-4" y="111.5" width="18" height="8" rx="4" fill="#f3efe6" stroke="${OL}" stroke-width="2"/>`+glove(184,198)}
  else{const w=f?-4:3;
    s+=sleeve('M72 134 Q60 170 66 198')+cuff(66,194)+glove(66,206)+sleeve(`M170 134 Q200 150 222 ${134+w}`)+cuff(216,134+w);
    s+=`<path d="M228 ${130+w} Q238 ${100+w} 248 ${92+w} Q242 ${114+w} 232 ${130+w}Z" fill="#f3efe6" stroke="${OL}" stroke-width="1.6"/><path d="M229 ${132+w} L246 ${96+w}" stroke="${OL}" stroke-width="1"/>`+glove(226,134+w)}
  // 머리
  if(st==='away'){
    s+=cloud([[121,84,32],[94,104,14],[148,104,14],[104,118,15],[138,118,15],[121,124,15],[96,76,13],[146,76,13]]);
    s+=`<path d="M100 100 Q121 112 142 100" stroke="#cfc6b5" stroke-width="2" fill="none"/>`;
  }else if(st==='warn'){
    s+=cloud([[134,82,30],[150,104,15],[136,118,15],[148,70,12]]);
    s+=`<ellipse cx="105" cy="88" rx="24" ry="28" fill="url(#sk)" stroke="${OL}" stroke-width="2.2"/><ellipse cx="98" cy="99" rx="6.5" ry="4.2" fill="#f08a8a" opacity=".6"/>`;
    s+=cloud([[98,122,19],[84,108,12],[114,134,17],[126,122,15],[102,140,14]]);
    s+=`<path d="M100 103 Q86 97 74 108 Q88 114 102 107Z" fill="url(#fg)" stroke="${OL}" stroke-width="2"/>`;
    s+=`<circle cx="81" cy="95" r="7.6" fill="#ec8e7a" stroke="${OL}" stroke-width="2"/><circle cx="78.5" cy="92.5" r="2" fill="#fff" opacity=".6"/>`;
    s+=`<ellipse cx="96" cy="84" rx="4.8" ry="3.6" fill="#fff" stroke="${OL}" stroke-width="1.4"/><circle cx="93" cy="84" r="2.4" fill="#1a1a1a"/>`;
    s+=cloud([[99,74,5.5],[92,74.5,5]]);
    s+=`<circle cx="96" cy="84" r="8.4" fill="none" stroke="#c9a13a" stroke-width="1.9"/><path d="M104 83 L116 81" stroke="#c9a13a" stroke-width="1.6"/>`;
  }else{
    const mad=st==='caught';
    s+=`<circle cx="90" cy="89" r="7" fill="url(#sk)" stroke="${OL}" stroke-width="2"/><circle cx="152" cy="89" r="7" fill="url(#sk)" stroke="${OL}" stroke-width="2"/>`;
    s+=cloud([[90,74,12],[152,74,12]]);
    s+=`<circle cx="121" cy="86" r="30" fill="url(#sk)" stroke="${OL}" stroke-width="2.2"/>`;
    s+=`<ellipse cx="102" cy="97" rx="7" ry="4.5" fill="#f08a8a" opacity=".6"/><ellipse cx="140" cy="97" rx="7" ry="4.5" fill="#f08a8a" opacity=".6"/>`;
    s+=cloud([[121,128,26],[97,116,17],[145,116,17],[105,140,17],[137,140,17],[121,153,17],[89,100,11],[153,100,11]]);
    if(mad)s+=`<ellipse cx="121" cy="122" rx="11" ry="9" fill="#5a1010" stroke="${OL}" stroke-width="2"/><ellipse cx="121" cy="127" rx="6" ry="3.2" fill="#d9556a"/>`;
    s+=`<path d="M121 104 Q105 95 92 108 Q105 115 121 108Z M121 104 Q137 95 150 108 Q137 115 121 108Z" fill="url(#fg)" stroke="${OL}" stroke-width="2"/>`;
    s+=`<circle cx="121" cy="98" r="8.2" fill="#ec8e7a" stroke="${OL}" stroke-width="2"/><circle cx="118" cy="95" r="2.2" fill="#fff" opacity=".6"/>`;
    if(mad){
      s+=`<circle cx="109" cy="84" r="9" fill="#ff2b2b" opacity=".35"/><circle cx="133" cy="84" r="9" fill="#ff2b2b" opacity=".35"/>
      <ellipse cx="109" cy="84" rx="5" ry="4" fill="#ff2b2b" stroke="${OL}" stroke-width="1.4"/><ellipse cx="133" cy="84" rx="5" ry="4" fill="#ff2b2b" stroke="${OL}" stroke-width="1.4"/>
      <circle cx="107.5" cy="83" r="1.3" fill="#fff"/><circle cx="131.5" cy="83" r="1.3" fill="#fff"/>`;
      s+=cloud([[100,71,4.8],[106,74,5.2],[112,78,4.6]])+cloud([[130,78,4.6],[136,74,5.2],[142,71,4.8]]);
    }else{
      s+=`<ellipse cx="109" cy="84" rx="5.2" ry="3.7" fill="#fff" stroke="${OL}" stroke-width="1.4"/><ellipse cx="133" cy="84" rx="5.2" ry="3.7" fill="#fff" stroke="${OL}" stroke-width="1.4"/>
      <circle cx="106.4" cy="84.6" r="2.5" fill="#1a1a1a"/><circle cx="130.4" cy="84.6" r="2.5" fill="#1a1a1a"/>
      <path d="M103 82.6 Q109 78.6 115 82.6 L115 80 Q109 76 103 80Z" fill="url(#sk)" stroke="${OL}" stroke-width="1.6"/>
      <path d="M127 82.6 Q133 78.6 139 82.6 L139 80 Q133 76 127 80Z" fill="url(#sk)" stroke="${OL}" stroke-width="1.6"/>`;
      s+=cloud([[102,74,4.8],[108,72.5,5.2],[114,73.5,4.6]])+cloud([[128,68,4.6],[134,66,5.2],[140,67.5,4.8]]);
    }
    s+=`<circle cx="109" cy="84" r="8.6" fill="none" stroke="#c9a13a" stroke-width="1.9"/><circle cx="133" cy="84" r="8.6" fill="none" stroke="#c9a13a" stroke-width="1.9"/><path d="M117.6 84 Q121 81.5 124.4 84" stroke="#c9a13a" stroke-width="1.6" fill="none"/>`;
  }
  // 모자
  s+=`<path d="M88 62 Q90 21 128 13 Q166 9 184 44 Q172 39 162 46 Q156 36 152 62 Z" fill="url(#cg)" stroke="${OL}" stroke-width="2.4" stroke-linejoin="round"/>`;
  s+=`<path d="M100 50 Q104 28 128 20" stroke="#ef4a5c" stroke-width="5" fill="none" stroke-linecap="round" opacity=".5"/>`;
  s+=cloud([[183,46,11.5]])+fluff(84,52,74,21);
  return img(250,300,s);
}
const SANTA={away:[santa('away',0),santa('away',1)],warn:[santa('warn')],watch:[santa('watch')],caught:[santa('caught')]};

// ---------- 선물 ----------
function gift(g){
  const c=g.c,r=g.r,d=shade(c,-.38);
  const s=`<defs><linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}"/><stop offset="1" stop-color="${d}"/></linearGradient></defs>
  <rect x="5" y="20" width="50" height="34" rx="3" fill="url(#b)" stroke="${OL}" stroke-width="2"/>
  <rect x="5" y="20" width="50" height="6" fill="#000" opacity=".18"/>
  <rect x="2" y="13" width="56" height="11" rx="2.5" fill="${shade(c,.12)}" stroke="${OL}" stroke-width="2"/>
  <rect x="26" y="13" width="8" height="41" fill="${r}" stroke="${OL}" stroke-width="1.4"/>
  <rect x="27.5" y="25" width="2" height="28" fill="#fff" opacity=".35"/>
  <path d="M30 13 Q17 -1 13 8 Q13 16 30 13Z M30 13 Q43 -1 47 8 Q47 16 30 13Z" fill="${r}" stroke="${OL}" stroke-width="1.6" stroke-linejoin="round"/>
  <path d="M30 13 L22 22 M30 13 L38 22" stroke="${r}" stroke-width="4" stroke-linecap="round"/>
  <circle cx="30" cy="13" r="3.6" fill="${shade(r,-.1)}" stroke="${OL}" stroke-width="1.4"/>
  <rect x="9" y="27" width="5" height="23" rx="2.5" fill="#fff" opacity=".2"/>`;
  return img(60,56,s,3);
}

// ---------- 트리 ----------
function tree(){
  function tier(t,b,hw){
    let d=`M120 ${t} Q${120+hw*.45} ${(t+b)/2} ${120+hw} ${b}`;const n=6,st=hw*2/n;
    for(let i=0;i<n;i++){const x0=120+hw-i*st;d+=` Q${x0-st/2} ${b+12} ${x0-st} ${b}`}
    return d+` Q${120-hw*.45} ${(t+b)/2} 120 ${t}Z`;
  }
  const T=[[190,292,108],[112,218,84],[40,142,60]];
  let s=`<defs><linearGradient id="tg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#34a45c"/><stop offset=".5" stop-color="#1f7440"/><stop offset="1" stop-color="#124a28"/></linearGradient>
  <linearGradient id="sg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset="1" stop-color="#e0a520"/></linearGradient></defs>
  <rect x="110" y="282" width="20" height="24" fill="#5a3a22" stroke="${OL}" stroke-width="2"/>
  <path d="M86 302 L154 302 L147 338 L93 338Z" fill="#c8102e" stroke="${OL}" stroke-width="2.2" stroke-linejoin="round"/>
  <rect x="86" y="306" width="68" height="8" fill="#f2c14e" stroke="${OL}" stroke-width="1.6"/>
  <path d="M95 318 L99 336" stroke="#fff" stroke-width="3" opacity=".25" stroke-linecap="round"/>`;
  for(const [t,b,hw] of T){
    s+=`<path d="${tier(t+6,b+6,hw)}" fill="#0c3a1e"/>`;
    s+=`<path d="${tier(t,b,hw)}" fill="url(#tg)" stroke="${OL}" stroke-width="2.2" stroke-linejoin="round"/>`;
    for(let i=0;i<6;i++){const y=t+(b-t)*(.35+i*.1),x=120-hw*(.5-i*.12)*(y-t)/(b-t);s+=`<path d="M${x} ${y} l8 -6" stroke="#4fc27a" stroke-width="2.4" stroke-linecap="round" opacity=".55"/>`}
    s+=`<path d="M${120-hw*.72} ${b-16} Q120 ${b+4} ${120+hw*.72} ${b-30}" stroke="#7a5a10" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M${120-hw*.72} ${b-16} Q120 ${b+4} ${120+hw*.72} ${b-30}" stroke="#f2c14e" stroke-width="3" fill="none" stroke-linecap="round" stroke-dasharray="2 4"/>`;
  }
  const orn=[[78,270,'#c8102e'],[160,262,'#3d7bd9'],[120,250,'#f2c14e'],[92,196,'#f2c14e'],[148,186,'#c8102e'],[110,124,'#3d7bd9'],[136,110,'#c8102e'],[60,286,'#f2c14e'],[182,284,'#c8102e']];
  for(const [x,y,c] of orn)s+=`<line x1="${x}" y1="${y-11}" x2="${x}" y2="${y-7}" stroke="#d9c27a" stroke-width="1.5"/><circle cx="${x}" cy="${y}" r="7.5" fill="${c}" stroke="${OL}" stroke-width="1.8"/><circle cx="${x-2.5}" cy="${y-2.5}" r="2.2" fill="#fff" opacity=".7"/>`;
  let st='';for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=i%2?9:22;st+=`${i?'L':'M'}${(120+Math.cos(a)*r).toFixed(1)} ${(34+Math.sin(a)*r).toFixed(1)}`}
  s+=`<path d="${st}Z" fill="url(#sg)" stroke="${OL}" stroke-width="2.2" stroke-linejoin="round"/>`;
  return img(240,340,s);
}

// ---------- 배경 ----------
function room(){
  let s=`<defs><linearGradient id="wl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c3527"/><stop offset="1" stop-color="#1d241a"/></linearGradient>
  <linearGradient id="wd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a3e28"/><stop offset="1" stop-color="#3a271a"/></linearGradient>
  <linearGradient id="fl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a402b"/><stop offset="1" stop-color="#2e2016"/></linearGradient>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050b26"/><stop offset="1" stop-color="#1b2a5c"/></linearGradient>
  <linearGradient id="lk" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a6440"/><stop offset="1" stop-color="#5e4129"/></linearGradient></defs>
  <rect width="960" height="446" fill="url(#wl)"/>`;
  for(let x=32;x<960;x+=64)s+=`<rect x="${x}" y="0" width="2" height="330" fill="#ffffff" opacity=".035"/>`;
  s+=`<rect y="336" width="960" height="110" fill="url(#wd)"/><rect y="330" width="960" height="8" fill="#6b4a30" stroke="${OL}" stroke-width="1.5"/>`;
  for(let x=10;x<960;x+=120)s+=`<rect x="${x}" y="350" width="100" height="84" rx="3" fill="none" stroke="#2a1c12" stroke-width="2" opacity=".6"/>`;
  s+=`<rect y="446" width="960" height="94" fill="url(#fl)"/>`;
  for(let x=0;x<960;x+=88)s+=`<rect x="${x+(x/88%2?40:0)}" y="446" width="2" height="94" fill="#000" opacity=".25"/>`;
  s+=`<rect y="476" width="960" height="2" fill="#000" opacity=".2"/><rect y="508" width="960" height="2" fill="#000" opacity=".2"/><rect y="446" width="960" height="5" fill="#1d140d"/>`;
  // 창문
  s+=`<rect x="274" y="74" width="226" height="192" rx="6" fill="#6b4a30" stroke="${OL}" stroke-width="2.4"/>
  <rect x="292" y="92" width="190" height="156" fill="url(#sky)" stroke="${OL}" stroke-width="2"/>
  <circle cx="440" cy="126" r="18" fill="#f8f1d8"/><circle cx="448" cy="119" r="16" fill="#0a1233"/>`;
  for(const [x,y] of [[310,110],[345,135],[370,104],[410,150],[468,170],[330,170],[420,110]])s+=`<circle cx="${x}" cy="${y}" r="1.2" fill="#fff" opacity=".8"/>`;
  s+=`<path d="M292 248 L292 214 L320 214 L320 200 L352 200 L352 220 L398 220 L398 206 L440 206 L440 222 L482 222 L482 248Z" fill="#0b1433"/>
  <path d="M292 216 L320 216 L320 202 L352 202 L352 222 L398 222 L398 208 L440 208 L440 224 L482 224" stroke="#e8eefc" stroke-width="4" fill="none"/>`;
  for(const [x,y] of [[330,232],[372,236],[418,230],[458,238]])s+=`<rect x="${x}" y="${y}" width="6" height="7" fill="#ffd27a" opacity=".8"/>`;
  s+=`<rect x="268" y="258" width="238" height="12" rx="4" fill="#7a5636" stroke="${OL}" stroke-width="2"/>`;
  // 현수막
  s+=`<path d="M58 40 L70 64 M232 40 L220 64" stroke="#2a1c12" stroke-width="2"/>
  <rect x="38" y="62" width="214" height="52" rx="4" fill="#c8102e" stroke="${OL}" stroke-width="2.4"/>
  <rect x="45" y="68" width="200" height="40" rx="2" fill="none" stroke="#f2c14e" stroke-width="2"/>`;
  // 산타 명단 팻말
  s+=`<rect x="798" y="58" width="154" height="46" rx="6" fill="#6b4a30" stroke="${OL}" stroke-width="2.2"/><rect x="805" y="65" width="140" height="32" rx="3" fill="#f3eee2"/>`;
  // 관물대
  s+=`<path d="M6 214 L24 204 L24 446 L6 446Z" fill="#6b4a30" stroke="${OL}" stroke-width="2"/>
  <rect x="24" y="200" width="118" height="246" rx="5" fill="url(#lk)" stroke="${OL}" stroke-width="2.4"/>
  <rect x="32" y="214" width="102" height="222" rx="3" fill="#24180f" stroke="${OL}" stroke-width="1.6"/>
  <rect x="32" y="298" width="102" height="8" fill="#7a5636" stroke="${OL}" stroke-width="1.4"/><rect x="32" y="368" width="102" height="8" fill="#7a5636" stroke="${OL}" stroke-width="1.4"/>
  <path d="M40 222 L40 290 M50 222 L50 290" stroke="#4f6b3a" stroke-width="7" stroke-linecap="round"/>
  <rect x="30" y="178" width="106" height="26" rx="5" fill="#c8102e" stroke="${OL}" stroke-width="2"/>`;
  // 벽걸이 팔각모
  for(const x of [260,372,492]){s+=`<circle cx="${x}" cy="296" r="2.5" fill="#999"/><g transform="translate(${x-2} 316) scale(.9)"><path d="M-15 -6 L-14.5 -22 L-10 -28.5 L12 -28.5 L16.5 -22 L16.5 -6 Z" fill="url(#cm)" stroke="${OL}" stroke-width="2"/><path d="M-15 -6 Q0 0 16 -6 L18 -2 Q0 4 -17 -2Z" fill="#3a3626" stroke="${OL}" stroke-width="1.5"/><circle cx="1" cy="-16" r="3.5" fill="#151515"/></g>`}
  // 침상
  s+=`<rect x="186" y="370" width="410" height="20" rx="4" fill="#8a6440" stroke="${OL}" stroke-width="2.2"/><rect x="194" y="390" width="394" height="56" fill="#4f3621" stroke="${OL}" stroke-width="2"/>`;
  for(let x=214;x<590;x+=62)s+=`<rect x="${x}" y="390" width="3" height="56" fill="#000" opacity=".3"/>`;
  for(const bx of [232,344,460]){
    s+=`<ellipse cx="${bx+10}" cy="366" rx="17" ry="7" fill="#e9e4d6" stroke="${OL}" stroke-width="1.8"/>
    <circle cx="${bx+12}" cy="356" r="11.5" fill="#efc29a" stroke="${OL}" stroke-width="1.8"/>
    <path d="M${bx+1} 352 Q${bx+6} 342 ${bx+18} 345 Q${bx+12} 348 ${bx+8} 356Z" fill="#2b241e"/>
    <path d="M${bx+16} 356 q2.5 1.5 5 0" stroke="${OL}" stroke-width="1.3" fill="none"/>
    <path d="M${bx+18} 372 Q${bx+22} 340 ${bx+54} 344 Q${bx+90} 346 ${bx+98} 372 Z" fill="#5a6b48" stroke="${OL}" stroke-width="2"/>
    <path d="M${bx+30} 352 Q${bx+60} 348 ${bx+90} 362" stroke="#465538" stroke-width="3" fill="none"/>`;
  }
  s+=`<rect x="548" y="350" width="42" height="9" rx="2" fill="#5a6b48" stroke="${OL}" stroke-width="1.5"/><rect x="546" y="358" width="46" height="9" rx="2" fill="#6b7a52" stroke="${OL}" stroke-width="1.5"/><rect x="548" y="366" width="42" height="6" rx="2" fill="#5a6b48" stroke="${OL}" stroke-width="1.5"/>`;
  // 산타 책상
  s+=`<rect x="898" y="348" width="80" height="12" rx="3" fill="#7a5636" stroke="${OL}" stroke-width="2"/><rect x="944" y="360" width="10" height="86" fill="#5a3e28" stroke="${OL}" stroke-width="1.8"/>
  <path d="M912 352 Q906 400 916 430 Q924 448 946 446 L936 440 Q924 420 930 352Z" fill="#f3eee2" stroke="${OL}" stroke-width="1.8"/>`;
  for(let y=366;y<430;y+=9)s+=`<path d="M${915+(y-366)*.05} ${y} h10" stroke="#9a8f7a" stroke-width="1.2"/>`;
  s+=`<rect x="952" y="324" width="8" height="24" fill="#f3eee2" stroke="${OL}" stroke-width="1.5"/><path d="M956 312 Q962 320 956 325 Q950 320 956 312Z" fill="#ffcf5a"/>`;
  return img(960,540,s,1.5);
}

return {imgs,set,card,badge,SANTA,gift,tree:tree(),room:room()};
})();
