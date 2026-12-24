// Draws public/og.png (the link preview) from public/studies.json.
// Runs only when the picture would change, and gives it a new ?v= address so apps fetch the new one.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright-core';
const at=p=>new URL(p,import.meta.url), PUB='../../public/';
const d=JSON.parse(readFileSync(at(PUB+'studies.json'),'utf8')).filter(s=>/^Verified/.test(s.audit||'')&&s.status==='Published');
const n=(...v)=>d.filter(s=>v.includes(s.v)).length;
const G=[['AI won',n('ai'),'#ff4f00'],['AI helped',n('both','tool'),'linear-gradient(135deg,#ff4f00 50%,#1d4ed8 50%)'],['Tie or no gain',n('match','none','mixed'),'#b3b8c0'],['Doctors won',n('doc'),'#1d4ed8'],['AI made it worse',n('harm'),'#0e1013']];
const total=G.reduce((a,g)=>a+g[1],0);
if(d.length<100||total!==d.length)throw new Error(`Counts look wrong: ${d.length} studies, ${total} with a known verdict. Keeping the old image.`);
// Same rule as the headline on the page
const aw=d.filter(s=>s.v==='ai'),po=d.filter(s=>s.measures==='Patient outcome');
const claim=aw.length>0&&aw.filter(s=>s.measures==='Test cases').length*2>=aw.length&&po.filter(s=>['both','tool'].includes(s.v)).length>po.filter(s=>s.v==='ai').length;
const h=claim?'AI beats doctors on test cases. With real patients, it wins as a <em>teammate</em>.':'AI vs. doctors: what the studies actually show';
// Square size that fits every study across 1096px in 6 rows
const cols=Math.ceil(d.length/6),pitch=1096/cols,sq=Math.min(12,pitch*.76).toFixed(2);
const css=`*{box-sizing:border-box;margin:0}body{width:1200px;height:675px;padding:44px 52px 36px;background:#fff;color:#0e1013;font:500 22px/1.3 Geist;display:flex;flex-direction:column;justify-content:space-between}
.t{display:grid;grid-template-columns:1fr 440px;gap:44px;align-items:center}h1{font:700 84px/.98 BC;letter-spacing:-.01em}em{font-style:normal;color:#ff4f00}
.s{border:4px solid #0e1013;border-radius:10px;overflow:hidden}.l{background:#0e1013;color:#fff;font-weight:600;font-size:24px;padding:10px 22px}
.n{display:flex;justify-content:space-between;align-items:center;padding:16px 22px 12px}.n b{font:700 ${Math.max(G[0][1],G[3][1])>99?128:158}px/.82 BC;display:block;margin-bottom:14px}.n div:last-child{text-align:right}.n span{font-weight:600;font-size:28px}.n u{width:34px;height:8px;background:#b3b8c0}
.s p{border-top:2px solid #e1e3e7;padding:12px 22px 14px;font-size:24px;color:#5a606a}.s p b{color:#0e1013}
.g{display:grid;grid-auto-flow:column;grid-template-rows:repeat(6,${sq}px);grid-auto-columns:${sq}px;row-gap:3.7px;justify-content:space-between}.g i{border-radius:2px}
.k{display:flex;justify-content:space-between;margin-top:14px;font-size:20px;color:#5a606a}.k i{display:inline-block;width:15px;height:15px;border-radius:3px;margin-right:8px}.k b{color:#0e1013}
.f{display:flex;justify-content:space-between;font-size:21px;color:#5a606a}.f b{color:#0e1013;font-weight:600}`;
const body=`<div class=t><h1>${h}</h1><div class=s><div class=l>${d.length} published studies</div><div class=n><div><b style="color:#ff4f00">${G[0][1]}</b><span>AI wins</span></div><u></u><div><b style="color:#1d4ed8">${G[3][1]}</b><span>Doctor wins</span></div></div><p><b>${G[1][1]}</b> more found AI helped</p></div></div>
<div><div class=g>${G.map(([,k,c])=>`<i style="background:${c}"></i>`.repeat(k)).join('')}</div><div class=k>${G.map(([l,k,c])=>`<span><i style="background:${c}"></i>${l} <b>${k}</b></span>`).join('')}</div></div>
<div class=f><span>Every study checked against its source. Re-audited weekly.</span><b>@anthonyhanna_</b></div>`;
const v=createHash('sha1').update(css+body).digest('hex').slice(0,8);
const page=readFileSync(at(PUB+'index.html'),'utf8');
if(page.includes(`og.png?v=${v}"`)){console.log('Preview already up to date');process.exit(0)}
const out=page.replace(/(https:\/\/aivsdoctors\.com\/og\.png)(\?v=\w+)?"/g,`$1?v=${v}"`);
if((out.match(new RegExp(`og\\.png\\?v=${v}"`,'g'))||[]).length!==2)throw new Error('Expected 2 preview image tags in index.html');
const font=(f,w,p)=>`@font-face{font-family:${f};font-weight:${w};src:url(data:font/woff2;base64,${readFileSync(at('node_modules/'+p)).toString('base64')})}`;
const b=await chromium.launch({channel:process.env.CHROME_PATH?undefined:'chrome',executablePath:process.env.CHROME_PATH||undefined});
try{
  const pg=await b.newPage({viewport:{width:1200,height:675},deviceScaleFactor:2});
  await pg.setContent(`<!doctype html><meta charset=utf-8><style>${font('BC',700,'@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2')}${font('Geist','100 900','@fontsource-variable/geist/files/geist-latin-wght-normal.woff2')}${css}</style>${body}`);
  await pg.evaluate(()=>document.fonts.ready);
  const [w,hh]=await pg.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight]);
  if(w>1200||hh>675)throw new Error(`Image content overflows: ${w}x${hh}`);
  const png=await pg.screenshot();
  writeFileSync(at(PUB+'og.png'),png);writeFileSync(at(PUB+'index.html'),out);
  console.log(`New preview: ${d.length} studies, AI ${G[0][1]}, doctors ${G[3][1]}, helped ${G[1][1]} (v=${v})`);
}finally{await b.close()}
