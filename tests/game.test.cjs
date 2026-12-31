'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {outcome,chooseMove,validScore,initGame}=require('../assets/game.js');
const {HISTORY_KEY,buildRanking}=require('../assets/ranking.js');

test('all eight winning lines, draws and ongoing games',()=>{
  for(const line of [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]]){
    const b=Array(9).fill('');line.forEach(i=>b[i]='X');
    assert.deepEqual(outcome(b),{winner:'X',line});
  }
  assert.equal(outcome(['X','O','X','X','O','O','O','X','X']).winner,'draw');
  assert.equal(outcome(Array(9).fill('')),null);
});
test('medium difficulty wins, blocks and does not mutate board',()=>{
  for(const [board,move] of [[['X','X','','','O','','','',''],2],[['O','O','','X','X','','','',''],2]]){
    const before=board.slice();assert.equal(chooseMove(board,'medium'),move);assert.deepEqual(board,before);
  }
});
test('hard AI cannot lose against any possible human move (deterministic tie selection)',()=>{
  let finals=0;
  function walk(b,turn){
    const r=outcome(b);
    if(r){assert.notEqual(r.winner,'X');finals++;return;}
    if(turn==='O'){
      const before=b.slice(),i=chooseMove(b,'hard',()=>0);
      assert.deepEqual(b,before);assert.equal(b[i],'');
      b[i]='O';walk(b,'X');b[i]='';
    }else{
      for(let i=0;i<9;i++)if(!b[i]){b[i]='X';walk(b,'O');b[i]='';}
    }
  }
  walk(Array(9).fill(''),'X');assert.ok(finals>500);
});
test('invalid persisted scores are rejected',()=>{
  assert.equal(validScore({X:0,O:0,draw:0}),true);
  assert.equal(validScore({X:-1,O:0,draw:0}),false);
  assert.equal(validScore({X:'1',O:0,draw:0}),false);
});
function fakeElement(){
  const classes=new Set();
  return {attrs:{},dataset:{},hidden:false,disabled:false,textContent:'',value:'',events:{},open:false,
    firstElementChild:{className:''},children:[],style:{setProperty(){}},
    classList:{toggle(k,on){if(on)classes.add(k);else classes.delete(k)},contains(k){return classes.has(k)}},
    setAttribute(k,v){this.attrs[k]=v;},removeAttribute(k){delete this.attrs[k];},addEventListener(k,fn){this.events[k]=fn;},
    click(){if(!this.disabled)this.events.click?.({preventDefault(){}});},
    focus(){},showModal(){this.open=true;},close(){this.open=false;},replaceChildren(){this.children=[];},append(p){this.children.push(p);}};
}
test('UI rounds, score persistence, CPU timer cancellation and navigation',()=>{
  const ids=new Map(),get=id=>{if(!ids.has(id))ids.set(id,fakeElement());return ids.get(id)};
  const cells=Array.from({length:9},fakeElement);
  const levels=['easy','medium','hard'].map(level=>Object.assign(fakeElement(),{dataset:{level}}));
  const timers=new Map(),storage=new Map();let id=0;
  const rankFilters=['all','local','solo'].map(rank=>Object.assign(fakeElement(),{dataset:{rank}}));
  const doc={getElementById:get,querySelectorAll:s=>s==='.cell'?cells:s==='[data-level]'?levels:rankFilters,createElement:fakeElement};
  const win={localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
    setTimeout(fn){timers.set(++id,fn);return id;},clearTimeout(key){timers.delete(key)},scrollTo(){},
    matchMedia:()=>({matches:true})};
  initGame(doc,win);
  const submit=()=>get('setup-form').events.submit({preventDefault(){}});
  function start(mode,x='',o=''){
    get('start-'+mode).click();assert.equal(get('setup').open,true);
    get('name-x').value=x;get('name-o').value=o;submit();
  }
  get('start-local').click();get('name-x').value='Master';get('name-o').value='master';submit();
  assert.equal(get('setup').open,true);assert.equal(get('setup-error').hidden,false);
  get('name-o').value='Noob';submit();
  assert.equal(get('home').hidden,true);assert.equal(get('setup').open,false);
  for(const i of [0,3,1,4,2])cells[i].click();
  assert.equal(get('status').textContent,'Master venceu!');
  assert.equal(get('score-x').textContent,1);
  assert.ok(cells.every(c=>c.disabled));
  assert.ok(cells[0].classList.contains('winning'));
  let history=JSON.parse(storage.get(HISTORY_KEY)).matches;
  assert.equal(history.length,1);assert.equal(history[0].winner,'X');assert.equal(history[0].x,'Master');assert.equal(history[0].o,'Noob');
  get('new').click();assert.ok(cells.every(c=>!c.disabled));assert.equal(get('score-x').textContent,1);
  get('back').click();start('solo','Master');cells[0].click();
  assert.ok(cells.every(c=>c.disabled));
  const pending=[...timers.values()][0];timers.clear();pending();
  assert.equal(cells.filter(c=>c.dataset.mark==='O').length,1);
  get('new').click();cells[0].click();get('back').click();
  assert.equal(timers.size,0);
  start('local','Master','Noob');
  assert.equal(get('score-x').textContent,0);
  for(const i of [0,3,1,4,2])cells[i].click();
  get('reset').click();assert.equal(get('score-x').textContent,0);
  history=JSON.parse(storage.get(HISTORY_KEY)).matches;
  assert.equal(history.length,2);
  const top=buildRanking(history,'local')[0];
  assert.equal(top.name,'Master');assert.equal(top.stats.wins,2);assert.equal(top.stats.bestWins,2);
  get('back').click();get('open-ranking').click();
  assert.equal(get('ranking').hidden,false);
  rankFilters[2].click();assert.equal(rankFilters[2].attrs['aria-pressed'],'true');
  get('ranking-back').click();assert.equal(get('home').hidden,false);
  start('solo','Master');
  for(let n=0;n<9&&cells.some(c=>!c.disabled);n++){
    const next=cells.find(c=>!c.disabled);next.click();
    if(timers.size){const cb=[...timers.values()][0];timers.clear();cb();}
  }
  history=JSON.parse(storage.get(HISTORY_KEY)).matches;
  assert.equal(history.length,3);assert.equal(history[2].mode,'solo');
  assert.ok(['X','O','draw'].includes(history[2].winner));
  get('result-ranking').click();assert.equal(get('ranking').hidden,false);
  assert.equal(rankFilters[2].attrs['aria-pressed'],'true');
  get('ranking-back').click();
  start('local','','');
  for(const i of [0,3,1,4,2])cells[i].click();
  assert.equal(JSON.parse(storage.get(HISTORY_KEY)).matches.length,3);
});
