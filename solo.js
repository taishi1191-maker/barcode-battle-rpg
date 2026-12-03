'use strict';
const mainKey='barcode-rpg-v2';
const soloKey='cloud-ruins-solo-v1';
const $=id=>document.getElementById(id);
const dialog=document.querySelector('dialog');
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
const stages=[
  {name:'緑陰の小径',enemy:'野うさぎ',foe:7,art:8,hp:43,attack:5,speed:93,reward:24},
  {name:'古い巡礼路',enemy:'巡礼路の番兵',foe:2,art:4,hp:95,attack:10,speed:91,reward:32},
  {name:'水晶の回廊',enemy:'晶洞スライム',foe:6,art:6,hp:143,attack:11,speed:118,reward:42},
  {name:'夜風の廃城',enemy:'夜風の霊',foe:4,art:5,hp:180,attack:16,speed:127,reward:52},
  {name:'氷穴の巣',enemy:'氷牙の狼',foe:1,art:7,hp:245,attack:22,speed:132,reward:64},
  {name:'天空の試練',enemy:'蒼翼のグリフォン',foe:5,art:2,hp:335,attack:25,speed:149,reward:80},
  {name:'歯車の闘技場',enemy:'機工の巨兵',foe:3,art:1,hp:470,attack:32,speed:125,reward:100},
  {name:'熔岩の門',enemy:'火口の古竜',foe:0,art:3,hp:640,attack:38,speed:154,reward:125}
];
const labels={attack:'攻撃',guard:'防御',hp:'最大HP',speed:'素早さ'};
function read(key){
  try{return JSON.parse(localStorage.getItem(key));}catch{return null;}
}
const party=read(mainKey);
const units=party?.units?.length?party.units:[{skin:0,rank:3,xp:0}];
const solo=read(soloKey)??{unit:party?.team?.[0]??0,coins:45,cleared:0,owned:[0],builds:{}};
if(!units[solo.unit])solo.unit=0;
let selectedStage=Math.min(solo.cleared,stages.length-1);
let pickerSlot=null;
let battle=null;
let timer=null;
const unit=()=>units[solo.unit];
const build=()=>solo.builds[solo.unit]??={levelXp:0,gear:[null,null,null,null]};
const name=u=>u.recruit!=null?recruitNames[u.recruit]:u.kind!=null?jobNames[u.kind]:basicNames[u.skin];
const art=u=>u.recruit!=null?'recruit-'+u.recruit:u.kind!=null?(u.rank===7?'infinity-':'legend-')+u.kind:'hero-'+u.skin;
const portrait=u=>'assets/'+art(u)+'.webp';
const level=(u,b)=>1+Math.floor(Math.sqrt(b.levelXp/3)+Math.min(8,Math.floor(Math.sqrt(u.xp/3))));
const owned=i=>solo.owned.includes(i);
function save(){
  try{localStorage.setItem(soloKey,JSON.stringify(solo));}catch{}
}
function stats(){
  const current=unit(), loadout=build(), lv=level(current,loadout);
  const speed=current.recruit!=null?jobSpeeds[current.recruit]:current.kind!=null?jobSpeeds[current.kind]:baseSpeeds[current.skin];
  const values={hp:61+lv*8,attack:10+lv*2,guard:1+Math.floor(lv/3),speed};
  loadout.gear.forEach(i=>{if(i!=null){const item=catalog[i];values[item.stat]+=item.bonus;}});
  return values;
}
function renderSetup(note=''){
  const u=unit(), values=stats();
  $('wallet').textContent='探索コイン '+solo.coins;
  $('scout').innerHTML='<img alt="" src="'+portrait(u)+'"><div><strong>'+name(u)+'</strong><small>単独 Lv.'+level(u,build())+' ／ 個体 '+(solo.unit+1)+'</small>'+
    '<small>攻撃 '+values.attack+' ・ 防御 '+values.guard+' ・ 素早さ '+values.speed+'</small></div><button id="pick-unit">交代</button>';
  $('loadout').innerHTML=slots.map((label,index)=>{
    const id=build().gear[index], item=catalog[id];
    return '<article class="slot"><strong>'+label+'</strong>'+
      (item?'<img alt="" src="assets/gear-'+item.icon+'.webp"><span>'+item.name+'</span><small>'+labels[item.stat]+' +'+item.bonus+'</small>':'<small>空き枠</small>')+
      '<button data-slot="'+index+'">'+(item?'変更':'装備する')+'</button>'+
      (item?'<button data-clear="'+index+'">外す</button>':'')+'</article>';
  }).join('');
  $('stage').innerHTML=stages.map((stage,i)=>'<option value="'+i+'" '+(i===selectedStage?'selected':'')+' '+(i>solo.cleared?'disabled':'')+'>'+(i+1)+'. '+stage.name+(i<solo.cleared?' ✓':'')+'</option>').join('');
  $('setup-note').textContent=note;
}
function picker(slot=null){
  pickerSlot=slot;
  $('picker-title').textContent=slot===null?'出撃する仲間':slots[slot]+'の装備';
  $('picker').innerHTML=slot===null?units.map((u,i)=>'<div class="pick"><img alt="" src="'+portrait(u)+'"><div>'+name(u)+'<small>個体 '+(i+1)+'</small></div><button data-unit="'+i+'" '+(i===solo.unit?'disabled':'')+'>決定</button></div>').join(''):
    catalog.map((item,i)=>{
      if(item.slot!==slot)return '';
      const current=build().gear[slot]===i;
      const label=current?'装備中':owned(i)?'装備':item.drop!=null?(item.drop+1)+'区画で入手':item.cost+'で購入';
      return '<div class="pick"><img alt="" src="assets/gear-'+item.icon+'.webp"><div>'+item.name+'<small>'+labels[item.stat]+' +'+item.bonus+'</small></div>'+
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
    const index=battle.stage, stage=stages[index];
    const first=index===solo.cleared;
    const coins=first?stage.reward:Math.ceil(stage.reward/2);
    solo.coins+=coins;
    build().levelXp+=first?6:3;
    if(first)solo.cleared++;
    text+='　探索コイン +'+coins;
    catalog.forEach((item,i)=>{
      if(item.drop===index&&!owned(i)){solo.owned.push(i);text+=' ／ '+item.name+' を発掘';}
    });
    if(first)text+=index+1<stages.length?' ／ 次の探索先を解放':' ／ 全8区画踏破';
    save();
  }
  $('wallet').textContent='探索コイン '+solo.coins;
  $('result').textContent=text;
  $('leave').textContent='準備に戻る';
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
  const stage=stages[selectedStage], values=stats();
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
    if(!document.hidden)advance(delta);
  },70);
}
document.addEventListener('visibilitychange',()=>{if(battle)battle.last=performance.now();});
document.addEventListener('click',e=>{
  const button=e.target.closest('button');
  if(!button)return;
  if(button.id==='pick-unit')picker();
  if(button.dataset.slot!==undefined)picker(Number(button.dataset.slot));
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
    save();dialog.close();renderSetup(item.name+'を装備しました。');
  }
});
$('stage').onchange=e=>{selectedStage=Number(e.target.value);};
$('launch').onclick=launch;
$('leave').onclick=()=>{
  if(battle.running){finish('retreat');return;}
  battle=null;
  selectedStage=Math.min(solo.cleared,stages.length-1);
  $('combat').hidden=true;$('setup').hidden=false;
  renderSetup();
};
if(solo.builds[solo.unit]===undefined)build().gear[0]=0;
save();renderSetup();
