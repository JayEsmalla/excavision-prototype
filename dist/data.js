// Scripted monthly snapshots. Costs are normalized illustrative values.
const SITE_ROWS = [
  // Locality, municipality, latitude, longitude, hectares, probability, optical/radar coverage.
  ["Pandapan","Tagum City",7.484,125.862,2.8,92,.94,.90],
  ["Manay","Panabo City",7.347,125.599,2.3,87,.85,.91],
  ["Mabantao","Kapalong",7.621,125.687,2.1,89,.88,.82],
  ["Tibal-og","Santo Tomas",7.534,125.615,1.9,84,.78,.86],
  ["San Roque","New Corella",7.604,125.852,1.7,81,.76,.84],
  ["Mankilam","Tagum City",7.463,125.777,1.8,79,.77,.75],
  ["Maniki","Kapalong",7.586,125.708,1.5,75,.73,.79],
  ["Sagayen","Asuncion",7.566,125.773,1.4,73,.28,.68],
  ["Tuganay","Carmen",7.391,125.725,1.1,61,.41,.67],
  ["Kipalili","San Isidro",7.783,125.711,1.2,65,.32,.64],
  ["Dapecol","Braulio E. Dujali",7.448,125.625,1.3,57,.35,.63],
  ["Libuganon","Tagum City",7.374,125.804,1.0,60,.39,.66],
  ["Esperanza","Santo Tomas",7.478,125.578,.9,54,.26,.63],
  ["Palma Gil","Talaingod",7.643,125.484,1.2,51,.37,.60],
  ["Cagangohan","Panabo City",7.281,125.685,.8,24,.83,.81],
  ["La Libertad","Santo Tomas",7.573,125.576,.7,23,.86,.80],
  ["Mesaoy","New Corella",7.565,125.830,.8,22,.77,.85],
  ["Cabadiangan","Kapalong",7.669,125.643,.6,20,.80,.91],
  ["Kauswagan","Panabo City",7.310,125.583,.6,18,.81,.88],
  ["Datu Balong","San Isidro",7.747,125.674,.5,15,.84,.82]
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
  if(s.reason==="capacityDefer")return "blocked";
  if(s.action==="defer")return "confounder";
  if(s.stale)return "stale";
  if(s.reason==="capacity")return "capacity";
  return "evidence";
}
const round2 = n => Math.round(n * 100) / 100;
// Demo parameters only. Replace with fixed study costs and out-of-sample transitions.
const SCENARIOS = {
  balanced: {label:"Balanced", fp:0.4, fn:1},
  falseAlarm: {label:"False-alarm averse", fp:0.8, fn:1},
  missed: {label:"Missed-site averse", fp:0.4, fn:1.6}
};
const BASE_COST = {visit:0.2, delay:0.1, review:0.02};
// Two equally weighted hypothetical next scores per probability tier and quality.
const NEXT_SCORES = {
  Low:  [[.04,.32], [.08,.85], [.22,.96]],
  High: [[.12,.26], [.32,.72], [.60,.90]]
};
const roundCost = value => Math.round(value*10000)/10000;
function evaluateCosts(p, quality, scenario, waitEligible) {
  const {fp,fn}=SCENARIOS[scenario];
  const {visit,delay,review}=BASE_COST;
  const inspect=x=>visit+(1-x)*fp;
  const defer=x=>x*fn;
  const tier=p<1/3?0:p<2/3?1:2;
  const next=NEXT_SCORES[quality][tier];
  const future=next.reduce((sum,x)=>sum+Math.min(inspect(x),defer(x)),0)/next.length;
  const cost={
    inspect:roundCost(inspect(p)),
    defer:roundCost(defer(p)),
    wait:waitEligible?roundCost(p*delay+review+future):null
  };
  const alternative=waitEligible&&cost.wait<=cost.defer?"wait":"defer";
  const advantage=roundCost(cost[alternative]-cost.inspect);
  return {cost,alternative,advantage,next,future,tier};
}
function allocate(month,capacity,scenario="balanced",finalCycle=false) {
  const sites=SITE_ROWS.map(([name,town,lat,lon,area,prob,opt,rad],i)=>{
    if(month===0){
      prob-=3+i%4; area=round2(Math.max(.3,area-.2)); opt=round2(Math.max(0,opt-.04));
    }
    // April contains a carried-forward probability and a candidate at the waiting limit.
    // The prior wait counts are seeded scenario inputs, not a completed historical simulation.
    const stale=month===1&&i===7;
    if(stale){prob=SITE_ROWS[i][5]-3-i%4;area=round2(Math.max(.3,SITE_ROWS[i][4]-.2));opt=0;rad=0;}
    const waited=month===1&&i===13?3:month===1&&i>=5&&i<=13?1:0;
    const waitEligible=!finalCycle&&waited<3;
    const q=(Math.round(opt*100)+Math.round(rad*100))/200;
    const quality=q>=.60?'High':'Low';
    return {id:i+1,code:"Q-"+String(i+1).padStart(3,"0"),name,town,lat,lon,area,prob,opt,rad,q,stale,waited,waitEligible,
      context:stale?"No new usable optical or radar evidence":DEMO_CONTEXT[i],
      quality,...evaluateCosts(prob/100,quality,scenario,waitEligible)};
  }).sort((a,b)=>b.advantage-a.advantage||a.id-b.id);
  return sites.map((s,i)=>{
    const inspect=s.advantage>0&&i<capacity;
    const action=inspect?"inspect":s.alternative;
    const reason=inspect?"allocated":!s.waitEligible&&s.advantage>0?"blocked":s.advantage>0&&action==="wait"?"capacity":s.advantage>0?"capacityDefer":action==="wait"?"evidence":"lowCost";
    return {...s,rank:i+1,action,reason};
  });
}
