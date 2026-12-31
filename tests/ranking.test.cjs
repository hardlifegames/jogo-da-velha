'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {HISTORY_KEY,cleanName,nameKey,normalizeMatch,mergeMatches,createHistory,buildRanking,streakLabel,winRate,playerNames}=require('../assets/ranking.js');
let seq=0;
const local=(x,o,winner,at=++seq)=>({id:'local-'+at,at,mode:'local',x,o,winner});
const solo=(x,winner,level='medium',at=++seq)=>({id:'solo-'+at,at,mode:'solo',level,x,o:'',winner});
const find=(items,name)=>items.find(p=>p.key===nameKey(name));
const fixture=()=>[
  local('Masters Blaster','Noob 01','X'),
  local('Noob 01',' masters  blaster ','O'),
  local('Masters Blaster','Noob 01','draw'),
  local('Masters Blaster','Noob 01','O'),
  solo('Masters Blaster','X','easy'),
  solo('Masters Blaster','O','hard')
];
test('mode filters and both local players get inverse results; role swaps keep the same identity',()=>{
  const records=fixture(),rank=buildRanking(records,'local');
  assert.equal(rank.length,2);
  const m=find(rank,'Masters Blaster'),n=find(rank,'Noob 01');
  assert.deepEqual([m.stats.played,m.stats.wins,m.stats.draws,m.stats.losses,m.stats.points],[4,2,1,1,7]);
  assert.deepEqual([n.stats.played,n.stats.wins,n.stats.draws,n.stats.losses,n.stats.points],[4,1,1,2,4]);
  assert.equal(rank[0].key,nameKey('Masters Blaster'));
  const general=find(buildRanking(records),'Masters Blaster');
  assert.deepEqual([general.stats.played,general.stats.wins,general.stats.draws,general.stats.losses,general.stats.points],[6,3,1,2,10]);
  const soloRank=buildRanking(records,'solo');
  assert.equal(soloRank.length,1);assert.equal(soloRank[0].stats.losses,1);assert.equal(soloRank[0].stats.wins,1);
});
test('streaks calculated chronologically, per mode and opponent; draw interrupts wins',()=>{
  const records=fixture(),m=find(buildRanking(records.slice().reverse(),'local'),'Masters Blaster');
  assert.equal(m.stats.bestWins,2);assert.equal(m.stats.bestLosses,1);assert.equal(m.stats.currentType,'L');assert.equal(m.stats.currentCount,1);
  assert.equal(streakLabel(m.stats),'1 derrota');assert.equal(winRate(m.stats),50);
  assert.deepEqual(m.stats.last,['W','W','D','L']);assert.equal(m.groups.size,1);
  const n=find(buildRanking(records,'local'),'Noob 01');assert.equal(n.stats.bestLosses,2);
  const general=find(buildRanking(records),'Masters Blaster');assert.equal(general.groups.size,3);
});
test('guests never rank, named player still receives result, user names are safe and normalized',()=>{
  assert.equal(cleanName('  Nome   de teste  '),'Nome de teste');
  assert.equal(nameKey(' MÁSTER '),nameKey('máster'));
  assert.equal(normalizeMatch(local('','', 'draw')),null);
  assert.equal(normalizeMatch(local('Jogador','jogador','X')),null);
  assert.equal(normalizeMatch(solo('','O')),null);
  const records=[local('Guest:','', 'X'),local('Guest:','guest:','X'),local('Guest:','Outro','O')];
  const rank=buildRanking(records);
  assert.equal(rank.length,2);assert.equal(find(rank,'Guest:').stats.played,2);
  assert.equal(find(rank,'Guest:').groups.size,2);
  assert.deepEqual(playerNames(records),['Guest:','Outro']);
});
test('duplicate IDs are ignored, damaged records excluded, results persist and combine tabs',()=>{
  const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
  const m1=local('A','B','X'),m2=solo('A','draw','hard');
  const first=createHistory(storage),second=createHistory(storage);
  assert.equal(first.append(m1).persisted,true);
  assert.equal(second.append(m2).persisted,true);
  assert.equal(first.list().length,2);
  first.append(m1);assert.equal(first.list().length,2);
  assert.equal(mergeMatches([m1,{bad:'record'}],[m1,m2]).length,2);
  assert.equal(createHistory(storage).list().length,2);
  assert.equal(JSON.parse(map.get(HISTORY_KEY)).matches.length,2);
});
test('quota failure keeps pending results in memory and warns; invalid saved history is not overwritten',()=>{
  const m=local('A','B','O');
  const full={getItem:()=>null,setItem(){throw new Error('quota')}};
  const history=createHistory(full);
  assert.deepEqual(history.append(m),{recorded:true,persisted:false});
  assert.equal(history.list().length,1);assert.equal(history.healthy,false);
  let attempted=false;
  const corrupt={getItem:()=>'{',setItem(){attempted=true;}};
  const other=createHistory(corrupt);
  assert.equal(other.append(m).persisted,false);assert.equal(attempted,false);
});
