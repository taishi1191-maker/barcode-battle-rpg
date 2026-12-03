'use strict';
const VERSION = '2.8.0';
const KEY = 'barcode-rpg-v2';
const heroes = ['リネット','フレア','ミレイ','ルチカ','ノエル','シエラ','ルミナ','ネリネ'];
const elements = ['風','炎','水','雷','土','氷','光','闇'];
const gear = ['旅人の剣','青銅のコンパス','風切りの弓','守護の盾','氷晶の斧','翠石の冠','紅玉の杖','月影の短剣'];
const relics = [
  {name:'古代の護衛剣',art:0,bonus:18,enemy:'石の番兵',power:26},
  {name:'蒼晶の戦斧',art:4,bonus:28,enemy:'蒼晶の守護者',power:80},
  {name:'星喰いの杖',art:6,bonus:42,enemy:'星喰いの竜',power:160},
  {name:'月鏡の剣',art:0,bonus:56,enemy:'月蝕の騎士',power:850},
  {name:'雷鳴の弓',art:2,bonus:70,enemy:'天雷のグリフォン',power:1120},
  {name:'深淵の杖',art:6,bonus:88,enemy:'深淵の古竜',power:1450}
];
const shopSize=gear.length;
gear.push(...relics.map(item=>item.name));
const gearBonus=i=>i<shopSize?7+i:relics[i-shopSize].bonus;
const gearImage=i=>i<shopSize?i:relics[i-shopSize].art;
const classes = ['彩花の魔法使い','魔導学院生','焔剣士','月影の忍','星読みの念術士','森の獣使い','黒曜の魔女','聖盾騎士','機装戦士','竜翼の戦士'];
const classElements = ['光','雷','炎','闇','光','土','闇','光','氷','風'];
const monsters = ['ドラゴン','ビースト','ナイト','マシン','ゴースト','バード','スライム','ラビ'];
const areas = ['闘技場・昼','闘技場・夜','天空の神殿','火山の闘技場','古代遺跡','呪われた城','氷晶の回廊','氷の遺跡','神秘の森'];
const galleryTabs = ['仲間','魔物','舞台'];
let galleryTab = '仲間';
const CAP = 480;
const GACHA_COST = 100;
const MAX_TEAM=5;
const recruitElements=['光','雷','炎','闇','水','土','闇','光','雷','風'];
const recruitNames=['星彩の魔法使い','雷紋の学院生','紅蓮の剣姫','薄闇の忍','潮読みの念術士','大地の獣使い','宵闇の魔女','白光の騎士','迅雷の機装兵','疾風の竜姫'];
// Each rule returns its bonus percentage. All bonuses use the same base strength.
const rule=(name,text,percent,when=()=>true)=>({name,text,percent,when});
const boss=c=>c.boss;
const diverse=c=>c.elements.size>=3;
const full=c=>c.units.length===MAX_TEAM;
const first=c=>c.slot===0;
const rear=c=>c.slot>=2;
const paired=c=>c.units.filter(other=>attribute(other)===attribute(c.unit)).length>=2;
const heroSkills=[
  rule('風の追い風','3属性以上で自分 +10%',10,diverse),
  rule('焔の一閃','ボス戦で自分 +14%',14,boss),
  rule('潮の共鳴','同属性が2人以上で自分 +12%',12,paired),
  rule('雷の先陣','先頭枠で自分 +15%',15,first),
  rule('大地の結束','5人編成で自分 +10%',10,full),
  rule('氷の狙撃','3〜5枠目で自分 +13%',13,rear),
  rule('光の加護','自分 +6%',6),
  rule('影の奇襲','ボス戦以外で自分 +11%',11,c=>!boss(c))
];
const classSkills=[
  rule('星花の祝福','3属性以上で自分 +13%',13,diverse),
  rule('魔導演算','5人編成で自分 +14%',14,full),
  rule('紅蓮の追撃','ボス戦で自分 +17%',17,boss),
  rule('月影歩法','3〜5枠目で自分 +15%',15,rear),
  rule('念波同調','同属性が2人以上で自分 +16%',16,paired),
  rule('森の群れ','5人編成で自分 +12%',12,full),
  rule('黒曜の呪印','ボス戦で自分 +19%',19,boss),
  rule('聖盾の陣','先頭枠で自分 +16%',16,first),
  rule('機装加速','装備を付けると自分 +13%',13,c=>c.unit.gear!=null),
  rule('竜翼の突撃','3属性以上で自分 +15%',15,diverse)
];
const gearSkills=[
  rule('先手必勝','先頭枠なら装備者 +12%',12,first),
  rule('方位共鳴','風属性なら装備者 +15%',15,c=>attribute(c.unit)==='風'),
  rule('遠距離射撃','3〜5枠目なら装備者 +15%',15,rear),
  rule('守護の陣','土属性なら装備者 +18%',18,c=>attribute(c.unit)==='土'),
  rule('凍砕','氷属性なら装備者 +18%',18,c=>attribute(c.unit)==='氷'),
  rule('翠緑の輪','3属性以上なら装備者 +10%',10,diverse),
  rule('紅玉燃焼','炎属性なら装備者 +18%',18,c=>attribute(c.unit)==='炎'),
  rule('夜襲','闇属性なら装備者 +18%',18,c=>attribute(c.unit)==='闇'),
  rule('遺跡崩し','ボス戦なら装備者 +18%',18,boss),
  rule('蒼晶反応','水か氷属性なら装備者 +20%',20,c=>['水','氷'].includes(attribute(c.unit))),
  rule('星の律動','同属性が2人以上なら装備者 +18%',18,paired),
  rule('月鏡照射','光属性のボス戦で装備者 +25%',25,c=>c.boss&&attribute(c.unit)==='光'),
  rule('雷鳴連射','雷属性の3〜5枠目なら装備者 +23%',23,c=>rear(c)&&attribute(c.unit)==='雷'),
  rule('深淵共鳴','闇か水属性なら装備者 +23%',23,c=>['闇','水'].includes(attribute(c.unit)))
];
const recruitSkills=[
  rule('星粒の贈り物','光属性が2人以上で自分 +14%',14,paired),
  rule('雷紋起動','1〜2枠目で自分 +14%',14,c=>c.slot<2),
  rule('紅蓮の刃','装備を付けると自分 +12%',12,c=>c.unit.gear!=null),
  rule('薄闇の瞬足','3〜5枠目の通常戦で自分 +18%',18,c=>rear(c)&&!boss(c)),
  rule('潮目予知','ボス戦で自分 +15%',15,boss),
  rule('大地の鼓動','土属性が2人以上で自分 +17%',17,paired),
  rule('宵闇術式','3属性以上で自分 +14%',14,diverse),
  rule('白光の盾','5人編成かつ先頭枠で自分 +20%',20,c=>full(c)&&first(c)),
  rule('迅雷駆動','雷属性が2人以上で自分 +16%',16,paired),
  rule('疾風飛翔','ボス戦の3〜5枠目で自分 +19%',19,c=>boss(c)&&rear(c))
];
const skill=u=>u.recruit!=null?recruitSkills[u.recruit]:u.kind==null?heroSkills[u.skin]:classSkills[u.kind];
const ownAffinity=c=>attribute(c.unit)===attribute(c.leader);
const heroLeaders=[
  rule('風の旅団','風属性の味方 +18%',18,ownAffinity),
  rule('燃える闘志','ボス戦で全員 +12%',12,boss),
  rule('潮の連携','リーダーと同属性の味方 +20%',20,ownAffinity),
  rule('雷光隊列','1〜2枠目の味方 +18%',18,c=>c.slot<2),
  rule('大地の旗印','5人編成で全員 +10%',10,full),
  rule('氷の射線','3〜5枠目の味方 +16%',16,rear),
  rule('灯火の導き','全員 +8%',8),
  rule('影の円陣','3属性以上で全員 +11%',11,diverse)
];
const classLeaders=[
  rule('星花の輪','光か風属性の味方 +16%',16,c=>['光','風'].includes(attribute(c.unit))),
  rule('五芒の教令','5人編成で全員 +12%',12,full),
  rule('緋焔の号令','ボス戦で全員 +15%',15,boss),
  rule('夜行の陣','3〜5枠目の味方 +19%',19,rear),
  rule('思念の網','同属性が2人以上いる味方 +15%',15,paired),
  rule('獣群の旗','土か風属性の味方 +18%',18,c=>['土','風'].includes(attribute(c.unit))),
  rule('黒曜の支配','闇属性の味方 +23%',23,c=>attribute(c.unit)==='闇'),
  rule('白銀の防陣','1〜2枠目の味方 +21%',21,c=>c.slot<2),
  rule('機装同期','装備付きの味方 +14%',14,c=>c.unit.gear!=null),
  rule('竜の進軍','3属性以上で全員 +13%',13,diverse)
];
const recruitLeaders=[
  rule('星彩の道','光属性の味方 +22%',22,ownAffinity),
  rule('学院の連携','1〜2枠目の味方 +16%',16,c=>c.slot<2),
  rule('剣姫の号令','炎か雷属性の味方 +18%',18,c=>['炎','雷'].includes(attribute(c.unit))),
  rule('薄闇の道','通常戦で全員 +12%',12,c=>!boss(c)),
  rule('満ち潮の陣','水か氷属性の味方 +19%',19,c=>['水','氷'].includes(attribute(c.unit))),
  rule('獣使いの笛','5人編成で全員 +11%',11,full),
  rule('宵の契約','闇属性で装備付きの味方 +25%',25,c=>ownAffinity(c)&&c.unit.gear!=null),
  rule('白光の誓い','ボス戦で光属性の味方 +26%',26,c=>boss(c)&&ownAffinity(c)),
  rule('機装隊列','3〜5枠目で装備付きの味方 +18%',18,c=>rear(c)&&c.unit.gear!=null),
  rule('竜姫の風','風か水属性の味方 +17%',17,c=>['風','水'].includes(attribute(c.unit)))
];
const leadership=u=>u.recruit!=null?recruitLeaders[u.recruit]:u.kind==null?heroLeaders[u.skin]:classLeaders[u.kind];
function combatPower(expedition=null){
  const units=state.team.map(i=>state.units[i]);
  const leader=units[0];
  const leaderRule=leadership(leader);
  const context={leader,units,elements:new Set(units.map(attribute)),boss:expedition!==null};
  return units.reduce((sum,unit,slot)=>{
    const c={...context,unit,slot};
    const gearRule=gearSkills[unit.gear];
    let bonus=leaderRule.when(c)?leaderRule.percent:0;
    if(skill(unit).when(c))bonus+=skill(unit).percent;
    if(gearRule?.when(c))bonus+=gearRule.percent;
    if(expedition!==null&&attribute(unit)===expeditions[expedition].affinity)bonus+=25;
    return sum+Math.floor(strength(unit)*(100+bonus)/100);
  },0);
}

const roster = [
  ...recruitNames.map((_,recruit)=>({recruit,rank:3})),
  ...heroes.map((_,skin)=>({skin,rank:3})),
  ...classes.map((_,kind)=>({kind,rank:6})),
  ...classes.map((_,kind)=>({kind,rank:7}))
];
const MINUTE = 60000;
const $ = id => document.getElementById(id);
const dialog = document.querySelector('dialog');
const initial = () => ({gold:20,tickets:3,floor:1,team:[0],units:[{skin:0,atk:16,rank:3,xp:0}],owned:[],auto:false,loot:0,tick:Date.now(),log:[]});
function load() {
  const saved = localStorage.getItem(KEY);
  if (saved) return JSON.parse(saved);
  const old = JSON.parse(localStorage.getItem('cloud-barcode-demo-v1'));
  if (!old?.units?.length) return initial();
  return {...initial(),gold:old.gold,floor:old.floor,team:[old.active],
    units:old.units.map(u=>({...u,skin:Math.max(0,elements.indexOf(u.element)),gear:u.gear?1:null})),
    owned:old.units.some(u=>u.gear)?[1]:[],log:old.log||[]};
}
let state;
try { state=load(); } catch { state=initial(); }
state.tickets ??= 3;
state.units = state.units.map(({code, ...unit}) => {
  if (unit.kind != null && unit.rank < 6) {
    unit.skin = Math.max(0, elements.indexOf(classElements[unit.kind]));
    delete unit.kind;
  }
  return unit;
});
let busy=false;
let wearer=null;
let gearTab='inventory';
let teamFilter='all';
let teamSort='power';
let replaceSlot=null;
let view='';
const save=()=>{try { localStorage.setItem(KEY,JSON.stringify(state)); } catch {}};
const level=u=>1+Math.floor(u.xp/3);
const strength=u=>u.atk+4*(level(u)-1)+(u.gear==null?0:gearBonus(u.gear));
const power=()=>combatPower();
const unitTitle=u=>u.recruit!=null?recruitNames[u.recruit]:u.kind==null?heroes[u.skin]:classes[u.kind];
const attribute=u=>u.recruit!=null?recruitElements[u.recruit]:u.kind==null?elements[u.skin]:classElements[u.kind];
const name=unitTitle;
const rarity=rank=>rank===7?'★∞':'★'+rank;
const art=u=>u.recruit!=null?'recruit-'+u.recruit:u.kind==null?'hero-'+u.skin:(u.rank===7?'infinity-':'legend-')+u.kind;
const foeIndex=()=>Math.floor((state.floor-1)/5)%monsters.length;
const areaIndex=()=>Math.floor((state.floor-1)/5)%areas.length;
const rate=()=>2+Math.floor((state.floor-1)/5);
const enemy=()=>12+state.floor*4;
function formation(){
  const slots=Array.from({length:MAX_TEAM},(_,slot)=>{
    const i=state.team[slot];
    if(i===undefined)return '<div class="party-slot empty">空き枠</div>';
    const unit=state.units[i];
    return '<article class="party-slot">'+portrait(unit)+'<strong>'+name(unit)+'</strong><small>'+rarity(unit.rank)+' / Lv.'+level(unit)+'</small>'+
      (slot===0?'<small class="leader-tag">リーダー</small>':'<button data-lead="'+slot+'">リーダー</button>')+
      '<button data-replace="'+slot+'" aria-pressed="'+(replaceSlot===slot)+'">'+(replaceSlot===slot?'交代先を選択':'交代')+'</button>'+
      '<button data-remove="'+slot+'" '+(state.team.length===1?'disabled':'')+'>外す</button></article>';
  }).join('');
  const candidates=state.units.map((unit,i)=>({unit,i})).filter(({unit,i})=>
    !state.team.includes(i)&&(teamFilter==='all'||attribute(unit)===teamFilter));
  const compare=teamSort==='rank'?(a,b)=>b.unit.rank-a.unit.rank||strength(b.unit)-strength(a.unit):
    (a,b)=>strength(b.unit)-strength(a.unit);
  candidates.sort(compare);
  const options=['all',...elements].map(el=>'<option value="'+el+'" '+(teamFilter===el?'selected':'')+'>'+(el==='all'?'全属性':el)+'</option>').join('');
  const cards=candidates.map(({unit,i})=>'<article class="reserve-card">'+portrait(unit)+'<strong>'+name(unit)+'</strong><small>'+
    attribute(unit)+' ・ '+rarity(unit.rank)+' ・ Lv.'+level(unit)+' ・ 個体 '+(i+1)+'</small><small>'+skill(unit).name+'　'+skill(unit).text+'</small><button data-reserve="'+i+'">'+
    (replaceSlot!==null?'交代':state.team.length<MAX_TEAM?'編成':'枠を選択')+'</button></article>').join('');
  const leader=state.units[state.team[0]];
  return '<h3>出撃中 '+state.team.length+' / '+MAX_TEAM+' ・ 戦力 '+power()+'</h3><div class="party-grid">'+slots+'</div>'+
    '<p class="skill-strip"><strong>リーダースキル</strong> '+leadership(leader).name+' ／ '+leadership(leader).text+'</p>'+
    '<details><summary>出撃メンバーの固有スキル</summary>'+state.team.map(i=>{
      const u=state.units[i];
      return '<p>'+name(u)+' ・ '+skill(u).name+' ／ '+skill(u).text+'</p>';
    }).join('')+'</details>'+
    '<div class="roster-controls"><label>属性 <select id="teamFilter">'+options+'</select></label>'+
    '<label>並び順 <select id="teamSort"><option value="power" '+(teamSort==='power'?'selected':'')+'>戦力順</option>'+
    '<option value="rank" '+(teamSort==='rank'?'selected':'')+'>レア度順</option></select></label></div>'+
    '<h3>控え '+candidates.length+'人</h3><div class="reserve-grid">'+(cards||'<p>該当する仲間がいません。</p>')+'</div>';
}
const expeditions=[
  {star:'盾の星座',island:'古代遺跡',foe:2,stage:4},
  {star:'翼の星座',island:'氷の遺跡',foe:5,stage:7},
  {star:'竜の星座',island:'火山の闘技場',foe:0,stage:3},
  {star:'月鏡の星座',island:'夜の闘技場',foe:2,stage:1,floor:100,affinity:'光'},
  {star:'雷鳴の星座',island:'天空の神殿',foe:5,stage:2,floor:125,affinity:'土'},
  {star:'深淵の星座',island:'呪われた城',foe:0,stage:5,floor:150,affinity:'水'}
];
const restored=i=>state.owned.includes(shopSize+i);
const FIRST_CHAPTER=3;
const chapterCount=(start,end)=>expeditions.slice(start,end).filter((_,i)=>restored(start+i)).length;
const firstComplete=()=>chapterCount(0,FIRST_CHAPTER)===FIRST_CHAPTER;
function expeditionLock(i){
  const route=expeditions[i];
  if(!route.floor||restored(i))return '';
  if(!firstComplete())return '第1章をクリアすると解放';
  if(i>FIRST_CHAPTER&&!restored(i-1))return expeditions[i-1].star+'の復元で解放';
  if(state.floor<route.floor)return '第'+route.floor+'層に到達すると解放（現在 '+state.floor+'層）';
  return '';
}
function routeCard(item,i){
  const route=expeditions[i];
  const lock=expeditionLock(i);
  const reward=restored(i)?'復元済み ・ 再探索 '+(route.floor?60:30)+' G':item.name+' ・ 戦力 +'+item.bonus;
  const affinity='<small>'+(route.affinity?'有利 '+route.affinity+'属性 +25% ／ ':'')+'出撃戦力 '+combatPower(i)+'</small>';
  return '<div class="entry"><img alt="" src="assets/gear-'+item.art+'.webp"><div class="info">'+route.star+
    '<small>'+route.island+' ／ '+item.enemy+'（敵戦力 '+item.power+'）</small><small>'+reward+'</small>'+affinity+
    (lock?'<small>'+lock+'</small>':'')+'</div><button data-delve="'+i+'" '+(lock?'disabled':'')+'>'+
    (lock?'未解放':restored(i)?'再探索':'出撃')+'</button></div>';
}
function dungeonMenu(){
  const chapterTwo=relics.slice(FIRST_CHAPTER).map((item,i)=>routeCard(item,i+FIRST_CHAPTER)).join('');
  const chapterOne=relics.slice(0,FIRST_CHAPTER).map(routeCard).join('');
  return '<h3>第2章　星の裂け目</h3><p>航路の先に、三つの星座を覆う裂け目が見つかった。守護者ごとに有利な属性を編成しよう。</p>'+
    chapterTwo+'<h3>第1章　浮遊島の航路</h3>'+chapterOne;
}
function equipment(){
  wearer??=state.team[0];
  const order=[...state.team,...state.units.keys()].filter((i,pos,all)=>all.indexOf(i)===pos);
  const unit=state.units[wearer];
  const activeUnits=state.team.map(i=>state.units[i]);
  const slot=state.team.indexOf(wearer);
  const context={unit,slot,units:activeUnits,elements:new Set(activeUnits.map(attribute))};
  const cards=order.map(i=>'<button class="wearer-card" aria-pressed="'+(i===wearer)+'" data-wearer="'+i+'">'+
    portrait(state.units[i])+'<span>'+name(state.units[i])+'</span><small>Lv.'+level(state.units[i])+' ・ 個体 '+(i+1)+'</small><small>'+
    (state.team.includes(i)?'出撃中':'控え')+'</small></button>').join('');
  return '<h3>装備する仲間</h3><div class="wearer-list">'+cards+'</div>'+
    '<p class="skill-strip">'+name(unit)+' ／ '+attribute(unit)+'属性 ／ '+(unit.gear==null?'装備なし':gear[unit.gear])+
    (unit.gear==null?'':' <button data-unequip>外す</button>')+'</p>'+
    '<div class="gallery-tabs gear-tabs">'+[['inventory','所持装備'],['shop','ショップ'],['dig','発掘']].map(([key,label])=>
      '<button data-gear-tab="'+key+'" aria-pressed="'+(gearTab===key)+'">'+label+'</button>').join('')+'</div>'+
    (gear.map((g,i)=>{
      const owned=state.owned.includes(i);
      if((gearTab==='inventory'&&!owned)||(gearTab==='shop'&&(owned||i>=shopSize))||(gearTab==='dig'&&i<shopSize))return '';
      const current=unit.gear===i;
      const label=current?'装備中':owned?'装備':i>=shopSize?'発掘で入手':'購入 '+(20+i*8)+' G';
      const holder=state.units.find(u=>u.gear===i&&u!==unit);
      const special=gearSkills[i];
      const match=slot<0?'':special.when({...context,boss:false})?'通常戦で発動':special.when({...context,boss:true})?'ボス戦で発動':'現在の編成では条件外';
      return '<div class="entry"><img alt="" src="assets/gear-'+gearImage(i)+'.webp"><div class="info">'+g+
        '<small>戦力 +'+gearBonus(i)+(holder?' ／ '+name(holder)+'が装備中':'')+'</small><small>'+special.name+' ／ '+special.text+'</small>'+(match?'<small>'+match+'</small>':'')+'</div>'+
        '<button data-gear="'+i+'" '+(current||(!owned&&i>=shopSize)?'disabled':'')+'>'+label+'</button></div>';
    }).join('')||'<p>このカテゴリに装備がありません。</p>');
}
function accrue(){
  const now=Date.now();
  const minutes=Math.max(0,Math.floor((now-state.tick)/MINUTE));
  if(!minutes)return false;
  state.loot=Math.min(CAP,state.loot+minutes);
  state.tick+=minutes*MINUTE;
  return true;
}
function record(message){
  state.log.unshift(message);
  state.log=state.log.slice(0,40);
  save();
}
const portrait=u=>'<img loading="lazy" alt="" src="assets/'+art(u)+(u.kind==null&&u.recruit==null?'':'-thumb')+'.webp">';
function gallery(){
  const tabs=galleryTabs.map(tab=>'<button data-gallery="'+tab+'" aria-pressed="'+(galleryTab===tab)+'">'+tab+'</button>').join('');
  let cards;
  let count='';
  if(galleryTab==='仲間'){
    const owned=new Set(state.units.map(art));
    count='<p>発見 '+owned.size+' / '+roster.length+'</p>';
    cards=roster.map((u,i)=>{
      const unlocked=owned.has(art(u));
      return '<button class="gallery-card" data-card="'+i+'">'+portrait(u)+'<span>'+unitTitle(u)+'</span><small>'+(u.rank>=6?rarity(u.rank)+'　':'')+(unlocked?'入手済み':'未入手')+'</small></button>';
    });
  }else{
    const isFoe=galleryTab==='魔物';
    cards=(isFoe?monsters:areas).map((label,i)=>'<button class="gallery-card" data-card="'+i+'"><img loading="lazy" alt="" src="assets/'+(isFoe?'enemy-'+i+'.png':'area-'+i+'.webp')+'"><span>'+label+'</span></button>');
  }
  return '<div class="gallery-tabs">'+tabs+'</div>'+count+'<div class="gallery">'+cards.join('')+'</div>';
}
function showCard(i){
  const unit=galleryTab==='仲間';
  const isFoe=galleryTab==='魔物';
  const card=unit?roster[i]:null;
  const filename=unit?art(card)+'.webp':isFoe?'enemy-'+i+'.png':'stage-'+i+'.webp';
  const label=unit?unitTitle(card):(isFoe?monsters:areas)[i];
  $('title').textContent=label;
  $('panel').innerHTML='<img class="gallery-large" alt="" src="assets/'+filename+'"><p>'+(unit?attribute(card)+'属性　'+rarity(card.rank)+'<br>'+skill(card).name+' ／ '+skill(card).text+'<br>リーダー：'+leadership(card).name+' ／ '+leadership(card).text:'')+'</p><button data-view="図鑑">図鑑に戻る</button>';
}
function render(expedition=null){
  $('power').textContent='⚔ 戦力 '+power();
  $('gold').textContent='● '+state.gold+' G　／　券 '+state.tickets;
  const route=expedition===null?null:expeditions[expedition];
  const foe=route?.foe??foeIndex();
  const foeName=route?relics[expedition].enemy:monsters[foe];
  const title=route?route.star+' ・ '+route.island:'第 '+state.floor+' 層 ・ '+areas[areaIndex()];
  $('stage').textContent=title+'　敵 '+(route?relics[expedition].power:enemy());
  const foes=$('foes');
  if(foes.dataset.stage!==foe+':'+foeName){
    foes.dataset.stage=foe+':'+foeName;
    foes.innerHTML='<figure><img alt="" src="assets/enemy-'+foe+'.png"><figcaption>'+foeName+'</figcaption></figure>';
  }
  const arena=document.querySelector('.arena');
  const stage=String(route?.stage??areaIndex());
  if(arena.dataset.stage!==stage){
    arena.dataset.stage=stage;
    arena.style.setProperty('--stage','url(assets/stage-'+stage+'.webp)');
  }
  $('stars').textContent=firstComplete()
    ?'第2章 '+chapterCount(FIRST_CHAPTER,expeditions.length)+' / 3'
    :'第1章 '+chapterCount(0,FIRST_CHAPTER)+' / 3';
  $('team').dataset.count=state.team.length;
  $('team').innerHTML=state.team.map(i=>{
    const u=state.units[i];
    return '<figure>'+portrait(u)+'<figcaption>'+name(u)+' Lv.'+level(u)+'</figcaption></figure>';
  }).join('');
  $('auto').textContent='自動周回 '+(state.auto?'ON':'OFF');
  $('auto').setAttribute('aria-pressed',state.auto);
  $('loot').textContent='宝箱 '+(state.loot===CAP?'MAX':state.loot+'分');
  $('fight').disabled=busy;
  $('dungeon').disabled=busy;
}
let activeExpedition=null;
function battle(expedition=null){
  if(busy||document.hidden)return;
  if(expedition!==null&&(!expeditions[expedition]||expeditionLock(expedition)))return;
  if(expedition!==null&&dialog.open)dialog.close();
  busy=true;
  activeExpedition=expedition;
  const isDungeon=expedition!==null;
  const floor=state.floor;
  const allyPower=isDungeon?combatPower(expedition):power();
  const win=allyPower>=(isDungeon?relics[expedition].power:enemy());
  render(expedition);
  const arena=document.querySelector('.arena');
  arena.classList.add('hit');
  $('effect').textContent=(isDungeon?'守護者と交戦中':'探索隊が攻撃')+'　戦力 '+allyPower;
  setTimeout(()=>{
    accrue();
    let result;
    if(isDungeon){
      const item=relics[expedition];
      result=item.enemy+'に敗北';
      if(win&&restored(expedition)){
        const repeatGold=expeditions[expedition].floor?60:30;
        state.gold+=repeatGold;
        result='再探索成功　+'+repeatGold+' G';
      }else if(win){
        state.owned.push(shopSize+expedition);
        result=expeditions[expedition].star+'を復元 ・ '+item.name+'を入手';
        if(expedition===FIRST_CHAPTER-1&&firstComplete())result+=' ／ 第1章完了';
        if(expedition===expeditions.length-1)result+=' ／ 星の裂け目を封印';
      }
    }else{
      state.team.forEach(i=>{state.units[i].xp+=win?2:1;});
      state.gold+=win?12:3;
      const milestone=win&&floor%5===0;
      if(win)state.floor++;
      if(milestone)state.tickets++;
      result='第 '+floor+' 層 '+(win?'勝利　+12 G':'敗北　+3 G')+(milestone?'・券 +1':'');
    }
    record(result);
    $('effect').textContent=result;
    arena.classList.remove('hit');
    busy=false;
    activeExpedition=null;
    render(expedition);
  },isDungeon?1400:600);
}
function open(next,note=''){
  view=next;
  dialog.classList.toggle('formation-dialog',next==='編成');
  $('title').textContent=view;
  const p=$('panel');
  const contents={
    '編成':formation,
    '武器発掘':dungeonMenu,
    '装備':equipment,
    'ガチャ':gachaPanel,
    '図鑑':gallery,
    '戦歴':()=>state.log.length?state.log.map(l=>'<div class="entry"></div>').join(''):'<p>戦闘やガチャの記録がここに残ります。</p>',
    '放置報酬':()=>'<p>蓄積 '+state.loot+'分 ／ 最大8時間</p><progress max="480" value="'+state.loot+'"></progress><p>受け取り額 '+state.loot*rate()+' G</p><button class="primary" id="claim" '+(!state.loot?'disabled':'')+'>受け取る</button>',
    '更新':()=>'<p>プレイ中のバージョン '+VERSION+'</p>'
  };
  p.innerHTML=contents[view]();
  if(view==='戦歴')p.querySelectorAll('.entry').forEach((row,i)=>{row.textContent=state.log[i]});
  if(note){const message=document.createElement('p');message.className='note';message.setAttribute('role','status');message.textContent=note;p.prepend(message)}
  if(!dialog.open)dialog.showModal();
}
function gachaPanel(){
  return '<p>所持チケット '+state.tickets+' 枚 ／ '+state.gold+' G</p>'+
    '<p>通常 94.5% ・ ★6 5% ・ ★∞ 0.5%<br>同じキャラも別個体として加入します。<br>5層を突破するごとにチケット1枚を獲得します。</p>'+
    '<button class="primary" data-draw="tickets" '+(!state.tickets?'disabled':'')+'>チケット1枚で引く</button>'+
    '<button class="primary" data-draw="gold" '+(state.gold<GACHA_COST?'disabled':'')+'>'+GACHA_COST+' Gで引く</button>';
}
function draw(currency){
  const cost=currency==='tickets'?1:GACHA_COST;
  if(state[currency]<cost)return;
  state[currency]-=cost;
  const roll=Math.random();
  const rank=roll<0.005?7:roll<0.055?6:3;
  const pool=roster.filter(entry=>entry.rank===rank);
  const unit={...pool[Math.floor(Math.random()*pool.length)],atk:rank===7?44:rank===6?34:20,xp:0};
  state.units.push(unit);
  if(state.team.length<MAX_TEAM)state.team.push(state.units.length-1);
  const result=rarity(rank)+' '+name(unit)+' が仲間になりました。';
  record(result);
  render();
  open('ガチャ',result);
  const picture=document.createElement('img');
  picture.className='gacha-result';
  picture.src='assets/'+art(unit)+'.webp';
  picture.alt=name(unit);
  $('panel').prepend(picture);
}
function equip(i,unitIndex){
  const u=state.units[unitIndex];
  const cost=20+i*8;
  const owned=state.owned.includes(i);
  if(!owned&&i>=shopSize)return;
  if(!owned&&state.gold<cost){open('装備','Gが足りません。');return;}
  if(!owned){state.gold-=cost;state.owned.push(i);gearTab='inventory';}
  state.units.forEach(ally=>{if(ally.gear===i)ally.gear=null;});
  u.gear=i;
  record(name(u)+'が'+gear[i]+'を装備');
  render();
  open('装備',gear[i]+'を装備しました。');
}
async function update(){
  open('更新','最新版を確認中…');
  try{
    const response=await fetch('version.json?t='+Date.now(),{cache:'no-store'});
    if(!response.ok)throw new Error();
    const {version}=await response.json();
    if(!/^\d+\.\d+\.\d+$/.test(version))throw new Error();
    if(!dialog.open||view!=='更新')return;
    if(version===VERSION){open('更新','このバージョンが公開中の最新版です。');return;}
    open('更新','公開中のバージョン '+version+' を読み込みます。');
    const button=document.createElement('button');
    button.className='primary';
    button.textContent='最新版を読み込む';
    button.onclick=()=>{save();const url=new URL(location.href);url.searchParams.set('v',version);location.replace(url.href);};
    $('panel').append(button);
  }catch{
    if(dialog.open&&view==='更新')open('更新','確認できませんでした。公開URLで再試行してください。');
  }
}
document.addEventListener('click',e=>{
  const button=e.target.closest('button');
  if(!button)return;
  if(button.dataset.view){
    if(busy)return;
    if(button.dataset.view==='編成')replaceSlot=null;
    open(button.dataset.view);
  }
  if(button.dataset.delve!==undefined)battle(Number(button.dataset.delve));
  if(button.dataset.gearTab){gearTab=button.dataset.gearTab;open('装備');}
  if('unequip' in button.dataset){state.units[wearer].gear=null;save();render();open('装備','装備を外しました。');}
  if(button.dataset.lead!==undefined){
    const slot=Number(button.dataset.lead);
    [state.team[0],state.team[slot]]=[state.team[slot],state.team[0]];
    replaceSlot=null;save();render();open('編成');
  }
  if(button.dataset.wearer!==undefined){wearer=Number(button.dataset.wearer);open('装備');}
  if(button.dataset.gallery){galleryTab=button.dataset.gallery;open('図鑑');}
  if(button.dataset.card!==undefined)showCard(Number(button.dataset.card));
  if(button.dataset.replace!==undefined){
    const slot=Number(button.dataset.replace);
    replaceSlot=replaceSlot===slot?null:slot;
    open('編成',replaceSlot===null?'':'控えから交代する仲間を選んでください。');
  }
  if(button.dataset.remove!==undefined&&state.team.length>1){
    state.team.splice(Number(button.dataset.remove),1);
    replaceSlot=null;save();render();open('編成');
  }
  if(button.dataset.reserve!==undefined){
    const i=Number(button.dataset.reserve);
    if(state.team.includes(i))return;
    if(replaceSlot!==null)state.team[replaceSlot]=i;
    else if(state.team.length<MAX_TEAM)state.team.push(i);
    else {open('編成','先に出撃枠の「交代」を押してください。');return;}
    replaceSlot=null;save();render();open('編成');
  }
  if(button.dataset.gear!==undefined)equip(Number(button.dataset.gear),wearer);
  if(button.dataset.draw)draw(button.dataset.draw);
  if(button.id==='claim'){
    accrue();
    const amount=state.loot*rate();
    state.gold+=amount;state.loot=0;
    record('放置報酬 '+amount+' G を受け取り');
    render();open('放置報酬',amount+' G を受け取りました。');
  }
});
document.addEventListener('change',e=>{
  if(e.target.id==='teamFilter')teamFilter=e.target.value;
  else if(e.target.id==='teamSort')teamSort=e.target.value;
  else return;
  open('編成');
});
$('fight').onclick=()=>battle();
$('auto').onclick=()=>{state.auto=!state.auto;save();render();if(state.auto&&!dialog.open)battle();};
$('loot').onclick=()=>{if(accrue())save();render();open('放置報酬');};
$('update').onclick=update;
document.addEventListener('visibilitychange',()=>{if(accrue())save();render(activeExpedition);});
setInterval(()=>{
  if(accrue()){save();render(activeExpedition);if(dialog.open&&view==='放置報酬')open(view);}
  if(state.auto&&!dialog.open)battle();
},4300);
accrue();save();render();
$('effect').textContent='探索先を選んで、星図を復元しよう';
