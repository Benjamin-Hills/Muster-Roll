(function(){
"use strict";
var root=document.getElementById("competitiveRoot");
if(!root)return;
var BASE="https://raw.githubusercontent.com/N041M/grimstat-corpus/main/listhammer/";
var state={index:null,file:null,records:[],selected:null,preview:null,filters:{q:"",faction:"all",det:"all",disp:"all"},loading:false,notice:"",loadToken:0};
var memory={};
function esc(v){return String(v==null?"":v).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function norm(v){return String(v||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[’‘\`'"]/g,"").replace(/[^a-z0-9]+/g," ").trim()}
function style(){
 if(document.getElementById("competitiveStyles"))return;
 var s=document.createElement("style");s.id="competitiveStyles";
 s.textContent=".comp-page{display:grid;gap:12px}.comp-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap}.comp-head h2{margin:0}.comp-head p{margin:4px 0 0;color:var(--mute)}.comp-filters{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;padding:12px;background:var(--panel);border:1px solid var(--line);border-radius:var(--r-box)}.comp-filters label{display:grid;gap:4px;font-size:12px;color:var(--mute)}.comp-filters input,.comp-filters select{width:100%;min-width:0;background:var(--panel2);color:var(--ink);border:1px solid var(--line);border-radius:6px;padding:9px;font:inherit}.comp-status{font-size:12px;color:var(--mute);display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap}.comp-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}.comp-card{display:block;text-align:left;width:100%;padding:12px;background:var(--panel);border:1px solid var(--line);border-radius:var(--r-box);color:var(--ink);cursor:pointer;font:inherit}.comp-card:active{transform:translateY(1px)}.comp-cardtop{display:flex;justify-content:space-between;align-items:flex-start;gap:8px}.comp-card strong{font-family:Barlow Condensed, sans-serif;font-size:19px;line-height:1.15}.comp-record{white-space:nowrap;border-radius:5px;background:var(--panel2);padding:4px 7px;font:600 12px JetBrains Mono,monospace}.comp-meta{margin-top:7px;font-size:13px;line-height:1.45}.comp-sub{margin-top:5px;color:var(--mute);font-size:11px;line-height:1.4}.comp-detail{display:grid;gap:12px}.comp-detail h2{margin:0}.comp-detailmeta{display:flex;gap:6px;flex-wrap:wrap}.comp-chip{font-size:11px;padding:4px 7px;border:1px solid var(--line);border-radius:5px;background:var(--panel2)}.comp-listtext{max-height:52vh;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;background:var(--panel);border:1px solid var(--line);border-radius:var(--r-box);padding:12px;font:12px/1.5 JetBrains Mono,monospace}.comp-preview{padding:12px;background:var(--panel);border:1px solid var(--line);border-radius:var(--r-box);display:grid;gap:8px}.comp-preview ul{margin:0;padding-left:20px;font-size:12px}.comp-empty{padding:24px;text-align:center;color:var(--mute);background:var(--panel);border:1px solid var(--line);border-radius:var(--r-box)}.comp-source a{color:var(--accent);text-decoration:underline}.comp-footer{font-size:11px;color:var(--mute);line-height:1.45}.comp-actions{display:flex;gap:8px;flex-wrap:wrap}.comp-count{font:600 11px JetBrains Mono,monospace;color:var(--mute)}@media(max-width:680px){.comp-filters{grid-template-columns:repeat(2,minmax(0,1fr))}.comp-list{grid-template-columns:1fr}.comp-head{align-items:stretch}.comp-head .btn{width:100%}}";
 document.head.appendChild(s);
}
function idb(mode,fn){return new Promise(function(resolve){
 if(typeof indexedDB==="undefined")return resolve(null);
 var req;try{req=indexedDB.open("muster-data",1)}catch(e){return resolve(null)}
 req.onupgradeneeded=function(){if(!req.result.objectStoreNames.contains("kv"))req.result.createObjectStore("kv")};
 req.onerror=function(){resolve(null)};
 req.onsuccess=function(){try{var tx=req.result.transaction("kv",mode),r=fn(tx.objectStore("kv"));tx.oncomplete=function(){resolve(r&&r.result!==undefined?r.result:null)};tx.onerror=function(){resolve(null)}}catch(e){resolve(null)}};
})}
function cacheGet(k){return idb("readonly",function(s){return s.get("competitive:"+k)}).then(function(v){return v||memory[k]||null})}
function cachePut(k,v){memory[k]=v;return idb("readwrite",function(s){return s.put(v,"competitive:"+k)})}
function getJson(url){return fetch(url,{cache:"no-store"}).then(function(r){if(!r.ok)throw new Error("HTTP "+r.status);return r.json()})}
function loadIndex(){
 return cacheGet("index").then(function(cached){
  return getJson(BASE+"index.json").then(function(v){if(!v||!Array.isArray(v.files))throw new Error("The tournament index is incomplete.");cachePut("index",v);return v})
  .catch(function(e){if(cached)return cached;throw e});
 });
}
function loadMonth(file){
 var token=++state.loadToken,key="month:"+file.name;
 return cacheGet(key).then(function(cached){
  if(cached){
   if(token!==state.loadToken)return;
   state.records=cached.lists||[];state.file=file;state.loading=false;state.notice="";render();
   getJson(BASE+file.name).then(function(v){if(v&&Array.isArray(v.lists)){cachePut(key,v);if(token===state.loadToken){state.records=v.lists;render()}}}).catch(function(){});
   return;
  }
  state.loading=true;state.notice="Downloading "+file.month+" tournament lists…";render();
  return getJson(BASE+file.name).then(function(v){
   if(!v||!Array.isArray(v.lists))throw new Error("That month's list file is incomplete.");
   cachePut(key,v);if(token!==state.loadToken)return;
   state.records=v.lists;state.file=file;state.loading=false;state.notice="";render();
  }).catch(function(e){if(token!==state.loadToken)return;state.loading=false;state.notice="Could not download this month ("+e.message+").";render()});
 });
}
function dateLabel(s){if(!s)return"Date unavailable";var d=new Date(/^\d{4}-\d{2}-\d{2}$/.test(s)?s+"T00:00:00":s);return isNaN(d.getTime())?s:d.toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"})}
function safeLink(s){try{var u=new URL(s);return u.protocol==="https:"?u.href:""}catch(e){return""}}
function recordLabel(r){var x=r&&r.record||{};return (x.wins||0)+"-"+(x.losses||0)+(x.draws?"-"+x.draws:"")}
function sourceOf(r){return r.source||{}}
function filtered(){
 var f=state.filters,q=norm(f.q);
 return state.records.filter(function(r){
  if(f.faction!=="all"&&r.faction!==f.faction)return false;
  if(f.det!=="all"&&(r.detachments||[]).indexOf(f.det)<0)return false;
  if(f.disp!=="all"&&r.forceDisposition!==f.disp)return false;
  if(q){var s=norm([r.listName,r.heading,r.faction,(r.detachments||[]).join(" "),r.forceDisposition,sourceOf(r).title,r.listText].join(" "));if(s.indexOf(q)<0)return false}
  return true;
 }).sort(function(a,b){var da=sourceOf(a).published||"",db=sourceOf(b).published||"";return db.localeCompare(da)||(b.record?.wins||0)-(a.record?.wins||0)||(a.record?.losses||0)-(b.record?.losses||0)});
}
function options(values,current,allLabel){return '<option value="all">All '+allLabel+'</option>'+values.map(function(v){return'<option value="'+esc(v)+'"'+(v===current?' selected':'')+'>'+esc(v)+'</option>'}).join("")}
function shell(){
 var files=state.index&&state.index.files||[];
 var months=files.map(function(f){return'<option value="'+esc(f.name)+'"'+(state.file&&state.file.name===f.name?' selected':'')+'>'+esc(f.month)+' · '+Number(f.lists||0).toLocaleString("en-GB")+' lists</option>'}).join("");
 var factions=[...new Set(state.records.map(function(r){return r.faction}).filter(Boolean))].sort();
 var dets=[...new Set(state.records.flatMap(function(r){return r.detachments||[]}))].sort();
 var disps=[...new Set(state.records.map(function(r){return r.forceDisposition}).filter(Boolean))].sort();
 root.innerHTML='<div class="comp-page"><div class="comp-head"><div><h2>Competitive Lists</h2><p>Browse undefeated and one-loss tournament army lists.</p></div><button class="btn alt" data-comp-back>Back to My Lists</button></div>'+
 '<div class="comp-filters"><label>Month<select id="compMonth">'+months+'</select></label><label>Faction<select id="compFaction">'+options(factions,state.filters.faction,"factions")+'</select></label><label>Detachment<select id="compDet">'+options(dets,state.filters.det,"detachments")+'</select></label><label>Force Disposition<select id="compDisp">'+options(disps,state.filters.disp,"dispositions")+'</select></label><label style="grid-column:1/-1">Search<input id="compSearch" type="search" placeholder="List, unit, faction or tournament…" value="'+esc(state.filters.q)+'"></label></div>'+
 '<div class="comp-status"><span id="compStatus">'+esc(state.notice||"Loading tournament data…")+'</span><span id="compCount"></span></div><div id="compBody"></div>'+
 '<div class="comp-footer">Data mirror: <a href="https://github.com/N041M/grimstat-corpus" target="_blank" rel="noopener">Grimstat Corpus</a>. Tournament lists collected by Listhammer from Best Coast Pairings and Tabletop Herald. Each entry links to its Listhammer event page, which may link through to the original tournament. List contents remain attributed to their original authors.</div></div>';
 var month=root.querySelector("#compMonth");if(month)month.addEventListener("change",function(){var file=files.filter(function(x){return x.name===this.value},this)[0];if(file)loadMonth(file)});
 root.querySelector("#compFaction").addEventListener("change",function(){state.filters.faction=this.value;renderBody()});
 root.querySelector("#compDet").addEventListener("change",function(){state.filters.det=this.value;renderBody()});
 root.querySelector("#compDisp").addEventListener("change",function(){state.filters.disp=this.value;renderBody()});
 root.querySelector("#compSearch").addEventListener("input",function(){state.filters.q=this.value;renderBody()});
 root.querySelector("[data-comp-back]").addEventListener("click",function(){window.SpoonRackGo("home")});
 renderBody();
}
function renderBody(){
 var body=root.querySelector("#compBody");if(!body)return;
 var status=root.querySelector("#compStatus"),count=root.querySelector("#compCount");
 var rows=filtered();
 if(status)status.textContent=state.notice||((state.file?"Updated "+dateLabel(state.index&&state.index.generatedAt?state.index.generatedAt.slice(0,10):""):"")+(state.loading?" · Loading…":""));
 if(count)count.textContent=rows.length.toLocaleString("en-GB")+" matching lists";
 if(!state.file&&!state.loading){body.innerHTML='<div class="comp-empty">Choose a month to browse tournament lists.</div>';return}
 if(state.loading&&!rows.length){body.innerHTML='<div class="comp-empty">Loading tournament lists…</div>';return}
 if(!rows.length){body.innerHTML='<div class="comp-empty">No lists match those filters. Try removing a filter.</div>';return}
 var limit=100,show=rows.slice(0,limit);
 body.innerHTML='<div class="comp-list">'+show.map(function(r,i){
  var src=sourceOf(r),record=recordLabel(r),dets=(r.detachments||[]).join(" · ");
  return'<button class="comp-card" data-comp-open="'+state.records.indexOf(r)+'"><span class="comp-cardtop"><strong>'+esc(r.listName||r.heading||"Unnamed list")+'</strong><span class="comp-record">'+esc(record)+'</span></span><div class="comp-meta"><b>'+esc(r.faction||"Unknown faction")+'</b><br>'+esc(dets||"No detachment listed")+'<br>'+esc(r.forceDisposition||"No disposition")+'</div><div class="comp-sub">'+esc(src.title||"Tournament unavailable")+' · '+esc(dateLabel(src.published))+' · '+(r.rtt?"RTT":"GT")+'</div></button>';
 }).join("")+'</div>'+(rows.length>limit?'<div class="comp-status" style="margin-top:10px">Showing the first '+limit+' of '+rows.length+' results. Use search or filters to narrow the list.</div>':"");
 Array.prototype.forEach.call(body.querySelectorAll("[data-comp-open]"),function(b){b.addEventListener("click",function(){state.selected=state.records[+b.dataset.compOpen];state.preview=null;renderDetail()})});
}
function renderDetail(){
 var r=state.selected;if(!r){renderBody();return}
 var src=sourceOf(r),record=recordLabel(r),preview=state.preview;
 var dets=(r.detachments||[]).map(esc).join(" · ");
 root.innerHTML='<div class="comp-detail"><div class="comp-head"><div><button class="btn alt" data-comp-results>‹ Results</button></div><button class="btn alt" data-comp-back>My Lists</button></div><div><h2>'+esc(r.listName||r.heading||"Unnamed list")+'</h2><div class="comp-detailmeta"><span class="comp-chip">'+esc(r.faction||"Unknown faction")+'</span><span class="comp-chip">'+esc(record)+'</span><span class="comp-chip">'+(r.rtt?"RTT":"Grand Tournament")+'</span><span class="comp-chip">'+esc(r.forceDisposition||"No disposition")+'</span></div><p class="comp-meta">'+dets+'</p><p class="comp-sub">'+esc(src.title||"Tournament unavailable")+' · '+esc(dateLabel(src.published))+'</p><p class="comp-source">Listhammer event page: '+(safeLink(src.url)?'<a href="'+esc(safeLink(src.url))+'" target="_blank" rel="noopener">Open Listhammer event page</a>':"No event link supplied")+'</p></div>'+
 '<div class="comp-actions"><button class="btn" data-comp-prepare>Prepare import into Lists</button></div>'+
 (preview?previewHtml(preview):"")+
 '<details><summary>Original submitted army list</summary><pre class="comp-listtext">'+esc(r.listText||"No list text was supplied.")+'</pre></details>'+
 '<div class="comp-footer">This is a community tournament-list reference. Points and legality in The Spoon Rack are recalculated using its currently installed 40kdc data. Older lists may need updating before play.</div></div>';
 root.querySelector("[data-comp-results]").addEventListener("click",function(){state.selected=null;state.preview=null;shell()});
 root.querySelector("[data-comp-back]").addEventListener("click",function(){window.SpoonRackGo("home")});
 root.querySelector("[data-comp-prepare]").addEventListener("click",function(){state.preview=parseRecord(r);renderDetail()});
 if(preview&&preview.ok)root.querySelector("[data-comp-confirm]")?.addEventListener("click",function(){var result=window.SpoonRackCompetitiveImport({name:r.listName||r.heading||"Imported tournament list",fac:preview.fac,L:preview.L});if(!result||!result.ok){state.preview={ok:false,error:result&&result.error||"The list could not be added."};renderDetail();return}root.innerHTML='<div class="comp-empty"><b>List imported.</b><p>'+esc(r.listName||"Tournament list")+' has been added to My Lists and opened in the builder.</p><p>Check the current points and any legality warnings before using it.</p><button class="btn" data-comp-home>Back to My Lists</button></div>';root.querySelector("[data-comp-home]").addEventListener("click",function(){window.SpoonRackGo("home")})});
}
function previewHtml(p){
 if(!p.ok)return'<div class="comp-preview"><b>Import unavailable</b><p>'+esc(p.error||"This list could not be converted.")+'</p></div>';
 var warnings=p.warnings||[];
 return'<div class="comp-preview"><b>Import preview</b><div class="comp-count">'+p.units.length+' units matched'+(p.unmatched.length?' · '+p.unmatched.length+' entries not recognised':' · all unit entries recognised')+'</div>'+
 (warnings.length?'<p>Review these notes before importing:</p><ul>'+warnings.slice(0,8).map(function(w){return'<li>'+esc(w)+'</li>'}).join("")+'</ul>':"<p>All recognised selections passed the import checks.</p>")+
 (p.unmatched.length?'<p class="comp-sub">Unrecognised entries: '+esc(p.unmatched.slice(0,5).join(", "))+(p.unmatched.length>5?" and "+(p.unmatched.length-5)+" more":"")+'</p>':"")+
 '<button class="btn" data-comp-confirm>Import into My Lists</button></div>';
}
function resolveFaction(rec,lines,D){
 var aliases={"genestealer cult":"genestealer-cults","imperial agents":"agents-of-the-imperium","space marines astartes":"adeptus-astartes"};
 var byName={};D.factions.forEach(function(f){byName[norm(f.n)]=f});
 var id=aliases[norm(rec.faction)]||(byName[norm(rec.faction)]||{}).id;
 if(!id)return null;
 var base=id;
 for(var i=1;i<Math.min(lines.length,10);i++){var child=byName[norm(lines[i])];if(child&&child.p===base){id=child.id;break}}
 return id;
}
function parseHeader(raw){
 var m=raw.match(/\(\s*[\d,.]+\s*(?:pts?|points?)\s*\)/i);if(!m)return null;
 var before=raw.slice(0,m.index).trim().replace(/^[•◦▪]\s*/,"");
 before=before.replace(/^(?:Char(?:acter)?\s*\d+|Battleline\s*\d+|Other\s*\d+|Epic Hero\s*\d+|Dedicated Transport\s*\d+)\s*:\s*/i,"");
 var count=null,cm=before.match(/^(\d+)\s*[x×]\s*/i);
 if(cm){count=+cm[1];before=before.slice(cm[0].length)}
 else{var sm=before.match(/\s*[x×]\s*(\d+)$/i);if(sm){count=+sm[1];before=before.slice(0,sm.index)}}
 return{name:before.replace(/:\s*$/,"").trim(),count:count,tail:raw.slice(m.index+m[0].length).replace(/^:\s*/,"").trim()};
}
function parseRecord(rec){
 var ctx=window.SpoonRackCompetitiveContext&&window.SpoonRackCompetitiveContext(),D=ctx&&ctx.data,LO=ctx&&ctx.loadouts;
 if(!D||!LO)return{ok:false,error:"The army data has not finished loading. Try again in a moment."};
 var lines=String(rec.listText||"").split(/\r?\n/),fac=resolveFaction(rec,lines,D);
 if(!fac)return{ok:false,error:"Could not match this list's faction to the current army data."};
 var family=D.fam[fac]||{},allowedUnits=new Set(family.units||[]),allyUnits=new Set((family.allies||[]).flatMap(function(a){return a.unit_ids||[]})),allowedDetFactions=new Set([fac,(D.factions.filter(function(f){return f.id===fac})[0]||{}).p].filter(Boolean));
 (family.allies||[]).forEach(function(a){(a.det||[]).forEach(function(id){var d=D.dets.find(function(x){return x.id===id});if(d)allowedDetFactions.add(d.f)})});
 var unitsByName={};D.units.forEach(function(u){var k=norm(u.n);(unitsByName[k]=unitsByName[k]||[]).push(u)});
 function findUnit(name){
  var c=unitsByName[norm(name)]||[];if(!c.length)return null;
  var own=c.filter(function(u){return allowedUnits.has(u.key)});if(own.length)return own[0];
  var ally=c.filter(function(u){return allyUnits.has(u.key)});if(ally.length)return ally[0];
  return c.length===1?c[0]:null;
 }
 var dets=[],warnings=[],unmatched=[];
 (rec.detachments||[]).forEach(function(name){
  var c=D.dets.filter(function(d){return norm(d.n)===norm(name)});
  var match=c.find(function(d){return allowedDetFactions.has(d.f)});
  if(match){if(dets.indexOf(match.id)<0)dets.push(match.id)}
  else if(c.length){if(dets.indexOf(c[0].id)<0)dets.push(c[0].id);warnings.push("Detachment "+name+" does not clearly match the selected faction.")}
  else warnings.push("Detachment not found: "+name);
 });
 var disp=(D.disp||[]).find(function(x){return norm(x.n)===norm(rec.forceDisposition)});
 var parsed=[];
 for(var i=1;i<lines.length;i++){var h=parseHeader(lines[i]);if(!h)continue;var u=findUnit(h.name);if(u)parsed.push({line:i,h:h,u:u,group:0,role:null,models:h.count,enh:null,war:false,pick:{}});else if(norm(h.name)!=="strike force"&&!/^battle size/i.test(h.name)&&norm(h.name)!==norm(lines[0]))unmatched.push(h.name)}
 if(!parsed.length)return{ok:false,error:"No army units could be matched to the current 40kdc data."};
 var group=0;
 for(i=0;i<lines.length;i++){var gm=lines[i].match(/Attached\s+Unit\s+(\d+)/i);if(gm)group=+gm[1];var gp=parsed.find(function(x){return x.line===i});if(gp)gp.group=group}
 for(var j=0;j<parsed.length;j++){
  var p=parsed[j],end=j+1<parsed.length?parsed[j+1].line:lines.length,block=lines.slice(p.line,end),cfg=LO[p.u.key]&&LO[p.u.key].c;
  var modelNames=(cfg&&cfg.models||p.u.pr.map(function(x){return{name:x[0]}})).map(function(x){return norm(x.name)});
  if(p.models==null){var modelCount=0;block.forEach(function(line){var mm=line.trim().replace(/^[•◦▪]\s*/,"").match(/^(\d+)\s*[x×]\s*(.+)$/i);if(mm&&modelNames.indexOf(norm(mm[2]))>=0)modelCount+=+mm[1]});p.models=modelCount||null}
  var sizes=[];(p.u.pts||[]).forEach(function(t){var hi=t.models_max||t.models;for(var m=t.models;m<=hi;m++)if(sizes.indexOf(m)<0)sizes.push(m)});sizes.sort(function(a,b){return a-b});
  if(!p.models)p.models=sizes[0]||1;
  if(sizes.length&&sizes.indexOf(p.models)<0){var requested=p.models;p.models=sizes.reduce(function(a,b){return Math.abs(b-requested)<Math.abs(a-requested)?b:a},sizes[0]);warnings.push(p.u.n+" model count adjusted from "+requested+" to "+p.models+" to fit current data.")}
  var weapons=(p.u.w||[]).map(function(id){return(D.weapons||[]).find(function(w){return w.id===id})}).filter(Boolean),weaponMap={};
  weapons.forEach(function(w){weaponMap[norm(w.n)]=w});
  function addWeapon(raw,defaultCount){
   var z=String(raw||"").trim().replace(/^[•◦▪]\s*/,"");if(!z)return false;
   var mm=z.match(/^(\d+)\s*[x×]\s*(.+)$/i),count=mm?+mm[1]:(defaultCount||1),name=mm?mm[2]:z;
   name=name.replace(/\s*\([^)]*\)\s*$/,"").trim();
   var w=weaponMap[norm(name)];if(!w)return false;
   var bare=w.id.slice(w.id.indexOf(":")+1);p.pick[bare]=(p.pick[bare]||0)+count;return true;
  }
  block.forEach(function(line){
   var z=line.trim().replace(/^[•◦▪]\s*/,"");
   var role=z.match(/Attached as:\s*(Leader|Support|Bodyguard)/i);if(role)p.role=role[1].toLowerCase();
   if(/\bWarlord\b/i.test(z))p.war=true;
   var em=z.match(/^Enhancements?:\s*(.+?)(?:\s*\(\+\s*\d+\s*pts?\s*\))?$/i);
   if(em){
    var ename=em[1].trim(),cands=(D.enh||[]).filter(function(e){return norm(e.n)===norm(ename)&&dets.indexOf(e.d)>=0});
    if(!cands.length)cands=(D.enh||[]).filter(function(e){return norm(e.n)===norm(ename)});
    if(cands.length===1)p.enh=cands[0].id;else warnings.push("Could not uniquely match enhancement "+ename+" on "+p.u.n+".");
   }
   if(/^(?:Enhancements?|Attached as:|Warlord|Leading |Supporting )/i.test(z))return;
   var mm=z.match(/^(\d+)\s*[x×]\s*(.+)$/i);
   if(mm&&!modelNames.includes(norm(mm[2])))addWeapon(z);
   else if(!mm)addWeapon(z,1);
  });
  if(p.h.tail)addWeapon(p.h.tail,1);
  if(Object.keys(p.pick).length&&cfg&&window.MusterLoadout){
   try{var view=window.MusterLoadout.unitLoadout(LO[p.u.key].u,cfg,[]),valid=view&&view.complete(p.models,new Map(Object.keys(p.pick).map(function(k){return[k,p.pick[k]]})));if(!valid){p.pick={};warnings.push("Some wargear on "+p.u.n+" could not be matched to a legal current loadout; default wargear was used.")}}
   catch(e){p.pick={};warnings.push("Wargear could not be checked for "+p.u.n+"; default wargear was used.")}
  }
 }
 // Stable unit IDs are needed for the app’s attached-unit references.
 parsed.forEach(function(p,i){p.id=i+1});
 // Resolve attached leaders/support units against their Bodyguard in the same attached-unit group.
 parsed.forEach(function(p){
  if(p.role==="leader"||p.role==="support"){var body=parsed.find(function(x){return x.group===p.group&&x.role==="bodyguard"});if(body)p.att=body.id}
 });
 // Some exports describe attachments as "Leading [unit]" or "Supporting [unit]".
 parsed.forEach(function(p){
  var end=parsed.find(function(x){return x.line>p.line});var block=lines.slice(p.line,end?end.line:lines.length);
  block.forEach(function(line){var m=line.trim().match(/^(Leading|Supporting)\s+(.+?)(?:\[\d+\])?$/i);if(!m)return;var target=norm(m[2].replace(/\[\d+\]/g,"")),body=parsed.find(function(x){return x.line>p.line&&norm(x.u.n)===target});if(body){p.role=m[1].toLowerCase()==="leading"?"leader":"support";p.att=body.id}});
 });
 var nextId=1,entries=parsed.map(function(p){var e={id:nextId++,key:p.u.key,models:p.models,enh:p.enh,war:p.war,att:p.att==null?null:p.att};if(Object.keys(p.pick).length)e.pick=p.pick;return e});
 var sourcePoints=null,pm=String(rec.listText||"").match(/\(\s*([\d,.]+)\s*(?:pts?|points?)\s*\)/i);if(pm)sourcePoints=parseInt(pm[1].replace(/[,.]/g,""),10);
 var size=/Incursion/i.test(rec.listText||"")||sourcePoints&&sourcePoints<=1000?"incursion":"strike-force";
 if(unmatched.length)warnings.push(unmatched.length+" list entries could not be matched to current unit data.");
 if(!dets.length)warnings.push("No detachments were matched.");
 if(!disp)warnings.push("Force Disposition was not matched.");
 if(!entries.some(function(e){return e.war}))warnings.push("No Warlord marker was recognised.");
 var L={size:size,dets:dets,disp:disp?disp.id:"",units:entries,n:nextId,origin:{provider:"Listhammer",dataset:"Grimstat Corpus",event:sourceOf(rec).title||"",date:sourceOf(rec).published||"",url:sourceOf(rec).url||"",record:rec.record||{},sourcePoints:sourcePoints},importWarnings:warnings.slice(0,20)};
 return{ok:true,fac:fac,L:L,units:entries,unmatched:unmatched,warnings:warnings};
}
function render(){
 style();
 if(!state.index){root.innerHTML='<div class="comp-page"><div class="comp-head"><div><h2>Competitive Lists</h2><p>Browse undefeated and one-loss tournament army lists.</p></div><button class="btn alt" data-comp-back>Back to My Lists</button></div><div class="comp-empty">'+esc(state.notice||"Loading tournament index…")+'</div></div>';var b=root.querySelector("[data-comp-back]");if(b)b.addEventListener("click",function(){window.SpoonRackGo("home")});return}
 if(state.selected){renderDetail();return}
 shell();
}
function init(){
 style();state.loading=true;state.notice="Loading tournament index…";render();
 loadIndex().then(function(index){state.index=index;state.loading=false;state.notice="";var file=index.files&&index.files[0];if(file)loadMonth(file);else render()})
 .catch(function(e){state.loading=false;state.notice="Could not load tournament index ("+e.message+"). Connect to the internet and try again.";render()});
}
window.SpoonRackCompetitiveRender=function(){if(!state.index)init();else render()};
})();
