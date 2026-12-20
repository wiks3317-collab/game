/* jsdom 測試：node game.test.js（需先 npm install，或 NODE_PATH 指向已有 jsdom）
   CI 掛載方式（需手動改 workflow，Muse 無 workflows 權限）：
   在 ci.yml 加步驟：cd tests && npm install && npm test */
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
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
(async () => {
  await sleep(300);
  w.document.getElementById('myName').value = '測試員';
  w.document.getElementById('demoBtn').click();
  await sleep(200);
  ok('demo starts', w.state && w.state.players.length === 4);
  ok('state version', w.state.v === w.STATE_V);

  // 1. ID 白名單 + emoji grapheme
  const evil = w.sanitizePlayer({ id: 'x" onclick="alert(1)', name: '壞人', emoji: '👨‍👩‍👧‍👦' });
  ok('evil id replaced', /^[A-Za-z0-9_-]{1,40}$/.test(evil.id));
  ok('emoji grapheme intact', evil.emoji === '👨‍👩‍👧‍👦');

  // 2. 重連 remap 全結構
  w.eval(`hostGameType="undercover";hostStartParty();`);
  await sleep(100);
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
  await sleep(100);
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
  await sleep(100);
  ok('countdown span exists', !!w.document.querySelector('.countdown'));
  w.eval('hostNextRound();');

  // demoAuto 仍可玩：td 轉盤
  w.eval('hostGameType="td";hostSpin();');
  await sleep(4200);
  ok('td spin reaches choose', w.state.phase === 'choose');

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
