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
  const keepExpanded=fromMap&&state.expanded;
  state.selected=id;state.expanded=keepExpanded;
  refresh();
  const s=selected();if(!s)return;
  if(fromMap){const row=$("list").querySelector('.selected');if(row)$("list").scrollTop+=row.getBoundingClientRect().top-$("list").getBoundingClientRect().top-45;}
  focusSite(s.id);syncExpand();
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
const pinPaths={inspect:"M8 12l3 3 6-7",capacity:"M8 8h8M8 16h8M9 8c0 4 6 4 6 8M15 8c0 4-6 4-6 8",evidence:"M9 9a3 3 0 1 1 4 3c-1 1-1 2-1 3m0 3h.01",stale:"M8 12a4 4 0 1 0 4-4m-4 0v4h4m0-2v3l2 1",confounder:"M8 12h8",blocked:"m9 9 6 6m0-6-6 6",wait:"M12 7v5l3 2",defer:"M8 12h8",high:"m8 12 3 3 6-7",low:"M12 7v6m0 3h.01"};
function locatorSvg(key){return '<svg class="locator-svg" viewBox="0 0 36 44" aria-hidden="true"><path class="locator-body" d="M18 2C9 2 3 9 3 18c0 11 15 24 15 24s15-13 15-24C33 9 27 2 18 2Z"/><circle class="locator-core" cx="18" cy="17" r="10.5"/><g transform="translate(6 5)" class="locator-icon"><path d="'+(pinPaths[key]||pinPaths.evidence)+'"/></g></svg>';}
const ACTION_MAP={inspect:{label:"Inspect",color:"#bd433d",symbol:"I"},wait:{label:"Wait / Reassess",color:"#ae791c",symbol:"W"},defer:{label:"Deprioritize",color:"#408365",symbol:"D"}};
const QUALITY_MAP={high:{label:"High quality (q ≥ 0.60)",color:"#388260",symbol:"H"},low:{label:"Low quality (q < 0.60)",color:"#347bb1",symbol:"L"},stale:{label:"Stale · no new evidence",color:"#8357a5",symbol:"S"}};
function mapKey(s){return state.mapMode==="situation"?situationOf(s):state.mapMode==="quality"?(s.stale?"stale":s.quality.toLowerCase()):s.action;}
function mapPalette(){return state.mapMode==="situation"?SITUATIONS:state.mapMode==="quality"?QUALITY_MAP:ACTION_MAP;}
function mapStyle(s){const k=mapKey(s),item=mapPalette()[k];return '--tone:'+item.color;}
function updateMapLegend(sites){
  const palette=mapPalette(),title={situation:"DECISION SITUATIONS",quality:"OBSERVATION QUALITY",action:"RECOMMENDATION"}[state.mapMode];
  $('map-legend').innerHTML='<h3>'+title+'</h3>'+Object.entries(palette).map(([k,v])=>'<div><b class="legend-pin" style="--tone:'+v.color+'">'+locatorSvg(k)+'</b><span>'+v.label+'</span><strong>'+sites.filter(s=>mapKey(s)===k).length+'</strong></div>').join('');
}

/* Leaflet 1.9.4 — local vendor files ensure the map also runs from file://. */
const map=$('map');
const tileLat=(y,z)=>Math.atan(Math.sinh(Math.PI*(1-2*y/2**z)))*180/Math.PI;
const tileLon=(x,z)=>x/2**z*360-180;
const mosaicBounds=L.latLngBounds([tileLat(1968,12),tileLon(3473,12)],[tileLat(1957,12),tileLon(3484,12)]);
const siteBounds=L.latLngBounds(SITE_ROWS.map(row=>[row[2],row[3]]));
const geo=L.map('geo-map',{zoomControl:false,attributionControl:false,zoomSnap:.5,zoomDelta:1,minZoom:9,maxZoom:17,maxBounds:mosaicBounds.pad(.12),maxBoundsViscosity:.85,preferCanvas:false,scrollWheelZoom:true,touchZoom:true,keyboard:true});
L.imageOverlay('assets/davao-satellite.jpg',mosaicBounds,{interactive:false,pane:'tilePane',zIndex:0,className:'context-mosaic'}).addTo(geo);
const eox=L.tileLayer('https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg',{minZoom:9,maxZoom:17,maxNativeZoom:14,noWrap:true,keepBuffer:1,className:'context-tiles'});
const markerGroup=L.layerGroup().addTo(geo),polygonGroup=L.layerGroup().addTo(geo),labelGroup=L.layerGroup().addTo(geo);
L.control.scale({imperial:false,position:'bottomright',maxWidth:90}).addTo(geo);
const cities=[['DAVAO DEL NORTE',125.62,7.712,'province-label'],['Santo Tomas',125.612,7.516],['Kapalong',125.697,7.604],['Tagum City',125.817,7.439],['Asuncion',125.766,7.538],['New Corella',125.823,7.594],['Carmen',125.701,7.362],['Panabo City',125.682,7.302],['Talaingod',125.457,7.602],['San Isidro',125.725,7.756],['Davao Gulf',125.866,7.286,'water-label']];
for(const [name,lon,lat,cls] of cities)L.marker([lat,lon],{interactive:false,keyboard:false,icon:L.divIcon({className:'geo-place '+(cls||'city-label'),html:name,iconSize:[0,0]})}).addTo(labelGroup);
// Operator-provided browser credential. No shared keys or credentials in source.
const basemapSelect=$('basemap-mode'),setup=$('imagery-setup');
const keyName='excavision.maptilerKey';
let highKey='';try{highKey=sessionStorage.getItem(keyName)||'';}catch{}
let high=null,activeTiles=null,tileStatus='offline',tileFailures=0,currentMode='online',requestId=0;
const satelliteUrl=key=>'https://api.maptiler.com/maps/satellite-v4/256/{z}/{x}/{y}.png?key='+encodeURIComponent(key);
function installHigh(key){
  if(high&&geo.hasLayer(high))geo.removeLayer(high);
  highKey=key;high=L.tileLayer(satelliteUrl(key),{tileSize:256,minZoom:9,maxZoom:19,maxNativeZoom:19,noWrap:true,keepBuffer:1,zIndex:2,referrerPolicy:'strict-origin-when-cross-origin'});
  watchLayer(high);
  if(!basemapSelect.querySelector('option[value=high]')){const opt=document.createElement('option');opt.value='high';opt.textContent='High-resolution context';basemapSelect.insertBefore(opt,basemapSelect.querySelector('option[value=configure]'));}
}
function updateImageryHint(){
  const zoom=geo.getZoom()||0,mode=currentMode;
  $('map-zoom-hint').hidden=zoom<13&&!(mode==='high'&&tileStatus==='fallback');
  $('map-zoom-hint').textContent=mode==='offline'?'Offline historical mosaic · enlarged pixels':tileStatus==='loading'?'Loading satellite context · offline mosaic beneath':tileStatus==='fallback'?'Some imagery unavailable · fallback context beneath':mode==='high'?'MapTiler satellite context · capture date and resolution vary':'Historical Sentinel-2 context · ~10 m native resolution';
  $('maptiler-logo').hidden=mode!=='high';const logo=$('maptiler-logo').querySelector('img');if(mode==='high'&&!logo.getAttribute('src'))logo.src='https://api.maptiler.com/resources/logo.svg';
  $('map-credit').innerHTML=(mode==='high'?'© <a href="https://www.maptiler.com/copyright/" target="_blank" rel="noopener">MapTiler</a> · © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a> · ':'')+'<a href="https://cloudless.eox.at/" target="_blank" rel="noopener">EOX / Copernicus 2016–17</a> · <button id="credits">Credits</button>';
}
function watchLayer(layer){
  layer.on('loading',()=>{if(activeTiles===layer){tileFailures=0;tileStatus='loading';updateImageryHint();}});
  layer.on('tileerror',()=>{if(activeTiles===layer){tileFailures++;tileStatus='fallback';updateImageryHint();}});
  layer.on('load',()=>{if(activeTiles===layer){tileStatus=tileFailures?'fallback':'loaded';updateImageryHint();}});
}
watchLayer(eox);
function setBasemap(){
  let mode=basemapSelect.value;
  if(mode==='configure'){basemapSelect.value=currentMode;$('imagery-result').textContent='';$('imagery-key').value='';$('imagery-forget').hidden=!highKey;$('imagery-origin').textContent=location.protocol==='file:'?'For an origin-restricted key, serve the app over localhost or use its deployed HTTPS URL.':'Allowed HTTP origin: '+location.origin;setup.showModal();return;}
  if(activeTiles&&geo.hasLayer(activeTiles))geo.removeLayer(activeTiles);
  if(geo.hasLayer(eox))geo.removeLayer(eox);
  if(mode==='high'&&!high){mode='online';basemapSelect.value=mode;}
  currentMode=mode;activeTiles=mode==='high'?high:mode==='online'?eox:null;
  geo.setMaxZoom(mode==='high'?19:17);tileFailures=0;tileStatus=activeTiles?'loading':'offline';
  // The packaged mosaic always remains beneath. Avoid duplicate online tile usage.
  if(activeTiles)activeTiles.addTo(geo);updateImageryHint();
}
basemapSelect.onchange=setBasemap;
if(highKey){installHigh(highKey);basemapSelect.value='high';}
function setBusy(busy){$('imagery-connect').disabled=busy;$('imagery-key').disabled=busy;$('imagery-forget').disabled=busy;}
function resetSetup(){requestId++;setBusy(false);$('imagery-key').value='';}
setup.addEventListener('close',resetSetup);
$('imagery-cancel').onclick=()=>setup.close();
$('imagery-forget').onclick=()=>{highKey='';try{sessionStorage.removeItem(keyName);}catch{}basemapSelect.value='online';setBasemap();high=null;basemapSelect.querySelector('option[value=high]')?.remove();setup.close();};
$('imagery-form').onsubmit=async e=>{
  e.preventDefault();const key=$('imagery-key').value.trim();if(!key||!/^[a-zA-Z0-9_-]{8,128}$/.test(key)){$('imagery-result').textContent='Enter a valid MapTiler browser API key.';return;}
  const id=++requestId;setBusy(true);$('imagery-result').textContent='Checking imagery access at the selected location…';
  // One normal tile request at the candidate location; never bulk-download.
  const site=selected()||state.sites[0],z=17;
  const x=Math.floor((site.lon+180)/360*2**z),y=Math.floor((1-Math.asinh(Math.tan(site.lat*Math.PI/180))/Math.PI)/2*2**z);
  const url=satelliteUrl(key).replace('{z}',z).replace('{x}',x).replace('{y}',y);
  const ok=await new Promise(resolve=>{const img=new Image();let timer=setTimeout(()=>resolve(false),12000);img.referrerPolicy='strict-origin-when-cross-origin';img.onload=()=>{clearTimeout(timer);resolve(img.naturalWidth>0);};img.onerror=()=>{clearTimeout(timer);resolve(false);};img.src=url;});
  if(id!==requestId||!setup.open)return;
  setBusy(false);
  if(!ok){$('imagery-result').textContent='Unable to load imagery. Check the key, allowed origin, plan quota, and network. Existing map preserved.';return;}
  try{sessionStorage.setItem(keyName,key);}catch{}
  installHigh(key);basemapSelect.value='high';setBasemap();if(state.focused!==null)focusSite(state.focused);setup.close();announce('High-resolution satellite context connected.');
};
function footprintCoordinates(s){
  const pts=[[-1,-.25],[-.55,-.93],[.42,-.8],[1,.07],[.61,.78],[-.32,.92]],angle=s.id*1.7;
  const unitArea=Math.abs(pts.reduce((sum,[x,y],i)=>{const [nx,ny]=pts[(i+1)%pts.length];return sum+x*ny-nx*y;},0)/2)*1.15*.68;
  const radius=Math.sqrt(s.area*10000/unitArea),latRad=s.lat*Math.PI/180;
  return pts.map(([x,y])=>{const dx=radius*(x*1.15*Math.cos(angle)-y*.68*Math.sin(angle)),dy=radius*(x*1.15*Math.sin(angle)+y*.68*Math.cos(angle));return [s.lat+dy/111320,s.lon+dx/(111320*Math.cos(latRad))];});
}
function renderSites(){
  markerGroup.clearLayers();polygonGroup.clearLayers();
  const sites=visible();updateMapLegend(sites);
  for(const s of sites){
    const k=mapKey(s),item=mapPalette()[k],active=s.id===state.selected;
    const ring=footprintCoordinates(s);
    // GeoJSON uses longitude, latitude. These are area-scaled hypothetical footprints, not survey data.
    const coordinates=ring.map(([lat,lon])=>[lon,lat]);coordinates.push(coordinates[0]);
    L.geoJSON({type:'Feature',properties:{id:s.id},geometry:{type:'Polygon',coordinates:[coordinates]}},{style:{color:active?'#ffe58b':item.color,weight:active?3:2,fillColor:item.color,fillOpacity:active?.27:.18,dashArray:k==='stale'||k==='capacity'||k==='evidence'?'5 4':null},onEachFeature:(_,layer)=>{layer.on('click',()=>choose(s.id,true));}}).addTo(polygonGroup);
    const html='<span class="geo-pin" style="--tone:'+item.color+'">'+locatorSvg(k)+'<span class="locator-rank">'+s.rank+'</span><span class="locator-label">'+s.name+' <small>'+s.code+'</small></span></span>';
    const m=L.marker([s.lat,s.lon],{icon:L.divIcon({className:'excavision-marker locator '+k+(active?' active':''),html,iconSize:[40,46],iconAnchor:[20,44]}),title:s.name+' · '+item.label+' · rank '+s.rank,alt:s.name,keyboard:true,riseOnHover:true,zIndexOffset:active?1000:0});
    m.addTo(markerGroup);const el=m.getElement();if(el){el.dataset.site=s.id;el.setAttribute('aria-label',s.code+' '+s.name+', '+item.label+', rank '+s.rank);el.addEventListener('keydown',e=>{if(e.key===' '){e.preventDefault();e.stopPropagation();choose(s.id,true);}});}
    m.on('click',()=>choose(s.id,true));
  }
  updateSiteMapCard();
}
function updateMapScale(){
  const z=geo.getZoom()||0;map.classList.toggle('site-scale',z>=14);
  if(z>=14){if(geo.hasLayer(labelGroup))geo.removeLayer(labelGroup);}else if(!geo.hasLayer(labelGroup))geo.addLayer(labelGroup);
  $('map-foot-label').textContent=z>=14?'Illustrative area-scaled boundaries':'Simulated candidate footprints';
  $('map-view-label').textContent=z>=14?'Site scale · WGS 84':'WGS 84';
  $('zoomin').disabled=z>=geo.getMaxZoom();$('zoomout').disabled=z<=geo.getMinZoom();updateImageryHint();
}
function layoutMap(){geo.invalidateSize({pan:false,debounceMoveend:true});updateMapScale();}
function resetMap(){state.focused=null;geo.invalidateSize({pan:false});geo.fitBounds(siteBounds,{paddingTopLeft:[45,65],paddingBottomRight:[45,43],animate:false,maxZoom:12});updateSiteMapCard();updateMapScale();}
function focusSite(id){const s=state.sites.find(v=>v.id===id);if(!s)return;state.focused=id;geo.invalidateSize({pan:false});geo.setView([s.lat,s.lon],$('basemap-mode').value==='high'?17:16,{animate:false});updateSiteMapCard();updateMapScale();}
function updateSiteMapCard(){
  const card=$('site-map-card'),s=state.sites.find(v=>v.id===state.focused);card.hidden=!s;if(!s)return;
  const situation=SITUATIONS[situationOf(s)];
  card.innerHTML='<div class="site-map-title"><span class="site-map-dot" style="background:'+situation.color+'"></span><strong>'+s.name+'</strong><small>'+s.code+'</small></div><div class="site-map-meta">'+situation.label+' · '+s.area.toFixed(1)+' ha simulated</div><div class="site-map-coords">'+s.lat.toFixed(4)+'° N, '+s.lon.toFixed(4)+'° E · illustrative locator</div>'+(s.id===1&&state.month===1?'<div class="site-map-actions"><button data-map-evidence>View close-up evidence</button></div>':'');
}
function openEvidence(){const s=selected();if(!s||s.id!==1||state.month!==1)return;$('evidence-slider').value=0;$('evidence-outline').checked=true;updateEvidence();$('site-evidence').showModal();}
function updateEvidence(){const v=Number($('evidence-slider').value);$('evidence-current').style.clipPath='inset(0 0 0 '+v+'%)';$('evidence-boundary').style.clipPath='inset(0 0 0 '+v+'%)';$('evidence-boundary').style.visibility=$('evidence-outline').checked?'visible':'hidden';$('evidence-divider').style.left=v+'%';$('evidence-divider').hidden=v===0||v===100;}
$('evidence-slider').oninput=updateEvidence;$('evidence-outline').onchange=updateEvidence;
$('evidence-before').onclick=()=>{$('evidence-slider').value=100;updateEvidence();};$('evidence-after').onclick=()=>{$('evidence-slider').value=0;updateEvidence();};
$('close-evidence').onclick=()=>$('site-evidence').close();

$('site-map-card').onclick=e=>{if(e.target.closest('[data-map-evidence]'))openEvidence();};
$('map-credit').onclick=e=>{if(e.target.closest('#credits'))$('attribution').showModal();};
$('close-attribution').onclick=()=>$('attribution').close();
$('zoomin').onclick=()=>geo.zoomIn();$('zoomout').onclick=()=>geo.zoomOut();$('home').onclick=resetMap;
$('map-mode').onchange=e=>{state.mapMode=e.target.value;renderSites();announce('Map visualization: '+e.target.selectedOptions[0].textContent);};
function toggleExpanded(){state.expanded=!state.expanded;refresh();syncExpand();if(state.focused!==null)focusSite(state.focused);}
function syncExpand(){const btn=$('expand');btn.innerHTML=icon(state.expanded?'collapse':'expand');btn.title=state.expanded?'Restore workspace':'Expand map';btn.setAttribute('aria-label',btn.title);}
$('expand').onclick=toggleExpanded;
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&state.expanded&&!document.querySelector('dialog[open]'))toggleExpanded();});
geo.on('zoomend moveend',()=>{if(geo.getZoom()<14&&state.focused!==null){state.focused=null;updateSiteMapCard();}updateMapScale();});
new ResizeObserver(()=>layoutMap()).observe(map);
geo.fitBounds(siteBounds,{paddingTopLeft:[45,65],paddingBottomRight:[45,43],animate:false,maxZoom:12});setBasemap();refresh();resetMap();
