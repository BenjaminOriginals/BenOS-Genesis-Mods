#!/usr/bin/env node
/* BenOS Mods MCP server — lets Claude Code, ChatGPT Codex (or any MCP client) make BenOS Genesis mods (themes).
   Zero dependencies: speaks MCP (JSON-RPC 2.0) over stdio. It writes a .mod.css file you then import in BenOS
   (Mod Store → Import a mod). The spec -> CSS work (and text-contrast fixing) is done by the Mod Kit, so the AI only
   has to choose colours and a style — that keeps the AI's token use small. */
const fs=require('fs'),path=require('path'),os=require('os');
let K; try{ K=require('./modkit.js'); }catch(e){ K=require('../benos-mod-kit/modkit.js'); }
const SLUG=n=>String(n||'mod').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,40)||'mod';
const SPEC_SCHEMA={type:'object',description:'A BenOS theme spec. Only name and accent are required; everything else is derived and contrast-checked.',required:['name','accent'],properties:{
  name:{type:'string'},tagline:{type:'string'},accent:{type:'string',description:'Main colour, #rrggbb'},accent2:{type:'string',description:'Optional partner colour for gradients'},
  style:{type:'object',properties:{radius:{type:'string',description:'window corner radius, e.g. 11px'},dockRadius:{type:'string'},menuRadius:{type:'string'},font:{type:'string',enum:['sans','serif','mono','rounded']},glass:{type:'boolean'},outline:{type:'string',enum:['none','ink']},glow:{type:'boolean'},flat:{type:'boolean'},iconFilter:{type:'string',description:'CSS filter for app icons'},wash:{type:'boolean'},uppercaseTitles:{type:'boolean'}}},
  refract:{type:'boolean',description:'Liquid-glass refraction (use with style.glass)'},
  dark:{type:'object',description:'Optional overrides of derived dark palette fields (bg,card,fg,link,line,pop,page,wash,menubar,win,winshadow,titlebar,dock…)'},light:{type:'object',description:'Same for light mode'},
  css:{type:'string',description:'Optional extra raw CSS appended at the end'}}};
function ratioReport(css){ const out=[]; for(const [label,sel] of [['dark','body.dark-mode{'],['light','body:not(.dark-mode){']]){ const i=css.indexOf(sel); if(i<0) continue; const blk=css.slice(i,css.indexOf('}',i)); const v=k=>{ const m=new RegExp('--'+k+':\\s*([^;!]+)').exec(blk); return m&&m[1].trim(); }; const bg=v('ui-bg'); if(!bg) continue;
    for(const [k,min] of [['ui-fg',4.5],['ui-fg2',4.5],['ui-fg3',4],['ui-link',4.5]]){ const c=v(k); if(!c) continue; const r=K.contrast(c,bg,'#808080'); out.push({mode:label,pair:k+' on --ui-bg',ratio:+r.toFixed(2),pass:r>=min}); } } return out; }
const TOOLS=[
 {name:'benos_mod_guide',description:'Read this FIRST. Explains what a BenOS Genesis mod is, the spec format, the CSS hooks and the readability rules.',inputSchema:{type:'object',properties:{}}},
 {name:'benos_mod_derive',description:'Given an accent colour (and optional style), returns the full derived dark and light palettes so you can tweak specific fields before building. Cheap way to see what the kit would do.',inputSchema:{type:'object',required:['accent'],properties:{accent:{type:'string'},accent2:{type:'string'},style:SPEC_SCHEMA.properties.style}}},
 {name:'benos_mod_build',description:'Build a complete full-OS BenOS mod from a spec. Fixes text contrast automatically, writes <name>.mod.css and returns the path plus a contrast report. The user imports the file in BenOS: Mod Store → "Import a mod".',inputSchema:{type:'object',required:['spec'],properties:{spec:SPEC_SCHEMA,outputDir:{type:'string',description:'Folder to write to (default: ~/Downloads, else the current folder)'}}}},
 {name:'benos_mod_check',description:'Check a hand-written mod CSS file (or CSS text): removes unsafe parts, and reports text-contrast ratios of the --ui-* colour tokens it sets in Dark and Light.',inputSchema:{type:'object',properties:{path:{type:'string'},css:{type:'string'}}}}];
const text=(t,isError)=>({content:[{type:'text',text:typeof t==='string'?t:JSON.stringify(t,null,1)}],isError:!!isError});
function call(name,a){ a=a||{};
  if(name==='benos_mod_guide') return text(K.GUIDE+'\n\nExample spec:\n'+JSON.stringify({name:'Sunset Glass',accent:'#ff6a3d',accent2:'#ff2d75',style:{glass:true,font:'rounded',radius:'20px'},refract:true},null,1)+'\n\nWorkflow: (1) benos_mod_build with a spec  (2) tell the user the file path  (3) they import it in BenOS (Mod Store → Import a mod). Only hand-write CSS if the spec cannot express the idea; then run benos_mod_check.');
  if(name==='benos_mod_derive'){ const sp={accent:a.accent,accent2:a.accent2,style:a.style}; const pick=P=>{ const o={}; for(const k of ['bg','bg2','card','card2','ctl','field','fg','fg2','fg3','fg4','link','line','pop','page','menubar','win','titlebar','dock']) o[k]=P[k]; return o; }; return text({dark:pick(K.derive(sp,'dark')),light:pick(K.derive(sp,'light'))}); }
  if(name==='benos_mod_build'){ if(!a.spec||!a.spec.accent) return text('spec.name and spec.accent are required.',true); const r=K.build(a.spec); const dir=path.resolve(a.outputDir||(fs.existsSync(path.join(os.homedir(),'Downloads'))?path.join(os.homedir(),'Downloads'):process.cwd())); fs.mkdirSync(dir,{recursive:true}); const file=path.join(dir,SLUG(a.spec.name)+'.mod.css'); fs.writeFileSync(file,r.css);
    return text({file,bytes:r.css.length,contrast:r.report.ratios,autoFixed:r.report.fixed,next:'Open BenOS → App Store → Mod Store → "Import a mod" and pick this file.'}); }
  if(name==='benos_mod_check'){ let css=a.css; if(!css&&a.path) css=fs.readFileSync(path.resolve(a.path),'utf8'); if(!css) return text('Give css or path.',true); const l=K.lint(css); const rr=ratioReport(l.css); const bad=rr.filter(x=>!x.pass);
    return text({bytes:css.length,cleaned:l.notes,contrast:rr,verdict:bad.length?'FAIL: raise the contrast of '+bad.map(x=>x.mode+' '+x.pair).join(', '):'OK (tokens only; the kit cannot see hard-coded colours)'}); }
  return text('Unknown tool '+name,true); }
function handle(m){ const {id,method,params}=m; const ok=r=>({jsonrpc:'2.0',id,result:r}), err=(c,t)=>({jsonrpc:'2.0',id,error:{code:c,message:t}});
  if(method==='initialize') return ok({protocolVersion:(params&&params.protocolVersion)||'2024-11-05',capabilities:{tools:{}},serverInfo:{name:'benos-mods',version:'1.0.0'},instructions:'Make BenOS Genesis themes ("mods"). Call benos_mod_guide first, then benos_mod_build.'});
  if(method==='ping') return ok({});
  if(method==='tools/list') return ok({tools:TOOLS});
  if(method==='tools/call'){ try{ return ok(call(params.name,params.arguments)); }catch(e){ return ok(text('Error: '+e.message,true)); } }
  if(id===undefined) return null; return err(-32601,'Method not found: '+method); }
let buf=''; process.stdin.setEncoding('utf8');
process.stdin.on('data',d=>{ buf+=d; let i; while((i=buf.indexOf('\n'))>=0){ const line=buf.slice(0,i).trim(); buf=buf.slice(i+1); if(!line) continue; let m; try{ m=JSON.parse(line); }catch(e){ continue; } const r=handle(m); if(r) process.stdout.write(JSON.stringify(r)+'\n'); } });
