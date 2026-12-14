// Scripted monthly snapshots. Costs are normalized illustrative values.
const SITE_ROWS = [
  // Locality, municipality, latitude, longitude, hectares, probability, optical/radar coverage, costs (inspect, wait, deprioritize).
  ["Pandapan","Tagum City",7.484,125.862,2.8,92,.94,.90,.22,.81,.94],
  ["Manay","Panabo City",7.347,125.599,2.3,87,.85,.91,.25,.74,.87],
  ["Mabantao","Kapalong",7.621,125.687,2.1,89,.88,.82,.24,.66,.89],
  ["Tibal-og","Santo Tomas",7.534,125.615,1.9,84,.78,.86,.28,.62,.84],
  ["San Roque","New Corella",7.604,125.852,1.7,81,.76,.84,.30,.57,.81],
  ["Mankilam","Tagum City",7.463,125.777,1.8,79,.77,.75,.31,.50,.79],
  ["Maniki","Kapalong",7.586,125.708,1.5,75,.73,.79,.33,.45,.75],
  ["Sagayen","Asuncion",7.566,125.773,1.4,73,.28,.68,.35,.32,.73],
  ["Tuganay","Carmen",7.391,125.725,1.1,61,.41,.67,.40,.34,.61],
  ["Kipalili","San Isidro",7.783,125.711,1.2,65,.32,.64,.38,.30,.65],
  ["Dapecol","Braulio E. Dujali",7.448,125.625,1.3,57,.35,.63,.42,.32,.57],
  ["Libuganon","Tagum City",7.374,125.804,1.0,60,.39,.66,.41,.29,.60],
  ["Esperanza","Santo Tomas",7.478,125.578,.9,54,.26,.63,.44,.30,.54],
  ["Palma Gil","Talaingod",7.643,125.484,1.2,51,.37,.60,.45,.29,.51],
  ["Cagangohan","Panabo City",7.281,125.685,.8,24,.83,.81,.48,.31,.24],
  ["La Libertad","Santo Tomas",7.573,125.576,.7,23,.86,.80,.49,.32,.23],
  ["Mesaoy","New Corella",7.565,125.830,.8,22,.77,.85,.50,.30,.22],
  ["Cabadiangan","Kapalong",7.669,125.643,.6,20,.80,.91,.51,.30,.20],
  ["Kauswagan","Panabo City",7.310,125.583,.6,18,.81,.88,.52,.29,.18],
  ["Datu Balong","San Isidro",7.747,125.674,.5,15,.84,.82,.53,.28,.15]
];
const ACTIONS = {inspect:"Inspect",wait:"Wait / Reassess",defer:"Deprioritize"};
const MONTHS = ["March 2024","April 2024"];
// Hypothetical evidence patterns only; these are not reference labels or observed conditions.
const DEMO_CONTEXT = [
  "Riverbank expansion","Exposed surface expansion","Persistent clearing","Expanding bare soil",
  "Persistent surface change","River-corridor change","Persistent clearing",
  "Optical cloud / radar gap","Limited optical coverage","Comparable radar only",
  "Intermittent optical evidence","Ambiguous water / soil signal","Cloud-limited optical evidence",
  "Unresolved surface change","Possible exposed river sediment","Possible agricultural clearing",
  "Possible construction clearing","Possible exposed sediment","Possible agricultural clearing","Possible construction clearing"
];
const SITUATIONS = {
  inspect:{label:"Inspect · slot allocated",color:"#b83b36",symbol:"I"},
  capacity:{label:"Wait · capacity limited",color:"#c68a1e",symbol:"C"},
  evidence:{label:"Wait · uncertain evidence",color:"#347bb1",symbol:"?"},
  stale:{label:"Wait · stale evidence",color:"#8357a5",symbol:"S"},
  confounder:{label:"Deprioritize · lower benefit",color:"#388260",symbol:"D"},
  blocked:{label:"Capacity-blocked closure",color:"#657580",symbol:"×"}
};
function situationOf(s){
  if(s.action==="inspect")return "inspect";
  if(s.reason==="blocked")return "blocked";
  if(s.action==="defer")return "confounder";
  if(s.stale)return "stale";
  if(s.reason==="capacity")return "capacity";
  return "evidence";
}
const round2 = n => Math.round(n * 100) / 100;
function allocate(month,capacity) {
  const sites=SITE_ROWS.map(([name,town,lat,lon,area,prob,opt,rad,inspect,wait,defer],i)=>{
    if(month===0){
      prob-=3+i%4; area=round2(Math.max(.3,area-.2)); opt=round2(Math.max(0,opt-.04));
      inspect=round2(inspect+.02); wait=round2(wait-(i%3)*.03); defer=round2(prob/100);
    }
    // April contains a carried-forward probability and a candidate at the waiting limit.
    // The prior wait counts are seeded scenario inputs, not a completed historical simulation.
    const stale=month===1&&i===7;
    if(stale){prob=SITE_ROWS[i][5]-3-i%4;area=round2(Math.max(.3,SITE_ROWS[i][4]-.2));opt=0;rad=0;defer=round2(prob/100);}
    const waited=month===1&&i===13?3:month===1&&i>=5&&i<=13?1:0;
    const waitEligible=waited<3;
    const q=round2((opt+rad)/2);
    return {id:i+1,code:"Q-"+String(i+1).padStart(3,"0"),name,town,lat,lon,area,prob,opt,rad,q,stale,waited,waitEligible,
      context:stale?"No new usable optical or radar evidence":DEMO_CONTEXT[i],
      quality:(opt+rad)/2>=.60?"High":"Low",cost:{inspect,wait,defer},
      advantage:round2((waitEligible?Math.min(wait,defer):defer)-inspect)};
  }).sort((a,b)=>b.advantage-a.advantage||a.id-b.id);
  return sites.map((s,i)=>{
    const inspect=s.advantage>0&&i<capacity;
    const action=inspect?"inspect":s.waitEligible&&s.cost.wait<=s.cost.defer?"wait":"defer";
    const reason=inspect?"allocated":!s.waitEligible&&s.advantage>0?"blocked":s.advantage>0&&action==="wait"?"capacity":s.advantage>0?"capacityDefer":action==="wait"?"evidence":"lowCost";
    return {...s,rank:i+1,action,reason};
  });
}
