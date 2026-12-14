// The guided example stays separate until the presenter chooses to open its map.
(()=>{
  const dialog=$('demo');
  const stages=['Compare','Explain','Reassess','Prioritize'];
  let step,slots,month,split;
  const april=allocate(1,5);
  const pandapan=april.find(s=>s.id===1);
  const sagayen=[0,1].map(m=>allocate(m,5).find(s=>s.id===8));
  const pct=n=>Math.round(n*100)+'%';

  function observation(){
    const site=sagayen[month];
    return `<h3>Sagayen · ${MONTHS[month]}</h3>
      ${[['Sentinel-2 optical',site.opt],['Sentinel-1 radar',site.rad]].map(([name,q])=>
        `<div class="reading">${name}<b>${pct(q)}</b><meter min="0" max="1" value="${q}" aria-label="${name} coverage"></meter></div>`).join('')}
      <div class="demo-score">${site.prob}% <span>${site.stale?'Carried from March':'March estimate'}</span></div>
      <p aria-live="polite">${site.stale?'Neither sensor supplies usable evidence. The old score stays visible and gets a stale flag.':'Radar supplies more coverage than optical imagery. The system recommends another observation.'}</p>`;
  }

  function queue(){
    const sites=allocate(1,slots);
    const limit=sites.find(s=>s.waited===3);
    const next=sites.find(s=>s.rank===6);
    return `<h3>April · Balanced costs</h3>
      <div class="demo-rank"><span>Rank</span><span>Candidate</span><span>Action</span></div>
      ${sites.slice(3,8).map(s=>`<div class="demo-rank ${s.action}"><b>${s.rank}</b>${s.name}<strong>${s.reason==='blocked'?'Blocked':ACTIONS[s.action]}</strong></div>`).join('')}
      <p aria-live="polite">${next.name} ${next.action==='inspect'?'receives slot six.':'waits for another cycle.'} ${limit.name} ${limit.action==='inspect'?'receives slot seven after three waits.':'has already waited three cycles and closes without inspection.'}</p>`;
  }

  function options(labels,selected){
    return '<div class="demo-options">'+labels.map((label,i)=>`<button data-option="${i}" aria-pressed="${i===selected}">${label}</button>`).join('')+'</div>';
  }
  function render(){
    const pages=[
      ['Pandapan · Tagum City','What changed along the river?',
       'Drag the divider to compare March and April. Look for a wider patch of exposed ground near the bend.',
       'The proposed system flags a change for review. River sediment can also expose bare soil, so imagery alone cannot confirm quarrying.',
       comparisonMarkup()+'<small>Generated images · illustrative riverbank change</small>'],
      ['Pandapan · April 2024','What drives this score?',
       'Vegetation loss and more exposed soil push the score up. Water variation pulls it down. Longer bars show a stronger influence.',
       'The bars explain the model’s raw score. The simulated probability is shown separately after calibration.',
       `<div class="demo-score">${pandapan.prob}% <span>Simulated probability</span></div>${factorChart(pandapan)}<small>Illustrative TreeSHAP contributions in raw score units</small>`],
      ['Sagayen · Asuncion','What if the sensors miss a month?',
       'Switch between March and April to see how much usable coverage each sensor provides.',
       'A missing observation does not mean the disturbance disappeared. Here the system recommends waiting for another look.',
       '',options(['March','April'],month)],
      ['Davao del Norte · 20 candidates','Who gets the next slot?',
       'Try six slots, then seven. Watch Mankilam and Palma Gil.',
       'Each slot goes to the next site where inspection costs less than the available alternatives.',
       '',options(['5 slots','6 slots','7 slots'],slots-5)]
    ];
    const [site,title,lead,note,graphic,controls='']=pages[step];
    $('demo-steps').innerHTML=stages.map((name,i)=>`<button data-step="${i}" ${step===i?'aria-current="step"':''}>${i+1} · ${name}</button>`).join('');
    $('demo-body').innerHTML=`<div class="demo-copy"><small>${site}</small><h2 id="demo-title" tabindex="-1">${title}</h2><p>${lead}</p>${controls}<p class="demo-note">${note}</p></div><div id="demo-visual">${graphic}</div>`;
    if(step>=2)updateGraphic();
    if(step===0){
      const range=dialog.querySelector('.compare input');
      range.value=split;
      range.oninput=()=>{
        split=range.value;
        range.parentElement.style.setProperty('--split',split+'%');
        range.setAttribute('aria-valuetext',split+'% March, '+(100-split)+'% April');
        range.parentElement.querySelector('.previous').hidden=split<25;
        range.parentElement.querySelector('.current').hidden=split>75;
      };
      range.oninput();
    }
    $('demo-back').disabled=step===0;
    $('demo-next').textContent=step===3?'Open April map · '+slots+' slots →':'Next · '+stages[step+1]+' →';
    $('demo-title').focus({preventScroll:true});
    dialog.scrollTop=0;
  }
  function updateGraphic(){
    $('demo-visual').innerHTML=step===2?observation():queue();
  }
  $('demo-start').onclick=()=>{
    step=0;slots=5;month=0;split=50;
    dialog.showModal();
    render();
  };
  $('demo-exit').onclick=()=>dialog.close();
  $('demo-steps').onclick=e=>{
    if(e.target.dataset.step===undefined)return;
    step=Number(e.target.dataset.step);
    render();
  };
  $('demo-body').onclick=e=>{
    if(e.target.dataset.option===undefined)return;
    const i=Number(e.target.dataset.option);
    if(step===2)month=i;
    else {
      slots=5+i;
      $('demo-next').textContent='Open April map · '+slots+' slots →';
    }
    dialog.querySelectorAll('[data-option]').forEach(btn=>btn.setAttribute('aria-pressed',btn===e.target));
    updateGraphic();
  };
  $('demo-back').onclick=()=>{step--;render();};
  $('demo-next').onclick=()=>{
    if(step<3){step++;render();return;}
    dialog.close();
    $('scenario').value='balanced';
    $('slots').value=slots;
    $('final-cycle').checked=false;
    $('period').value='1';
    $('site-search').value='';
    $('filter').value='all';
    $('map-mode').value='action';
    Object.assign(state,{google:false,month:1,query:'',filter:'all',panel:'queue',panelCollapsed:false,
      expanded:false,focused:null,selected:slots===7?14:6,mapMode:'action',tab:'overview'});
    updatePolicy('demo');
    syncExpand();
    resetMap();
    $('list').querySelector('.selected').scrollIntoView({block:'nearest'});
  };
})();
