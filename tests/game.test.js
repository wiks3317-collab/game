/* jsdom 測試：node game.test.js（需先 npm install，或 NODE_PATH 指向已有 jsdom）
   CI 掛載方式（需手動改 workflow，Muse 無 workflows 權限）：
   在 ci.yml 加步驟：cd tests && npm install && npm test */
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');
// index.html 已拆分：把 data.js/app.js 內嵌回來給 jsdom（jsdom 不載本地外部檔）
let html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
for (const f of ['data.js', 'app.js']) {
  const code = fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  html = html.replace(new RegExp('<script src="' + f.replace('.', '\\.') + '(\\?[^"]*)?"></script>'),
    '<script>\n' + code.replace(/<\/script>/g, '<\\/script>') + '\n</script>');
}
let pass = 0, fail = 0;
function ok(name, cond) {
  if (cond) { pass++; console.log('PASS', name); }
  else { fail++; console.log('FAIL', name); }
}
const vc = new VirtualConsole(); vc.on('jsdomError', () => {});
const dom = new JSDOM(html, {
  runScripts: 'dangerously', url: 'https://example.com/game/',
  pretendToBeVisual: true, virtualConsole: vc,
  beforeParse(w) {
    w.HTMLCanvasElement.prototype.getContext =
      () => new Proxy({}, { get: () => () => {}, set: () => true });
  }
});
const w = dom.window;
const sleep = ms => new Promise(r => setTimeout(r, ms));
// 輪詢等待條件成立，避免固定 sleep 在負載下等不到計時器造成 flaky
async function waitFor(cond, timeout = 15000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    try { if (cond()) return true; } catch (e) {}
    await sleep(25);
  }
  try { return !!cond(); } catch (e) { return false; }
}
(async () => {
  await waitFor(() => /^玩家\d{3}$/.test(w.document.getElementById('myName').value));
  ok('auto random name', /^玩家\d{3}$/.test(w.document.getElementById('myName').value));
  w.document.getElementById('myName').value = '測試員';
  w.document.getElementById('demoBtn').click();
  await waitFor(() => w.state && w.state.players.length === 4);
  ok('demo starts', w.state && w.state.players.length === 4);
  ok('state version', w.state.v === w.STATE_V);

  // 1. ID 白名單 + emoji grapheme
  const evil = w.sanitizePlayer({ id: 'x" onclick="alert(1)', name: '壞人', emoji: '👨‍👩‍👧‍👦' });
  ok('evil id replaced', /^[A-Za-z0-9_-]{1,40}$/.test(evil.id));
  ok('emoji grapheme intact', evil.emoji === '👨‍👩‍👧‍👦');

  // 2. 重連 remap 全結構
  w.eval(`hostGameType="undercover";hostStartParty();`);
  await waitFor(() => w.state && w.state.phase === 'undercover');
  const victim = w.state.players[1];
  const oldId = victim.id;
  w.eval(`remapPlayerId("${oldId}","newId123");`);
  ok('remap players', !!w.playerById('newId123'));
  ok('remap uc alive/order', w.state.uc.alive.includes('newId123')
     && w.state.uc.order.includes('newId123'));
  ok('remap hostUcWords', !!w.eval(`hostUcWords["newId123"]`));
  ok('remap selectedIds', w.state.selectedIds.includes('newId123'));
  ok('no old id left in state', !JSON.stringify(w.state).includes('"' + oldId + '"'));
  w.eval('hostNextRound();');

  // 8. 鎖房開關 UI
  ok('lock button in lobby', !!w.document.getElementById('lockBtn'));
  w.document.getElementById('lockBtn').click();
  ok('locked on', w.state.locked === true);
  w.document.getElementById('lockBtn').click();
  ok('locked off', w.state.locked === false);

  // 5. 猜拳防改招 + 4. 離線不卡流程
  w.eval('hostGameType="rps";hostStartParty();');
  await waitFor(() => w.state && w.state.phase === 'battle');
  const ids = w.state.selectedIds.slice();
  w.eval(`handleAction("${ids[1]}",{type:"pick",value:"rock"});`);
  w.eval(`handleAction("${ids[1]}",{type:"pick",value:"paper"});`);
  ok('rps cannot change', w.state.picks[ids[1]] === 'rock');
  // 讓一位離線且未出拳，其餘出完應直接結算
  const offId = ids[ids.length - 1];
  w.eval(`playerById("${offId}").online=false;`);
  ids.slice(0, -1).forEach(id => {
    if (w.state.picks[id] === undefined)
      w.eval(`handleAction("${id}",{type:"pick",value:"scissors"});`);
  });
  ok('offline rps settles', w.state.phase === 'battleResult'
     && w.state.losers.includes(offId));
  w.eval('playerById("' + offId + '").online=true;hostNextRound();');

  // 7. 題目 used 不重複
  const seen = new Set(); let dup = false;
  for (let i = 0; i < 20; i++) {
    const q = w.eval('pickUnused(QUIZ_QS,"quiz")');
    if (seen.has(q[0])) dup = true;
    seen.add(q[0]);
  }
  ok('quiz no repeat in 20 draws', !dup && seen.size === 20);

  // 6. 倒數 tick 元素
  w.eval('hostGameType="describe";hostStartParty();');
  await waitFor(() => w.state && w.state.phase === 'describe');
  ok('countdown span exists', !!w.document.querySelector('.countdown'));
  w.eval('hostNextRound();');

  // demoAuto 仍可玩：td 轉盤
  w.eval('hostGameType="td";hostSpin();');
  ok('td spin reaches choose', await waitFor(() => w.state.phase === 'choose', 15000));


  // 8. 主持人快照：存/讀/過期/秘密不入存/降級
  w.eval(`demoMode=false;state.roomCode="123456";state.phase="undercover";
    hostUcWords={};hostUcWords[myId]="秘密詞XYZ";hostLiarDice={};hostLiarDice[myId]=[6,6,6];
    saveSnapshot();`);
  const raw = w.localStorage.getItem('party-host-snapshot');
  ok('snapshot saved', !!raw);
  ok('snapshot has no secrets', raw && !raw.includes('秘密詞XYZ')
     && !raw.includes('hostUcWords') && !raw.includes('hostLiarDice'));
  const snap = w.eval('readSnapshot()');
  ok('snapshot readable', !!snap && snap.code === '123456'
     && snap.state.players.length === w.state.players.length);
  ok('secret phase downgrades', w.eval(
    'downgradeRestoredState({phase:"undercover",selectedIds:["x"],uc:{}})') === true);
  ok('lobby phase kept', w.eval(
    'downgradeRestoredState({phase:"lobby"})') === false);
  ok('elim spinning reset', w.eval(
    '(function(){var st={phase:"elim",elim:{spinning:true}};'
    + 'downgradeRestoredState(st);return st.elim.spinning===false;})()'));
  // 過期清除
  w.eval(`(function(){var s=JSON.parse(localStorage.getItem(SNAP_KEY));
    s.savedAt=Date.now()-7*60*60*1000;
    localStorage.setItem(SNAP_KEY,JSON.stringify(s));})();`);
  ok('expired snapshot cleared', w.eval('readSnapshot()') === null
     && w.localStorage.getItem('party-host-snapshot') === null);
  // 恢復入口顯示
  w.eval('saveSnapshot();showRestoreBox();');
  ok('restore box shows', !w.document.getElementById('restoreBox').hidden
     && w.document.getElementById('restoreText').textContent.includes('123456'));
  w.eval('clearSnapshot();showRestoreBox();');
  ok('discard hides restore box',
     w.document.getElementById('restoreBox').hidden);
  w.eval('demoMode=true;state.roomCode="試玩";');

  // 玩家自主出題：quiz custom 流程（demoAuto 自動投稿、出題者跳過作答）
  w.eval('hostCustomQMode="custom";hostQCountMode="total";hostQCount=3;hostGameType="quiz";hostStartParty();');
  await waitFor(() => w.state.phase === 'quiz' && w.state.quiz.stage === 'submit'
     && w.state.quiz.submitCount >= 3); // demoAuto 延遲 900+i*650ms，輪詢等投稿齊
  ok('quiz submit stage', w.state.phase === 'quiz' && w.state.quiz.stage === 'submit');
  ok('demo auto submitted', w.state.quiz.submitCount >= 3
     && w.state.quiz.submittedIds.length >= 3);
  ok('quiz answer not in state', !JSON.stringify(w.state).includes('玉山')
     || w.state.quiz.stage === 'submit');
  w.eval('handleSubmitCustomQ(myId,{q:"主持人題",answer:"甲",wrong1:"乙",wrong2:"丙"});hostStartCustomQs();');
  await waitFor(() => w.state.quiz.stage === 'answer');
  ok('quiz custom started (guarantee>total)', w.state.quiz.stage === 'answer' && w.state.quiz.total === 4);
  for (let round = 0; round < 4; round++) {
    const author = w.state.quiz.authorId;
    const ans = w.eval('hostQuizAnswer');
    w.state.selectedIds.filter(id => id !== author).forEach(id => {
      if (w.state.quiz.answers[id] === undefined)
        w.eval(`handleAction("${id}",{type:"quizAnswer",value:${ans}});`);
    });
    ok('quiz round ' + (round + 1) + ' revealed, author skipped',
       w.state.quiz.stage === 'reveal'
       && (author === null || w.state.quiz.answers[author] === undefined));
    if (round < 3) w.eval('hostQuizNext();');
  }
  ok('quiz custom finished 4 rounds', w.state.quiz.round === 4);
  w.eval('hostNextRound();');

  // either mix：投稿不足題庫補滿
  w.eval('hostCustomQMode="mix";hostQCountMode="total";hostQCount=5;hostGameType="either";hostStartParty();');
  await waitFor(() => w.state.either && w.state.either.stage === 'submit'
     && w.state.either.submitCount >= 3);
  ok('either submit stage', w.state.either.stage === 'submit'
     && w.state.either.submitCount >= 3);
  w.eval('hostStartCustomQs();');
  await waitFor(() => w.state.either.stage === 'vote');
  ok('either mix filled to 5', w.state.either.stage === 'vote'
     && w.state.either.total === 5 && w.eval('hostQQueue.length') === 4);
  w.state.selectedIds.forEach(id => {
    if (!w.state.either.votedIds.includes(id))
      w.eval(`handleAction("${id}",{type:"eitherVote",value:"a"});`);
  });
  ok('either vote revealed', w.state.either.stage === 'reveal');
  w.eval('hostCustomQMode="bank";hostNextRound();');

  // 總題數保底＋先搶先贏：快手多投被採用、慢手保底 1 題
  w.eval('hostCustomQMode="custom";hostQCountMode="total";hostQCount=5;hostGameType="either";hostStartParty();');
  await waitFor(() => w.state && w.state.phase === 'either');
  w.eval('hostCustomQs=[];state.either.submittedIds=[];state.either.submitCount=0;');
  const ids5 = w.state.selectedIds.slice();
  // ids5[0] 連投 3 題（最快），其他人各 1 題；總數 5、4 人保底 4，剩 1 名額給最快的第 2 題
  w.eval(`handleSubmitCustomQ("${ids5[0]}",{a:"快1",b:"慢1"});
          handleSubmitCustomQ("${ids5[0]}",{a:"快2",b:"慢2"});
          handleSubmitCustomQ("${ids5[0]}",{a:"快3",b:"慢3"});
          handleSubmitCustomQ("${ids5[1]}",{a:"乙1",b:"乙2"});
          handleSubmitCustomQ("${ids5[2]}",{a:"丙1",b:"丙2"});
          handleSubmitCustomQ("${ids5[3]}",{a:"丁1",b:"丁2"});`);
  w.eval('hostStartCustomQs();');
  const queueQs = [w.state.either.q].concat(w.eval('hostQQueue.map(function(x){return x.q;})'));
  ok('total mode guarantee+first-come', w.state.either.total === 5
     && queueQs.some(q => q[0] === '快1') && queueQs.some(q => q[0] === '快2')
     && !queueQs.some(q => q[0] === '快3')
     && queueQs.some(q => q[0] === '乙1') && queueQs.some(q => q[0] === '丁1'));
  w.eval('hostNextRound();');

  // 每人題數模式：每人 2 題、上限把關
  w.eval('hostCustomQMode="custom";hostQCountMode="per";hostQPer=2;hostGameType="either";hostStartParty();');
  await waitFor(() => w.state && w.state.phase === 'either');
  w.eval('hostCustomQs=[];state.either.submittedIds=[];state.either.submitCount=0;');
  ok('per mode target = 2 x players', w.state.either.total === 2 * w.state.selectedIds.length);
  const pid0 = w.state.selectedIds[0];
  w.eval(`handleSubmitCustomQ("${pid0}",{a:"一",b:"二"});
          handleSubmitCustomQ("${pid0}",{a:"三",b:"四"});
          handleSubmitCustomQ("${pid0}",{a:"五",b:"六"});`);
  ok('per mode cap 2 per player',
     w.eval(`hostCustomQs.filter(function(x){return x.pid==="${pid0}";}).length`) === 2);
  w.eval('hostCustomQMode="bank";hostQCountMode="total";hostNextRound();');

  // 團隊猜拳：分隊平均、跨隊計分、輸隊全員
  w.eval('hostGameType="teamRps";hostStartParty();');
  await waitFor(() => w.state && w.state.phase === 'battle');
  const reds = w.state.selectedIds.filter(id => w.state.teams[id] === 'red');
  const blues = w.state.selectedIds.filter(id => w.state.teams[id] === 'blue');
  ok('teamRps balanced teams', Math.abs(reds.length - blues.length) <= 1
     && reds.length + blues.length === w.state.selectedIds.length);
  w.eval(`state.teamRps.pairs.forEach(function(pair){
    state.picks[pair[0]]="rock";state.picks[pair[1]]="scissors";
    teamRpsMaybeNext();});`);
  ok('teamRps losing team all losers', w.state.phase === 'battleResult'
     && blues.every(id => w.state.losers.includes(id))
     && w.state.losers.length === blues.length);
  w.eval('hostNextRound();');

  // 團體連點：勝隊每人 +2，連點數不原值加積分
  w.eval('hostGameType="team";hostStartParty();');
  await waitFor(() => w.state && w.state.phase === 'battle');
  const beforePts = {};
  w.state.players.forEach(pl => beforePts[pl.id] = pl.points || 0);
  w.eval(`state.selectedIds.forEach(function(id){
    state.picks[id]=state.teams[id]==="red"?80:30;});judgeBattle();`);
  ok('team tap winners +2 only', w.state.phase === 'battleResult'
     && w.state.selectedIds.every(id => {
       const pl = w.state.players.find(x => x.id === id);
       const d = (pl.points || 0) - beforePts[id];
       return w.state.teams[id] === 'red' ? d === 2 : d === 0;
     }));
  w.eval('hostNextRound();');

  // 首頁小遊戲區存在
  ok('mini games grid exists', !!w.document.getElementById('miniGrid')
     && w.document.querySelectorAll('[data-mini]').length === 8);
  w.document.querySelector('[data-mini="dice"]').click();
  ok('mini dice opens', !!w.document.getElementById('miniDiceRoll'));
  w.document.getElementById('miniBackBtn').click();
  ok('mini back to grid', !w.document.getElementById('miniGrid').hidden);

  // 擲骰子數字炸彈：骰子數範圍、喊到目標輸、下一局輸家先擲
  w.eval('hostBombDice=999;hostGameType="diceBomb";hostStartParty();');
  await waitFor(() => w.state && w.state.phase === 'diceBomb');
  const dbN = w.state.selectedIds.length;
  ok('diceBomb dice count clamped to 2x players',
     w.state.diceBomb.diceCount === dbN * 2
     && w.state.diceBomb.dice.length === dbN * 2
     && w.state.diceBomb.target === w.state.diceBomb.dice.reduce((a, b) => a + b, 0));
  // 把目前數字推到目標前 1 點，輪到的人喊 +1 應爆炸
  w.eval('state.diceBomb.current=state.diceBomb.target-1;render();');
  const dbTurn = w.eval('diceBombCurrentId()');
  const dbDrinksBefore = w.playerById(dbTurn).drinks;
  w.eval(`handleAction("${dbTurn}",{type:"bombCount",value:1});`);
  ok('diceBomb caller hitting target loses',
     w.state.diceBomb.stage === 'done' && w.state.diceBomb.loserId === dbTurn
     && w.state.losers.includes(dbTurn)
     && w.playerById(dbTurn).drinks === dbDrinksBefore + 2);
  const dbOrderBefore = w.state.diceBomb.order.slice();
  w.eval('hostDiceBombNext();');
  ok('diceBomb next round loser starts',
     w.state.diceBomb.stage === 'play' && w.state.diceBomb.round === 2
     && w.eval('diceBombCurrentId()') === dbTurn);
  ok('diceBomb display order fixed across rounds (pointer moves, no re-sort)',
     JSON.stringify(w.state.diceBomb.order) === JSON.stringify(dbOrderBefore)
     && w.state.diceBomb.turn === dbOrderBefore.indexOf(dbTurn));
  w.eval('hostBombDice=0;hostNextRound();');

  // 撲克牌數字炸彈：牌面不進 broadcast state、喊中自己點數輸、揭曉
  w.eval('hostGameType="pokerBomb";hostStartParty();');
  await waitFor(() => w.state && w.state.phase === 'pokerBomb');
  ok('pokerBomb dealt to all participants',
     w.state.selectedIds.every(id => {
       const c = w.eval(`hostPokerCards["${id}"]`);
       return c && c.rank >= 1 && c.rank <= 13;
     }));
  const stateJson = JSON.stringify(w.state);
  ok('pokerBomb cards not in broadcast state',
     !stateJson.includes('"rank"') && !stateJson.includes('hostPokerCards'));
  ok('host view excludes own card',
     w.eval('myPokerView[myId]') === undefined
     && w.state.selectedIds.filter(id => id !== w.myId)
        .every(id => !!w.eval(`myPokerView["${id}"]`)));
  // 主持人先喊（主持人在參加者中時）
  if (w.state.selectedIds.includes(w.myId))
    ok('pokerBomb host starts', w.eval('pokerBombCurrentId()') === w.myId);
  // 讓輪到的人喊中自己的點數：把 current 設到自己點數前 1
  const pbTurn = w.eval('pokerBombCurrentId()');
  const pbRank = w.eval(`hostPokerCards["${pbTurn}"].rank`);
  w.eval(`state.pokerBomb.current=${pbRank - 1};render();`);
  w.eval(`handleAction("${pbTurn}",{type:"pokerCount",value:1});`);
  ok('pokerBomb calling own rank loses',
     w.state.pokerBomb.stage === 'done' && w.state.pokerBomb.loserId === pbTurn
     && w.state.losers.includes(pbTurn));
  ok('pokerBomb reveal shows only loser card (others keep hidden hand)',
     !!w.state.pokerBomb.revealed
     && JSON.stringify(Object.keys(w.state.pokerBomb.revealed)) === JSON.stringify([pbTurn])
     && w.state.pokerBomb.revealed[pbTurn].rank === pbRank);
  // 結算畫面：非輸家不亮牌，本人永遠看不到自己的牌
  w.eval('render();');
  const pbDoneText = w.document.body.textContent;
  ok('pokerBomb done screen does not expose non-loser cards',
     pbDoneText.includes('維持手牌（不公開）')
     && !w.state.selectedIds.filter(id => id !== pbTurn).some(id => {
          const c = w.eval(`hostPokerCards["${id}"]`);
          return pbDoneText.includes(w.eval(`pokerCardLabel(hostPokerCards["${id}"])`) + '（' + c.rank + ' 點）💥');
        }));
  // 下一局：只有輸家重新抽牌，其他人維持手上的牌；
  // 沒牌的人（新加入／重連）補抽，離線／離開者的舊牌清掉
  const pbOrderBefore = w.state.pokerBomb.order.slice();
  const pbCardsBefore = JSON.parse(w.eval('JSON.stringify(hostPokerCards)'));
  const pbNoCardId = w.state.selectedIds.find(id => id !== pbTurn);
  w.eval(`delete hostPokerCards["${pbNoCardId}"];hostPokerCards["staleGoneId"]={rank:9,suit:1};`);
  w.eval('hostPokerBombNext();');
  const pbCardsAfter = JSON.parse(w.eval('JSON.stringify(hostPokerCards)'));
  ok('pokerBomb next round loser starts, cards hidden again',
     w.state.pokerBomb.stage === 'play' && w.state.pokerBomb.round === 2
     && w.eval('pokerBombCurrentId()') === pbTurn
     && !JSON.stringify(w.state).includes('"rank"'));
  ok('pokerBomb display order fixed across rounds (pointer moves, no re-sort)',
     JSON.stringify(w.state.pokerBomb.order) === JSON.stringify(pbOrderBefore)
     && w.state.pokerBomb.turn === pbOrderBefore.indexOf(pbTurn));
  ok('pokerBomb non-losers keep their cards next round',
     w.state.selectedIds.filter(id => id !== pbTurn && id !== pbNoCardId)
        .every(id => JSON.stringify(pbCardsAfter[id]) === JSON.stringify(pbCardsBefore[id])));
  ok('pokerBomb loser redraws a different card',
     !!pbCardsAfter[pbTurn]
     && JSON.stringify(pbCardsAfter[pbTurn]) !== JSON.stringify(pbCardsBefore[pbTurn]));
  ok('pokerBomb player without card is dealt in, stale card cleaned',
     !!pbCardsAfter[pbNoCardId] && pbCardsAfter.staleGoneId === undefined
     && Object.keys(pbCardsAfter).every(id => w.state.pokerBomb.order.includes(id)));
  ok('pokerBomb private view still excludes own card next round',
     w.eval('myPokerView[myId]') === undefined
     && w.eval('JSON.stringify(pokerViewFor(myId))') === JSON.stringify(
          Object.fromEntries(Object.entries(pbCardsAfter).filter(([id]) => id !== w.myId))));
  // 超過 13 重新從 1 開始：current=13 喊 +2 應喊 1、2（先確保不會喊中自己）
  const pbTurn2 = w.eval('pokerBombCurrentId()');
  w.eval(`hostPokerCards["${pbTurn2}"]={rank:13,suit:0};state.pokerBomb.current=13;state.pokerBomb.cycle=1;render();`);
  w.eval(`handleAction("${pbTurn2}",{type:"pokerCount",value:2});`);
  ok('pokerBomb wraps past 13 back to 1',
     w.state.pokerBomb.stage === 'play' && w.state.pokerBomb.current === 2
     && w.state.pokerBomb.cycle === 2);
  w.eval('hostNextRound();');

  // 連續進行：決勝結算 → 自動懲罰 → 懲罰完成自動下一輪同遊戲；主持人結束才回大廳
  w.eval('AUTO_NEXT_MS=60;hostPenaltyTd=true;hostQuestionMode="random";hostGameType="rps";hostStartParty();');
  await waitFor(() => w.state && w.state.phase === 'battle');
  const contIds = w.state.selectedIds.slice();
  const contRound = w.state.round;
  w.eval('state.picks={};'); // 清掉示範玩家舊計時器可能先出的招
  contIds.forEach(id => w.eval(
    `handleAction("${id}",{type:"pick",value:"${id === w.myId ? 'rock' : 'scissors'}"});`));
  ok('battle result waits host next', w.state.phase === 'battleResult'
     && !!w.state.nextLabel && w.state.losers.length === contIds.length - 1);
  w.eval('hostGoNext();');
  ok('battle host next enters penalty', await waitFor(() => w.state.phase === 'choose'));
  w.state.losers.slice().forEach(id =>
    w.eval(`handleAction("${id}",{type:"choose",value:"truth"});`));
  ok('battle penalty cards dealt', await waitFor(() => w.state.phase === 'card'));
  w.state.losers.slice().forEach(id =>
    w.eval(`handleAction(myId,{type:"resolve",how:"done",target:"${id}"});`));
  w.eval('hostGoNext();');
  ok('battle host next round same game/participants', await waitFor(() => w.state.phase === 'battle'
     && w.state.round === contRound + 1) && w.state.phase === 'battle'
     && w.state.mode === 'rps'
     && JSON.stringify(w.state.selectedIds) === JSON.stringify(contIds)
     && w.state.round === contRound + 1);
  ok('end game button present in game', !!w.document.querySelector('.endPartyBtn'));
  w.eval('hostEndGame();');
  ok('host end game returns to lobby', w.state.phase === 'lobby');

  // 連續進行：派對遊戲懲罰關閉時，結算後自動下一輪同遊戲
  w.eval('hostPenaltyTd=false;hostGameType="password";hostStartParty();');
  await waitFor(() => w.state && w.state.phase === 'password');
  const pwIds = w.state.selectedIds.slice();
  const pwRound = w.state.round;
  w.eval('handleAction(pwCurrentId(),{type:"pwGuess",value:hostPwSecret});');
  ok('party result waits host next', w.state.phase === 'partyResult'
     && !!w.state.nextLabel);
  w.eval('hostGoNext();');
  ok('party host next round same game/participants', await waitFor(() => w.state.round >= pwRound + 1
     && (w.state.phase === 'password' || w.state.phase === 'partyResult'))
     && JSON.stringify(w.state.selectedIds) === JSON.stringify(pwIds)
     && w.state.round >= pwRound + 1);
  w.eval('hostEndGame();hostPenaltyTd=true;');

  // 連續進行：炸彈懲罰後自動下一局，輸家先手
  w.eval('hostGameType="diceBomb";hostStartParty();');
  await waitFor(() => w.state && w.state.phase === 'diceBomb');
  w.eval('state.diceBomb.current=state.diceBomb.target-1;render();');
  const bombTurn = w.eval('diceBombCurrentId()');
  w.eval(`handleAction("${bombTurn}",{type:"bombCount",value:1});`);
  w.eval('hostGoNext();');
  ok('bomb host next enters penalty', await waitFor(() => w.state.phase === 'choose')
     && w.state.phase === 'choose'
     && w.state.losers.includes(bombTurn));
  w.eval(`handleAction("${bombTurn}",{type:"choose",value:"dare"});`);
  await waitFor(() => w.state.phase === 'card');
  w.eval(`handleAction(myId,{type:"resolve",how:"drink",target:"${bombTurn}"});`);
  w.eval('hostGoNext();');
  const bombNext = await waitFor(() => w.state.phase === 'diceBomb'
     && w.state.diceBomb && w.state.diceBomb.round === 2);
  // 下一局由輸家先喊；示範玩家的舊計時器可能已替輸家喊了第一下，
  // 此時輪次已往後移一格且 current>0，同樣證明輸家先手
  const bombOrder = w.state.diceBomb ? w.state.diceBomb.order : [];
  const bombTurnIdx = bombOrder.indexOf(bombTurn);
  ok('bomb host next round loser starts', bombNext && w.state.phase === 'diceBomb'
     && w.state.diceBomb.stage === 'play' && w.state.diceBomb.round === 2
     && (w.eval('diceBombCurrentId()') === bombTurn
         || (w.state.diceBomb.current > 0
             && w.state.diceBomb.turn === (bombTurnIdx + 1) % bombOrder.length)));
  w.eval('hostEndGame();');

  // 主持人結束攔截自動倒數：結算後按結束，不會被自動下一輪拉回去
  w.eval('hostPenaltyTd=false;hostGameType="rps";hostStartParty();');
  await waitFor(() => w.state && w.state.phase === 'battle');
  w.eval('state.picks={};');
  w.state.selectedIds.slice().forEach(id => w.eval(
    `handleAction("${id}",{type:"pick",value:"${id === w.myId ? 'rock' : 'scissors'}"});`));
  ok('pending next before end', w.state.phase === 'battleResult'
     && !!w.state.nextLabel);
  w.eval('hostEndGame();');
  ok('host end clears pending next', w.state.phase === 'lobby'
     && !w.state.nextLabel);
  w.eval('AUTO_NEXT_MS=3500;hostPenaltyTd=true;hostQuestionMode="picker";');


  // 音效模組：存在、12 主題 BGM、開關與 localStorage、無 AudioContext 靜默降級
  w.eval('hostEndGame();');
  ok('SFX module exists', !!w.SFX && typeof w.SFX.play === 'function'
     && typeof w.SFX.toggleMusic === 'function' && typeof w.SFX.toggleSfx === 'function');
  ok('BGM tracks cover all 12 themes',
     w.eval('Object.keys(THEMES).every(function(k){return !!BGM_TRACKS[k];})')
     && w.eval('Object.keys(BGM_TRACKS).length') === 12);
  ok('sound default on', w.SFX.isMusicOn() && w.SFX.isSfxOn());
  w.SFX.setMusic(false);
  ok('music toggle off + remembered', !w.SFX.isMusicOn()
     && w.localStorage.getItem('party-sound-music') === '0');
  w.SFX.setMusic(true);
  ok('music toggle on + remembered', w.SFX.isMusicOn()
     && w.localStorage.getItem('party-sound-music') === '1');
  w.SFX.setSfx(false);
  ok('sfx toggle off + remembered', !w.SFX.isSfxOn()
     && w.localStorage.getItem('party-sound-sfx') === '0'
     && w.SFX.play('win') === false);
  w.SFX.setSfx(true);
  ok('no AudioContext in jsdom degrades silently',
     w.SFX.supported() === false && w.SFX.play('click') === false);
  w.eval('applyTheme("halloween");');
  ok('BGM follows theme (halloween)', w.SFX.theme() === 'halloween');
  w.eval('applyTheme("xmas");');
  ok('BGM follows theme (xmas)', w.SFX.theme() === 'xmas');
  ok('sound toggle buttons present (entry+room)',
     w.document.querySelectorAll('.sound-toggle').length >= 4);
  const allIds = [...w.document.querySelectorAll('[id]')].map(e => e.id);
  ok('no duplicate ids', new Set(allIds).size === allIds.length);
  // 版號一致性：index.html ?v=、sw.js SHELL ?v=、app.js ASSET_V 三處同步
  const idxHtml = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const swJs = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
  const appJs = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  const vOf = txt => [...txt.matchAll(/\?v=([0-9a-z]+)/g)].map(m => m[1]);
  const assetV = (appJs.match(/ASSET_V = "([0-9a-z]+)"/) || [])[1];
  ok('asset versions in sync (index/sw/app)',
     !!assetV && vOf(idxHtml).length === 3 && vOf(swJs).length === 3
     && vOf(idxHtml).every(v => v === assetV)
     && vOf(swJs).every(v => v === assetV)
     && /party-game-v\d+/.test(swJs));

  // 電視觀戰：加入不進玩家列表、不佔名額、只收公開 state
  const playersBefore = w.state.players.length;
  const fakeTv = { peer: 'tvFake1', sent: [], handlers: {},
    on(ev, fn) { this.handlers[ev] = fn; },
    send(m) { this.sent.push(m); } };
  w.__fakeTv = fakeTv;
  w.eval('demoMode=false;setupHostConn(window.__fakeTv);');
  fakeTv.handlers.data({ type: 'spectate' });
  ok('spectator does not join players', w.state.players.length === playersBefore
     && !w.state.players.some(p => p.id === 'tvFake1'));
  ok('spectator counted separately', w.state.spectatorCount === 1);
  ok('spectator receives spectateState',
     fakeTv.sent.length >= 1 && fakeTv.sent[0].type === 'spectateState'
     && fakeTv.sent[0].state.players.length === playersBefore);
  fakeTv.sent.length = 0;
  w.eval('broadcast();');
  ok('broadcast pushes public state to spectator',
     fakeTv.sent.length === 1 && fakeTv.sent[0].type === 'spectateState');
  fakeTv.handlers.data({ type: 'pick', value: 'rock' });
  ok('spectator action ignored', w.state.players.length === playersBefore
     && Object.keys(w.state.picks || {}).length === 0);
  fakeTv.handlers.close();
  ok('spectator disconnect clears count', w.state.spectatorCount === 0);
  w.eval('demoMode=true;');

  // 觀戰 state 不含秘密：臥底詞
  w.eval('while(activePlayers().length<5)hostAddDemo();render();');
  w.eval('hostGameType="undercover";hostStartParty();');
  await waitFor(() => w.state && w.state.phase === 'undercover');
  let pub = w.eval('publicStateForSpectator()');
  const ucWords = w.eval('Object.values(hostUcWords)');
  ok('spectator state hides undercover words',
     pub.uc.civWord === null && pub.uc.spyWord === null
     && ucWords.every(word => !JSON.stringify(pub).includes(word)));
  w.eval('hostEndGame();');

  // 觀戰 state 不含秘密：撲克炸彈牌面 + 非參加者拿不到牌面視圖
  w.eval('hostGameType="pokerBomb";hostStartParty();');
  await waitFor(() => w.state && w.state.phase === 'pokerBomb');
  pub = w.eval('publicStateForSpectator()');
  ok('spectator state hides poker cards',
     pub.pokerBomb.revealed === null && !JSON.stringify(pub).includes('"rank"'));
  ok('non-participant poker view is empty',
     Object.keys(w.eval('pokerViewFor("nobody123")')).length === 0);
  const pbIds = w.state.selectedIds.slice();
  const pbView = w.eval(`pokerViewFor("${pbIds[0]}")`);
  ok('participant poker view excludes own card',
     !pbView[pbIds[0]] && Object.keys(pbView).length === pbIds.length - 1);
  w.eval('hostEndGame();');

  // 觀戰 state 不含秘密：搶答答案/作答、決勝出招、轉盤劇透
  w.eval('hostCustomQMode="bank";hostGameType="quiz";hostStartParty();');
  await waitFor(() => w.state && w.state.phase === 'quiz');
  pub = w.eval('publicStateForSpectator()');
  ok('spectator state hides quiz answer',
     pub.quiz.result === null && Object.keys(pub.quiz.answers).length === 0);
  w.eval('hostEndGame();');
  w.eval('hostGameType="dice";hostStartParty();');
  await waitFor(() => w.state && w.state.phase === 'battle');
  const diceId = w.state.selectedIds[0];
  w.eval(`handleAction("${diceId}",{type:"pick",value:1});`);
  pub = w.eval('publicStateForSpectator()');
  ok('spectator state hides battle picks before result',
     Object.keys(pub.picks).length === 0);
  w.eval('hostEndGame();');
  w.eval('hostGameType="td";hostSpin();');
  pub = w.eval('publicStateForSpectator()');
  ok('spectator state hides spin result before reveal',
     pub.phase === 'spinning' && pub.selectedIds.length === 0);
  w.eval('hostEndGame();');

  // 觀戰 state 不含秘密：吹牛骰子、國王號碼
  w.eval('hostGameType="liar";hostStartParty();');
  await waitFor(() => w.state && w.state.phase === 'liar');
  pub = w.eval('publicStateForSpectator()');
  ok('spectator state hides liar dice', pub.liar.revealed === null
     && pub.liar.lastResult === null);
  w.eval('hostEndGame();');
  // 國王未下令前號碼對照不公開（直接構造，避免 demo 國王自動下令）
  w.eval(`state.phase="king";hostKingNums={};hostKingNums[state.players[1].id]=1;
    state.king={kingId:state.players[0].id,maxNum:3,command:null,targetNum:null,
      drinks:1,reveal:hostKingNums};`);
  pub = w.eval('publicStateForSpectator()');
  ok('spectator state hides king numbers', pub.king.reveal === null);
  w.eval('hostEndGame();');

  // 抽鬼牌：配對丟棄、手牌不進 broadcast、剩鬼牌輸
  ok('oldMaid pair discard unit',
     w.eval('oldMaidDiscardPairs([{rank:5,suit:0},{rank:5,suit:1},{rank:0,suit:-1,joker:true},{rank:9,suit:2},{rank:9,suit:3}]).hand.length') === 1);
  w.eval('hostGameType="oldMaid";hostStartParty();');
  await waitFor(() => w.state && w.state.phase === 'oldMaid');
  const omIds = w.state.selectedIds.slice();
  ok('oldMaid dealt, pairs auto-discarded (odd total incl joker)',
     w.state.phase === 'oldMaid' && w.state.oldMaid.stage === 'play'
     && omIds.reduce((a, id) => a + w.state.oldMaid.counts[id], 0) % 2 === 1
     && omIds.every(id => {
          const hand = w.eval(`hostOldMaidHands["${id}"]`);
          const ranks = hand.filter(c => !c.joker).map(c => c.rank);
          return new Set(ranks).size === ranks.length;
        }));
  ok('oldMaid hands not in broadcast state',
     !JSON.stringify(w.state).includes('"rank"')
     && !JSON.stringify(w.state).includes('joker'));
  ok('oldMaid host private hand matches own hand',
     JSON.stringify(w.eval('myOldMaidHand'))
       === JSON.stringify(w.eval(`hostOldMaidHands[myId]||[]`)));
  // 構造終局：A 手上 [5]，下家 B 手上 [5, 鬼牌]，其他人安全；A 抽到 5 配對出完，B 剩鬼牌輸
  const omA = omIds[0], omB = omIds[1];
  const omDrinksBefore = w.playerById(omB).drinks;
  w.eval(`(function(){
    hostOldMaidHands={};
    state.oldMaid.order.forEach(function(id){hostOldMaidHands[id]=[];});
    hostOldMaidHands["${omA}"]=[{rank:5,suit:0}];
    hostOldMaidHands["${omB}"]=[{rank:5,suit:1},{rank:0,suit:-1,joker:true}];
    state.oldMaid.turn=state.oldMaid.order.indexOf("${omA}");
    state.oldMaid.stage="play";oldMaidSyncCounts();render();
  })();`);
  ok('oldMaid target is next player with cards',
     w.eval(`oldMaidTargetId("${omA}")`) === omB);
  w.eval(`handleAction("${omA}",{type:"oldMaidDraw",index:0});`);
  ok('oldMaid draw pairs off, joker holder loses',
     w.state.oldMaid.stage === 'done' && w.state.oldMaid.loserId === omB
     && w.state.losers.includes(omB)
     && w.playerById(omB).drinks === omDrinksBefore + 2
     && w.state.oldMaid.counts[omA] === 0);
  pub = w.eval('publicStateForSpectator()');
  ok('spectator state hides oldMaid hands',
     !!pub.oldMaid && !JSON.stringify(pub).includes('"rank"')
     && !JSON.stringify(pub).includes('joker'));
  w.eval('hostEndGame();');

  // 心臟病：翻牌喊數、相同搶拍最慢收牌、拍錯罰收中央牌
  w.eval('hostGameType="heart";hostStartParty();');
  await waitFor(() => w.state && w.state.phase === 'heart');
  const htIds = w.state.selectedIds.slice();
  ok('heart deck split evenly (52 cards)',
     w.state.phase === 'heart'
     && htIds.reduce((a, id) => a + w.state.heart.counts[id], 0) === 52
     && Math.max(...htIds.map(id => w.state.heart.counts[id]))
        - Math.min(...htIds.map(id => w.state.heart.counts[id])) <= 1);
  ok('heart decks not in broadcast state',
     !JSON.stringify(w.state).includes('"rank"'));
  // 構造：每人 2 張，主持人先翻，頂牌 A 與喊 1 相同 -> 搶拍
  w.eval(`(function(){
    hostHeartDecks={};hostHeartPile=[];
    state.heart.order.forEach(function(id,i){
      hostHeartDecks[id]=[{rank:9,suit:i%4},{rank:10,suit:(i+1)%4}];
    });
    hostHeartDecks[myId]=[{rank:1,suit:0},{rank:10,suit:1}];
    state.heart.stage="play";state.heart.call=1;state.heart.top=null;
    state.heart.out=[];state.heart.slaps=[];
    state.heart.turn=state.heart.order.indexOf(myId);
    heartSyncCounts();render();
  })();`);
  w.eval('handleAction(myId,{type:"heartFlip"});');
  ok('heart flip matching call enters slap race',
     w.state.heart.stage === 'slap' && w.state.heart.top.rank === 1
     && w.state.heart.lastCall === 1 && w.state.heart.pileCount === 1);
  const htSlow = htIds[htIds.length - 1];
  const htSlowBefore = w.state.heart.counts[htSlow];
  htIds.filter(id => id !== htSlow).forEach(id =>
    w.eval(`handleAction("${id}",{type:"heartSlap"});`));
  ok('heart slowest slapper takes center pile',
     w.state.heart.stage === 'play' && w.state.heart.pileCount === 0
     && w.state.heart.counts[htSlow] === htSlowBefore + 1);
  // 拍錯：中央有 2 張時在 play 階段拍牌，罰收中央牌
  const htWrong = htIds[0];
  const htWrongBefore = w.state.heart.counts[htWrong];
  w.eval(`hostHeartPile=[{rank:3,suit:0},{rank:4,suit:1}];
    state.heart.top={rank:4,suit:1};state.heart.stage="play";
    state.heart.slaps=[];heartSyncCounts();render();`);
  w.eval(`handleAction("${htWrong}",{type:"heartSlap"});`);
  ok('heart wrong slap takes center pile as penalty',
     w.state.heart.pileCount === 0
     && w.state.heart.counts[htWrong] === htWrongBefore + 2);
  pub = w.eval('publicStateForSpectator()');
  ok('spectator state shows heart counts/top only, no decks',
     !!pub.heart && pub.heart.counts[htWrong] === w.state.heart.counts[htWrong]
     && !JSON.stringify(pub).includes('hostHeartDecks'));
  w.eval('hostEndGame();');

  // 客人 state 白名單：出招/牌堆/綠燈毫秒/作答/投票/轉盤劇透結算前不外送
  w.eval('hostGameType="rps";hostStartParty();');
  await waitFor(() => w.state && w.state.phase === 'battle');
  let gIds = w.state.selectedIds.slice();
  w.eval(`state.picks={};handleAction("${gIds[1]}",{type:"pick",value:"rock"});
          handleAction("${gIds[2]}",{type:"pick",value:"paper"});`);
  let guest = w.eval(`guestStateFor("${gIds[2]}")`);
  ok('guest sees own pick, others placeholder only',
     guest.picks[gIds[2]] === 'paper' && guest.picks[gIds[1]] === true
     && !JSON.stringify(guest).includes('"rock"'));
  ok('guest state has no deck/reaction secret fields',
     Array.isArray(guest.deck) && guest.deck.length === 0
     && guest.reactionDelay === 0 && guest.reactionGoAt === undefined);
  w.eval('hostEndGame();');
  w.eval('hostGameType="poker";hostStartParty();');
  await waitFor(() => w.state && w.state.phase === 'battle');
  gIds = w.state.selectedIds.slice();
  w.eval(`state.picks={};handleAction("${gIds[1]}",{type:"pick"});`);
  guest = w.eval(`guestStateFor("${gIds[2]}")`);
  ok('guest state hides deck order and others poker pick',
     w.state.deck.length > 0 && guest.deck.length === 0
     && guest.picks[gIds[1]] === true);
  guest = w.eval(`guestStateFor("${gIds[1]}")`);
  ok('guest sees own poker pick',
     guest.picks[gIds[1]] && typeof guest.picks[gIds[1]].rank === 'number');
  w.eval('hostEndGame();');
  w.eval('hostGameType="reaction";hostStartParty();');
  await waitFor(() => w.state && w.state.phase === 'battle');
  guest = w.eval(`guestStateFor("${w.state.selectedIds[1]}")`);
  ok('guest reaction green-light ms hidden, go signal off',
     guest.reactionDelay === 0 && guest.reactionGo === false
     && w.state.reactionDelay >= 2200);
  w.eval('state.reactionGoAt=Date.now()-1;');
  guest = w.eval(`guestStateFor("${w.state.selectedIds[1]}")`);
  ok('guest reaction go signal on after green light', guest.reactionGo === true);
  w.eval('hostEndGame();');
  w.eval('hostCustomQMode="bank";hostGameType="quiz";hostStartParty();');
  await waitFor(() => w.state && w.state.phase === 'quiz');
  gIds = w.state.selectedIds.slice();
  w.eval(`state.quiz.answers={};handleAction("${gIds[1]}",{type:"quizAnswer",value:1});`);
  guest = w.eval(`guestStateFor("${gIds[2]}")`);
  ok('guest quiz answers hidden before reveal',
     guest.quiz.result === null && guest.quiz.answers[gIds[1]].choice === -1);
  guest = w.eval(`guestStateFor("${gIds[1]}")`);
  ok('guest sees own quiz answer', guest.quiz.answers[gIds[1]].choice === 1);
  w.eval('hostEndGame();');
  w.eval('hostGameType="undercover";hostStartParty();');
  await waitFor(() => w.state && w.state.phase === 'undercover');
  gIds = w.state.selectedIds.slice();
  const ucWords2 = w.eval('Object.values(hostUcWords)');
  w.eval(`state.uc.stage="vote";state.uc.votes={};
          state.uc.votes["${gIds[1]}"]="${gIds[2]}";`);
  guest = w.eval(`guestStateFor("${gIds[3]}")`);
  ok('guest undercover words/votes hidden before tally',
     guest.uc.civWord === null && guest.uc.spyWord === null
     && guest.uc.votes[gIds[1]] === true
     && ucWords2.every(word => !JSON.stringify(guest).includes(word)));
  guest = w.eval(`guestStateFor("${gIds[1]}")`);
  ok('guest sees own undercover vote', guest.uc.votes[gIds[1]] === gIds[2]);
  w.eval('hostEndGame();');
  w.eval('hostGameType="td";hostSpin();');
  guest = w.eval(`guestStateFor("${w.state.players[1].id}")`);
  ok('guest spin winner hidden before reveal',
     guest.phase === 'spinning' && guest.selectedIds.length === 0
     && typeof guest.spinRotation === 'number');
  w.eval(`state.phase="pickSpin";
    state.pickSpin={gameType:"quiz",designated:["${gIds[0]}"],
      chosen:["${gIds[1]}","${gIds[2]}"]};
    state.selectedIds=["${gIds[1]}","${gIds[2]}"];`);
  guest = w.eval(`guestStateFor("${gIds[3]}")`);
  ok('guest pickSpin chosen hidden, count only',
     guest.pickSpin.chosen === undefined && guest.pickSpin.chosenCount === 2
     && JSON.stringify(guest.selectedIds) === JSON.stringify([gIds[0]]));
  w.eval(`state.phase="elim";
    state.elim={alive:["${gIds[0]}","${gIds[1]}","${gIds[2]}"],
      outOrder:[],spinning:true,lastOut:"${gIds[2]}"};
    state.selectedIds=["${gIds[2]}"];`);
  guest = w.eval(`guestStateFor("${gIds[3]}")`);
  ok('guest elim victim hidden while spinning',
     guest.elim.lastOut === null
     && JSON.stringify(guest.selectedIds)
        === JSON.stringify([gIds[0], gIds[1], gIds[2]]));
  w.eval('hostEndGame();');
  // broadcast 整合：真客人連線只收到白名單 state
  w.eval('hostGameType="rps";hostStartParty();');
  await waitFor(() => w.state && w.state.phase === 'battle');
  gIds = w.state.selectedIds.slice();
  w.eval(`state.picks={};handleAction("${gIds[1]}",{type:"pick",value:"rock"});`);
  const fakeGuest = { peer: 'guestFake1', sent: [], handlers: {},
    on(ev, fn) { this.handlers[ev] = fn; },
    send(m) { this.sent.push(m); } };
  w.__fakeGuest = fakeGuest;
  w.eval('demoMode=false;setupHostConn(window.__fakeGuest);');
  fakeGuest.handlers.data({ type: 'join',
    player: { id: 'guestTest1', name: '客人測試', emoji: '🎉' } });
  const guestMsg = fakeGuest.sent.filter(m => m.type === 'state').pop();
  ok('broadcast to guest is whitelist state',
     !!guestMsg && guestMsg.state.picks[gIds[1]] === true
     && !JSON.stringify(guestMsg.state).includes('"rock"')
     && guestMsg.state.deck.length === 0);
  fakeGuest.handlers.close();
  w.eval('demoMode=true;hostKick("guestTest1");hostEndGame();');

  // 離線不卡桌：臥底描述輪到離線者跳過
  w.eval('hostGameType="undercover";hostStartParty();');
  await waitFor(() => w.state && w.state.phase === 'undercover');
  const ucCur = w.eval('ucCurrentDescId()');
  w.eval(`playerById("${ucCur}").online=false;advanceOffline("${ucCur}");`);
  ok('undercover offline describer skipped',
     w.state.uc.stage === 'vote' || w.eval('ucCurrentDescId()') !== ucCur);
  ok('undercover offline description marked',
     (w.state.uc.descriptions[ucCur] || '').includes('離線'));
  w.eval(`playerById("${ucCur}").online=true;hostEndGame();`);
  // 離線不卡桌：臥底投票最後一人離線能結算
  w.eval('hostGameType="undercover";hostStartParty();');
  await waitFor(() => w.state && w.state.phase === 'undercover');
  const ucAlive = w.state.uc.alive.slice();
  const ucTarget = ucAlive[0], ucLast = ucAlive[ucAlive.length - 1];
  w.eval(`state.uc.stage="vote";state.uc.votes={};
    state.uc.alive.forEach(function(id){
      if(id==="${ucLast}")return;
      state.uc.votes[id]=id==="${ucTarget}"?"${ucAlive[1]}":"${ucTarget}";
    });
    playerById("${ucLast}").online=false;advanceOffline("${ucLast}");`);
  ok('undercover vote settles when last voter offline',
     !w.state.uc.alive.includes(ucTarget) || w.state.phase === 'partyResult');
  w.eval(`playerById("${ucLast}").online=true;hostEndGame();`);
  // 離線不卡桌：搶答/二選一/平均數最後一人離線能結算
  w.eval('hostCustomQMode="bank";hostGameType="quiz";hostStartParty();');
  await waitFor(() => w.state && w.state.phase === 'quiz');
  let offLast = w.state.selectedIds[w.state.selectedIds.length - 1];
  w.eval(`state.quiz.answers={};
    state.selectedIds.forEach(function(id){
      if(id!=="${offLast}")state.quiz.answers[id]={choice:0,at:Date.now()};
    });
    playerById("${offLast}").online=false;advanceOffline("${offLast}");`);
  ok('quiz settles when last answerer offline',
     w.state.quiz.stage === 'reveal' && !!w.state.quiz.result);
  w.eval(`playerById("${offLast}").online=true;hostEndGame();`);
  w.eval('hostGameType="either";hostStartParty();');
  await waitFor(() => w.state && w.state.phase === 'either');
  offLast = w.state.selectedIds[w.state.selectedIds.length - 1];
  w.eval(`hostEitherVotes={};
    state.selectedIds.forEach(function(id){
      if(id!=="${offLast}")hostEitherVotes[id]="a";
    });
    state.either.votedIds=Object.keys(hostEitherVotes);
    playerById("${offLast}").online=false;advanceOffline("${offLast}");`);
  ok('either settles when last voter offline',
     w.state.either.stage === 'reveal' && !!w.state.either.result);
  w.eval(`playerById("${offLast}").online=true;hostEndGame();`);
  w.eval('hostGameType="avg";hostStartParty();');
  await waitFor(() => w.state && w.state.phase === 'avg');
  offLast = w.state.avg.alive[w.state.avg.alive.length - 1];
  w.eval(`hostAvgPicks={};
    state.avg.alive.forEach(function(id){
      if(id!=="${offLast}")hostAvgPicks[id]=50;
    });
    state.avg.pickedIds=Object.keys(hostAvgPicks);
    playerById("${offLast}").online=false;advanceOffline("${offLast}");`);
  ok('avg settles when last picker offline',
     w.state.avg.stage === 'reveal' || w.state.phase === 'partyResult');
  w.eval(`playerById("${offLast}").online=true;hostEndGame();`);
  // 連續輪次 sessionIds 過濾離線者、重連後歸隊
  const sessIds = w.state.players.map(p => p.id);
  const sessOff = sessIds[sessIds.length - 1];
  w.eval(`hostSession={gameType:"rps",participants:${JSON.stringify(sessIds)}};
          playerById("${sessOff}").online=false;`);
  ok('sessionIds filters offline participants',
     !w.eval('sessionIds()').includes(sessOff)
     && w.eval('sessionIds()').length === sessIds.length - 1);
  w.eval(`playerById("${sessOff}").online=true;`);
  ok('sessionIds includes reconnected participant',
     w.eval('sessionIds()').includes(sessOff));
  w.eval('hostSession=null;');
  // 懲罰：已離線輸家自動代選，不卡 choose
  const penOff = w.state.players[1].id;
  w.eval(`playerById("${penOff}").online=false;
          startPenalty(["${penOff}"]);`);
  ok('offline loser penalty auto-advances past choose',
     w.state.phase !== 'choose' || !!w.state.choices[penOff]);
  w.eval(`playerById("${penOff}").online=true;hostEndGame();`);
  // 客人端輪次判斷：抽鬼牌/心臟病用公開 counts（客人無 host-local 牌資料）
  const omGuestIds = w.state.players.slice(0, 3).map(p => p.id);
  w.eval(`state.phase="oldMaid";
    state.oldMaid={stage:"play",order:${JSON.stringify(omGuestIds)},turn:1,
      counts:{},safe:[],loserId:null,round:1,lastDraw:null,drawSeq:0};
    state.oldMaid.counts["${omGuestIds[0]}"]=2;
    state.oldMaid.counts["${omGuestIds[1]}"]=3;
    state.oldMaid.counts["${omGuestIds[2]}"]=1;
    hostOldMaidHands={};`);
  ok('guest oldMaid current from counts',
     w.eval('oldMaidCurrentId()') === omGuestIds[1]
     && w.eval(`oldMaidTargetId("${omGuestIds[1]}")`) === omGuestIds[2]);
  w.eval(`state.phase="heart";
    state.heart={stage:"play",order:${JSON.stringify(omGuestIds)},turn:2,
      call:1,lastCall:0,top:null,pileCount:0,counts:{},out:[],
      loserId:null,round:1,slaps:[],slapSeq:0,flipSeq:0,
      lastFlipperId:null,lastEvent:""};
    state.heart.counts["${omGuestIds[0]}"]=5;
    state.heart.counts["${omGuestIds[1]}"]=5;
    state.heart.counts["${omGuestIds[2]}"]=4;
    hostHeartDecks={};`);
  ok('guest heart current from counts',
     w.eval('heartCurrentId()') === omGuestIds[2]);
  w.eval('hostEndGame();');

  // 電視大螢幕渲染：排行/階段顯示，離開觀戰回入口
  w.eval('role="spectator";state=publicStateForSpectator();showTvScreen("");render();');
  ok('tv view shows ranking and phase',
     !w.document.getElementById('tvView').hidden
     && w.document.getElementById('tvContent').innerHTML.includes('玩家與罰酒排行')
     && w.document.getElementById('tvContent').innerHTML.includes('大廳等待'));
  w.eval('leaveSpectator();');
  ok('leave spectator back to entry',
     w.document.getElementById('tvView').hidden
     && w.document.getElementById('entry').style.display !== 'none');

  // ===== 安全加固：冒充拒絕 / token 認領 / 鎖房擋觀戰 / 連線與速率上限 =====
  w.document.getElementById('myName').value = '主持人測';
  w.document.getElementById('demoBtn').click();
  await waitFor(() => w.state && w.state.players.length === 4);
  w.eval('demoMode=false;state.locked=false;');
  const fakeConn = peer => ({ peer, sent: [], handlers: {}, closed: false,
    on(ev, fn) { this.handlers[ev] = fn; },
    send(m) { this.sent.push(m); },
    close() { this.closed = true; } });
  const joinMsg = (id, name, token) => ({ type: 'join',
    player: { id, name, emoji: '🎉' }, reclaimToken: token || '' });
  const rejects = c => c.sent.filter(m => m.type === 'reject');
  const tokenOf = c => (c.sent.filter(m => m.type === 'reclaimToken').pop() || {}).token;

  // 冒充主持人 id（不同名字）拒絕、不進玩家、不綁定
  let c1 = fakeConn('secPeer1'); w.__c = c1;
  w.eval('setupHostConn(window.__c);');
  c1.handlers.data(joinMsg(w.myId, '冒充者'));
  ok('impersonating host id rejected', rejects(c1).length === 1
     && w.state.players.length === 4
     && w.eval('connPlayer["secPeer1"]') === undefined);
  // 冒充既有玩家 id（不同名字）拒絕
  const demoId = w.state.players[1].id;
  c1.handlers.data(joinMsg(demoId, '冒充者二'));
  ok('impersonating existing player id rejected', rejects(c1).length === 2
     && w.state.players.length === 4);
  c1.handlers.close();

  // 正常加入拿到 reclaim token（不進 broadcast state）
  let cAlice = fakeConn('secAlice1'); w.__c = cAlice;
  w.eval('setupHostConn(window.__c);');
  cAlice.handlers.data(joinMsg('aliceSec1', '小安'));
  const aliceToken1 = tokenOf(cAlice);
  ok('join issues reclaim token', !!aliceToken1 && aliceToken1.length === 32
     && !!w.playerById('aliceSec1'));
  ok('reclaim token not in broadcast state',
     !JSON.stringify(w.state).includes(aliceToken1));
  w.eval('playerById("aliceSec1").drinks=7;');

  // 同一連線不能換 id 重新加入、不能改當觀戰
  cAlice.handlers.data(joinMsg('aliceSec2', '小安二'));
  cAlice.handlers.data({ type: 'spectate' });
  ok('bound conn cannot re-join with another id',
     !w.playerById('aliceSec2') && w.state.players.length === 5
     && w.eval('connPlayer["secAlice1"]') === 'aliceSec1'
     && w.eval('!!connSpectator["secAlice1"]') === false);

  // 訊息自帶 id 與綁定不符丟棄；相符/未帶才以綁定 id 處理
  w.eval(`window.__acts=[];window.__origHandle=handleAction;
    handleAction=function(pid,msg){window.__acts.push(pid+":"+msg.type);};`);
  cAlice.handlers.data({ type: 'pick', value: 'rock', id: w.myId });
  cAlice.handlers.data({ type: 'pick', value: 'rock', pid: demoId });
  cAlice.handlers.data({ type: 'pick', value: 'rock', id: 'aliceSec1' });
  cAlice.handlers.data({ type: 'pick', value: 'rock' });
  ok('action with mismatched msg id dropped',
     JSON.stringify(w.__acts) === JSON.stringify(['aliceSec1:pick', 'aliceSec1:pick']));
  w.eval('handleAction=window.__origHandle;');

  // 觀戰者不能冒用玩家 id 加入觀戰、也不能在同一連線改當玩家
  let cTvBad = fakeConn('secTvBad'); w.__c = cTvBad;
  w.eval('setupHostConn(window.__c);');
  cTvBad.handlers.data({ type: 'spectate', id: w.myId });
  ok('spectate with player id rejected', rejects(cTvBad).length === 1
     && w.eval('!!connSpectator["secTvBad"]') === false);
  cTvBad.handlers.close();
  let cTv = fakeConn('secTv1'); w.__c = cTv;
  w.eval('setupHostConn(window.__c);');
  cTv.handlers.data({ type: 'spectate' });
  cTv.handlers.data(joinMsg('tvAsPlayer', '電視冒充'));
  ok('spectator conn cannot join as player',
     !w.playerById('tvAsPlayer') && w.state.players.length === 5
     && w.eval('connPlayer["secTv1"]') === undefined);

  // 鎖房：新觀戰拒絕並提示、已在觀戰的不踢、新玩家拒絕
  w.eval('state.locked=true;');
  let cTv2 = fakeConn('secTv2'); w.__c = cTv2;
  w.eval('setupHostConn(window.__c);');
  cTv2.handlers.data({ type: 'spectate' });
  ok('locked room rejects new spectator',
     rejects(cTv2).length === 1 && rejects(cTv2)[0].reason.includes('鎖定')
     && w.eval('!!connSpectator["secTv2"]') === false);
  cTv2.handlers.close();
  cTv.sent.length = 0;
  w.eval('broadcast();');
  ok('existing spectator kept while locked',
     w.state.spectatorCount === 1
     && cTv.sent.some(m => m.type === 'spectateState'));
  let cNew = fakeConn('secNew1'); w.__c = cNew;
  w.eval('setupHostConn(window.__c);');
  cNew.handlers.data(joinMsg('newSec1', '新人'));
  ok('locked room rejects new player', rejects(cNew).length === 1
     && !w.playerById('newSec1'));
  cNew.handlers.close();
  w.eval('state.locked=false;');
  cTv.handlers.close();

  // token 認領：離線後無 token / 錯 token 拒絕，正確 token 拿回座位並輪換
  cAlice.handlers.close();
  ok('alice offline after disconnect', w.playerById('aliceSec1').online === false);
  let cNoTok = fakeConn('secAlice2'); w.__c = cNoTok;
  w.eval('setupHostConn(window.__c);');
  cNoTok.handlers.data(joinMsg('aliceSecX', '小安'));
  ok('reclaim without token rejected', rejects(cNoTok).length === 1
     && rejects(cNoTok)[0].reason.includes('重連憑證')
     && w.playerById('aliceSec1').online === false && !w.playerById('aliceSecX'));
  cNoTok.handlers.data(joinMsg('aliceSecX', '小安', 'deadbeefdeadbeefdeadbeefdeadbeef'));
  ok('reclaim with wrong token rejected', rejects(cNoTok).length === 2
     && w.playerById('aliceSec1').online === false);
  cNoTok.handlers.close();
  // 鎖房時正確 token 仍可認領（舊玩家回來）
  w.eval('state.locked=true;');
  let cBack = fakeConn('secAlice3'); w.__c = cBack;
  w.eval('setupHostConn(window.__c);');
  cBack.handlers.data(joinMsg('aliceSec9', '小安', aliceToken1));
  const aliceToken2 = tokenOf(cBack);
  ok('reclaim with correct token while locked',
     !!w.playerById('aliceSec9') && w.playerById('aliceSec9').online === true
     && w.playerById('aliceSec9').drinks === 7 && !w.playerById('aliceSec1'));
  ok('reclaim rotates token', !!aliceToken2 && aliceToken2 !== aliceToken1);
  w.eval('state.locked=false;');
  cBack.handlers.close();
  // 舊 token 失效、新 token 可用
  let cOld = fakeConn('secAlice4'); w.__c = cOld;
  w.eval('setupHostConn(window.__c);');
  cOld.handlers.data(joinMsg('aliceSecY', '小安', aliceToken1));
  ok('old token invalid after rotation', rejects(cOld).length === 1
     && w.playerById('aliceSec9').online === false);
  cOld.handlers.data(joinMsg('aliceSecY', '小安', aliceToken2));
  ok('new token reclaims seat', !!w.playerById('aliceSecY')
     && w.playerById('aliceSecY').online === true
     && w.playerById('aliceSecY').drinks === 7);
  cOld.handlers.close();

  // 速率上限：每秒超過 30 則忽略，嚴重超限（>90）斷線
  let cRate = fakeConn('secRate1'); w.__c = cRate;
  w.eval('setupHostConn(window.__c);');
  cRate.handlers.data(joinMsg('rateSec1', '快手'));
  w.eval(`window.__acts=[];window.__origHandle=handleAction;
    handleAction=function(pid,msg){window.__acts.push(pid);};`);
  for (let i = 0; i < 40; i++) cRate.handlers.data({ type: 'pick', value: 'rock' });
  ok('rate limit caps processed msgs per second',
     w.__acts.length === w.eval('MSG_RATE_LIMIT') - 1); // join 佔 1 則
  for (let i = 0; i < 60; i++) cRate.handlers.data({ type: 'pick', value: 'rock' });
  ok('severe rate abuse disconnects conn', cRate.closed === true
     && w.eval('conns["secRate1"]') === undefined
     && w.playerById('rateSec1').online === false);
  w.eval('handleAction=window.__origHandle;');

  // 連線總數上限：填滿後新連線拒絕並關閉
  const fillers = [];
  const curConns = w.eval('Object.keys(conns).length');
  for (let i = curConns; i < w.eval('MAX_HOST_CONNS'); i++) {
    const f = fakeConn('secFill' + i); fillers.push(f); w.__c = f;
    w.eval('setupHostConn(window.__c);');
  }
  let cOver = fakeConn('secOver1'); w.__c = cOver;
  w.eval('setupHostConn(window.__c);');
  ok('connection cap rejects overflow',
     rejects(cOver).length === 1 && cOver.closed === true
     && w.eval('conns["secOver1"]') === undefined);
  fillers.forEach(f => f.handlers.close());
  ok('connection cap cleanup', w.eval('Object.keys(conns).length') === curConns);
  w.eval('hostKick("aliceSecY");hostKick("rateSec1");demoMode=true;hostEndGame();');

  // 懲罰卡完成後接續下一輪：phase 必須從 card 切回各遊戲
  // （either/quiz/describe/draw/liar 曾漏設 phase，畫面卡在題目卡）
  w.eval(`demoMode=false;role="host";
    state.selectedIds=state.players.filter(p=>p.online).map(p=>p.id);
    state.phase="card";state.either={q:null,stage:"result",total:0,round:1,votedIds:[],result:{},authorId:null};
    hostEitherNext();`);
  ok('penalty return restores either phase', w.state.phase === 'either');
  w.eval(`state.phase="card";state.quiz={round:1,total:0,stage:"result",answers:{},result:{}};
    hostQuizNext();`);
  ok('penalty return restores quiz phase', w.state.phase === 'quiz');
  w.eval(`state.phase="card";state.desc={order:state.selectedIds.slice(),idx:0};
    startDescribeRound();`);
  ok('penalty return restores describe phase', w.state.phase === 'describe');
  w.eval(`state.phase="card";state.draw={order:state.selectedIds.slice(),idx:0};
    startDrawRound();`);
  ok('penalty return restores draw phase', w.state.phase === 'draw');
  w.eval(`state.phase="card";
    state.liar={alive:state.selectedIds.slice(),order:state.selectedIds.slice(),
      diceCount:{},wild:false,turn:0,bid:{},stage:"reveal",revealed:{},round:1};
    state.selectedIds.forEach(id=>state.liar.diceCount[id]=5);
    liarRoll(state.selectedIds[0]);`);
  ok('penalty return restores liar phase', w.state.phase === 'liar');
  w.eval('demoMode=true;hostEndGame();');

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
