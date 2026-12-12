/* BenOS Mod Kit — turns a small "theme spec" into a full-OS BenOS Genesis mod (CSS), fixing text contrast on the way.
   One source of truth: this file is embedded in BenOS (between the MODKIT markers in index.html, via sync-kit.js),
   used by BenAI to make mods, and used by the BenOS Mods MCP server so Claude Code / Codex can make them too.
   A spec only needs:  { name, accent, style? , dark?, light? }  — everything else is derived. */
(function(root,factory){ if(typeof module==='object'&&module.exports) module.exports=factory(); else root.BenOSModKit=factory(); })(typeof self!=='undefined'?self:this,function(){
'use strict';
const I=' !important';
/* ---------- colour maths ---------- */
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
function parse(c){ c=String(c||'').trim(); let m;
  if((m=/^#([0-9a-f]{3,8})$/i.exec(c))){ let h=m[1]; if(h.length<=4) h=h.split('').map(x=>x+x).join(''); const n=parseInt(h.slice(0,6),16); return {r:n>>16&255,g:n>>8&255,b:n&255,a:h.length===8?parseInt(h.slice(6),16)/255:1}; }
  if((m=/^rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:[ ,/]+([\d.]+%?))?\s*\)$/i.exec(c))){ let a=m[4]==null?1:(/%$/.test(m[4])?parseFloat(m[4])/100:parseFloat(m[4])); return {r:+m[1],g:+m[2],b:+m[3],a}; }
  return null; }
function firstColour(s){ const m=/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/i.exec(String(s||'')); return m?parse(m[0]):null; }
const hex=({r,g,b})=>'#'+[r,g,b].map(v=>clamp(Math.round(v),0,255).toString(16).padStart(2,'0')).join('');
function hsl(h,s,l){ h=((h%360)+360)%360; s=clamp(s,0,100)/100; l=clamp(l,0,100)/100; const k=n=>(n+h/30)%12, a=s*Math.min(l,1-l), f=n=>l-a*Math.max(-1,Math.min(k(n)-3,Math.min(9-k(n),1))); return hex({r:f(0)*255,g:f(8)*255,b:f(4)*255}); }
function toHsl(c){ const p=parse(c)||{r:128,g:128,b:128}; const r=p.r/255,g=p.g/255,b=p.b/255,mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2; let h=0,s=0; if(mx!==mn){ const d=mx-mn; s=l>.5?d/(2-mx-mn):d/(mx+mn); h=mx===r?(g-b)/d+(g<b?6:0):mx===g?(b-r)/d+2:(r-g)/d+4; h*=60; } return {h,s:s*100,l:l*100}; }
const lum=p=>{ const f=v=>{ v/=255; return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4); }; return .2126*f(p.r)+.7152*f(p.g)+.0722*f(p.b); };
const over=(f,b)=>({r:f.r*f.a+b.r*(1-f.a),g:f.g*f.a+b.g*(1-f.a),b:f.b*f.a+b.b*(1-f.a),a:1});
function ratio(a,b){ const x=lum(a),y=lum(b); return (Math.max(x,y)+.05)/(Math.min(x,y)+.05); }
const mix=(a,b,k)=>({r:a.r+(b.r-a.r)*k,g:a.g+(b.g-a.g)*k,b:a.b+(b.b-a.b)*k,a:1});
/* contrast of two CSS colours (surfaces are laid over `page`) */
function contrast(fg,bg,page){ const pg=parse(page)||{r:255,g:255,b:255,a:1}; let b=firstColour(bg)||pg; b=over(b,pg); let f=firstColour(fg); if(!f) return 21; f=over(f,b); return ratio(f,b); }
/* nudge a text colour (keeping its hue) until it reads on every surface in `surfs` */
function ensure(P,key,surfs,min){ const c=firstColour(P[key]); if(!c) return false; const pg=parse(P.page)||{r:255,g:255,b:255,a:1};
  const bgs=surfs.map(k=>firstColour(P[k])).filter(Boolean).map(b=>over(b,pg)); if(!bgs.length) return false;
  const avg=bgs.reduce((s,b)=>s+lum(b),0)/bgs.length, to=avg<.4?{r:255,g:255,b:255}:{r:0,g:0,b:0}; let cur=over(c,bgs[0]),changed=false;
  const worst=x=>Math.min(...bgs.map(b=>ratio(x,b)));
  for(let i=0;i<24&&worst(cur)<min;i++){ cur=mix(cur,to,.1); changed=true; }
  if(changed) P[key]=hex(cur); return changed; }
function fixContrast(P){ const fixed=[]; const t=(k,s,m)=>{ if(ensure(P,k,s,m)) fixed.push(k); };
  const S=['bg','bg2','card','card2','pop','win','dialog'];
  t('fg',S.concat(['ctl','field']),7); t('fg2',['bg','bg2','card','card2','win'],5); t('fg3',['bg','bg2','card','win'],4.5); t('fg4',['bg','card'],2.6);
  t('link',['bg','bg2','card','card2','win'],4.5); t('titlefg',['titlebar'],6); t('menufg',['menubar'],6);
  t('onaccent',['accent'],4.5); if(P.accent2) { const o=P.onaccent; const a2=P.accent2; const p=parse(P.page)||{r:255,g:255,b:255,a:1}; const A=over(firstColour(P.accent),p),B=over(firstColour(a2),p),O=firstColour(o); if(O&&Math.min(ratio(O,A),ratio(O,B))<4.5){ const w={r:255,g:255,b:255},k={r:0,g:0,b:0}; P.onaccent=hex(ratio(w,A)+ratio(w,B)>=ratio(k,A)+ratio(k,B)?w:k); fixed.push('onaccent'); } }
  return fixed; }
/* translucent glass must still read over ANY wallpaper: raise a surface's opacity until its text has >= min contrast over
   the worst of black, white and mid-grey wallpapers (colour-only fixes can't cure a see-through surface) */
function solidify(P,fixed){ const WP=[{r:0,g:0,b:0,a:1},{r:255,g:255,b:255,a:1},{r:128,g:128,b:128,a:1},{r:0,g:210,b:215,a:1}];
  const pairs=[['bg','fg'],['bg2','fg'],['card','fg'],['card2','fg'],['win','fg'],['pop','fg'],['dialog','fg'],['titlebar','titlefg'],['menubar','menufg'],['dock','fg']];
  for(const [sk,tk] of pairs){ const sc=parse(P[sk]), tc=parse(P[tk]); if(!sc||!tc||sc.a>=1) continue; let a=sc.a;
    const worst=al=>Math.min(...WP.map(w=>{ const b=over({...sc,a:al},w); return ratio(over(tc,b),b); }));
    let al=a; while(al<1&&worst(al)<(sk==='dock'?3:4.5)) al=Math.min(1,al+.04);
    if(al!==a){ P[sk]=`rgba(${sc.r},${sc.g},${sc.b},${+al.toFixed(2)})`; fixed.push(sk+'-opacity'); } } }
/* ---------- deriving a full palette from an accent ---------- */
const FONTS={sans:'"Outfit",system-ui,sans-serif',serif:'"Iowan Old Style","Palatino Linotype",Palatino,"Book Antiqua",Georgia,serif',mono:'"SF Mono","JetBrains Mono",Menlo,Consolas,monospace',rounded:'"M PLUS Rounded 1c","Outfit",system-ui,sans-serif'};
const STYLE_DEFAULT={radius:'11px',dockRadius:'18px',menuRadius:'10px',font:'sans',glass:false,outline:'none',glow:false,iconFilter:'',wash:true,uppercaseTitles:true};
function derive(spec,mode){ spec=spec||{}; const st=Object.assign({},STYLE_DEFAULT,spec.style||{}); const dark=mode==='dark';
  const ah=toHsl(spec.accent||'#2f7cf6'); const h=(spec.hue!=null)?spec.hue:ah.h, sat=clamp(ah.s,25,100);
  const acc=dark&&spec.accentDark?spec.accentDark:(!dark&&spec.accentLight?spec.accentLight:(spec.accent||'#2f7cf6'));
  const acc2=spec.accent2||hsl(h+35,sat,ah.l);
  const L=dark?{bg:8,bg2:11,card:13,card2:17,ctl:20,ctlh:25,ctla:30,field:5,bar1:16,bar2:12}:{bg:96,bg2:93,card:100,card2:94,ctl:100,ctlh:95,ctla:90,field:100,bar1:98,bar2:94};
  const bs=dark?Math.min(40,sat*.5):Math.min(70,sat);
  const sf=k=>hsl(h,bs,L[k]);
  const fgH=dark?hsl(h,30,95):hsl(h,45,11);
  const alpha=(c,a)=>{ const p=parse(c); return `rgba(${p.r},${p.g},${p.b},${a})`; };
  const lineC=dark?alpha(acc,.22):alpha(hsl(h,50,30),.20);
  const g=st.glass; const gl=(c,a)=>g?alpha(c,a):c;
  const P={accent:acc,accent2:acc2,onaccent:'#ffffff',fg:fgH,fg2:dark?hsl(h,20,78):hsl(h,30,28),fg3:dark?hsl(h,14,62):hsl(h,16,42),fg4:dark?hsl(h,10,40):hsl(h,10,62),link:dark?hsl(ah.h,Math.max(sat,50),72):hsl(ah.h,Math.max(sat,50),28),
    bg:gl(sf('bg'),dark?.78:.82),bg2:gl(sf('bg2'),dark?.78:.82),bar:`linear-gradient(180deg,${sf('bar1')},${sf('bar2')})`,card:gl(sf('card'),dark?.72:.8),card2:gl(sf('card2'),dark?.72:.85),
    ctl:sf('ctl'),ctlh:sf('ctlh'),ctla:sf('ctla'),field:sf('field'),hover:alpha(acc,dark?.10:.07),active:alpha(acc,dark?.18:.14),line:lineC,line2:dark?alpha(acc,.34):alpha(hsl(h,50,30),.32),
    pop:alpha(sf('card'),.94),barline:dark?'rgba(0,0,0,.4)':alpha(hsl(h,40,30),.2),seg:dark?'rgba(0,0,0,.35)':alpha(hsl(h,40,30),.1),head:alpha(sf('bg2'),.95),faint:alpha(acc,.07),dock:alpha(sf('card'),g?.45:.6),
    radius:st.radius,page:sf('bg'),wash:st.wash?(dark?`linear-gradient(160deg,${alpha(acc,.22)},${alpha(acc2,.2)})`:`linear-gradient(160deg,${alpha(acc,.14)},${alpha(acc2,.14)})`):'transparent',
    menubar:alpha(sf('card'),g?.55:.9),menufg:fgH,menuline:`1px solid ${lineC}`,win:gl(sf('bg'),dark?.74:.8),
    titlebar:g?alpha(sf('card'),.55):`linear-gradient(180deg,${sf('bar1')},${sf('bar2')})`,titleline:`1px solid ${lineC}`,titlefg:fgH,titlebar_blur:alpha(sf('card'),.5),
    titlefont:FONTS[st.font]||st.font,subfont:FONTS[st.font]||st.font,dockradius:st.dockRadius,menuradius:st.menuRadius,dialogradius:st.radius,dialog:alpha(sf('card'),.97),
    calcbg:`linear-gradient(160deg,${sf('card2')},${sf('bg')})`,icofilter:st.iconFilter||'',titlex:(st.uppercaseTitles?'':'text-transform:none;')};
  const sh=dark?'0,0,0':'30,30,50';
  if(st.outline==='ink'){ const ink=dark?'#f1e6d2':'#2a2018'; P.winshadow=`0 0 0 1.5px ${ink},5px 6px 0 rgba(${dark?'0,0,0,.6':'42,32,24,.85'})`; P.dockshadow=`0 0 0 1.5px ${ink},4px 5px 0 rgba(${dark?'0,0,0,.6':'42,32,24,.8'})`; P.popshadow=P.dockshadow; P.titleline=`1.5px solid ${ink}`; P.menuline=`1px solid ${ink}`; }
  else if(st.glow){ const gc=typeof st.glow==='string'?st.glow:acc; P.winshadow=`0 0 0 1px ${alpha(gc,.55)},0 0 26px ${alpha(gc,.3)},0 30px 80px rgba(${sh},.5)`; P.dockshadow=`0 0 0 1px ${alpha(gc,.5)},0 0 28px ${alpha(gc,.35)}`; P.popshadow=`0 0 0 1px ${alpha(gc,.45)},0 0 24px ${alpha(gc,.2)},0 20px 60px rgba(${sh},.5)`; }
  else { P.winshadow=`0 ${g?30:24}px ${g?90:70}px rgba(${sh},${dark?.55:.28}),0 0 0 .5px ${dark?'rgba(255,255,255,.16)':'rgba(0,0,0,.14)'}${g?',inset 0 1px 0 rgba(255,255,255,'+(dark?.12:.8)+')':''}`; P.dockshadow=`0 12px 40px rgba(${sh},.4),inset 0 0 0 .5px rgba(255,255,255,${dark?.18:.6})`; P.popshadow=`0 20px 60px rgba(${sh},${dark?.6:.28}),0 0 0 .5px ${dark?'rgba(255,255,255,.14)':'rgba(0,0,0,.12)'}`; }
  let extra=''; if(st.outline==='ink'||st.flat) extra='PFX .window,PFX .dialog,PFX #dock,PFX .ctx-menu,PFX .toast,PFX #menubar{backdrop-filter:none!important;-webkit-backdrop-filter:none!important;}';
  else if(g) extra='PFX .window,PFX .dialog{backdrop-filter:blur(34px) saturate(170%)!important;-webkit-backdrop-filter:blur(34px) saturate(170%)!important;}';
  P.extra=extra; if(st.glow&&dark) P.titlex+='text-shadow:0 0 8px '+alpha(acc,.6)+';'; return P; }

/* ---------- liquid-glass refraction (idea from liquidglass.dev: an SVG feDisplacementMap bends what is behind the glass
   near its curved rim; a soft rim highlight and blur/saturate finish it). CSS-only: the filter is a data: URI, so no
   script runs. Chromium renders the refraction; other browsers keep the blur + highlight underneath. ---------- */
function lgFilterEl(id,strip,scale){ const s=strip, e=100-strip;   // strip = rim width in % of the box
  const g=(i,x1,y1,x2,y2,c1,c2)=>`<linearGradient id='${i}' x1='${x1}' y1='${y1}' x2='${x2}' y2='${y2}'><stop offset='0' stop-color='${c1}'/><stop offset='1' stop-color='${c2}'/></linearGradient>`;
  const map=`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100' preserveAspectRatio='none'><defs>${g('rl',0,0,1,0,'rgb(255,0,0)','rgb(128,0,0)')}${g('rr',0,0,1,0,'rgb(128,0,0)','rgb(0,0,0)')}${g('gt',0,0,0,1,'rgb(0,255,0)','rgb(0,128,0)')}${g('gb',0,0,0,1,'rgb(0,128,0)','rgb(0,0,0)')}</defs>`
    +`<rect width='100' height='100' fill='#000'/><rect x='0' width='${s}' height='100' fill='url(#rl)'/><rect x='${s}' width='${e-s}' height='100' fill='rgb(128,0,0)'/><rect x='${e}' width='${s}' height='100' fill='url(#rr)'/>`
    +`<g style='mix-blend-mode:plus-lighter'><rect y='0' width='100' height='${s}' fill='url(#gt)'/><rect y='${s}' width='100' height='${e-s}' fill='rgb(0,128,0)'/><rect y='${e}' width='100' height='${s}' fill='url(#gb)'/></g></svg>`;
  return `<filter id="${id}" x="0" y="0" width="1" height="1" primitiveUnits="objectBoundingBox" color-interpolation-filters="sRGB"><feImage x="0" y="0" width="1" height="1" preserveAspectRatio="none" href="data:image/svg+xml,${encodeURIComponent(map)}" result="m"/><feDisplacementMap in="SourceGraphic" in2="m" scale="${scale}" xChannelSelector="R" yChannelSelector="G"/></filter>`; }
/* BenOS puts these two filters in the page (a mod's CSS can't carry SVG): #benos-lg-s = strong rim, for small glass
   (Dock, menu bar, menus, dialogs); #benos-lg-b = gentle rim, for big glass (windows). */
function defsSVG(){ return `<svg id="benos-lg-defs" aria-hidden="true" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden;pointer-events:none"><defs>${lgFilterEl('benos-lg-s',16,.12)}${lgFilterEl('benos-lg-b',5,.05)}</defs></svg>`; }
function refractCSS(p,dark,opt){ opt=Object.assign({blur:10,sat:170},typeof opt==='object'?opt:{});
  const tail=`blur(${opt.blur}px) saturate(${opt.sat}%)`, rim=dark?'rgba(255,255,255,.22)':'rgba(255,255,255,.85)';
  return `/* ---- Liquid glass: the rim bends what is behind it (Chromium); other browsers keep the blur ---- */\n@supports (container-type: scroll-state){\n`
   +`${p} #dock,${p} #menubar,${p} .dialog,${p} .ctx-menu,${p} .toast,${p} #spot-box,${p} #spot-apps{backdrop-filter:url(#benos-lg-s) ${tail}${I};-webkit-backdrop-filter:url(#benos-lg-s) ${tail}${I};}\n`
   +`${p} .window{backdrop-filter:url(#benos-lg-b) ${tail}${I};-webkit-backdrop-filter:url(#benos-lg-b) ${tail}${I};}\n}\n`
   +`${p} #dock,${p} .dialog,${p} .ctx-menu,${p} .toast,${p} #spot-box{border:1px solid ${rim}${I};}\n`; }
/* ---------- building the CSS ---------- */
function tokens(P){ const t=[['accent',P.accent],['ui-fg',P.fg],['ui-fg2',P.fg2],['ui-fg3',P.fg3],['ui-fg4',P.fg4],['ui-link',P.link],['ui-bg',P.bg],['ui-bg2',P.bg2],['ui-bar',P.bar],['ui-card',P.card],['ui-card2',P.card2],['ui-ctl',P.ctl],['ui-ctl-h',P.ctlh],['ui-ctl-a',P.ctla],['ui-field',P.field],['ui-hover',P.hover],['ui-active',P.active],['ui-line',P.line],['ui-line2',P.line2],['ui-sel',`color-mix(in srgb,${P.accent} 26%,transparent)`],['ui-tint',`color-mix(in srgb,${P.accent} 14%,transparent)`],['ui-pop',P.pop],['ui-bar-line',P.barline],['ui-seg',P.seg],['ui-head',P.head],['ui-line-faint',P.faint],['dock-bg',P.dock],['win-radius',P.radius]]; return t.map(([k,v])=>`--${k}:${v}${I};`).join(''); }
function appVars(P,sel){ return `${sel}{--calc-bg:${P.calcbg}${I};--calc-title:${P.link}${I};--calc-key:${P.ctl}${I};--calc-key-fg:${P.fg}${I};--calc-pill:${P.ctl}${I};--calc-pill-fg:${P.link}${I};--calc-sci:${P.card2}${I};--calc-sci-fg:${P.link}${I};--calc-panel:${P.hover}${I};--calc-surface:${P.bg2}${I};--calc-fnkey:${P.ctlh}${I};--calc-fnkey-fg:${P.link}${I};--calc-panel-pop:${P.pop}${I};--calc-muted:${P.fg3}${I};--hl-bg:${P.bg}${I};--hl-sheet:${P.bg2}${I};--bb-strip:${P.bg2}${I};--bb-chrome:${P.card}${I};--bb-omni:${P.field}${I};--pen-root:${P.bg}${I};--pen-desk:${P.bg2}${I};--pen-on:${P.accent}${I};}`; }
function chrome(p,P,dark){ const r=[],a=x=>r.push(x); const A=P.accent,B=P.accent2||A,oa=P.onaccent,G=`linear-gradient(135deg,${A},${B})`;
  a(`${p}{color-scheme:${dark?'dark':'light'}${I};accent-color:${A}${I};background:${P.page}${I};color:${P.fg}${I};}`);
  a(`${p} #desktop::before{content:'';position:absolute;inset:0;background:${P.wash}${I};pointer-events:none;}`);
  a(`${p} #menubar{background:${P.menubar}${I};color:${P.menufg}${I};border-bottom:${P.menuline}${I};}`); a(`${p} #menubar *{color:inherit;}`);
  a(`${p} .window{background:${P.win}${I};box-shadow:${P.winshadow}${I};}`);
  a(`${p} .titlebar{background:${P.titlebar}${I};border-bottom:${P.titleline}${I};box-shadow:none${I};}`);
  a(`${p} .titlebar .title{color:${P.titlefg}${I};font-family:${P.titlefont}${I};${P.titlex||''}}`);
  a(`${p} .window.blur .titlebar{background:${P.titlebar_blur}${I};}`); a(`${p} .window.blur .titlebar .title{color:${P.fg3}${I};}`);
  a(`${p} .window:not([data-app="terminal"]) .win-body{background:var(--ui-bg)${I};color:var(--ui-fg)${I};}`);
  a(`${p} #dock{border-radius:${P.dockradius}${I};box-shadow:${P.dockshadow}${I};}`); a(`${p} .dock-item .run{background:${A}${I};}`);
  a(`${p} .ctx-menu{background:${P.pop}${I};color:var(--ui-fg)${I};box-shadow:${P.popshadow}${I};border-radius:${P.menuradius}${I};}`);
  a(`${p} .ctx-item{color:var(--ui-fg)${I};} ${p} .ctx-item:hover{background:${A}${I};color:${oa}${I};}`);
  a(`${p} .toast,${p} #notif-center{background:${P.pop}${I};color:var(--ui-fg)${I};border-radius:${P.menuradius}${I};}`);
  a(`${p} .toast .tt{color:var(--ui-fg)${I};} ${p} .toast .tb{color:var(--ui-fg2)${I};}`);
  a(`${p} .dialog{background:${P.dialog}${I};color:var(--ui-fg)${I};box-shadow:${P.popshadow}${I};border-radius:${P.dialogradius}${I};}`);
  a(`${p} .dialog p{color:var(--ui-fg2)${I};} ${p} .dialog h3{font-family:${P.titlefont}${I};color:var(--ui-fg)${I};}`);
  a(`${p} #spot-box,${p} #spot-apps{background:${P.pop}${I};color:var(--ui-fg)${I};box-shadow:${P.popshadow}${I};}`);
  a(`${p} #spot-input{color:var(--ui-fg)${I};} ${p} .spot-app .name{color:var(--ui-fg)${I};}`);
  a(`${p} .toolbar{background:var(--ui-bar)${I};border-bottom-color:var(--ui-bar-line)${I};}`);
  a(`${p} .tbtn{background:var(--ui-ctl)${I};color:var(--ui-fg)${I};border-color:var(--ui-line2)${I};} ${p} .tbtn:hover{background:var(--ui-ctl-h)${I};} ${p} .tbtn:active{background:var(--ui-ctl-a)${I};}`);
  a(`${p} input:checked + .slider{background-color:var(--accent)${I};}`);
  a(`${p} ::selection{background:color-mix(in srgb,${A} 40%,transparent)${I};color:inherit;}`);
  a(`${p} .sa-btn-get,${p} .sa-fp-done{background:${G}${I};color:${oa}${I};box-shadow:0 8px 18px color-mix(in srgb,${A} 38%,transparent)${I};}`);
  a(`${p} .sa-nav-item.active,${p} .sa-filter-btn.on{background:color-mix(in srgb,${A} 24%,transparent)${I};box-shadow:inset 0 0 0 1px color-mix(in srgb,${A} 55%,transparent)${I};}`);
  a(`${p} .sa-fb-n,${p} .sa-fp-dev input:checked+.sa-fp-box{background:${A}${I};color:${oa}${I};}`);
  a(`${p} .sa-fchip{background:color-mix(in srgb,${A} 16%,transparent)${I};} ${p} .sa-search input:focus,${p} .sa-fp-find input:focus{border-color:${A}${I};box-shadow:0 0 0 3px color-mix(in srgb,${A} 25%,transparent)${I};}`);
  a(`${p} .ai-hostic.on,${p} .ai-hostb.on{color:${P.link}${I};} ${p} .ai-pupbtn.on.live{background:${A}${I};color:${oa}${I};}`);
  a(`${p} .bcal{--bc-bg:var(--ui-bg)${I};--bc-fg:var(--ui-fg)${I};--bc-fg2:var(--ui-fg2)${I};--bc-fg3:var(--ui-fg3)${I};--bc-card:var(--ui-card)${I};--bc-cell:var(--ui-hover)${I};--bc-line:var(--ui-line)${I};--bc-acc:${A}${I};--bc-acc-g:${G}${I};--bc-soft:color-mix(in srgb,${A} 16%,transparent)${I};--bc-soft2:color-mix(in srgb,${A} 26%,transparent)${I};--bc-soft3:var(--ui-card2)${I};--bc-ai:${P.link}${I};}`);
  a(`${p} .ai-root{--ai-grad:${G}${I};--ai-ink:${oa}${I};--ai-acc:${P.link}${I};--ai-tint:color-mix(in srgb,${A} 13%,transparent)${I};}`);
  if(P.icofilter) a(`${p} .ico{filter:${P.icofilter}${I};}`);
  if(P.extra) a(P.extra.replace(/PFX/g,p)); return r.join('\n'); }
/* build(spec) → {css, report}.  spec = {name, tagline?, accent, accent2?, style?, dark?:{…overrides}, light?:{…overrides}, css?: extra raw CSS} */
function build(spec){ spec=spec||{}; const name=String(spec.name||'My Mod').replace(/[\r\n*\/]+/g,' ').slice(0,60); const report={fixed:{dark:[],light:[]},ratios:{}};
  const mk=m=>{ const P=Object.assign(derive(spec,m),spec[m]||{}); if(!spec[m]||!spec[m].page) P.page=P.page; report.fixed[m]=fixContrast(P); solidify(P,report.fixed[m]); report.ratios[m]={text:+contrast(P.fg,P.bg,P.page).toFixed(1),muted:+contrast(P.fg3,P.bg,P.page).toFixed(1),title:+contrast(P.titlefg,P.titlebar,P.page).toFixed(1),menu:+contrast(P.menufg,P.menubar,P.page).toFixed(1),onAccent:+contrast(P.onaccent,P.accent,P.page).toFixed(1)}; return P; };
  const D=mk('dark'),L=mk('light'); const af=Object.assign({},D);
  let css=`/* ${name} — ${spec.author||'BenOS Mod Kit'}\n   ${String(spec.tagline||'A full-OS theme for BenOS Genesis.').replace(/\*\//g,'')}\n   Re-colours every app, the menu bar, Dock, windows, menus, dialogs, notifications and TotalSearch, in Light and Dark. */\n`;
  css+=`/* ---- Dark look ---- */\nbody.dark-mode{${tokens(D)}}\n${appVars(D,'body.dark-mode')}\n${chrome('body.dark-mode',D,true)}\n`;
  css+=`\n/* ---- Light look ---- */\nbody:not(.dark-mode){${tokens(L)}}\n${appVars(L,'body:not(.dark-mode)')}\n${chrome('body:not(.dark-mode)',L,false)}\n`;
  css+=`\n/* ---- Both ---- */\n:root{--accent:${D.accent}${I};--font-title:${D.titlefont}${I};--font-subtitle:${D.subfont}${I};}\n`;
  if(spec.refract){ css+='\n'+refractCSS('body.dark-mode',true,spec.refract)+'\n'+refractCSS('body:not(.dark-mode)',false,spec.refract); }
  if(spec.css) css+=`\n/* ---- Extra ---- */\n${lint(spec.css).css}\n`;
  return {css,report}; }
/* make hand-written CSS safe for BenOS (what installing a mod does too) */
function lint(css){ const notes=[]; let s=String(css||''); const n0=s.length;
  s=s.replace(/@import[^;]*;?/gi,()=>{ notes.push('@import removed'); return ''; }).replace(/<\/style/gi,'').replace(/expression\s*\(/gi,'').replace(/javascript:/gi,'');
  s=s.replace(/url\(\s*(['"]?)(?!data:image\/)[^)]*\1\s*\)/gi,()=>{ notes.push('external url() removed'); return 'none'; });
  if(n0>200000) notes.push('larger than 200 KB — BenOS will refuse it');
  return {css:s,notes}; }
const GUIDE=`BenOS Genesis mods are plain CSS that BenOS injects in one <style>. Dark mode is body.dark-mode, Light is body:not(.dark-mode).
Easiest: give the kit a spec and let it write the CSS and fix text contrast. Spec: {name, tagline?, accent:'#hex', accent2?:'#hex', style?:{radius,dockRadius,menuRadius,font:'sans|serif|mono|rounded',glass:bool,outline:'none|ink',glow:bool|'#hex',flat:bool,iconFilter:'css filter',wash:bool,uppercaseTitles:bool}, dark?:{…}, light?:{…}, css?:'extra CSS'}.
dark/light override any derived palette field: bg,bg2,card,card2,ctl,ctlh,ctla,field,fg,fg2,fg3,fg4,link,line,line2,pop,bar,page,wash,menubar,menufg,win,winshadow,titlebar,titlefg,dock,dockshadow,popshadow,radius.
Hand-written CSS: override the --ui-* tokens on body.dark-mode / body:not(.dark-mode) (all with !important): --ui-fg/fg2/fg3/fg4 (text), --ui-link, --ui-bg (app canvas), --ui-bg2 (sidebars), --ui-card, --ui-card2, --ui-ctl (buttons), --ui-field, --ui-line, --ui-line2, --ui-pop (menus), --accent, --dock-bg, --win-radius, --font-title.
Liquid-glass refraction (Chromium; others keep the blur): backdrop-filter:url(#benos-lg-s) blur(10px) saturate(170%) on small glass (#dock,#menubar,.dialog,.ctx-menu,.toast) and url(#benos-lg-b) on .window — BenOS provides both filters; or set style spec.refract=true.
Key selectors: #menubar, #dock, .dock-item .ico, .window, .titlebar .title, .win-body, .toolbar, .ctx-menu, .toast, .dialog, #spot-box, .ico (icons). BenCalendar uses --bc-* and BenAI --ai-* variables.
Rules: no @import, no external url() (data:image only), max 200 KB. ALWAYS keep text readable: normal text >= 4.5:1 against its surface (WCAG AA) in BOTH modes; the kit auto-fixes spec-built mods and reports what it changed.`;
return {defsSVG,refractCSS,build,derive,lint,fixContrast,contrast,parse,hsl,toHsl,FONTS,GUIDE,STYLE_DEFAULT};
});
