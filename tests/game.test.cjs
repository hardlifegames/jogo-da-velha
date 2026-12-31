'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {outcome,chooseMove,validScore,initGame}=require('../assets/game.js');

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
  return {attrs:{},dataset:{},hidden:false,disabled:false,textContent:'',events:{},
    firstElementChild:{className:''},children:[],style:{setProperty(){}},
    classList:{toggle(k,on){if(on)classes.add(k);else classes.delete(k)},contains(k){return classes.has(k)}},
    setAttribute(k,v){this.attrs[k]=v;},addEventListener(k,fn){this.events[k]=fn;},
    click(){if(!this.disabled)this.events.click?.({preventDefault(){}});},
    focus(){},replaceChildren(){this.children=[];},append(p){this.children.push(p);}};
}
test('UI rounds, score persistence, CPU timer cancellation and navigation',()=>{
  const ids=new Map(),get=id=>{if(!ids.has(id))ids.set(id,fakeElement());return ids.get(id)};
  const cells=Array.from({length:9},fakeElement);
  const levels=['easy','medium','hard'].map(level=>Object.assign(fakeElement(),{dataset:{level}}));
  const timers=new Map(),storage=new Map();let id=0;
  const doc={getElementById:get,querySelectorAll:s=>s==='.cell'?cells:levels,createElement:fakeElement};
  const win={localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
    setTimeout(fn){timers.set(++id,fn);return id;},clearTimeout(key){timers.delete(key)},scrollTo(){},
    matchMedia:()=>({matches:true})};
  initGame(doc,win);
  get('start-local').click();
  assert.equal(get('home').hidden,true);
  for(const i of [0,3,1,4,2])cells[i].click();
  assert.equal(get('status').textContent,'Jogador X venceu!');
  assert.equal(get('score-x').textContent,1);
  assert.ok(cells.every(c=>c.disabled));
  assert.ok(cells[0].classList.contains('winning'));
  get('new').click();
  assert.ok(cells.every(c=>!c.disabled));
  assert.equal(get('score-x').textContent,1);
  get('back').click();get('start-solo').click();cells[0].click();
  assert.ok(cells.every(c=>c.disabled));
  const pending=[...timers.values()][0];timers.clear();pending();
  assert.equal(cells.filter(c=>c.dataset.mark==='O').length,1);
  get('new').click();cells[0].click();get('back').click();
  assert.equal(timers.size,0);
  get('start-local').click();
  assert.equal(get('score-x').textContent,1);
  get('reset').click();assert.equal(get('score-x').textContent,0);
  assert.equal(JSON.parse(storage.get('hardlife-tic-tac-toe-v1')).local.X,0);
});
