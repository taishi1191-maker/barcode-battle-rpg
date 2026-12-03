'use strict';
const mainKey='barcode-rpg-v2';
const soloKey='cloud-ruins-adventure-v3';
const VERSION='3.0.1';
const PER_CHAPTER=24;
const CHAPTERS=12;
const TOTAL=CHAPTERS*PER_CHAPTER;
const MINUTE=60000;
const MAX_CAMP=480;
const $=id=>document.getElementById(id);
const dialog=$('picker-dialog');
const slots=['右手','左手','防具','アクセサリ'];
const basicNames=['リネット','フレア','ミレイ','ルチカ','ノエル','シエラ','ルミナ','ネリネ'];
const jobNames=['彩花の魔法使い','魔導学院生','焔剣士','月影の忍','星読みの念術士','森の獣使い','黒曜の魔女','聖盾騎士','機装戦士','竜翼の戦士'];
const recruitNames=['星彩の魔法使い','雷紋の学院生','紅蓮の剣姫','薄闇の忍','潮読みの念術士','大地の獣使い','宵闇の魔女','白光の騎士','迅雷の機装兵','疾風の竜姫'];
const baseSpeeds=[112,102,105,130,86,95,103,123];
const jobSpeeds=[108,115,105,138,100,122,97,86,127,115];
const catalog=[
  {slot:0,name:'探索者の剣',icon:0,stat:'attack',bonus:4,cost:0},
  {slot:0,name:'疾風の弓',icon:2,stat:'speed',bonus:35,cost:60},
  {slot:0,name:'蒼晶の戦斧',icon:4,stat:'attack',bonus:20,cost:130},
  {slot:1,name:'巡礼者の盾',icon:3,stat:'guard',bonus:4,cost:0,drop:1},
  {slot:1,name:'月影の短剣',icon:7,stat:'speed',bonus:24,cost:75},
  {slot:1,name:'星鋼の盾',icon:3,stat:'guard',bonus:10,cost:150},
  {slot:2,name:'旅団の外套',icon:5,stat:'hp',bonus:30,cost:45},
  {slot:2,name:'氷晶の胸当て',icon:3,stat:'hp',bonus:70,cost:115},
  {slot:2,name:'夜明けの鎧',icon:5,stat:'guard',bonus:13,cost:180},
  {slot:3,name:'青銅のコンパス',icon:1,stat:'speed',bonus:19,cost:0,drop:3},
  {slot:3,name:'翠石の護符',icon:5,stat:'hp',bonus:55,cost:85},
  {slot:3,name:'紅玉の指輪',icon:6,stat:'attack',bonus:15,cost:135}
];
const regions=['緑陰の森','古い巡礼路','水晶の回廊','夜風の廃城','氷穴の巣','天空の試練','歯車の闘技場','熔岩の門','宵闇の庭','霜月の神殿','星降りの森','星の裂け目'];
const enemies=['古竜','氷牙の狼','遺跡の番兵','機工の巨兵','夜風の霊','蒼翼のグリフォン','晶洞スライム','野うさぎ'];
const stageLabel=i=>(Math.floor(i/PER_CHAPTER)+1)+'-'+(i%PER_CHAPTER+1);
function getStage(index){
  const chapter=Math.floor(index/PER_CHAPTER);
  const part=index%PER_CHAPTER;
  const boss=part===PER_CHAPTER-1;
  const foe=part===0?[7,2,6,4,1,5,3,0][chapter%8]:(7+chapter+Math.floor(part/5))%8;
  return {name:stageLabel(index)+' '+regions[chapter],enemy:(boss?'領域の守護者・':'')+enemies[foe],foe,
    art:[8,4,6,5,7,2,1,3,5,7,8,3][chapter],hp:43+index*3+chapter*12+(boss?30+chapter*7:0),
    attack:5+Math.floor(index/13)+(boss?3:0),speed:93+chapter*4+Math.floor(part/6)+(boss?12:0),
    reward:24+Math.floor(index/3)+(boss?50:0),boss};
}
const labels={attack:'攻撃',guard:'防御',hp:'最大HP',speed:'素早さ'};
function read(key){
  try{return JSON.parse(localStorage.getItem(key));}catch{return null;}
}
const party=read(mainKey);
const legacy=read('cloud-ruins-solo-v1');
const migratedBuilds=Object.fromEntries(Object.entries(legacy?.builds??{}).map(([index,build])=>[
  index,{...build,levelXp:Math.max(build.levelXp,15*Math.floor(Math.sqrt(build.levelXp/3)))}
]));
const priorUnits=party?.units?.length?party.units:[{skin:0,rank:3,xp:0}];
const solo=read(soloKey)??{
  unit:legacy?.unit??party?.team?.[0]??0,coins:legacy?.coins??45,
  tickets:party?.tickets??3,cleared:legacy?.cleared??0,
  owned:legacy?.owned??[0],builds:migratedBuilds,
  units:priorUnits,auto:false,camp:null,stage:0,fragments:0,upgrades:{},pending:{coins:0,xp:{}}
};
const units=solo.units;
if(!units[solo.unit])solo.unit=0;
let selectedStage=Math.min(solo.stage,solo.cleared,TOTAL-1);
let selectedChapter=Math.floor(selectedStage/PER_CHAPTER);
let pickerSlot=null;
let battle=null;
let timer=null;
let nextRound=null;
const unit=()=>units[solo.unit];
const build=()=>solo.builds[solo.unit]??={levelXp:0,gear:[0,null,null,null]};
const name=u=>u.recruit!=null?recruitNames[u.recruit]:u.kind!=null?jobNames[u.kind]:basicNames[u.skin];
const art=u=>u.recruit!=null?'recruit-'+u.recruit:u.kind!=null?(u.rank===7?'infinity-':'legend-')+u.kind:'hero-'+u.skin;
const portrait=u=>'assets/'+art(u)+'.webp';
const level=(u,b)=>1+Math.floor(b.levelXp/15)+Math.min(8,Math.floor(Math.sqrt((u.xp??0)/3)));
const owned=i=>solo.owned.includes(i);
const upgradeLevel=i=>solo.upgrades[i]??0;
const equipmentBonus=i=>catalog[i].bonus+upgradeLevel(i)*({attack:3,guard:2,speed:4,hp:12}[catalog[i].stat]);
function collectCampTime(now=Date.now()){
  const camp=solo.camp;
  if(!camp)return;
  const minutes=Math.max(0,Math.min(MAX_CAMP-camp.minutes,Math.floor((now-camp.at)/MINUTE)));
  if(minutes){camp.minutes+=minutes;camp.at+=minutes*MINUTE;}
}
function bankCamp(){
  const camp=solo.camp;
  if(!camp?.minutes)return;
  solo.pending.coins+=camp.minutes*(2+Math.floor(camp.stage/24));
  solo.pending.xp[camp.unit]=(solo.pending.xp[camp.unit]??0)+camp.minutes;
  camp.minutes=0;
}
function campPanel(){
  collectCampTime();
  const camp=solo.camp;
  const coins=solo.pending.coins+(camp?.minutes??0)*(2+Math.floor((camp?.stage??0)/24));
  const xp=Object.values(solo.pending.xp).reduce((sum,x)=>sum+x,0)+(camp?.minutes??0);
  showPanel('放置報酬',camp?'<p>'+name(units[camp.unit])+' が '+stageLabel(camp.stage)+' で待機中。最大8時間分。</p>'+
    '<p>探索コイン '+coins+' ／ EXP '+xp+'</p><button data-camp-claim '+(!xp?'disabled':'')+'>受け取る</button>':
    '<p>区画で勝つと、その仲間が最後に勝った場所で放置報酬を貯めます。</p>');
}
function claimCamp(){
  collectCampTime();bankCamp();
  const {coins,xp}=solo.pending;
  solo.coins+=coins;
  for(const [i,amount] of Object.entries(xp)){
    solo.builds[i]??={levelXp:0,gear:[0,null,null,null]};
    solo.builds[i].levelXp+=amount;
  }
  solo.pending={coins:0,xp:{}};
  if(solo.camp)solo.camp.at=Date.now();
  save();dialog.close();renderSetup('放置報酬　探索コイン +'+coins);
}
function showPanel(title,html){
  $('picker-title').textContent=title;
  $('picker').innerHTML=html;
  if(!dialog.open)dialog.showModal();
}
function gachaPanel(result=null){
  const reveal=result?'<img class="capture" alt="" src="'+portrait(result)+'"><p>'+name(result)+' が加入（Lv.1）</p>':'';
  showPanel('仲間ガチャ',reveal+'<p>チケット '+solo.tickets+' ／ 探索コイン '+solo.coins+'</p>'+
    '<p>★3 94.5% ・ ★6 5% ・ ★∞ 0.5%。同じ仲間も別個体として育成できます。</p>'+
    '<div class="tools"><button data-draw="tickets" '+(solo.tickets<1?'disabled':'')+'>券1枚で引く</button>'+
    '<button data-draw="coins" '+(solo.coins<120?'disabled':'')+'>120コインで引く</button></div>');
}
function draw(currency){
  if(currency!=='tickets'&&currency!=='coins')return;
  const cost=currency==='tickets'?1:120;
  if(solo[currency]<cost)return;
  const roll=Math.random();
  const rank=roll<.005?7:roll<.055?6:3;
  const pick=Math.floor(Math.random()*(rank===3?18:10));
  const unit=rank!==3?{kind:pick,rank,xp:0}:pick<8?{skin:pick,rank,xp:0}:{recruit:pick-8,rank,xp:0};
  solo[currency]-=cost;
  units.push(unit);save();renderSetup();gachaPanel(unit);
}
function save(){
  try{localStorage.setItem(soloKey,JSON.stringify(solo));}catch{}
}
function stats(){
  const current=unit(), loadout=build(), lv=level(current,loadout);
  const speed=current.recruit!=null?jobSpeeds[current.recruit]:current.kind!=null?jobSpeeds[current.kind]:baseSpeeds[current.skin];
  const values={hp:61+lv*7,attack:10+lv*2+(current.rank>=6?current.rank-5:0),guard:1+Math.floor(lv/5),speed};
  loadout.gear.forEach(i=>{if(i!=null){const item=catalog[i];values[item.stat]+=equipmentBonus(i);}});
  return values;
}
function renderSetup(note=''){
  const u=unit(), values=stats();
  $('wallet').textContent='探索コイン '+solo.coins+' ／ 券 '+solo.tickets+' ／ 欠片 '+solo.fragments;
  $('scout').innerHTML='<img alt="" src="'+portrait(u)+'"><figcaption>'+name(u)+' Lv.'+level(u,build())+'</figcaption>';
  $('loadout').innerHTML=slots.map((label,index)=>{
    const id=build().gear[index], item=catalog[id];
    return '<article class="slot"><strong>'+label+'</strong>'+
      (item?'<img alt="" src="assets/gear-'+item.icon+'.webp"><span>'+item.name+'</span><small>'+labels[item.stat]+' +'+equipmentBonus(id)+'</small>':'<small>空き枠</small>')+
      '<button data-slot="'+index+'">'+(item?'変更':'装備する')+'</button>'+
      (item?'<div class="slot-actions"><button data-clear="'+index+'">外す</button><button data-forge="'+id+'" '+(solo.fragments<upgradeLevel(id)+1||upgradeLevel(id)>=10?'disabled':'')+'>強化 '+(upgradeLevel(id)>=10?'MAX':'欠片'+(upgradeLevel(id)+1))+'</button></div>':'')+'</article>';
  }).join('');
  $('chapter').innerHTML=regions.map((region,i)=>'<option value="'+i+'" '+(i===selectedChapter?'selected':'')+
    ' '+(i*PER_CHAPTER>solo.cleared?'disabled':'')+'>第'+(i+1)+'章 '+region+'</option>').join('');
  const start=selectedChapter*PER_CHAPTER;
  $('stage').innerHTML=Array.from({length:PER_CHAPTER},(_,part)=>{
    const i=start+part;
    return '<option value="'+i+'" '+(i===selectedStage?'selected':'')+' '+(i>solo.cleared?'disabled':'')+'>'+
      stageLabel(i)+(i<solo.cleared?' ✓':part===23?' 守護者':'')+'</option>';
  }).join('');
  const stage=getStage(selectedStage);
  $('home-scene').style.setProperty('--backdrop','url(assets/stage-'+stage.art+'.webp)');
  $('home-stage').textContent=stage.name;
  $('home-foe-art').src='assets/enemy-'+stage.foe+'.png';
  $('home-foe').textContent=stage.enemy;
  $('stage-info').textContent=stage.enemy+' ・ HP '+stage.hp+' ／ '+(selectedStage<solo.cleared?'攻略済み':'未踏破');
  $('auto').setAttribute('aria-pressed',solo.auto);
  $('auto').textContent='オート周回 '+(solo.auto?'ON':'OFF');
  $('setup-note').textContent=note||('攻撃 '+values.attack+' ／ 防御 '+values.guard+' ／ 素早さ '+values.speed);
}
function picker(slot=null){
  pickerSlot=slot;
  $('picker-title').textContent=slot===null?'出撃する仲間':slots[slot]+'の装備';
  $('picker').innerHTML=slot===null?units.map((u,i)=>'<div class="pick"><img alt="" src="'+portrait(u)+'"><div>'+name(u)+'<small>Lv.'+level(u,solo.builds[i]??{levelXp:0})+' ／ 個体 '+(i+1)+'</small></div><button data-unit="'+i+'" '+(i===solo.unit?'disabled':'')+'>決定</button></div>').join(''):
    catalog.map((item,i)=>{
      if(item.slot!==slot)return '';
      const current=build().gear[slot]===i;
      const label=current?'装備中':owned(i)?'装備':item.drop!=null?(item.drop+1)+'区画で入手':item.cost+'で購入';
      return '<div class="pick"><img alt="" src="assets/gear-'+item.icon+'.webp"><div>'+item.name+'<small>'+labels[item.stat]+' +'+equipmentBonus(i)+'</small></div>'+
        '<button data-item="'+i+'" '+(current||!owned(i)&&(item.drop!=null||solo.coins<item.cost)?'disabled':'')+'>'+label+'</button></div>';
    }).join('');
  if(!dialog.open)dialog.showModal();
}
const interval=speed=>240000/speed;
function fighter(name,hp,attack,guard,speed){
  const chargeTime=interval(speed);
  return {name,hp,maxHp:hp,attack,guard,chargeTime,next:chargeTime};
}
function buildMeters(){
  $('meters').innerHTML=[battle.ally,battle.foe].map((f,i)=>'<article><strong>'+f.name+'</strong><small id="hp-text-'+i+'"></small>'+
    '<progress id="hp-'+i+'" aria-label="'+f.name+'のHP" max="'+f.maxHp+'"></progress><small>行動ゲージ</small>'+
    '<progress id="gauge-'+i+'" class="charge" aria-label="'+f.name+'の行動ゲージ" max="100"></progress></article>').join('');
}
function showCombat(){
  $('clock').textContent='残り '+Math.ceil(Math.max(0,45000-battle.elapsed)/1000)+'秒';
  [battle.ally,battle.foe].forEach((f,i)=>{
    $('hp-text-'+i).textContent='HP '+f.hp+' / '+f.maxHp;
    $('hp-'+i).value=f.hp;
    $('gauge-'+i).value=Math.max(0,Math.min(100,100*(1-(f.next-battle.elapsed)/f.chargeTime)));
  });
}
function addLog(line){
  const item=document.createElement('li');
  item.textContent=line;
  const log=$('log');
  log.prepend(item);
  if(log.children.length>30)log.lastElementChild.remove();
}
function hit(attacker,target,side){
  const damage=Math.max(1,attacker.attack-target.guard);
  target.hp=Math.max(0,target.hp-damage);
  const flash=$(side==='ally'?'foe-float':'ally-float');
  flash.textContent='−'+damage;
  const sprite=$(side+'-art');
  sprite.classList.remove('strike');
  void sprite.offsetWidth;
  sprite.classList.add('strike');
  addLog(attacker.name+' → '+target.name+'　'+damage+' ダメージ');
}
function finish(outcome){
  if(!battle?.running)return;
  battle.running=false;
  clearInterval(timer);timer=null;
  let text=outcome==='win'?'勝利':outcome==='loss'?'敗北':outcome==='time'?'時間切れ':'撤退';
  if(outcome==='win'){
    const index=battle.stage, stage=getStage(index);
    const first=index===solo.cleared;
    const coins=first?stage.reward:Math.ceil(stage.reward/2);
    solo.coins+=coins;
    const xp=first?9+Math.floor(index/24):4+Math.floor(index/36);
    build().levelXp+=xp;
    if(first)solo.cleared++;
    if(first&&(index+1)%6===0)solo.tickets++;
    text+='　探索コイン +'+coins+' ／ EXP +'+xp;
    if(first&&(index+1)%6===0)text+=' ／ ガチャ券 +1';
    if(solo.camp?.unit!==solo.unit||solo.camp?.stage!==index){
      bankCamp();
      solo.camp={unit:solo.unit,stage:index,minutes:0,at:Date.now()};
    }else solo.camp.at=Date.now();
    if(stage.boss||Math.random()<.18){
      const pool=catalog.map((item,i)=>({item,i})).filter(({item})=>item.drop==null&&item.cost>0&&item.cost<=60+index*4);
      const i=pool[Math.floor(Math.random()*pool.length)].i;
      if(owned(i)){solo.fragments+=stage.boss?3:1;text+=' ／ 強化の欠片 +'+(stage.boss?3:1);}
      else{solo.owned.push(i);text+=' ／ '+catalog[i].name+' を発掘';}
    }
    catalog.forEach((item,i)=>{
      if(item.drop===index&&!owned(i)){solo.owned.push(i);text+=' ／ '+item.name+' を発掘';}
    });
    if(first)text+=index+1<TOTAL?' ／ 次の探索先を解放':' ／ 全288区画踏破';
    save();
  }
  $('wallet').textContent='探索コイン '+solo.coins+' ／ 券 '+solo.tickets+' ／ 欠片 '+solo.fragments;
  $('result').textContent=text;
  $('leave').textContent='準備に戻る';
  if(outcome==='win'&&solo.auto){
    $('result').textContent+=' ／ 同じ区画を周回します';
    nextRound=setTimeout(()=>{nextRound=null;launch();},1700);
  }
}
function advance(delta){
  if(!battle?.running)return;
  battle.elapsed=Math.min(45000,battle.elapsed+delta);
  const {ally,foe}=battle;
  while(battle.running&&Math.min(ally.next,foe.next)<=battle.elapsed){
    const alliesAct=ally.next<=foe.next;
    const attacker=alliesAct?ally:foe;
    const target=alliesAct?foe:ally;
    attacker.next+=attacker.chargeTime;
    hit(attacker,target,alliesAct?'ally':'foe');
    if(target.hp===0)finish(alliesAct?'win':'loss');
  }
  if(battle.running&&battle.elapsed>=45000)finish('time');
  showCombat();
}
function launch(){
  if(battle?.running||selectedStage>solo.cleared)return;
  const stage=getStage(selectedStage), values=stats();
  collectCampTime();
  if(solo.camp){solo.camp.at=Date.now();save();}
  battle={stage:selectedStage,running:true,elapsed:0,last:performance.now(),
    ally:fighter(name(unit()),values.hp,values.attack,values.guard,values.speed),
    foe:fighter(stage.enemy,stage.hp,stage.attack,0,stage.speed)};
  $('setup').hidden=true;$('combat').hidden=false;
  $('scene').style.setProperty('--backdrop','url(assets/stage-'+stage.art+'.webp)');
  $('ally-art').src=portrait(unit());$('foe-art').src='assets/enemy-'+stage.foe+'.png';
  $('battle-stage').textContent=stage.name;
  $('ally-float').textContent=$('foe-float').textContent=$('result').textContent='';
  $('log').replaceChildren();$('leave').textContent='撤退する';
  buildMeters();showCombat();
  timer=setInterval(()=>{
    const now=performance.now(), delta=now-battle.last;
    battle.last=now;
    if(!document.hidden){
      if(solo.camp)solo.camp.at=Date.now();
      advance(delta);
    }
  },70);
}
document.addEventListener('visibilitychange',()=>{
  if(battle)battle.last=performance.now();
  if(!document.hidden&&battle?.running&&solo.camp){
    collectCampTime();
    solo.camp.at=Date.now();save();
  }
  if(document.hidden&&battle?.running&&solo.camp){solo.camp.at=Date.now();save();}
});
window.addEventListener('pagehide',()=>{if(battle?.running&&solo.camp){solo.camp.at=Date.now();save();}});
document.addEventListener('click',e=>{
  const button=e.target.closest('button');
  if(!button)return;
  if(button.id==='pick-unit')picker();
  if('campClaim' in button.dataset)claimCamp();
  if(button.dataset.draw)draw(button.dataset.draw);
  if(button.dataset.forge!==undefined){
    const i=Number(button.dataset.forge), level=upgradeLevel(i);
    if(!owned(i)||level>=10||solo.fragments<level+1)return;
    solo.fragments-=level+1;solo.upgrades[i]=level+1;
    save();renderSetup(catalog[i].name+' を +'+(level+1)+' に強化しました。');
  }
  if(button.dataset.slot!==undefined){$('equipment-dialog').close();picker(Number(button.dataset.slot));}
  if(button.dataset.clear!==undefined){
    build().gear[Number(button.dataset.clear)]=null;save();renderSetup();
  }
  if(button.dataset.unit!==undefined){
    solo.unit=Number(button.dataset.unit);save();dialog.close();renderSetup();
  }
  if(button.dataset.item!==undefined){
    const i=Number(button.dataset.item), item=catalog[i];
    if(item.slot!==pickerSlot)return;
    if(!owned(i)){
      if(item.drop!=null||solo.coins<item.cost)return;
      solo.coins-=item.cost;solo.owned.push(i);
    }
    build().gear[pickerSlot]=i;
    save();dialog.close();renderSetup(item.name+'を装備しました。');$('equipment-dialog').showModal();
  }
});
$('stage').onchange=e=>{selectedStage=Number(e.target.value);solo.stage=selectedStage;save();renderSetup();};
$('chapter').onchange=e=>{
  selectedChapter=Number(e.target.value);
  selectedStage=selectedChapter*PER_CHAPTER;
  solo.stage=selectedStage;save();renderSetup();
};
$('auto').onclick=()=>{solo.auto=!solo.auto;save();renderSetup();};
$('launch').onclick=launch;
$('leave').onclick=()=>{
  if(battle.running){finish('retreat');return;}
  battle=null;
  clearTimeout(nextRound);nextRound=null;
  $('combat').hidden=true;$('setup').hidden=false;
  renderSetup();
};
$('equipment').onclick=()=>$('equipment-dialog').showModal();
$('destination').onclick=()=>$('destination-dialog').showModal();
$('choose-stage').onclick=()=>$('destination-dialog').close();
$('gacha').onclick=()=>gachaPanel();
$('camp').onclick=campPanel;
$('update').onclick=async()=>{
  showPanel('更新確認','<p>確認中…</p>');
  try{
    const response=await fetch('version.json?t='+Date.now(),{cache:'no-store'});
    if(!response.ok)throw Error('version');
    const {version}=await response.json();
    if(version===VERSION){showPanel('更新確認','<p>v'+VERSION+' が公開中の最新版です。</p>');return;}
    if(!/^\d+\.\d+\.\d+$/.test(version))throw Error('version');
    const url=new URL(location.href);
    url.searchParams.set('v',version);
    location.replace(url.href);
  }catch{showPanel('更新確認','<p>公開URLで再度お試しください。</p>');}
};
if(solo.builds[solo.unit]===undefined)build().gear[0]=0;
save();renderSetup();
