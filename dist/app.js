"use strict";
const $ = id => document.getElementById(id);
const icons = {
  play:'<path d="M6 4v16l13-8Z" fill="currentColor"/>',
  adjust:'<path d="M3 7h4m5 0h9M3 17h9m5 0h4"/><circle cx="9.5" cy="7" r="2.5"/><circle cx="14.5" cy="17" r="2.5"/>',
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/>',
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
const narrowScreen=window.matchMedia("(max-width: 760px)");
const compactMap=window.matchMedia("(max-width: 1090px)");
const state={google:false,month:1,capacity:5,scenario:'balanced',finalCycle:false,filter:"all",query:"",mapMode:"action",selected:1,tab:"overview",expanded:false,panel:"queue",panelCollapsed:false,legendCollapsed:compactMap.matches,focused:null,sites:[]};
const selected = () => state.sites.find(s=>s.id===state.selected);
const visible = () => state.sites.filter(s=>(state.filter==="all"||s.action===state.filter)&&(!state.query||[s.name,s.town,s.code].some(v=>v.toLowerCase().includes(state.query))));
const announce = message => {$("announce").textContent=message;};
function refresh() {
  state.sites=allocate(state.month,state.capacity,state.scenario,state.finalCycle);
  // Keep an open analysis on the same track if its recommendation changes.
  if(state.panel==='analysis'&&selected()&&!visible().includes(selected())){
    state.filter='all';
    $('filter').value='all';
  }
  if(!visible().includes(selected()))state.selected=visible()[0]?.id??null;
  const counts=Object.fromEntries(Object.keys(ACTIONS).map(k=>[k,state.sites.filter(s=>s.action===k).length]));
  const blocked=state.sites.filter(s=>s.reason==='blocked').length;
  $('allocation').textContent='Ranked by the benefit of inspecting now';
  $('scenario-text').textContent=MONTHS[state.month]+'  ·  '+SCENARIOS[state.scenario].label+' scenario'+(state.finalCycle?'  ·  Final cycle':'');
  $('scenario-description').textContent={
    balanced:'Use the default trade-off between unnecessary visits and missed disturbances.',
    falseAlarm:'Give more weight to avoiding unnecessary field visits.',
    missed:'Give more weight to avoiding missed disturbances.'
  }[state.scenario];
  $('minus').disabled=state.capacity===0;
  $('plus').disabled=state.capacity===SITE_ROWS.length;
  $('export').disabled=!visible().length;
  const labels={inspect:"Inspect",wait:"Wait / Reassess",defer:"Deprioritize"};
  const subtitles={inspect:counts.inspect+' of '+state.capacity+' slots used',wait:state.finalCycle?'Disabled in final cycle':'Review next cycle',defer:blocked?blocked+' closed at capacity':'No visit this cycle'};
  $("site-total").textContent=state.sites.length;
  $("totals").innerHTML=Object.entries(counts).map(([k,n])=>'<button class="stat-card '+k+'" data-filter="'+k+'" aria-pressed="'+(state.filter===k)+'"><span class="stat-icon">'+icon(k)+'</span><span><span class="stat-label">'+labels[k]+'</span><strong>'+n+'</strong><small>'+subtitles[k]+'</small></span></button>').join('');
  document.querySelector('.stat-card.all').setAttribute('aria-pressed',String(state.filter==='all'));
  $("distribution").innerHTML=Object.entries(counts).filter(([,n])=>n).map(([k,n])=>'<span class="'+k+'" style="flex:'+n+'"></span>').join('');
  $("queue-size").textContent=visible().length;
  $("list").innerHTML=visible().map(s=>'<button class="site-row '+(state.selected===s.id?'selected':'')+'" data-site="'+s.id+'" aria-pressed="'+(state.selected===s.id)+'" aria-label="Rank '+s.rank+', '+s.name+', '+ACTIONS[s.action]+', inspection advantage '+signed(s.advantage)+'"><span class="rank-num '+s.action+'">'+String(s.rank).padStart(2,'0')+'</span><span class="row-name"><b>'+s.name+'</b><small>'+s.town+'</small></span><span class="row-action '+s.action+'">'+(s.reason==='blocked'?'Closed':({inspect:'Inspect',wait:'Wait',defer:'Deprioritize'})[s.action])+'</span>'+icon('chevron')+'</button>').join('')||'<p class="empty">No sites match this search and filter.</p><button id="clear-search">Show all sites</button>';
  if(state.focused!==null&&state.focused!==state.selected){state.focused=null;resetMap();}
  $("workspace").classList.toggle('no-detail',!selected());
  $("workspace").classList.toggle('expanded',state.expanded);
  if(!selected())state.panel="queue";
  syncPanel();renderDetails();renderSites();layoutMap();syncGoogle();
}
function syncPanel(){
  const analysis=state.panel==="analysis"&&!!selected();
  if(!analysis||state.month!==1||state.selected!==1)showPair(false);
  $('queue-panel').hidden=analysis;
  $('detail').hidden=!analysis;
  $('panel-queue').setAttribute('aria-selected',String(!analysis));
  $('panel-analysis').setAttribute('aria-selected',String(analysis));
  $('panel-queue').tabIndex=analysis?-1:0;
  $('panel-analysis').tabIndex=analysis?0:-1;
  $('panel-analysis').disabled=!selected();
  $('context-panel').classList.toggle('panel-collapsed',state.panelCollapsed);
  $('workspace').classList.toggle('panel-minimized',state.panelCollapsed);
  $('panel-toggle').setAttribute('aria-expanded',String(!state.panelCollapsed));
  $('panel-toggle').setAttribute('aria-label',state.panelCollapsed?'Expand panel':'Collapse panel');
  $('panel-toggle').title=state.panelCollapsed?'Expand panel':'Collapse panel';
}
function switchPanel(panel){
  if(panel==='analysis'&&!selected())return;
  state.panel=panel;state.panelCollapsed=false;syncPanel();layoutMap();
  if(panel==='queue'){
    resetMap();
    $('list').querySelector('.selected')?.scrollIntoView({block:'nearest'});
  }else focusSite(state.selected);
}
function choose(id,fromMap=false){
  state.selected=id;state.panel='analysis';state.panelCollapsed=false;state.tab='overview';
  refresh();const s=selected();if(!s)return;
  focusSite(s.id,!fromMap&&!state.expanded&&!state.google);syncExpand();$('tab-body').scrollTop=0;
  if(narrowScreen.matches&&!state.expanded&&!fromMap)$(state.google?'google-toggle':s.id===1&&state.month===1?'map':'context-panel').scrollIntoView({block:'start',behavior:'instant'});
  announce(s.name+', rank '+s.rank+', '+ACTIONS[s.action]);
}
function actionBox(s){
  return '<div class="action-box '+s.action+'">'+icon(s.action)+'<div><small>Recommended action</small><strong>'+ACTIONS[s.action].toUpperCase()+'</strong></div></div>';
}
function comparisonMarkup(){return '<div class="compare" style="--split:50%"><img src="assets/previous.jpg" alt="Illustrative previous riverbend"><img class="compare-current" src="assets/current.jpg" alt="Illustrative current riverbend with exposed soil"><span class="compare-date previous">MAR 2024</span><span class="compare-date current">APR 2024</span><div class="compare-handle" aria-hidden="true"><span>‹ ›</span></div><input type="range" min="0" max="100" value="50" aria-label="Before and after imagery comparison"></div>';}
function overview(s){
  const isPair=s.id===1&&state.month===1;
  const heading={inspect:'Why inspect now?',wait:'Why wait?',defer:'Why deprioritize?'};
  const reason='<div class="decision-note"><strong>'+heading[s.action]+'</strong><p>'+decisionReason(s)+'</p></div>';
  const metrics='<div class="metrics"><div><div class="metric-title">'+icon('probability')+(s.stale?'Carried-forward score':'Simulated probability')+'</div><div class="metric-value">'+s.prob+'<span>%</span></div><div class="prob-line"><b style="width:'+s.prob+'%"></b></div></div><div><div class="metric-title">'+icon('area')+'Estimated area</div><div class="metric-value">'+s.area.toFixed(1)+' <span>ha</span></div></div></div>';
  const closeup=isPair?'<button class="open-pair" data-evidence>Compare images with boundary ↗</button>':'';
  return reason+metrics+closeup+evidencePanel(s);
}
function evidencePanel(s){
  return '<section class="evidence-panel"><div class="evidence-title"><strong>Observation quality</strong><span class="quality '+s.quality.toLowerCase()+'">'+(s.stale?'Stale':s.quality)+' · '+Number((s.q*100).toFixed(1))+'%'+'</span></div><div class="sensor-grid">'+[['Sentinel-2 optical',s.opt],['Sentinel-1 radar',s.rad]].map(([label,v])=>'<div><span>'+label+'</span><b>'+Math.round(v*100)+'%</b><div class="sensor-track"><span style="width:'+v*100+'%"></span></div></div>').join('')+'</div><div class="evidence-context"><span>Simulated observation</span><strong>'+s.context+'</strong>'+(s.stale?'<p>Prior March score carried forward; observation age: one cycle.</p>':'')+'<p>Previous waits · '+s.waited+'/3 · '+(s.waitEligible?'Reassessment eligible':state.finalCycle?'Final cycle':'Waiting limit reached')+'</p></div></section>';
}
function decisionReason(s){
  if(s.reason==='blocked')return (state.finalCycle?'The final cycle disables waiting.':'The three-wait limit has been reached.')+' No slot was available despite a positive advantage. This track closes without inspection.';
  if(s.reason==='capacityDefer')return 'No inspection slot allocated; deprioritization is the lowest-cost feasible alternative.';
  if(s.stale&&s.action==='wait')return 'Neither sensor provided usable data. The score comes from March. Reassess when comparable evidence becomes available.';
  if(s.reason==='allocated')return 'Inspecting now has the lowest expected cost. '+s.name+' ranks #'+s.rank+' and receives an inspection slot.';
  if(s.reason==='capacity')return 'Inspection would help, but the available slots go to higher-ranked sites. Reassess next cycle or increase capacity to '+s.rank+' slots.';
  if(s.reason==='evidence')return 'Waiting for another observation costs less than visiting now or closing this case.';
  return 'Closing this case has the lowest estimated cost. No inspection is scheduled.';
}
function factorChart(s){
  const names=['Vegetation loss','Increased exposed soil','Radar surface changes','Persistent land changes','Terrain slope','Water variation'];
  const vals=s.prob>=70?[.18,.14,.08,.11,-.04,-.06]:s.prob>=45?[.08,.07,-.06,.03,-.04,-.05]:[-.12,.04,-.06,-.10,-.03,.02];
  const factor=s.prob/92;
  const lines=vals.map((v,i)=>{const n=round2(v*factor),w=Math.abs(n)/.18*47;return '<div class="shap-row"><span>'+names[i]+'</span><div class="shap-bar"><b style="'+(n>=0?'left':'right')+':50%;width:'+w+'%;background:'+(n>=0?'#c45b4b':'#5182ad')+'"></b></div><span>'+(n>0?'+':'−')+Math.abs(n).toFixed(2)+'</span></div>';}).join('');
  return '<div class="chart-key"><span><b style="background:#5182ad"></b>Decreases score</span><span><b style="background:#c45b4b"></b>Increases score</span></div>'+lines;
}
function explanation(s){
  if(s.stale)return '<h3>Stale evidence</h3><p class="tab-intro">No new usable observations are available in this simulated cycle. The prior score is carried forward; no current-cycle feature attribution is generated.</p>'+evidencePanel(s);
  const description=s.prob>=70?'In this simulated explanation, vegetation loss, exposed soil and persistent surface changes increase the illustrative disturbance score.':s.prob>=45?'Vegetation loss and exposed soil raise the illustrative score. Radar and water variation temper the evidence for a persistent disturbance.':'Limited vegetation loss and weak persistence lower the illustrative score. The surface changes provide little evidence for a quarrying disturbance.';
  return '<h3>What influences the score?</h3><p class="tab-intro">Longer bars have more influence. This example shows how TreeSHAP would explain the model before calibration.</p>'+factorChart(s)+'<p class="explanation">'+description+'</p><p class="caption">Simulated calibrated probability: <b>'+s.prob+'%</b>. The bars show changes in raw score units, independently of probability calibration.</p>';
}
const signed=n=>(n>0?'+':'')+n.toFixed(4);
function trace(s){
  const {label,fp,fn}=SCENARIOS[state.scenario];
  const {visit,delay,review}=BASE_COST;
  const max=Math.max(...Object.values(s.cost));
  const bars=['inspect','wait','defer'].map(key=>{
    const value=s.cost[key];
    return '<div class="cost-row"><div><span>'+ACTIONS[key]+'</span><b>'+
      (value===null?'Disabled':value.toFixed(4))+'</b></div>'+
      (value===null?'':'<div class="cost-track"><span class="'+key+'" style="width:'+100*value/max+'%"></span></div>')+'</div>';
  }).join('');
  const rows=[
    ['Simulated probability',s.prob+'%'],
    ['Optical / radar',Math.round(s.opt*100)+'% / '+Math.round(s.rad*100)+'%'],
    ['Mean quality',s.quality+' · '+s.q.toFixed(3)],
    ['Evidence age',s.stale?'1 cycle · carried':'Current cycle'],
    ['Prior waits',s.waited+' / 3'],
    ['Waiting',s.waitEligible?'Eligible':state.finalCycle?'Final cycle':'Limit reached'],
    ['Rank / available slots','#'+s.rank+' / '+state.capacity]
  ];
  return '<h3>'+label+' · simulated costs</h3><p class="tab-intro">Lower normalized cost is better. Only positive advantages compete for slots.</p>'+
    '<div class="cost-chart">'+bars+'</div><div class="advantage"><strong>Inspection advantage Δ</strong><b>'+signed(s.advantage)+'</b><small>'+
    ACTIONS[s.alternative]+' − Inspect = '+s.cost[s.alternative].toFixed(4)+' − '+s.cost.inspect.toFixed(4)+'</small></div>'+
    '<p class="explanation">'+decisionReason(s)+'</p>'+
    '<details class="assumptions"><summary>How costs are calculated</summary>'+
    '<p>Illustrative inputs only. We use p = '+s.prob/100+' and average the two sensor coverages. High quality starts at 0.60.</p>'+
    '<p>Inspect = '+visit+' + (1 − p) × '+fp+'<br>Deprioritize = p × '+fn+'</p>'+
    (s.waitEligible?'<p>Wait = p × '+delay+' + '+review+' + '+s.future.toFixed(4)+'</p>'+
    '<p>The last term averages the cheaper of inspection and deprioritization at two equally likely hypothetical next scores ('+s.next.join(' and ')+'). These examples use the '+['lower','middle','upper'][s.tier]+' probability third and '+s.quality.toLowerCase()+' quality. They are not fitted forecasts.</p>':'<p>Waiting is excluded from this calculation.</p>')+
    '<p>Ties in advantage use ascending site ID. Filtering preserves the full allocation.</p></details>'+
    '<dl class="trace-list">'+rows.map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>'+actionBox(s);
}
function renderDetails(){
  const s=selected();if(!s)return;
  $("site-header").innerHTML='<div class="site-id-row"><span class="site-id">SITE '+s.code+'</span><span class="rank-label">Priority <b>#'+s.rank+'</b> / '+state.sites.length+'</span></div><div class="site-heading-row"><h2>'+s.name+'</h2><span class="site-recommendation '+s.action+'" aria-label="Recommended action: '+ACTIONS[s.action]+'">'+icon(s.action)+ACTIONS[s.action]+'</span></div><div class="site-location">'+icon('pin')+s.town+', Davao del Norte</div>';
  document.querySelectorAll('[data-tab]').forEach(el=>{el.setAttribute('aria-selected',String(el.dataset.tab===state.tab));el.setAttribute('aria-controls','tab-body');el.tabIndex=el.dataset.tab===state.tab?0:-1;});
  $("tab-body").setAttribute('aria-labelledby','tab-'+state.tab);
  $("tab-body").innerHTML=({overview,ai:explanation,trace})[state.tab](s);
  const evidenceButton=$("tab-body").querySelector('[data-evidence]');if(evidenceButton)evidenceButton.onclick=openEvidence;
}
function setTab(tab){state.tab=tab;renderDetails();$("tab-body").scrollTop=0;}
$('list').addEventListener('click',e=>{if(e.target.id==='clear-search'){
    state.query=$('site-search').value='';
    applyFilter('all');
    $('site-search').focus();
    return;
  }
  const item=e.target.closest('[data-site]');if(item)choose(Number(item.dataset.site));});
function applyFilter(value){state.filter=value;state.panel='queue';state.panelCollapsed=false;state.expanded=false;$('filter').value=value;refresh();syncExpand();$('list').scrollTop=0;}
$('filter').onchange=e=>{applyFilter(e.target.value);resetMap();};
document.querySelector('.monitor-stats').onclick=e=>{const item=e.target.closest('[data-filter]');if(!item)return;
  state.query=$('site-search').value='';
  applyFilter(state.filter===item.dataset.filter?'all':item.dataset.filter);
  resetMap();
  document.querySelector('.stat-card[aria-pressed=true]').focus({preventScroll:true});
  if(narrowScreen.matches)$('context-panel').scrollIntoView({block:'nearest'});};
$('site-search').oninput=e=>{state.query=e.target.value.trim().toLowerCase();refresh();$('list').scrollTop=0;};
for(const [key,item] of Object.entries(SCENARIOS))$('scenario').add(new Option(item.label,key));
for(let n=0;n<=SITE_ROWS.length;n++)$('slots').add(new Option(n,n,n===state.capacity,n===state.capacity));
$('settings').onclick=()=>$('options').showModal();
for(const [id,change] of [['minus',-1],['plus',1]]){
  $(id).onclick=()=>{ $('slots').value=state.capacity+change; updatePolicy(); };
}
function updatePolicy(source){
  const previous=state.sites;
  const adjusting=source!=='demo'&&state.capacity!==Number($('slots').value)&&state.scenario===$('scenario').value&&state.finalCycle===$('final-cycle').checked;
  state.capacity=Number($('slots').value);
  state.scenario=$('scenario').value;
  state.finalCycle=$('final-cycle').checked;
  refresh();
  const changes=adjusting?state.sites.filter(site=>previous.find(old=>old.id===site.id)?.action!==site.action):[];
  const change=changes[0];
  let feedback='';
  if(adjusting){
    if(!change)feedback='No change in recommendations';
    else if(changes.length>1)feedback=changes.length+' sites changed recommendation';
    else feedback=change.name+(change.action==='inspect'?' now gets a slot':change.reason==='blocked'?' closes without a slot':change.action==='wait'?' will wait for reassessment':' leaves the inspection list');
    $('scenario-text').textContent+=' · '+feedback;
  }
  if(state.panel==='queue'){
    const row=change&&$('list').querySelector('[data-site="'+change.id+'"]');
    if(row){
      row.classList.add('changed');
      const list=$('list');
      list.scrollTop+=row.getBoundingClientRect().top-list.getBoundingClientRect().top-list.clientHeight/2+row.clientHeight/2;
    }else $('list').scrollTop=0;
  }
  announce(feedback+' '+state.capacity+' slots. '+state.sites.filter(s=>s.action==='inspect').length+' sites to inspect.'+(state.finalCycle?'. Waiting disabled.':''));
}
for(const id of ['scenario','slots','final-cycle'])$(id).onchange=updatePolicy;
$('export').onclick=()=>{
  const rows=[['Mode','Period','Scenario','Slots','Final cycle','ID','Site','Municipality','Rank','Score (%)','Optical','Radar','Quality','Stale','Prior waits','Wait eligible','Inspect cost','Wait cost','Deprioritize cost','Advantage','Action','Reason'],
    ...visible().map(s=>['Simulation',MONTHS[state.month],SCENARIOS[state.scenario].label,state.capacity,state.finalCycle,s.code,s.name,s.town,s.rank,s.prob,s.opt,s.rad,s.q,s.stale,s.waited,s.waitEligible,s.cost.inspect,s.cost.wait,s.cost.defer,s.advantage,ACTIONS[s.action],s.reason])];
  const csv=rows.map(row=>row.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\r\n');
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  link.download='excavision-demo-'+MONTHS[state.month].replace(' ','-')+'-'+state.scenario+'-'+state.capacity+(state.finalCycle?'-final':'')+'.csv';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
};
$('period').onchange=e=>{state.month=Number(e.target.value);refresh();if(state.panel==='analysis')focusSite(state.selected);announce('Showing '+MONTHS[state.month]+' illustrative data.');};
$('panel-queue').onclick=()=>switchPanel('queue');
$('panel-analysis').onclick=()=>switchPanel('analysis');
$('panel-toggle').onclick=()=>{state.panelCollapsed=!state.panelCollapsed;syncPanel();layoutMap();};
document.querySelector('.context-switch').onkeydown=e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const next=e.key==='Home'?'queue':e.key==='End'?'analysis':state.panel==='queue'?'analysis':'queue';if(next==='analysis'&&!selected())return;switchPanel(next);$('panel-'+next).focus();};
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
  const palette=mapPalette(),title={situation:"Decision reasons",quality:"Observation quality",action:"Recommended action"}[state.mapMode];
  $('map-legend').innerHTML='<button class="legend-toggle" aria-expanded="'+!state.legendCollapsed+'" aria-controls="legend-items"><span>'+title+'</span>'+icon('chevron')+'</button><div id="legend-items" '+(state.legendCollapsed?'hidden':'')+'>'+Object.entries(palette).map(([k,v])=>'<div class="legend-row"><b class="legend-pin" style="--tone:'+v.color+'">'+locatorSvg(k)+'</b><span>'+v.label+'</span><strong>'+sites.filter(s=>mapKey(s)===k).length+'</strong></div>').join('')+'</div>';
}

/* Leaflet 1.9.4 — local vendor files ensure the map also runs from file://. */
const map=$('map');
const tileLat=(y,z)=>Math.atan(Math.sinh(Math.PI*(1-2*y/2**z)))*180/Math.PI;
const tileLon=(x,z)=>x/2**z*360-180;
const mosaicBounds=L.latLngBounds([tileLat(1968,12),tileLon(3473,12)],[tileLat(1957,12),tileLon(3484,12)]);
const siteBounds=L.latLngBounds(SITE_ROWS.map(row=>[row[2],row[3]]));
const geo=L.map('geo-map',{zoomControl:false,attributionControl:false,zoomSnap:.1,zoomDelta:1,minZoom:9,maxZoom:20,maxBounds:mosaicBounds.pad(.12),maxBoundsViscosity:.85,preferCanvas:false,scrollWheelZoom:true,touchZoom:true,keyboard:true});
L.imageOverlay('assets/davao-satellite.jpg',mosaicBounds,{interactive:false,pane:'tilePane',zIndex:0,className:'context-mosaic'}).addTo(geo);
const eox=L.tileLayer('https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg',{minZoom:9,maxZoom:20,maxNativeZoom:14,noWrap:true,keepBuffer:1,className:'context-tiles'});
// The 2016 EOxCloudless extract uses the same XYZ grid as the regional mosaic.
// Only use local files within the bundled candidate neighborhoods.
const cacheKey=({x,y,z})=>z+'-'+x+'-'+y;
const localURL=coords=>'assets/context/'+cacheKey(coords)+'.jpg';
const closeups=L.tileLayer('',{minZoom:14,maxNativeZoom:14,maxZoom:20,noWrap:true,className:'context-tiles'});
closeups.getTileUrl=coords=>STREETS[cacheKey(coords)]?localURL(coords):L.Util.emptyImageUrl;
eox.getTileUrl=function(coords){
  return coords.z===14&&STREETS[cacheKey(coords)]?localURL(coords):L.TileLayer.prototype.getTileUrl.call(this,coords);
};
const markerGroup=L.layerGroup().addTo(geo),polygonGroup=L.layerGroup().addTo(geo),labelGroup=L.layerGroup().addTo(geo);
L.control.scale({imperial:false,position:'bottomright',maxWidth:90}).addTo(geo);
const cities=[['DAVAO DEL NORTE',125.62,7.712,'province-label'],['Santo Tomas',125.612,7.516],['Kapalong',125.697,7.604],['Tagum City',125.817,7.439],['Asuncion',125.766,7.538],['New Corella',125.823,7.594],['Carmen',125.701,7.362],['Panabo City',125.682,7.302],['Talaingod',125.457,7.602],['San Isidro',125.725,7.756],['Davao Gulf',125.866,7.286,'water-label']];
for(const [name,lon,lat,cls] of cities)L.marker([lat,lon],{interactive:false,keyboard:false,icon:L.divIcon({className:'geo-place '+(cls||'city-label'),html:name,iconSize:[0,0]})}).addTo(labelGroup);
// Historical satellite context; the packaged mosaic remains available offline.
const basemapSelect=$('basemap-mode');
let activeTiles=null,tileStatus='offline',tileFailures=0;
function updateImageryHint(){
  const zoom=geo.getZoom()||0,mode=basemapSelect.value;
  $('zoom-level').textContent='Z'+Number(zoom.toFixed(1));
  const center=geo.project(geo.getCenter(),14).divideBy(256).floor();
  const detailed=!!STREETS['14-'+center.x+'-'+center.y];
  const hasVector=mode==='hybrid'||mode==='streets';
  const status=zoom>=13.5&&detailed?'Local street detail':'Regional roads only';
  $('map-view-label').textContent=mode==='streets'?status:tileStatus==='fallback'||mode==='offline'?'Offline imagery · 2016–17':'Historical imagery · 2016–17';
  $('map-zoom-hint').hidden=zoom<13;
  if(map.classList.contains('comparing')){$('map-view-label').textContent='March → April 2024';return;}
  if(mode==='streets'){$('map-zoom-hint').hidden=true;return;}
  const enlarged=zoom>(detailed||tileStatus==='loaded'?14:12);
  $('map-zoom-hint').textContent=(hasVector?status+' · ':'')+(enlarged?'Satellite pixels enlarged':'Historical satellite context');
}
eox.on('loading',()=>{if(activeTiles===eox){tileFailures=0;tileStatus='loading';updateImageryHint();}});
eox.on('tileerror',()=>{if(activeTiles===eox){tileFailures++;tileStatus='fallback';updateImageryHint();}});
eox.on('load',()=>{if(activeTiles===eox){tileStatus=tileFailures?'fallback':'loaded';updateImageryHint();}});
function setBasemap(){
  if(geo.hasLayer(eox))geo.removeLayer(eox);
  if(geo.hasLayer(closeups))geo.removeLayer(closeups);
  const mode=basemapSelect.value;
  map.classList.toggle('street-view',mode==='streets');
  if(geo.hasLayer(streetLayer))geo.removeLayer(streetLayer);
  activeTiles=mode==='online'||mode==='hybrid'?eox:null;
  tileFailures=0;tileStatus=activeTiles?'loading':'offline';
  if(activeTiles)activeTiles.addTo(geo);
  else if(mode==='offline')closeups.addTo(geo);
  if(mode==='hybrid'||mode==='streets')streetLayer.addTo(geo);
  updateImageryHint();
}
basemapSelect.onchange=setBasemap;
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
    const m=L.marker([s.lat,s.lon],{icon:L.divIcon({className:'excavision-marker locator '+k+(active?' active':''),html,iconSize:[28,28],iconAnchor:[14,14]}),title:s.name+' · '+item.label+' · rank '+s.rank,alt:s.name,keyboard:true,riseOnHover:true,zIndexOffset:active?1000:0});
    m.addTo(markerGroup);const el=m.getElement();if(el){el.dataset.site=s.id;el.setAttribute('aria-label',s.code+' '+s.name+', '+item.label+', rank '+s.rank);el.addEventListener('keydown',e=>{if(e.key===' '){e.preventDefault();e.stopPropagation();choose(s.id,true);}});}
    m.on('click',()=>choose(s.id,true));
  }
  updateSiteMapCard();
}
function updateMapScale(){
  const z=geo.getZoom()||0;map.classList.toggle('site-scale',z>=14);
  if(z>=14){if(geo.hasLayer(labelGroup))geo.removeLayer(labelGroup);}else if(!geo.hasLayer(labelGroup))geo.addLayer(labelGroup);
  $('map-foot-label').textContent=z>=14?'Illustrative site boundary':'Simulated sites · numbers show rank';
  updateImageryHint();
  if(map.classList.contains('comparing')){
    $('map-foot-label').textContent='Generated example · not satellite evidence';
    $('map-view-label').textContent='March → April 2024';
  }
  $('zoomin').disabled=z>=geo.getMaxZoom();$('zoomout').disabled=z<=geo.getMinZoom();
}
function layoutMap(){geo.invalidateSize({pan:false,debounceMoveend:true});updateMapScale();}
function resetMap(){state.focused=null;showPair(false);geo.invalidateSize({pan:false});geo.fitBounds(siteBounds,{paddingTopLeft:[45,compactMap.matches?66:50],paddingBottomRight:[45,compactMap.matches?57:32],animate:false,maxZoom:12});updateSiteMapCard();updateMapScale();}
function focusSite(id,compare=false){
  const s=state.sites.find(v=>v.id===id);
  if(!s)return;
  geo.invalidateSize({pan:false});
  geo.setView([s.lat,s.lon],Math.max(14,geo.getZoom()),{animate:false});
  state.focused=id;
  updateSiteMapCard();
  updateMapScale();
  showPair(compare&&id===1&&state.month===1);
}
function showPair(open){
  const stage=$('comparison-stage');
  const available=state.focused===1&&state.month===1&&state.panel==='analysis';
  const showing=available&&open;
  $('image-toggle').hidden=!available;
  $('image-toggle').textContent=showing?'View map':'Compare images';
  $('map-title').textContent=showing?'Pandapan':'Candidate map';
  document.querySelector('.map-context').textContent=showing?'Drag the divider to compare':state.focused?'':'Select a numbered site to review it';
  stage.hidden=!showing;
  map.classList.toggle('comparing',showing);
  map.setAttribute('aria-label',showing?'Generated image comparison':'Satellite map. Use arrow keys to pan and plus or minus to zoom.');
  if(showing){
    stage.innerHTML=comparisonMarkup();
    const slider=stage.querySelector('input');
    slider.oninput=()=>{
      const v=Number(slider.value);
      slider.parentElement.style.setProperty('--split',v+'%');
      slider.setAttribute('aria-valuetext',v+'% March, '+(100-v)+'% April');
      stage.querySelector('.previous').hidden=v<22;
      stage.querySelector('.current').hidden=v>78;
    };
    slider.oninput();
  }
  updateMapScale();
}
$('image-toggle').onclick=()=>showPair($('comparison-stage').hidden);
// Keep Google's interactive embed separate from the simulated Leaflet overlays.
// Reuse the frame during ordinary refreshes so manual panning and zoom survive.
function syncGoogle(recenter=false){
  const site=selected();
  const stage=$('google-stage');
  const picker=$('google-site');
  const toggle=$('google-toggle');
  if(!site)state.google=false;
  const active=state.google;
  map.closest('.map-panel').classList.toggle('google-active',active);
  stage.hidden=picker.hidden=document.querySelector('.google-foot').hidden=!active;
  toggle.disabled=!site;
  toggle.textContent=active?'Back to map':'Google Satellite';
  toggle.title=active?'Return to the candidate markers and boundaries':'View the selected site in Google satellite imagery online';
  toggle.setAttribute('aria-pressed',String(active));
  if(!active){
    stage.replaceChildren();
    return;
  }
  picker.replaceChildren(...visible().map(s=>new Option('#'+s.rank+' · '+s.name,s.id)));
  picker.value=String(site.id);
  if(!navigator.onLine){
    const notice=document.createElement('p');
    notice.textContent='Google Satellite needs an internet connection. Choose Back to map for the offline layers.';
    stage.replaceChildren(notice);
    return;
  }
  if(!recenter&&stage.querySelector('iframe')?.dataset.site===String(site.id))return;
  const frame=document.createElement('iframe');
  frame.title='Google satellite imagery near '+site.name+', '+site.town;
  frame.dataset.site=site.id;
  frame.referrerPolicy='strict-origin-when-cross-origin';
  frame.allowFullscreen=true;
  const params=new URLSearchParams({hl:'en',ll:site.lat+','+site.lon,t:'k',z:'18',output:'embed'});
  frame.src='https://www.google.com/maps?'+params;
  stage.replaceChildren(frame);
  announce('Google Satellite centered on the simulated '+site.name+' location.');
}
function setGoogle(active){
  state.google=active;
  if(active)showPair(false);
  syncGoogle();
  if(!active&&selected())focusSite(state.selected);
  $('google-toggle').focus({preventScroll:true});
}
$('google-toggle').onclick=()=>setGoogle(!state.google);
$('google-site').onchange=e=>choose(Number(e.target.value),true);
$('google-recenter').onclick=()=>syncGoogle(true);
window.addEventListener('offline',()=>{if(state.google)syncGoogle();});
window.addEventListener('online',()=>{if(state.google)syncGoogle(true);});
function updateSiteMapCard(){
  const card=$('site-map-card'),s=state.sites.find(v=>v.id===state.focused);card.hidden=!s;map.classList.toggle('focused',!!s);if(!s)return;
  const situation=SITUATIONS[situationOf(s)];
  card.innerHTML='<div class="site-map-title"><span class="site-map-dot" style="background:'+situation.color+'"></span><strong>'+s.name+'</strong><small>'+s.code+'</small></div><div class="site-map-meta">'+situation.label+' · '+s.area.toFixed(1)+' ha simulated</div><div class="site-map-coords">'+s.lat.toFixed(4)+'° N, '+s.lon.toFixed(4)+'° E · illustrative locator</div>'+'<div class="site-map-actions"><button data-boundary>Zoom to boundary</button><button data-return>All sites</button></div><button class="google-link" data-google>Google Satellite · zoom in</button>';
}
function openEvidence(){const s=selected();if(!s||s.id!==1||state.month!==1)return;$('evidence-slider').value=50;$('evidence-outline').checked=true;updateEvidence();$('site-evidence').showModal();}
function updateEvidence(){const v=Number($('evidence-slider').value);$('evidence-current').style.clipPath='inset(0 0 0 '+v+'%)';$('evidence-boundary').style.clipPath='inset(0 0 0 '+v+'%)';$('evidence-boundary').style.visibility=$('evidence-outline').checked?'visible':'hidden';$('evidence-divider').style.left=v+'%';$('evidence-divider').hidden=v===0||v===100;}
$('evidence-slider').oninput=updateEvidence;$('evidence-outline').onchange=updateEvidence;
$('evidence-before').onclick=()=>{$('evidence-slider').value=100;updateEvidence();};$('evidence-after').onclick=()=>{$('evidence-slider').value=0;updateEvidence();};
$('close-evidence').onclick=()=>$('site-evidence').close();

$('site-map-card').onclick=e=>{if(e.target.closest('[data-google]'))setGoogle(true);
  if(e.target.closest('[data-boundary]')){
    geo.fitBounds(footprintCoordinates(selected()),{paddingTopLeft:[52,compactMap.matches?150:85],paddingBottomRight:[52,70],maxZoom:18,animate:false});
  }if(e.target.closest('[data-return]'))switchPanel('queue');};
$('map-credit').onclick=e=>{if(e.target.closest('#credits'))$('attribution').showModal();};
$('close-attribution').onclick=()=>$('attribution').close();
$('zoomin').onclick=()=>geo.zoomIn();$('zoomout').onclick=()=>geo.zoomOut();$('home').onclick=resetMap;
$('map-legend').onclick=e=>{if(!e.target.closest('.legend-toggle'))return;state.legendCollapsed=!state.legendCollapsed;updateMapLegend(visible());$('map-legend').querySelector('.legend-toggle').focus();};
$('map-mode').onchange=e=>{state.mapMode=e.target.value;renderSites();announce('Map visualization: '+e.target.selectedOptions[0].textContent);};
function syncExpand(){
  const btn=$('expand');
  btn.title=state.expanded?'Exit full screen':'Full screen';
  btn.innerHTML=icon(state.expanded?'collapse':'expand')+'<span>'+btn.title+'</span>';
  btn.setAttribute('aria-label',btn.title);
  btn.setAttribute('aria-pressed',String(state.expanded));
}
function setExpanded(value){
  const overview=geo.getZoom()<12&&!state.focused;
  for(const node of document.querySelectorAll('.topbar,.page-heading,.monitor-stats,footer'))node.inert=value;
  state.expanded=value;
  $('workspace').classList.toggle('expanded',value);
  document.body.classList.toggle('map-full',value);
  syncExpand();
  layoutMap();
  if(overview)resetMap();
  $('expand').focus({preventScroll:true});
}
function toggleExpanded(){
  if(state.expanded){
    if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
    setExpanded(false);
  }else{
    setExpanded(true);
    // A fixed viewport still fills embedded browsers that disallow native fullscreen.
    document.documentElement.requestFullscreen?.().catch(()=>{});
  }
}
syncExpand();
$('expand').onclick=toggleExpanded;
document.addEventListener('fullscreenchange',()=>{
  if(!document.fullscreenElement&&state.expanded)setExpanded(false);
  else if(state.expanded&&geo.getZoom()<12&&!state.focused)resetMap();
});
document.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]')||e.target.matches('input,select,textarea')||e.ctrlKey||e.altKey||e.metaKey)return;
  if(!e.repeat&&((e.key==='Escape'&&state.expanded)||e.key.toLowerCase()==='f'))toggleExpanded();
});
geo.on('zoomend moveend',()=>{if(state.focused!==null&&(geo.getZoom()<12||!geo.getBounds().contains([selected().lat,selected().lon]))){state.focused=null;updateSiteMapCard();showPair(false);}updateMapScale();});
compactMap.addEventListener('change',()=>{
  state.legendCollapsed=compactMap.matches;
  updateMapLegend(visible());
  if(state.focused===null)resetMap();
});
new ResizeObserver(()=>layoutMap()).observe(map);
geo.fitBounds(siteBounds,{paddingTopLeft:[45,compactMap.matches?66:50],paddingBottomRight:[45,compactMap.matches?57:32],animate:false,maxZoom:12});setBasemap();refresh();resetMap();
