"use strict";
const $ = id => document.getElementById(id);
const icons = {
  search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  pin:'<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',
  chevron:'<path d="m6 9 6 6 6-6"/>',book:'<path d="M12 6C9 3 5 4 2 4v14c4-1 7 0 10 2 3-2 6-3 10-2V4c-3 0-7-1-10 2Zm0 0v14"/>',
  overview:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  filter:'<path d="M3 6h18M6 12h12M9 18h6"/>',map:'<path d="m2 5 6-2 8 3 6-2v15l-6 2-8-3-6 2Zm6-2v15m8-12v15"/>',
  expand:'<path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"/>',collapse:'<path d="M3 9h6V3m12 6h-6V3M3 15h6v6m12-6h-6v6"/>',
  layers:'<path d="m2 8 10-5 10 5-10 5Zm0 5 10 5 10-5M2 18l10 5 10-5"/>',focus:'<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
  polygon:'<path d="m3 9 7-6 10 4-2 12-12 1Z" stroke-dasharray="3 2"/>',panel:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M14 3v18"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.1"/>',
  inspect:'<path d="M12 3 3 19a1 1 0 0 0 1 2h16a1 1 0 0 0 1-2Zm0 6v5m0 3v.2"/>',
  wait:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',defer:'<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>',
  probability:'<path d="M3 17 8 12l4 3 8-10m-6 0h6v6"/>',area:'<rect x="3" y="3" width="18" height="18" rx="2" stroke-dasharray="3 3"/><path d="m7 16 9-9m-4 0h4v4"/>',
  signal:'<path d="M4 19v-3m5 3v-7m5 7V8m5 11V4"/>'
};
const icon = name => '<i data-icon="'+name+'" aria-hidden="true"><svg viewBox="0 0 24 24">'+(icons[name]||'')+'</svg></i>';
document.querySelectorAll('i[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon));
const state={month:1,capacity:5,filter:"all",query:"",mapMode:"situation",selected:1,tab:"overview",expanded:false,focused:null,sites:[]};
const selected = () => state.sites.find(s=>s.id===state.selected);
const visible = () => state.sites.filter(s=>(state.filter==="all"||s.action===state.filter)&&(!state.query||[s.name,s.town,s.code].some(v=>v.toLowerCase().includes(state.query))));
const announce = message => {$("announce").textContent=message;};
function refresh() {
  state.sites=allocate(state.month,state.capacity);
  if(state.selected!==null&&!visible().some(s=>s.id===state.selected))state.selected=visible()[0]?.id??null;
  const counts=Object.fromEntries(Object.keys(ACTIONS).map(k=>[k,state.sites.filter(s=>s.action===k).length]));
  const labels={inspect:"Inspect",wait:"Wait / Reassess",defer:"Deprioritize"};
  const subtitles={inspect:"Within inspection capacity",wait:"Pending reassessment",defer:state.sites.some(s=>s.reason==="blocked")?"Includes capacity-blocked closure":"Lower inspection benefit"};
  $("site-total").textContent=state.sites.length;
  $("totals").innerHTML=Object.entries(counts).map(([k,n])=>'<button class="stat-card '+k+'" data-filter="'+k+'" aria-pressed="'+(state.filter===k)+'"><span class="stat-icon">'+icon(k)+'</span><span><span class="stat-label">'+labels[k]+'</span><strong>'+n+'</strong><small>'+subtitles[k]+'</small></span></button>').join('');
  document.querySelector('.stat-card.all').setAttribute('aria-pressed',String(state.filter==='all'));
  $("distribution").innerHTML=Object.entries(counts).filter(([,n])=>n).map(([k,n])=>'<span class="'+k+'" style="flex:'+n+'"></span>').join('');
  $("slots").textContent=state.capacity;
  $("decrease").disabled=state.capacity<=0;$("increase").disabled=state.capacity>=20;
  $("queue-size").textContent=visible().length;
  $("list").innerHTML=visible().map(s=>'<button class="site-row '+(state.selected===s.id?'selected':'')+'" data-site="'+s.id+'" aria-pressed="'+(state.selected===s.id)+'" aria-label="Rank '+s.rank+', '+s.name+', '+ACTIONS[s.action]+'"><span class="rank-num '+s.action+'">'+String(s.rank).padStart(2,'0')+'</span><span class="row-name"><b>'+s.name+'</b><small>'+s.town+'</small></span><span class="row-action '+s.action+'">'+({inspect:'Inspect',wait:'Wait',defer:'Defer'})[s.action]+'</span></button>').join('')||'<p class="empty">No matching candidate sites.</p>';
  if(state.focused!==null&&state.focused!==state.selected){state.focused=null;resetMap();}
  $("workspace").classList.toggle('no-detail',!selected());
  $("workspace").classList.toggle('expanded',state.expanded);
  renderDetails();renderSites();layoutMap();
}
function choose(id,fromMap=false){
  const keepExpanded=fromMap&&state.expanded,wasFocused=state.focused!==null;
  state.selected=id;state.expanded=keepExpanded;
  refresh();
  const s=selected();if(!s)return;
  const point=project(s.lon,s.lat);const x=point.x*camera.size+camera.left,y=point.y*camera.size+camera.top;
  if(x<65||x>$("map").clientWidth-65||y<65||y>$("map").clientHeight-45){camera.cx=point.x;camera.cy=point.y;layoutMap();}
  if(fromMap){const row=$("list").querySelector('.selected');if(row)$("list").scrollTop+=row.getBoundingClientRect().top-$("list").getBoundingClientRect().top-45;}
  if(fromMap||wasFocused)focusSite(s.id);
  announce(s.name+', rank '+s.rank+', '+ACTIONS[s.action]);
}
function changeCapacity(n){
  state.capacity=Math.min(20,Math.max(0,state.capacity+n));refresh();
  announce(state.capacity+' inspection slots. '+state.sites.filter(s=>s.action==='inspect').length+' sites recommended for inspection.');
}
function actionBox(s){
  return '<div class="action-box '+s.action+'">'+icon(s.action)+'<div><small>Recommended action</small><strong>'+ACTIONS[s.action].toUpperCase()+'</strong></div></div>';
}
function overview(s){
  const isPair=s.id===1&&state.month===1;
  const evidence=evidencePanel(s);
  return '<div class="metrics"><div><div class="metric-title">'+icon('probability')+(s.stale?'Carried-forward score':'Illustrative model score')+'</div><div class="metric-value">'+s.prob+'<span>%</span></div><div class="prob-line"><b style="width:'+s.prob+'%"></b></div></div><div><div class="metric-title">'+icon('area')+'Est. footprint</div><div class="metric-value">'+s.area.toFixed(1)+' <span>ha</span></div></div></div>'+evidence+'<div class="photo-title"><h3>Imagery comparison</h3>'+ (isPair?'<button class="evidence-open" data-evidence>Open close-up</button>':'<small>Illustrative</small>')+'</div>'+
  (isPair?'<div class="compare" style="--split:50%"><img src="assets/previous.jpg" alt="Illustrative previous riverbend"><img class="compare-current" src="assets/current.jpg" alt="Illustrative current riverbend with exposed soil"><span class="compare-date previous">MAR 2024</span><span class="compare-date current">APR 2024</span><div class="compare-handle" aria-hidden="true"><span>‹ ›</span></div><input type="range" min="0" max="100" value="50" aria-label="Before and after imagery comparison"></div><p class="caption">Generated imagery comparison · not observed satellite evidence.</p>':'<p class="caption empty-evidence">A paired imagery example is available for Pandapan in the April 2024 cycle.</p>')+'<div class="decision-note"><strong>'+icon('info')+'Why '+ACTIONS[s.action].toLowerCase()+'?</strong><p>'+decisionReason(s)+'</p></div>';
}
function evidencePanel(s){
  return '<section class="evidence-panel"><div class="evidence-title"><strong>Observation quality</strong><span class="quality '+s.quality.toLowerCase()+'">'+(s.stale?'Stale':s.quality)+' · q '+s.q.toFixed(2)+'</span></div><div class="sensor-grid">'+[['S2 optical',s.opt],['S1 radar',s.rad]].map(([label,v])=>'<div><span>'+label+'</span><b>'+Math.round(v*100)+'%</b><div class="sensor-track"><span style="width:'+v*100+'%"></span></div></div>').join('')+'</div><div class="evidence-context"><span>Illustrative situation</span><strong>'+s.context+'</strong>'+(s.stale?'<p>Prior March score carried forward; observation age: one cycle.</p>':'')+'<p>Illustrative prior waits: '+s.waited+'/3 · '+(s.waitEligible?'Reassessment eligible':'Waiting limit reached')+'</p></div></section>';
}
function decisionReason(s){
  if(s.reason==='blocked')return 'Waiting limit reached and no inspection slot allocated. This simulated event closes capacity-blocked, without inspection.';
  if(s.reason==='capacityDefer')return 'No inspection slot allocated; deprioritization is the lowest-cost feasible alternative.';
  if(s.stale&&s.action==='wait')return 'No new usable observations; the previous score is carried forward. Reassess when comparable evidence becomes available.';
  if(s.reason==='allocated')return 'Inspection has the lowest illustrative decision cost, and rank #'+s.rank+' is within the '+state.capacity+' available slots.';
  if(s.reason==='capacity')return 'Inspection has the lowest illustrative cost, but rank #'+s.rank+' exceeds the '+state.capacity+' available slots.';
  if(s.reason==='evidence')return 'Reassessment has the lowest illustrative decision cost; additional evidence is needed.';
  return 'Deprioritization has the lowest illustrative decision cost.';
}
function explanation(s){
  if(s.stale)return '<h3>Stale evidence</h3><p class="tab-intro">No new usable observations are available in this simulated cycle. The prior score is carried forward; no current-cycle feature attribution is generated.</p>'+evidencePanel(s);
  const names=['Vegetation loss','Increased exposed soil','Radar surface changes','Persistent land changes','Terrain slope','Water variation'];
  const vals=s.prob>=70?[.18,.14,.08,.11,-.04,-.06]:s.prob>=45?[.08,.07,-.06,.03,-.04,-.05]:[-.12,.04,-.06,-.10,-.03,.02];
  const factor=s.prob/92;
  const lines=vals.map((v,i)=>{const n=round2(v*factor),w=Math.abs(n)/.18*47;return '<div class="shap-row"><span>'+names[i]+'</span><div class="shap-bar"><b style="'+(n>=0?'left':'right')+':50%;width:'+w+'%;background:'+(n>=0?'#c45b4b':'#5182ad')+'"></b></div><span>'+(n>0?'+':'−')+Math.abs(n).toFixed(2)+'</span></div>';}).join('');
  const description=s.prob>=70?'In this simulated explanation, vegetation loss, exposed soil and persistent surface changes increase the illustrative disturbance score.':s.prob>=45?'Vegetation loss and exposed soil raise the illustrative score. Radar and water variation temper the evidence for a persistent disturbance.':'Limited vegetation loss and weak persistence lower the illustrative score. The surface changes provide little evidence for a quarrying disturbance.';
  return '<h3>TreeSHAP contributions</h3><p class="tab-intro">Illustrative contributions to the underlying Random Forest score, before calibration.</p><div class="chart-key"><span><b style="background:#5182ad"></b>Decreases score</span><span><b style="background:#c45b4b"></b>Increases score</span></div>'+lines+'<p class="explanation">'+description+'</p><p class="caption">Simulated calibrated probability: <b>'+s.prob+'%</b>. The bars show changes in raw score units, independently of probability calibration.</p>';
}
function trace(s){
  const reasons={blocked:'Waiting is disabled at the three-cycle limit. The candidate has positive inspection advantage but no allocated slot; it closes without inspection in this illustrative scenario.',capacityDefer:'No inspection slot allocated; deprioritization is the lowest-cost feasible alternative.',allocated:'Inspect this location because inspecting now has a lower estimated decision cost than the available alternatives, and the site ranks within the available inspection capacity.',capacity:'Inspecting now has the lowest cost, but rank '+s.rank+' falls outside the '+state.capacity+' available slots. Waiting has the lowest cost among the remaining actions. Reconsider this site next cycle.',evidence:'Wait for better evidence. Limited usable satellite coverage makes reassessment the lowest-cost action, even when an inspection slot is available.',lowCost:'Deprioritize this location. The simulated probability is low, and deprioritization has a lower expected cost than either inspection or reassessment.'};
  const why={blocked:'Capacity-blocked closure',capacityDefer:'Unallocated inspection candidate',allocated:'Allocated inspection slot',capacity:'Deferred by capacity',evidence:'Waiting for better evidence',lowCost:'Low expected inspection benefit'};
  const rows=[['Quarrying probability',s.prob+'%'],['Observation quality',s.quality+' (q '+s.q.toFixed(2)+')'],['Usable optical / radar',Math.round(s.opt*100)+'% / '+Math.round(s.rad*100)+'%'],['Evidence age',s.stale?'1 cycle (carried forward)':'Current cycle'],['Prior waits',s.waited+' / 3'],['Waiting eligibility',s.waitEligible?'Eligible':'Disabled at limit'],['Cost of inspecting',s.cost.inspect.toFixed(2)],['Cost of waiting',s.waitEligible?s.cost.wait.toFixed(2):'Not eligible'],['Cost of deprioritizing',s.cost.defer.toFixed(2)],['Available inspection capacity',state.capacity+' slots'],['Inspection priority rank','#'+s.rank+' of '+state.sites.length]];
  return '<h3>Inspection decision</h3><p class="tab-intro">Predefined, quality-aware costs in normalized units. Lower values are preferred.</p><div class="cost-chart">'+Object.entries(s.cost).map(([k,v])=>k==='wait'&&!s.waitEligible?'<div class="cost-row"><div><span>Wait / Reassess</span><b>Not eligible</b></div></div>':'<div class="cost-row"><div><span>'+ACTIONS[k]+'</span><b>'+v.toFixed(2)+'</b></div><div class="cost-track"><span class="'+k+'" style="width:'+v*100+'%"></span></div></div>').join('')+'</div><dl class="trace-list">'+rows.filter(([k])=>!k.startsWith('Cost of ')).map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>'+actionBox(s)+'<div class="trace-reason">'+why[s.reason]+'</div><p class="explanation">'+decisionReason(s)+'</p>';
}
function renderDetails(){
  const s=selected();if(!s)return;
  $("site-header").innerHTML='<div class="site-id-row"><span class="site-id">SITE '+s.code+'</span><span class="rank-label">Priority <b>#'+s.rank+'</b> / '+state.sites.length+'</span></div><div class="site-heading-row"><h2>'+s.name+'</h2><span class="site-recommendation '+s.action+'" aria-label="Recommended action: '+ACTIONS[s.action]+'">'+icon(s.action)+ACTIONS[s.action]+'</span></div><div class="site-location">'+icon('pin')+s.town+', Davao del Norte</div>';
  document.querySelectorAll('[data-tab]').forEach(el=>{el.setAttribute('aria-selected',String(el.dataset.tab===state.tab));el.setAttribute('aria-controls','tab-body');el.tabIndex=el.dataset.tab===state.tab?0:-1;});
  $("tab-body").setAttribute('aria-labelledby','tab-'+state.tab);
  $("tab-body").innerHTML=({overview,ai:explanation,trace})[state.tab](s);
  const comparison=$("tab-body").querySelector('.compare input');if(comparison)comparison.oninput=()=>comparison.parentElement.style.setProperty('--split',comparison.value+'%');
  const evidenceButton=$("tab-body").querySelector('[data-evidence]');if(evidenceButton)evidenceButton.onclick=openEvidence;
}
function setTab(tab){state.tab=tab;renderDetails();$("tab-body").scrollTop=0;}
$('list').addEventListener('click',e=>{const item=e.target.closest('[data-site]');if(item)choose(Number(item.dataset.site));});
function applyFilter(value){state.filter=value;$('filter').value=value;refresh();$('list').scrollTop=0;}
$('filter').onchange=e=>applyFilter(e.target.value);
document.querySelector('.monitor-stats').onclick=e=>{const item=e.target.closest('[data-filter]');if(item)applyFilter(item.dataset.filter);};
$('site-search').oninput=e=>{state.query=e.target.value.trim().toLowerCase();refresh();$('list').scrollTop=0;};
$('period').onchange=e=>{state.month=Number(e.target.value);refresh();announce('Showing '+MONTHS[state.month]+' illustrative data.');};
$('decrease').onclick=()=>changeCapacity(-1);$('increase').onclick=()=>changeCapacity(1);
$('close-site').onclick=()=>{state.selected=null;refresh();$('map').focus();};
document.querySelector('.tabs').onclick=e=>{if(e.target.dataset.tab)setTab(e.target.dataset.tab);};
document.querySelector('.tabs').onkeydown=e=>{if(!['ArrowRight','ArrowLeft','Home','End'].includes(e.key))return;e.preventDefault();const tabs=['overview','ai','trace'];const index=tabs.indexOf(state.tab);const next=e.key==='Home'?0:e.key==='End'?2:(index+(e.key==='ArrowRight'?1:2))%3;setTab(tabs[next]);$('tab-'+state.tab).focus();};
$('guide').onclick=()=>$('help').showModal();$('close-guide').onclick=()=>$('help').close();$('help').onclick=e=>{if(e.target===$('help')){const r=$('help').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('help').close();}};
$('start-demo').onclick=()=>{Object.assign(state,{month:1,capacity:5,selected:1,filter:'all',query:'',mapMode:'situation',tab:'overview',expanded:false});$('period').value='1';$('filter').value='all';$('site-search').value='';$('map-mode').value='situation';$('help').close();$('list').scrollTop=0;resetMap();refresh();syncExpand();};
// This packaged mosaic starts at XYZ tile (3473, 1957), zoom 12, and spans eleven tiles.
const project=(lon,lat)=>({x:((lon+180)/360*4096-3473)/11,y:((1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2*4096-1957)/11});
const candidatePoints=SITE_ROWS.map(row=>project(row[3],row[2]));
const bounds={minX:Math.min(...candidatePoints.map(p=>p.x)),maxX:Math.max(...candidatePoints.map(p=>p.x)),minY:Math.min(...candidatePoints.map(p=>p.y)),maxY:Math.max(...candidatePoints.map(p=>p.y))};
const initialCenter={x:(bounds.minX+bounds.maxX)/2,y:(bounds.minY+bounds.maxY)/2};
const camera={cx:initialCenter.x,cy:initialCenter.y,zoom:1,minZoom:1,size:1,left:0,top:0,base:1};
const MAX_ZOOM=160;
const tileNodes=new Map();let tileTimer=0;
let imageryStatus="offline";
const worldKm=lat=>40075.017*Math.cos(lat*Math.PI/180)*11/4096;
const pinPaths={inspect:"M8 12l3 3 6-7",capacity:"M8 8h8M8 16h8M9 8c0 4 6 4 6 8M15 8c0 4-6 4-6 8",evidence:"M9 9a3 3 0 1 1 4 3c-1 1-1 2-1 3m0 3h.01",stale:"M8 12a4 4 0 1 0 4-4m-4 0v4h4m0-2v3l2 1",confounder:"M8 12h8",blocked:"m9 9 6 6m0-6-6 6",wait:"M12 7v5l3 2",defer:"M8 12h8",high:"m8 12 3 3 6-7",low:"M12 7v6m0 3h.01"};
function locatorSvg(key){return '<svg class="locator-svg" viewBox="0 0 36 44" aria-hidden="true"><path class="locator-body" d="M18 2C9 2 3 9 3 18c0 11 15 24 15 24s15-13 15-24C33 9 27 2 18 2Z"/><circle class="locator-core" cx="18" cy="17" r="10.5"/><g transform="translate(6 5)" class="locator-icon"><path d="'+(pinPaths[key]||pinPaths.evidence)+'"/></g></svg>';}
const map=$('map');
const cities=[['DAVAO DEL NORTE',125.62,7.712,'province-label'],['Santo Tomas',125.612,7.516],['Kapalong',125.697,7.604],['Tagum City',125.817,7.439],['Asuncion',125.766,7.538],['New Corella',125.823,7.594],['Carmen',125.701,7.362],['Panabo City',125.682,7.302],['Talaingod',125.457,7.602],['San Isidro',125.725,7.756],['Davao Gulf',125.866,7.286,'water-label']];
function posStyle(lon,lat){const p=project(lon,lat);return 'left:'+p.x*100+'%;top:'+p.y*100+'%';}
$('place-labels').innerHTML=cities.map(([name,lon,lat,cls])=>'<span class="'+(cls||'city-label')+'" style="'+posStyle(lon,lat)+'">'+name+'</span>').join('');
const ACTION_MAP={inspect:{label:"Inspect",color:"#bd433d",symbol:"I"},wait:{label:"Wait / Reassess",color:"#ae791c",symbol:"W"},defer:{label:"Deprioritize",color:"#408365",symbol:"D"}};
const QUALITY_MAP={high:{label:"High quality (q ≥ 0.60)",color:"#388260",symbol:"H"},low:{label:"Low quality (q < 0.60)",color:"#347bb1",symbol:"L"},stale:{label:"Stale · no new evidence",color:"#8357a5",symbol:"S"}};
function mapKey(s){return state.mapMode==="situation"?situationOf(s):state.mapMode==="quality"?(s.stale?"stale":s.quality.toLowerCase()):s.action;}
function mapPalette(){return state.mapMode==="situation"?SITUATIONS:state.mapMode==="quality"?QUALITY_MAP:ACTION_MAP;}
function mapStyle(s){const k=mapKey(s),item=mapPalette()[k];return '--tone:'+item.color;}
function updateMapLegend(sites){
  const palette=mapPalette(),title={situation:"DECISION SITUATIONS",quality:"OBSERVATION QUALITY",action:"RECOMMENDATION"}[state.mapMode];
  $('map-legend').innerHTML='<h3>'+title+'</h3>'+Object.entries(palette).map(([k,v])=>'<div><b class="legend-pin" style="--tone:'+v.color+'">'+locatorSvg(k)+'</b><span>'+v.label+'</span><strong>'+sites.filter(s=>mapKey(s)===k).length+'</strong></div>').join('');
}
function renderSites(){
  const sites=visible();
  updateMapLegend(sites);
  $('markers').innerHTML=sites.map(s=>{const k=mapKey(s),item=mapPalette()[k];return '<button class="marker situ-marker locator '+k+(s.id===state.selected?' active':'')+'" data-site="'+s.id+'" style="'+posStyle(s.lon,s.lat)+';'+mapStyle(s)+'" aria-label="'+s.code+' '+s.name+', '+item.label+', '+ACTIONS[s.action]+'. Zoom to site" title="'+s.name+' · '+item.label+' · rank '+s.rank+'">'+locatorSvg(k)+'<span class="locator-rank">'+s.rank+'</span><span class="locator-label">'+s.name+' <small>'+s.code+'</small></span></button>';}).join('');
  renderShapes(sites);updateSiteMapCard();
}
function renderShapes(sites){
  // Symbols have a minimum screen size so the illustrative sites can be selected at province scale.
  const pts=[[-1,-.25],[-.55,-.93],[.42,-.8],[1,.07],[.61,.78],[-.32,.92]];
  $('polygons').innerHTML=sites.map(s=>{
    const p=project(s.lon,s.lat),a=s.id*1.7;
    // Scale the illustrative polygon to its stated area in the local Web Mercator approximation.
    // Overview symbols are intentionally enlarged for legibility; close-up polygons use area scale.
    const unitArea=Math.abs(pts.reduce((sum,[x,y],i)=>{const [nx,ny]=pts[(i+1)%pts.length];return sum+x*ny-nx*y;},0)/2)*1.15*.68;
    const trueR=1000*Math.sqrt(s.area*.01/unitArea)/worldKm(s.lat);
    const r=camera.zoom>=5?trueR:Math.max(trueR,(s.id===state.selected?10000:7000)/Math.max(camera.size,400));
    const outline=pts.map(([x,y])=>{const dx=(x*1.15*Math.cos(a)-y*.68*Math.sin(a)),dy=(x*1.15*Math.sin(a)+y*.68*Math.cos(a));return (p.x*1000+r*dx)+','+(p.y*1000+r*dy);}).join(' ');
    return '<polygon class="shape '+mapKey(s)+(s.id===state.selected?' active':'')+'" style="'+mapStyle(s)+'" data-site="'+s.id+'" points="'+outline+'"><title>'+s.code+' · '+s.name+'</title></polygon>';
  }).join('');
}
function layoutMap(){
  const w=map.clientWidth,h=map.clientHeight;if(!w||!h)return;
  // Fit the candidate extent with padding, while keeping the packaged mosaic covering the viewport.
  const cover=Math.max(w,h),fit=Math.min((w-72)/(bounds.maxX-bounds.minX),(h-105)/(bounds.maxY-bounds.minY));
  const base=Math.max(cover,fit);
  camera.base=base;camera.minZoom=cover/base;
  camera.zoom=Math.max(camera.minZoom,Math.min(MAX_ZOOM,camera.zoom));
  camera.size=base*camera.zoom;
  const halfW=w/(camera.size*2),halfH=h/(camera.size*2);
  camera.cx=Math.min(1-halfW,Math.max(halfW,camera.cx));camera.cy=Math.min(1-halfH,Math.max(halfH,camera.cy));
  camera.left=w/2-camera.cx*camera.size;camera.top=h/2-camera.cy*camera.size;
  Object.assign($('world').style,{width:camera.size+'px',height:camera.size+'px',transform:'translate('+camera.left+'px,'+camera.top+'px)'});
  const latitude=Math.atan(Math.sinh(Math.PI*(1-2*(1957+camera.cy*11)/4096)));
  const kmPerPx=40075.017*Math.cos(latitude)*11/4096/camera.size;
  const km=[.1,.2,.5,1,2,5,10,20,50].filter(k=>k/kmPerPx<=70).pop()||.1;
  $('scale-text').textContent=km<1?km*1000+' m':km+' km';$('scale-line').style.width=km/kmPerPx+'px';
  $('zoomin').disabled=camera.zoom>=MAX_ZOOM;$('zoomout').disabled=camera.zoom<=camera.minZoom+1e-6;map.classList.toggle('site-scale',camera.zoom>=5);renderShapes(visible());
  $('map-zoom-hint').hidden=camera.zoom<5;updateImageryHint();scheduleTiles();
  $('map-foot-label').textContent=camera.zoom>=5?'Illustrative area-scaled boundaries':'Simulated footprints · overview symbols enlarged';
  $('map-view-label').textContent=camera.zoom>=5?'Site scale · WGS 84':'WGS 84';
}
function resetMap(){state.focused=null;Object.assign(camera,{cx:initialCenter.x,cy:initialCenter.y,zoom:1});layoutMap();camera.cy=initialCenter.y-18/camera.size;layoutMap();updateSiteMapCard();}
function updateImageryHint(){
  $('map-zoom-hint').textContent=imageryStatus==='online'?'EOxCloudless 2016 · ~10 m source resolution · context only':imageryStatus==='loading'?'Loading finer satellite context · offline mosaic visible':imageryStatus==='partial'?'Partial online coverage · historical mosaic fallback':'Enlarged historical mosaic · no added spatial detail';
}
function scheduleTiles(){
  clearTimeout(tileTimer);
  if(camera.zoom<5||!$('online-imagery').checked){for(const node of tileNodes.values())node.remove();tileNodes.clear();imageryStatus='offline';updateImageryHint();return;}
  tileTimer=setTimeout(renderDetailTiles,90);
}
function renderDetailTiles(){
  if(camera.zoom<5||!$('online-imagery').checked)return;
  // Request only visible tiles, never a bulk download. Local imagery remains beneath.
  const z=camera.size>=10000?14:13,factor=2**(z-12),side=11*factor,x0=3473*factor,y0=1957*factor;
  const w=map.clientWidth,h=map.clientHeight;
  const minX=Math.max(0,Math.floor(-camera.left/camera.size*side)),maxX=Math.min(side-1,Math.floor((w-camera.left)/camera.size*side));
  const minY=Math.max(0,Math.floor(-camera.top/camera.size*side)),maxY=Math.min(side-1,Math.floor((h-camera.top)/camera.size*side));
  const wanted=new Set();
  for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++)wanted.add(z+'/'+y+'/'+x);
  for(const [key,node] of tileNodes)if(!wanted.has(key)){node.remove();tileNodes.delete(key);}
  function status(){const all=[...tileNodes.values()];imageryStatus=all.length&&all.every(n=>n.dataset.status==='loaded')?'online':all.some(n=>n.dataset.status==='loading')?'loading':all.some(n=>n.dataset.status==='loaded')?'partial':'offline';updateImageryHint();}
  for(const key of wanted){
    if(tileNodes.has(key))continue;
    const [level,y,x]=key.split('/').map(Number);
    const img=document.createElement('img');img.alt='';img.draggable=false;img.dataset.status='loading';img.style.cssText='left:'+(x*100/side)+'%;top:'+(y*100/side)+'%;width:'+(100/side+.0001)+'%;height:'+(100/side+.0001)+'%';
    img.onload=()=>{img.dataset.status='loaded';status();};img.onerror=()=>{img.dataset.status='failed';status();};
    tileNodes.set(key,img);$('detail-tiles').append(img);
    img.src='https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/'+level+'/'+(y0+y)+'/'+(x0+x)+'.jpg';
  }
  status();
}
function focusSite(id){
  const s=state.sites.find(v=>v.id===id);if(!s||!map.clientWidth||!map.clientHeight)return;
  state.focused=id;const p=project(s.lon,s.lat);layoutMap();
  // The short dimension spans about 1.1 km at the first site-scale view.
  const desired=Math.min(map.clientWidth,map.clientHeight)*worldKm(s.lat)/1.1;
  Object.assign(camera,{cx:p.x,cy:p.y,zoom:Math.min(MAX_ZOOM,Math.max(5,desired/camera.base))});
  layoutMap();updateSiteMapCard();
}
function updateSiteMapCard(){
  const card=$('site-map-card'),s=state.sites.find(v=>v.id===state.focused);
  $('focus-site').disabled=!selected();
  card.hidden=!s;
  if(!s)return;
  const situation=SITUATIONS[situationOf(s)];
  card.innerHTML='<div class="site-map-title"><span class="site-map-dot" style="background:'+situation.color+'"></span><strong>'+s.name+'</strong><small>'+s.code+'</small></div><div class="site-map-meta">'+situation.label+' · '+s.area.toFixed(1)+' ha simulated</div><div class="site-map-coords">'+s.lat.toFixed(4)+'° N, '+s.lon.toFixed(4)+'° E · illustrative locator</div><div class="site-map-actions"><button data-map-overview>← Overview</button>'+(s.id===1&&state.month===1?'<button data-map-evidence>View close-up evidence</button>':'')+'</div>';
}
function openEvidence(){const s=selected();if(!s||s.id!==1||state.month!==1)return;$('evidence-slider').value=0;$('evidence-outline').checked=true;updateEvidence();$('site-evidence').showModal();}
function updateEvidence(){const v=Number($('evidence-slider').value);$('evidence-current').style.clipPath='inset(0 0 0 '+v+'%)';$('evidence-boundary').style.clipPath='inset(0 0 0 '+v+'%)';$('evidence-boundary').style.visibility=$('evidence-outline').checked?'visible':'hidden';$('evidence-divider').style.left=v+'%';$('evidence-divider').hidden=v===0||v===100;}
$('evidence-slider').oninput=updateEvidence;$('evidence-outline').onchange=updateEvidence;
$('evidence-before').onclick=()=>{$('evidence-slider').value=100;updateEvidence();};$('evidence-after').onclick=()=>{$('evidence-slider').value=0;updateEvidence();};
$('close-evidence').onclick=()=>$('site-evidence').close();
$('site-map-card').onclick=e=>{if(e.target.closest('[data-map-overview]'))resetMap();if(e.target.closest('[data-map-evidence]'))openEvidence();};
function zoom(factor,x=map.clientWidth/2,y=map.clientHeight/2){
  const scale=Math.max(camera.minZoom,Math.min(MAX_ZOOM,camera.zoom*factor)),u=(x-camera.left)/camera.size,v=(y-camera.top)/camera.size;
  const size=camera.size*scale/camera.zoom;camera.cx=u-(x-map.clientWidth/2)/size;camera.cy=v-(y-map.clientHeight/2)/size;camera.zoom=scale;layoutMap();
}
$('zoomin').onclick=()=>zoom(1.4);$('zoomout').onclick=()=>zoom(1/1.4);$('home').onclick=resetMap;$('focus-site').onclick=()=>{if(selected())focusSite(selected().id);};
map.addEventListener('dblclick',e=>{if(e.target.closest('.map-top,.map-legend,.map-tools,.credit,.site-map-card,[data-site]'))return;e.preventDefault();const r=map.getBoundingClientRect();zoom(1.8,e.clientX-r.left,e.clientY-r.top);});
$('online-imagery').onchange=()=>{scheduleTiles();};
$('map-mode').onchange=e=>{state.mapMode=e.target.value;renderSites();announce('Map visualization: '+e.target.selectedOptions[0].textContent);};
$('layers').onclick=()=>{const open=$('layer-menu').hidden;$('layer-menu').hidden=!open;$('layers').setAttribute('aria-expanded',String(open));};
$('places').onchange=e=>{$('place-labels').style.display=e.target.checked?'':'none';};$('shapes').onchange=e=>{$('polygons').style.display=e.target.checked?'':'none';};
function toggleExpanded(){state.expanded=!state.expanded;refresh();syncExpand();}
function syncExpand(){const btn=$('expand');btn.innerHTML=icon(state.expanded?'collapse':'expand');btn.title=state.expanded?'Restore workspace':'Expand map';btn.setAttribute('aria-label',btn.title);}
$('expand').onclick=toggleExpanded;
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(state.expanded)toggleExpanded();$('layer-menu').hidden=true;$('layers').setAttribute('aria-expanded','false');}});
map.addEventListener('wheel',e=>{if(e.target.closest('.map-top,.map-legend,.map-tools,.credit,.site-map-card'))return;e.preventDefault();const r=map.getBoundingClientRect();zoom(Math.exp(-Math.sign(e.deltaY)*.16),e.clientX-r.left,e.clientY-r.top);},{passive:false});
map.addEventListener('keydown',e=>{
  if(e.target!==map)return;
  const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
  if(directions[e.key]){e.preventDefault();const [x,y]=directions[e.key];camera.cx+=x*55/camera.size;camera.cy+=y*55/camera.size;layoutMap();}
  else if(e.key==='+'||e.key==='='){e.preventDefault();zoom(1.4);}else if(e.key==='-'){e.preventDefault();zoom(1/1.4);}
});
let drag=null,suppressClick=false;
map.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0||e.target.closest('.map-top,.map-legend,.map-tools,.credit,.site-map-card'))return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,cx:camera.cx,cy:camera.cy,moved:false};suppressClick=false;
});
map.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!drag.moved&&Math.hypot(dx,dy)<4)return;
  if(!drag.moved){drag.moved=true;map.setPointerCapture(e.pointerId);map.classList.add('dragging');}
  camera.cx=drag.cx-dx/camera.size;camera.cy=drag.cy-dy/camera.size;layoutMap();
});
function finishDrag(){if(drag){suppressClick=drag.moved;drag=null;}map.classList.remove('dragging');}
window.addEventListener('pointerup',finishDrag);window.addEventListener('pointercancel',finishDrag);
map.addEventListener('click',e=>{if(e.target.closest('.site-map-card,.map-tools,.map-top,.map-legend,.credit'))return;if(suppressClick){suppressClick=false;return;}const item=e.target.closest('[data-site]');if(item){choose(Number(item.dataset.site),true);syncExpand();}if(!e.target.closest('.map-top')){$('layer-menu').hidden=true;$('layers').setAttribute('aria-expanded','false');}});
$('map-credit').innerHTML='<a href="https://cloudless.eox.at/" target="_blank" rel="noopener">Sentinel-2 cloudless</a> · <a href="https://eox.at/" target="_blank" rel="noopener">EOX</a> · Copernicus 2016/17 · <button id="credits" aria-label="Imagery attribution">Credits</button>';
$('credits').onclick=()=>$('attribution').showModal();
$('close-attribution').onclick=()=>$('attribution').close();
function openPanel(view){
  const dialog=$('workspace-dialog'), body=$('workspace-dialog-body');
  const titles={candidates:'Candidate sites',plan:'Inspection plan',reports:'Monitoring report',settings:'Map settings'};
  $('workspace-dialog-title').textContent=titles[view];
  if(view==='settings'){
    body.innerHTML='<p class="tab-intro">Configure visible layers on the packaged satellite mosaic.</p><div class="settings-list"><label><input type="checkbox" id="setting-places" '+($('places').checked?'checked':'')+'> Place labels</label><label><input type="checkbox" id="setting-shapes" '+($('shapes').checked?'checked':'')+'> Simulated site footprints</label></div><button class="primary" id="setting-reset">Reset map extent</button>';
    for(const key of ['places','shapes'])$('setting-'+key).onchange=e=>{$(key).checked=e.target.checked;$(key).dispatchEvent(new Event('change'));};
    $('setting-reset').onclick=()=>{resetMap();dialog.close();};
  }else{
    const items=view==='plan'?state.sites.filter(s=>s.action==='inspect'):state.sites;
    body.innerHTML='<p class="tab-intro">'+MONTHS[state.month]+' · '+items.length+' '+(view==='plan'?'recommended inspections':'candidate sites')+' · '+state.capacity+' available slots. Demonstration data only.</p><div class="table-scroll"><table class="records"><thead><tr><th>Rank</th><th>Candidate</th><th>Score</th><th>Area (ha)</th><th>Recommendation</th></tr></thead><tbody>'+items.map(s=>'<tr><td>'+s.rank+'</td><td><button data-open-site="'+s.id+'">'+s.name+'<small>'+s.town+' · '+s.code+'</small></button></td><td>'+s.prob+'%</td><td>'+s.area.toFixed(1)+'</td><td><span class="row-action '+s.action+'">'+ACTIONS[s.action]+'</span></td></tr>').join('')+'</tbody></table>'+(items.length?'':'<p class="empty">No inspection slots allocated in this cycle.</p>')+'</div>'+(view==='reports'||view==='plan'?'<button class="primary" id="export-report">Export CSV</button>':'');
    body.querySelectorAll('[data-open-site]').forEach(btn=>btn.onclick=()=>{state.query='';$('site-search').value='';applyFilter('all');choose(Number(btn.dataset.openSite));dialog.close();});
    if($('export-report'))$('export-report').onclick=()=>{const csv=[['Data status','Period','Rank','Site','Municipality','Illustrative score (%)','Simulated area (ha)','Recommendation'],...items.map(s=>['Simulated',MONTHS[state.month],s.rank,s.name,s.town,s.prob,s.area,ACTIONS[s.action]])].map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='excavision-'+view+'-'+state.month+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
  }
  dialog.showModal();
}
document.querySelector('.app-nav').onclick=e=>{
  const btn=e.target.closest('[data-view]');if(!btn)return;
  const view=btn.dataset.view;
  if(view==='monitor'){state.expanded=false;refresh();syncExpand();$('map').focus();}
  else if(view==='analysis'){if(!selected()){state.query='';$('site-search').value='';applyFilter('all');choose(state.sites[0].id);}state.expanded=false;refresh();syncExpand();setTab('ai');$('tab-ai').focus({preventScroll:true});if(window.innerWidth<1120)$('detail').scrollIntoView({block:'start',behavior:'smooth'});}
  else if(view==='help')$('help').showModal();
  else openPanel(view);
};
$('close-workspace').onclick=()=>$('workspace-dialog').close();
new ResizeObserver(()=>{layoutMap();}).observe(map);refresh();resetMap();

