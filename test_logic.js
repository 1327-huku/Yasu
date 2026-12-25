const fs=require('fs'), vm=require('vm');
const ctx={console, Math, Date, JSON, btoa:(s)=>Buffer.from(s,'binary').toString('base64'), atob:(s)=>Buffer.from(s,'base64').toString('binary'), unescape, escape, encodeURIComponent, decodeURIComponent, localStorage:{_d:{},getItem(k){return this._d[k]||null},setItem(k,v){this._d[k]=v},removeItem(k){delete this._d[k]}}};
vm.createContext(ctx);
let code=fs.readFileSync('js/data.js','utf8')+'\n'+fs.readFileSync('js/game.js','utf8')+'\n;this.Game=Game;this.CROPS=CROPS;this.ACHIEVEMENTS=ACHIEVEMENTS;this.CROP_ORDER=CROP_ORDER;this.GRID=GRID;';
vm.runInContext(code,ctx);
const {Game,CROPS,CROP_ORDER}=ctx;
const ev={}; for(const e of ['toast','levelup','ach','harvest','newday','sell','order']) Game.on(e,d=>{ev[e]=(ev[e]||0)+1; if(e==='levelup'||e==='ach') console.log(' ',e,JSON.stringify(d.name||d)); });
Game.init();
let S=Game.get();
console.log('start coins',S.coins,'lv',Game.level(),'season',Game.season());
// simple bot: each frame step 1/120/60 days
function botStep(){
  const lv=Game.level();
  const crops=CROP_ORDER.filter(c=>CROPS[c].lv<=lv && CROPS[c].seasons.includes(Game.season()));
  const crop=crops.length?crops[crops.length-1]:'turnip';
  const sel={crop:(S.coins<CROPS[crop].seed*4?'turnip':crop),decor:'bench'};
  const n=Game.landSize(), lo=(12-n)/2;
  for(let j=lo;j<lo+n;j++)for(let i=lo;i<lo+n;i++){ Game.useTool('auto',i,j,sel); Game.useTool('auto',i,j,sel); }
  Game.sellAll();
  // buy upgrades
  for(const k of ['land','range','storage']) Game.buyUpgrade(k);
  for(const a of ['chicken','sheep','cow']) Game.buyAnimal(a);
  Game.hireHelper();
  for (const o of S.orders.keys()) Game.deliver(o);
  for(const a of S.animals) Game.pet(a.id);
}
for(let d=0; d<140; d++){
  for(let f=0; f<4; f++){ botStep(); for(let k=0;k<25;k++) Game.tick(0.01); }
  if(d%14===13){ console.log('day',S.day,Game.season(),'coins',S.coins,'lv',Game.level(),'xp',S.xp,'harv',S.stats.harvest,'animals',S.animals.length,'ser',Game.serenity(),'inv',Game.used(),'/',Game.capacity(),'earned',S.stats.earned); }
}
console.log(ev);
const code2=Game.exportCode(); console.log('export len',code2.length, !!Game.parseCode(code2));
console.log('ach',Object.keys(S.ach).length);
