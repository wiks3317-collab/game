/* 派對遊戲大集合主程式（自 index.html 拆出；資料在 data.js、樣式在 style.css） */
"use strict";
/* 資料（THEMES/TRUTHS/GAME_TYPES 等）在 data.js，樣式在 style.css */
function holidayDates(year){
  var list=[
    {key:"newyear",date:new Date(year,11,31)},{key:"newyear",date:new Date(year,0,1)},
    {key:"valentine",date:new Date(year,1,14)},
    {key:"fathers",date:new Date(year,7,8)},
    {key:"halloween",date:new Date(year,9,31)},
    {key:"xmas",date:new Date(year,11,25)}
  ];
  /* 母親節：五月第二個星期日 */
  var may1=new Date(year,4,1),off=(7-may1.getDay())%7;
  list.push({key:"mothers",date:new Date(year,4,1+off+7)});
  Object.keys(LUNAR_DATES).forEach(function(k){
    var md=LUNAR_DATES[k][year];
    if(md)list.push({key:k,date:new Date(year,parseInt(md.slice(0,2),10)-1,parseInt(md.slice(3,5),10))});
  });
  return list;
}
function detectTheme(now){
  now=now||new Date();
  var today=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  var best=null;
  [today.getFullYear()-1,today.getFullYear(),today.getFullYear()+1].forEach(function(y){
    holidayDates(y).forEach(function(h){
      var diff=Math.round((h.date-today)/86400000);
      if(diff<-3||diff>14)return;
      var score=diff>=0?diff:100-diff; /* 優先即將到來的節日，其次剛過的 */
      if(!best||score<best.score)best={key:h.key,diff:diff,score:score};
    });
  });
  return best?best.key:"party";
}
/* ============ 音效（全部 WebAudio 合成，不用外部音檔）============
   BGM：12 個節日主題各有自己的旋律/音色/節奏（簡單音階序列＋振盪器），
   音量壓低當背景；操作/勝負音效同樣即時合成。瀏覽器自動播放限制：
   首次使用者互動（點按/按鍵）後才建立 AudioContext 並開始出聲。
   無 AudioContext（jsdom、舊電視瀏覽器）時全部靜默降級，不影響遊戲。
   音樂與音效可分別開關，localStorage 記住，預設開啟。 */
var BGM_TRACKS={
  /* notes/bass 為 MIDI 音高（0=休止），每格八分音符，32 格一循環 */
  party:{bpm:132,wave:"triangle",vol:.042,bassWave:"sine",bassVol:.05,
    notes:[72,0,76,0,79,0,76,0,81,0,79,76,74,0,72,0,72,0,76,0,79,0,84,0,79,76,74,72,74,0,0,0],
    bass:[48,0,55,0,48,0,55,0,53,0,57,0,55,0,50,0,48,0,55,0,48,0,55,0,53,0,55,0,48,0,0,0]},
  newyear:{bpm:140,wave:"triangle",vol:.04,bell:true,bassWave:"sine",bassVol:.045,
    notes:[72,76,79,84,0,79,84,0,86,84,79,76,79,0,0,0,72,76,79,84,0,88,86,84,79,76,74,76,72,0,0,0],
    bass:[48,0,0,55,0,0,53,0,55,0,0,50,55,0,0,0,48,0,0,55,0,0,53,0,55,0,50,0,48,0,0,0]},
  cny:{bpm:112,wave:"triangle",vol:.045,bassWave:"sine",bassVol:.06,
    notes:[69,0,72,74,76,0,74,72,74,0,69,0,67,0,0,0,69,0,72,74,79,0,76,74,72,74,69,0,69,0,0,0],
    bass:[45,0,0,0,52,0,0,0,50,0,0,0,52,0,0,0,45,0,0,0,52,0,0,0,50,52,45,0,45,0,0,0]},
  valentine:{bpm:84,wave:"sine",vol:.05,bassWave:"sine",bassVol:.04,
    notes:[72,0,0,71,69,0,0,67,69,0,0,71,72,0,0,0,74,0,0,72,71,0,0,69,67,0,69,0,72,0,0,0],
    bass:[53,0,0,0,57,0,0,0,55,0,0,0,60,0,0,0,53,0,0,0,57,0,0,0,55,0,53,0,48,0,0,0]},
  lantern:{bpm:96,wave:"triangle",vol:.042,bell:true,bassWave:"sine",bassVol:.045,
    notes:[74,0,76,79,81,0,79,76,74,0,72,74,69,0,0,0,74,0,76,79,84,0,81,79,76,74,72,74,69,0,0,0],
    bass:[50,0,0,57,0,0,55,0,53,0,50,0,45,0,0,0,50,0,0,57,0,0,55,0,53,0,52,0,50,0,0,0]},
  mothers:{bpm:88,wave:"sine",vol:.05,bassWave:"sine",bassVol:.04,
    notes:[72,0,76,0,79,0,76,0,77,0,76,74,72,0,0,0,74,0,77,0,81,0,79,77,76,74,72,74,72,0,0,0],
    bass:[48,0,0,0,53,0,0,0,55,0,0,0,48,0,0,0,50,0,0,0,53,0,0,0,55,0,53,0,48,0,0,0]},
  dragonboat:{bpm:128,wave:"sawtooth",vol:.02,bassWave:"sine",bassVol:.085,
    notes:[69,0,69,72,74,0,72,69,67,0,69,0,64,0,0,0,69,0,69,72,76,0,74,72,74,72,69,67,69,0,0,0],
    bass:[36,0,36,0,43,0,36,0,36,0,36,0,43,0,0,0,36,0,36,0,43,0,36,0,41,0,43,0,36,0,0,0]},
  fathers:{bpm:92,wave:"triangle",vol:.045,bassWave:"sine",bassVol:.05,
    notes:[67,0,72,0,76,0,72,0,74,0,72,71,67,0,0,0,69,0,74,0,77,0,74,0,76,74,72,71,72,0,0,0],
    bass:[48,0,0,55,0,0,53,0,55,0,0,50,48,0,0,0,53,0,0,57,0,0,55,0,53,0,55,0,48,0,0,0]},
  qixi:{bpm:80,wave:"sine",vol:.045,bell:true,bassWave:"sine",bassVol:.035,
    notes:[81,0,0,79,76,0,0,74,76,0,0,79,81,0,0,0,84,0,0,81,79,0,0,76,74,0,76,0,81,0,0,0],
    bass:[57,0,0,0,64,0,0,0,62,0,0,0,57,0,0,0,53,0,0,0,57,0,0,0,55,0,57,0,57,0,0,0]},
  midautumn:{bpm:76,wave:"sine",vol:.05,bassWave:"sine",bassVol:.04,
    notes:[74,0,0,72,69,0,0,67,69,0,0,72,74,0,0,0,76,0,0,74,72,0,0,69,67,0,69,0,74,0,0,0],
    bass:[50,0,0,0,57,0,0,0,53,0,0,0,50,0,0,0,55,0,0,0,57,0,0,0,53,0,52,0,50,0,0,0]},
  halloween:{bpm:72,wave:"sawtooth",vol:.022,bassWave:"triangle",bassVol:.05,
    notes:[62,0,0,63,62,0,0,58,57,0,0,0,62,0,0,0,62,0,0,68,67,0,0,63,62,0,58,0,57,0,0,0],
    bass:[38,0,0,0,38,0,0,0,34,0,0,0,38,0,0,0,38,0,0,0,44,0,0,0,39,0,34,0,38,0,0,0]},
  xmas:{bpm:120,wave:"triangle",vol:.042,bell:true,bassWave:"sine",bassVol:.045,
    notes:[76,76,76,0,76,76,76,0,76,79,72,74,76,0,0,0,77,77,77,77,77,76,76,76,76,74,74,76,74,0,79,0],
    bass:[48,0,55,0,48,0,55,0,48,0,55,0,48,0,0,0,53,0,57,0,53,0,48,0,55,0,50,0,48,0,0,0]}
};
var SFX=(function(){
  var ctx=null,musicGain=null,sfxGain=null,noiseBuf=null;
  var unlocked=false,themeKey="party",bgmTimer=null,bgmStep=0,bgmNextAt=0;
  var lastPlay={},countTimers=[];
  function lsGet(k){try{return localStorage.getItem(k);}catch(e){return null;}}
  function lsSet(k,v){try{localStorage.setItem(k,v);}catch(e){}}
  var musicOn=lsGet("party-sound-music")!=="0";
  var sfxOn=lsGet("party-sound-sfx")!=="0";
  function supported(){
    return typeof window!=="undefined"
      &&!!(window.AudioContext||window.webkitAudioContext);
  }
  function ensureCtx(){
    if(ctx)return true;
    if(!supported())return false;
    try{
      var AC=window.AudioContext||window.webkitAudioContext;
      ctx=new AC();
      musicGain=ctx.createGain();musicGain.gain.value=1;musicGain.connect(ctx.destination);
      sfxGain=ctx.createGain();sfxGain.gain.value=1;sfxGain.connect(ctx.destination);
      var len=ctx.sampleRate*1;
      noiseBuf=ctx.createBuffer(1,len,ctx.sampleRate);
      var d=noiseBuf.getChannelData(0);
      for(var i=0;i<len;i++)d[i]=Math.random()*2-1;
      return true;
    }catch(e){ctx=null;return false;}
  }
  function mf(m){return 440*Math.pow(2,(m-69)/12);}
  function tone(freq,delay,dur,wave,vol,dest,slideTo){
    if(!ctx)return;
    try{
      var t=ctx.currentTime+(delay||0);
      var o=ctx.createOscillator(),g=ctx.createGain();
      o.type=wave||"sine";o.frequency.setValueAtTime(freq,t);
      if(slideTo)o.frequency.exponentialRampToValueAtTime(Math.max(20,slideTo),t+dur);
      g.gain.setValueAtTime(0.0001,t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002,vol),t+0.012);
      g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
      o.connect(g);g.connect(dest||sfxGain);
      o.start(t);o.stop(t+dur+0.05);
    }catch(e){}
  }
  function noise(delay,dur,vol,fType,fFrom,fTo){
    if(!ctx||!noiseBuf)return;
    try{
      var t=ctx.currentTime+(delay||0);
      var src=ctx.createBufferSource();src.buffer=noiseBuf;src.loop=true;
      var f=ctx.createBiquadFilter();f.type=fType||"lowpass";
      f.frequency.setValueAtTime(fFrom||1200,t);
      if(fTo)f.frequency.exponentialRampToValueAtTime(Math.max(30,fTo),t+dur);
      var g=ctx.createGain();
      g.gain.setValueAtTime(0.0001,t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002,vol),t+0.01);
      g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
      src.connect(f);f.connect(g);g.connect(sfxGain);
      src.start(t);src.stop(t+dur+0.05);
    }catch(e){}
  }
  function seq(notes,wave,vol,stepDur,noteDur){
    notes.forEach(function(m,i){
      if(m)tone(mf(m),i*(stepDur||0.11),noteDur||0.22,wave||"triangle",vol||0.09);
    });
  }
  /* ---- BGM 排程 ---- */
  function scheduleStep(track,step,when){
    var delay=when-ctx.currentTime;
    var stepDur=60/track.bpm/2;
    var m=track.notes[step%track.notes.length];
    if(m){
      tone(mf(m),delay,stepDur*1.7,track.wave,track.vol,musicGain);
      if(track.bell)tone(mf(m)*2,delay,stepDur*1.2,"sine",track.vol*0.35,musicGain);
    }
    var b=track.bass[step%track.bass.length];
    if(b)tone(mf(b),delay,stepDur*1.9,track.bassWave||"sine",track.bassVol||0.05,musicGain);
  }
  function bgmTick(){
    if(!ctx||!musicOn)return;
    var track=BGM_TRACKS[themeKey]||BGM_TRACKS.party;
    var stepDur=60/track.bpm/2;
    if(bgmNextAt<ctx.currentTime)bgmNextAt=ctx.currentTime+0.06;
    while(bgmNextAt<ctx.currentTime+0.35){
      scheduleStep(track,bgmStep,bgmNextAt);
      bgmStep++;bgmNextAt+=stepDur;
    }
  }
  function startBgm(){
    if(!musicOn||!unlocked||!ensureCtx())return;
    if(ctx.state==="suspended")ctx.resume().catch(function(){});
    if(bgmTimer)return;
    bgmStep=0;bgmNextAt=ctx.currentTime+0.08;
    bgmTick();
    bgmTimer=setInterval(bgmTick,120);
  }
  function stopBgm(){
    if(bgmTimer){clearInterval(bgmTimer);bgmTimer=null;}
  }
  /* ---- 操作/勝負音效 ---- */
  var THROTTLE={click:70,key:50,tap:45,count:160,clap:160,dice:300,draw:300,
    flip:200,vote:200,pop:150,turn:900,spin:1500,spinStop:600,join:600,
    countdown:400,go:600,coin:300,submit:200};
  function play(name,opt){
    if(!sfxOn||!unlocked)return false;
    var now=Date.now(),minGap=THROTTLE[name]||120;
    if(lastPlay[name]&&now-lastPlay[name]<minGap)return false;
    if(!ensureCtx())return false;
    if(ctx.state==="suspended")ctx.resume().catch(function(){});
    lastPlay[name]=now;
    opt=opt||{};
    switch(name){
      case "click":tone(880,0,0.06,"triangle",0.05,sfxGain,660);break;
      case "key":tone(1175,0,0.045,"sine",0.045);break;
      case "tap":tone(1319,0,0.03,"sine",0.035);break;
      case "pop":tone(523,0,0.09,"triangle",0.07,sfxGain,784);break;
      case "count":tone(587+((opt.n||0)%13)*28,0,0.1,"triangle",0.08);break;
      case "clap":noise(0,0.09,0.12,"bandpass",1800);noise(0.07,0.07,0.08,"bandpass",1500);break;
      case "dice":
        noise(0,0.07,0.1,"highpass",2000);noise(0.09,0.07,0.1,"highpass",2400);
        noise(0.18,0.09,0.12,"highpass",1800);tone(196,0.2,0.1,"sine",0.07);break;
      case "draw":case "flip":
        noise(0,0.18,0.07,"bandpass",600,2400);tone(784,0.1,0.1,"triangle",0.05);break;
      case "coin":
        tone(1976,0,0.09,"sine",0.07);tone(2637,0.08,0.16,"sine",0.07);break;
      case "spin":{
        var t=0;
        for(var i=0;i<26;i++){
          tone(660+i*22,t,0.045,"square",0.022);
          t+=0.045+Math.pow(i/26,2)*0.22;
        }
        break;}
      case "spinStop":tone(1568,0,0.28,"sine",0.09);tone(2093,0.02,0.34,"sine",0.06);break;
      case "vote":case "submit":tone(784,0,0.07,"triangle",0.06);tone(988,0.07,0.1,"triangle",0.06);break;
      case "turn":tone(1319,0,0.12,"sine",0.07);tone(1760,0.11,0.18,"sine",0.07);break;
      case "join":seq([72,76,79],"triangle",0.07,0.09,0.18);break;
      case "correct":seq([72,76,79,84],"triangle",0.09,0.09,0.24);break;
      case "wrong":
        tone(392,0,0.16,"sawtooth",0.045,sfxGain,370);
        tone(311,0.15,0.26,"sawtooth",0.045,sfxGain,294);break;
      case "win":
        seq([72,76,79,84],"triangle",0.1,0.11,0.26);
        tone(mf(79),0.46,0.16,"triangle",0.09);tone(mf(84),0.6,0.42,"triangle",0.11);
        noise(0.6,0.3,0.03,"highpass",4000);break;
      case "lose":seq([67,64,60,55],"triangle",0.09,0.17,0.3);break;
      case "result":seq([72,76,79],"triangle",0.08,0.1,0.24);break;
      case "explode":
        noise(0,0.7,0.24,"lowpass",900,60);
        tone(130,0,0.65,"sine",0.2,sfxGain,38);break;
      case "countdown":tone(880,0,0.09,"sine",0.07);break;
      case "go":tone(1319,0,0.26,"triangle",0.1);break;
      default:tone(880,0,0.06,"triangle",0.05);break;
    }
    return true;
  }
  function cancelCountdown(){
    countTimers.forEach(function(t){clearTimeout(t);});
    countTimers=[];
  }
  /* 結算倒數嗶聲：剩 3/2/1 秒各一聲，歸零一聲 go */
  function countdownTo(localNextAt){
    cancelCountdown();
    if(!localNextAt)return;
    [3000,2000,1000].forEach(function(ms){
      var wait=localNextAt-ms-Date.now();
      if(wait>0)countTimers.push(setTimeout(function(){play("countdown");},wait));
    });
    var wait0=localNextAt-Date.now();
    if(wait0>0)countTimers.push(setTimeout(function(){play("go");},wait0));
  }
  function refreshToggles(){
    if(typeof document==="undefined")return;
    document.querySelectorAll(".sound-toggle").forEach(function(b){
      var kind=b.getAttribute("data-sound");
      var on=kind==="music"?musicOn:sfxOn;
      b.textContent=(kind==="music"?"🎵 音樂":"🔊 音效")+(on?"開":"關");
      b.setAttribute("aria-pressed",on?"true":"false");
      b.classList.toggle("off",!on);
    });
  }
  function setMusic(on){
    musicOn=!!on;lsSet("party-sound-music",musicOn?"1":"0");
    if(musicOn)startBgm();else stopBgm();
    refreshToggles();
    return musicOn;
  }
  function setSfx(on){
    sfxOn=!!on;lsSet("party-sound-sfx",sfxOn?"1":"0");
    refreshToggles();
    if(sfxOn)play("click");
    return sfxOn;
  }
  function unlock(){
    if(unlocked){
      if(ctx&&ctx.state==="suspended")ctx.resume().catch(function(){});
      return;
    }
    unlocked=true;
    if(ensureCtx()&&ctx.state==="suspended")ctx.resume().catch(function(){});
    startBgm();
  }
  return {
    play:play,unlock:unlock,refreshToggles:refreshToggles,
    countdownTo:countdownTo,cancelCountdown:cancelCountdown,
    setMusic:setMusic,setSfx:setSfx,
    toggleMusic:function(){return setMusic(!musicOn);},
    toggleSfx:function(){return setSfx(!sfxOn);},
    toggle:function(kind){return kind==="music"?setMusic(!musicOn):setSfx(!sfxOn);},
    isMusicOn:function(){return musicOn;},
    isSfxOn:function(){return sfxOn;},
    isUnlocked:function(){return unlocked;},
    isBgmPlaying:function(){return !!bgmTimer;},
    supported:supported,
    theme:function(){return themeKey;},
    setTheme:function(key){
      var next=BGM_TRACKS[key]?key:"party";
      if(next===themeKey)return;
      themeKey=next;
      if(bgmTimer){bgmStep=0;if(ctx)bgmNextAt=ctx.currentTime+0.08;}
    }
  };
})();
/* 首次互動才解鎖出聲（自動播放限制）；之後每次互動確保 context 沒被系統暫停 */
["pointerdown","touchstart","keydown"].forEach(function(ev){
  document.addEventListener(ev,function(){SFX.unlock();},true);
});
document.addEventListener("visibilitychange",function(){
  if(document.visibilityState==="visible"&&SFX.isUnlocked()&&SFX.isMusicOn())
    SFX.setMusic(true);
});
/* 按鈕操作音效：全域委派，依按鈕種類給不同短音效（同一音效在 SFX.play 節流） */
document.addEventListener("click",function(e){
  var b=e.target&&e.target.closest?e.target.closest("button"):null;
  if(!b||b.disabled)return;
  if(b.classList.contains("sound-toggle")){SFX.toggle(b.getAttribute("data-sound"));return;}
  var id=b.id||"";
  if(id==="miniDiceRoll"){SFX.play("dice");return;}
  if(id==="miniPokerOne"||id==="miniPokerFive"){SFX.play("draw");return;}
  if(id==="miniCoinFlip"){SFX.play("coin");return;}
  if(id==="miniLuckyDraw"){SFX.play("spin");return;}
  if(id==="miniTapPad"||id==="tapPad"){SFX.play("tap");return;}
  if(id==="spinBtn"){SFX.play("spin");return;}
  if(b.hasAttribute("data-bombcount")||b.hasAttribute("data-pokercount")){SFX.play("count");return;}
  if(b.hasAttribute("data-oldmaid")){SFX.play("draw");return;}
  if(id==="heartFlipBtn"){SFX.play("flip");return;}
  if(b.classList.contains("heartSlapBtn")){SFX.play("clap");return;}
  if(b.hasAttribute("data-seven")){SFX.play(b.getAttribute("data-seven")==="clap"?"clap":"count");return;}
  if(b.hasAttribute("data-quiz")||b.hasAttribute("data-either")
     ||b.hasAttribute("data-ucvote")){SFX.play("vote");return;}
  if(b.hasAttribute("data-key")){SFX.play("key");return;}
  if(b.hasAttribute("data-minimem")){SFX.play("flip");return;}
  if(b.hasAttribute("data-minirps"))return; /* 結果音效在 miniRps 內播 */
  if(b.hasAttribute("data-rps")){SFX.play("pop");return;}
  if(b.hasAttribute("data-pickq")||b.hasAttribute("data-swap")){SFX.play("draw");return;}
  if(b.hasAttribute("data-resolve")){
    SFX.play(b.getAttribute("data-resolve")==="done"?"correct":"wrong");return;
  }
  if(b.classList.contains("draw-btn")){
    SFX.play(state&&(state.mode==="dice"||state.mode==="teamDice")?"dice":"draw");return;
  }
  if(b.classList.contains("cheersBtn")){SFX.play("coin");return;}
  SFX.play("click");
});
/* 狀態變化音效：勝負結算、轉盤、答對答錯、喊數、輪到自己、倒數等。
   只看公開 state 的前後差異，本機玩家輸贏播 win/lose，旁觀/電視播中立結算音。 */
var sfxPrev=null;
function sfxSummary(){
  if(!state)return null;
  var st=state;
  function lastGuess(o){
    var g=o&&o.guesses&&o.guesses.length?o.guesses[o.guesses.length-1]:null;
    return g?g.pid+":"+(g.ok?"1":"0"):"";
  }
  return {
    phase:st.phase,round:st.round,mode:st.mode,message:st.message||"",
    players:st.players?st.players.length:0,
    losers:(st.losers||[]).join(","),selected:(st.selectedIds||[]).join(","),
    picks:Object.keys(st.picks||{}).length,
    reactionGo:!!st.reactionGo||(st.phase==="battle"
      &&(st.mode==="reaction"||st.mode==="teamReaction")
      &&!!st.reactionGoAt&&Date.now()>=st.reactionGoAt),
    quizStage:st.quiz?st.quiz.stage:"",quizRound:st.quiz?st.quiz.round:0,
    quizCorrect:st.quiz&&st.quiz.result?(st.quiz.result.correctIds||[]).join(","):"",
    quizAnswered:st.quiz&&st.quiz.answers&&st.quiz.answers[myId]!==undefined,
    eitherStage:st.either?st.either.stage:"",eitherRound:st.either?st.either.round:0,
    descGuess:st.desc&&st.desc.guesses?st.desc.guesses.length:0,
    descLast:lastGuess(st.desc),descSolved:st.desc?(st.desc.solvedBy||st.desc.revealed||""):"",
    drawGuess:st.draw&&st.draw.guesses?st.draw.guesses.length:0,
    drawLast:lastGuess(st.draw),drawSolved:st.draw?(st.draw.solvedBy||st.draw.revealed||""):"",
    liarStage:st.liar?st.liar.stage:"",kingCmd:!!(st.king&&st.king.command),
    avgStage:st.avg?st.avg.stage:"",avgRound:st.avg?st.avg.round:0,
    ucStage:st.uc?st.uc.stage:"",ucAlive:st.uc?st.uc.alive.length:0,
    ucDesc:st.uc?Object.keys(st.uc.descriptions||{}).length:0,
    sevenN:st.seven?st.seven.n:0,
    bombCur:(st.diceBomb?st.diceBomb.current:0)+(st.pokerBomb?st.pokerBomb.current:0),
    bombStage:(st.diceBomb?st.diceBomb.stage:"")+(st.pokerBomb?st.pokerBomb.stage:""),
    omSeq:st.oldMaid?st.oldMaid.drawSeq:0,
    omTotal:st.oldMaid?Object.keys(st.oldMaid.counts||{}).reduce(function(a,id){return a+st.oldMaid.counts[id];},0):0,
    heartStage:st.heart?st.heart.stage:"",
    heartFlipSeq:st.heart?st.heart.flipSeq:0,
    heartSlaps:st.heart?(st.heart.slaps||[]).length:0,
    idiomWord:st.idiom?(st.idiom.word||""):"",
    pwHist:st.pw?st.pw.history.length:0,
    cards:Object.keys(st.cards||{}).length,
    elimSpin:!!(st.elim&&st.elim.spinning),
    elimAlive:st.elim?st.elim.alive.length:0,
    nextAt:st.nextAt||0,
    turn:typeof currentTurnId==="function"?currentTurnId():""
  };
}
function sfxResultSound(cur){
  var losers=cur.losers?cur.losers.split(","):[];
  var selected=cur.selected?cur.selected.split(","):[];
  var iAmLoser=losers.indexOf(myId)>=0;
  var iAmIn=selected.indexOf(myId)>=0;
  if(iAmLoser){
    if(cur.message.indexOf("💥")>=0){
      SFX.play("explode");
      setTimeout(function(){SFX.play("lose");},420);
    }else SFX.play("lose");
  }else if(iAmIn&&losers.length)SFX.play("win");
  else SFX.play("result");
}
function sfxOnRender(){
  var cur=sfxSummary();
  if(!cur){sfxPrev=null;return;}
  var prev=sfxPrev;sfxPrev=cur;
  if(!prev)return;
  var phaseChanged=cur.phase!==prev.phase;
  if(cur.players>prev.players)SFX.play("join");
  /* 轉盤開始/停止 */
  if(phaseChanged&&(cur.phase==="spinning"||cur.phase==="pickSpin"))SFX.play("spin");
  if(cur.elimSpin&&!prev.elimSpin)SFX.play("spin");
  if(prev.phase==="pickSpin"&&phaseChanged)SFX.play("spinStop");
  if(prev.elimSpin&&!cur.elimSpin&&cur.phase==="elim")SFX.play("spinStop");
  /* 結算：輸家名單新出現（或進入結算階段） */
  var losersChanged=cur.losers!==prev.losers&&cur.losers!=="";
  if(cur.phase==="battleResult"&&phaseChanged){
    if(cur.message.indexOf("平手")>=0)SFX.play("result");else sfxResultSound(cur);
  }else if(cur.phase==="partyResult"&&phaseChanged){
    sfxResultSound(cur);
  }else if(cur.phase==="choose"&&phaseChanged&&prev.phase==="spinning"){
    SFX.play("spinStop");
    setTimeout(function(){sfxResultSound(cur);},180);
  }else if(losersChanged&&cur.nextAt
      &&["quiz","either","describe","draw","king","liar","diceBomb","pokerBomb","oldMaid","heart"].indexOf(cur.phase)>=0){
    /* 各遊戲結算停留倒數時（quiz/either 另有答對答錯音效，下面處理） */
    if(cur.phase!=="quiz"&&cur.phase!=="either")sfxResultSound(cur);
  }
  /* 答對/答錯 */
  if(cur.phase==="quiz"&&cur.quizStage==="reveal"&&prev.quizStage!=="reveal"){
    if(cur.quizCorrect.split(",").indexOf(myId)>=0)SFX.play("correct");
    else if(cur.quizAnswered)SFX.play("wrong");
    else SFX.play("result");
  }
  if(cur.phase==="either"&&cur.eitherStage==="reveal"&&prev.eitherStage!=="reveal"){
    var eLosers=cur.losers?cur.losers.split(","):[];
    var eSel=cur.selected?cur.selected.split(","):[];
    if(eLosers.indexOf(myId)>=0)SFX.play("wrong");
    else if(eSel.indexOf(myId)>=0&&eLosers.length)SFX.play("correct");
    else if(eSel.indexOf(myId)>=0)SFX.play("wrong"); /* 平手全員喝 */
    else SFX.play("result");
  }
  if(cur.descGuess>prev.descGuess&&!cur.descSolved)
    SFX.play(cur.descLast.indexOf(myId+":")===0?"wrong":"vote");
  if(cur.drawGuess>prev.drawGuess&&!cur.drawSolved)
    SFX.play(cur.drawLast.indexOf(myId+":")===0?"wrong":"vote");
  if(cur.reactionGo&&!prev.reactionGo&&cur.phase==="battle")SFX.play("go");
  /* 決勝出招（別人擲骰/抽牌也聽得到；自己點擊的已被節流擋下重複） */
  if(cur.phase==="battle"&&cur.picks>prev.picks){
    if(cur.mode==="dice"||cur.mode==="teamDice")SFX.play("dice");
    else if(cur.mode==="poker"||cur.mode==="color")SFX.play("draw");
    else if(cur.mode==="reaction"||cur.mode==="teamReaction")SFX.play("go");
    else SFX.play("pop");
  }
  /* 喊數/敲桌/接龍/猜密碼 */
  if(cur.sevenN>prev.sevenN)
    SFX.play(cur.message.indexOf("敲桌子")>=0?"clap":"count",{n:prev.sevenN});
  if(cur.bombCur!==prev.bombCur&&cur.bombStage.indexOf("done")<0)
    SFX.play("count",{n:cur.bombCur});
  if(cur.omSeq>prev.omSeq&&cur.phase==="oldMaid")
    SFX.play(cur.omTotal<prev.omTotal-1?"correct":"draw");
  if(cur.heartFlipSeq>prev.heartFlipSeq&&cur.phase==="heart")
    SFX.play(cur.heartStage==="slap"?"go":"flip");
  if(cur.heartSlaps>prev.heartSlaps&&cur.phase==="heart")SFX.play("clap");
  if(cur.idiomWord&&cur.idiomWord!==prev.idiomWord&&cur.phase==="idiom")
    SFX.play("correct");
  if(cur.pwHist>prev.pwHist&&cur.phase==="password")SFX.play("count",{n:cur.pwHist});
  /* 臥底描述/投票/淘汰 */
  if(cur.ucDesc>prev.ucDesc)SFX.play("vote");
  if(cur.ucStage==="vote"&&prev.ucStage==="describe")SFX.play("turn");
  if(cur.ucAlive<prev.ucAlive&&cur.phase==="undercover")SFX.play("pop");
  if(cur.avgStage==="reveal"&&prev.avgStage!=="reveal"&&cur.phase==="avg")
    sfxResultSound(cur);
  /* 題目卡翻開 */
  if(cur.phase==="card"&&phaseChanged)SFX.play("flip");
  /* 輪到自己 */
  if(cur.turn&&cur.turn===myId&&prev.turn!==myId
     &&["battleResult","partyResult","lobby"].indexOf(cur.phase)<0)
    SFX.play("turn");
  /* 結算倒數嗶聲 */
  if(cur.nextAt&&cur.nextAt!==prev.nextAt)
    SFX.countdownTo(cur.nextAt-(typeof clockOffset!=="undefined"?clockOffset:0));
  if(!cur.nextAt&&prev.nextAt)SFX.cancelCountdown();
}

var currentTheme="party", themeOverride="auto";
function themeOf(key){return THEMES[key]||THEMES.party;}
function applyTheme(key){
  currentTheme=THEMES[key]?key:"party";
  var t=themeOf(currentTheme),root=document.documentElement;
  Object.keys(t.vars).forEach(function(k){root.style.setProperty(k,t.vars[k]);});
  document.title=t.label+"派對遊戲大集合";
  var k=$("kicker");if(k)k.textContent=t.kicker;
  var hub=$("hubEmoji");if(hub)hub.textContent=t.emoji;
  var je=$("joinEmoji");if(je)je.textContent=t.emoji;
  var fav=$("faviconLink");
  if(fav)fav.href="data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">'+t.emoji+"</text></svg>");
  if(typeof buildEmojiPick==="function")buildEmojiPick();
  if(typeof setParticles==="function")setParticles(t.particles);
  SFX.setTheme(currentTheme);
}
function themeEvents(){
  var m=themeOf(state&&state.theme?state.theme:currentTheme).mascots;
  return [
    {text:m[0]+"！本輪罰酒少 1 口（最少 1 口）。",penaltyMod:-1,pointsMul:1,freeSwap:false},
    {text:m[1]+"！本輪罰酒多 1 口。",penaltyMod:1,pointsMul:1,freeSwap:false},
    {text:m[2]+"！本輪完成挑戰的 ⭐ 積分加倍。",penaltyMod:0,pointsMul:2,freeSwap:false},
    {text:m[3]+"！本輪每位輸家可以免費換一次題。",penaltyMod:0,pointsMul:1,freeSwap:true,swapLabel:m[3]}
  ];
}
function questionPool(type){
  var bank=bankOf(type),theme=state&&state.theme?state.theme:currentTheme;
  return bank.map(function(q,i){return i;}).filter(function(i){
    return !bank[i][2]||bank[i][2]===theme;
  });
}
function physicalPool(){
  var theme=state&&state.theme?state.theme:currentTheme;
  return PHYSICAL_TASKS.filter(function(t){return !t.theme||t.theme===theme;});
}
function randomPhysicalTask(excludeText){
  var pool=physicalPool(),task;
  do{task=pool[Math.floor(Math.random()*pool.length)];}
  while(pool.length>1&&excludeText&&task.text===excludeText);
  return task;
}


/* ============ 本機身分與設定 ============ */
var myId = "p" + Math.random().toString(36).slice(2,10);
var myName = "", myEmoji = "🎉", myAvatar = "";
var role = null;
var peer = null, hostConn = null;
var conns = {}, connPlayer = {};
/* 安全加固（主持人端）：連線/觀戰/座位上限與每連線訊息速率上限 */
var MAX_HOST_CONNS = 24, MAX_SPECTATORS = 8, MAX_SEATS = 24;
var MSG_RATE_LIMIT = 30, MSG_RATE_WINDOW_MS = 1000, MSG_RATE_DISCONNECT = 90;
/* 重連憑證：playerId -> token，只存在主持人本機（不進 broadcast state），
   客人把自己那份存在自己裝置的 localStorage，離線認領座位時出示。 */
var hostReclaimTokens = {};
var hostDeviceUids = {};
var state = null;
var demoMode = false;
var lastSpinNonce = 0, wheelSig = "", toastTimer = null, lastVibeKey = "";
/* 主持人本機設定（同步進 state 給大家看） */
var hostPickCount = 3, hostCustomCount = 4, hostMode = "rps";
var hostQuestionMode = "picker", hostGameType = "td", hostSevenBase = 7, hostStopwatchSec = 5, hostLiarDicePer = 5, hostLiarWild = false;
var hostPenaltyTd = true; /* 輸家玩真心話大冒險開關 */
var hostBombDice = 0; /* 擲骰子數字炸彈骰子數（0=依參加人數自動取下限） */
var hostCustomQMode = "bank", hostQCount = 10; /* quiz/either 題目來源與總題數 */
var hostQCountMode = "total", hostQPer = 1; /* 計數方式：total 總題數（保底1題+先搶先贏）/ per 每人題數 */
function qTargetCount(n){
  return hostQCountMode==="per"?hostQPer*n:Math.max(hostQCount,n);
}
function qPerCap(){return hostQCountMode==="per"?hostQPer:5;}
var hostCustomQs = [], hostQQueue = []; /* 玩家投稿與待出題佇列（host-local，答案不 broadcast） */
var hostPartCount = "all", hostDesignated = {}; /* 參加人數與指定必參加 */
var hostPendingParticipants = null;
var hostSession = null; /* 連續進行：目前遊戲與參加者（主持人本機） */
var hostPenaltyReturn = null; /* 懲罰完成後要接續到哪一輪 */
var hostAutoTimer = null, hostAutoToken = 0, AUTO_NEXT_MS = 3500; /* 結算停留倒數 */
/* 本機互動暫存（不進 state） */
var chooseSel = {key:"",type:"truth"};
var pickLevelSel = {key:"",level:2}; /* 出題官本機選的尺度上限 */
var pickCatSel = "all";var pickSelQ=null; /* 出題官本機選的題目分類篩選 */
var Q_CATS = [["all","全部","🎲"],["感情","感情","💘"],["爆料","爆料","😈"],["搞笑","搞笑","🤣"],["日常","日常","🌿"],["刺激","刺激","🔥"]];
function questionCat(q){
  if(q[3])return q[3];
  var s=q[0];
  if(/另一半|前任|心動|告白|理想型|情人|十指|情歌|情話/.test(s))return "感情";
  if(/性感|相簿|搜尋|私訊|限時/.test(s))return "刺激";
  if(/秘密|丟臉|糗|說謊|黑歷史/.test(s))return "爆料";
  if(/模仿|唱|跳|學|喊|演/.test(s))return "搞笑";
  return "日常";
}
var myUcWord = "", myUcRound = 0; /* 臥底：主持人私下發給我的詞 */
var hostPwSecret = 0, hostUcWords = {}, hostUcSpies = []; /* 主持人本機秘密，不進 state */
var hostEitherVotes = {}, hostDescWord = "", hostDescTimer = null, hostKingNums = {};
var hostQuizAnswer = -1, hostDrawWord = "", hostIdiomTimer = null;
var myDrawWord = "";
var hostAvgPicks = {}, hostLiarDice = {}, myLiarDice = [];
var hostPokerCards = {}, myPokerView = {}; /* 撲克炸彈：牌面 host-local，我只收到別人的牌 */
var hostOldMaidHands = {}, myOldMaidHand = []; /* 抽鬼牌：手牌 host-local，每人只收到自己的手牌 */
var hostHeartDecks = {}, hostHeartPile = [], hostHeartDemoSlap = {}; /* 心臟病：牌堆朝下 host-local，中央牌堆只有頂牌公開 */
var STATE_V = 3, clockOffset = 0, intentionalLeave = false, reconnectTries = 0;
var ASSET_V = "20270101c"; /* 資源版號：須與 index.html 的 ?v= 與 sw.js SHELL 同步（測試斷言） */
var hostUsed = {quiz:[],either:[],uc:[],desc:[],draw:[]}; /* 題目/詞語不重複追蹤（主持人本機） */
var avatarSent = {}, avatarCache = {}; /* broadcast 頭像瘦身 */
function pickUnused(list,key){
  var used=hostUsed[key]||(hostUsed[key]=[]);
  var avail=list.map(function(_,i){return i;}).filter(function(i){return used.indexOf(i)<0;});
  if(!avail.length){used.length=0;avail=list.map(function(_,i){return i;});}
  var idx=avail[Math.floor(Math.random()*avail.length)];used.push(idx);return list[idx];
}
function firstGrapheme(str){
  str=String(str||"");
  try{
    if(typeof Intl!=="undefined"&&Intl.Segmenter){
      var seg=new Intl.Segmenter(undefined,{granularity:"grapheme"});
      var it=seg.segment(str)[Symbol.iterator]().next();
      return it.done?"":it.value.segment;
    }
  }catch(e){}
  return Array.from(str).slice(0,2).join("");
}
var myDescWord = "", myKingNum = 0;
var kingSel = {num:1,drinks:1};
var liarSel = {qty:1,face:2};
var keypadVal = "", keypadKey = "";
function keypadHtml(key,placeholder){
  if(keypadKey!==key){keypadKey=key;keypadVal="";}
  var keys=["1","2","3","4","5","6","7","8","9","C","0","⌫"];
  return '<div class="keypad-display">'+(keypadVal?esc(keypadVal)
      :'<span class="ph">'+esc(placeholder)+"</span>")+"</div>"
    +'<div class="keypad">'+keys.map(function(k){
        return '<button data-key="'+k+'" class="'+(k==="C"||k==="⌫"?"fn":"")+'">'+k+"</button>";
      }).join("")+"</div>";
}
var physicalSel = {key:"",ids:{}};
var reactionLocal = {key:"",goAt:0};
var stopwatchLocal = {round:"",startedAt:0,done:0};
var tapLocal = {key:"",count:0,started:false,endsAt:0,submitted:false};
var reactionTimer = null, tapInterval = null;

function $(id){return document.getElementById(id);}
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
/* CSS 繪製骰面：白底圓角方塊＋深色大圓點（1 點紅色大點，台灣骰子習慣），快速可判讀。
   sizeClass: die-lg / die-md（預設）/ die-sm / die-xs */
var DICE_PIPS={1:[[50,50]],2:[[28,28],[72,72]],3:[[25,25],[50,50],[75,75]],
  4:[[28,28],[72,28],[28,72],[72,72]],5:[[25,25],[75,25],[50,50],[25,75],[75,75]],
  6:[[28,22],[72,22],[28,50],[72,50],[28,78],[72,78]]};
function diceHTML(n,sizeClass){
  n=Math.max(1,Math.min(6,n|0||1));
  var cells=DICE_PIPS[n].map(function(p){
    return '<span class="pip" style="left:'+p[0]+'%;top:'+p[1]+'%"></span>';}).join("");
  return '<span class="die '+(sizeClass||"die-md")+(n===1?" die-one":"")+'" role="img" aria-label="'+n+' 點">'+cells+"</span>";
}
function diceRowHTML(dice,sizeClass){
  return '<span class="dice-row">'+dice.map(function(d){return diceHTML(d,sizeClass);}).join("")+"</span>";
}
function toast(msg,ms){var t=$("toast");t.textContent=msg;t.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(function(){t.classList.remove("show");},ms||2600);}
function showErr(msg){
  var e=$("entryErr");
  e.textContent="⚠️ "+msg;
  e.classList.remove("show");void e.offsetWidth;e.classList.add("show");
  toast("⚠️ "+msg,4000);
  try{e.scrollIntoView({behavior:"smooth",block:"center"});}catch(err){}
}
function clearErr(){$("entryErr").classList.remove("show");}
function shuffle(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var t=a[i];a[i]=a[j];a[j]=t;}return a;}
function playerById(id){if(!state)return null;for(var i=0;i<state.players.length;i++)if(state.players[i].id===id)return state.players[i];return null;}
function activePlayers(){return state.players.filter(function(p){return p.online;});}
function normName(n){return String(n||"").trim().replace(/\s+/g," ").toLowerCase();}
function safeAvatar(a){
  return (typeof a==="string"&&a.length<250000&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(a))?a:"";
}
function safeColor(c){
  return (typeof c==="string"&&/^#[0-9a-fA-F]{6}$/.test(c))?c:"#1f7a4d";
}
function sanitizePlayer(p){
  if(!p||typeof p!=="object")return null;
  var rawId=String(p.id||"");
  var safeId=/^[A-Za-z0-9_-]{1,40}$/.test(rawId)?rawId
    :"p"+Math.random().toString(36).slice(2,12);
  return {id:safeId,name:String(p.name||"玩家").slice(0,10),
    emoji:firstGrapheme(p.emoji||"🎉")||"🎉",avatar:safeAvatar(p.avatar),
    color:safeColor(p.color),drinks:Math.max(0,parseInt(p.drinks,10)||0),
    points:Math.max(0,parseInt(p.points,10)||0),streak:Math.max(0,parseInt(p.streak,10)||0),
    online:!!p.online,isHost:!!p.isHost,isDemo:!!p.isDemo};
}
function avatarHtml(p,cls){
  var av=safeAvatar(p.avatar),col=safeColor(p.color);
  if(av) return '<span class="'+cls+'" style="background:'+col+'"><img src='+av+' alt=""></span>';
  return '<span class="'+cls+'" style="background:'+col+'">'+esc(firstGrapheme(p.emoji||"🎉")||"🎉")+'</span>';
}
function levelBadge(level){
  var lv=LEVELS[level]||LEVELS[1];
  return '<span class="level-badge lv'+level+'">'+lv.icon+" "+lv.label+"</span>";
}
function penaltyFor(level){
  var mod=state&&state.event?state.event.penaltyMod:0;
  return Math.max(1,level+mod);
}
function pointsFor(level){
  var mul=state&&state.event?state.event.pointsMul:1;
  return level*mul;
}
function battleKey(){
  return state.round+"-"+state.battleRound+"-"+state.spinNonce+"-"+state.mode;
}

/* ============ 燈串 + 主題粒子 ============ */
var setParticles;
(function(){
  var cols=["#ff5d73","#f2b33d","#5fd598","#6ec6ff","#ff9ecb"];
  var html="";
  for(var i=0;i<18;i++) html+='<span class="bulb" style="background:'+cols[i%5]+';box-shadow:0 0 14px 3px '+cols[i%5]+';animation-delay:'+(i*0.13)+'s"></span>';
  $("lights").innerHTML=html;
  var cv=$("snow"),ctx=cv.getContext("2d"),flakes=[],icons=["🎉"];
  function resize(){cv.width=innerWidth;cv.height=innerHeight;}
  resize();addEventListener("resize",resize);
  for(var j=0;j<70;j++)flakes.push({x:Math.random(),y:Math.random(),r:13+Math.random()*15,s:.0005+Math.random()*.0013,d:Math.random()*6.28,icon:j});
  setParticles=function(list){icons=(list&&list.length)?list:["🎉"];};
  var reduced=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;
  (function draw(t){
    ctx.clearRect(0,0,cv.width,cv.height);
    var snowMode=icons.length===1&&icons[0]==="❄️";
    var limit=document.body.classList.contains("in-room")?24:70;
    flakes.slice(0,limit).forEach(function(f){
      if(!reduced){f.y+=f.s;f.x+=Math.sin(t/1600+f.d)*.00025;if(f.y>1.05){f.y=-.05;f.x=Math.random();}}
      if(snowMode){
        ctx.fillStyle="rgba(255,255,255,.85)";
        ctx.beginPath();ctx.arc(f.x*cv.width,f.y*cv.height,1+f.r/9,0,6.29);ctx.fill();
      }else{
        ctx.globalAlpha=.75;ctx.font=f.r+"px sans-serif";ctx.textAlign="center";
        ctx.fillText(icons[f.icon%icons.length],f.x*cv.width,f.y*cv.height);
        ctx.globalAlpha=1;
      }
    });
    requestAnimationFrame(draw);
  })(0);
})();

/* ============ 入口：頭像 + 主題選擇 ============ */
var buildEmojiPick;
(function(){
  var box=$("emojiPick");
  buildEmojiPick=function(){
    var list=themeOf(currentTheme).emojis;
    if(list.indexOf(myEmoji)<0&&!myAvatar)myEmoji=list[0];
    box.innerHTML="";
    list.forEach(function(e){
      var b=document.createElement("button");b.type="button";b.textContent=e;b.setAttribute("aria-label","選頭像 "+e);
      if(e===myEmoji&&!myAvatar)b.classList.add("sel");
      b.onclick=function(){
        myEmoji=e;myAvatar="";
        box.querySelectorAll("button").forEach(function(x){x.classList.remove("sel");});
        b.classList.add("sel");$("avatarPreview").innerHTML=esc(e);
      };
      box.appendChild(b);
    });
    if(!myAvatar)$("avatarPreview").innerHTML=esc(myEmoji);
  };
  $("avatarFile").addEventListener("change",function(ev){
    var file=ev.target.files&&ev.target.files[0];if(!file)return;
    var img=new Image(),url=URL.createObjectURL(file);
    img.onload=function(){
      var size=160,c=document.createElement("canvas");c.width=size;c.height=size;
      var ctx=c.getContext("2d"),s=Math.min(img.width,img.height);
      ctx.drawImage(img,(img.width-s)/2,(img.height-s)/2,s,s,0,0,size,size);
      myAvatar=c.toDataURL("image/jpeg",0.82);
      $("avatarPreview").innerHTML='<img src='+myAvatar+' alt="我的大頭貼">';
      box.querySelectorAll("button").forEach(function(x){x.classList.remove("sel");});
      URL.revokeObjectURL(url);toast("大頭貼好了 📷");
    };
    img.onerror=function(){showErr("照片讀不到，換一張試試，或先用表情頭像。");};
    img.src=url;
  });
  /* 主題選擇：預設自動偵測最近的節日，主持人可手動覆寫 */
  var sel=$("themeSel"),autoKey=detectTheme();
  var opt=document.createElement("option");opt.value="auto";
  opt.textContent="🤖 自動偵測（目前："+themeOf(autoKey).emoji+" "+themeOf(autoKey).label+"）";
  sel.appendChild(opt);
  Object.keys(THEMES).forEach(function(k){
    var o=document.createElement("option");o.value=k;
    o.textContent=THEMES[k].emoji+" "+THEMES[k].label;sel.appendChild(o);
  });
  sel.onchange=function(){
    themeOverride=sel.value;
    applyTheme(themeOverride==="auto"?detectTheme():themeOverride);
  };
  applyTheme(autoKey);
})();

/* 分享連結帶 ?room=XXXXXX 時自動填入房間碼；頭像預填上次的，名字隨機、房間碼預設空白 */
(function(){
  try{
    var saved=JSON.parse(localStorage.getItem("party-profile")||"null");
    /* 每次進入一律帶入新的隨機名字「玩家XXX」，可自行修改（不讀舊名字，避免舊名覆蓋） */
    $("myName").value="玩家"+(100+Math.floor(Math.random()*900));
    if(saved){
      if(saved.emoji)myEmoji=saved.emoji;
      if(saved.avatar&&safeAvatar(saved.avatar)){myAvatar=saved.avatar;
        $("avatarPreview").innerHTML='<img src='+myAvatar+' alt="我的大頭貼">';}
      else if(saved.emoji)$("avatarPreview").innerHTML=esc(saved.emoji);
      if(typeof buildEmojiPick==="function")buildEmojiPick();
    }
    var m=location.search.match(/[?&]room=(\d{6})/);
    if(m)$("roomInput").value=m[1];
  }catch(e){}
})();
function saveProfile(room){
  try{
    var prev=JSON.parse(localStorage.getItem("party-profile")||"{}");
    localStorage.setItem("party-profile",JSON.stringify({
      name:myName,emoji:myEmoji,avatar:myAvatar,room:room||prev.room||""}));
  }catch(e){}
}
function readProfile(){
  myName=$("myName").value.trim().replace(/\s+/g," ");
  if(!myName){showErr("先取個名字吧，大家才知道你是誰 🎉");$("myName").focus();return false;}
  clearErr();saveProfile();return true;
}
/* 重連憑證（客人端）：主持人加入成功時私下發 token，存在自己裝置
   localStorage（依房間碼分開存）。之後斷線/重整，用同房間碼＋同名字
   加入時出示，主持人驗證正確才把離線座位（罰酒/積分/遊戲位置）還給你；
   沒 token 或 token 不對就不能冒名拿別人的座位。 */
var RECLAIM_KEY="party-reclaim";
function loadReclaim(room){
  try{
    var all=JSON.parse(localStorage.getItem(RECLAIM_KEY)||"{}");
    var rec=all&&all[room];
    return (rec&&typeof rec.token==="string"&&rec.token)?rec:null;
  }catch(e){return null;}
}
function saveReclaim(room,name,playerId,token){
  try{
    var all=JSON.parse(localStorage.getItem(RECLAIM_KEY)||"{}");
    if(!all||typeof all!=="object")all={};
    all[room]={name:name,playerId:playerId,token:token};
    localStorage.setItem(RECLAIM_KEY,JSON.stringify(all));
  }catch(e){}
}
function deviceUid(){
  try{
    var u=localStorage.getItem("party-device-uid");
    if(!u){u="u"+Date.now().toString(36)+Math.random().toString(36).slice(2,10);
      localStorage.setItem("party-device-uid",u);}
    return u;
  }catch(e){return "";}
}
function reclaimTokenFor(room,name){
  var rec=loadReclaim(room);
  /* 只在同房間碼＋同名字時出示，避免把憑證送去別的房間/座位 */
  return (rec&&normName(rec.name)===normName(name))?rec.token:"";
}
function makePlayer(isHost){
  return {id:myId,name:myName,emoji:myEmoji,avatar:myAvatar,color:PCOLORS[0],
          drinks:0,points:0,streak:0,online:true,isHost:!!isHost,isDemo:false};
}
function freshState(code,hostPlayer){
  return {v:STATE_V,locked:false,spectatorCount:0,roomCode:code,theme:currentTheme,phase:"lobby",round:1,players:[hostPlayer],
    pickCount:3,customCount:4,mode:"rps",questionMode:"picker",gameType:"td",penaltyTd:true,pickSpin:null,pw:null,uc:null,partyResult:null,either:null,desc:null,king:null,seven:null,idiom:null,quiz:null,draw:null,elim:null,avg:null,liar:null,diceBomb:null,pokerBomb:null,oldMaid:null,heart:null,
    selectedIds:[],picks:{},losers:[],prevLosers:[],choices:{},cards:{},pickQueue:[],
    teams:{},physicalTask:null,reactionDelay:3000,reactionGoAt:0,deck:[],event:null,pointsAwarded:false,
    battleRound:1,tie:false,nextAt:0,nextLabel:"",message:"等朋友加入，主持人準備好就轉盤！",
    spinRotation:0,spinNonce:0,usedTruth:[],usedDare:[],miniCast:null};
}
function uniqueDemoName(name){
  var taken=state.players.some(function(p){return normName(p.name)===normName(name);});
  return taken?name+"2":name;
}

/* ============ 連線（PeerJS 點對點，主持人裝置當主機） ============ */
/* ICE：直連失敗時走 TURN 中繼（電視瀏覽器/NAT 嚴格環境補救，ICE 仍優先直連） */
var PEER_CONFIG={debug:0,config:{iceServers:[
  {urls:"stun:stun.l.google.com:19302"},
  {urls:"stun:stun1.l.google.com:19302"},
  {urls:"turn:openrelay.metered.ca:80",username:"openrelayproject",credential:"openrelayproject"},
  {urls:"turn:openrelay.metered.ca:443",username:"openrelayproject",credential:"openrelayproject"},
  {urls:"turn:openrelay.metered.ca:443?transport=tcp",username:"openrelayproject",credential:"openrelayproject"}
]}};
function watchPeerDisconnect(p){
  p.on("disconnected",function(){
    try{if(!p.destroyed)p.reconnect();}catch(e){}
  });
}
function genCode(){
  var s="";
  for(var i=0;i<6;i++)s+=Math.floor(Math.random()*10);
  return s;
}
function enterGame(){
  document.body.classList.add("in-room");
  document.body.classList.remove("tv-mode");
  $("tvView").hidden=true;
  $("entry").style.display="none";$("game").style.display="block";
  window.scrollTo(0,0);render();
}

/* ============ 主持人房間快照（斷線/重整後恢復） ============
   設計取捨：只存公開 state 與主持人設定，不存私人秘密
   （臥底詞、骰子、國王號碼、終極密碼等 host-local 資料一律不進 localStorage）。
   例外：重連憑證表（hostReclaimTokens）跟著快照存主持人自己的裝置，
   房間恢復後客人才能用原 token 認領座位；它從不 broadcast 給任何人。
   恢復時若進行中的遊戲需要秘密，安全降級回大廳（罰酒/積分/玩家保留），不卡死。 */
var SNAP_KEY="party-host-snapshot", SNAP_V=1, SNAP_TTL=6*60*60*1000, snapTimer=null;
var SNAP_SECRET_PHASES=["password","undercover","describe","king","quiz","draw","liar","either","avg","idiom","spinning","pickSpin","battle","pokerBomb","oldMaid","heart"];
function clearSnapshot(){try{localStorage.removeItem(SNAP_KEY);}catch(e){}}
function saveSnapshot(){
  if(role!=="host"||demoMode||!state||!/^\d{6}$/.test(state.roomCode))return;
  try{
    var snap={v:SNAP_V,savedAt:Date.now(),code:state.roomCode,hostId:myId,
      state:JSON.parse(JSON.stringify(state)),
      settings:{pickCount:hostPickCount,customCount:hostCustomCount,mode:hostMode,
        questionMode:hostQuestionMode,gameType:hostGameType,sevenBase:hostSevenBase,
        liarDicePer:hostLiarDicePer,liarWild:hostLiarWild,penaltyTd:hostPenaltyTd,
        partCount:hostPartCount,designated:hostDesignated,
        customQMode:hostCustomQMode,qCount:hostQCount,qCountMode:hostQCountMode,qPer:hostQPer,bombDice:hostBombDice,session:hostSession,penaltyReturn:hostPenaltyReturn},
      used:hostUsed,tokens:hostReclaimTokens};
    delete snap.state.serverNow;
    try{localStorage.setItem(SNAP_KEY,JSON.stringify(snap));}
    catch(e){ /* 配額不足（頭像太大）：去掉頭像再存一次 */
      snap.state.players.forEach(function(p){p.avatar="";});
      localStorage.setItem(SNAP_KEY,JSON.stringify(snap));
    }
  }catch(e){}
}
function scheduleSnapshot(){
  if(role!=="host"||demoMode||!state)return;
  clearTimeout(snapTimer);snapTimer=setTimeout(saveSnapshot,800);
}
function readSnapshot(){
  try{
    var snap=JSON.parse(localStorage.getItem(SNAP_KEY)||"null");
    if(!snap)return null;
    if(snap.v!==SNAP_V||!/^\d{6}$/.test(snap.code||"")||!snap.state
       ||!Array.isArray(snap.state.players)||Date.now()-snap.savedAt>SNAP_TTL){
      clearSnapshot();return null;
    }
    return snap;
  }catch(e){clearSnapshot();return null;}
}
function downgradeRestoredState(st){
  var downgraded=SNAP_SECRET_PHASES.indexOf(st.phase)>=0;
  if(downgraded){
    st.phase="lobby";st.selectedIds=[];st.picks={};st.pickQueue=[];
    st.pw=null;st.uc=null;st.either=null;st.desc=null;st.king=null;
    st.quiz=null;st.draw=null;st.liar=null;st.avg=null;st.idiom=null;st.pokerBomb=null;st.oldMaid=null;st.heart=null;
    st.pickSpin=null;st.partyResult=null;
  }
  if(st.elim)st.elim.spinning=false;
  st.nextAt=0;st.nextLabel="";
  return downgraded;
}
function showRestoreBox(){
  var snap=readSnapshot(),box=$("restoreBox");
  if(!box)return;
  if(!snap){box.hidden=true;return;}
  var mins=Math.max(1,Math.round((Date.now()-snap.savedAt)/60000));
  $("restoreText").textContent="房間碼 "+snap.code+"，共 "+snap.state.players.length
    +" 位玩家（第 "+(snap.state.round||1)+" 輪），約 "+mins
    +" 分鐘前中斷。恢復後用同一個房間碼，朋友重新加入即可接續罰酒與積分紀錄；"
    +"若中斷時正在玩需要秘密的遊戲（臥底、吹牛等），該局會回到大廳重新開始。";
  box.hidden=false;
}
function restoreSnapshot(){
  var snap=readSnapshot();
  if(!snap){showRestoreBox();return;}
  if(!readProfile())return;
  if(typeof Peer==="undefined"){showErr("連線元件載入失敗，請檢查網路後重新整理。");return;}
  var btn=$("restoreBtn");btn.disabled=true;btn.textContent="恢復中…";
  var tries=0;
  (function attempt(){
    peer=new Peer(PEER_PREFIX+snap.code,PEER_CONFIG);watchPeerDisconnect(peer);
    peer.on("open",function(){
      role="host";demoMode=false;intentionalLeave=false;myId=snap.hostId||myId;
      state=snap.state;
      var st=snap.settings||{};
      hostPickCount=st.pickCount||3;hostCustomCount=st.customCount||4;
      hostMode=st.mode||"rps";hostQuestionMode=st.questionMode||"picker";
      hostGameType=st.gameType||"td";hostSevenBase=st.sevenBase||7;
      hostLiarDicePer=st.liarDicePer||5;hostLiarWild=!!st.liarWild;
      hostPenaltyTd=st.penaltyTd!==false;hostPartCount=st.partCount||"all";
      hostDesignated=st.designated||{};
      hostCustomQMode=st.customQMode||"bank";hostQCount=st.qCount||10;hostQCountMode=st.qCountMode||"total";hostQPer=st.qPer||1;hostBombDice=st.bombDice||0;
      hostSession=st.session||null;hostPenaltyReturn=st.penaltyReturn||null;state.nextAt=0;state.nextLabel="";
      if(snap.used)hostUsed=snap.used;
      hostReclaimTokens=(snap.tokens&&typeof snap.tokens==="object")?snap.tokens:{};
      /* 清空秘密（本來就沒存，確保不殘留上一場的） */
      hostPwSecret=0;hostUcWords={};hostUcSpies=[];hostEitherVotes={};
      hostDescWord="";hostKingNums={};hostQuizAnswer=-1;hostDrawWord="";
      hostAvgPicks={};hostLiarDice={};hostCustomQs=[];hostQQueue=[];hostPokerCards={};myPokerView={};
      hostOldMaidHands={};myOldMaidHand=[];hostHeartDecks={};hostHeartPile=[];hostHeartDemoSlap={};
      state.spectatorCount=0;
      var downgraded=downgradeRestoredState(state);
      state.players.forEach(function(p){
        if(p.id===myId||p.isHost){p.id=myId;p.isHost=true;p.online=true;
          p.name=myName;p.emoji=myEmoji;if(myAvatar)p.avatar=myAvatar;}
        else p.online=!!p.isDemo;
      });
      if(state.theme)applyTheme(state.theme);
      state.message=downgraded
        ?"房間恢復了！中斷的那局需要秘密資料，已回到大廳，朋友重新加入後再開始 🎉"
        :"房間恢復了！朋友用原房間碼重新加入就能接續 🎉";
      saveProfile(snap.code);
      btn.disabled=false;btn.textContent="恢復房間";
      enterGame();saveSnapshot();
      toast("房間 "+snap.code+" 恢復成功 🎉");
    });
    peer.on("connection",function(conn){setupHostConn(conn);});
    peer.on("error",function(err){
      if(err.type==="unavailable-id"&&tries<5){
        tries++;try{peer.destroy();}catch(e){}
        setTimeout(attempt,1500);return;
      }
      btn.disabled=false;btn.textContent="恢復房間";
      showErr("恢復失敗（"+err.type+"），快照還留著，稍後再試一次。");
    });
  })();
}
window.addEventListener("pagehide",saveSnapshot);
document.addEventListener("visibilitychange",function(){
  if(document.visibilityState==="hidden")saveSnapshot();
  if(document.visibilityState==="visible"){
    if(peer&&!peer.destroyed&&peer.disconnected){
      try{peer.reconnect();}catch(e){}
    }
    if(role==="host"&&state){broadcast();render();}
    if(role==="guest"&&(!hostConn||!hostConn.open)&&state&&state.roomCode
       &&!intentionalLeave){
      reconnectTries=0;
      var ri=document.getElementById("roomInput");
      if(ri)ri.value=state.roomCode;
      role=null;
      document.getElementById("joinBtn").click();
    }
  }
});
$("createBtn").onclick=function(){
  if(!readProfile())return;
  if(typeof Peer==="undefined"){showErr("連線元件載入失敗，請檢查網路後重新整理。也可以先按「先自己試玩」。");return;}
  var btn=$("createBtn");btn.disabled=true;btn.textContent="開房間中…";
  var tries=0;
  (function attempt(){
    var code=genCode();
    peer=new Peer(PEER_PREFIX+code,PEER_CONFIG);watchPeerDisconnect(peer);
    peer.on("open",function(){
      role="host";demoMode=false;intentionalLeave=false;hostReclaimTokens={};
      state=freshState(code,makePlayer(true));saveProfile(code);
      btn.disabled=false;btn.textContent="開房間";
      enterGame();toast("房間開好了，把房間碼給朋友 🎉");
    });
    peer.on("connection",function(conn){setupHostConn(conn);});
    peer.on("error",function(err){
      if(err.type==="unavailable-id"&&tries<5){tries++;try{peer.destroy();}catch(e){}attempt();return;}
      btn.disabled=false;btn.textContent="開房間";
      showErr("開房間失敗（"+err.type+"），請檢查網路再試一次。");
    });
  })();
};
$("demoBtn").onclick=function(){
  if(!readProfile())return;
  role="host";demoMode=true;hostReclaimTokens={};
  state=freshState("試玩",makePlayer(true));
  themeOf(currentTheme).demo.slice(0,3).forEach(function(d,i){
    state.players.push({id:"demo"+i,name:uniqueDemoName(d[0]),emoji:d[1],avatar:"",
      color:PCOLORS[i+1],drinks:0,points:0,streak:0,online:true,isHost:false,isDemo:true});
  });
  enterGame();toast("示範玩家加入了，先玩一輪看看 🎉");
};
$("joinBtn").onclick=function(){
  if(!readProfile())return;
  var code=$("roomInput").value.trim();
  if(!/^\d{6}$/.test(code)){showErr("房間碼是 6 位數字，跟主持人確認一下喔。");return;}
  if(typeof Peer==="undefined"){showErr("連線元件載入失敗，請檢查網路後重新整理。");return;}
  var btn=$("joinBtn");btn.disabled=true;btn.textContent="連線中…";
  peer=new Peer(PEER_CONFIG);watchPeerDisconnect(peer);
  var done=false;
  var timer=setTimeout(function(){
    if(done)return;done=true;btn.disabled=false;btn.textContent="加入房間";
    showErr("連不上這個房間：確認房間碼沒打錯、主持人還在遊戲畫面裡，再試一次。");
    try{peer.destroy();}catch(e){}
  },14000);
  peer.on("open",function(){
    hostConn=peer.connect(PEER_PREFIX+code,{reliable:true});
    hostConn.on("open",function(){
      hostConn.send({type:"join",player:makePlayer(false),deviceUid:deviceUid(),
        reclaimToken:reclaimTokenFor(code,myName)});
    });
    hostConn.on("data",function(msg){
      if(msg.type==="state"){
        if(!done){done=true;clearTimeout(timer);role="guest";demoMode=false;
          intentionalLeave=false;reconnectTries=0;saveProfile(code);
          btn.disabled=false;btn.textContent="加入房間";enterGame();toast("加入成功，"+themeOf(state&&state.theme?state.theme:currentTheme).greet+" 🎉");}
        state=msg.state;
        if(state&&state.serverNow)clockOffset=state.serverNow-Date.now();
        if(state&&state.v!==STATE_V&&!window.__vWarned){
          window.__vWarned=true;
          toast("⚠️ 你和主持人的版本不同，請重新整理頁面再加入。",6000);
        }
        if(state&&state.theme&&state.theme!==currentTheme)applyTheme(state.theme);
        if(state&&Array.isArray(state.players)){
          state.players=state.players.map(sanitizePlayer).filter(Boolean);
          state.players.forEach(function(pl){
            if(pl.avatar)avatarCache[pl.id]=pl.avatar;
            else if(avatarCache[pl.id])pl.avatar=avatarCache[pl.id];
          });
        }
        render();
      }else if(msg.type==="reclaimToken"&&typeof msg.token==="string"&&msg.token){
        /* 主持人發的重連憑證：存自己裝置，下次同房間同名字回來認領座位 */
        saveReclaim(String(msg.roomCode||code),myName,String(msg.playerId||myId),msg.token);
      }else if(msg.type==="private"&&msg.kind==="ucWord"){
        myUcWord=String(msg.word||"");myUcRound=msg.round||0;render();
      }else if(msg.type==="private"&&msg.kind==="descWord"){
        myDescWord=String(msg.word||"");render();
      }else if(msg.type==="private"&&msg.kind==="liarDice"){
        myLiarDice=Array.isArray(msg.dice)?msg.dice:[];render();
      }else if(msg.type==="private"&&msg.kind==="drawWord"){
        myDrawWord=String(msg.word||"");render();
      }else if(msg.type==="private"&&msg.kind==="pokerView"){
        myPokerView=(msg.view&&typeof msg.view==="object")?msg.view:{};render();
      }else if(msg.type==="private"&&msg.kind==="oldMaidHand"){
        myOldMaidHand=Array.isArray(msg.hand)?msg.hand:[];render();
      }else if(msg.type==="private"&&msg.kind==="kingNum"){
        myKingNum=parseInt(msg.num,10)||0;render();
      }else if(msg.type==="stroke"&&state&&state.draw){
        if(msg.clear)state.draw.strokes=[];
        else if(Array.isArray(msg.points))state.draw.strokes.push(msg.points);
        paintDrawCanvas();
      }else if(msg.type==="kicked"){
        intentionalLeave=true;
        toast("你被主持人移出房間了 👋",5000);
        try{if(peer)peer.destroy();}catch(e){}
        leaveToEntry();
      }else if(msg.type==="reject"){
        done=true;clearTimeout(timer);btn.disabled=false;btn.textContent="加入房間";
        showErr(msg.reason||"加入失敗，請再試一次。");
        try{peer.destroy();}catch(e){}
      }
    });
    hostConn.on("close",function(){
      if(role!=="guest"||intentionalLeave)return;
      if(reconnectTries<10){
        reconnectTries++;
        $("statusLine").innerHTML="<b>連線中斷，自動重連中…（第 "+reconnectTries+" 次）</b>";
        setTimeout(function(){
          if(intentionalLeave||role!=="guest")return;
          role=null;try{if(peer)peer.destroy();}catch(e){}
          $("joinBtn").click();
        },1500*reconnectTries);
      }else{
        $("statusLine").innerHTML="<b>跟主持人的連線中斷了</b>，請重新整理後再加入一次。";
      }
    });
  });
  peer.on("error",function(err){
    if(done)return;
    if(err.type==="peer-unavailable"){
      done=true;clearTimeout(timer);btn.disabled=false;btn.textContent="加入房間";
      showErr("找不到這個房間碼，確認主持人已開房間、房間碼沒打錯。");
    }
  });
};
/* 重連換 ID：遞迴換掉 state 所有子結構與主持人本機私人資料中的舊 ID */
function remapPlayerId(oldId,newId){
  if(oldId===newId)return;
  function walk(v){
    if(Array.isArray(v))return v.map(walk);
    if(v&&typeof v==="object"){
      var out={};
      Object.keys(v).forEach(function(k){
        out[k===oldId?newId:k]=walk(v[k]);
      });
      return out;
    }
    return v===oldId?newId:v;
  }
  state=walk(state);
  hostUcWords=walk(hostUcWords);hostUcSpies=walk(hostUcSpies);
  hostKingNums=walk(hostKingNums);hostAvgPicks=walk(hostAvgPicks);
  hostLiarDice=walk(hostLiarDice);hostEitherVotes=walk(hostEitherVotes);
  hostDesignated=walk(hostDesignated);
  hostCustomQs=walk(hostCustomQs);hostQQueue=walk(hostQQueue);hostPokerCards=walk(hostPokerCards);
  hostOldMaidHands=walk(hostOldMaidHands);hostHeartDecks=walk(hostHeartDecks);
  hostSession=walk(hostSession);hostPenaltyReturn=walk(hostPenaltyReturn);
  Object.keys(connPlayer).forEach(function(k){
    if(connPlayer[k]===oldId)connPlayer[k]=newId;
  });
  if(hostReclaimTokens[oldId]){
    hostReclaimTokens[newId]=hostReclaimTokens[oldId];
    delete hostReclaimTokens[oldId];
  }
}
/* 重連憑證產生/比對（主持人本機驗證；token 不進 state、不 broadcast） */
function genReclaimToken(){
  try{
    var buf=new Uint8Array(16);
    (window.crypto||crypto).getRandomValues(buf);
    return Array.from(buf).map(function(b){
      return ("0"+b.toString(16)).slice(-2);}).join("");
  }catch(e){
    var s="";
    for(var i=0;i<32;i++)s+="0123456789abcdef"[Math.floor(Math.random()*16)];
    return s;
  }
}
function reclaimTokenOk(playerId,token){
  var stored=hostReclaimTokens[playerId];
  if(!stored)return false;
  if(typeof token!=="string"||token.length!==stored.length)return false;
  var diff=0;
  for(var i=0;i<stored.length;i++)diff|=stored.charCodeAt(i)^token.charCodeAt(i);
  return diff===0;
}
function cleanupHostConn(conn){
  var pid=connPlayer[conn.peer];
  var wasSpectator=!!connSpectator[conn.peer];
  delete conns[conn.peer];delete connPlayer[conn.peer];delete connSpectator[conn.peer];
  if(!state)return;
  if(wasSpectator){
    state.spectatorCount=spectatorCount();
    broadcast();render();
  }
  var p=pid&&playerById(pid);
  if(p&&p.online){p.online=false;state.message=p.name+" 離線了。";
    advanceOffline(pid);broadcast();render();demoAuto();}
}
/* 主持人端連線處理（安全加固）：
   - 身分綁定一次：連線加入玩家或觀戰後不能換 id、不能互換身分，
     之後所有訊息一律以綁定 id 為準，訊息自帶 id 與綁定不符直接丟棄。
   - 加入 id 不得與主持人/既有玩家重複（同名同 id 認領座位除外，見下）。
   - 離線座位認領（同名回來）需出示加入時發的重連 token，錯誤/缺漏拒絕；
     認領成功輪換新 token，舊 token 立即失效。鎖房時認領仍可（舊玩家回來），
     但新玩家與新觀戰者一律擋下；已在觀戰的不踢。
   - 連線總數（玩家+觀戰）與每連線每秒訊息數有上限，超限忽略、嚴重超限斷線。 */
function setupHostConn(conn){
  if(Object.keys(conns).length>=MAX_HOST_CONNS){
    try{conn.send({type:"reject",reason:"房間連線已滿（最多 "+MAX_HOST_CONNS+" 條），請稍後再試。"});}catch(e){}
    try{if(conn.close)conn.close();}catch(e){}
    return;
  }
  conns[conn.peer]=conn;
  var rate={windowStart:0,count:0};
  conn.on("data",function(msg){
    if(conns[conn.peer]!==conn)return; /* 已被清理/取代的舊連線 */
    if(!msg||typeof msg!=="object"||typeof msg.type!=="string")return;
    var now=Date.now();
    if(now-rate.windowStart>=MSG_RATE_WINDOW_MS){rate.windowStart=now;rate.count=0;}
    rate.count++;
    if(rate.count>MSG_RATE_DISCONNECT){
      cleanupHostConn(conn);
      try{if(conn.close)conn.close();}catch(e){}
      return;
    }
    if(rate.count>MSG_RATE_LIMIT)return; /* 超限忽略，不處理 */
    var boundId=connPlayer[conn.peer]||null;
    var isSpectator=!!connSpectator[conn.peer];
    if(msg.type==="spectate"){
      if(boundId||isSpectator)return; /* 身分已綁定，不能換/重複加入 */
      var claimedId=msg.id||(msg.player&&msg.player.id);
      if(claimedId&&playerById(String(claimedId))){
        conn.send({type:"reject",reason:"觀戰不能冒用玩家身分，請用觀戰身分重新加入 📺"});
        return;
      }
      if(state.locked){
        conn.send({type:"reject",reason:"房間已鎖定，主持人暫時不開放新的觀戰加入 🔒"});
        return;
      }
      if(spectatorCount()>=MAX_SPECTATORS){
        conn.send({type:"reject",reason:"觀戰台數已滿（最多 "+MAX_SPECTATORS+" 台）📺"});
        return;
      }
      /* 電視觀戰：唯讀加入，不進 players、不佔名額，只收公開版 state */
      connSpectator[conn.peer]=true;
      state.spectatorCount=spectatorCount();
      try{conn.send({type:"spectateState",state:publicStateForSpectator()});}catch(e){}
      broadcast();render();
      toast("📺 有電視加入觀戰（共 "+state.spectatorCount+" 台）");
    }else if(msg.type==="join"){
      if(boundId||isSpectator)return; /* 身分已綁定，不能換 id 重新加入 */
      var p=sanitizePlayer(msg.player);
      if(!p||!p.id||!p.name){conn.send({type:"reject",reason:"加入資料有問題，請重新整理再試。"});return;}
      var token=typeof msg.reclaimToken==="string"?msg.reclaimToken:"";
      var byId=playerById(p.id);
      /* 認領候選座位：同名離線座位，或同名同 id（快速重連/換裝置接管） */
      var existing=null;
      var duid=typeof msg.deviceUid==="string"?msg.deviceUid:"";
      if(duid&&hostDeviceUids[duid])existing=playerById(hostDeviceUids[duid]);
      if(existing&&existing.isHost)existing=null;
      if(!existing)state.players.forEach(function(x){
        if(!x.isHost&&!x.online&&normName(x.name)===normName(p.name))existing=x;
      });
      if(!existing&&byId&&!byId.isHost&&normName(byId.name)===normName(p.name))
        existing=byId;
      /* id 與主持人/既有玩家重複、又不是認領自己座位：一律拒絕（防冒充） */
      if(byId&&byId!==existing){
        conn.send({type:"reject",reason:"這個玩家身分已經有人用了，請重新整理後再加入。"});
        return;
      }
      var sameOnline=state.players.some(function(x){
        return x.online&&normName(x.name)===normName(p.name);});
      if(sameOnline&&!(existing&&existing.online&&reclaimTokenOk(existing.id,token))){
        conn.send({type:"reject",reason:"「"+p.name+"」這個名字已經有人用了，換一個名字再加入吧 🎉"});
        return;
      }
      if(existing){
        /* 認領座位需 token 正確。座位尚無 token 紀錄（舊版加入/舊快照恢復）
           時放行一次並補發，之後一律要 token，避免正常重連被鎖死。 */
        var uidOk=duid&&hostDeviceUids[duid]===existing.id;
        if(!uidOk&&hostReclaimTokens[existing.id]&&!reclaimTokenOk(existing.id,token)){
          conn.send({type:"reject",reason:"「"+p.name+"」是離線玩家的座位，需要原裝置的重連憑證才能拿回。請回原裝置/瀏覽器用同名字加入，或換一個名字以新玩家加入 🎉"});
          return;
        }
        /* 接管：關掉還綁在這個座位上的舊連線 */
        Object.keys(connPlayer).forEach(function(k){
          if(connPlayer[k]===existing.id&&conns[k]!==conn){
            var old=conns[k];
            delete conns[k];delete connPlayer[k];
            try{if(old.close)old.close();}catch(e){}
          }
        });
        var oldId=existing.id;
        remapPlayerId(oldId,p.id);
        existing=playerById(p.id);
        existing.emoji=p.emoji;existing.avatar=p.avatar;existing.online=true;
        existing.name=p.name;
        if(duid)hostDeviceUids[duid]=existing.id;
      }else{
        if(state.locked){
          conn.send({type:"reject",reason:"房間已鎖定，主持人暫時不開放新玩家加入 🔒"});
          return;
        }
        if(state.players.filter(function(x){return x.online;}).length>=12){
          conn.send({type:"reject",reason:"房間滿了（最多 12 人）。"});return;
        }
        if(state.players.length>=MAX_SEATS){
          conn.send({type:"reject",reason:"房間座位已滿，請主持人先移出離線玩家再加入。"});
          return;
        }
        p.color=PCOLORS[state.players.length%PCOLORS.length];
        p.drinks=0;p.points=0;p.streak=0;p.online=true;p.isHost=false;p.isDemo=false;
        state.players.push(p);if(duid)hostDeviceUids[duid]=p.id;
      }
      connPlayer[conn.peer]=p.id;
      /* 發/輪換重連憑證：只私下送給這條連線，舊 token 立即失效 */
      var newToken=genReclaimToken();
      hostReclaimTokens[p.id]=newToken;
      try{conn.send({type:"reclaimToken",token:newToken,playerId:p.id,
        roomCode:state.roomCode});}catch(e){}
      if(state.phase==="undercover"&&hostUcWords[p.id]){
        try{conn.send({type:"private",kind:"ucWord",word:hostUcWords[p.id],round:state.round});}catch(e){}
      }
      if(state.phase==="describe"&&state.desc&&state.desc.describerId===p.id&&hostDescWord){
        try{conn.send({type:"private",kind:"descWord",word:hostDescWord});}catch(e){}
      }
      if(state.phase==="liar"&&hostLiarDice[p.id]){
        try{conn.send({type:"private",kind:"liarDice",dice:hostLiarDice[p.id]});}catch(e){}
      }
      if(state.phase==="draw"&&state.draw&&state.draw.drawerId===p.id&&hostDrawWord){
        try{conn.send({type:"private",kind:"drawWord",word:hostDrawWord});}catch(e){}
      }
      if(state.phase==="pokerBomb"&&state.pokerBomb&&state.pokerBomb.stage==="play"
         &&state.selectedIds.indexOf(p.id)>=0){
        try{conn.send({type:"private",kind:"pokerView",view:pokerViewFor(p.id)});}catch(e){}
      }
      if(state.phase==="oldMaid"&&state.oldMaid&&state.oldMaid.stage==="play"
         &&state.selectedIds.indexOf(p.id)>=0){
        try{conn.send({type:"private",kind:"oldMaidHand",
          hand:hostOldMaidHands[p.id]||[]});}catch(e){}
      }
      if(state.phase==="king"&&hostKingNums[p.id]){
        try{conn.send({type:"private",kind:"kingNum",num:hostKingNums[p.id]});}catch(e){}
      }
      if(state.phase!=="lobby"&&hostSession&&hostSession.participants
         &&hostSession.participants.indexOf(p.id)<0){
        hostSession.participants.push(p.id);
        if(hostPenaltyReturn&&hostPenaltyReturn.participants
           &&hostPenaltyReturn.participants.indexOf(p.id)<0)
          hostPenaltyReturn.participants.push(p.id);
        state.message=p.name+" 加入了！這一局先觀戰，下一輪自動加入 🎉";
      }else{
        state.message=p.name+" 加入了！目前 "+activePlayers().length+" 人。";
      }
      broadcast();render();toast(p.name+" 加入房間 🎉");
    }else{
      if(isSpectator||!boundId)return; /* 觀戰唯讀、未加入者不能操作 */
      var claimed=msg.id!==undefined?msg.id
        :(msg.pid!==undefined?msg.pid:msg.playerId);
      if(claimed!==undefined&&claimed!==boundId)return; /* 冒用他人 id 丟棄 */
      handleAction(boundId,msg);
    }
  });
  conn.on("close",function(){cleanupHostConn(conn);});
}
function broadcast(){
  if(role!=="host"||demoMode)return;
  state.spectatorCount=spectatorCount();
  var pub=null;
  Object.keys(conns).forEach(function(k){
    try{
      if(connSpectator[k]){
        if(!pub){pub=publicStateForSpectator();pub.serverNow=Date.now();}
        conns[k].send({type:"spectateState",state:pub});
        return;
      }
      if(!connPlayer[k])return; /* 未完成加入綁定的連線不收 state */
      /* 客人只收白名單 state（guestStateFor）：秘密結算前不外送，
         每位客人只看得到自己的出招/作答/投票，其餘只給「已完成」佔位 */
      var slim=guestStateFor(connPlayer[k]);
      slim.serverNow=Date.now();
      slim.players.forEach(function(pl){
        var src=playerById(pl.id);
        pl.avatar=src?src.avatar||"":"";
        if(!pl.avatar)return;
        var sig=pl.avatar.length+":"+pl.avatar.slice(-24);
        var key=k+"|"+pl.id;
        if(avatarSent[key]===sig)pl.avatar="";
        else avatarSent[key]=sig;
      });
      conns[k].send({type:"state",state:slim});
    }catch(e){}
  });
}
function broadcastStroke(msg){
  if(role!=="host"||demoMode)return;
  Object.keys(conns).forEach(function(k){
    if(!connPlayer[k]&&!connSpectator[k])return; /* 未綁定連線不收 */
    try{conns[k].send(msg);}catch(e){}
  });
}
/* ============ 電視觀戰模式（Google TV / Samsung / LG 內建瀏覽器）============
   觀戰者以唯讀身分加入：不進 players、不佔名額、不影響遊戲邏輯。
   主持人只推送「公開版 state」：白名單逐欄挑選，私人資訊（撲克牌面、
   臥底詞、國王號碼、吹牛骰子、終極密碼、搶答答案、未結算的出招/投票）
   一律不進觀戰 state，電視是公開螢幕，絕不曝光秘密。
   轉盤類的預定結果（spinning 被抽中者、pickSpin 隨機挑中者、elim 被淘汰者）
   在主持人 state 裡是先算好的，公開版也要藏到揭曉為止，避免劇透。 */
var connSpectator={}; /* host 端：peerId -> true */
function spectatorCount(){
  return Object.keys(connSpectator).length;
}
function publicPlayer(p){
  return {id:p.id,name:p.name,emoji:p.emoji,avatar:"",color:p.color,
    drinks:p.drinks||0,points:p.points||0,streak:p.streak||0,
    online:!!p.online,isHost:!!p.isHost,isDemo:!!p.isDemo};
}
function pickFields(obj,fields){
  if(!obj)return null;
  var out={};
  fields.forEach(function(f){
    if(obj[f]!==undefined)out[f]=JSON.parse(JSON.stringify(obj[f]));
  });
  return out;
}
function publicStateForSpectator(st){
  st=st||state;
  if(!st)return null;
  var pub={
    v:st.v,roomCode:st.roomCode,theme:st.theme,phase:st.phase,round:st.round,
    gameType:st.gameType,mode:st.mode,penaltyTd:st.penaltyTd,
    questionMode:st.questionMode,pickCount:st.pickCount,customCount:st.customCount,
    message:st.message||"",battleRound:st.battleRound,tie:!!st.tie,
    nextAt:st.nextAt||0,nextLabel:st.nextLabel||"",
    spectatorCount:typeof spectatorCount==="function"?spectatorCount():0,
    players:(st.players||[]).map(publicPlayer),
    selectedIds:(st.selectedIds||[]).slice(),
    losers:(st.losers||[]).slice(),prevLosers:(st.prevLosers||[]).slice(),
    teams:JSON.parse(JSON.stringify(st.teams||{})),
    pickQueue:(st.pickQueue||[]).slice(),
    choices:{},cards:{},
    physicalTask:st.physicalTask?{emoji:st.physicalTask.emoji,text:st.physicalTask.text}:null,
    miniCast:st.miniCast||null,
    bettorId:st.bettorId||null,betChoice:st.betChoice||null,
    numberSetter:st.numberSetter||null,
    numberSet:st.numberTarget!==null&&st.numberTarget!==undefined,
    numberTarget:st.phase==="battleResult"?st.numberTarget:null,
    stopwatchSec:st.stopwatchSec||5,
    event:st.event?{text:st.event.text}:null,
    partyResult:st.partyResult?pickFields(st.partyResult,["title","lines","loserIds"]):null,
    pickSpin:null,pw:null,uc:null,either:null,desc:null,king:null,seven:null,
    idiom:null,quiz:null,draw:null,elim:null,avg:null,liar:null,
    diceBomb:null,pokerBomb:null,oldMaid:null,heart:null,
    /* 結算前出招保密：只有 battleResult 才公開 picks */
    picks:st.phase==="battleResult"?JSON.parse(JSON.stringify(st.picks||{})):{}
  };
  Object.keys(st.choices||{}).forEach(function(id){
    pub.choices[id]={type:st.choices[id].type};
  });
  Object.keys(st.cards||{}).forEach(function(id){
    pub.cards[id]=pickFields(st.cards[id],
      ["type","level","text","penalty","points","pickedBy","custom","resolved"]);
  });
  /* 轉盤劇透防護：揭曉前不公開被抽中/被挑中/被淘汰者 */
  if(st.phase==="spinning")pub.selectedIds=[];
  if(st.pickSpin){
    pub.pickSpin={gameType:st.pickSpin.gameType,
      designated:(st.pickSpin.designated||[]).slice(),
      chosenCount:(st.pickSpin.chosen||[]).length};
    pub.selectedIds=(st.pickSpin.designated||[]).slice();
  }
  if(st.pw)pub.pw=pickFields(st.pw,["low","high","order","turn","history"]);
  if(st.uc){
    pub.uc=pickFields(st.uc,["stage","round","alive","order","descIdx",
      "descriptions","candidates","revealed","spyCount"]);
    pub.uc.voteCount=Object.keys(st.uc.votes||{}).length;
    /* 臥底詞只有全場結束（partyResult）才公開 */
    var ucDone=st.phase==="partyResult";
    pub.uc.civWord=ucDone?st.uc.civWord:null;
    pub.uc.spyWord=ucDone?st.uc.spyWord:null;
  }
  if(st.either){
    pub.either=pickFields(st.either,["q","stage","total","round","authorId",
      "submittedIds","submitCount","submitCounts","lastSubmit","votedIds"]);
    pub.either.result=st.either.stage==="reveal"
      ?JSON.parse(JSON.stringify(st.either.result||null)):null;
  }
  if(st.desc){
    pub.desc=pickFields(st.desc,["order","idx","describerId","guesses","solvedBy","endsAt"]);
    pub.desc.revealed=(st.desc.solvedBy||st.desc.revealed)?st.desc.revealed:null;
  }
  if(st.king){
    pub.king=pickFields(st.king,["kingId","maxNum","command","targetNum","drinks"]);
    /* 號碼對照只有國王下令後才公開 */
    pub.king.reveal=st.king.command
      ?JSON.parse(JSON.stringify(st.king.reveal||null)):null;
  }
  if(st.seven)pub.seven=pickFields(st.seven,["n","base","order","turn"]);
  if(st.idiom)pub.idiom=pickFields(st.idiom,["order","turn","word","history","endsAt"]);
  if(st.quiz){
    pub.quiz=pickFields(st.quiz,["round","total","stage","authorId","q","opts",
      "submittedIds","submitCount","submitCounts","lastSubmit"]);
    pub.quiz.answerCount=Object.keys(st.quiz.answers||{}).length;
    /* 答案與個人作答只有揭曉後才公開 */
    pub.quiz.answers=st.quiz.stage==="reveal"
      ?JSON.parse(JSON.stringify(st.quiz.answers||{})):{};
    pub.quiz.result=st.quiz.stage==="reveal"
      ?JSON.parse(JSON.stringify(st.quiz.result||null)):null;
  }
  if(st.draw){
    pub.draw=pickFields(st.draw,["order","idx","drawerId","strokes","guesses","solvedBy","endsAt"]);
    pub.draw.revealed=(st.draw.solvedBy||st.draw.revealed)?st.draw.revealed:null;
  }
  if(st.elim){
    pub.elim=pickFields(st.elim,["alive","outOrder","spinning","lastOut"]);
    if(st.elim.spinning){
      pub.elim.lastOut=null;
      pub.selectedIds=(st.elim.alive||[]).slice();
    }
  }
  if(st.avg){
    pub.avg=pickFields(st.avg,["alive","outOrder","stage","round","pickedIds"]);
    pub.avg.result=st.avg.stage==="reveal"
      ?JSON.parse(JSON.stringify(st.avg.result||null)):null;
  }
  if(st.liar){
    pub.liar=pickFields(st.liar,["alive","diceCount","wild","order","turn","bid","stage","round"]);
    /* 骰子只有開牌後才公開 */
    pub.liar.revealed=st.liar.stage==="reveal"
      ?JSON.parse(JSON.stringify(st.liar.revealed||null)):null;
    pub.liar.lastResult=st.liar.stage==="reveal"
      ?JSON.parse(JSON.stringify(st.liar.lastResult||null)):null;
  }
  if(st.diceBomb)
    pub.diceBomb=pickFields(st.diceBomb,
      ["stage","order","turn","current","dice","target","diceCount","round","loserId","lastCall"]);
  if(st.pokerBomb){
    pub.pokerBomb=pickFields(st.pokerBomb,
      ["stage","order","turn","current","cycle","round","loserId","lastCall"]);
    /* 只公開輸家的牌（結算後），其他人的牌面永遠不進觀戰 state */
    pub.pokerBomb.revealed=st.pokerBomb.stage==="done"
      ?JSON.parse(JSON.stringify(st.pokerBomb.revealed||null)):null;
  }
  if(st.oldMaid)
    /* 抽鬼牌手牌永遠不進觀戰 state，只公開張數/安全名單/進度 */
    pub.oldMaid=pickFields(st.oldMaid,
      ["stage","order","turn","counts","safe","loserId","round","lastDraw","drawSeq"]);
  if(st.heart)
    /* 心臟病牌堆朝下不公開；中央頂牌是已翻開的公開資訊 */
    pub.heart=pickFields(st.heart,
      ["stage","order","turn","call","lastCall","top","pileCount","counts","out",
       "loserId","round","slaps","slapSeq","flipSeq","lastFlipperId","lastEvent"]);
  return pub;
}
/* ============ 客人 state 白名單 ============
   broadcast 給客人時逐人過濾：以電視觀戰公開版為底，再補客人遊玩需要的
   公開欄位（鎖房、轉盤角度/序號、題目已用紀錄、事件修正值、設定值）。
   秘密結算前不送：決勝出招、搶答作答、臥底投票只給本人自己的那份，
   其他人只給「已完成」佔位（畫面顯示已出招/已答/已投與人數）；
   牌堆順序（deck）永遠空陣列；反應綠燈毫秒（reactionDelay/reactionGoAt）
   不送，改由主持人在綠燈時刻 broadcast reactionGo=true 當訊號；
   轉盤中獎者欄位（spinning 的 selectedIds、pickSpin 的 chosen、
   elim 轉動中的 lastOut）比照電視藏到揭曉，spinRotation 僅供動畫。
   私人資訊（臥底詞、手牌、骰子、號碼等）維持 sendPrivate，不進此 state。 */
function guestStateFor(pid,st){
  st=st||state;
  if(!st)return null;
  var g=publicStateForSpectator(st);
  g.locked=!!st.locked;
  g.spinRotation=st.spinRotation||0;
  g.spinNonce=st.spinNonce||0;
  g.customQMode=st.customQMode||"bank";
  g.qCount=st.qCount||0;
  g.qCountMode=st.qCountMode||"total";
  g.qPer=st.qPer||1;
  g.usedTruth=(st.usedTruth||[]).slice();
  g.usedDare=(st.usedDare||[]).slice();
  g.deck=[]; /* 牌堆順序永遠不送客人 */
  g.reactionDelay=0; /* 綠燈毫秒不送客人 */
  g.reactionLights=st.reactionLights||0;
  g.reactionGo=st.phase==="battle"
    &&(st.mode==="reaction"||st.mode==="teamReaction")
    &&!!st.reactionGoAt&&Date.now()>=st.reactionGoAt;
  g.pointsAwarded=false;
  if(st.event)g.event=pickFields(st.event,
    ["text","penaltyMod","pointsMul","freeSwap","swapLabel"]);
  Object.keys(st.cards||{}).forEach(function(id){
    if(g.cards[id])g.cards[id].freeSwap=!!st.cards[id].freeSwap;
  });
  /* 決勝出招：結算前只有自己的招是真的，其他人佔位 true */
  if(st.phase!=="battleResult"){
    g.picks={};
    Object.keys(st.picks||{}).forEach(function(id){
      g.picks[id]=id===pid?JSON.parse(JSON.stringify(st.picks[id])):true;
    });
  }
  /* 分隊連點即時總數本來就公開顯示：只給兩隊合計，不給個人下數 */
  g.teamTotals=null;
  if(st.mode==="team"&&st.phase==="battle"){
    var totals={red:0,blue:0};
    (st.selectedIds||[]).forEach(function(id){
      if(st.picks&&st.picks[id]!==undefined&&totals[st.teams[id]]!==undefined)
        totals[st.teams[id]]+=st.picks[id];
    });
    g.teamTotals=totals;
  }
  /* 臥底投票：結算前只有自己投誰是真的，其他人佔位 true */
  if(g.uc){
    g.uc.votes={};
    Object.keys((st.uc&&st.uc.votes)||{}).forEach(function(id){
      g.uc.votes[id]=id===pid?st.uc.votes[id]:true;
    });
  }
  /* 搶答作答：揭曉前只有自己的作答是真的，其他人佔位 choice=-1 */
  if(g.quiz&&st.quiz&&st.quiz.stage!=="reveal"){
    g.quiz.answers={};
    Object.keys(st.quiz.answers||{}).forEach(function(id){
      g.quiz.answers[id]=id===pid
        ?JSON.parse(JSON.stringify(st.quiz.answers[id])):{choice:-1,at:0};
    });
  }
  return g;
}
/* 目前輪到誰（玩家端音效與電視大螢幕共用；只讀公開欄位） */
function currentTurnId(){
  if(!state)return "";
  var st=state;
  try{
    if(st.phase==="password"&&st.pw)return pwCurrentId()||"";
    if(st.phase==="undercover"&&st.uc&&st.uc.stage==="describe")
      return ucCurrentDescId()||"";
    if(st.phase==="describe"&&st.desc)return st.desc.describerId||"";
    if(st.phase==="draw"&&st.draw)return st.draw.drawerId||"";
    if(st.phase==="king"&&st.king&&!st.king.command)return st.king.kingId||"";
    if(st.phase==="seven"&&st.seven)return sevenCurrentId()||"";
    if(st.phase==="idiom"&&st.idiom)return idiomCurrentId()||"";
    if(st.phase==="liar"&&st.liar&&st.liar.stage==="bid")return liarCurrentId()||"";
    if(st.phase==="diceBomb"&&st.diceBomb&&st.diceBomb.stage==="play")
      return diceBombCurrentId()||"";
    if(st.phase==="pokerBomb"&&st.pokerBomb&&st.pokerBomb.stage==="play")
      return pokerBombCurrentId()||"";
    if(st.phase==="oldMaid"&&st.oldMaid&&st.oldMaid.stage==="play")
      return oldMaidCurrentId()||"";
    if(st.phase==="heart"&&st.heart&&st.heart.stage==="play")
      return heartCurrentId()||"";
    if(st.phase==="pickQuestion"&&st.pickQueue.length)return st.pickQueue[0];
  }catch(e){}
  return "";
}
var PHASE_LABELS={lobby:"大廳等待",spinning:"轉盤抽人",pickSpin:"轉盤挑參加者",
  battle:"決勝對決",battleResult:"結算",choose:"輸家選真心話／大冒險",
  pickQuestion:"出題官挑題",card:"懲罰題目卡",partyResult:"結算",
  password:"終極密碼",undercover:"誰是臥底",either:"二選一默契考驗",
  describe:"你說我猜",king:"國王遊戲",seven:"逢數過",idiom:"成語接龍",
  quiz:"冷知識搶答",draw:"你畫我猜",elim:"命運淘汰賽",avg:"平均數對決",
  liar:"吹牛大王",diceBomb:"擲骰子數字炸彈",pokerBomb:"撲克牌數字炸彈",
  oldMaid:"抽鬼牌",heart:"心臟病"};
function tvGameLabel(){
  if(!state)return "";
  if(state.phase==="battle"||state.phase==="battleResult"){
    var m=typeof MODES!=="undefined"&&MODES[state.mode];
    if(m)return m.emoji+" "+m.label;
  }
  var g=GAME_TYPES[state.gameType];
  return g?g.emoji+" "+g.label:"派對遊戲";
}
function tvName(id){
  var p=playerById(id);
  return p?esc(p.emoji)+" "+esc(p.name):"";
}
function tvNames(ids){
  return (ids||[]).map(tvName).filter(Boolean).join("、");
}
function tvDetailHtml(){
  var st=state,html="";
  function row(id,right,cls){
    var p=playerById(id);if(!p)return "";
    var team=st.teams&&st.teams[id]
      ?' <span class="team-tag '+st.teams[id]+'">'+(st.teams[id]==="red"?"紅隊":"藍隊")+"</span>":"";
    return '<div class="tv-row '+(cls||"")+'"><span class="tv-row-name">'
      +esc(p.emoji)+" "+esc(p.name)+team+'</span><span class="tv-row-res">'
      +(right||"")+"</span></div>";
  }
  if(st.phase==="lobby"){
    html+='<div class="tv-big">等主持人開始 🎡</div>'
      +'<p class="tv-hint">房間碼 <b>'+esc(st.roomCode)+"</b>，用手機輸入房間碼加入；"
      +"電視只觀戰，不佔玩家名額。</p>"
      +(st.spectatorCount?'<p class="tv-hint">📺 目前 '+st.spectatorCount+" 台電視觀戰中</p>":"");
  }else if(st.phase==="spinning"||st.phase==="pickSpin"){
    html+='<div class="tv-big">🎡 轉盤轉動中…</div>';
    if(st.pickSpin){
      html+='<p class="tv-hint">隨機挑 '+st.pickSpin.chosenCount+" 人上場"
        +(st.pickSpin.designated.length
          ?"，指定必參加："+tvNames(st.pickSpin.designated):"")+"</p>";
    }
  }else if(st.phase==="battle"||st.phase==="battleResult"){
    var reveal=st.phase==="battleResult";
    html+=st.selectedIds.map(function(id){
      var right;
      if(st.mode==="physical")
        right=reveal?(st.losers.indexOf(id)>=0?"💀 輸家":"✅ 過關"):"現場對決中…";
      else if(reveal)right=pickResultHtml(id,true)
        +(st.losers.indexOf(id)>=0?" 💀":"");
      else right=st.picks&&st.picks[id]!==undefined?"已出招 🔒":"出招中…";
      /* battle 階段公開 state 的 picks 為空，改用 message 外的等待狀態：
         觀戰者看不到誰已出招（避免電視洩漏），只顯示出戰名單 */
      if(!reveal&&st.mode!=="physical")right="出招中…";
      return row(id,right,reveal&&st.losers.indexOf(id)>=0?"loser":"");
    }).join("");
    if(st.physicalTask)
      html+='<p class="tv-hint">'+esc(st.physicalTask.emoji)+" "
        +esc(st.physicalTask.text)+"</p>";
  }else if(st.phase==="choose"||st.phase==="pickQuestion"){
    html+=st.losers.map(function(id){
      var ch=st.choices[id];
      return row(id,ch?(ch.type==="truth"?"💬 真心話":"🔥 大冒險"):"選擇中…","loser");
    }).join("");
  }else if(st.phase==="card"){
    html+=st.losers.map(function(id){
      var c=st.cards[id];if(!c)return "";
      return '<div class="tv-card"><div class="tv-card-who">'+tvName(id)+" "
        +(c.type==="truth"?"💬 真心話":"🔥 大冒險")+" "+levelBadge(c.level)
        +'</div><div class="tv-card-text">'+esc(c.text)+"</div>"
        +'<div class="tv-hint">'
        +(c.resolved?(c.resolved==="done"?"✅ 完成挑戰":"🍺 已罰酒")
          :"不敢罰酒 "+c.penalty+" 🍺，完成 +"+c.points+" ⭐")
        +"</div></div>";
    }).join("");
  }else if(st.phase==="password"&&st.pw){
    html+='<div class="tv-big">'+st.pw.low+" ~ "+st.pw.high+"</div>"
      +st.pw.history.slice().reverse().slice(0,6).map(function(h){
        return row(h.pid,"猜 "+h.guess+" "
          +(h.result==="boom"?"💥 爆炸":h.result==="low"?"⬆️ 太小":"⬇️ 太大"));
      }).join("");
  }else if(st.phase==="undercover"&&st.uc){
    var uc=st.uc;
    html+=uc.alive.map(function(id){
      var desc=uc.descriptions&&uc.descriptions[id];
      return row(id,desc?"「"+esc(desc)+"」"
        :(uc.stage==="vote"?"投票中 🗳️":"描述中…"));
    }).join("");
    if(uc.stage==="vote")
      html+='<p class="tv-hint">已投票 '+(uc.voteCount||0)+"／"+uc.alive.length+" 人</p>";
    var outIds=Object.keys(uc.revealed||{});
    if(outIds.length)
      html+='<p class="tv-hint">已淘汰：'+outIds.map(function(id){
        return tvName(id)+"（"+(uc.revealed[id]==="spy"?"🕵️ 臥底":"👤 平民")+"）";
      }).join("、")+"</p>";
  }else if(st.phase==="either"&&st.either){
    var e=st.either;
    if(e.stage==="submit"){
      html+='<div class="tv-big">✍️ 玩家出題中</div><p class="tv-hint">已投稿 '
        +(e.submitCount||0)+" 題，目標 "+e.total+" 題</p>";
    }else if(e.q){
      html+='<div class="tv-versus"><div class="tv-vs-opt">'+esc(e.q[0])
        +'</div><div class="tv-vs-mid">VS</div><div class="tv-vs-opt">'
        +esc(e.q[1])+"</div></div>";
      if(e.stage==="reveal"&&e.result){
        html+='<p class="tv-hint">選「'+esc(e.q[0])+"」："+tvNames(e.result.aIds)
          +"<br>選「"+esc(e.q[1])+"」："+tvNames(e.result.bIds)+"</p>";
      }else{
        html+='<p class="tv-hint">選邊中…（'+(e.votedIds?e.votedIds.length:0)
          +"／"+st.selectedIds.length+" 人）少數派喝 🍺</p>";
      }
    }
  }else if(st.phase==="describe"&&st.desc){
    var d=st.desc;
    html+='<div class="tv-big">🗣️ '+tvName(d.describerId)+" 描述中</div>"
      +(d.revealed?'<p class="tv-hint">答案是「'+esc(d.revealed)+"」</p>"
        :'<p class="tv-hint">答案保密中，猜中揭曉 🤫</p>')
      +(d.guesses||[]).slice().reverse().slice(0,6).map(function(g){
        return row(g.pid,"猜「"+esc(g.text)+"」"+(g.ok?" ✅":""));
      }).join("");
  }else if(st.phase==="king"&&st.king){
    var k=st.king;
    html+='<div class="tv-big">👑 國王是 '+tvName(k.kingId)+"</div>";
    if(k.command){
      html+='<p class="tv-hint">命令：「'+esc(k.command)+"」指定 "+k.targetNum
        +" 號，罰酒 "+k.drinks+" 🍺</p>";
      if(k.reveal)
        html+=Object.keys(k.reveal).map(function(id){
          return row(id,k.reveal[id]+" 號",
            k.reveal[id]===k.targetNum?"loser":"");
        }).join("");
    }else html+='<p class="tv-hint">其他人號碼保密中，等國王下令 🤫</p>';
  }else if(st.phase==="seven"&&st.seven){
    html+='<div class="tv-big">'+st.seven.n+"</div>"
      +'<p class="tv-hint">逢 '+st.seven.base+" 過：倍數或含 "+st.seven.base
      +" 要敲桌子，不能唸出來 🧮</p>";
  }else if(st.phase==="idiom"&&st.idiom){
    html+='<div class="tv-big">🐉 '+esc(st.idiom.word||"")+"</div>"
      +'<p class="tv-hint">接「'+esc((st.idiom.word||"").slice(-1))
      +"」開頭的成語，30 秒內接上</p>"
      +(st.idiom.history&&st.idiom.history.length>1
        ?'<p class="tv-hint">'+st.idiom.history.slice(-6).map(esc).join(" → ")+"</p>":"");
  }else if(st.phase==="quiz"&&st.quiz){
    var qz=st.quiz;
    if(qz.stage==="submit"){
      html+='<div class="tv-big">✍️ 玩家出題中</div><p class="tv-hint">已投稿 '
        +(qz.submitCount||0)+" 題，目標 "+qz.total+" 題</p>";
    }else{
      html+='<div class="tv-question">🧠 '+esc(qz.q||"")+"</div>"
        +(qz.opts||[]).map(function(o,i){
          var isAns=qz.stage==="reveal"&&qz.result&&qz.result.answer===i;
          return '<div class="tv-opt'+(isAns?" ans":"")+'">'
            +["A","B","C","D"][i]+". "+esc(o)+(isAns?" ✅":"")+"</div>";
        }).join("");
      if(qz.stage==="reveal"&&qz.result){
        html+='<p class="tv-hint">答對：'+tvNames(qz.result.correctIds)+"</p>";
      }else{
        html+='<p class="tv-hint">搶答中…（'+(qz.answerCount||0)+" 人已作答）答案保密中 🤫</p>";
      }
    }
  }else if(st.phase==="draw"&&st.draw){
    var dr=st.draw;
    html+='<div class="tv-big">🎨 '+tvName(dr.drawerId)+" 畫圖中</div>"
      +'<canvas id="tvDrawCanvas" width="300" height="300" aria-label="你畫我猜畫布"></canvas>'
      +(dr.revealed?'<p class="tv-hint">答案是「'+esc(dr.revealed)+"」</p>"
        :'<p class="tv-hint">答案保密中，猜中揭曉 🤫</p>')
      +(dr.guesses||[]).slice().reverse().slice(0,5).map(function(g){
        return row(g.pid,"猜「"+esc(g.text)+"」"+(g.ok?" ✅":""));
      }).join("");
  }else if(st.phase==="elim"&&st.elim){
    html+='<div class="tv-big">🎡 '+(st.elim.spinning?"轉盤轉動中…":"命運淘汰賽")+"</div>"
      +'<p class="tv-hint">還活著：'+tvNames(st.elim.alive)+"</p>"
      +(st.elim.outOrder.length
        ?'<p class="tv-hint">淘汰順序：'+tvNames(st.elim.outOrder)+"</p>":"");
  }else if(st.phase==="avg"&&st.avg){
    var av=st.avg;
    if(av.stage==="reveal"&&av.result){
      html+='<div class="tv-big">🎯 目標 '+av.result.target+"</div>"
        +Object.keys(av.result.picks||{}).map(function(id){
          return row(id,"選 "+av.result.picks[id],
            av.result.outs.indexOf(id)>=0?"loser":"");
        }).join("");
    }else{
      html+='<div class="tv-big">🎯 秘密選數字中</div><p class="tv-hint">已選 '
        +(av.pickedIds?av.pickedIds.length:0)+"／"+av.alive.length
        +" 人，離平均×0.8 最遠淘汰</p>";
    }
  }else if(st.phase==="liar"&&st.liar){
    var li=st.liar;
    html+='<div class="tv-big">🎲 '
      +(li.bid?tvName(li.bid.pid)+" 喊：至少 "+li.bid.qty+" 顆 "+li.bid.face
        :"等第一個人喊價")+"</div>"
      +'<p class="tv-hint">每人骰子保密中'+(li.wild?"，1 是萬用牌":"")
      +"，開牌才揭曉 🤫</p>";
    if(li.stage==="reveal"&&li.revealed){
      html+=Object.keys(li.revealed).map(function(id){
        return '<div class="tv-row"><span class="tv-row-name">'+tvName(id)
          +'</span><span class="tv-row-res">'
          +li.revealed[id].map(function(d){return diceHTML(d,"die-sm");}).join("")
          +"</span></div>";
      }).join("");
    }
  }else if(st.phase==="diceBomb"&&st.diceBomb){
    var db=st.diceBomb;
    html+='<div class="tv-big">'+db.current+" ／ 💣 "+db.target+"</div>"
      +'<div class="bomb-dice">'
      +db.dice.map(function(d){return diceHTML(d,"die-md");}).join("")+"</div>"
      +db.order.map(function(id){
        return row(id,db.stage==="done"&&id===db.loserId?"💥 爆炸":"",
          db.stage==="done"&&id===db.loserId?"loser":"");
      }).join("");
  }else if(st.phase==="pokerBomb"&&st.pokerBomb){
    var pb=st.pokerBomb;
    html+='<div class="tv-big">'+pb.current+"</div>"
      +'<p class="tv-hint">第 '+pb.cycle+" 圈 · 每人的牌面保密中，喊中自己點數就爆炸 💥</p>"
      +pb.order.map(function(id){
        var face="🂠 牌面保密";
        if(pb.stage==="done"&&id===pb.loserId&&pb.revealed&&pb.revealed[id])
          face=pokerCardLabel(pb.revealed[id])+"（"+pb.revealed[id].rank+" 點）💥";
        else if(pb.stage==="done")face="🂠 維持手牌（不公開）";
        return row(id,face,pb.stage==="done"&&id===pb.loserId?"loser":"");
      }).join("");
  }else if(st.phase==="oldMaid"&&st.oldMaid){
    var om=st.oldMaid;
    html+='<div class="tv-big">🃏👻 抽鬼牌</div>'
      +'<p class="tv-hint">手牌保密中 🤫 先出完手牌的人安全，最後剩鬼牌的人輸</p>'
      +om.order.map(function(id){
        var face=om.stage==="done"&&id===om.loserId?"👻 鬼牌在這裡！💀"
          :(om.safe.indexOf(id)>=0?"✅ 安全出完":"🂠 "+(om.counts[id]||0));
        return row(id,face,om.stage==="done"&&id===om.loserId?"loser":"");
      }).join("");
  }else if(st.phase==="heart"&&st.heart){
    var ht=st.heart;
    html+='<div class="tv-big">'
      +(ht.stage==="slap"?"🖐️ 拍牌！喊 "+ht.lastCall+" 翻到 "+ht.lastCall+"！"
        :ht.top?"喊 "+ht.lastCall+"，翻到 "+pokerCardLabel(ht.top)
        :"❤️ 心臟病")+"</div>"
      +'<p class="tv-hint">中央牌堆 '+ht.pileCount+" 張"
      +(ht.stage==="play"?"，下一張喊 "+ht.call:"")
      +"；牌堆朝下保密中 🤫</p>"
      +ht.order.map(function(id){
        var face=ht.stage==="done"&&id===ht.loserId?"💀 最後剩牌"
          :(ht.out.indexOf(id)>=0?"✅ 安全":"🂠 "+(ht.counts[id]||0))
          +((ht.slaps||[]).indexOf(id)>=0?" 🖐️已拍":"");
        return row(id,face,ht.stage==="done"&&id===ht.loserId?"loser":"");
      }).join("");
  }else if(st.phase==="partyResult"&&st.partyResult){
    html+='<div class="tv-big">'+esc(st.partyResult.title)+"</div>"
      +st.partyResult.lines.map(function(l){
        return '<p class="tv-hint">'+esc(l)+"</p>";
      }).join("");
  }
  if(st.event&&st.phase!=="lobby")
    html+='<p class="tv-hint">'+esc(st.event.text)+"</p>";
  return html;
}
function paintTvDraw(){
  var cvs=$("tvDrawCanvas");
  if(!cvs||!state||!state.draw)return;
  var c=cvs.getContext("2d");
  c.fillStyle="#fff8ea";c.fillRect(0,0,300,300);
  c.lineWidth=4;c.lineCap="round";c.lineJoin="round";c.strokeStyle="#222";
  (state.draw.strokes||[]).forEach(function(pts){
    if(!pts.length)return;
    c.beginPath();c.moveTo(pts[0][0],pts[0][1]);
    pts.forEach(function(pt){c.lineTo(pt[0],pt[1]);});
    c.stroke();
  });
}
var tvStatusMsg="";
function renderTv(){
  var box=$("tvContent");
  if(!box)return;
  if(!state){
    box.innerHTML='<div class="tv-center"><div class="tv-big">📺 電視觀戰</div>'
      +'<p class="tv-hint">'+esc(tvStatusMsg||"連線中…")+"</p></div>";
    return;
  }
  var st=state,turnId=currentTurnId();
  var sorted=st.players.slice().sort(function(a,b){
    return b.drinks-a.drinks||(b.points||0)-(a.points||0);
  });
  var recentLosers=st.losers.length?st.losers:(st.prevLosers||[]);
  var countdown="";
  if(st.nextLabel){
    var remain=Math.max(0,Math.ceil((st.nextAt-(Date.now()+clockOffset))/1000));
    countdown='<div class="tv-countdown">⏳ 等主持人按下一步：'+esc(st.nextLabel||"下一輪")+"</div>";
  }
  box.innerHTML=
    '<div class="tv-head"><div class="tv-title">'+esc(tvGameLabel())+"</div>"
    +'<div class="tv-meta">房間碼 <b>'+esc(st.roomCode)+"</b> · 第 "+st.round+" 輪 · "
    +esc(themeOf(st.theme||currentTheme).emoji+" "+themeOf(st.theme||currentTheme).label)
    +(st.spectatorCount?" · 📺 "+st.spectatorCount+" 台觀戰":"")
    +"</div></div>"
    +(tvStatusMsg?'<div class="tv-banner">'+esc(tvStatusMsg)+"</div>":"")
    +'<div class="tv-grid"><div class="tv-main">'
    +'<div class="tv-phase">'+esc(PHASE_LABELS[st.phase]||st.phase)+"</div>"
    +'<div class="tv-message">'+esc(st.message||"")+"</div>"
    +(turnId?'<div class="tv-turn">👉 輪到 '+tvName(turnId)+"</div>":"")
    +'<div class="tv-detail">'+tvDetailHtml()+"</div>"
    +(st.miniCast?'<div class="tv-cast"><div class="cast-title">📡 主持人廣播仲裁 · '
      +(MINI_CAST_LABEL[st.miniCast.key]||st.miniCast.key)+"</div>"
      +miniCastResultHtml(st.miniCast)+"</div>":"")
    +countdown
    +(recentLosers.length
      ?'<div class="tv-losers">💀 '+(st.losers.length?"本輪輸家":"最近輸家")+"："
        +tvNames(recentLosers)+"</div>":"")
    +'</div><div class="tv-side"><div class="tv-side-title">👥 玩家與罰酒排行</div>'
    +sorted.map(function(p,i){
      var inGame=st.selectedIds.indexOf(p.id)>=0;
      var isLoser=st.losers.indexOf(p.id)>=0;
      return '<div class="tv-player'+(p.id===turnId?" turn":"")
        +(isLoser?" loser":"")+(p.online?"":" off")+'">'
        +'<span class="tv-rank">'+(i===0&&p.drinks>0?"👑":(i+1))+"</span>"
        +'<span class="tv-pname">'+esc(p.emoji)+" "+esc(p.name)
        +(p.isHost?" 👑":"")+(inGame?" ·出戰中":"")
        +(p.id===turnId?" 👉":"")+(isLoser?" 💀":"")
        +(p.online?"":"（離線）")+"</span>"
        +'<span class="tv-score">'+p.drinks+" 🍺<br>"+(p.points||0)+" ⭐</span></div>";
    }).join("")
    +"</div></div>";
  paintTvDraw();
}
/* ---- 觀戰連線（唯讀；斷線自動重連） ---- */
var tvCode="",tvTries=0,tvAttempt=0,tvConnected=false,tvIntentional=false,tvRetryTimer=null;
function showTvScreen(msg){
  document.body.classList.add("tv-mode");
  document.body.classList.remove("in-room");
  $("entry").style.display="none";$("game").style.display="none";
  $("tvView").hidden=false;
  tvStatusMsg=msg||"";
  renderTv();
  SFX.refreshToggles();
}
function tvFail(msg){
  tvConnected=false;
  tvStatusMsg=msg;
  var retry=$("tvRetryBtn");if(retry)retry.hidden=false;
  renderTv();
}
function joinSpectator(code,isRetry){
  code=String(code||"").trim();
  if(!/^\d{6}$/.test(code)){showErr("房間碼是 6 位數字，跟主持人確認一下喔。");return;}
  if(typeof Peer==="undefined"){
    showTvScreen("連線元件載入失敗，請檢查網路後重新整理 📺");
    tvFail("連線元件載入失敗，請檢查網路後重新整理 📺");
    return;
  }
  tvCode=code;tvIntentional=false;
  if(!isRetry)tvTries=0;
  var attempt=++tvAttempt;
  role="spectator";demoMode=false;
  var retryBtn=$("tvRetryBtn");if(retryBtn)retryBtn.hidden=true;
  showTvScreen(isRetry
    ?"連線中斷，自動重連中…（第 "+tvTries+" 次）📺"
    :"連線到房間 "+code+" 中…📺");
  try{if(peer)peer.destroy();}catch(e){}
  peer=new Peer(PEER_CONFIG);watchPeerDisconnect(peer);
  var gotState=false;
  var timer=setTimeout(function(){
    if(attempt!==tvAttempt||gotState)return;
    tvAttempt++;
    try{if(peer)peer.destroy();}catch(e){}
    if(tvTries<2){
      tvTries++;
      tvStatusMsg="連線比較慢，自動重試中…（第 "+tvTries+" 次）📺";
      renderTv();
      joinSpectator(code,true);
      return;
    }
    tvFail("連不上這個房間：確認房間碼沒打錯、主持人還在遊戲裡（主持人也要是最新版），再按「重新連線」試一次 📺");
  },20000);
  peer.on("open",function(){
    if(attempt!==tvAttempt)return;
    hostConn=peer.connect(PEER_PREFIX+code,{reliable:true});
    hostConn.on("open",function(){
      if(attempt===tvAttempt)hostConn.send({type:"spectate"});
    });
    hostConn.on("data",function(msg){
      if(attempt!==tvAttempt)return;
      if(msg.type==="spectateState"&&msg.state){
        gotState=true;clearTimeout(timer);
        tvConnected=true;tvTries=0;tvStatusMsg="";
        state=msg.state;
        if(state.serverNow)clockOffset=state.serverNow-Date.now();
        if(state.theme&&state.theme!==currentTheme)applyTheme(state.theme);
        render();
      }else if(msg.type==="stroke"&&state&&state.draw){
        if(msg.clear)state.draw.strokes=[];
        else if(Array.isArray(msg.points))state.draw.strokes.push(msg.points);
        paintTvDraw();
      }else if(msg.type==="reject"){
        clearTimeout(timer);
        tvFail(msg.reason||"觀戰加入失敗，請再試一次 📺");
      }
    });
    hostConn.on("close",function(){
      if(attempt!==tvAttempt||tvIntentional)return;
      clearTimeout(timer);
      if(gotState&&tvTries<12){
        tvTries++;
        tvConnected=false;
        tvStatusMsg="跟主持人的連線中斷，自動重連中…（第 "+tvTries+" 次）📺";
        renderTv();
        clearTimeout(tvRetryTimer);
        tvRetryTimer=setTimeout(function(){
          if(!tvIntentional)joinSpectator(tvCode,true);
        },Math.min(2500*tvTries,10000));
      }else if(gotState){
        tvFail("跟主持人的連線中斷了，房間可能已經結束。主持人重新開房後，按「重新連線」或回入口輸入新房間碼 📺");
      }
    });
  });
  peer.on("error",function(err){
    if(attempt!==tvAttempt||gotState)return;
    if(err.type==="peer-unavailable"){
      clearTimeout(timer);tvAttempt++;
      tvFail("找不到這個房間碼，確認主持人已開房間、房間碼沒打錯 📺");
    }
  });
}
function leaveSpectator(){
  tvIntentional=true;tvAttempt++;tvConnected=false;
  clearTimeout(tvRetryTimer);
  try{if(peer)peer.destroy();}catch(e){}
  leaveToEntry();
}

function paintDrawCanvas(){
  var dcv=$("drawCanvas");
  if(!dcv||!state||!state.draw)return;
  var dctx=dcv.getContext("2d");
  dctx.clearRect(0,0,300,300);
  dctx.lineWidth=4;dctx.lineCap="round";dctx.lineJoin="round";dctx.strokeStyle="#222";
  (state.draw.strokes||[]).forEach(function(pts){
    if(!pts.length)return;
    dctx.beginPath();dctx.moveTo(pts[0][0],pts[0][1]);
    pts.forEach(function(pt){dctx.lineTo(pt[0],pt[1]);});
    dctx.stroke();
  });
}
function sendAction(msg){
  if(role==="host")handleAction(myId,msg);
  else if(hostConn&&hostConn.open){msg.id=myId;hostConn.send(msg);}
}
function inviteUrl(){
  var code=state?state.roomCode:"";
  return location.origin+location.pathname+"?openExternalBrowser=1"
    +(code?"&room="+encodeURIComponent(code):"");
}
$("shareBtn").onclick=function(){
  var url=inviteUrl();
  var text="來玩派對遊戲！點連結用外部瀏覽器開啟，房間碼已經幫你填好了 🎉 "+url;
  if(navigator.share){
    navigator.share({title:"派對遊戲邀請",text:text,url:url}).catch(function(){});
  }else if(navigator.clipboard&&navigator.clipboard.writeText){
    navigator.clipboard.writeText(text).then(function(){toast("邀請連結複製好了，貼到 LINE 給朋友 📤");},
      function(){toast(url);});
  }else toast(url);
};
var qrLibPromise=null,qrForCode="";
function loadQrLib(){
  if(window.QRCode)return Promise.resolve();
  if(qrLibPromise)return qrLibPromise;
  qrLibPromise=new Promise(function(resolve,reject){
    var sc=document.createElement("script");
    sc.src="https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js";
    sc.integrity="sha384-3zSEDfvllQohrq0PHL1fOXJuC/jSOO34H46t6UQfobFOmxE5BpjjaIJY5F2/bMnU";
    sc.crossOrigin="anonymous";
    sc.onload=function(){resolve();};
    sc.onerror=function(){qrLibPromise=null;reject(new Error("qr lib load failed"));};
    document.head.appendChild(sc);
  });
  return qrLibPromise;
}
$("qrBtn").onclick=function(){
  var panel=$("qrPanel"),btn=$("qrBtn");
  var opening=!panel.classList.contains("show");
  panel.classList.toggle("show",opening);
  btn.setAttribute("aria-expanded",opening?"true":"false");
  if(!opening)return;
  var url=inviteUrl();
  if(qrForCode===url)return;
  loadQrLib().then(function(){
    $("qrBox").innerHTML="";
    new QRCode($("qrBox"),{text:url,width:220,height:220,
      correctLevel:QRCode.CorrectLevel.M});
    qrForCode=url;
  }).catch(function(){
    toast("QR Code 載入失敗，先用分享邀請連結吧 📤",4000);
  });
};
$("copyCodeBtn").onclick=function(){
  var code=state?state.roomCode:"";
  if(navigator.clipboard&&navigator.clipboard.writeText){
    navigator.clipboard.writeText(code).then(function(){toast("房間碼複製好了："+code);},
      function(){toast("房間碼是 "+code);});
  }else toast("房間碼是 "+code);
};
function leaveToEntry(){
  peer=null;hostConn=null;conns={};connPlayer={};connSpectator={};hostReclaimTokens={};
  state=null;role=null;demoMode=false;tvConnected=false;tvStatusMsg="";document.body.classList.add("at-home");
  wheelSig="";lastSpinNonce=0;sfxPrev=null;SFX.cancelCountdown();
  document.body.classList.remove("in-room");
  document.body.classList.remove("tv-mode");
  $("tvView").hidden=true;
  $("modalBackdrop").classList.remove("show");
  $("qrPanel").classList.remove("show");
  $("qrBtn").setAttribute("aria-expanded","false");
  $("game").style.display="none";$("entry").style.display="grid";
  miniCastMode=false;
  miniOverlayClose();
  var castBtn=$("miniCastBtn");if(castBtn)castBtn.hidden=true;
  var castView=$("miniCastView");if(castView){castView.hidden=true;castView.innerHTML="";}
  miniFabSync(true);
  showRestoreBox();
  window.scrollTo(0,0);
}
$("leaveBtn").onclick=function(){
  var msg=role==="host"&&!demoMode
    ?"你是主持人，離開後房間會關閉、所有人斷線。確定要離開嗎？"
    :"確定要離開房間嗎？";
  if(!confirm(msg))return;
  intentionalLeave=true;
  if(role==="host"&&!demoMode)clearSnapshot();
  try{if(peer)peer.destroy();}catch(e){}
  leaveToEntry();
};
$("restoreBtn").onclick=restoreSnapshot;
$("discardSnapBtn").onclick=function(){clearSnapshot();showRestoreBox();toast("快照清除了 🗑️");};
showRestoreBox();
window.addEventListener("beforeunload",function(e){
  if(role==="host"&&!demoMode&&state){
    e.preventDefault();e.returnValue="你是主持人，離開後房間會關閉。";
  }
});
/* Service Worker：離線至少打得開殼（network-first，不會拿到舊版） */
if("serviceWorker" in navigator&&location.protocol.indexOf("http")===0){
  window.addEventListener("load",function(){
    navigator.serviceWorker.register("sw.js").then(function(reg){reg.update().catch(function(){});document.addEventListener("visibilitychange",function(){if(document.visibilityState==="visible")reg.update().catch(function(){});});}).catch(function(){});
  });
}

/* ============ 遊戲邏輯（主持人執行） ============ */
function eligiblePickers(targetId){
  var assigned=state.pickAssign&&state.pickAssign[targetId];
  if(assigned&&assigned!==targetId&&playerById(assigned))return [assigned];
  return (state.prevLosers||[]).filter(function(id){
    return id!==targetId&&!!playerById(id);
  });
}
/* 一位出題人對應一位輸家：上局輸家洗牌後逐一配對，不夠時再洗一輪 */
function buildPickAssign(loserIds){
  var pickers=shuffle((state.prevLosers||[]).filter(function(id){return !!playerById(id);}));
  var assign={};
  if(!pickers.length)return assign;
  var pool=pickers.slice();
  loserIds.forEach(function(target){
    if(!pool.length)pool=shuffle(pickers.slice());
    var idx=pool.findIndex(function(id){return id!==target;});
    if(idx<0){assign[target]=null;return;}
    assign[target]=pool.splice(idx,1)[0];
  });
  return assign;
}
function makeCard(type,level,text,pickedBy,custom){
  return {type:type,level:level,text:text,penalty:penaltyFor(level),
    points:pointsFor(level),pickedBy:pickedBy||null,custom:!!custom,
    freeSwap:!!(state.event&&state.event.freeSwap),resolved:null};
}
function bankOf(type){return type==="truth"?TRUTHS:DARES;}
function usedOf(type){return type==="truth"?state.usedTruth:state.usedDare;}
function drawRandomCard(type,level){
  var bank=bankOf(type),used=usedOf(type);
  var avail=questionPool(type).filter(function(i){
    return bank[i][1]===level&&used.indexOf(i)<0;
  });
  if(!avail.length){
    /* 這一級抽完了，重置這一級的已用紀錄 */
    var keep=used.filter(function(i){return bank[i][1]!==level;});
    used.length=0;keep.forEach(function(i){used.push(i);});
    avail=questionPool(type).filter(function(i){return bank[i][1]===level;});
  }
  var idx=avail[Math.floor(Math.random()*avail.length)];
  used.push(idx);
  return makeCard(type,level,bank[idx][0],null,false);
}
function dealAfterChoices(){
  state.cards={};state.pickQueue=[];
  state.pickAssign=buildPickAssign(state.losers);
  state.losers.forEach(function(id){
    if(state.questionMode==="picker"&&eligiblePickers(id).length){
      state.pickQueue.push(id);
    }else{
      var ch=state.choices[id];
      state.cards[id]=drawRandomCard(ch.type,1+Math.floor(Math.random()*3));
    }
  });
  if(state.pickQueue.length){
    state.phase="pickQuestion";
    var t=playerById(state.pickQueue[0]);
    state.message="上一輪輸家出題時間 😈 正在幫 "+t.name+" 挑題目…";
    autoPickQuestionIfStuck();
  }else{
    state.phase="card";
    state.message="題目出來了！做不到就喝 🍺";
  }
}
function finishBattle(losers,msg){
  if(state.bettorId&&state.betChoice&&isTeamMode(state.mode)){
    var loseTeam=losers.length?state.teams[losers[0]]:null;
    if(loseTeam&&state.betChoice===loseTeam&&losers.indexOf(state.bettorId)<0)
      losers=losers.concat([state.bettorId]);
    else if(loseTeam&&state.betChoice!==loseTeam){
      var bp=playerById(state.bettorId);if(bp)bp.points=(bp.points||0)+2;
    }
  }
  state.losers=losers;state.tie=false;state.phase="battleResult";
  losers.forEach(function(id){var p=playerById(id);if(p){
    p.streak=(p.streak||0)+1;
    if(!state.penaltyTd)p.drinks+=1;
  }});
  state.selectedIds.forEach(function(id){
    if(losers.indexOf(id)<0){var p=playerById(id);if(p)p.streak=0;}
  });
  state.message=msg||("輸家是："+losers.map(function(id){return playerById(id).name;}).join("、")+"！");
  autoAfterResult(losers);
}
function tieBattle(msg){
  state.losers=[];state.tie=true;state.phase="battleResult";state.message=msg;
  scheduleAutoNext(function(){hostNextBattle();},"再決勝一次");
}
function teamRpsMaybeNext(){
  var tr=state.teamRps;if(!tr)return false;
  var pair=tr.pairs[tr.round];if(!pair)return false;
  if(state.picks[pair[0]]===undefined||state.picks[pair[1]]===undefined)return false;
  var beats={rock:"scissors",scissors:"paper",paper:"rock"};
  var rp=state.picks[pair[0]],bp=state.picks[pair[1]];
  var rn=playerById(pair[0]).name,bn=playerById(pair[1]).name;
  var line;
  if(rp===bp){tr.draws++;line=rn+" vs "+bn+" 平手";}
  else if(beats[rp]===bp){tr.wins.red++;line=rn+" 勝 "+bn;}
  else{tr.wins.blue++;line=bn+" 勝 "+rn;}
  tr.results.push(line);
  tr.round++;
  if(tr.round>=tr.pairs.length){
    judgeBattle();
  }else{
    var np=tr.pairs[tr.round];
    state.message="第 "+tr.round+" 局："+line+"（紅 "+tr.wins.red+" 勝 vs 藍 "
      +tr.wins.blue+" 勝）· 第 "+(tr.round+1)+" 局 "
      +playerById(np[0]).name+" vs "+playerById(np[1]).name+" ✊";
  }
  return true;
}
function judgeBattle(){
  var ids=state.selectedIds,mode=state.mode;
  if(mode==="rps"){
    var types={};ids.forEach(function(id){types[state.picks[id]]=true;});
    var keys=Object.keys(types);
    if(keys.length!==2){tieBattle("平手！大家再猜一次 ✊✌️✋");return;}
    var beats={rock:"scissors",scissors:"paper",paper:"rock"};
    var losingType=beats[keys[0]]===keys[1]?keys[1]:keys[0];
    finishBattle(ids.filter(function(id){return state.picks[id]===losingType;}));
  }else if(mode==="color"){
    var counts={};ids.forEach(function(id){counts[state.picks[id]]=(counts[state.picks[id]]||0)+1;});
    var vals=Object.keys(counts).map(function(k){return counts[k];});
    var min=Math.min.apply(null,vals),max=Math.max.apply(null,vals);
    if(min===max){tieBattle("每種顏色一樣多人，平手重抽 🎨");return;}
    finishBattle(ids.filter(function(id){return counts[state.picks[id]]===min;}));
  }else if(mode==="dice"||mode==="poker"){
    var val=function(id){return mode==="dice"?state.picks[id]:state.picks[id].rank;};
    var vs=ids.map(val),mn=Math.min.apply(null,vs),mx=Math.max.apply(null,vs);
    if(mn===mx){tieBattle(mode==="dice"?"大家點數一樣，平手重擲 🎲":"大家牌面一樣大，平手重抽 🃏");return;}
    finishBattle(ids.filter(function(id){return val(id)===mn;}));
  }else if(mode==="stopwatch"){
    var target=(state.stopwatchSec||5)*1000;
    var worst=Math.max.apply(null,ids.map(function(id){
      return Math.abs((state.picks[id]||0)-target);}));
    var losers=ids.filter(function(id){
      return Math.abs((state.picks[id]||0)-target)===worst;});
    ids.forEach(function(id){
      if(losers.indexOf(id)<0){var p=playerById(id);if(p)p.points=(p.points||0)+1;}
    });
    finishBattle(losers,"⏱️ 停錶挑戰：離 "+(state.stopwatchSec||5).toFixed(2)+" 秒最遠的人輸！");
  }else if(mode==="number"){
    ids=ids.filter(function(id){return id!==state.numberSetter;});
    var nt=state.numberTarget||50;
    var worstN=Math.max.apply(null,ids.map(function(id){
      return Math.abs((state.picks[id]||0)-nt);}));
    var losersN=ids.filter(function(id){
      return Math.abs((state.picks[id]||0)-nt)===worstN;});
    state.prevNumberLoser=losersN[0];
    ids.forEach(function(id){
      if(losersN.indexOf(id)<0){var pp=playerById(id);if(pp)pp.points=(pp.points||0)+1;}
    });
    finishBattle(losersN,"🔢 秘密數字是 "+nt+"，差距最遠的人輸！下局由輸家決定數字。");
  }else if(mode==="tap"){
    var counts=ids.map(function(id){return state.picks[id]||0;});
    var mn2=Math.min.apply(null,counts),mx2=Math.max.apply(null,counts);
    if(mn2===mx2){tieBattle("大家都點了 "+mn2+" 下，平手再戰 👆");return;}
    finishBattle(ids.filter(function(id){return (state.picks[id]||0)===mn2;}),
      "點最少的是："+ids.filter(function(id){return (state.picks[id]||0)===mn2;})
        .map(function(id){return playerById(id).name;}).join("、")+"（"+mn2+" 下）！👆");
  }else if(mode==="reaction"){
    var ms=ids.map(function(id){return state.picks[id];});
    var slowest=Math.max.apply(null,ms);
    finishBattle(ids.filter(function(id){return state.picks[id]===slowest;}),
      "最慢的是："+ids.filter(function(id){return state.picks[id]===slowest;})
        .map(function(id){return playerById(id).name;}).join("、")+"！⚡");
  }else if(mode==="teamRps"){
    var tr=state.teamRps||{wins:{red:0,blue:0},draws:0,results:[]};
    state.teamRpsScore={red:tr.wins.red,blue:tr.wins.blue,draws:tr.draws,pairs:tr.results};
    if(tr.wins.red===tr.wins.blue){
      tieBattle("1vs1 結果：紅隊 "+tr.wins.red+" 勝、藍隊 "+tr.wins.blue+" 勝、平手 "
        +tr.draws+"，平手再猜一次 ✊🔴🔵");return;
    }
    var loseT=tr.wins.red<tr.wins.blue?"red":"blue";
    ids.forEach(function(id){
      if(state.teams[id]&&state.teams[id]!==loseT){var p=playerById(id);if(p)p.points=(p.points||0)+2;}
    });
    finishBattle(ids.filter(function(id){return state.teams[id]===loseT;}),
      (loseT==="red"?"🔴 紅隊":"🔵 藍隊")+"輸了（逐局 1vs1：紅 "+tr.wins.red+" 勝 vs 藍 "
      +tr.wins.blue+" 勝，平手 "+tr.draws+"），全隊受罰！");
  }else if(isTeamMode(mode)){
    var totals={red:0,blue:0};
    ids.forEach(function(id){totals[state.teams[id]]+=state.picks[id]||0;});
    state.pointsAwarded=true;
    var unit=mode==="team"?" 下":mode==="teamDice"?" 點":" ms";
    if(totals.red===totals.blue){
      tieBattle("紅隊 "+totals.red+unit+"、藍隊 "+totals.blue+unit+"，平手再戰 🔴🔵");return;
    }
    /* 連點/骰子比多，反應比少（搶跑 9999 重罰） */
    var loseTeam=mode==="teamReaction"
      ?(totals.red>totals.blue?"red":"blue")
      :(totals.red<totals.blue?"red":"blue");
    /* 勝隊每人 +2（連點數不再原值加積分，避免量級洗掉積分榜） */
    ids.forEach(function(id){
      if(state.teams[id]!==loseTeam){var p=playerById(id);if(p)p.points=(p.points||0)+2;}
    });
    finishBattle(ids.filter(function(id){return state.teams[id]===loseTeam;}),
      (loseTeam==="red"?"🔴 紅隊":"🔵 藍隊")+"輸了（紅 "+totals.red+unit
      +" vs 藍 "+totals.blue+unit+"），全隊受罰！");
  }
}
function fillOfflinePick(id){
  if(state.picks[id]!==undefined)return;
  if(state.mode==="color")state.picks[id]=COLOR_CARDS[Math.floor(Math.random()*COLOR_CARDS.length)].key;
  else if(state.mode==="dice"||state.mode==="teamDice")state.picks[id]=1+Math.floor(Math.random()*6);
  else if(state.mode==="poker")state.picks[id]=drawFromDeck();
  else if(state.mode==="reaction"||state.mode==="teamReaction")state.picks[id]=9999;
  else if(state.mode==="team"||state.mode==="tap")state.picks[id]=0;
  else if(state.mode==="teamRps")state.picks[id]=["rock","scissors","paper"][Math.floor(Math.random()*3)];
}
function checkBattleDone(){
  if(state.mode==="teamRps"){while(teamRpsMaybeNext()&&state.phase==="battle"){}return;}
  var waiting=state.selectedIds.filter(function(id){
    var p=playerById(id);
    return p&&p.online&&id!==state.bettorId&&!(state.mode==="number"&&id===state.numberSetter)&&state.picks[id]===undefined;
  });
  if(waiting.length){
    state.message="等大家出招…（"+Object.keys(state.picks).length+"/"+state.selectedIds.length+"）";
    return;
  }
  var offlineMissing=state.selectedIds.filter(function(id){
    var p=playerById(id);
    return (!p||!p.online)&&id!==state.bettorId&&!(state.mode==="number"&&id===state.numberSetter)&&state.picks[id]===undefined;
  });
  if(state.mode==="rps"&&offlineMissing.length){
    finishBattle(offlineMissing,"離線沒出拳的人直接輸："
      +offlineMissing.map(function(id){var p=playerById(id);return p?p.name:"";}).join("、"));
    return;
  }
  offlineMissing.forEach(fillOfflinePick);
  judgeBattle();
}
/* 出題官全離線時主持人隨機抽題代打，不卡在 pickQuestion */
function autoPickQuestionIfStuck(){
  var guard=0;
  while(state&&state.phase==="pickQuestion"&&state.pickQueue.length&&guard++<12){
    var target=state.pickQueue[0];
    var onlinePicker=eligiblePickers(target).some(function(id){
      var p=playerById(id);return p&&p.online;});
    if(onlinePicker)return;
    var ch=state.choices[target];if(!ch)return;
    var cap=1+Math.floor(Math.random()*3);
    var bank=bankOf(ch.type);
    var opts=questionPool(ch.type).filter(function(ix){
      return bank[ix][1]<=cap&&usedOf(ch.type).indexOf(ix)<0;});
    if(!opts.length)return;
    handleAction(myId,{type:"pickQuestion",target:target,level:cap,
      index:opts[Math.floor(Math.random()*opts.length)]});
  }
}
/* 有人離線時推進卡住的流程，不讓全桌等 */
function advanceOffline(pid){
  if(role!=="host"||!state)return;
  if(state.phase==="battle"&&state.mode!=="physical"
      &&state.selectedIds.indexOf(pid)>=0)checkBattleDone();
  else if(state.phase==="choose"&&state.losers.indexOf(pid)>=0&&!state.choices[pid]){
    state.choices[pid]={type:Math.random()<0.5?"truth":"dare"};
    if(state.losers.every(function(id){return state.choices[id];}))dealAfterChoices();
  }else if(state.phase==="pickQuestion"){
    autoPickQuestionIfStuck();
  }else if(state.phase==="card"&&state.losers.indexOf(pid)>=0
      &&state.cards[pid]&&!state.cards[pid].resolved){
    /* 離線輸家自動罰酒結算，不卡懲罰流程 */
    var cp=playerById(pid);
    state.cards[pid].resolved="drink";
    if(cp)cp.drinks+=state.cards[pid].penalty;
    state.message=(cp?cp.name:"")+" 離線，自動罰酒 "+state.cards[pid].penalty+" 🍺";
    if(state.losers.every(function(id){
        return state.cards[id]&&state.cards[id].resolved;})){
      state.message+="　懲罰完成，等主持人按下一步 🎡";
      scheduleAutoNext(function(){continueAfterPenalty();},"下一輪");
    }
  }else if(state.phase==="undercover"&&state.uc){
    if(state.uc.stage==="describe"&&ucCurrentDescId()===pid)
      ucSkipOfflineDescribers();
    else if(state.uc.stage==="vote")ucMaybeTally();
  }else if(state.phase==="quiz"&&state.quiz&&state.quiz.stage==="answer"){
    quizMaybeReveal(); /* 最後一位未答者離線也要能揭曉 */
  }else if(state.phase==="either"&&state.either&&state.either.stage==="vote"){
    eitherMaybeReveal();
  }else if(state.phase==="avg"&&state.avg&&state.avg.stage==="pick"){
    avgMaybeReveal();
  }else if(state.phase==="king"&&state.king&&state.king.kingId===pid&&!state.king.command){
    state.selectedIds=state.selectedIds.filter(function(id){
      var p=playerById(id);return p&&p.online;});
    if(state.selectedIds.length>=2)startKingRound();
  }else if(state.phase==="describe"&&state.desc&&state.desc.describerId===pid
      &&!state.desc.solvedBy&&!state.desc.revealed){
    hostDescNext();
  }else if(state.phase==="draw"&&state.draw&&state.draw.drawerId===pid
      &&!state.draw.solvedBy&&!state.draw.revealed){
    hostDrawNext();
  }else if(state.phase==="idiom"&&state.idiom&&state.idiom.turnId===pid){
    /* 輪到的人離線：換下一位在線者接龍並重設計時，不讓他繼承殘餘秒數 */
    state.idiom.turnId=idiomCurrentId();
    armIdiomTimer();
    var ip=playerById(state.idiom.turnId);
    state.message="成語接龍：「"+state.idiom.word+"」，換 "
      +(ip?ip.name:"")+" 接「"+state.idiom.word.slice(-1)+"」開頭的成語（30 秒）🐉";
  }else if((state.phase==="diceBomb"||state.phase==="pokerBomb")){
    /* 輪到的離線玩家由 currentId 自動跳過，不卡流程 */
  }else if(state.phase==="oldMaid"&&state.oldMaid&&state.oldMaid.stage==="play"){
    /* 輪到的離線玩家由主持人代抽；連續多位離線也逐一推進到在線者/結束 */
    var omGuard=0;
    while(state.oldMaid&&state.oldMaid.stage==="play"&&omGuard++<100){
      var omCur=oldMaidCurrentId();
      var omP=omCur&&playerById(omCur);
      if(!omCur||(omP&&omP.online))break;
      var omT=oldMaidTargetId(omCur);
      var omN=omT?(hostOldMaidHands[omT]||[]).length:0;
      if(!omN)break;
      handleOldMaidDraw(omCur,{type:"oldMaidDraw",
        index:Math.floor(Math.random()*omN)});
    }
  }else if(state.phase==="heart"&&state.heart){
    if(state.heart.stage==="slap")heartMaybeResolveSlap();
    var htGuard=0;
    while(state.heart&&state.heart.stage==="play"&&htGuard++<200){
      var htCur=heartCurrentId();
      var htP=htCur&&playerById(htCur);
      if(!htCur||(htP&&htP.online))break;
      handleHeartFlip(htCur); /* 離線者代翻，連續離線逐一推進 */
      if(state.heart.stage==="slap")heartMaybeResolveSlap();
    }
  }
}
function drawFromDeck(){
  if(!state.deck.length){
    state.deck=[];
    for(var r=2;r<=14;r++)for(var s=0;s<4;s++)state.deck.push({rank:r,suit:s});
    state.deck=shuffle(state.deck);
  }
  return state.deck.pop();
}
function handleAction(pid,msg){
  if(role!=="host"||!state)return;
  var p=playerById(pid);if(!p)return;
  if(msg.type==="pwGuess"&&state.phase==="password"){
    handlePasswordGuess(pid,msg);broadcast();render();demoAuto();return;
  }
  if((msg.type==="ucDescribe"||msg.type==="ucVote")&&state.phase==="undercover"){
    handleUndercover(pid,msg);broadcast();render();demoAuto();return;
  }
  if(msg.type==="eitherVote"&&state.phase==="either"){
    handleEither(pid,msg);broadcast();render();demoAuto();return;
  }
  if(msg.type==="descGuess"&&state.phase==="describe"){
    handleDescribeGuess(pid,msg);broadcast();render();demoAuto();return;
  }
  if(msg.type==="bombCount"&&state.phase==="diceBomb"){
    handleDiceBomb(pid,msg);broadcast();render();demoAuto();return;
  }
  if(msg.type==="pokerCount"&&state.phase==="pokerBomb"){
    handlePokerBomb(pid,msg);broadcast();render();demoAuto();return;
  }
  if(msg.type==="oldMaidDraw"&&state.phase==="oldMaid"){
    handleOldMaidDraw(pid,msg);broadcast();render();demoAuto();return;
  }
  if(msg.type==="heartFlip"&&state.phase==="heart"){
    handleHeartFlip(pid);broadcast();render();demoAuto();return;
  }
  if(msg.type==="heartSlap"&&state.phase==="heart"){
    handleHeartSlap(pid);broadcast();render();demoAuto();return;
  }
  if(msg.type==="sevenAct"&&state.phase==="seven"){
    handleSeven(pid,msg);broadcast();render();demoAuto();return;
  }
  if(msg.type==="idiomAct"&&state.phase==="idiom"){
    handleIdiom(pid,msg);broadcast();render();demoAuto();return;
  }
  if(msg.type==="submitCustomQ"&&(state.phase==="quiz"||state.phase==="either")){
    handleSubmitCustomQ(pid,msg);broadcast();render();demoAuto();return;
  }
  if(msg.type==="quizAnswer"&&state.phase==="quiz"){
    handleQuiz(pid,msg);broadcast();render();demoAuto();return;
  }
  if(msg.type==="drawStroke"&&state.phase==="draw"){
    var before=state.draw?state.draw.strokes.length:0;
    handleDraw(pid,msg);
    if(state.draw&&msg.clear)broadcastStroke({type:"stroke",clear:true});
    else if(state.draw&&state.draw.strokes.length>before)
      broadcastStroke({type:"stroke",
        points:state.draw.strokes[state.draw.strokes.length-1]});
    return;
  }
  if(msg.type==="drawGuess"&&state.phase==="draw"){
    handleDraw(pid,msg);broadcast();render();demoAuto();return;
  }
  if(msg.type==="avgPick"&&state.phase==="avg"){
    handleAvg(pid,msg);broadcast();render();demoAuto();return;
  }
  if((msg.type==="liarBid"||msg.type==="liarChallenge")&&state.phase==="liar"){
    handleLiar(pid,msg);broadcast();render();demoAuto();return;
  }
  if(msg.type==="kingCommand"&&state.phase==="king"){
    handleKingCommand(pid,msg);broadcast();render();demoAuto();return;
  }
  if(msg.type==="setNumberTarget"&&state.phase==="battle"&&state.mode==="number"
     &&pid===state.numberSetter&&state.numberTarget===null){
    var nv=parseInt(msg.value,10);
    if(nv>=1&&nv<=100){state.numberTarget=nv;state.message="秘密數字設定好了，大家開始猜！🔢";}
    broadcast();render();demoAuto();return;
  }
  if(msg.type==="betTeam"&&state.phase==="battle"&&pid===state.bettorId
     &&(msg.value==="red"||msg.value==="blue")&&!state.betChoice){
    state.betChoice=msg.value;
    state.message=playerById(pid).name+" 下注"
      +(msg.value==="red"?"🔴 紅隊":"🔵 藍隊")+"，共享勝負！";
    broadcast();render();demoAuto();return;
  }
  if(msg.type==="pick"&&state.phase==="battle"&&state.selectedIds.indexOf(pid)>=0){
    if(state.bettorId&&!state.betChoice)return;
    if(pid===state.bettorId)return;
    if(state.mode==="teamRps"&&RPS[msg.value]&&state.picks[pid]===undefined){
      var curPair=state.teamRps&&state.teamRps.pairs[state.teamRps.round];
      if(!curPair||curPair.indexOf(pid)<0)return;
      state.picks[pid]=msg.value;
    }
    else if(state.mode==="rps"&&RPS[msg.value]&&state.picks[pid]===undefined)state.picks[pid]=msg.value;
    else if(state.mode==="color"&&state.picks[pid]===undefined){
      state.picks[pid]=hostColorDeck.length?hostColorDeck.pop()
        :COLOR_CARDS[Math.floor(Math.random()*COLOR_CARDS.length)].key;
      if(state.colorCounts&&state.colorCounts[state.picks[pid]]>0)
        state.colorCounts[state.picks[pid]]--;
    }else if((state.mode==="dice"||state.mode==="teamDice")&&state.picks[pid]===undefined){
      state.picks[pid]=1+Math.floor(Math.random()*6);
    }else if(state.mode==="poker"&&state.picks[pid]===undefined){
      state.picks[pid]=drawFromDeck();
    }else if(state.mode==="number"&&state.picks[pid]===undefined){
      if(state.numberTarget===null)return;
      var nv2=parseInt(msg.value,10);
      if(isNaN(nv2)||nv2<1||nv2>100)return;
      state.picks[pid]=nv2;
    }else if(state.mode==="stopwatch"&&state.picks[pid]===undefined){
      var sms=parseInt(msg.value,10);
      state.picks[pid]=isNaN(sms)?99999:Math.max(0,Math.min(30000,sms));
    }else if((state.mode==="reaction"||state.mode==="teamReaction")&&state.picks[pid]===undefined){
      var ms=parseInt(msg.value,10);
      state.picks[pid]=isNaN(ms)?9999:Math.max(0,Math.min(9999,ms));
    }else if((state.mode==="team"||state.mode==="tap")&&state.picks[pid]===undefined){
      var taps=parseInt(msg.value,10);
      state.picks[pid]=isNaN(taps)?0:Math.max(0,Math.min(400,taps));
    }else return;
    checkBattleDone();
  }else if(msg.type==="physicalResult"&&state.phase==="battle"&&state.mode==="physical"&&p.isHost){
    var losers=(Array.isArray(msg.losers)?msg.losers:[]).filter(function(id){
      return state.selectedIds.indexOf(id)>=0;
    });
    if(!losers.length)return;
    finishBattle(losers);
  }else if(msg.type==="choose"&&state.phase==="choose"&&state.losers.indexOf(pid)>=0){
    if(state.choices[pid])return;
    var type=msg.value==="dare"?"dare":"truth";
    state.choices[pid]={type:type};
    state.losers.forEach(function(id){
      var lp=playerById(id);
      if(lp&&!lp.online&&!state.choices[id])
        state.choices[id]={type:Math.random()<0.5?"truth":"dare"};
    });
    if(state.losers.every(function(id){return state.choices[id];}))dealAfterChoices();
    else state.message="等其他輸家選真心話／大冒險…";
  }else if(msg.type==="pickQuestion"&&state.phase==="pickQuestion"){
    var target=msg.target;
    if(!target||state.pickQueue.indexOf(target)<0)return;
    var isPicker=eligiblePickers(target).indexOf(pid)>=0;
    if(!isPicker&&!p.isHost)return;
    var ch=state.choices[target];if(!ch)return;
    var cap=Math.max(1,Math.min(3,parseInt(msg.level,10)||2));
    var card=null;
    if(typeof msg.customText==="string"&&msg.customText.trim()){
      card=makeCard(ch.type,cap,msg.customText.trim().slice(0,80),p.name,true);
    }else{
      var bank=bankOf(ch.type),idx=parseInt(msg.index,10);
      if(isNaN(idx)||!bank[idx]||bank[idx][1]>cap)return;
      if(bank[idx][2]&&bank[idx][2]!==(state.theme||currentTheme))return;
      if(usedOf(ch.type).indexOf(idx)>=0)return;
      usedOf(ch.type).push(idx);
      card=makeCard(ch.type,bank[idx][1],bank[idx][0],p.name,false);
    }
    state.cards[target]=card;
    state.pickQueue.splice(state.pickQueue.indexOf(target),1);
    if(state.pickQueue.length){
      state.message="上一輪輸家出題時間 😈 正在幫 "+playerById(state.pickQueue[0]).name+" 挑題目…";
    }else{
      state.phase="card";
      state.message="題目挑好了！做不到就喝 🍺";
    }
  }else if(msg.type==="swap"&&state.phase==="card"&&state.cards[pid]&&!state.cards[pid].resolved){
    var old=state.cards[pid];
    if(old.freeSwap){
      state.message=p.name+" 用"+((state.event&&state.event.swapLabel)||"守護")+"免費換題 🎉";
    }else{
      p.drinks+=1;
      state.message=p.name+" 換題，喝 1 口 🍺";
    }
    var nc=drawRandomCard(old.type,old.level);
    nc.freeSwap=false;
    state.cards[pid]=nc;
  }else if(msg.type==="resolve"&&state.phase==="card"){
    var tgt=msg.target||pid;
    if(tgt!==pid&&!p.isHost)return;
    var c2=state.cards[tgt];if(!c2||c2.resolved)return;
    c2.resolved=msg.how;
    var tp=playerById(tgt);
    if(msg.how==="drink"){
      tp.drinks+=c2.penalty;
      state.message=tp.name+" 不敢，罰酒 "+c2.penalty+" 🍺";
    }else{
      tp.points=(tp.points||0)+c2.points;
      state.message=tp.name+" 完成挑戰，+"+c2.points+" ⭐";
    }
    if(state.losers.every(function(id){return state.cards[id]&&state.cards[id].resolved;})){
      state.message+="　懲罰完成，等主持人按下一步 🎡";
      scheduleAutoNext(function(){continueAfterPenalty();},"下一輪");
    }
  }else return;
  broadcast();render();demoAuto();
}
function startDescribeRound(){
  var d=state.desc;
  /* 跳過離線描述者，不讓全桌等 60 秒計時 */
  for(var di=0;di<d.order.length;di++){
    var dp0=playerById(d.order[d.idx%d.order.length]);
    if(dp0&&dp0.online)break;
    d.idx++;
  }
  var describerId=d.order[d.idx%d.order.length];
  hostDescWord=pickUnused(DESCRIBE_WORDS,"desc");
  d.describerId=describerId;d.guesses=[];d.solvedBy=null;d.revealed=null;
  state.phase="describe";
  d.endsAt=Date.now()+60000;
  sendPrivate(describerId,{type:"private",kind:"descWord",word:hostDescWord});
  if(describerId===myId)myDescWord=hostDescWord;
  state.message=playerById(describerId).name+" 描述、大家搶答！60 秒內猜中詞語 🗣️";
  clearTimeout(hostDescTimer);clearTimeout(hostIdiomTimer);
  hostDescTimer=setTimeout(function(){
    if(!state||state.phase!=="describe"||!state.desc||state.desc.solvedBy||state.desc.revealed)return;
    state.desc.revealed=hostDescWord;
    var dp=playerById(state.desc.describerId);
    if(dp)dp.drinks+=1;
    state.message="時間到！答案是「"+hostDescWord+"」，"+(dp?dp.name:"")+" 罰酒 1 🍺";
    autoAfterResult([state.desc.describerId]);
    broadcast();render();
  },60500);
  broadcast();render();demoAuto();
}
function startKingRound(){
  cancelAutoNext();
  /* 連續輪次只留在線參加者：離線者不當國王、也不占號碼 */
  state.selectedIds=state.selectedIds.filter(function(id){
    var p=playerById(id);return p&&p.online;});
  if(!state.selectedIds.length)
    state.selectedIds=activePlayers().map(function(p){return p.id;});
  if(state.selectedIds.length<2){
    hostNextRound();
    state.message="參加人數不足，回到大廳重新選遊戲 🎡";
    broadcast();render();
    return;
  }
  /* 國王遊戲全員參加，號碼才會到人數-1 */
  var actIds=activePlayers().map(function(p){return p.id;});
  if(actIds.length>=state.selectedIds.length)state.selectedIds=actIds;
  var kingIdx=state.king&&state.king.kingId
    ?state.selectedIds.indexOf(state.king.kingId):-1;
  var kingId=state.selectedIds[(kingIdx+1)%state.selectedIds.length];
  var others=shuffle(state.selectedIds.filter(function(id){return id!==kingId;}));
  hostKingNums={};
  others.forEach(function(id,i){
    hostKingNums[id]=i+1;
    sendPrivate(id,{type:"private",kind:"kingNum",num:i+1});
  });
  if(kingId!==myId)myKingNum=hostKingNums[myId]||0;else myKingNum=0;
  state.king={kingId:kingId,maxNum:others.length,command:null,targetNum:null,
    drinks:1,reveal:null};
  state.phase="king";
  state.message="國王是 "+playerById(kingId).name+" 👑 其他人看好自己的號碼，國王準備下令！";
  broadcast();render();demoAuto();
}
function handleSubmitCustomQ(pid,msg){
  var obj=state.phase==="quiz"?state.quiz:state.either;
  if(!obj||obj.stage!=="submit"||state.selectedIds.indexOf(pid)<0)return;
  if(hostCustomQs.filter(function(x){return x.pid===pid;}).length>=qPerCap())return;
  if(hostCustomQs.length>=100)return;
  var clean=function(v,n){return String(v||"").trim().replace(/\s+/g," ").slice(0,n);};
  if(state.phase==="quiz"){
    var q=clean(msg.q,60),ans=clean(msg.answer,20),
        w1=clean(msg.wrong1,20),w2=clean(msg.wrong2,20);
    if(!q||!ans||!w1||!w2)return;
    var opts=[ans,w1,w2];
    if(new Set(opts.map(function(x){return x.toLowerCase();})).size<3)return;
    hostCustomQs.push({pid:pid,q:q,opts:opts}); /* opts[0] 為正解，只存 host 本機 */
  }else{
    var oa=clean(msg.a,20),ob=clean(msg.b,20);
    if(!oa||!ob||oa.toLowerCase()===ob.toLowerCase())return;
    hostCustomQs.push({pid:pid,q:[oa,ob]});
  }
  if(obj.submittedIds.indexOf(pid)<0)obj.submittedIds.push(pid);
  obj.submitCounts=obj.submitCounts||{};
  obj.submitCounts[pid]=(obj.submitCounts[pid]||0)+1;
  obj.lastSubmit={pid:pid,at:Date.now()};
  obj.submitCount=hostCustomQs.length;
  state.message="玩家出題中…已投稿 "+obj.submitCount+" 題（"+obj.submittedIds.length
    +" 人），目標 "+obj.total+" 題 ✍️";
}
function hostStartCustomQs(){
  var obj=state.phase==="quiz"?state.quiz:state.either;
  if(!obj||obj.stage!=="submit")return;
  var subs=hostCustomQs.slice(); /* 保留投稿順序（先搶先贏） */
  if(hostCustomQMode==="custom"&&!subs.length){
    toast("還沒有人投稿，先等大家出題 ✍️");return;
  }
  var target=qTargetCount(state.selectedIds.length);
  if(hostQCountMode==="per"){
    hostQQueue=subs.slice(); /* 每人上限已在投稿時把關 */
  }else{
    /* 每人第 1 題保底採用，其餘依投稿順序先搶先贏補滿總數 */
    var seen={},firsts=[],rest=[];
    subs.forEach(function(x){
      if(!seen[x.pid]){seen[x.pid]=true;firsts.push(x);}else rest.push(x);
    });
    hostQQueue=firsts.concat(rest).slice(0,target);
  }
  if(hostCustomQMode==="mix"){
    while(hostQQueue.length<target){
      if(state.phase==="quiz"){
        var bq=pickUnused(QUIZ_QS,"quiz");
        hostQQueue.push({pid:null,q:bq[0],
          opts:[bq[1][bq[2]]].concat(bq[1].filter(function(_,i){return i!==bq[2];}))});
      }else{
        hostQQueue.push({pid:null,q:pickUnused(EITHER_QS,"either")});
      }
    }
  }
  hostQQueue=shuffle(hostQQueue); /* 出題順序洗牌，採用名單不變 */
  obj.total=hostQQueue.length;obj.round=0;
  if(state.phase==="quiz")hostQuizNext();else hostEitherNext();
}
function hostEitherNext(){
  var e=state.either;if(!e)return;
  cancelAutoNext();
  hostEitherVotes={};
  if(e.total){
    var item=hostQQueue.shift();
    if(!item)return;
    e.q=item.q;e.authorId=item.pid;
  }else{
    e.q=pickUnused(EITHER_QS,"either");e.authorId=null;
  }
  e.stage="vote";e.votedIds=[];e.result=null;e.round++;
  state.phase="either";
  state.message="二選一第 "+e.round+(e.total?"/"+e.total:"")+" 題！同時選邊，少數派喝 🍺";
  broadcast();render();demoAuto();
}
function hostDescNext(){
  if(!state.desc)return;
  cancelAutoNext();
  state.desc.idx++;
  startDescribeRound();
}

function isSevenNum(n,base){base=base||7;return n%base===0||String(n).indexOf(String(base))>=0;}
function sevenCurrentId(){
  var sv=state.seven;if(!sv)return null;
  for(var i=0;i<sv.order.length;i++){
    var id=sv.order[(sv.turn+i)%sv.order.length],p=playerById(id);
    if(p&&p.online)return id;
  }
  return sv.order[sv.turn%sv.order.length];
}
function handleSeven(pid,msg){
  var sv=state.seven;if(!sv||sevenCurrentId()!==pid)return;
  var p=playerById(pid),needClap=isSevenNum(sv.n,sv.base);
  var ok=(msg.value==="clap")===needClap;
  if(!ok){
    p.drinks+=1;p.streak=(p.streak||0)+1;
    state.selectedIds.forEach(function(id){
      if(id!==pid){var q=playerById(id);if(q){q.points=(q.points||0)+1;q.streak=0;}}
    });
    partyFinish("💥 "+p.name+" 在 "+sv.n+" 出錯了！",
      [(needClap?sv.n+" 要敲桌子不能唸":sv.n+" 要唸出來不用敲"),
       p.name+" 罰酒 1 🍺，其他人各 +1 ⭐"],[pid]);
    return;
  }
  state.message=p.name+(needClap?" 敲桌子過了 "+sv.n+" 👏":" 唸 "+sv.n);
  sv.n++;
  sv.turn=(sv.order.indexOf(pid)+1)%sv.order.length;
}
/* ============ 數字炸彈（擲骰子／撲克牌） ============ */
function bombCurrentId(order,turn){
  for(var i=0;i<order.length;i++){
    var id=order[(turn+i)%order.length],p=playerById(id);
    if(p&&p.online)return id;
  }
  return order[turn%order.length];
}
function bombLose(pid,lines){
  var p=playerById(pid);
  p.drinks+=2;p.streak=(p.streak||0)+1;
  state.selectedIds.forEach(function(id){
    if(id!==pid){var q=playerById(id);if(q){q.points=(q.points||0)+2;q.streak=0;}}
  });
  state.losers=[pid];
  lines.push(p.name+" 罰酒 2 🍺，其他人各 +2 ⭐");
}
function bombDiceRange(n){return {min:n,max:n*2};}
function clampBombDice(n){
  var r=bombDiceRange(n);
  if(!hostBombDice)hostBombDice=r.min;
  hostBombDice=Math.max(r.min,Math.min(r.max,hostBombDice));
  return hostBombDice;
}
function rollDiceBomb(starterId,round){
  var ids=state.selectedIds.filter(function(id){var p=playerById(id);return p&&p.online;});
  if(ids.length<2)ids=state.selectedIds.slice();
  /* 顯示排序固定為參加順序，不因起始玩家旋轉；turn 指標移動提醒輪到誰 */
  var order=ids.slice();
  var si=order.indexOf(starterId);if(si<0)si=0;
  var count=clampBombDice(ids.length),dice=[],target=0;
  for(var i=0;i<count;i++){var d=1+Math.floor(Math.random()*6);dice.push(d);target+=d;}
  state.diceBomb={stage:"play",order:order,turn:si,current:count,dice:dice,target:target,
    diceCount:count,round:round||1,loserId:null,lastCall:null};
  state.phase="diceBomb";
  state.message="🎲💣 第 "+state.diceBomb.round+" 局：擲了 "+count+" 顆骰子，總點數 "
    +target+" 就是炸彈！從 "+count+" 開始數，"+playerById(order[si]).name+" 先喊，輪流喊 +1~3，喊到或超過 "
    +target+" 的人輸 💥";
}
function diceBombCurrentId(){
  var db=state.diceBomb;if(!db)return null;
  return bombCurrentId(db.order,db.turn);
}
function handleDiceBomb(pid,msg){
  var db=state.diceBomb;
  if(!db||db.stage!=="play"||diceBombCurrentId()!==pid)return;
  var add=Math.max(1,Math.min(3,parseInt(msg.value,10)||1));
  var from=db.current+1,to=db.current+add,p=playerById(pid);
  db.lastCall={pid:pid,from:from,to:to};
  if(to>=db.target){
    db.current=to;db.stage="done";db.loserId=pid;
    bombLose(pid,[]);
    state.message="💥 "+p.name+" 喊到 "+to+"，碰到炸彈數字 "+db.target+"，爆炸了！";
    autoAfterResult([pid]);
    return;
  }
  db.current=to;
  db.turn=(db.order.indexOf(pid)+1)%db.order.length;
  var nxt=playerById(diceBombCurrentId());
  state.message=p.name+" 喊 "+from+(to>from?"、"+(from+1)+(to>from+1?"、"+to:""):"")
    +"，目前 "+to+"／炸彈 "+db.target+"，換 "+(nxt?nxt.name:"")+" 喊 🎲";
}
function hostDiceBombNext(){
  var db=state.diceBomb;if(!db||role!=="host")return;
  cancelAutoNext();
  if(state.losers.length)state.prevLosers=state.losers.slice();
  rollDiceBomb(db.loserId,db.round+1);
  broadcast();render();demoAuto();
}
function pokerRankLabel(r){return r===1?"A":r===11?"J":r===12?"Q":r===13?"K":String(r);}
function pokerCardLabel(c){return c?pokerRankLabel(c.rank)+SUITS[c.suit]:"?";}
function handCardHtml(c){
  if(!c)return "";
  if(c.joker)return '<div class="hand-card joker-card"><div class="pc-rank">👻</div>'
    +'<div class="pc-suit">鬼牌</div></div>';
  var red=c.suit===1||c.suit===2;
  return '<div class="hand-card'+(red?" red-suit":"")+'"><div class="pc-rank">'
    +pokerRankLabel(c.rank)+'</div><div class="pc-suit">'+SUITS[c.suit]+"</div></div>";
}
/* 每位玩家只能看到別人的牌；自己的牌面永遠不進 broadcast、也不寄給自己 */
function pokerViewFor(pid){
  var view={};
  /* 沒參加這局的人（旁觀玩家/電視）不給任何牌面，避免公開螢幕曝光 */
  if(!state||state.selectedIds.indexOf(pid)<0)return view;
  Object.keys(hostPokerCards).forEach(function(id){
    if(id!==pid)view[id]=hostPokerCards[id];
  });
  return view;
}
function dealPokerBomb(starterId,round,redrawId){
  var ids=state.selectedIds.filter(function(id){var p=playerById(id);return p&&p.online;});
  if(ids.length<2)ids=state.selectedIds.slice();
  /* 顯示排序固定為參加順序，不因起始玩家旋轉；turn 指標移動提醒輪到誰 */
  var order=ids.slice();
  var si=order.indexOf(starterId);if(si<0)si=0;
  /* 下一局只有輸家重新抽牌，其他人維持手上的牌；
     新加入／重連但還沒牌的人補抽，離線或已離開的人清掉牌面。
     第一局（redrawId 為空）全員重新抽牌。 */
  var kept={},used={};
  if(redrawId){
    ids.forEach(function(id){
      var c=hostPokerCards[id];
      if(id!==redrawId&&c&&c.rank>=1&&c.rank<=13&&c.suit>=0&&c.suit<=3){
        kept[id]=c;used[c.rank+"-"+c.suit]=true;
      }
    });
    /* 輸家舊牌不放回牌堆，確保真的換一張新牌 */
    var old=hostPokerCards[redrawId];
    if(old)used[old.rank+"-"+old.suit]=true;
  }
  var deck=[];
  for(var r=1;r<=13;r++)for(var su=0;su<4;su++)
    if(!used[r+"-"+su])deck.push({rank:r,suit:su});
  deck=shuffle(deck);
  hostPokerCards={};
  ids.forEach(function(id){hostPokerCards[id]=kept[id]||deck.pop();});
  state.pokerBomb={stage:"play",order:order,turn:si,current:0,cycle:1,
    round:round||1,loserId:null,revealed:null,lastCall:null};
  state.phase="pokerBomb";
  /* 主持人用同一套 private view（不含自己的牌），客人各自收到別人的牌 */
  myPokerView=pokerViewFor(myId);
  state.players.forEach(function(p){
    if(p.id!==myId&&p.online&&state.selectedIds.indexOf(p.id)>=0)
      sendPrivate(p.id,{type:"private",kind:"pokerView",view:pokerViewFor(p.id)});
  });
  state.message="🃏💣 第 "+state.pokerBomb.round+" 局："
    +(redrawId?"只有輸家重新抽牌，其他人維持手上的牌！":"每人抽了一張牌，自己的牌自己看不到！")
    +"從 "+playerById(order[si]).name+" 開始輪流喊 +1~3，喊中自己牌面點數的人輸 💥"
    +"（喊超過 13 就重新從 1 開始）";
}
function pokerBombCurrentId(){
  var pb=state.pokerBomb;if(!pb)return null;
  return bombCurrentId(pb.order,pb.turn);
}
function handlePokerBomb(pid,msg){
  var pb=state.pokerBomb;
  if(!pb||pb.stage!=="play"||pokerBombCurrentId()!==pid)return;
  var add=Math.max(1,Math.min(3,parseInt(msg.value,10)||1));
  var nums=[];
  for(var i=1;i<=add;i++)nums.push(((pb.current+i-1)%13)+1);
  var p=playerById(pid),mine=hostPokerCards[pid];
  pb.lastCall={pid:pid,nums:nums};
  if(mine&&nums.indexOf(mine.rank)>=0){
    pb.current=nums[nums.length-1];pb.stage="done";pb.loserId=pid;
    /* 只公開輸家的牌：其他人下一局保留手牌，且仍不知道自己的牌，不可全員亮牌 */
    pb.revealed={};pb.revealed[pid]=JSON.parse(JSON.stringify(mine));
    bombLose(pid,[]);
    state.message="💥 "+p.name+" 喊了 "+nums.join("、")+"，喊中自己的牌 "
      +pokerCardLabel(mine)+"（"+mine.rank+" 點），爆炸了！";
    autoAfterResult([pid]);
    return;
  }
  var raw=pb.current+add;
  if(raw>13){pb.cycle++;pb.current=raw-13;}
  else pb.current=raw;
  pb.turn=(pb.order.indexOf(pid)+1)%pb.order.length;
  var nxt=playerById(pokerBombCurrentId());
  state.message=p.name+" 喊 "+nums.join("、")+"，目前喊到 "+pb.current
    +"（第 "+pb.cycle+" 圈），換 "+(nxt?nxt.name:"")+" 喊 🃏";
}
function hostPokerBombNext(){
  var pb=state.pokerBomb;if(!pb||role!=="host")return;
  cancelAutoNext();
  if(state.losers.length)state.prevLosers=state.losers.slice();
  dealPokerBomb(pb.loserId,pb.round+1,pb.loserId);
  broadcast();render();demoAuto();
}
/* ============ 抽鬼牌（Old Maid） ============
   一副牌＋1 張鬼牌發給所有參加者，開局自動丟掉同點數成對的牌。
   輪流從下家手牌盲抽一張（點牌背位置），抽到能配對就丟掉；
   先出完手牌者安全，最後手上剩鬼牌的人輸（罰酒 2）。
   手牌 host-local：每人只收到自己的手牌，公開 state 只含張數/進度。 */
function oldMaidDiscardPairs(hand){
  var counts={},pairs=0,seen={};
  hand.forEach(function(c){if(!c.joker)counts[c.rank]=(counts[c.rank]||0)+1;});
  Object.keys(counts).forEach(function(r){pairs+=Math.floor(counts[r]/2);});
  var kept=hand.filter(function(c){
    if(c.joker)return true;
    seen[c.rank]=(seen[c.rank]||0)+1;
    return seen[c.rank]<=(counts[c.rank]%2); /* 每點數只留奇數餘下的一張 */
  });
  return {hand:kept,pairs:pairs};
}
function oldMaidSyncCounts(){
  var om=state.oldMaid;if(!om)return;
  om.counts={};
  om.order.forEach(function(id){
    om.counts[id]=(hostOldMaidHands[id]||[]).length;
  });
  om.safe=om.order.filter(function(id){return om.counts[id]===0;});
}
function sendOldMaidHands(){
  myOldMaidHand=(hostOldMaidHands[myId]||[]).slice();
  state.players.forEach(function(p){
    if(p.id!==myId&&p.online&&state.selectedIds.indexOf(p.id)>=0)
      sendPrivate(p.id,{type:"private",kind:"oldMaidHand",
        hand:hostOldMaidHands[p.id]||[]});
  });
}
function oldMaidAliveIds(){
  var om=state.oldMaid;if(!om)return [];
  return om.order.filter(function(id){return (hostOldMaidHands[id]||[]).length>0;});
}
function oldMaidHandCount(id){
  /* 主持人看 host-local 手牌；客人沒有手牌資料，改用公開 counts 判斷輪次 */
  if(hostOldMaidHands[id])return hostOldMaidHands[id].length;
  return (state.oldMaid&&state.oldMaid.counts[id])||0;
}
function oldMaidCurrentId(){
  var om=state.oldMaid;if(!om||om.stage!=="play")return null;
  for(var i=0;i<om.order.length;i++){
    var id=om.order[(om.turn+i)%om.order.length];
    if(oldMaidHandCount(id)>0)return id;
  }
  return null;
}
function oldMaidTargetId(pid){
  var om=state.oldMaid;if(!om)return null;
  var idx=om.order.indexOf(pid);
  for(var i=1;i<=om.order.length;i++){
    var id=om.order[(idx+i)%om.order.length];
    if(id!==pid&&oldMaidHandCount(id)>0)return id;
  }
  return null;
}
function oldMaidFinish(loserId){
  var om=state.oldMaid,p=playerById(loserId);
  om.stage="done";om.loserId=loserId;
  oldMaidSyncCounts();
  bombLose(loserId,[]);
  state.message="👻 "+(p?p.name:"")+" 手上最後剩下鬼牌，輸了！罰酒 2 🍺，其他人各 +2 ⭐";
  sendOldMaidHands();
  autoAfterResult([loserId]);
}
function dealOldMaid(){
  var ids=state.selectedIds.filter(function(id){var p=playerById(id);return p&&p.online;});
  if(ids.length<2)ids=state.selectedIds.slice();
  var order=ids.slice();
  var deck=[];
  for(var r=1;r<=13;r++)for(var su=0;su<4;su++)deck.push({rank:r,suit:su});
  deck.push({rank:0,suit:-1,joker:true});
  deck=shuffle(deck);
  hostOldMaidHands={};
  order.forEach(function(id){hostOldMaidHands[id]=[];});
  deck.forEach(function(c,i){hostOldMaidHands[order[i%order.length]].push(c);});
  order.forEach(function(id){
    hostOldMaidHands[id]=shuffle(oldMaidDiscardPairs(hostOldMaidHands[id]).hand);
  });
  state.oldMaid={stage:"play",order:order,turn:0,counts:{},safe:[],
    loserId:null,round:state.round,lastDraw:null,drawSeq:0};
  state.phase="oldMaid";
  oldMaidSyncCounts();
  var alive=oldMaidAliveIds();
  var starter=alive[Math.floor(Math.random()*alive.length)]||order[0];
  state.oldMaid.turn=order.indexOf(starter);
  sendOldMaidHands();
  if(alive.length<=1){oldMaidFinish(alive[0]||order[0]);return;}
  state.message="🃏👻 抽鬼牌開始！成對的牌已自動丟掉，從 "
    +playerById(starter).name+" 開始，輪流從下家手牌盲抽一張，"
    +"抽到配對就丟掉，最後剩鬼牌的人輸 👻";
}
function handleOldMaidDraw(pid,msg){
  var om=state.oldMaid;
  if(!om||om.stage!=="play"||oldMaidCurrentId()!==pid)return;
  var targetId=oldMaidTargetId(pid);
  if(!targetId)return;
  var targetHand=hostOldMaidHands[targetId]||[];
  var idx=parseInt(msg.index,10);
  if(isNaN(idx)||idx<0||idx>=targetHand.length)return;
  var card=targetHand.splice(idx,1)[0];
  hostOldMaidHands[targetId]=shuffle(targetHand); /* 被抽過後洗牌，位置不留線索 */
  var hand=hostOldMaidHands[pid]||(hostOldMaidHands[pid]=[]);
  hand.push(card);
  var res=oldMaidDiscardPairs(hand);
  hostOldMaidHands[pid]=shuffle(res.hand);
  om.drawSeq++;
  om.lastDraw={pid:pid,targetId:targetId,paired:res.pairs>0};
  oldMaidSyncCounts();
  sendOldMaidHands();
  var p=playerById(pid),tp=playerById(targetId);
  var alive=oldMaidAliveIds();
  if(alive.length<=1){oldMaidFinish(alive[0]||pid);return;}
  /* 下一位：從抽牌者往下找還有牌的人（排序固定，指標移動） */
  var idx2=om.order.indexOf(pid);
  for(var i=1;i<=om.order.length;i++){
    var nid=om.order[(idx2+i)%om.order.length];
    if((hostOldMaidHands[nid]||[]).length>0){om.turn=om.order.indexOf(nid);break;}
  }
  var nxt=playerById(oldMaidCurrentId());
  var safeNote=om.safe.length
    ?"（已安全："+om.safe.map(function(id){return playerById(id).name;}).join("、")+"）":"";
  state.message=p.name+" 從 "+(tp?tp.name:"")+" 手上抽了一張"
    +(res.pairs>0?"，湊成一對丟掉了 🎉":"，沒湊成對")
    +"，換 "+(nxt?nxt.name:"")+" 抽下家的牌 🃏"+safeNote;
}
function hostForceOldMaid(){
  if(role!=="host"||!state||state.phase!=="oldMaid")return;
  var cur=oldMaidCurrentId(),targetId=cur&&oldMaidTargetId(cur);
  var n=targetId?(hostOldMaidHands[targetId]||[]).length:0;
  if(cur&&n)handleAction(cur,{type:"oldMaidDraw",
    index:Math.floor(Math.random()*n)});
}

/* ============ 心臟病（台灣版搶拍） ============
   一副牌平均分給所有參加者（牌堆朝下，host-local）。
   輪流翻牌到中央牌堆，同時依序喊 1、2、…、13、1、2… 循環；
   翻出的牌點數與喊的數字相同時全員搶拍「拍牌」，最慢的人
   （其他人都拍完還沒拍的那位）把中央牌堆全部收回自己牌堆底（洗牌後墊底）。
   拍錯時機（數字不同就拍）罰收中央全部牌；中央沒牌則把自己一張牌墊到中央底。
   中央牌被收走後手牌 0 張者安全出局；最後只剩一人有牌，那人輸（罰酒 2）。
   若所有牌都翻完還沒出現相同點數，強制搶拍：最慢的人收中央牌堆並成為最後剩牌者。
   喊數不因收牌重置，繼續循環。 */
function heartSyncCounts(){
  var ht=state.heart;if(!ht)return;
  ht.counts={};
  ht.order.forEach(function(id){
    ht.counts[id]=(hostHeartDecks[id]||[]).length;
  });
  ht.pileCount=hostHeartPile.length;
}
function heartDeckCount(id){
  /* 主持人看 host-local 牌堆；客人改用公開 counts 判斷輪次 */
  if(hostHeartDecks[id])return hostHeartDecks[id].length;
  return (state.heart&&state.heart.counts[id])||0;
}
function heartCurrentId(){
  var ht=state.heart;if(!ht||ht.stage!=="play")return null;
  for(var i=0;i<ht.order.length;i++){
    var id=ht.order[(ht.turn+i)%ht.order.length];
    if(heartDeckCount(id)>0)return id;
  }
  return null;
}
function heartNextFlipper(fromId){
  var ht=state.heart,idx=ht.order.indexOf(fromId);
  for(var i=1;i<=ht.order.length;i++){
    var id=ht.order[(idx+i)%ht.order.length];
    if(heartDeckCount(id)>0)return id;
  }
  return null;
}
function heartFinish(loserId){
  var ht=state.heart,p=playerById(loserId);
  ht.stage="done";ht.loserId=loserId;ht.slaps=[];
  heartSyncCounts();
  bombLose(loserId,[]);
  state.message="❤️ "+(p?p.name:"")+" 最後手上還剩牌，心臟病輸了！罰酒 2 🍺，其他人各 +2 ⭐";
  autoAfterResult([loserId]);
}
function heartTakePile(takerId,reason){
  var ht=state.heart,taker=playerById(takerId);
  var n=hostHeartPile.length;
  hostHeartDecks[takerId]=(hostHeartDecks[takerId]||[])
    .concat(shuffle(hostHeartPile));
  hostHeartPile=[];ht.top=null;ht.slaps=[];ht.stage="play";ht.call=1;ht.lastCall=0;
  heartSyncCounts();
  /* 中央牌被收走後，手牌 0 張者安全出局 */
  ht.out=ht.order.filter(function(id){return ht.counts[id]===0;});
  var withCards=ht.order.filter(function(id){return ht.counts[id]>0;});
  ht.lastEvent=reason;
  if(withCards.length<=1){heartFinish(withCards[0]||takerId);return;}
  var nxt=heartNextFlipper(ht.lastFlipperId||takerId);
  if(nxt)ht.turn=ht.order.indexOf(nxt);
  var np=nxt?playerById(nxt):null;
  state.message=reason+"，"+(taker?taker.name:"")+" 收走中央 "+n+" 張牌"
    +(ht.out.length?"（已安全："
      +ht.out.map(function(id){return playerById(id).name;}).join("、")+"）":"")
    +"，換 "+(np?np.name:"")+" 翻牌喊 "+ht.call+" ❤️";
}
function heartSlapEligible(){
  var ht=state.heart;if(!ht)return [];
  return ht.order.filter(function(id){
    var p=playerById(id);
    return p&&p.online&&ht.out.indexOf(id)<0;
  });
}
function heartMaybeResolveSlap(){
  var ht=state.heart;
  if(!ht||ht.stage!=="slap")return false;
  var eligible=heartSlapEligible();
  var notSlapped=eligible.filter(function(id){return ht.slaps.indexOf(id)<0;});
  if(eligible.length>=2&&notSlapped.length<=1){
    var slowest=notSlapped[0]||ht.slaps[ht.slaps.length-1];
    var sp=playerById(slowest);
    heartTakePile(slowest,"🖐️ 大家都拍了，"+(sp?sp.name:"")+" 最慢");
    return true;
  }
  if(eligible.length===1){
    heartTakePile(eligible[0],"🖐️ 只剩一位在線上");
    return true;
  }
  return false;
}
function dealHeart(){
  var ids=state.selectedIds.filter(function(id){var p=playerById(id);return p&&p.online;});
  if(ids.length<2)ids=state.selectedIds.slice();
  var order=ids.slice();
  var deck=[];
  for(var r=1;r<=13;r++)for(var su=0;su<4;su++)deck.push({rank:r,suit:su});
  deck=shuffle(deck);
  hostHeartDecks={};hostHeartPile=[];hostHeartDemoSlap={};
  order.forEach(function(id){hostHeartDecks[id]=[];});
  deck.forEach(function(c,i){hostHeartDecks[order[i%order.length]].push(c);});
  var starter=order.indexOf(myId)>=0?myId:order[0];
  state.heart={stage:"play",order:order,turn:order.indexOf(starter),
    call:1,lastCall:0,top:null,pileCount:0,counts:{},out:[],
    loserId:null,round:state.round,slaps:[],slapSeq:0,flipSeq:0,
    lastFlipperId:null,lastEvent:""};
  state.phase="heart";
  heartSyncCounts();
  state.message="❤️ 心臟病開始！每人分到一疊牌（朝下），從 "
    +playerById(starter).name+" 開始輪流翻牌喊 1、2、3…13 循環；"
    +"翻到的牌跟喊的數字相同就搶拍，最慢的人收中央全部牌，拍錯也罰收牌！";
}
function handleHeartFlip(pid){
  var ht=state.heart;
  if(!ht||ht.stage!=="play"||heartCurrentId()!==pid)return;
  var deck=hostHeartDecks[pid]||[];
  if(!deck.length)return;
  var card=deck.shift();
  hostHeartPile.push(card);
  ht.top={rank:card.rank,suit:card.suit};
  ht.lastCall=ht.call;
  ht.call=ht.call%13+1;
  ht.flipSeq++;
  ht.lastFlipperId=pid;
  heartSyncCounts();
  var p=playerById(pid);
  if(card.rank===ht.lastCall){
    ht.stage="slap";ht.slaps=[];ht.slapSeq++;
    state.message="🖐️ "+p.name+" 喊 "+ht.lastCall+" 翻到 "
      +pokerCardLabel(card)+"，相同！快拍牌，最慢的人收中央 "
      +ht.pileCount+" 張 ❤️";
    heartMaybeResolveSlap();
    return;
  }
  var allEmpty=ht.order.every(function(id){
    return (hostHeartDecks[id]||[]).length===0;});
  if(allEmpty&&hostHeartPile.length){
    ht.stage="slap";ht.slaps=[];ht.slapSeq++;
    state.message="🖐️ 牌全部翻完了還沒喊中！最後搶拍，"
      +"最慢的人收中央 "+ht.pileCount+" 張並成為最後剩牌者 ❤️";
    heartMaybeResolveSlap();
    return;
  }
  var nxt=heartNextFlipper(pid);
  if(nxt)ht.turn=ht.order.indexOf(nxt);
  var np=nxt?playerById(nxt):null;
  state.message=p.name+" 喊 "+ht.lastCall+" 翻到 "+pokerCardLabel(card)
    +"，中央 "+ht.pileCount+" 張，換 "+(np?np.name:"")+" 翻牌喊 "+ht.call+" ❤️";
}
function handleHeartSlap(pid){
  var ht=state.heart;
  if(!ht||ht.order.indexOf(pid)<0||ht.out.indexOf(pid)>=0)return;
  var p=playerById(pid);
  if(ht.stage==="slap"){
    if(ht.slaps.indexOf(pid)>=0)return;
    ht.slaps.push(pid);
    if(!heartMaybeResolveSlap()){
      var eligible=heartSlapEligible();
      state.message="🖐️ "+p.name+" 拍到了！（"+ht.slaps.length+"／"
        +eligible.length+" 人已拍）最慢的人收中央 "+ht.pileCount+" 張 ❤️";
    }
    return;
  }
  if(ht.stage!=="play")return;
  /* 拍錯時機：罰收中央全部牌；中央沒牌則把自己一張牌墊到中央底 */
  if(hostHeartPile.length){
    heartTakePile(pid,"💥 "+p.name+" 拍錯時機（數字不同就拍）");
  }else{
    var deck=hostHeartDecks[pid]||[];
    if(deck.length){
      hostHeartPile.unshift(deck.shift());
      heartSyncCounts();
      state.message="💥 "+p.name+" 拍錯時機，中央沒牌，"
        +"罰把自己一張牌墊到中央底（中央 "+ht.pileCount+" 張）❤️";
      var allEmpty2=ht.order.every(function(id){
        return (hostHeartDecks[id]||[]).length===0;});
      if(allEmpty2){
        ht.stage="slap";ht.slaps=[];ht.slapSeq++;
        state.message+=" 牌全部在中央了，最後搶拍，最慢的人收走並成為最後剩牌者 ❤️";
        heartMaybeResolveSlap();
      }
    }
  }
}
function hostForceHeart(){
  if(role!=="host"||!state||state.phase!=="heart"||!state.heart)return;
  var ht=state.heart;
  if(ht.stage==="play"){
    var cur=heartCurrentId();
    if(cur)handleAction(cur,{type:"heartFlip"});
  }else if(ht.stage==="slap"){
    if(heartMaybeResolveSlap()){broadcast();render();demoAuto();return;}
    var eligible=heartSlapEligible();
    var notSlapped=eligible.filter(function(id){return ht.slaps.indexOf(id)<0;});
    var slowest=notSlapped[0]||eligible[eligible.length-1];
    if(slowest){
      heartTakePile(slowest,"⏭️ 主持人強制結算，未拍者中最前面的一位最慢");
      broadcast();render();demoAuto();
    }
  }
}
/* 主持人強制推進：輪到的人沒反應時，主持人代喊 +1 */
function hostForceBomb(){
  if(role!=="host"||!state)return;
  if(state.phase==="diceBomb"&&state.diceBomb&&state.diceBomb.stage==="play")
    handleAction(diceBombCurrentId(),{type:"bombCount",value:1});
  else if(state.phase==="pokerBomb"&&state.pokerBomb&&state.pokerBomb.stage==="play")
    handleAction(pokerBombCurrentId(),{type:"pokerCount",value:1});
}
function idiomCurrentId(){
  var im=state.idiom;if(!im)return null;
  for(var i=0;i<im.order.length;i++){
    var id=im.order[(im.turn+i)%im.order.length],p=playerById(id);
    if(p&&p.online)return id;
  }
  return im.order[im.turn%im.order.length];
}
function armIdiomTimer(){
  var im=state.idiom;if(!im)return;
  im.endsAt=Date.now()+30000;
  clearTimeout(hostIdiomTimer);
  hostIdiomTimer=setTimeout(function(){
    if(!state||state.phase!=="idiom"||!state.idiom)return;
    var cur=idiomCurrentId(),p=playerById(cur);
    if(p){p.drinks+=1;p.streak=(p.streak||0)+1;}
    partyFinish("⏰ "+(p?p.name:"")+" 接龍超時！",
      ["停在「"+state.idiom.word+"」，"+(p?p.name:"")+" 罰酒 1 🍺"],[cur]);
    broadcast();render();
  },30500);
}
function idiomNextWord(word){
  var im=state.idiom;
  im.word=word;im.used.push(word);im.history.push(word);
  im.turnId=idiomCurrentId();
  state.message="成語接龍：「"+word+"」，換 "+playerById(idiomCurrentId()).name
    +" 接「"+word.slice(-1)+"」或同音字開頭的成語（30 秒）🐉";
  armIdiomTimer();
  broadcast();render();demoAuto();
}
var HOMOPHONE_GROUPS=["意易義藝議億憶役","心新辛欣馨","色瑟塞","下夏","毛矛茅","美每妹","天添甜","山衫刪","風峰豐封瘋","和河荷合何","心新","龍隆榮容融","虎湖糊狐","雞機基積激","狗苟","跳調","來萊","去趣","大達","小曉","上尚","中鐘終忠","人仁","生聲升勝盛","死思私絲","長常場腸","短斷段","高糕","低滴","明名鳴銘","暗岸按","開凱","關官觀冠","前錢潛","後厚候","左佐","右又幼","東冬","西希息稀","南男難","北貝背備","春純唇","秋丘","冬東","夏下","日","月越悅閱","星興腥","雲勻","雨語與宇羽","雪學血","花華化話畫","草操","木目牧幕","水睡稅","火夥","土圖途","金今斤津禁","銀吟","銅同童","鐵貼","石時實十食","玉育遇預域","珠豬諸朱","寶保堡","光廣","影映硬","聲生","音因陰銀","歌哥","舞五午武","笑效校","哭庫酷","喜洗","怒努","哀挨","樂勒","愛艾礙","恨痕","情晴清青輕","義意","禮里理李","智志至治制","信心","勇永泳","謀某","略掠","計記際繼","策測","戰站佔","勝盛","敗拜","攻公工功","守手首","進近盡","退推","攻公","防房","破婆","立力歷麗利","成城誠承程","功公","名明","利力","祿路錄","福服浮","壽受授","喜洗","財材裁","源原圓園緣","流留劉","通同","達大","暢唱","順瞬","逆泥","險顯","安鞍","危威微","急及級極","慢漫","快筷","強牆","弱若","剛鋼","柔揉","硬映","軟","輕清","重種","深身申","淺錢","遠園","近進","長常","短斷","寬歡","窄摘","厚後","薄博伯","粗初","細息","精經驚京","神身","妙廟","奇其期棋","怪拐","異意","常長","變便","化花","新心","舊救","古股鼓","今金","昔息","往網","來萊","去趣","回灰","歸規","出初","入如","起啟","落洛","升生","降將","飛非","走","跑","跳調","坐座做作","站戰","躺糖","睡水","醒星","夢孟","想響","思死","念年","忘望","記計","識時","知之支","解姐","悟物","覺決絕","察查","看刊","聽廳","說","讀獨","寫血","畫花","唱暢","跳調","笑效","哭庫"];
var HOMOPHONE={};
HOMOPHONE_GROUPS.forEach(function(g,i){
  g.split("").forEach(function(ch){HOMOPHONE[ch]=i;});
});
function idiomCanChain(prevWord,txt){
  var last=prevWord.slice(-1),first=txt.charAt(0);
  if(first===last)return true;
  return HOMOPHONE[last]!==undefined&&HOMOPHONE[last]===HOMOPHONE[first];
}
function handleIdiom(pid,msg){
  var im=state.idiom;if(!im||idiomCurrentId()!==pid)return;
  var p=playerById(pid);
  if(msg.value==="pass"){
    clearTimeout(hostIdiomTimer);
    p.drinks+=1;p.streak=(p.streak||0)+1;
    partyFinish("🏳️ "+p.name+" 接龍投降！",
      ["停在「"+im.word+"」，"+p.name+" 罰酒 1 🍺"],[pid]);
    return;
  }
  var txt=String(msg.text||"").trim().slice(0,8);
  if(txt.length<2||!idiomCanChain(im.word,txt))return;
  if(im.used.indexOf(txt)>=0)return;
  p.points=(p.points||0)+1;
  im.turn=(im.order.indexOf(pid)+1)%im.order.length;
  idiomNextWord(txt);
}
function hostQuizNext(){
  var prev=state.quiz,item=null;
  cancelAutoNext();
  if(prev&&prev.total){
    item=hostQQueue.shift();
    if(!item)return;
  }else{
    var bq=pickUnused(QUIZ_QS,"quiz");
    item={pid:null,q:bq[0],
      opts:[bq[1][bq[2]]].concat(bq[1].filter(function(_,i){return i!==bq[2];}))};
  }
  var opts=shuffle(item.opts.map(function(t,i){return {t:t,ok:i===0};}));
  hostQuizAnswer=opts.findIndex(function(o){return o.ok;});
  state.quiz={round:(prev?prev.round:0)+1,total:prev?prev.total:0,
    submittedIds:prev?prev.submittedIds:[],submitCount:prev?prev.submitCount:0,
    authorId:item.pid,q:item.q,
    opts:opts.map(function(o){return o.t;}),stage:"answer",answers:{},result:null};
  state.phase="quiz";
  state.message="冷知識搶答第 "+state.quiz.round
    +(state.quiz.total?"/"+state.quiz.total:"")+" 題！答錯喝 1 🍺，最快答對 +3 ⭐";
  broadcast();render();demoAuto();
}
function handleQuiz(pid,msg){
  var qz=state.quiz;if(!qz||qz.stage!=="answer")return;
  if(state.selectedIds.indexOf(pid)<0||pid===qz.authorId||qz.answers[pid]!==undefined)return;
  var choice=parseInt(msg.value,10);
  if(isNaN(choice)||choice<0||choice>3)return;
  qz.answers[pid]={choice:choice,at:Date.now()};
  quizMaybeReveal();
}
/* 在線作答者全答完就揭曉（最後一人離線時 advanceOffline 也呼叫，不卡桌） */
function quizMaybeReveal(){
  var qz=state.quiz;if(!qz||qz.stage!=="answer")return false;
  var voters=state.selectedIds.filter(function(id){
    var p=playerById(id);return p&&p.online&&id!==qz.authorId;});
  if(!voters.length||!voters.every(function(id){
      return qz.answers[id]!==undefined;})){
    state.message="搶答中…（"+Object.keys(qz.answers).length+"/"+voters.length+"）";
    return false;
  }
  qz.stage="reveal";
  var correct=voters.filter(function(id){return qz.answers[id].choice===hostQuizAnswer;});
  correct.sort(function(a,b){return qz.answers[a].at-qz.answers[b].at;});
  qz.result={answer:hostQuizAnswer,correctIds:correct};
  voters.forEach(function(id){
    var p=playerById(id);
    if(qz.answers[id].choice===hostQuizAnswer)p.points=(p.points||0)+(id===correct[0]?3:1);
    else p.drinks+=1;
  });
  var author=qz.authorId?playerById(qz.authorId):null;
  if(author&&correct.length)author.points=(author.points||0)+2;
  state.message=(correct.length
    ?"答案是「"+qz.opts[hostQuizAnswer]+"」，最快答對的是 "+playerById(correct[0]).name+" 🧠"
    :"全員答錯！答案是「"+qz.opts[hostQuizAnswer]+"」，全部喝 1 🍺")
    +(author?"（出題者 "+author.name+(correct.length?" +2 ⭐":"")+"）":"");
  autoAfterResult(voters.filter(function(id){
    return qz.answers[id].choice!==hostQuizAnswer;}));
  return true;
}
function startDrawRound(){
  var d=state.draw;
  /* 跳過離線畫圖者，不讓全桌等 90 秒計時 */
  for(var di2=0;di2<d.order.length;di2++){
    var dp2=playerById(d.order[d.idx%d.order.length]);
    if(dp2&&dp2.online)break;
    d.idx++;
  }
  var drawerId=d.order[d.idx%d.order.length];
  hostDrawWord=pickUnused(DESCRIBE_WORDS,"draw");
  d.drawerId=drawerId;d.strokes=[];d.guesses=[];d.solvedBy=null;d.revealed=null;
  state.phase="draw";
  d.endsAt=Date.now()+90000;
  sendPrivate(drawerId,{type:"private",kind:"drawWord",word:hostDrawWord});
  if(drawerId===myId)myDrawWord=hostDrawWord;
  state.message=playerById(drawerId).name+" 畫圖、大家搶答！90 秒內猜中 🎨";
  clearTimeout(hostDescTimer);
  hostDescTimer=setTimeout(function(){
    if(!state||state.phase!=="draw"||!state.draw||state.draw.solvedBy||state.draw.revealed)return;
    state.draw.revealed=hostDrawWord;
    var dp=playerById(state.draw.drawerId);
    if(dp)dp.drinks+=1;
    state.message="時間到！答案是「"+hostDrawWord+"」，"+(dp?dp.name:"")+" 罰酒 1 🍺";
    autoAfterResult([state.draw.drawerId]);
    broadcast();render();
  },90500);
  broadcast();render();demoAuto();
}
function handleDraw(pid,msg){
  var d=state.draw;if(!d)return;
  if(msg.type==="drawStroke"&&pid===d.drawerId&&!d.revealed){
    if(msg.clear){d.strokes=[];return;}
    if(Array.isArray(msg.points)&&msg.points.length&&msg.points.length<=200){
      var pts=msg.points.filter(function(pt){
        return Array.isArray(pt)&&isFinite(pt[0])&&isFinite(pt[1]);
      }).map(function(pt){
        return [Math.max(0,Math.min(300,Math.round(pt[0]))),
                Math.max(0,Math.min(300,Math.round(pt[1])))];
      });
      if(pts.length)d.strokes.push(pts);
      if(d.strokes.length>300)d.strokes=d.strokes.slice(-300);
    }
    return;
  }
  if(msg.type==="drawGuess"&&!d.solvedBy&&!d.revealed&&pid!==d.drawerId
      &&state.selectedIds.indexOf(pid)>=0){
    var txt=String(msg.text||"").trim().slice(0,20);
    if(!txt)return;
    var ok=txt===hostDrawWord;
    d.guesses.push({pid:pid,text:txt,ok:ok});
    if(d.guesses.length>30)d.guesses=d.guesses.slice(-30);
    if(ok){
      d.solvedBy=pid;d.revealed=hostDrawWord;
      clearTimeout(hostDescTimer);
      var gp=playerById(pid),dp=playerById(d.drawerId);
      gp.points=(gp.points||0)+3;if(dp)dp.points=(dp.points||0)+2;
      state.selectedIds.forEach(function(id){
        if(id!==pid&&id!==d.drawerId)playerById(id).drinks+=1;
      });
      state.message=gp.name+" 猜中了！答案「"+hostDrawWord+"」，其他人喝 1 🍺";
      autoAfterResult(state.selectedIds.filter(function(id){
        return id!==pid&&id!==d.drawerId;}));
    }
  }
}
function hostDrawNext(){
  if(!state.draw)return;
  cancelAutoNext();
  state.draw.idx++;
  startDrawRound();
}

function hostElimSpin(){
  var el=state.elim;if(!el||el.spinning||el.alive.length<2)return;
  var victim=el.alive[Math.floor(Math.random()*el.alive.length)];
  state.selectedIds=[victim];
  var idx=el.alive.indexOf(victim);
  var seg=360/el.alive.length,center=idx*seg+seg/2;
  var cur=((state.spinRotation%360)+360)%360;
  var target=(360-center)%360;
  state.spinRotation+=360*5+((target-cur)+360)%360;
  state.spinNonce++;
  el.spinning=true;el.lastOut=null;
  state.message="命運轉盤轉動中…誰會被淘汰？🎡";
  broadcast();render();
  setTimeout(function(){
    if(!state||state.phase!=="elim"||!state.elim)return;
    el.spinning=false;el.lastOut=victim;
    el.alive=el.alive.filter(function(id){return id!==victim;});
    el.outOrder.push(victim);
    state.selectedIds=el.alive.slice(); /* 被淘汰者從轉盤剔除 */
    if(el.alive.length===1){
      var winner=playerById(el.alive[0]);
      winner.points=(winner.points||0)+5;
      partyFinish("🏆 最終贏家是 "+winner.name+"！",
        ["淘汰順序："+el.outOrder.map(function(id){return playerById(id).name;}).join(" → "),
         "交換禮物建議：照淘汰順序挑禮物，贏家最後壓軸（或贏家先挑，主持人決定）",
         winner.name+" +5 ⭐"],el.outOrder.slice(0,1));
    }else{
      state.message=playerById(victim).name+" 被淘汰！剩下 "+el.alive.length+" 人，繼續轉 🎡";
    }
    broadcast();render();
  },3750);
}
function handleAvg(pid,msg){
  var av=state.avg;if(!av||av.stage!=="pick"||av.alive.indexOf(pid)<0)return;
  var v=parseInt(msg.value,10);
  if(isNaN(v)||v<0||v>100)return;
  hostAvgPicks[pid]=v;
  av.pickedIds=Object.keys(hostAvgPicks);
  avgMaybeReveal();
}
/* 在線存活者全選完就結算（最後一人離線時 advanceOffline 也呼叫） */
function avgMaybeReveal(){
  var av=state.avg;if(!av||av.stage!=="pick")return false;
  var voters=av.alive.filter(function(id){var p=playerById(id);return p&&p.online;});
  if(!voters.length||!voters.every(function(id){
      return hostAvgPicks[id]!==undefined;})){
    state.message="選數字中…（"+av.pickedIds.length+"/"+voters.length+"）";
    return false;
  }
  var sum=voters.reduce(function(a,id){return a+hostAvgPicks[id];},0);
  var target=sum/voters.length*0.8;
  var maxDist=Math.max.apply(null,voters.map(function(id){
    return Math.abs(hostAvgPicks[id]-target);}));
  var outs=voters.filter(function(id){
    return Math.abs(hostAvgPicks[id]-target)===maxDist;});
  if(outs.length>=voters.length)outs=[outs[0]];
  av.stage="reveal";
  av.result={target:Math.round(target*10)/10,picks:Object.assign({},hostAvgPicks),outs:outs};
  state.message="目標數字 "+av.result.target+"，"
    +outs.map(function(id){return playerById(id).name;}).join("、")
    +" 離最遠，輸了！";
  autoAfterResult(outs);
  return true;
}
function hostAvgNext(){
  var av=state.avg;if(!av||av.stage!=="reveal")return;
  cancelAutoNext();
  hostAvgPicks={};
  av.stage="pick";av.pickedIds=[];av.result=null;av.round++;
  state.message="平均數對決第 "+av.round+" 輪：秘密選 0~100，離平均×0.8 最遠的人輸 🎯";
  broadcast();render();demoAuto();
}
function liarRoll(starterId){
  var li=state.liar;
  hostLiarDice={};
  li.alive.forEach(function(id){
    hostLiarDice[id]=[];
    for(var i=0;i<li.diceCount[id];i++)
      hostLiarDice[id].push(1+Math.floor(Math.random()*6));
    sendPrivate(id,{type:"private",kind:"liarDice",dice:hostLiarDice[id]});
  });
  if(hostLiarDice[myId])myLiarDice=hostLiarDice[myId];
  li.bid=null;li.stage="bid";li.revealed=null;
  state.phase="liar";
  li.turn=li.order.indexOf(starterId);
  if(li.turn<0)li.turn=0;
  state.message="吹牛大王第 "+li.round+" 局：每人 "+li.diceCount[li.alive[0]]+" 顆骰子搖好了（1 "+(li.wild?"是":"不是")+"萬用牌），"
    +playerById(liarCurrentId()).name+" 先喊 🎲";
  broadcast();render();demoAuto();
}
function liarCurrentId(){
  var li=state.liar;if(!li)return null;
  for(var i=0;i<li.order.length;i++){
    var id=li.order[(li.turn+i)%li.order.length];
    if(li.alive.indexOf(id)>=0){
      var p=playerById(id);
      if(p&&p.online)return id;
    }
  }
  return li.alive[0];
}
function liarTotalDice(){
  var li=state.liar;
  return li.alive.reduce(function(a,id){return a+li.diceCount[id];},0);
}
function handleLiar(pid,msg){
  var li=state.liar;if(!li||li.stage!=="bid")return;
  if(li.alive.indexOf(pid)<0)return;
  var p=playerById(pid);
  if(msg.type==="liarBid"){
    if(liarCurrentId()!==pid)return;
    var qty=parseInt(msg.qty,10),face=parseInt(msg.face,10);
    if(isNaN(qty)||isNaN(face)||qty<1||qty>liarTotalDice()||face<1||face>6)return;
    if(li.bid&&!(qty>li.bid.qty||(qty===li.bid.qty&&face>li.bid.face)))return;
    li.bid={qty:qty,face:face,pid:pid};
    li.turn=(li.order.indexOf(pid)+1)%li.order.length;
    state.message=p.name+" 喊：至少 "+qty+" 顆 "+face+"！換 "
      +playerById(liarCurrentId()).name+" 加價（其他人也可以隨時開牌）";
  }else if(msg.type==="liarChallenge"){
    if(!li.bid||li.bid.pid===pid)return;
    var bid=li.bid,count=0;
    li.alive.forEach(function(id){
      (hostLiarDice[id]||[]).forEach(function(d){
        if(d===bid.face||(li.wild&&bid.face!==1&&d===1))count++;
      });
    });
    var bidderWins=count>=bid.qty;
    var loserId=bidderWins?pid:bid.pid;
    li.stage="reveal";
    li.revealed={};
    li.alive.forEach(function(id){li.revealed[id]=(hostLiarDice[id]||[]).slice();});
    var loser=playerById(loserId),bidder=playerById(bid.pid);
    loser.drinks+=2;loser.streak=(loser.streak||0)+1;
    li.lastResult={count:count,bid:bid,loserId:loserId,challengerId:pid};
    state.message="🔍 "+p.name+" 開 "+bidder.name+" 的牌！喊 "+bid.qty+" 顆 "+bid.face
      +"，實際 "+count+" 顆——"
      +(bidderWins?p.name+" 開錯了，喝 2 🍺":bidder.name+" 吹牛被抓，喝 2 🍺");
    autoAfterResult([loserId]);
  }
}
function hostLiarNext(){
  var li=state.liar;if(!li||li.stage!=="reveal")return;
  cancelAutoNext();
  li.round++;
  var starter=li.lastResult?li.lastResult.loserId:li.alive[0];
  if(li.alive.indexOf(starter)<0)starter=li.alive[0];
  liarRoll(starter);
}
function handleEither(pid,msg){
  var e=state.either;if(!e||e.stage!=="vote")return;
  if(state.selectedIds.indexOf(pid)<0)return;
  hostEitherVotes[pid]=msg.value==="b"?"b":"a";
  e.votedIds=Object.keys(hostEitherVotes);
  eitherMaybeReveal();
}
/* 在線投票者全投完就揭曉（最後一人離線時 advanceOffline 也呼叫） */
function eitherMaybeReveal(){
  var e=state.either;if(!e||e.stage!=="vote")return false;
  var voters=state.selectedIds.filter(function(id){
    var p=playerById(id);return p&&p.online;});
  if(!voters.length||!voters.every(function(id){return hostEitherVotes[id];})){
    state.message="選邊中…（"+e.votedIds.length+"/"+voters.length+"）";
    return false;
  }
  var aIds=voters.filter(function(id){return hostEitherVotes[id]==="a";});
  var bIds=voters.filter(function(id){return hostEitherVotes[id]==="b";});
  e.stage="reveal";
  e.result={aIds:aIds,bIds:bIds};
  if(aIds.length===bIds.length){
    voters.forEach(function(id){playerById(id).drinks+=1;});
    state.message="平手！兩邊一樣多人，全員喝 1 🍺";
  }else{
    var minority=aIds.length<bIds.length?aIds:bIds;
    var majority=aIds.length<bIds.length?bIds:aIds;
    if(minority.length===0){
      majority.forEach(function(id){var p=playerById(id);p.points=(p.points||0)+2;});
      state.message="全員同一邊，默契滿分！各 +2 ⭐";
    }else{
      minority.forEach(function(id){playerById(id).drinks+=1;});
      majority.forEach(function(id){var p=playerById(id);p.points=(p.points||0)+1;});
      state.message="少數派喝 1 🍺，多數派各 +1 ⭐";
    }
  }
  autoAfterResult(aIds.length===bIds.length?[]
    :(aIds.length<bIds.length?aIds:bIds));
  return true;
}
function handleDescribeGuess(pid,msg){
  var d=state.desc;if(!d||d.solvedBy||d.revealed)return;
  if(pid===d.describerId||state.selectedIds.indexOf(pid)<0)return;
  var txt=String(msg.text||"").trim().slice(0,20);
  if(!txt)return;
  var ok=txt===hostDescWord;
  d.guesses.push({pid:pid,text:txt,ok:ok});
  if(d.guesses.length>30)d.guesses=d.guesses.slice(-30);
  if(ok){
    d.solvedBy=pid;d.revealed=hostDescWord;
    clearTimeout(hostDescTimer);
    var gp=playerById(pid),dp=playerById(d.describerId);
    gp.points=(gp.points||0)+3;if(dp)dp.points=(dp.points||0)+2;
    state.selectedIds.forEach(function(id){
      if(id!==pid&&id!==d.describerId)playerById(id).drinks+=1;
    });
    state.message=gp.name+" 猜中了！答案「"+hostDescWord+"」，其他人喝 1 🍺";
    autoAfterResult(state.selectedIds.filter(function(id){
      return id!==pid&&id!==d.describerId;}));
  }
}
function handleKingCommand(pid,msg){
  var k=state.king;if(!k||k.command||pid!==k.kingId)return;
  var target=parseInt(msg.targetNum,10);
  if(isNaN(target)||target<1||target>k.maxNum)return;
  k.command=String(msg.text||"").trim().slice(0,60)||"喝酒！";
  k.targetNum=target;
  k.drinks=Math.max(1,Math.min(3,parseInt(msg.drinks,10)||1));
  k.reveal={};
  Object.keys(hostKingNums).forEach(function(id){k.reveal[id]=hostKingNums[id];});
  var hitId=Object.keys(hostKingNums).filter(function(id){
    return hostKingNums[id]===target;})[0];
  if(hitId){
    var hp=playerById(hitId);
    hp.drinks+=k.drinks;hp.streak=(hp.streak||0)+1;
    state.losers=[hitId];
    state.message="國王命令：「"+k.command+"」——"+target+" 號是 "+hp.name
      +"，罰酒 "+k.drinks+" 🍺";
    autoAfterResult([hitId]);
  }
}


/* ============ 派對遊戲：終極密碼 / 誰是臥底（主持人執行） ============ */
function sendPrivate(pid,msg){
  if(pid===myId)return;
  Object.keys(conns).forEach(function(k){
    if(connPlayer[k]===pid){try{conns[k].send(msg);}catch(e){}}
  });
}
/* ============ 連續進行：結算 →（懲罰）→ 自動下一輪，主持人按結束才回大廳 ============ */
var hostPendingNext=null;
function cancelAutoNext(){
  hostAutoToken++;
  hostPendingNext=null;
  if(hostAutoTimer){clearTimeout(hostAutoTimer);hostAutoTimer=null;}
  if(state){state.nextAt=0;state.nextLabel="";}
}
/* 不再自動下一局：結算後停住，等主持人按「下一步」 */
function scheduleAutoNext(fn,label){
  if(role!=="host"||!state)return;
  cancelAutoNext();
  hostPendingNext={fn:fn,label:label||"下一輪"};
  state.nextAt=0;
  state.nextLabel=label||"下一輪";
}
function hostGoNext(){
  if(role!=="host"||!hostPendingNext)return;
  var fn=hostPendingNext.fn;
  hostPendingNext=null;
  if(state){state.nextAt=0;state.nextLabel="";}
  fn();
}
function sessionIds(){
  var ids=hostSession&&hostSession.participants?hostSession.participants
    :(state?state.selectedIds:[]);
  /* 連續輪次只帶在線者進下一輪；不改 hostSession 本身，
     離線者重連回來後下一輪仍可自動歸隊 */
  return (ids||[]).filter(function(id){
    var p=playerById(id);return !!p&&p.online;});
}
/* 依目前結算階段決定懲罰/結算後接續到哪裡（同遊戲、同參加者、同設定） */
function captureReturn(){
  var gt=hostSession?hostSession.gameType:hostGameType;
  var parts=sessionIds();
  if(!parts.length&&state)parts=state.selectedIds.slice();
  var kind="newGame";
  if(state.phase==="battleResult")kind="battle";
  else if(state.phase==="either")
    kind=(state.either&&state.either.total&&state.either.round>=state.either.total)?"newGame":"eitherNext";
  else if(state.phase==="quiz")
    kind=(state.quiz&&state.quiz.total&&state.quiz.round>=state.quiz.total)?"newGame":"quizNext";
  else if(state.phase==="describe")kind="descNext";
  else if(state.phase==="draw")kind="drawNext";
  else if(state.phase==="king")kind="kingNext";
  else if(state.phase==="liar")kind="liarNext";
  else if(state.phase==="diceBomb")kind="diceBombNext";
  else if(state.phase==="pokerBomb")kind="pokerBombNext";
  else if(gt==="td")kind="td";
  return {kind:kind,gameType:gt,participants:parts,losers:(state.losers||[]).slice()};
}
function continueWithReturn(ret){
  hostPenaltyReturn=ret||captureReturn();
  continueAfterPenalty();
}
/* 懲罰全部完成（或結算無懲罰）後自動開下一輪；只有主持人按結束遊戲才回大廳 */
function continueAfterPenalty(){
  if(role!=="host"||!state)return;
  cancelAutoNext();
  var ret=hostPenaltyReturn||captureReturn();
  hostPenaltyReturn=null;
  if(state.losers&&state.losers.length)state.prevLosers=state.losers.slice();
  state.round++;
  if(ret.kind==="td"){hostSpin();return;}
  if(ret.kind==="eitherNext"){hostEitherNext();return;}
  if(ret.kind==="quizNext"){hostQuizNext();return;}
  if(ret.kind==="descNext"){hostDescNext();return;}
  if(ret.kind==="drawNext"){hostDrawNext();return;}
  if(ret.kind==="kingNext"){startKingRound();return;}
  if(ret.kind==="liarNext"){hostLiarNext();return;}
  if(ret.kind==="diceBombNext"){hostDiceBombNext();return;}
  if(ret.kind==="pokerBombNext"){hostPokerBombNext();return;}
  /* battle / newGame：同參加者、同設定重開一輪（團隊重新分隊、題目不重複紀錄保留） */
  var parts=(ret.participants||[]).filter(function(id){
    var p=playerById(id);return !!p&&p.online;});
  if(!parts.length)parts=sessionIds();
  var gt=ret.gameType||hostGameType;
  if(parts.length<(GAME_MIN[gt]||2)){
    hostNextRound();
    state.message="參加人數不足，回到大廳重新選遊戲 🎡";
    broadcast();render();
    return;
  }
  hostGameType=gt;
  startGameWith(parts);
}
/* 一輪結束：結算畫面停留倒數，懲罰開著就自動進真心話大冒險，否則自動下一輪 */
function autoAfterResult(loserIds){
  if(role!=="host"||!state)return;
  var ids=(loserIds||[]).filter(function(id){return !!playerById(id);});
  state.losers=ids.slice();
  var ret=captureReturn();
  ret.losers=ids.slice();
  if(state.penaltyTd&&ids.length){
    scheduleAutoNext(function(){startPenalty(ids,ret);},"輸家真心話大冒險懲罰");
  }else{
    scheduleAutoNext(function(){continueWithReturn(ret);},"下一輪");
  }
}
/* 輸家真心話大冒險懲罰：重用 choose→pickQuestion→card，多輸家逐一在同一流程完成 */
function startPenalty(loserIds,ret){
  var ids=(loserIds||[]).filter(function(id){return !!playerById(id);});
  if(!ids.length)return;
  cancelAutoNext();
  hostPenaltyReturn=ret||captureReturn();
  state.losers=ids.slice();state.choices={};state.cards={};state.pickQueue=[];
  state.phase="choose";
  state.message="😈 懲罰時間！輸家（"+ids.map(function(id){return playerById(id).name;}).join("、")
    +"）選真心話還是大冒險？";
  /* 已離線的輸家先隨機代選，全離線時直接發牌不卡懲罰 */
  ids.forEach(function(id){
    var p=playerById(id);
    if(p&&!p.online)state.choices[id]={type:Math.random()<0.5?"truth":"dare"};
  });
  if(ids.every(function(id){return state.choices[id];})){
    dealAfterChoices();
    broadcast();render();demoAuto();
    return;
  }
  broadcast();render();demoAuto();
}
function penaltyBtnHtml(loserIds){
  /* 成績總結停留，主持人按面板下方「下一步」才進懲罰，不再放立即按鈕 */
  return "";
}
function partyFinish(title,lines,loserIds){
  state.phase="partyResult";
  state.partyResult={title:title,lines:lines,loserIds:loserIds};
  state.losers=loserIds.slice();
  state.message=title;
  autoAfterResult(loserIds);
}
/* 參加者挑選：預設全部直接開始；人數較少時指定者必參加、其餘轉盤隨機挑 */
function hostStartParty(){
  cancelAutoNext();
  /* 離線玩家也算參加：回來就能接著玩，不用重開 */
  var act=state.players.slice();
  syncSettings();
  var need=GAME_MIN[hostGameType]||2;
  if(act.length<need){
    toast(GAME_TYPES[hostGameType].label+"至少要 "+need+" 個人（目前 "+act.length+" 人）");
    return;
  }
  var partCount=hostPartCount==="all"?act.length
    :Math.max(need,Math.min(hostPartCount,act.length));
  var designated=act.filter(function(p){return hostDesignated[p.id];})
    .map(function(p){return p.id;});
  if(designated.length>partCount){
    toast("指定必參加 "+designated.length+" 人，超過參加人數 "+partCount+" 人，請調整 🙏");
    return;
  }
  if(partCount>=act.length){
    startGameWith(act.map(function(p){return p.id;}));
    return;
  }
  var pool=act.filter(function(p){return designated.indexOf(p.id)<0;});
  var randomNeeded=partCount-designated.length;
  var chosen=shuffle(pool).slice(0,randomNeeded).map(function(p){return p.id;});
  var participants=designated.concat(chosen);
  if(!randomNeeded){startGameWith(participants);return;}
  /* 轉盤挑人：指針停在被隨機挑中者身上 */
  hostPendingParticipants=participants;
  state.pickSpin={gameType:hostGameType,designated:designated,chosen:chosen};
  state.selectedIds=chosen.slice();
  state.losers=[];state.choices={};state.cards={};state.pickQueue=[];state.event=null;
  var firstIdx=act.findIndex(function(p){return p.id===chosen[0];});
  var seg=360/act.length,center=firstIdx*seg+seg/2;
  var cur=((state.spinRotation%360)+360)%360;
  state.spinRotation+=360*5+(((360-center)%360-cur)+360)%360;
  state.spinNonce++;
  state.phase="pickSpin";
  state.message="🎡 轉盤挑參加者：指定 "+designated.length+" 人＋隨機挑 "+randomNeeded
    +" 人玩"+GAME_TYPES[hostGameType].label+"…";
  broadcast();render();
  setTimeout(function(){
    if(!state||state.phase!=="pickSpin")return;
    var parts=hostPendingParticipants;
    hostPendingParticipants=null;state.pickSpin=null;
    startGameWith(parts);
  },3750);
}
function assignTeams(ids){
  state.teams={};state.bettorId=null;state.betChoice=null;
  var pool=shuffle(ids.slice());
  if(pool.length%2===1){
    state.bettorId=pool.pop();
  }
  pool.forEach(function(id,i){
    state.teams[id]=i%2===0?"red":"blue";
  });
}
function startGameWith(participants){
  cancelAutoNext();
  hostSession={gameType:hostGameType,participants:participants.slice()};
  hostPenaltyReturn=null;
  var act=participants.map(function(id){return playerById(id);}).filter(Boolean);
  syncSettings();
  state.selectedIds=participants.slice();
  state.losers=[];state.choices={};state.cards={};state.pickQueue=[];state.event=null;
  state.teams={};
  if(isBattleGame(hostGameType)){
    state.mode=hostGameType;
    state.stopwatchSec=hostStopwatchSec;
    if(state.mode==="number"){
      state.numberTarget=null;
      state.numberSetter=state.prevNumberLoser||state.players.find(function(x){return x.isHost;}).id;
    }
    state.picks={};state.tie=false;state.battleRound=1;state.physicalTask=null;
    if(isTeamMode(state.mode)){
      assignTeams(state.selectedIds);
      if(state.bettorId){
        var bp0=playerById(state.bettorId);
        if(bp0&&(bp0.isDemo||!bp0.online))
          state.betChoice=Math.random()<0.5?"red":"blue";
      }
    }
    var _evs=themeEvents();
    state.event=Math.random()<0.3?_evs[Math.floor(Math.random()*_evs.length)]:null;
    initBattle();
    state.phase="battle";
    var m=MODES[state.mode];
    state.message=m.emoji+" "+m.label+"開始！"+m.desc+"。"
      +(isTeamMode(state.mode)?"（紅藍兩隊隨機分配）":"")
      +(state.event?" "+state.event.text:"");
    broadcast();render();demoAuto();
    return;
  }
  if(hostGameType==="password"){
    if(act.length<2){toast("終極密碼至少要 2 個人 🔢");return;}
    hostPwSecret=2+Math.floor(Math.random()*98); /* 2~99 */
    state.pw={low:1,high:100,order:shuffle(state.selectedIds),turn:0,history:[]};
    state.phase="password";
    state.message="終極密碼開始！範圍 1 ~ 100，猜中爆炸數字的人喝 🍺";
  }else if(hostGameType==="undercover"){
    if(act.length<4){toast("誰是臥底至少要 4 個人（可以加示範玩家）🕵️");return;}
    var pair=pickUnused(UC_WORDS,"uc");
    var flip=Math.random()<0.5;
    var civWord=flip?pair[0]:pair[1],spyWord=flip?pair[1]:pair[0];
    var spyCount=act.length>=7?2:1;
    hostUcSpies=shuffle(state.selectedIds).slice(0,spyCount);
    hostUcWords={};
    state.selectedIds.forEach(function(id){
      hostUcWords[id]=hostUcSpies.indexOf(id)>=0?spyWord:civWord;
      sendPrivate(id,{type:"private",kind:"ucWord",word:hostUcWords[id],round:state.round});
    });
    if(role==="host"){myUcWord=hostUcWords[myId]||"";myUcRound=state.round;}
    state.uc={stage:"describe",round:1,alive:state.selectedIds.slice(),
      order:shuffle(state.selectedIds),descIdx:0,descriptions:{},votes:{},
      candidates:null,revealed:{},spyCount:spyCount,civWord:null,spyWord:null};
    state.phase="undercover";
    state.message="誰是臥底開始！每個人拿到一個詞，輪流描述，不能直接說出詞本身 🕵️";
    ucSkipOfflineDescribers();
  }else if(hostGameType==="either"){
    if(act.length<3){toast("二選一至少要 3 個人 🤔");return;}
    hostEitherVotes={};hostCustomQs=[];hostQQueue=[];
    if(hostCustomQMode!=="bank"){
      state.either={q:null,stage:"submit",total:qTargetCount(state.selectedIds.length),submittedIds:[],
        submitCount:0,authorId:null,votedIds:[],result:null,round:0};
      state.phase="either";
      state.message="二選一玩家出題時間 ✍️ "
        +(hostQCountMode==="per"?"每人出 "+hostQPer+" 題":"每人保底 1 題，其餘先搶先贏")
        +"，目標 "+state.either.total+" 題，主持人按開始投票！";
    }else{
      state.either={q:pickUnused(EITHER_QS,"either"),total:0,authorId:null,
        stage:"vote",votedIds:[],result:null,round:1};
      state.phase="either";
      state.message="二選一默契考驗！同時選邊，少數派喝 🍺";
    }
  }else if(hostGameType==="describe"){
    if(act.length<3){toast("你說我猜至少要 3 個人 🗣️");return;}
    state.desc={order:shuffle(state.selectedIds),idx:0};
    state.phase="describe";
    startDescribeRound();
    return; /* startDescribeRound 會 broadcast/render/demoAuto */
  }else if(hostGameType==="king"){
    if(act.length<3){toast("國王遊戲至少要 3 個人 👑");return;}
    startKingRound();
    return;
  }else if(hostGameType==="seven"){
    if(act.length<2){toast("逢數過至少要 2 個人 🧮");return;}
    state.seven={n:1,base:hostSevenBase,order:shuffle(state.selectedIds),turn:0};
    state.phase="seven";
    state.message="逢數過開始！這局逢 "+hostSevenBase+" 過：輪流數數，碰到 "+hostSevenBase+" 的倍數或含 "+hostSevenBase+" 的數字要敲桌子，不能唸出來 🧮";
  }else if(hostGameType==="idiom"){
    if(act.length<2){toast("成語接龍至少要 2 個人 🐉");return;}
    state.idiom={order:shuffle(state.selectedIds),turn:0,used:[],history:[]};
    state.phase="idiom";
    idiomNextWord(IDIOM_STARTS[Math.floor(Math.random()*IDIOM_STARTS.length)]);
    return;
  }else if(hostGameType==="quiz"){
    if(act.length<2){toast("冷知識搶答至少要 2 個人 🧠");return;}
    hostCustomQs=[];hostQQueue=[];
    if(hostCustomQMode!=="bank"){
      state.quiz={round:0,total:qTargetCount(state.selectedIds.length),stage:"submit",submittedIds:[],
        submitCount:0,authorId:null,q:"",opts:[],answers:{},result:null};
      state.phase="quiz";
      state.message="冷知識玩家出題時間 ✍️ "
        +(hostQCountMode==="per"?"每人出 "+hostQPer+" 題":"每人保底 1 題，其餘先搶先贏")
        +"，目標 "+state.quiz.total+" 題，主持人按開始搶答！";
      broadcast();render();demoAuto();
      return;
    }
    state.quiz={round:0,total:0};
    state.phase="quiz";
    hostQuizNext();
    return;
  }else if(hostGameType==="elim"){
    if(act.length<3){toast("命運淘汰賽至少要 3 個人 🎡");return;}
    state.elim={alive:state.selectedIds.slice(),outOrder:[],spinning:false,lastOut:null};
    state.phase="elim";
    state.message="命運淘汰賽開始！主持人轉盤，轉到的人淘汰，直到剩下最終贏家 🏆";
  }else if(hostGameType==="avg"){
    if(act.length<3){toast("平均數對決至少要 3 個人 🎯");return;}
    hostAvgPicks={};
    state.avg={alive:state.selectedIds.slice(),outOrder:[],stage:"pick",round:1,
      pickedIds:[],result:null};
    state.phase="avg";
    state.message="平均數對決第 1 輪：每人秘密選 0~100，離「平均×0.8」最遠的人輸 🎯";
  }else if(hostGameType==="liar"){
    if(act.length<2){toast("吹牛大王至少要 2 個人 🎲");return;}
    var dc={};state.selectedIds.forEach(function(id){dc[id]=hostLiarDicePer;});
    state.liar={alive:state.selectedIds.slice(),diceCount:dc,wild:hostLiarWild,
      order:shuffle(state.selectedIds),turn:0,bid:null,stage:"bid",
      revealed:null,lastResult:null,round:1};
    state.phase="liar";
    liarRoll(state.liar.order[0]);
    return;
  }else if(hostGameType==="diceBomb"){
    if(act.length<2){toast("擲骰子數字炸彈至少要 2 個人 🎲💣");return;}
    rollDiceBomb(shuffle(state.selectedIds)[0],1);
  }else if(hostGameType==="pokerBomb"){
    if(act.length<2){toast("撲克牌數字炸彈至少要 2 個人 🃏💣");return;}
    dealPokerBomb(state.selectedIds.indexOf(myId)>=0?myId:state.selectedIds[0],1);
  }else if(hostGameType==="oldMaid"){
    if(act.length<2){toast("抽鬼牌至少要 2 個人 🃏👻");return;}
    dealOldMaid();
  }else if(hostGameType==="heart"){
    if(act.length<2){toast("心臟病至少要 2 個人 ❤️");return;}
    dealHeart();
  }else if(hostGameType==="draw"){
    if(act.length<3){toast("你畫我猜至少要 3 個人 🎨");return;}
    state.draw={order:shuffle(state.selectedIds),idx:0};
    state.phase="draw";
    startDrawRound();
    return;
  }else return;
  broadcast();render();demoAuto();
}
function pwCurrentId(){
  var pw=state.pw;if(!pw)return null;
  for(var i=0;i<pw.order.length;i++){
    var id=pw.order[(pw.turn+i)%pw.order.length];
    var p=playerById(id);
    if(p&&p.online)return id;
  }
  return pw.order[pw.turn%pw.order.length];
}
function handlePasswordGuess(pid,msg){
  var pw=state.pw;if(!pw||pwCurrentId()!==pid)return;
  var g=parseInt(msg.value,10);
  if(isNaN(g)||g<=pw.low||g>=pw.high)return;
  var p=playerById(pid);
  if(g===hostPwSecret){
    pw.history.push({pid:pid,guess:g,result:"boom"});
    p.drinks+=2;p.streak=(p.streak||0)+1;
    state.selectedIds.forEach(function(id){
      if(id!==pid){var q=playerById(id);if(q){q.points=(q.points||0)+2;q.streak=0;}}
    });
    partyFinish("💥 "+p.name+" 猜中終極密碼 "+g+"，爆炸了！",
      [p.name+" 罰酒 2 🍺，其他人各 +2 ⭐"],[pid]);
    return;
  }
  if(g<hostPwSecret){pw.low=g;pw.history.push({pid:pid,guess:g,result:"low"});}
  else{pw.high=g;pw.history.push({pid:pid,guess:g,result:"high"});}
  pw.turn=(pw.order.indexOf(pid)+1)%pw.order.length;
  state.message=p.name+" 猜 "+g+"，"+(g<hostPwSecret?"太小了":"太大了")
    +"！範圍縮小到 "+pw.low+" ~ "+pw.high;
}
function ucCurrentDescId(){
  var uc=state.uc;if(!uc||uc.stage!=="describe")return null;
  return uc.order[uc.descIdx]||null;
}
/* 描述輪跳過已淘汰/離線者；全跳完直接進投票，不卡桌 */
function ucSkipOfflineDescribers(){
  var uc=state.uc;if(!uc||uc.stage!=="describe")return;
  var skipped=false;
  while(uc.descIdx<uc.order.length){
    var id=uc.order[uc.descIdx],p=playerById(id);
    if(uc.alive.indexOf(id)>=0&&p&&p.online)break;
    if(uc.alive.indexOf(id)>=0&&!uc.descriptions[id])
      uc.descriptions[id]="（離線，跳過描述）";
    uc.descIdx++;skipped=true;
  }
  if(uc.descIdx>=uc.order.length){
    uc.stage="vote";uc.votes={};
    state.message="描述結束，投票抓臥底！每人投一位最可疑的 🗳️";
  }else if(skipped){
    state.message="換 "+playerById(uc.order[uc.descIdx]).name+" 描述他的詞…";
  }
}
/* 在線存活者全投完就開票（最後一人離線時 advanceOffline 也呼叫） */
function ucMaybeTally(){
  var uc=state.uc;if(!uc||uc.stage!=="vote")return false;
  var voters=uc.alive.filter(function(id){
    var p=playerById(id);return p&&p.online;});
  if(!voters.length||!Object.keys(uc.votes).length
      ||!voters.every(function(id){return uc.votes[id];})){
    state.message="投票中…（"+Object.keys(uc.votes).length+"/"+voters.length+"）";
    return false;
  }
  ucTallyVotes();
  return true;
}
function ucCheckWin(){
  var uc=state.uc;
  var spiesAlive=uc.alive.filter(function(id){return hostUcSpies.indexOf(id)>=0;});
  var civsAlive=uc.alive.filter(function(id){return hostUcSpies.indexOf(id)<0;});
  if(!spiesAlive.length||spiesAlive.length>=civsAlive.length){
    var civWin=!spiesAlive.length;
    var pairWords={};
    Object.keys(hostUcWords).forEach(function(id){pairWords[hostUcWords[id]]=true;});
    uc.civWord=hostUcWords[civsAlive[0]||uc.alive[0]]||"";
    uc.spyWord=hostUcWords[hostUcSpies[0]]||"";
    var loserIds=civWin?hostUcSpies.slice():civsAlive.concat(
      Object.keys(uc.revealed).filter(function(id){return uc.revealed[id]==="civ";}));
    loserIds.forEach(function(id){var p=playerById(id);if(p){p.drinks+=2;p.streak=(p.streak||0)+1;}});
    state.selectedIds.forEach(function(id){
      if(loserIds.indexOf(id)<0){var p=playerById(id);if(p){p.points=(p.points||0)+3;p.streak=0;}}
    });
    partyFinish(civWin?"🎉 平民獲勝，臥底全被抓出來了！":"🕵️ 臥底獲勝，成功混到最後！",
      ["平民詞「"+uc.civWord+"」 vs 臥底詞「"+uc.spyWord+"」",
       "臥底是："+hostUcSpies.map(function(id){return playerById(id).name;}).join("、"),
       "輸家罰酒 2 🍺，贏家各 +3 ⭐"],loserIds);
    return true;
  }
  return false;
}
function ucTallyVotes(){
  var uc=state.uc,counts={};
  Object.keys(uc.votes).forEach(function(pid){
    counts[uc.votes[pid]]=(counts[uc.votes[pid]]||0)+1;
  });
  var max=0;
  Object.keys(counts).forEach(function(id){if(counts[id]>max)max=counts[id];});
  var top=Object.keys(counts).filter(function(id){return counts[id]===max;});
  if(!top.length)return; /* 沒人投票不開票，避免結算到不存在的人 */
  if(top.length>1){
    uc.candidates=top;uc.votes={};
    state.message="投票平手！"+top.map(function(id){return playerById(id).name;}).join("、")
      +" 之間重新投票 🗳️";
    return;
  }
  var out=top[0],p=playerById(out);
  var isSpy=hostUcSpies.indexOf(out)>=0;
  uc.revealed[out]=isSpy?"spy":"civ";
  uc.alive=uc.alive.filter(function(id){return id!==out;});
  uc.candidates=null;uc.votes={};
  if(ucCheckWin())return;
  uc.round++;uc.stage="describe";
  uc.order=shuffle(uc.alive);uc.descIdx=0;uc.descriptions={};
  state.message=p.name+" 被投票淘汰，他是"+(isSpy?"🕵️ 臥底":"👤 平民")
    +"！第 "+uc.round+" 輪描述開始";
  ucSkipOfflineDescribers();
}
function handleUndercover(pid,msg){
  var uc=state.uc;if(!uc)return;
  if(msg.type==="ucDescribe"&&uc.stage==="describe"&&ucCurrentDescId()===pid){
    var txt=String(msg.text||"").trim().slice(0,40);
    if(!txt)return;
    uc.descriptions[pid]=txt;
    uc.descIdx++;
    ucSkipOfflineDescribers();
    if(uc.stage==="describe"&&ucCurrentDescId())
      state.message="換 "+playerById(ucCurrentDescId()).name+" 描述他的詞…";
  }else if(msg.type==="ucVote"&&uc.stage==="vote"&&uc.alive.indexOf(pid)>=0){
    var target=msg.target;
    if(uc.alive.indexOf(target)<0||target===pid)return;
    if(uc.candidates&&uc.candidates.indexOf(target)<0)return;
    uc.votes[pid]=target;
    ucMaybeTally();
  }else return;
}

/* ============ 主持人操作 ============ */
function syncSettings(){
  if(role!=="host"||!state)return;
  state.pickCount=hostPickCount;state.customCount=hostCustomCount;
  state.mode=isBattleGame(hostGameType)?hostGameType:hostMode;
  state.questionMode=hostQuestionMode;state.gameType=hostGameType;
  state.penaltyTd=hostPenaltyTd;
  state.customQMode=hostCustomQMode;state.qCount=hostQCount;state.qCountMode=hostQCountMode;state.qPer=hostQPer;
  broadcast();
}
function effectiveCount(act){
  if(hostPickCount==="all")return act.length;
  if(hostPickCount==="custom")return Math.max(1,Math.min(hostCustomCount,act.length));
  return Math.min(hostPickCount,act.length);
}
var reactionGoTimer=null;
var hostColorDeck=[];
function initBattle(){
  if(state.mode==="teamRps"){
    var reds=state.selectedIds.filter(function(id){return state.teams[id]==="red";});
    var blues=state.selectedIds.filter(function(id){return state.teams[id]==="blue";});
    var pairs=[];
    for(var i=0;i<Math.min(reds.length,blues.length);i++)pairs.push([reds[i],blues[i]]);
    state.teamRps={pairs:pairs,round:0,results:[],wins:{red:0,blue:0},draws:0};
  }
  if(state.mode==="color"){
    var n=state.selectedIds.length;
    var colorN=Math.max(2,Math.ceil(n/2));
    var deckColors=shuffle(COLOR_CARDS.slice()).slice(0,colorN);
    /* 張數遞減：4人2色=3+1、6人3色=3+2+1、5人3色=3+1+1 */
    var counts=[],remain=n;
    for(var ci=0;ci<colorN;ci++){
      var left=colorN-ci;
      var take=ci===0?Math.floor(n/2)+1:Math.max(1,Math.floor(remain/left));
      if(ci===colorN-1)take=remain;
      counts.push(take);remain-=take;
    }
    hostColorDeck=[];state.colorCounts={};state.colorDeckInfo=[];
    deckColors.forEach(function(c,i){
      for(var j=0;j<counts[i];j++)hostColorDeck.push(c.key);
      state.colorCounts[c.key]=counts[i];
      state.colorDeckInfo.push({key:c.key,total:counts[i]});
    });
    hostColorDeck=shuffle(hostColorDeck);
    state.colorPer=counts[0];
  }
  state.deck=[];
  state.reactionDelay=2200+Math.floor(Math.random()*3200);
  /* 綠燈時刻只存主持人 state；到時 broadcast reactionGo 訊號給客人，
     客人提前拿不到毫秒數，無法預先算好搶按 */
  state.reactionGoAt=Date.now()+state.reactionDelay;
  state.reactionLights=0;
  clearTimeout(reactionGoTimer);
  if(state.mode==="reaction"||state.mode==="teamReaction"){
    var goAt=state.reactionGoAt;
    /* 起跑燈：5 顆紅燈依序亮起，全部亮完後隨機熄滅變綠 */
    for(var li=1;li<=5;li++){
      (function(n){
        setTimeout(function(){
          if(!state||state.phase!=="battle"||state.reactionGoAt!==goAt)return;
          state.reactionLights=n;broadcast();render();
        },Math.floor(state.reactionDelay*n/6));
      })(li);
    }
    reactionGoTimer=setTimeout(function(){
      if(!state||state.phase!=="battle"||state.reactionGoAt!==goAt)return;
      state.reactionLights=6;
      broadcast();render();
    },state.reactionDelay);
  }
  state.pointsAwarded=false;
  if(state.mode==="physical"&&!state.physicalTask){
    state.physicalTask=randomPhysicalTask();
  }
}
function hostSpin(){
  cancelAutoNext();
  var act=activePlayers();
  hostSession={gameType:"td",participants:act.map(function(p){return p.id;})};
  hostPenaltyReturn={kind:"td",gameType:"td",
    participants:act.map(function(p){return p.id;}),losers:[]};
  if(act.length<1)return;
  var count=effectiveCount(act);
  if(act.length<1){toast("至少要 1 個人才能轉盤");return;}
  syncSettings();
  state.selectedIds=shuffle(act).slice(0,count).map(function(p){return p.id;});
  state.picks={};state.losers=[];state.choices={};state.cards={};state.pickQueue=[];
  state.tie=false;state.battleRound=1;state.physicalTask=null;
  state.teams={};
  /* 命運事件：三成機率觸發 */
  var _evs=themeEvents();state.event=Math.random()<0.3?_evs[Math.floor(Math.random()*_evs.length)]:null;
  initBattle();
  var firstIdx=act.findIndex(function(p){return p.id===state.selectedIds[0];});
  var seg=360/act.length,center=firstIdx*seg+seg/2;
  var cur=((state.spinRotation%360)+360)%360;
  var target=(360-center)%360;
  var delta=((target-cur)+360)%360;
  state.spinRotation+=360*5+delta;
  state.spinNonce++;
  state.phase="spinning";
  state.message="轉盤轉起來了…命運在誰手上？🎡";
  broadcast();render();
  setTimeout(function(){
    if(!state||state.phase!=="spinning")return;
    state.losers=state.selectedIds.slice();state.phase="choose";
    state.losers.forEach(function(id){
      var p=playerById(id);if(p)p.streak=(p.streak||0)+1;
    });
    state.message=state.losers.map(function(id){return playerById(id).name;}).join("、")
      +" 被轉盤選中！選真心話還是大冒險？🎭";
    if(state.event)state.message+=" "+state.event.text;
    broadcast();render();demoAuto();
  },3750);
}
function hostNextBattle(){
  cancelAutoNext();
  if(state.tie){
    state.picks={};state.battleRound++;state.phase="battle";
    state.physicalTask=null;initBattle();
    state.message="第 "+state.battleRound+" 次決勝，再來！";
  }else if(state.penaltyTd){
    startPenalty(state.losers);
    return;
  }else{
    continueWithReturn(captureReturn());
    return;
  }
  broadcast();render();demoAuto();
}
function hostForceBattle(){
  if(state.mode==="physical"){toast("實體挑戰請點選輸家再按確認");return;}
  var missing=state.selectedIds.filter(function(id){return state.picks[id]===undefined;});
  if(state.mode==="rps"&&missing.length){
    finishBattle(missing,"沒出拳的人直接輸："+missing.map(function(id){return playerById(id).name;}).join("、"));
    broadcast();render();return;
  }
  missing.forEach(function(id){
    if(state.mode==="color")state.picks[id]=COLOR_CARDS[Math.floor(Math.random()*COLOR_CARDS.length)].key;
    else if(state.mode==="dice"||state.mode==="teamDice")state.picks[id]=1+Math.floor(Math.random()*6);
    else if(state.mode==="poker")state.picks[id]=drawFromDeck();
    else if(state.mode==="reaction"||state.mode==="teamReaction")state.picks[id]=9999;
    else if(state.mode==="team")state.picks[id]=0;
    else if(state.mode==="teamRps")state.picks[id]=["rock","scissors","paper"][Math.floor(Math.random()*3)];
  });
  judgeBattle();broadcast();render();
}
function hostNewPhysicalTask(){
  var cur=state.physicalTask;
  state.physicalTask=randomPhysicalTask(cur&&cur.text);
  broadcast();render();
}
function hostEndGame(){hostNextRound();}
function hostNextRound(){
  cancelAutoNext();
  hostSession=null;hostPenaltyReturn=null;
  if(state.losers.length)state.prevLosers=state.losers.slice();
  state.phase="lobby";state.round++;
  state.selectedIds=[];state.picks={};state.losers=[];state.choices={};
  state.cards={};state.pickQueue=[];state.teams={};state.event=null;state.physicalTask=null;
  state.pw=null;state.uc=null;state.partyResult=null;state.either=null;state.desc=null;state.king=null;
  state.seven=null;state.idiom=null;state.quiz=null;state.draw=null;state.elim=null;state.avg=null;state.liar=null;
  state.diceBomb=null;state.pokerBomb=null;hostPokerCards={};myPokerView={};
  state.oldMaid=null;state.heart=null;hostOldMaidHands={};myOldMaidHand=[];
  hostHeartDecks={};hostHeartPile=[];hostHeartDemoSlap={};
  state.pickSpin=null;hostPendingParticipants=null;
  hostPwSecret=0;hostUcWords={};hostUcSpies=[];hostEitherVotes={};hostDescWord="";hostKingNums={};
  hostCustomQs=[];hostQQueue=[];
  clearTimeout(hostDescTimer);
  state.message="第 "+state.round+" 輪！主持人選遊戲開始，遊戲會連續進行，按結束遊戲才回大廳 🎡"
    +(state.questionMode==="picker"&&state.prevLosers.length
      ?"（上一輪輸家本輪負責出題 😈）":"");
  broadcast();render();
}
function hostAddDemo(){
  var demoList=themeOf(state.theme||currentTheme).demo;
  var names=demoList.map(function(d){return d[0];});
  var emojis=demoList.map(function(d){return d[1];});
  var n=state.players.filter(function(p){return p.isDemo;}).length;
  if(n>=names.length||state.players.length>=12)return;
  state.players.push({id:"demo"+Date.now(),name:uniqueDemoName(names[n]),emoji:emojis[n],avatar:"",
    color:PCOLORS[state.players.length%PCOLORS.length],drinks:0,points:0,streak:0,
    online:true,isHost:false,isDemo:true});
  broadcast();render();
}
function hostKick(id){
  Object.keys(connPlayer).forEach(function(k){
    if(connPlayer[k]===id){
      try{conns[k].send({type:"kicked"});}catch(e){}
      setTimeout(function(){try{conns[k].close();}catch(e){}},300);
      delete conns[k];delete connPlayer[k];
    }
  });
  state.players=state.players.filter(function(p){return p.id!==id;});
  delete hostReclaimTokens[id]; /* 被移出者的重連憑證作廢 */
  broadcast();render();
}
function hostCheers(){
  activePlayers().forEach(function(p){p.drinks+=1;});
  state.message="全員乾杯！每人 +1 🍺";
  broadcast();render();toast("乾杯 🍺🍺🍺");
}
/* 示範玩家自動行動 */
function demoAuto(){
  /* 離線玩家派對遊戲隨機處理（不跳過） */
  if(state&&state.players){
    var off=function(id){var pp=playerById(id);return pp&&!pp.online&&!pp.isDemo;};
    if(state.phase==="choose"){
      (state.losers||[]).forEach(function(id){
        if(off(id)&&!state.choices[id])
          handleAction(id,{type:"choose",value:Math.random()<0.5?"truth":"dare"});
      });
    }
    if(state.phase==="pickQuestion"){
      (state.pickQueue||[]).slice().forEach(function(target){
        var pickers=eligiblePickers(target).filter(off);
        if(pickers.length){
          var ch=state.choices[target];
          if(ch){var bank=bankOf(ch.type);
            var idxs=bank.map(function(q,i){return i;}).filter(function(i){
              return bank[i][1]<=2&&usedOf(ch.type).indexOf(i)<0;});
            if(idxs.length)handleAction(pickers[0],
              {type:"pickQuestion",target:target,level:2,
               index:idxs[Math.floor(Math.random()*idxs.length)]});
          }
        }
      });
    }
    if(state.phase==="card"){
      Object.keys(state.cards||{}).forEach(function(id){
        if(off(id)&&state.cards[id]&&!state.cards[id].resolved)
          handleAction(id,{type:"resolve",target:id});
      });
    }
    if(state.phase==="heart"&&state.heart&&state.heart.turnId&&off(state.heart.turnId)){
      handleAction(state.heart.turnId,{type:"heartFlip"});
    }
  }
  /* 離線玩家 AI 代打（決勝/團隊）：隨機出招，玩家重連後自動接手 */
  if(state&&state.phase==="battle"&&state.selectedIds){
    if(state.mode==="number"&&state.numberTarget===null){
      var sp2=playerById(state.numberSetter);
      if(sp2&&!sp2.online&&!sp2.isDemo)
        handleAction(state.numberSetter,{type:"setNumberTarget",value:1+Math.floor(Math.random()*100)});
    }
    state.selectedIds.forEach(function(id){
      var pp=playerById(id);
      if(!pp||pp.online||pp.isDemo||state.picks[id]!==undefined)return;
      if(id===state.bettorId)return;
      if(state.mode==="number"&&id===state.numberSetter)return;
      var v=null;
      if(state.mode==="rps"||state.mode==="teamRps")
        v=["rock","scissors","paper"][Math.floor(Math.random()*3)];
      else if(state.mode==="number")v=1+Math.floor(Math.random()*100);
      else if(state.mode==="stopwatch")v=(state.stopwatchSec||5)*1000+Math.floor(Math.random()*2000-1000);
      else if(state.mode==="reaction"||state.mode==="teamReaction")v=350+Math.floor(Math.random()*400);
      else if(state.mode==="tap"||state.mode==="team")v=25+Math.floor(Math.random()*35);
      if(v!==null)handleAction(id,{type:"pick",value:v});
      else if(["dice","teamDice","poker"].indexOf(state.mode)>=0)
        handleAction(id,{type:"pick"});
    });
  }
  if(state&&state.phase==="battle"&&state.mode==="number"){
    if(state.numberTarget===null){
      var sp=playerById(state.numberSetter);
      if(sp&&sp.isDemo)handleAction(state.numberSetter,
        {type:"setNumberTarget",value:1+Math.floor(Math.random()*100)});
    }
    if(state.numberTarget!==null){
      state.selectedIds.forEach(function(id){
        var pp=playerById(id);
        if(pp&&pp.isDemo&&state.picks[id]===undefined)
          handleAction(id,{type:"pick",value:1+Math.floor(Math.random()*100)});
      });
    }
  }
  if(state&&state.phase==="battle"&&state.bettorId&&!state.betChoice){
    var bp=playerById(state.bettorId);
    if(bp&&bp.isDemo)handleAction(state.bettorId,{type:"betTeam",value:Math.random()<0.5?"red":"blue"});
  }
  if(role!=="host"||!state)return;
  var demos=state.players.filter(function(p){return p.isDemo;});
  demos.forEach(function(p,i){
    setTimeout(function(){
      if(!state)return;
      if(state.phase==="battle"&&state.selectedIds.indexOf(p.id)>=0&&state.picks[p.id]===undefined){
        if(state.mode==="rps"||state.mode==="teamRps")handleAction(p.id,{type:"pick",value:["rock","scissors","paper"][Math.floor(Math.random()*3)]});
        else if(state.mode==="reaction"||state.mode==="teamReaction")handleAction(p.id,{type:"pick",value:230+Math.floor(Math.random()*450)});
        else if(state.mode==="team")handleAction(p.id,{type:"pick",value:34+Math.floor(Math.random()*46)});
        else if(state.mode!=="physical")handleAction(p.id,{type:"pick"});
      }else if(state.phase==="choose"&&state.losers.indexOf(p.id)>=0&&!state.choices[p.id]){
        handleAction(p.id,{type:"choose",value:Math.random()<0.5?"truth":"dare"});
      }else if(state.phase==="pickQuestion"&&state.pickQueue.length){
        var target=state.pickQueue[0];
        if(eligiblePickers(target).indexOf(p.id)>=0){
          var ch=state.choices[target],bank=bankOf(ch.type);
          var cap=1+Math.floor(Math.random()*3);
          var opts=questionPool(ch.type).filter(function(ix){
            return bank[ix][1]<=cap&&usedOf(ch.type).indexOf(ix)<0;
          });
          if(opts.length){
            handleAction(p.id,{type:"pickQuestion",target:target,level:cap,
              index:opts[Math.floor(Math.random()*opts.length)]});
          }
        }
      }else if(state.phase==="password"&&pwCurrentId()===p.id){
        var pw=state.pw,mid=Math.floor((pw.low+pw.high)/2);
        if(mid<=pw.low)mid=pw.low+1;
        handleAction(p.id,{type:"pwGuess",value:mid});
      }else if(state.phase==="undercover"&&state.uc){
        var uc=state.uc;
        if(uc.stage==="describe"&&ucCurrentDescId()===p.id){
          var hints=["這個東西我滿喜歡的","平常蠻常接觸到的","有點甜甜的感覺",
            "跟朋友一起的時候會想到它","算是日常生活中常見的","我覺得它蠻受歡迎的"];
          handleAction(p.id,{type:"ucDescribe",
            text:hints[Math.floor(Math.random()*hints.length)]});
        }else if(uc.stage==="vote"&&uc.alive.indexOf(p.id)>=0&&!uc.votes[p.id]){
          var opts=uc.alive.filter(function(id){
            return id!==p.id&&(!uc.candidates||uc.candidates.indexOf(id)>=0);
          });
          if(opts.length)handleAction(p.id,{type:"ucVote",
            target:opts[Math.floor(Math.random()*opts.length)]});
        }
      }else if((state.phase==="quiz"||state.phase==="either")
          &&((state.quiz&&state.quiz.stage==="submit")
             ||(state.either&&state.either.stage==="submit"))
          &&state.selectedIds.indexOf(p.id)>=0
          &&hostCustomQs.every(function(x){return x.pid!==p.id;})){
        if(state.phase==="quiz"){
          handleAction(p.id,{type:"submitCustomQ",
            q:p.name+" 的示範題：台灣最高的山是哪一座？",
            answer:"玉山",wrong1:"雪山",wrong2:"阿里山"});
        }else{
          var pairs=[["早起","熬夜"],["貓派","狗派"],["山","海"],["甜的","鹹的"],["火鍋","燒烤"]];
          var pr=pairs[i%pairs.length];
          handleAction(p.id,{type:"submitCustomQ",a:pr[0],b:pr[1]});
        }
      }else if(state.phase==="either"&&state.either&&state.either.stage==="vote"
          &&state.selectedIds.indexOf(p.id)>=0&&!hostEitherVotes[p.id]){
        handleAction(p.id,{type:"eitherVote",value:Math.random()<0.5?"a":"b"});
      }else if(state.phase==="describe"&&state.desc&&!state.desc.solvedBy&&!state.desc.revealed
          &&state.desc.describerId!==p.id&&state.selectedIds.indexOf(p.id)>=0){
        if(Math.random()<0.35)handleAction(p.id,{type:"descGuess",text:hostDescWord});
        else handleAction(p.id,{type:"descGuess",
          text:DESCRIBE_WORDS[Math.floor(Math.random()*DESCRIBE_WORDS.length)]});
      }else if(state.phase==="king"&&state.king&&!state.king.command
          &&state.king.kingId===p.id){
        handleAction(p.id,{type:"kingCommand",
          targetNum:1+Math.floor(Math.random()*state.king.maxNum),
          text:"喝酒！",drinks:1+Math.floor(Math.random()*2)});
      }else if(state.phase==="seven"&&state.seven&&sevenCurrentId()===p.id){
        var need=isSevenNum(state.seven.n,state.seven.base);
        var act=Math.random()<0.12?(need?"say":"clap"):(need?"clap":"say");
        handleAction(p.id,{type:"sevenAct",value:act});
      }else if(state.phase==="idiom"&&state.idiom&&idiomCurrentId()===p.id){
        handleAction(p.id,{type:"idiomAct",value:"pass"});
      }else if(state.phase==="quiz"&&state.quiz&&state.quiz.stage==="answer"
          &&state.selectedIds.indexOf(p.id)>=0&&state.quiz.authorId!==p.id
          &&state.quiz.answers[p.id]===undefined){
        handleAction(p.id,{type:"quizAnswer",value:Math.floor(Math.random()*state.quiz.opts.length)});
      }else if(state.phase==="draw"&&state.draw&&!state.draw.solvedBy&&!state.draw.revealed
          &&state.draw.drawerId!==p.id&&state.selectedIds.indexOf(p.id)>=0){
        if(Math.random()<0.3)handleAction(p.id,{type:"drawGuess",text:hostDrawWord});
        else handleAction(p.id,{type:"drawGuess",
          text:DESCRIBE_WORDS[Math.floor(Math.random()*DESCRIBE_WORDS.length)]});
      }else if(state.phase==="avg"&&state.avg&&state.avg.stage==="pick"
          &&state.avg.alive.indexOf(p.id)>=0&&hostAvgPicks[p.id]===undefined){
        handleAction(p.id,{type:"avgPick",value:20+Math.floor(Math.random()*60)});
      }else if(state.phase==="liar"&&state.liar&&state.liar.stage==="bid"
          &&liarCurrentId()===p.id){
        var li=state.liar;
        if(li.bid&&(li.bid.qty>=liarTotalDice()*0.6||Math.random()<0.3)){
          handleAction(p.id,{type:"liarChallenge"});
        }else{
          var myDice=hostLiarDice[p.id]||[];
          var face=myDice.length?myDice[0]:2;
          var qty=li.bid?li.bid.qty+(face>li.bid.face?0:1):Math.max(1,Math.floor(liarTotalDice()/3));
          if(qty>liarTotalDice())handleAction(p.id,{type:"liarChallenge"});
          else handleAction(p.id,{type:"liarBid",qty:qty,face:face});
        }
      }else if(state.phase==="diceBomb"&&state.diceBomb&&state.diceBomb.stage==="play"
          &&diceBombCurrentId()===p.id){
        handleAction(p.id,{type:"bombCount",value:1+Math.floor(Math.random()*3)});
      }else if(state.phase==="pokerBomb"&&state.pokerBomb&&state.pokerBomb.stage==="play"
          &&pokerBombCurrentId()===p.id){
        /* 隨機喊，不看自己的牌面作弊 */
        handleAction(p.id,{type:"pokerCount",value:1+Math.floor(Math.random()*3)});
      }else if(state.phase==="oldMaid"&&state.oldMaid&&state.oldMaid.stage==="play"
          &&oldMaidCurrentId()===p.id){
        var omTarget=oldMaidTargetId(p.id);
        var omCount=omTarget?(hostOldMaidHands[omTarget]||[]).length:0;
        if(omCount)handleAction(p.id,{type:"oldMaidDraw",
          index:Math.floor(Math.random()*omCount)});
      }else if(state.phase==="heart"&&state.heart&&state.heart.stage==="play"
          &&heartCurrentId()===p.id){
        handleAction(p.id,{type:"heartFlip"});
      }else if(state.phase==="heart"&&state.heart&&state.heart.stage==="slap"
          &&state.heart.out.indexOf(p.id)<0
          &&state.heart.slaps.indexOf(p.id)<0){
        /* 示範玩家拍牌反應時間隨機，不會永遠最快 */
        var slapKey=state.heart.slapSeq+":"+p.id;
        if(!hostHeartDemoSlap[slapKey]){
          hostHeartDemoSlap[slapKey]=true;
          setTimeout(function(){
            if(state&&state.phase==="heart"&&state.heart
               &&state.heart.stage==="slap"
               &&state.heart.slaps.indexOf(p.id)<0)
              handleAction(p.id,{type:"heartSlap"});
          },350+Math.floor(Math.random()*1400));
        }
      }else if(state.phase==="card"&&state.cards[p.id]&&!state.cards[p.id].resolved){
        handleAction(p.id,{type:"resolve",how:Math.random()<0.75?"done":"drink"});
      }
    },900+i*650);
  });
}

/* ============ 畫面 ============ */
function wheelPlayers(){
  /* 命運淘汰賽：被淘汰的人從轉盤剔除，只剩存活者 */
  if(state.phase==="elim"&&state.elim){
    return state.elim.alive.map(function(id){return playerById(id);}).filter(Boolean);
  }
  return activePlayers();
}
function buildWheel(){
  var act=wheelPlayers();
  var sig=act.map(function(p){return p.id+p.name+(p.avatar?"A":p.emoji)+p.color;}).join("|");
  var g=$("wheelG");
  if(sig!==wheelSig){
    wheelSig=sig;
    var n=Math.max(act.length,1),seg=360/n,html="";
    function pt(deg,r){var a=(deg-90)*Math.PI/180;return [200+r*Math.cos(a),200+r*Math.sin(a)];}
    if(n===1){
      html+='<circle cx="200" cy="200" r="196" fill="'+safeColor(act[0].color)+'"/>';
    }else{
      act.forEach(function(p,i){
        var a0=i*seg,a1=(i+1)*seg,p0=pt(a0,196),p1=pt(a1,196);
        html+='<path d="M200 200 L'+p0[0].toFixed(1)+' '+p0[1].toFixed(1)+' A196 196 0 0 1 '+p1[0].toFixed(1)+' '+p1[1].toFixed(1)+' Z" fill="'+safeColor(p.color)+'" stroke="#fdf6e3" stroke-width="3"/>';
      });
    }
    act.forEach(function(p,i){
      var mid=i*seg+seg/2,ap=pt(mid,148),tp=pt(mid,102);
      var avaR=n>8?20:26,av=safeAvatar(p.avatar);
      if(av){
        html+='<clipPath id="clip'+i+'"><circle cx="'+ap[0].toFixed(1)+'" cy="'+ap[1].toFixed(1)+'" r="'+avaR+'"/></clipPath>'
          +'<image href='+av+' x="'+(ap[0]-avaR).toFixed(1)+'" y="'+(ap[1]-avaR).toFixed(1)+'" width="'+avaR*2+'" height="'+avaR*2+'" clip-path="url(#clip'+i+')" preserveAspectRatio="xMidYMid slice"/>'
          +'<circle cx="'+ap[0].toFixed(1)+'" cy="'+ap[1].toFixed(1)+'" r="'+avaR+'" fill="none" stroke="#fff" stroke-width="3"/>';
      }else{
        html+='<circle cx="'+ap[0].toFixed(1)+'" cy="'+ap[1].toFixed(1)+'" r="'+avaR+'" fill="rgba(255,255,255,.92)"/>'
          +'<text x="'+ap[0].toFixed(1)+'" y="'+(ap[1]+avaR*0.38).toFixed(1)+'" text-anchor="middle" font-size="'+(avaR*1.15)+'">'+esc(p.emoji||"🎉")+'</text>';
      }
      var fs=n>8?15:19;
      html+='<text x="'+tp[0].toFixed(1)+'" y="'+tp[1].toFixed(1)+'" text-anchor="middle" dominant-baseline="middle" fill="#fff" font-weight="900" font-size="'+fs+'" style="paint-order:stroke;stroke:rgba(0,0,0,.45);stroke-width:4px" transform="rotate('+mid+' '+tp[0].toFixed(1)+' '+tp[1].toFixed(1)+')">'+esc(p.name)+'</text>';
    });
    g.innerHTML=html;
  }
  /* 多人決勝：每個被選中的人都有一個指針停在他的格子上 */
  var ep=$("extraPointers");
  if(ep){
    if(state.selectedIds.length>1&&(state.phase==="spinning"||state.phase==="pickSpin")){
      var segA=360/Math.max(act.length,1);
      ep.innerHTML=state.selectedIds.map(function(id){
        var idx=act.findIndex(function(p){return p.id===id;});
        if(idx<0)return "";
        var ang=(idx*segA+segA/2+state.spinRotation)%360;
        var rad=ang*Math.PI/180;
        var x=50+50*Math.sin(rad),y=50-50*Math.cos(rad);
        return '<div class="pointer-extra" style="left:'+x.toFixed(2)+'%;top:'+y.toFixed(2)
          +'%;transform:translate(-50%,-35%) rotate('+ang.toFixed(1)+'deg);"></div>';
      }).join("");
      $("mainPointer").style.display="none";
    }else{
      ep.innerHTML="";
      $("mainPointer").style.display="";
    }
  }
  if(state.spinNonce!==lastSpinNonce){
    lastSpinNonce=state.spinNonce;
    g.classList.add("spinning");
    requestAnimationFrame(function(){g.style.transform="rotate("+state.spinRotation+"deg)";});
  }else if(!g.style.transform){
    g.style.transform="rotate("+state.spinRotation+"deg)";
  }
}
function render(){
  document.body.classList.toggle("at-home",!state&&role!=="spectator");
  if(!state)return;
  sfxOnRender();
  if(role==="spectator"){miniFabSync(false);renderTv();return;}
  miniFabSync(["lobby","card","battleResult","partyResult"].indexOf(state.phase)>=0);
  miniCastSync();
  scheduleSnapshot();
  $("roomCodeText").textContent=state.roomCode;
  $("roomCodeBox").firstChild.textContent=demoMode?"試玩模式 ":"房間碼 ";
  $("copyCodeBtn").style.display=demoMode?"none":"";
  $("shareBtn").style.display=demoMode?"none":"";
  $("qrBtn").style.display=demoMode?"none":"";
  $("tvLinkBtn").style.display=demoMode?"none":"";
  $("statusLine").innerHTML="<b>第 "+state.round+" 輪</b> · "+esc(state.message||"");
  var showWheel=["lobby","spinning","pickSpin","elim"].indexOf(state.phase)>=0;
  $("wheelCol").style.display=showWheel?"":"none";
  $("gameLayout").classList.toggle("no-wheel",!showWheel);
  var asModal=["lobby","spinning","pickSpin","elim"].indexOf(state.phase)<0;
  var wasModal=$("controlPanel").classList.contains("as-modal");
  $("controlPanel").classList.toggle("as-modal",asModal);
  $("controlPanel").setAttribute("aria-modal",asModal?"true":"false");
  $("modalBackdrop").classList.toggle("show",asModal);
  if(asModal&&!wasModal){
    setTimeout(function(){
      var f=$("controlPanel").querySelector("button:not([disabled]),input");
      if(f&&document.activeElement&&document.activeElement.tagName!=="INPUT")f.focus();
    },60);
  }
  if(showWheel)buildWheel();
  var showSel=["pickSpin","battle","battleResult","choose","pickQuestion","card","password","undercover","either","describe","king","seven","idiom","quiz","draw","elim","avg","liar","diceBomb","pokerBomb","oldMaid","heart","partyResult"].indexOf(state.phase)>=0;
  $("selectedChips").innerHTML=showSel?state.selectedIds.map(function(id){
    var p=playerById(id);if(!p)return"";
    var team=isTeamMode(state.mode)&&state.teams[id]
      ?' <span class="team-tag '+state.teams[id]+'">'+(state.teams[id]==="red"?"紅隊":"藍隊")+"</span>":"";
    return '<span class="chip">'+avatarHtml(p,"ava-sm")+esc(p.name)+team+'</span>';
  }).join(""):"";
  /* 玩家列表＋罰酒排行榜 合併表格：罰酒多排前面 */
  var sorted=state.players.slice().sort(function(a,b){
    return b.drinks-a.drinks||(b.points||0)-(a.points||0);
  });
  $("playerTableBody").innerHTML=sorted.map(function(p,i){
    var picked=showSel&&state.selectedIds.indexOf(p.id)>=0;
    var tag=p.isHost?"👑 主持人":p.isDemo?"示範":p.online?"玩家":"離線";
    if(picked)tag+="·出戰中";
    if((p.streak||0)>=2)tag+='·<span class="streak">🔥連敗'+p.streak+"</span>";
    return '<tr class="'+(p.id===myId?"me":"")+(picked?" picked":"")+(p.online?"":" off")+'">'
      +'<td class="rank">'+(i===0&&p.drinks>0?"👑":(i+1))+"</td>"
      +'<td><div class="p-cell">'+avatarHtml(p,"pava")
      +'<div class="p-meta"><div class="p-name">'+esc(p.name)+(p.id===myId?"（你）":"")+"</div>"
      +'<div class="p-tag">'+tag+"</div></div></div></td>"
      +'<td class="num drinks">'+p.drinks+" 🍺</td>"
      +'<td class="num points">'+(p.points||0)+" ⭐</td>"
      +"<td>"+(role==="host"&&state.phase==="lobby"&&!p.isHost
        ?'<button class="kick" data-kick="'+p.id+'" aria-label="移除 '+esc(p.name)+'">✕</button>':"")
      +"</td></tr>";
  }).join("");
  document.querySelectorAll("[data-kick]").forEach(function(b){
    b.onclick=function(){hostKick(b.getAttribute("data-kick"));};
  });
  /* 被選中／當輸家／要出題時震一下手機 */
  var vibeKey=state.phase+"-"+state.round+"-"+state.battleRound+"-"+(state.pickQueue[0]||"");
  if(vibeKey!==lastVibeKey){
    lastVibeKey=vibeKey;
    var shouldVibe=(state.phase==="battle"&&state.selectedIds.indexOf(myId)>=0)
      ||(state.phase==="choose"&&state.losers.indexOf(myId)>=0)
      ||(state.phase==="pickQuestion"&&state.pickQueue.length
         &&eligiblePickers(state.pickQueue[0]).indexOf(myId)>=0);
    if(shouldVibe&&navigator.vibrate)navigator.vibrate([120,60,120]);
  }
  renderPanel();
}
function cardLabel(c){
  var rank=c.rank===14?"A":c.rank===13?"K":c.rank===12?"Q":c.rank===11?"J":String(c.rank);
  return rank+SUITS[c.suit];
}
function pickResultHtml(id,reveal){
  var pick=state.picks[id];
  if(id===state.bettorId)return '<span class="wait">🎲 下注'
    +(state.betChoice==="red"?"🔴 紅隊":state.betChoice==="blue"?"🔵 藍隊":"中…")+"</span>";
  if(pick===undefined)return '<span class="wait">還沒出招…</span>';
  if(!reveal)return '<span class="wait">已出招 🔒</span>';
  if(state.mode==="rps"||state.mode==="teamRps")return RPS[pick].hand+" "+RPS[pick].label;
  if(state.mode==="color"){
    var c=COLOR_CARDS.filter(function(x){return x.key===pick;})[0];
    return '<span style="display:inline-block;width:22px;height:22px;border-radius:var(--radius-sm);background:'+c.bg+';border:2px solid #fff;vertical-align:-5px"></span> '+c.label;
  }
  if(state.mode==="dice"||state.mode==="teamDice")return diceHTML(pick,"die-sm")+" "+pick+" 點";
  if(state.mode==="poker"){
    var red=pick.suit===1||pick.suit===2;
    return '<span style="color:'+(red?"#ff8fa3":"#fdf6e3")+'">🃏 '+cardLabel(pick)+"</span>";
  }
  if(state.mode==="reaction"||state.mode==="teamReaction")return pick>=9999?"💥 搶跑":"⚡ "+pick+" ms";
  if(state.mode==="team"||state.mode==="tap")return "👆 "+pick+" 下";
  if(state.mode==="number")return "🔢 "+pick+"（差 "+Math.abs(pick-(state.numberTarget||0))+"）";
  if(state.mode==="stopwatch")return "⏱️ "+(pick/1000).toFixed(2)+" 秒（差 "
    +(Math.abs(pick-(state.stopwatchSec||5)*1000)/1000).toFixed(2)+"）";
  return "";
}
function submitStatusHtml(obj){
  var counts=obj.submitCounts||{};
  var rows=state.selectedIds.map(function(id){
    var p=playerById(id),n=counts[id]||0;
    var last=obj.lastSubmit&&obj.lastSubmit.pid===id;
    return '<span class="submit-chip'+(last?" last":"")+'">'
      +esc(p?p.name:"")+(id===myId?"（你）":"")+" "+n+" 題"
      +(last?" ✨剛上傳":"")+"</span>";
  }).join("");
  return '<div class="submit-status">'+rows+"</div>";
}
function battleRows(reveal){
  var rowIds=state.selectedIds.slice();
  rowIds.sort(function(a,b){
    var ta=isTeamMode(state.mode)?(state.teams[a]==="red"?0:state.teams[a]==="blue"?1:2):0;
    var tb=isTeamMode(state.mode)?(state.teams[b]==="red"?0:state.teams[b]==="blue"?1:2):0;
    if(ta!==tb)return ta-tb;
    if(reveal){
      var la=state.losers.indexOf(a)>=0?1:0,lb=state.losers.indexOf(b)>=0?1:0;
      if(la!==lb)return la-lb;
      var pa=state.picks[a],pb=state.picks[b];
      if(typeof pa==="number"&&typeof pb==="number"){
        if(state.mode==="reaction"||state.mode==="teamReaction")return pa-pb;
        if(state.mode==="stopwatch")
          return Math.abs(pa-(state.stopwatchSec||5)*1000)-Math.abs(pb-(state.stopwatchSec||5)*1000);
        return pb-pa;
      }
    }
    return 0;
  });
  return '<div class="battle-list">'+rowIds.map(function(id){
    var p=playerById(id);
    var loser=state.phase==="battleResult"&&state.losers.indexOf(id)>=0;
    var team=isTeamMode(state.mode)&&state.teams[id]
      ?' <span class="team-tag '+state.teams[id]+'">'+(state.teams[id]==="red"?"紅隊":"藍隊")+"</span>":"";
    var res=state.mode==="physical"
      ?(loser?"輸家":state.phase==="battleResult"?"✅ 過關":'<span class="wait">現場對決中…</span>')
      :pickResultHtml(id,reveal);
    return '<div class="battle-row'+(loser?" loser":"")+'">'+avatarHtml(p,"ava-sm")
      +'<span class="grow">'+esc(p.name)+(id===myId?"（你）":"")+team+"</span>"
      +'<span class="res">'+res+"</span></div>";
  }).join("")+"</div>";
}
function eventBanner(){
  return state.event?'<div class="event-banner">'+esc(state.event.text)+"</div>":"";
}

function settingsSummary(){
  var g=GAME_TYPES[state.gameType]||GAME_TYPES.td;
  var penalty=state.penaltyTd?"輸家玩真心話大冒險 😈":"輸家只喝酒 🍺";
  if(state.gameType==="td"){
    var count=state.pickCount==="all"?"全部人"
      :state.pickCount==="custom"?"自定義 "+state.customCount+" 人"
      :"轉 "+state.pickCount+" 人";
    return "🎭 真心話大冒險 · "+count+" · "
      +(state.questionMode==="picker"?"上一輪輸家出題、決定尺度 😈":"隨機抽題 🎲");
  }
  return g.emoji+" "+g.label+" · "+g.desc+" · "+penalty;
}
/* 手機鍵盤：用 visualViewport 調整 modal 位置/高度，輸入框不被推走 */
(function(){
  function fitViewport(){
    var vv=window.visualViewport;
    var h=vv?vv.height:window.innerHeight;
    var top=vv?vv.offsetTop:0;
    document.documentElement.style.setProperty("--vvh",h+"px");
    document.documentElement.style.setProperty("--vvtop",top+"px");
    document.body.classList.toggle("kb-open",h<window.innerHeight*0.82);
  }
  if(window.visualViewport){
    window.visualViewport.addEventListener("resize",fitViewport);
    window.visualViewport.addEventListener("scroll",fitViewport);
  }
  window.addEventListener("resize",fitViewport);
  fitViewport();
  document.addEventListener("focusin",function(e){
    if(e.target&&e.target.tagName==="INPUT"){
      setTimeout(function(){
        try{e.target.scrollIntoView({block:"center",behavior:"smooth"});}catch(err){}
      },300);
    }
  });
})();
/* 倒數每 0.5 秒只更新文字節點，不整頁重繪 */
setInterval(function(){
  document.querySelectorAll(".countdown").forEach(function(el){
    var ends=parseInt(el.getAttribute("data-ends-at"),10);
    if(!isNaN(ends))
      el.textContent=Math.max(0,Math.ceil((ends-(Date.now()+clockOffset))/1000));
  });
},500);
var imeComposing=false,pendingPanelRender=false,lastPanelPhase="";
var inputDrafts={};
document.addEventListener("input",function(e){
  if(e.target&&e.target.tagName==="INPUT"&&e.target.id)
    inputDrafts[e.target.id]=e.target.value;
});
document.addEventListener("compositionstart",function(){imeComposing=true;});
document.addEventListener("compositionend",function(){
  imeComposing=false;
  if(pendingPanelRender){pendingPanelRender=false;setTimeout(renderPanel,50);}
});
document.addEventListener("focusout",function(e){
  if(e.target&&e.target.tagName==="INPUT"&&pendingPanelRender){
    pendingPanelRender=false;setTimeout(renderPanel,80);
  }
});
function renderPanel(){
  var el=$("controlPanel");
  /* 打字中（注音組字/輸入框有焦點）不重建面板，避免輸入被打斷跳掉；
     階段改變時才強制重繪，並保留輸入值 */
  var active=document.activeElement;
  var typing=active&&active.tagName==="INPUT"&&el.contains(active)
    &&(imeComposing||active.value);
  var panelKey=state?state.phase+"|"+((state.quiz&&state.quiz.stage)||"")
    +"|"+((state.either&&state.either.stage)||"")
    +"|"+((state.avg&&state.avg.stage)||"")
    +"|"+((state.draw&&(state.draw.solvedBy||state.draw.revealed))||"")
    +"|"+((state.desc&&(state.desc.solvedBy||state.desc.revealed))||"")
    +"|"+((state.uc&&state.uc.stage)||"")
    +"|"+((state.idiom&&state.idiom.turn)||"")
    +"|"+((state.seven&&state.seven.turn)||""):"";
  if(typing&&panelKey===lastPanelPhase){
    pendingPanelRender=true;return;
  }
  clearTimeout(reactionTimer);clearInterval(tapInterval);
  var savedInputs=Object.assign({},inputDrafts);
  el.querySelectorAll("input[id]").forEach(function(inp){
    if(inp.value)savedInputs[inp.id]=inp.value;
  });
  var html="";
  var keepScroll=el.classList.contains("as-modal")?el.scrollTop:0;
  var isHost=role==="host";
  if(state.phase==="lobby"){
    if(isHost){
      var actN=activePlayers().length;
      html+='<h2>🎡 主持人控制台</h2><p class="hint">目前 '+actN+' 人在房間裡。'
        +(state.spectatorCount?'📺 '+state.spectatorCount+' 台電視觀戰中（唯讀，不佔名額）。':'')+'朋友還沒進來就把房間碼給他們；人齊了選遊戲開始。每輪結算後由主持人按下一步繼續，按結束遊戲才回大廳。</p>'
        +'<label class="lab" style="margin-top:14px;">選遊戲</label>';
      var gg=GAME_TYPES[hostGameType],need=GAME_MIN[hostGameType]||2;
      GAME_GROUPS.forEach(function(gr){
        html+='<div class="mode-group">'+gr.label+'</div><div class="mode-grid">'
          +gr.keys.map(function(k){
              var g=GAME_TYPES[k];
              return '<button data-gametype="'+k+'" class="'+(hostGameType===k?"sel":"")+'">'
                +g.emoji+" "+g.label+"<small>"+g.desc+"</small></button>";
            }).join("")+"</div>";
      });
      if(hostGameType==="stopwatch"){
        html+='<label class="lab">目標秒數</label><div class="seg seg-5">'
          +[3,5,7,10,15].map(function(n){
              return '<button data-stopwatchsec="'+n+'" class="'+(hostStopwatchSec===n?"sel":"")+'">'+n+" 秒</button>";
            }).join("")+"</div>";
      }
      if(hostGameType==="seven"){
        html+='<label class="lab" style="margin-top:14px;">自訂倍率（逢幾過？）</label><div class="seg seg-4">'
          +[2,3,4,5,6,7,8,9].map(function(n){
              return '<button data-sevenbase="'+n+'" class="'+(hostSevenBase===n?"sel":"")+'">逢'+n+"過</button>";
            }).join("")+"</div>"
          +'<p class="hint">碰到 '+hostSevenBase+" 的倍數或含數字 "+hostSevenBase+" 時要敲桌子，不能唸出來。（1 已排除，不然每號都要敲）</p>";
      }
      if(hostGameType==="liar"){
        html+='<label class="lab" style="margin-top:14px;">每人幾顆骰子？</label><div class="seg seg-3">'
          +[3,4,5,6,7,8].map(function(n){
              return '<button data-liardice="'+n+'" class="'+(hostLiarDicePer===n?"sel":"")+'">'+n+" 顆</button>";
            }).join("")+"</div>"
          +'<label class="lab" style="margin-top:12px;">1 是不是萬用牌？</label><div class="seg seg-2">'
          +'<button data-liarwild="1" class="'+(hostLiarWild?"sel":"")+'">🃏 1 是萬用牌</button>'
          +'<button data-liarwild="0" class="'+(!hostLiarWild?"sel":"")+'">1 不是萬用牌</button></div>'
          +'<p class="hint">骰子數量整場固定，不會減少。'
          +(hostLiarWild?"1 可以當任何點數（喊 1 時只算 1）":"1 就是 1，不當其他點數")
          +"，任何人隨時可以開牌。</p>";
      }
      if(hostGameType==="diceBomb"){
        var partNb=hostPartCount==="all"?actN:Math.max(need,Math.min(hostPartCount,actN));
        var range=bombDiceRange(partNb),curDice=clampBombDice(partNb);
        html+='<label class="lab" style="margin-top:14px;">🎲 骰子數量（參加 '+partNb+' 人，可選 '+range.min+' ~ '+range.max+' 顆）</label>'
          +'<div class="stepper"><button class="bombDiceMinus" aria-label="減少骰子">−</button>'
          +'<span class="n">'+curDice+' 顆</span>'
          +'<button class="bombDicePlus" aria-label="增加骰子">＋</button></div>'
          +'<p class="hint">開局擲 '+curDice+' 顆骰子，總點數就是炸彈數字（約 '+(curDice)+' ~ '+(curDice*6)+' 點）；'
          +'輪流喊 +1~3，喊到或超過總點數的人輸，下一局由輸家擲骰子。</p>';
      }
      if(hostGameType==="pokerBomb"){
        html+='<p class="hint" style="margin-top:14px;">🃏 每人抽 1 張牌（A=1 … K=13），自己的牌自己看不到、其他人看得到。'
          +'從主持人開始輪流喊 +1~3，喊中自己牌面點數的人輸；喊超過 13 重新從 1 開始（跳過自己點數的人下一圈還有機會中獎）。'
          +'下一局由輸家先喊，只有輸家重新抽牌，其他人維持手上的牌。</p>';
      }
      if(hostGameType==="oldMaid"){
        html+='<p class="hint" style="margin-top:14px;">🃏 一副牌加 1 張鬼牌發給大家，開局自動丟掉同點數成對的牌。'
          +'輪流從下家手牌盲抽一張（點牌背位置），抽到能配對就丟掉；先出完手牌的人安全，'
          +'最後手上剩鬼牌的人輸（罰酒 2）。手牌只有自己看得到。</p>';
      }
      if(hostGameType==="heart"){
        html+='<p class="hint" style="margin-top:14px;">❤️ 一副牌平均分給大家（牌堆朝下），輪流翻牌到中央並依序喊 1、2、…、13 循環。'
          +'翻到的牌跟喊的數字相同時全員搶拍「拍牌」，最慢的人把中央牌堆全部收回自己牌堆底；'
          +'拍錯時機（數字不同就拍）也罰收中央牌。中央牌被收走後手牌 0 張者安全，'
          +'最後只剩一人有牌，那人輸（罰酒 2）。</p>';
      }
      if(hostGameType==="td"){
        html+='<label class="lab" style="margin-top:14px;">一次轉幾個人？</label><div class="seg seg-5">'
          +[[1,"轉 1 人"],[2,"轉 2 人"],[3,"轉 3 人"],["all","全部人"],["custom","自定義"]].map(function(o){
              return '<button data-count="'+o[0]+'" class="'+(String(hostPickCount)===String(o[0])?"sel":"")+'">'+o[1]+"</button>";
            }).join("")+"</div>";
        if(hostPickCount==="custom"){
          html+='<div class="stepper"><button id="customMinus" aria-label="減少人數">−</button>'
            +'<span class="n">'+hostCustomCount+' 人</span>'
            +'<button id="customPlus" aria-label="增加人數">＋</button></div>'
            +'<p class="hint" style="text-align:center;">目前房間 '+actN+' 人，自定義人數超過就以全部人計算。</p>';
        }
        html+='<p class="hint">被轉盤抽中的人直接選真心話／大冒險（轉多人就多人一起受罰）。</p>';
      }else{
        var partN=hostPartCount==="all"?actN:Math.max(need,Math.min(hostPartCount,actN));
        var desIds=activePlayers().filter(function(p){return hostDesignated[p.id];})
          .map(function(p){return p.id;});
        html+='<label class="lab" style="margin-top:14px;">參加人數（至少 '+need+' 人）</label>'
          +'<div class="stepper"><button id="partMinus" aria-label="減少參加人數">−</button>'
          +'<span class="n">'+(hostPartCount==="all"||partN>=actN?"全部 "+actN+" 人":partN+" 人")+'</span>'
          +'<button id="partPlus" aria-label="增加參加人數">＋</button></div>'
          +'<label class="lab" style="margin-top:10px;">指定必參加（可不選）</label>'
          +'<div class="loser-pick" style="grid-template-columns:1fr 1fr;">'
          +activePlayers().map(function(p){
              var sel=!!hostDesignated[p.id];
              return '<button data-designate="'+p.id+'" class="'+(sel?"sel":"")+'">'
                +avatarHtml(p,"ava-sm")+esc(p.name)+(sel?" ⭐ 必參加":"")+"</button>";
            }).join("")+"</div>"
          +'<p class="hint">'
          +(partN>=actN?"全部玩家一起玩，不用轉盤挑人。"
            :"指定 "+desIds.length+" 人必參加，其餘 "+(partN-desIds.length)
             +" 個名額用轉盤隨機挑選 🎡")
          +(desIds.length>partN?' <b style="color:#ff8fa3">指定人數超過參加人數，請調整！</b>':"")
          +"</p>";
      }
      if(hostGameType==="quiz"||hostGameType==="either"){
        html+='<label class="lab" style="margin-top:14px;">題目來源</label><div class="seg seg-3">'
          +'<button data-qsrc="bank" class="'+(hostCustomQMode==="bank"?"sel":"")+'">📚 題庫</button>'
          +'<button data-qsrc="custom" class="'+(hostCustomQMode==="custom"?"sel":"")+'">✍️ 玩家出題</button>'
          +'<button data-qsrc="mix" class="'+(hostCustomQMode==="mix"?"sel":"")+'">🔀 混合補足</button></div>';
        if(hostCustomQMode!=="bank"){
          html+='<label class="lab" style="margin-top:12px;">題數計算方式</label><div class="seg seg-2">'
            +'<button data-qcountmode="per" class="'+(hostQCountMode==="per"?"sel":"")+'">👥 每人題數</button>'
            +'<button data-qcountmode="total" class="'+(hostQCountMode==="total"?"sel":"")+'">🎯 總題數</button></div>';
          if(hostQCountMode==="per"){
            html+='<label class="lab" style="margin-top:12px;">每人出幾題？</label><div class="seg seg-3">'
              +[1,2,3].map(function(n){
                return '<button data-qper="'+n+'" class="'+(hostQPer===n?"sel":"")+'">每人 '+n+' 題</button>';
              }).join("")+"</div>"
              +'<p class="hint">每位參加玩家各出 '+hostQPer+' 題，總題數＝'+hostQPer+' × 參加人數。'
              +(hostCustomQMode==="mix"?"有人沒出滿時題庫補足。":"有人沒出就以實際投稿數為準。")
              +(hostGameType==="quiz"?"出題者不答自己的題，有人答對出題者 +2 ⭐。":"")+"</p>";
          }else{
            html+='<label class="lab" style="margin-top:12px;">總共幾題？</label><div class="seg seg-4">'
              +[5,10,15,20].map(function(n){
                return '<button data-qcount="'+n+'" class="'+(hostQCount===n?"sel":"")+'">'+n+' 題</button>';
              }).join("")+"</div>"
              +'<p class="hint">每人保底 1 題一定被採用（人數比總題數多時以人數為準），'
              +"其餘名額先搶先贏：投稿快的人可以多出幾題被採用（每人最多投 5 題）。"
              +(hostCustomQMode==="mix"?"投稿不足時題庫補滿。":"投稿不足就以實際投稿數為準。")
              +(hostGameType==="quiz"?"出題者不答自己的題，有人答對出題者 +2 ⭐。":"")+"</p>";
          }
        }
      }
      html+='<label class="lab" style="margin-top:14px;">輸家懲罰</label><div class="seg seg-2">'
        +'<button data-penalty="1" class="'+(hostPenaltyTd?"sel":"")+'">😈 輸家玩真心話大冒險</button>'
        +'<button data-penalty="0" class="'+(!hostPenaltyTd?"sel":"")+'">🍺 只喝酒就好</button></div>'
        +(hostGameType==="td"
          ?'<p class="hint">真心話大冒險本身就是懲罰，此開關套用在其他遊戲。</p>'
          :'<p class="hint">'+(hostPenaltyTd
              ?"每場遊戲最輸的人（多輸家時每個人）除了喝酒，還要選真心話／大冒險。"
              :"輸家只喝酒，不玩真心話大冒險。")+"</p>")
        +((hostPenaltyTd||hostGameType==="td")
          ?'<label class="lab" style="margin-top:12px;">出題方式</label><div class="seg seg-2">'
          +'<button data-qmode="picker" class="'+(hostQuestionMode==="picker"?"sel":"")+'">😈 上一輪輸家出題</button>'
          +'<button data-qmode="random" class="'+(hostQuestionMode==="random"?"sel":"")+'">🎲 隨機抽題</button></div>'
          +'<p class="hint">題目尺度（普通／保護／限制）由出題官決定，輸家只選真心話／大冒險。沒有上一輪輸家時會隨機抽題。</p>'
          :"");
      if(hostGameType==="td"){
        html+='<button class="btn-red big-btn" id="spinBtn">🎡 開始轉盤</button>';
      }else{
        var partN2=hostPartCount==="all"?actN:Math.max(need,Math.min(hostPartCount,actN));
        var desN=activePlayers().filter(function(p){return hostDesignated[p.id];}).length;
        html+='<p class="hint">'+gg.emoji+" "+gg.label+"："+gg.desc
          +"。需要至少 "+need+" 人（目前 "+actN+" 人"
          +(actN<need?"，可以先加示範玩家":"")+")。</p>"
          +'<button class="btn-red big-btn" id="startPartyBtn" '
          +((actN<need||desN>partN2)?"disabled":"")+">"
          +gg.emoji+" 開始"+gg.label+"</button>";
      }
      html+='<div class="host-tools"><button class="btn-ghost addDemoBtn">＋ 加示範玩家</button>'
        +'<button class="btn-ghost cheersBtn">🍺 全員乾杯</button>'
        +'<button class="btn-ghost resetDrinksBtn">記錄歸零</button>'
        +'<button class="btn-ghost" id="lockBtn">'
        +(state.locked?"🔓 解除鎖房":"🔒 鎖定房間")+"</button></div>"
        +(state.locked?'<p class="hint">房間已鎖定：新玩家與新觀戰不能加入（已在觀戰的不受影響），離線的舊玩家仍可用原裝置同名回來認領座位。</p>':"");
    }else{
      html+='<h2>'+themeOf(state.theme||currentTheme).emoji+' 等主持人開始</h2><p class="hint">你已經在房間裡了（目前 '+activePlayers().length+' 人）。遊戲開始時在你的手機上操作。</p>'
        +'<p class="hint" style="margin-top:10px;">本輪設定：<b style="color:var(--gold)">'+esc(settingsSummary())+"</b></p>"
        +(state.spectatorCount?'<p class="hint">📺 '+state.spectatorCount+' 台電視觀戰中</p>':"")
        +'<p class="hint">玩法：主持人選遊戲（真心話大冒險／終極密碼／誰是臥底／二選一／你說我猜／國王遊戲），輸的人罰酒 🍺，贏的人拿 ⭐ 積分。</p>';
      if(state.questionMode==="picker"&&state.prevLosers.length){
        html+='<p class="hint">😈 本輪出題官：'+state.prevLosers.map(function(id){
          var p=playerById(id);return p?esc(p.name):"";}).join("、")+"（上一輪輸家）</p>";
      }
    }
  }else if(state.phase==="spinning"){
    html+='<h2>🎡 轉盤轉動中…</h2><p class="hint">命運的指針會停在誰身上？</p>';
  }else if(state.phase==="pickSpin"&&state.pickSpin){
    var ps=state.pickSpin,psg=GAME_TYPES[ps.gameType];
    var nm=function(ids){return ids.map(function(id){
      var p=playerById(id);return p?esc(p.name):"";}).join("、");};
    html+='<h2>🎡 轉盤挑參加者</h2>'
      +'<p class="hint" style="text-align:center;">'+psg.emoji+" "+psg.label
      +" 參加者挑選中…指針停在誰身上，誰就上場！</p>"
      +(ps.designated.length?'<p class="hint" style="text-align:center;">⭐ 指定必參加：'
        +nm(ps.designated)+"</p>":"")
      +'<p class="hint" style="text-align:center;">🎡 隨機挑 '
      +(ps.chosen?ps.chosen.length:(ps.chosenCount||0))+" 人…</p>";
  }else if(state.phase==="battle"){
    var iAmIn=state.selectedIds.indexOf(myId)>=0,myPick=state.picks[myId];
    var m2=MODES[state.mode];
    html+="<h2>"+m2.emoji+" "+m2.label+"</h2>"+eventBanner()
      +'<p class="hint">'+m2.desc+"。</p>";
    if(state.bettorId&&!state.betChoice){
      var bettorP=playerById(state.bettorId);
      html+='<p class="hint" style="text-align:center;font-size:16px;">🎲 '
        +esc(bettorP?bettorP.name:"")+" 是本局下注者（人數奇數），先選一隊下注，共享勝負！</p>";
      if(myId===state.bettorId){
        html+='<div class="choose-grid">'
          +'<button class="btn-red" data-betteam="red" style="opacity:1;">🔴 下注紅隊</button>'
          +'<button class="btn-green" data-betteam="blue" style="opacity:1;background:linear-gradient(180deg,#4361ee,#243a9e);">🔵 下注藍隊</button></div>';
      }
    }else if(state.bettorId&&state.betChoice){
      var bettorP2=playerById(state.bettorId);
      html+='<p class="hint" style="text-align:center;">🎲 下注者 '
        +esc(bettorP2?bettorP2.name:"")+" 下注"
        +(state.betChoice==="red"?"🔴 紅隊":"🔵 藍隊")+"</p>";
    }
    if(isTeamMode(state.mode)){
      var tc={red:0,blue:0};
      state.selectedIds.forEach(function(id){tc[state.teams[id]]++;});
      var teamNames=function(t){return state.selectedIds.filter(function(id){
          return state.teams[id]===t;})
        .map(function(id){return esc(playerById(id).name);}).join("、");};
      html+='<div class="battle-list">'
        +'<div class="battle-row"><span class="grow"><span class="team-tag red">紅隊</span> '
        +teamNames("red")+'（'+tc.red+' 人）</span></div>'
        +'<div class="battle-row"><span class="grow"><span class="team-tag blue">藍隊</span> '
        +teamNames("blue")+'（'+tc.blue+' 人）</span></div></div>';
    }
    if(state.mode==="rps"||state.mode==="teamRps"){
      if(state.mode==="teamRps"&&state.teamRps){
        var tr2=state.teamRps,pair2=tr2.pairs[tr2.round];
        html+='<p class="hint" style="text-align:center;font-size:16px;">第 '
          +(tr2.round+1)+"/"+tr2.pairs.length+" 局："
          +(pair2?esc(playerById(pair2[0]).name)+" 🔴 vs 🔵 "+esc(playerById(pair2[1]).name):"")
          +"（紅 "+tr2.wins.red+" 勝 vs 藍 "+tr2.wins.blue+" 勝，平手 "+tr2.draws+"）</p>"
          +(tr2.results.length?'<p class="hint" style="text-align:center;">'
            +tr2.results.map(esc).join(" · ")+"</p>":"");
        if(pair2&&pair2.indexOf(myId)<0)
          html+='<p class="hint" style="text-align:center;">這局你觀戰，幫隊友加油 📣</p>';
      }
      if(iAmIn&&(state.mode!=="teamRps"||!state.teamRps
          ||(state.teamRps.pairs[state.teamRps.round]||[]).indexOf(myId)>=0)){
        html+='<div class="rps">'+Object.keys(RPS).map(function(k){
          return '<button data-rps="'+k+'" class="'+(myPick===k?"sel":"")+'"><span class="hand">'+RPS[k].hand+"</span>"+RPS[k].label+"</button>";
        }).join("")+"</div>"
        +(myPick?'<p class="hint" style="text-align:center;">你出了 <b style="color:var(--gold)">'+RPS[myPick].label+"</b>，等其他人…（可以改）</p>":"");
      }else html+='<p class="hint">你這輪沒被選中，看戲就好 🍿</p>';
    }else if(state.mode==="color"){
      var deckInfo=state.colorDeckInfo||[];
      html+='<div class="color-deck">'
        +deckInfo.map(function(info){
            var c=COLOR_CARDS.filter(function(x){return x.key===info.key;})[0];
            var left=state.colorCounts?state.colorCounts[info.key]:info.total;
            return '<span class="color-chip" style="background:'+c.bg+'">'
              +c.label+" "+left+"/"+info.total+"</span>";
          }).join("")
        +'</div><p class="hint" style="text-align:center;">共 '+deckInfo.length
        +" 種顏色、"+deckInfo.reduce(function(a,x){return a+x.total;},0)
        +" 張牌，未抽 "
        +deckInfo.reduce(function(a,x){return a+(state.colorCounts?state.colorCounts[x.key]:0);},0)
        +" 張；人數最少的顏色輸</p>";
      if(iAmIn&&myPick===undefined){
        html+='<div class="colorcard" style="background:repeating-linear-gradient(45deg,#7a4a12 0 14px,#96600f 14px 28px);">🎁</div>'
          +'<button class="btn-gold big-btn draw-btn">抽一張顏色卡</button>';
      }else if(iAmIn){
        var c=COLOR_CARDS.filter(function(x){return x.key===myPick;})[0];
        html+='<div class="colorcard" style="background:'+c.bg+';">🎄</div>'
          +'<p class="hint" style="text-align:center;">你抽到 <b style="color:var(--gold)">'+c.label+"</b>，等其他人抽完揭曉…</p>";
      }else html+='<p class="hint">你這輪沒被選中，看戲就好 🍿</p>';
    }else if(state.mode==="dice"||state.mode==="teamDice"){
      if(iAmIn&&myPick===undefined){
        html+='<div class="big-display">🎲</div>'
          +'<button class="btn-gold big-btn draw-btn">擲骰子</button>';
      }else if(iAmIn){
        html+='<div class="big-display">'+diceHTML(myPick,"die-lg")+"</div>"
          +'<p class="hint" style="text-align:center;">你擲到 <b style="color:var(--gold)">'+myPick+" 點</b>，等其他人擲完揭曉…</p>";
      }else html+='<p class="hint">你這輪沒被選中，看戲就好 🍿</p>';
    }else if(state.mode==="poker"){
      if(iAmIn&&myPick===undefined){
        html+='<div class="playing-card"><div class="pc-rank">?</div><div class="pc-suit">🎄</div></div>'
          +'<button class="btn-gold big-btn draw-btn">抽一張撲克牌</button>';
      }else if(iAmIn){
        var redSuit=myPick.suit===1||myPick.suit===2;
        var rankTxt=myPick.rank===14?"A":myPick.rank===13?"K":myPick.rank===12?"Q":myPick.rank===11?"J":String(myPick.rank);
        html+='<div class="playing-card'+(redSuit?" red-suit":"")+'"><div class="pc-rank">'+rankTxt
          +'</div><div class="pc-suit">'+SUITS[myPick.suit]+"</div></div>"
          +'<p class="hint" style="text-align:center;">你抽到 <b style="color:var(--gold)">'+cardLabel(myPick)+"</b>，等其他人抽完揭曉…</p>";
      }else html+='<p class="hint">你這輪沒被選中，看戲就好 🍿</p>';
    }else if(state.mode==="reaction"||state.mode==="teamReaction"){
      if(iAmIn&&myPick===undefined){
        var key=battleKey();
        if(reactionLocal.key!==key)reactionLocal={key:key,goAt:0};
        /* 主持人看本機綠燈時刻；客人等主持人 broadcast 的 reactionGo 訊號，
           收到訊號才開始計時（綠燈毫秒不進客人 state） */
        var go;
        if(role==="host"){
          if(!reactionLocal.goAt)reactionLocal.goAt=state.reactionGoAt||Date.now()+3000;
          go=Date.now()>=reactionLocal.goAt;
          if(!go){
            reactionTimer=setTimeout(function(){
              if(state&&state.phase==="battle"&&(state.mode==="reaction"||state.mode==="teamReaction"))renderPanel();
            },Math.max(30,reactionLocal.goAt-Date.now()));
          }
        }else{
          go=!!state.reactionGo;
          if(go&&!reactionLocal.goAt)reactionLocal.goAt=Date.now();
        }
        var lights=go?6:(state.reactionLights||0);
        html+='<div class="start-lights">'
          +[1,2,3,4,5].map(function(n){
              return '<span class="start-light'+(go?" green":lights>=n?" red":"")+'"></span>';
            }).join("")+"</div>"
          +'<button class="reaction-pad '+(go?"go":"waiting")+'" id="reactionPad">'
          +(go?"⚡ 按！！！":"🏁 起跑燈亮完熄滅變綠就按<br><small style='font-size:15px;'>搶跑直接輸</small>")+"</button>";
      }else if(iAmIn){
        html+='<div class="big-display">'+(myPick>=9999?"💥":"⚡")+"</div>"
          +'<p class="hint" style="text-align:center;">'
          +(myPick>=9999?"你搶跑了…等其他人按完揭曉":"你的反應速度 <b style='color:var(--gold)'>"+myPick+" ms</b>，等其他人…")
          +"</p>";
      }else html+='<p class="hint">你這輪沒被選中，看戲就好 🍿</p>';
    }else if(state.mode==="physical"){
      var task=state.physicalTask||PHYSICAL_TASKS[0];
      html+='<div class="physical-task"><div class="pt-emoji">'+task.emoji
        +'</div><div class="pt-text">'+esc(task.text)+"</div></div>";
      if(isHost){
        var pk=battleKey();
        if(physicalSel.key!==pk)physicalSel={key:pk,ids:{}};
        html+='<p class="hint">現場對決完，點選輸家（可複選），再按確認：</p><div class="loser-pick">'
          +state.selectedIds.map(function(id){
              var p=playerById(id);
              return '<button data-physical="'+id+'" class="'+(physicalSel.ids[id]?"sel":"")+'">'
                +avatarHtml(p,"ava-sm")+esc(p.name)+(physicalSel.ids[id]?" 💀 輸家":"")+"</button>";
            }).join("")+"</div>"
          +'<button class="btn-red big-btn" id="physicalConfirm">確認輸家</button>'
          +'<div class="host-tools"><button class="btn-ghost" id="newTaskBtn">🔀 換一個實體任務</button></div>';
      }else{
        html+='<p class="hint">'+(iAmIn?"放下手機，現場對決！主持人會判定輸家 🏃":"你這輪沒被選中，幫忙當裁判看戲 🍿")+"</p>";
      }
    }else if(state.mode==="number"){
      var setterP=playerById(state.numberSetter);
      if(state.numberTarget===null&&!state.numberSet){
        if(myId===state.numberSetter){
          html+='<div class="big-display">🔢</div>'
            +'<p class="hint" style="text-align:center;">你是出題者，決定一個 1~100 的秘密數字（其他人看不到）</p>'
            +keypadHtml("num-set-"+state.round,"輸入 1 ~ 100 的秘密數字")
            +'<button class="btn-gold big-btn" id="numberTargetBtn">設定秘密數字</button>';
        }else{
          html+='<div class="big-display">🔢</div><p class="hint" style="text-align:center;">等 '
            +esc(setterP?setterP.name:"出題者")+' 決定秘密數字…</p>';
        }
      }else if(iAmIn&&myPick===undefined){
        html+='<div class="big-display">🔢</div>'
          +'<p class="hint" style="text-align:center;">猜 1~100，差距最遠的人輸！</p>'
          +keypadHtml("num-guess-"+state.round,"輸入 1 ~ 100")
          +'<button class="btn-gold big-btn" id="numberGuessBtn">送出猜測</button>';
      }
    }else if(state.mode==="stopwatch"){
      if(iAmIn&&myPick===undefined){
        var swKey=state.round+"-"+state.selectedIds.join(",");
        if(stopwatchLocal.round!==swKey)stopwatchLocal={round:swKey,startedAt:0,done:0};
        html+='<div class="big-display">⏱️</div>'
          +'<p class="hint" style="text-align:center;">目標 <b style="color:var(--gold)">"+(state.stopwatchSec||5).toFixed(2)+" 秒</b>，按開始後計時器消失，憑感覺按停！</p>'
          +(stopwatchLocal.done
            ?'<button class="reaction-pad pressed" id="stopwatchPad">⏱️ '+(stopwatchLocal.done/1000).toFixed(2)+' 秒<br><small style="font-size:15px;">已記錄，等其他人…</small></button>'
            :stopwatchLocal.startedAt
            ?'<button class="reaction-pad go" id="stopwatchPad">⏱️ 計時中…<br><small style="font-size:15px;">憑感覺停在目標秒數</small></button>'
            :'<button class="reaction-pad waiting" id="stopwatchPad">▶️ 開始</button>');
      }else if(iAmIn){
        html+='<div class="big-display">⏱️</div>'
          +'<p class="hint" style="text-align:center;">你停在 <b style="color:var(--gold)">'
          +(myPick/1000).toFixed(2)+' 秒</b>，等其他人…</p>';
      }else html+='<p class="hint">你這輪沒被選中，看戲就好 🍿</p>';
    }else if(state.mode==="team"||state.mode==="tap"){
      var totals={red:0,blue:0},doneCount={red:0,blue:0},teamCount={red:0,blue:0};
      state.selectedIds.forEach(function(id){
        var t=state.teams[id];teamCount[t]++;
        if(state.picks[id]!==undefined){
          /* 客人 state 他人出招是佔位 true，總數改用主持人給的 teamTotals */
          if(typeof state.picks[id]==="number")totals[t]+=state.picks[id];
          doneCount[t]++;
        }
      });
      if(state.teamTotals)totals=state.teamTotals;
      if(state.mode==="team")html+='<p class="hint" style="text-align:center;font-size:16px;">'
        +'<span class="team-tag red">紅隊</span> '+totals.red+" 下（"+doneCount.red+"/"+teamCount.red+" 人完成）"
        +'　vs　<span class="team-tag blue">藍隊</span> '+totals.blue+" 下（"+doneCount.blue+"/"+teamCount.blue+" 人完成）</p>";
      if(iAmIn&&myPick===undefined){
        var tk=battleKey();
        if(tapLocal.key!==tk)tapLocal={key:tk,count:0,started:false,endsAt:0,submitted:false};
        var myTeam=state.teams[myId];
        if(!tapLocal.started){
          html+=(state.mode==="team"
            ?'<p class="hint" style="text-align:center;">你是 <span class="team-tag '+myTeam+'">'
              +(myTeam==="red"?"紅隊":"藍隊")+"</span>，準備好就開始，10 秒內狂點！</p>"
            :'<p class="hint" style="text-align:center;">準備好就開始，10 秒內狂點，點最少的人輸！</p>')
            +'<button class="tap-pad '+(myTeam==="red"?"red-team":"blue-team")+'" id="tapStart">👆 開始連點<span class="tap-count">10 秒</span></button>';
        }else{
          var remain=Math.max(0,(tapLocal.endsAt-Date.now())/1000);
          html+='<button class="tap-pad '+(myTeam==="red"?"red-team":"blue-team")+'" id="tapPad">'
            +'狂點！！！<span class="tap-count" id="tapCount">'+tapLocal.count+'</span>'
            +'<span id="tapTime">剩下 '+remain.toFixed(1)+" 秒</span></button>";
        }
      }else if(iAmIn){
        html+='<div class="big-display">👆</div>'
          +'<p class="hint" style="text-align:center;">你點了 <b style="color:var(--gold)">'+myPick+" 下</b>，等其他人完成…</p>";
      }else html+='<p class="hint">你這輪沒被選中，幫大家加油 📣</p>';
    }
    html+=battleRows(false);
    if(isHost&&state.mode!=="physical"){
      html+='<button class="btn-ghost" id="forceBtn" style="width:100%;">有人沒出招？強制揭曉</button>';
    }
  }else if(state.phase==="battleResult"){
    html+="<h2>"+(state.tie?"🤝 平手！":"💀 輸家出爐")+"</h2>"+eventBanner()+battleRows(true);
    if(state.mode==="team"&&!state.tie){
      html+='<p class="hint">每位出戰玩家的連點數已加進 ⭐ 積分。</p>';
    }
    if(!state.tie&&!state.penaltyTd){
      html+='<p class="hint">輸家各喝 1 🍺（懲罰開關關閉，只喝酒）。</p>';
    }
    if(isHost){
      if(!state.tie&&state.penaltyTd)
        html+='<div class="host-tools"><button class="btn-ghost continueBtn">⏭️ 跳過懲罰，直接下一輪</button></div>';
    }else html+='<p class="hint">結算中，等主持人按下一步…</p>';
  }

  else if(state.phase==="choose"){
    var iAmLoser=state.losers.indexOf(myId)>=0;
    html+="<h2>😈 輸家選一個</h2>"+eventBanner()
      +'<div class="battle-list">'+state.losers.map(function(id){
        var p=playerById(id),ch=state.choices[id];
        return '<div class="battle-row loser">'+avatarHtml(p,"ava-sm")
          +'<span class="grow">'+esc(p.name)+(id===myId?"（你）":"")+"</span>"
          +'<span class="res" style="font-size:15px;">'
          +(ch?(ch.type==="truth"?"💬 真心話":"🔥 大冒險")
              :'<span class="wait">選擇中…</span>')
          +"</span></div>";
      }).join("")+"</div>";
    if(iAmLoser&&!state.choices[myId]){
      var ck=state.round+"-"+state.spinNonce;
      if(chooseSel.key!==ck)chooseSel={key:ck,type:"truth"};
      html+='<div class="choose-grid">'
        +'<button class="btn-red'+(chooseSel.type==="truth"?" sel":"")+'" data-choosetype="truth">💬 真心話<small>說實話，不然喝</small></button>'
        +'<button class="btn-green'+(chooseSel.type==="dare"?" sel":"")+'" data-choosetype="dare">🔥 大冒險<small>做就對了，不然喝</small></button></div>'
        +'<p class="hint" style="text-align:center;">題目尺度（🟢普通／🟡保護／🔴限制）由出題官決定，你只能選真心話或大冒險 😈</p>'
        +'<button class="btn-gold big-btn" id="confirmChooseBtn">就這個，抽題！</button>';
      if(state.questionMode==="picker"&&eligiblePickers(myId).length){
        html+='<p class="hint" style="text-align:center;margin-top:10px;">😈 提醒你：題目會由上一輪輸家 '
          +eligiblePickers(myId).map(function(id){return esc(playerById(id).name);}).join("、")
          +" 親自幫你挑，尺度也由他決定。</p>";
      }
    }else if(iAmLoser){
      html+='<p class="hint">選好了，等其他輸家…</p>';
    }else{
      html+='<p class="hint">不是你，看戲配酒 🍿🍺</p>';
    }
    if(isHost&&state.losers.some(function(id){return !state.choices[id]&&!playerById(id).isDemo&&id!==myId;})){
      html+='<p class="hint">有人離線沒選？主持人可以幫他隨機選：</p><div class="host-tools">'
        +state.losers.filter(function(id){return !state.choices[id];}).map(function(id){
            return '<button class="btn-ghost" data-hostchoose="'+id+'">幫 '+esc(playerById(id).name)+" 隨機選</button>";
          }).join("")+"</div>";
    }
  }else if(state.phase==="pickQuestion"){
    var myTarget=state.pickQueue.filter(function(id){
      return eligiblePickers(id).indexOf(myId)>=0;})[0];
    var targetId=myTarget||state.pickQueue[0],target=playerById(targetId);
    var tch=state.choices[targetId];
    var pickers=eligiblePickers(targetId);
    var iAmPicker=pickers.indexOf(myId)>=0;
    html+="<h2>😈 上一輪輸家出題</h2>"+eventBanner()
      +'<div class="battle-list"><div class="battle-row loser">'+avatarHtml(target,"ava-sm")
      +'<span class="grow">'+esc(target.name)+(targetId===myId?"（你）":"")+"</span>"
      +'<span class="res" style="font-size:15px;">'+(tch.type==="truth"?"💬 真心話":"🔥 大冒險")
      +"</span></div></div>"
      +'<p class="hint">出題官：'+pickers.map(function(id){
          var p=playerById(id);return esc(p.name)+(p.online?"":"（離線）");}).join("、")
      +(state.pickQueue.length>1?"　·　還有 "+state.pickQueue.length+" 位等出題":"")+"</p>";
    if(iAmPicker){
      var bank=bankOf(tch.type),used=usedOf(tch.type);
      var pk2=state.round+"-"+state.spinNonce+"-"+targetId;
      if(pickLevelSel.key!==pk2){pickLevelSel={key:pk2,level:2};pickCatSel="all";pickSelQ=null;}
      html+='<label class="lab">😈 你決定尺度上限</label><div class="seg seg-3 level-seg">'
        +[1,2,3].map(function(lv){
            return '<button data-picklevel="'+lv+'" class="'+(pickLevelSel.level===lv?"sel":"")+'">'
              +LEVELS[lv].icon+" "+LEVELS[lv].label
              +"<small>"+LEVELS[lv].desc+" · 不敢 "+penaltyFor(lv)+" 🍺</small></button>";
          }).join("")+"</div>"
        +'<p class="hint">挑一題給 <b style="color:var(--gold)">'+esc(target.name)
        +"</b>（只能挑尺度上限以內的題），或在最下面自己寫一題：</p>"
        +'<div class="seg seg-3 cat-seg">'
        +Q_CATS.map(function(c){
            var n=bank.filter(function(q){
              return q[1]<=pickLevelSel.level&&(!q[2]||q[2]===(state.theme||currentTheme))
                &&(c[0]==="all"||questionCat(q)===c[0]);
            }).length;
            return '<button data-pickcat="'+c[0]+'" class="'+(pickCatSel===c[0]?"sel":"")+'">'
              +c[2]+" "+c[1]+" "+n+"</button>";
          }).join("")+"</div>"
        +'<div class="qbank">'
        +bank.map(function(q,ix){
            if(q[1]>pickLevelSel.level)return "";
            if(pickCatSel!=="all"&&questionCat(q)!==pickCatSel)return "";
            if(q[2]&&q[2]!==(state.theme||currentTheme))return "";
            var isUsed=used.indexOf(ix)>=0;
            return '<button data-pickq="'+ix+'" '+(isUsed?"disabled":"")
              +' class="'+(pickSelQ===ix?"sel":"")+'">'
              +LEVELS[q[1]].icon+" "+esc(q[0])
              +(isUsed?' <span class="used-tag">（已用過）</span>':"")+"</button>";
          }).join("")+"</div>"
        +(bank.some(function(q){return q[1]<=pickLevelSel.level
            &&(pickCatSel==="all"||questionCat(q)===pickCatSel)
            &&(!q[2]||q[2]===(state.theme||currentTheme));})
          ?"":'<p class="hint">這個分類在目前尺度下沒有題目，換個分類或拉高尺度上限。</p>')
        +'<button class="btn-gold big-btn" id="pickConfirmBtn" '+(pickSelQ===null?"disabled":"")+">"
        +(pickSelQ===null?"👆 先點選一題":"✅ 確認送出這一題")+"</button>"
        +'<label class="lab">✍️ 或自己出題</label>'
        +'<input type="text" id="customQ" aria-label="自訂題目" maxlength="80" placeholder="寫一題給 '+esc(target.name)+'…" autocomplete="off">'
        +'<button class="btn-red big-btn" id="customQBtn">送出自訂題目</button>';
    }else if(targetId===myId){
      html+='<div class="big-display">😱</div><p class="hint" style="text-align:center;">'
        +pickers.map(function(id){return esc(playerById(id).name);}).join("、")
        +" 正在幫你挑題目…自求多福 🙏</p>";
    }else{
      html+='<p class="hint">等出題官挑題，看戲就好 🍿</p>';
    }
    if(isHost&&!iAmPicker){
      html+='<div class="host-tools"><button class="btn-ghost" id="hostRandomQBtn">出題官不在？主持人隨機抽一題</button></div>';
    }
  }else if(state.phase==="card"){
    html+="<h2>🎁 題目卡</h2>"+eventBanner();
    state.losers.forEach(function(id){
      var p=playerById(id),card=state.cards[id];if(!card)return;
      var mine=id===myId,canAct=mine||isHost;
      html+='<div class="qcard"><div class="qwho">'+avatarHtml(p,"ava-sm")+esc(p.name)+(mine?"（你）":"")
        +" "+levelBadge(card.level)
        +'<span class="qtype '+card.type+'">'+(card.type==="truth"?"💬 真心話":"🔥 大冒險")+"</span></div>"
        +'<div class="qtext">'+esc(card.text)+"</div>"
        +'<div class="qmeta">'
        +(card.custom?"✍️ 自訂題目 · ":"")
        +(card.pickedBy?"😈 由 "+esc(card.pickedBy)+" 出題 · ":"🎲 隨機抽題 · ")
        +"不敢就罰酒 "+card.penalty+" 🍺，完成拿 +"+card.points+" ⭐</div>";
      if(card.resolved){
        html+='<div class="done-tag">'+(card.resolved==="done"?"✅ 完成挑戰（+"+card.points+" ⭐）":"🍺 已罰酒 "+card.penalty+" 🍺")+"</div>";
      }else if(canAct){
        html+='<div class="qbtns"><button class="btn-green" data-resolve="done" data-target="'+id+'">✅ 完成了</button>'
          +'<button class="btn-red" data-resolve="drink" data-target="'+id+'">🍺 不敢，喝 '+card.penalty+" 🍺</button></div>"
          +(mine?'<button class="swap-btn" data-swap="1">🔀 換一題'
              +((card.freeSwap?"（"+esc((state.event&&state.event.swapLabel)||"守護")+"，免費）":"（喝 1 🍺）"))+"</button>":"");
      }else{
        html+='<p class="hint" style="color:#7a5c2e;margin-top:10px;position:relative;">等 '+esc(p.name)+" 完成或罰酒…</p>";
      }
      html+="</div>";
    });
    var allDone=state.losers.every(function(id){return state.cards[id]&&state.cards[id].resolved;});
    if(isHost){
      if(!allDone)html+='<p class="hint" style="text-align:center;">等大家完成挑戰…</p>'
        +'<div class="host-tools"><button class="btn-ghost" id="skipRoundBtn">⏭️ 跳過懲罰，直接下一輪</button></div>';
    }else if(allDone){
      html+='<p class="hint">懲罰完成，等主持人按下一步 🎡</p>';
    }

  }else if(state.phase==="password"&&state.pw){
    var pw=state.pw,turnId=pwCurrentId(),turnP=playerById(turnId);
    html+="<h2>🔢 終極密碼</h2>"
      +'<div class="big-display">'+pw.low+" ~ "+pw.high+"</div>"
      +'<p class="hint" style="text-align:center;">爆炸數字藏在範圍裡，猜中的人喝 2 🍺<br>輪到 <b style="color:var(--gold)">'
      +esc(turnP?turnP.name:"")+(turnId===myId?"（你）":"")+"</b> 猜</p>";
    if(turnId===myId){
      html+=keypadHtml("pw-"+state.round+"-"+pw.history.length,
          "輸入 "+(pw.low+1)+" ~ "+(pw.high-1)+" 之間的數字")
        +'<button class="btn-red big-btn" id="pwGuessBtn">猜！</button>';
    }
    if(pw.history.length){
      html+='<div class="battle-list">'+pw.history.slice().reverse().map(function(h){
        var hp=playerById(h.pid);
        return '<div class="battle-row"><span class="grow">'+esc(hp?hp.name:"")+" 猜 "+h.guess
          +'</span><span class="res" style="font-size:15px;">'
          +(h.result==="boom"?"💥 爆炸":h.result==="low"?"⬆️ 太小":"⬇️ 太大")+"</span></div>";
      }).join("")+"</div>";
    }
  }else if(state.phase==="undercover"&&state.uc){
    var uc=state.uc;
    var myWord=role==="host"?(hostUcWords[myId]||""):myUcWord;
    html+="<h2>🕵️ 誰是臥底</h2>"
      +'<p class="hint">第 '+uc.round+" 輪 · 場上有 "+uc.spyCount
      +" 位臥底。描述你的詞但不能直接說出來，投票抓出詞不一樣的人。</p>";
    if(uc.alive.indexOf(myId)>=0&&myWord){
      html+='<div class="qcard"><div class="qwho">🤫 你的詞（不要給別人看）</div>'
        +'<div class="qtext" style="text-align:center;font-size:30px;">'+esc(myWord)+"</div></div>";
    }
    html+='<div class="battle-list">'+state.selectedIds.map(function(id){
      var p=playerById(id),alive=uc.alive.indexOf(id)>=0;
      var tag=uc.revealed[id]==="spy"?"🕵️ 臥底":uc.revealed[id]==="civ"?"👤 平民":"";
      var desc=uc.descriptions[id]?esc(uc.descriptions[id]):"";
      return '<div class="battle-row'+(alive?"":" loser")+'">'+avatarHtml(p,"ava-sm")
        +'<span class="grow">'+esc(p.name)+(id===myId?"（你）":"")
        +(alive?"":" 💀 已淘汰")+(tag?" · "+tag:"")
        +(desc?'<br><small style="color:var(--muted)">「'+desc+"」</small>":"")
        +"</span></div>";
    }).join("")+"</div>";
    if(uc.stage==="describe"){
      var curId=ucCurrentDescId(),curP=playerById(curId);
      if(curId===myId){
        html+='<label class="lab">輪到你描述（不能說出詞本身）</label>'
          +'<input type="text" id="ucDescInput" aria-label="描述你的詞" maxlength="40" placeholder="用一句話描述你的詞…" autocomplete="off">'
          +'<button class="btn-gold big-btn" id="ucDescBtn">送出描述</button>';
      }else{
        html+='<p class="hint">等 <b style="color:var(--gold)">'+esc(curP?curP.name:"")
          +"</b> 描述他的詞…</p>";
      }
    }else{
      html+='<label class="lab">🗳️ 投票：誰是臥底？（已投 '+Object.keys(uc.votes).length
        +"/"+uc.alive.length+"）</label>";
      if(uc.alive.indexOf(myId)>=0){
        html+='<div class="loser-pick">'+uc.alive.filter(function(id){
            return id!==myId&&(!uc.candidates||uc.candidates.indexOf(id)>=0);
          }).map(function(id){
            var p=playerById(id);
            return '<button data-ucvote="'+id+'" class="'+(uc.votes[myId]===id?"sel":"")+'">'
              +avatarHtml(p,"ava-sm")+esc(p.name)+(uc.votes[myId]===id?" 🗳️":"")+"</button>";
          }).join("")+"</div>"
          +'<p class="hint">點選你覺得最可疑的人，全員投完自動開票。</p>';
      }else{
        html+='<p class="hint">你已淘汰，看大家投票 🍿</p>';
      }
    }
  }else if(state.phase==="either"&&state.either){
    var e2=state.either;
    html+="<h2>🤔 二選一默契考驗</h2>";
    if(e2.stage==="submit"){
      html+='<p class="hint" style="text-align:center;">✍️ 玩家出題時間 · 已投稿 '
        +e2.submitCount+" 題（"+e2.submittedIds.length+" 人）· 目標 "+e2.total+" 題</p>";
      if(state.selectedIds.indexOf(myId)>=0){
        html+='<label class="lab">選項 A</label>'
          +'<input type="text" id="customEitherA" maxlength="20" placeholder="例如：貓派" autocomplete="off">'
          +'<label class="lab">選項 B</label>'
          +'<input type="text" id="customEitherB" maxlength="20" placeholder="例如：狗派" autocomplete="off">'
          +'<button class="btn-gold big-btn" id="submitEitherQBtn">投稿這一題 ✍️</button>'
          +submitStatusHtml(e2)
          +'<p class="hint">'
          +(state.qCountMode==="per"?"每人出 "+(state.qPer||1)+" 題。"
            :"每人保底 1 題，其餘先搶先贏（每人最多投 5 題，投得快可多被採用）。")
          +"題目會匿名隨機出現。</p>";
      }else html+='<p class="hint">你這場沒參加，看大家出題 🍿</p>';
      if(isHost)html+='<button class="btn-red big-btn" id="startEitherQBtn">▶️ 開始投票（'
        +e2.submitCount+" 題已投稿）</button>";
      else html+='<p class="hint">等主持人開始投票…</p>';
    }else{
    html+='<p class="hint" style="text-align:center;">第 '+e2.round
      +(e2.total?"/"+e2.total:"")+" 題 · 同時選邊，少數派喝 1 🍺"
      +(e2.authorId&&playerById(e2.authorId)?" · 出題者 "+esc(playerById(e2.authorId).name):"")
      +"</p>";
    if(e2.stage==="vote"){
      html+='<div class="choose-grid">'
        +'<button class="btn-red" data-either="a">'+esc(e2.q[0])+"</button>"
        +'<button class="btn-green" data-either="b">'+esc(e2.q[1])+"</button></div>"
        +'<p class="hint" style="text-align:center;">已選 '+e2.votedIds.length
        +"/"+state.selectedIds.length+" 人"
        +(e2.votedIds.indexOf(myId)>=0?"（你已選，等其他人…）":"")+"</p>";
    }else{
      var r=e2.result;
      var names=function(ids){return ids.map(function(id){
        var p=playerById(id);return p?esc(p.name):"";}).join("、")||"（沒人）";};
      html+='<div class="battle-list">'
        +'<div class="battle-row"><span class="grow">🔴 '+esc(e2.q[0])+"（"+r.aIds.length
        +' 人）<br><small style="color:var(--muted)">'+names(r.aIds)+"</small></span></div>"
        +'<div class="battle-row"><span class="grow">🟢 '+esc(e2.q[1])+"（"+r.bIds.length
        +' 人）<br><small style="color:var(--muted)">'+names(r.bIds)+"</small></span></div></div>";
      if(isHost){
        var eLosers=r.aIds.length===r.bIds.length?[]
          :(r.aIds.length<r.bIds.length?r.aIds:r.bIds);
        html+=penaltyBtnHtml(eLosers);
        if(e2.total&&e2.round>=e2.total)
          html+='<p class="hint" style="text-align:center;">🏁 題目全部出完了！懲罰後自動開始新一輪</p>'
            +'<button class="btn-gold big-btn continueBtn">⏭️ 跳過懲罰，立即新一輪</button>';
        else
          html+='<button class="btn-gold big-btn" id="eitherNextBtn">⏭️ 跳過懲罰，下一題 →</button>';
      }else html+='<p class="hint">'
        +(e2.total&&e2.round>=e2.total?"🏁 題目全部出完了，即將自動開始新一輪…":"結算中，等主持人按下一步…")+"</p>";
    }
    }
  }else if(state.phase==="describe"&&state.desc){
    var d2=state.desc,describer=playerById(d2.describerId);
    var remain=Math.max(0,Math.ceil((d2.endsAt-(Date.now()+clockOffset))/1000));
    html+="<h2>🗣️ 你說我猜</h2>"
      +'<p class="hint" style="text-align:center;"><b style="color:var(--gold)">'
      +esc(describer?describer.name:"")+"</b> 描述、大家搶答"
      +(d2.solvedBy||d2.revealed?"":' · 剩下約 <span class="countdown" data-ends-at="'+d2.endsAt+'">'+remain+"</span> 秒")+"</p>";
    if(d2.describerId===myId&&!d2.revealed){
      var dw=role==="host"?hostDescWord:myDescWord;
      html+='<div class="qcard"><div class="qwho">🤫 你要描述的詞（不能直接說出來）</div>'
        +'<div class="qtext" style="text-align:center;font-size:30px;">'+esc(dw)+"</div></div>"
        +'<p class="hint">用講的描述給大家聽，他們在手機上輸入答案搶答。</p>';
    }else if(!d2.solvedBy&&!d2.revealed&&state.selectedIds.indexOf(myId)>=0){
      html+='<input type="text" id="descGuessInput" aria-label="猜測的詞" maxlength="20" placeholder="輸入你猜的詞…" autocomplete="off">'
        +'<button class="btn-gold big-btn" id="descGuessBtn">搶答！</button>';
    }
    if(d2.revealed){
      html+='<div class="qcard"><div class="qtext" style="text-align:center;">答案：'
        +esc(d2.revealed)+"</div></div>";
      if(isHost){
        html+=penaltyBtnHtml(d2.solvedBy
          ?state.selectedIds.filter(function(id){
              return id!==d2.solvedBy&&id!==d2.describerId;})
          :[d2.describerId]);
        html+='<button class="btn-gold big-btn" id="descNextBtn">⏭️ 跳過懲罰，換下一位描述 →</button>';
      }else html+='<p class="hint">結算中，等主持人按下一步…</p>';
    }
    if(d2.guesses.length){
      html+='<div class="battle-list">'+d2.guesses.slice().reverse().map(function(g){
        var gp=playerById(g.pid);
        return '<div class="battle-row"><span class="grow">'+esc(gp?gp.name:"")
          +" 猜「"+esc(g.text)+'」</span><span class="res" style="font-size:15px;">'
          +(g.ok?"✅ 猜中":"❌")+"</span></div>";
      }).join("")+"</div>";
    }
  }else if(state.phase==="king"&&state.king){
    var k2=state.king,kingP=playerById(k2.kingId);
    html+="<h2>👑 國王遊戲</h2>"
      +'<p class="hint" style="text-align:center;">國王是 <b style="color:var(--gold)">'
      +esc(kingP?kingP.name:"")+"</b>"
      +(k2.kingId===myId?"（就是你！）":"")+"</p>";
    if(k2.kingId!==myId&&myKingNum&&!k2.reveal){
      html+='<div class="qcard"><div class="qwho">🤫 你的號碼（不要給國王看）</div>'
        +'<div class="qtext" style="text-align:center;font-size:34px;">'+myKingNum+" 號</div></div>";
    }
    if(!k2.command){
      if(k2.kingId===myId){
        html+='<label class="lab">👑 國王下令：指定一個號碼</label><div class="seg seg-4">'
          +Array.from({length:k2.maxNum},function(_,i){return i+1;}).map(function(n){
              return '<button data-kingnum="'+n+'" class="'+(kingSel.num===n?"sel":"")+'">'+n+" 號</button>";
            }).join("")+"</div>"
          +'<label class="lab">罰酒幾杯？</label><div class="seg seg-3">'
          +[1,2,3].map(function(n){
              return '<button data-kingdrinks="'+n+'" class="'+(kingSel.drinks===n?"sel":"")+'">'+n+" 🍺</button>";
            }).join("")+"</div>"
          +'<input type="text" id="kingCmdInput" aria-label="國王命令" maxlength="60" placeholder="命令內容，例如：跟旁邊的人乾杯" autocomplete="off">'
          +'<button class="btn-red big-btn" id="kingCmdBtn">下令！</button>';
      }else{
        html+='<p class="hint" style="text-align:center;">等國王下令…自求多福 🙏</p>';
      }
    }else{
      html+='<div class="qcard"><div class="qwho">👑 國王命令</div>'
        +'<div class="qtext" style="text-align:center;">'+k2.targetNum+" 號：「"
        +esc(k2.command)+"」罰酒 "+k2.drinks+" 🍺</div></div>"
        +'<div class="battle-list">'+Object.keys(k2.reveal).map(function(id){
            var p=playerById(id);
            return '<div class="battle-row'+(k2.reveal[id]===k2.targetNum?" loser":"")+'">'
              +avatarHtml(p,"ava-sm")+'<span class="grow">'+esc(p.name)
              +(id===myId?"（你）":"")+'</span><span class="res" style="font-size:15px;">'
              +k2.reveal[id]+" 號"+(k2.reveal[id]===k2.targetNum?" 💀":"")+"</span></div>";
          }).join("")+"</div>";
      if(isHost){
        html+=penaltyBtnHtml(state.losers);
        html+='<button class="btn-gold big-btn" id="kingNextBtn">⏭️ 跳過懲罰，再抽一位國王 →</button>';
      }else html+='<p class="hint">結算中，等主持人按下一步…</p>';
    }

  }else if(state.phase==="seven"&&state.seven){
    var sv=state.seven,svTurn=sevenCurrentId(),svP=playerById(svTurn);
    html+="<h2>🧮 逢數過（逢"+(sv.base||7)+"過）</h2>"
      +'<div class="big-display">'+sv.n+"</div>"
      +'<p class="hint" style="text-align:center;">輪到 <b style="color:var(--gold)">'
      +esc(svP?svP.name:"")+(svTurn===myId?"（你）":"")
      +"</b><br>"+(sv.base||7)+" 的倍數或含 "+(sv.base||7)+" 的數字要敲桌子，不能唸出來！</p>";
    if(svTurn===myId){
      html+='<div class="choose-grid">'
        +'<button class="btn-green" data-seven="say">🗣️ 唸 '+sv.n+"</button>"
        +'<button class="btn-red" data-seven="clap">👏 敲桌子（過）</button></div>';
    }
  }else if(state.phase==="idiom"&&state.idiom){
    var im=state.idiom,imTurn=idiomCurrentId(),imP=playerById(imTurn);
    var imRemain=Math.max(0,Math.ceil((im.endsAt-(Date.now()+clockOffset))/1000));
    html+="<h2>🐉 成語接龍</h2>"
      +'<div class="qcard"><div class="qtext" style="text-align:center;font-size:28px;">'
      +esc(im.word)+"</div></div>"
      +'<p class="hint" style="text-align:center;">輪到 <b style="color:var(--gold)">'
      +esc(imP?imP.name:"")+(imTurn===myId?"（你）":"")
      +"</b> 接「"+esc(im.word.slice(-1))+'」開頭的成語 · 剩下約 <span class="countdown" data-ends-at="'+im.endsAt+'">'+imRemain+"</span> 秒</p>"
      +'<p class="hint" style="text-align:center;">'+im.history.map(esc).join(" → ")+"</p>";
    if(imTurn===myId){
      html+='<input type="text" id="idiomInput" aria-label="接龍成語" maxlength="8" placeholder="輸入「'
        +esc(im.word.slice(-1))+'」開頭的成語…" autocomplete="off">'
        +'<button class="btn-gold big-btn" id="idiomBtn">接龍！</button>'
        +'<div class="host-tools"><button class="btn-ghost" id="idiomPassBtn">🏳️ 投降喝 1 🍺</button></div>';
    }
  }else if(state.phase==="quiz"&&state.quiz){
    var qz=state.quiz;
    html+="<h2>🧠 冷知識搶答</h2>";
    if(qz.stage==="submit"){
      html+='<p class="hint" style="text-align:center;">✍️ 玩家出題時間 · 已投稿 '
        +qz.submitCount+" 題（"+qz.submittedIds.length+" 人）· 目標 "+qz.total+" 題</p>";
      if(state.selectedIds.indexOf(myId)>=0){
        html+='<label class="lab">題目</label>'
          +'<input type="text" id="customQText" maxlength="60" placeholder="例如：台灣最高的山是哪一座？" autocomplete="off">'
          +'<label class="lab">✅ 正確答案</label>'
          +'<input type="text" id="customQAns" maxlength="20" placeholder="玉山" autocomplete="off">'
          +'<label class="lab">❌ 錯誤選項 1</label>'
          +'<input type="text" id="customQWrong1" maxlength="20" placeholder="雪山" autocomplete="off">'
          +'<label class="lab">❌ 錯誤選項 2</label>'
          +'<input type="text" id="customQWrong2" maxlength="20" placeholder="阿里山" autocomplete="off">'
          +'<button class="btn-gold big-btn" id="submitQuizQBtn">投稿這一題 ✍️</button>'
          +submitStatusHtml(qz)
          +'<p class="hint">'
          +(state.qCountMode==="per"?"每人出 "+(state.qPer||1)+" 題。"
            :"每人保底 1 題，其餘先搶先贏（每人最多投 5 題，投得快可多被採用）。")
          +"答案只有主持人裝置知道，不會外洩。出題者不答自己的題，有人答對 +2 ⭐。</p>";
      }else html+='<p class="hint">你這場沒參加，看大家出題 🍿</p>';
      if(isHost)html+='<button class="btn-red big-btn" id="startQuizQBtn">▶️ 開始搶答（'
        +qz.submitCount+" 題已投稿）</button>";
      else html+='<p class="hint">等主持人開始搶答…</p>';
    }else{
    html+='<p class="hint" style="text-align:center;">第 '+qz.round
      +(qz.total?"/"+qz.total:"")+" 題 · 答錯喝 1 🍺 · 最快答對 +3 ⭐"
      +(qz.authorId&&playerById(qz.authorId)?" · 出題者 "+esc(playerById(qz.authorId).name):"")
      +"</p>"
      +'<div class="qcard"><div class="qtext" style="text-align:center;">'+esc(qz.q)+"</div></div>";
    if(qz.stage==="answer"){
      var myAns=qz.answers[myId];
      var amAuthor=qz.authorId===myId;
      html+='<div class="mode-grid">'+qz.opts.map(function(o,i){
          return '<button data-quiz="'+i+'" class="'+(myAns&&myAns.choice===i?"sel":"")+'"'
            +((myAns||amAuthor)?" disabled":"")+">"+esc(o)+"</button>";
        }).join("")+"</div>"
        +'<p class="hint" style="text-align:center;">'
        +(amAuthor?"✍️ 這是你出的題，看大家搶答（有人答對你 +2 ⭐）<br>":"")
        +"已答 "+Object.keys(qz.answers).length
        +"/"+state.selectedIds.filter(function(id){return id!==qz.authorId;}).length+" 人"
        +(myAns?"（你已答，等其他人…）":"")+"</p>";
    }else{
      html+='<div class="battle-list">'+qz.opts.map(function(o,i){
          var who=state.selectedIds.filter(function(id){
            return qz.answers[id]&&qz.answers[id].choice===i;});
          return '<div class="battle-row'+(i===qz.result.answer?"":" loser")+'">'
            +'<span class="grow">'+(i===qz.result.answer?"✅ ":"❌ ")+esc(o)
            +(who.length?'<br><small style="color:var(--muted)">'
              +who.map(function(id){return esc(playerById(id).name);}).join("、")+"</small>":"")
            +"</span></div>";
        }).join("")+"</div>";
      if(isHost){
        html+=penaltyBtnHtml(state.selectedIds.filter(function(id){
          return qz.answers[id]&&qz.answers[id].choice!==qz.result.answer;}));
        if(qz.total&&qz.round>=qz.total)
          html+='<p class="hint" style="text-align:center;">🏁 題目全部出完了！懲罰後自動開始新一輪</p>'
            +'<button class="btn-gold big-btn continueBtn">⏭️ 跳過懲罰，立即新一輪</button>';
        else
          html+='<button class="btn-gold big-btn" id="quizNextBtn">⏭️ 跳過懲罰，下一題 →</button>';
      }else html+='<p class="hint">'
        +(qz.total&&qz.round>=qz.total?"🏁 題目全部出完了，即將自動開始新一輪…":"結算中，等主持人按下一步…")+"</p>";
    }
    }
  }else if(state.phase==="draw"&&state.draw){
    var dr=state.draw,drawer=playerById(dr.drawerId);
    var drRemain=Math.max(0,Math.ceil((dr.endsAt-(Date.now()+clockOffset))/1000));
    html+="<h2>🎨 你畫我猜</h2>"
      +'<p class="hint" style="text-align:center;"><b style="color:var(--gold)">'
      +esc(drawer?drawer.name:"")+"</b> 畫圖、大家搶答"
      +(dr.solvedBy||dr.revealed?"":' · 剩下約 <span class="countdown" data-ends-at="'+dr.endsAt+'">'+drRemain+"</span> 秒")+"</p>";
    if(dr.drawerId===myId&&!dr.revealed){
      var drw=role==="host"?hostDrawWord:myDrawWord;
      html+='<div class="qcard"><div class="qwho">🤫 你要畫的詞（不能寫字）</div>'
        +'<div class="qtext" style="text-align:center;font-size:28px;">'+esc(drw)+"</div></div>";
    }
    html+='<canvas id="drawCanvas" class="draw-canvas" width="300" height="300" role="img" aria-label="畫圖畫布"></canvas>';
    if(dr.drawerId===myId&&!dr.revealed){
      html+='<div class="host-tools"><button class="btn-ghost" id="drawClearBtn">🧽 清除重畫</button></div>'
        +'<p class="hint" style="text-align:center;">在上面畫圖，大家會即時看到。</p>';
    }else if(!dr.solvedBy&&!dr.revealed&&state.selectedIds.indexOf(myId)>=0){
      html+='<input type="text" id="drawGuessInput" aria-label="猜測的詞" maxlength="20" placeholder="輸入你猜的詞…" autocomplete="off">'
        +'<button class="btn-gold big-btn" id="drawGuessBtn">搶答！</button>';
    }
    if(dr.revealed){
      html+='<div class="qcard"><div class="qtext" style="text-align:center;">答案：'
        +esc(dr.revealed)+"</div></div>";
      if(isHost){
        html+=penaltyBtnHtml(dr.solvedBy
          ?state.selectedIds.filter(function(id){
              return id!==dr.solvedBy&&id!==dr.drawerId;})
          :[dr.drawerId]);
        html+='<button class="btn-gold big-btn" id="drawNextBtn">⏭️ 跳過懲罰，換下一位畫 →</button>';
      }else html+='<p class="hint">結算中，等主持人按下一步…</p>';
    }
    if(dr.guesses.length){
      html+='<div class="battle-list">'+dr.guesses.slice().reverse().map(function(g){
        var gp=playerById(g.pid);
        return '<div class="battle-row"><span class="grow">'+esc(gp?gp.name:"")
          +" 猜「"+esc(g.text)+'」</span><span class="res" style="font-size:15px;">'
          +(g.ok?"✅ 猜中":"❌")+"</span></div>";
      }).join("")+"</div>";
    }

  }else if(state.phase==="elim"&&state.elim){
    var elm=state.elim;
    html+="<h2>🎡 命運淘汰賽</h2>"
      +'<p class="hint">轉盤轉到的人淘汰，直到剩下最終贏家。淘汰順序可以當交換禮物的挑選順序 🎁</p>'
      +'<div class="battle-list">'+state.players.filter(function(p){
          return elm.alive.indexOf(p.id)>=0||elm.outOrder.indexOf(p.id)>=0;
        }).map(function(p){
          var alive=elm.alive.indexOf(p.id)>=0;
          var outIdx=elm.outOrder.indexOf(p.id);
          return '<div class="battle-row'+(alive?"":" loser")+'">'+avatarHtml(p,"ava-sm")
            +'<span class="grow">'+esc(p.name)+(p.id===myId?"（你）":"")+"</span>"
            +'<span class="res" style="font-size:15px;">'
            +(alive?"✅ 存活":"💀 第 "+(outIdx+1)+" 位淘汰")+"</span></div>";
        }).join("")+"</div>";
    if(isHost){
      html+='<button class="btn-red big-btn" id="elimSpinBtn" '+(elm.spinning?"disabled":"")+">"
        +(elm.spinning?"轉盤轉動中…":"🎡 轉盤淘汰一位")+"</button>";
    }else html+='<p class="hint">等主持人轉盤…自求多福 🙏</p>';
  }else if(state.phase==="avg"&&state.avg){
    var av=state.avg;
    html+="<h2>🎯 平均數對決</h2>"
      +'<p class="hint" style="text-align:center;">第 '+av.round
      +" 輪 · 秘密選 0~100，離「平均×0.8」最遠的人輸</p>"
      +'<div class="battle-list">'+state.selectedIds.map(function(id){
          var p=playerById(id),alive=av.alive.indexOf(id)>=0;
          var pick=av.stage==="reveal"&&av.result?av.result.picks[id]:null;
          return '<div class="battle-row'+(alive?"":" loser")+'">'+avatarHtml(p,"ava-sm")
            +'<span class="grow">'+esc(p.name)+(id===myId?"（你）":"")+"</span>"
            +'<span class="res" style="font-size:15px;">'
            +(pick!==null&&pick!==undefined?pick:alive?"✅ 存活":"💀 已淘汰")
            +"</span></div>";
        }).join("")+"</div>";
    if(av.stage==="pick"){
      if(av.alive.indexOf(myId)>=0&&av.pickedIds.indexOf(myId)<0){
        html+=keypadHtml("avg-"+state.round+"-"+av.round,"輸入 0 ~ 100")
          +'<button class="btn-gold big-btn" id="avgBtn">秘密送出</button>';
      }else{
        html+='<p class="hint" style="text-align:center;">已選 '+av.pickedIds.length
          +"/"+av.alive.length+" 人，等其他人…</p>";
      }
    }else{
      html+='<p class="hint" style="text-align:center;font-size:16px;">目標數字：<b style="color:var(--gold)">'
        +av.result.target+"</b></p>";
      if(isHost){
        html+='<button class="btn-gold big-btn" id="avgNextBtn">▶️ 立即下一輪淘汰 →</button>';
      }else html+='<p class="hint">結算中，等主持人按下一步…</p>';
    }
  }else if(state.phase==="liar"&&state.liar){
    var li=state.liar,liTurn=liarCurrentId(),liP=playerById(liTurn);
    html+="<h2>🎲 吹牛大王</h2>"
      +'<p class="hint" style="text-align:center;">第 '+li.round
      +" 局 · 每人 "+li.diceCount[li.alive[0]]+" 顆骰子 · 1 "+(li.wild?"是":"不是")+"萬用牌 · 任何人隨時可開牌，輸的人喝 2 🍺</p>";
    if(li.alive.indexOf(myId)>=0){
      var myDice=role==="host"?(hostLiarDice[myId]||[]):myLiarDice;
      html+='<div class="qcard"><div class="qwho">🤫 你的骰子（不要給別人看）</div>'
        +'<div style="text-align:center;padding:8px 0 2px;">'+diceRowHTML(myDice,"die-md")
        +'<div class="hint" style="margin-top:6px;">'+myDice.slice().sort(function(a,b){return a-b;}).join("、")+' 點</div></div></div>';
    }
    html+='<div class="battle-list">'+state.selectedIds.map(function(id){
        var p=playerById(id),alive=li.alive.indexOf(id)>=0;
        var rev=li.stage==="reveal"&&li.revealed?li.revealed[id]:null;
        return '<div class="battle-row'+(alive?"":" loser")+'">'+avatarHtml(p,"ava-sm")
          +'<span class="grow">'+esc(p.name)+(id===myId?"（你）":"")
          +(li.stage==="bid"&&id===liTurn?" 👈 喊價中":"")+"</span>"
          +'<span class="res" style="font-size:16px;">'
          +(rev?diceRowHTML(rev,"die-sm")
            :"🎲×"+li.diceCount[id])
          +"</span></div>";
      }).join("")+"</div>";
    if(li.stage==="reveal"&&li.lastResult){
      var lr=li.lastResult,lrBidder=playerById(lr.bid.pid),lrCh=playerById(lr.challengerId);
      html+='<div class="qcard"><div class="qwho">🔍 開牌結果</div>'
        +'<div class="qtext" style="text-align:center;">'+esc(lrCh?lrCh.name:"")
        +" 開 "+esc(lrBidder?lrBidder.name:"")+" 的牌！<br>喊 "+lr.bid.qty+" 顆 "+lr.bid.face
        +"，實際 "+lr.count+" 顆<br><b>"+esc(playerById(lr.loserId).name)+" 喝 2 🍺</b></div></div>";
    }else if(li.bid){
      html+='<p class="hint" style="text-align:center;font-size:16px;">目前喊價：<b style="color:var(--gold)">至少 '
        +li.bid.qty+" 顆 "+li.bid.face+"</b>（"+esc(playerById(li.bid.pid).name)+" 喊的）</p>";
    }
    if(li.stage==="bid"&&liTurn===myId){
      if(li.bid&&(liarSel.qty<li.bid.qty||(liarSel.qty===li.bid.qty&&liarSel.face<=li.bid.face))){
        liarSel.qty=li.bid.qty;liarSel.face=Math.min(6,li.bid.face+1);
        if(liarSel.face<=li.bid.face){liarSel.qty=li.bid.qty+1;liarSel.face=1;}
      }
      html+='<label class="lab">喊幾顆？（場上共 '+liarTotalDice()+' 顆）</label>'
        +'<div class="stepper"><button id="liarQtyMinus" aria-label="減少顆數">−</button>'
        +'<span class="n">'+liarSel.qty+' 顆</span>'
        +'<button id="liarQtyPlus" aria-label="增加顆數">＋</button></div>'
        +'<label class="lab">喊幾點？</label><div class="seg seg-3">'
        +[1,2,3,4,5,6].map(function(f){
            return '<button data-liarface="'+f+'" class="'+(liarSel.face===f?"sel":"")+'">'
              +diceHTML(f,"die-xs")+" "+f+" 點</button>";
          }).join("")+"</div>"
        +'<button class="btn-gold big-btn" id="liarBidBtn">喊：至少 '+liarSel.qty+" 顆 "+liarSel.face+"</button>";
    }else if(li.stage==="bid"){
      html+='<p class="hint" style="text-align:center;">等 <b style="color:var(--gold)">'
        +esc(liP?liP.name:"")+"</b> 喊價…（你也可以隨時開牌）</p>";
    }
    if(li.stage==="bid"&&li.bid&&li.bid.pid!==myId&&li.alive.indexOf(myId)>=0){
      html+='<button class="btn-red big-btn" id="liarChallengeBtn">🔍 開 '
        +esc(playerById(li.bid.pid).name)+" 的牌！我不信</button>";
    }else if(li.stage==="reveal"){
      if(isHost){
        html+=penaltyBtnHtml(li.lastResult?[li.lastResult.loserId]:[]);
        html+='<button class="btn-gold big-btn" id="liarNextBtn">⏭️ 跳過懲罰，下一局 →</button>';
      }else html+='<p class="hint">結算中，等主持人按下一步…</p>';
    }
}else if(state.phase==="diceBomb"&&state.diceBomb){
    var db=state.diceBomb,dbTurn=diceBombCurrentId(),dbP=playerById(dbTurn);
    html+="<h2>🎲💣 擲骰子數字炸彈（第 "+db.round+" 局）</h2>"
      +'<div class="bomb-dice">'+db.dice.map(function(d){return diceHTML(d,"die-md");}).join("")+"</div>"
      +'<p class="hint" style="text-align:center;">'+db.diceCount+" 顆骰子總點數 <b style=\"color:var(--gold)\">"
      +db.target+"</b> 就是炸彈 💣</p>"
      +'<div class="big-display">'+db.current+"</div>"
      +'<div class="battle-list">'+db.order.map(function(id){
          var p=playerById(id);
          return '<div class="battle-row'+(db.stage==="done"&&id===db.loserId?" loser":"")+'">'
            +avatarHtml(p,"ava-sm")+'<span class="grow">'+esc(p?p.name:"")+(id===myId?"（你）":"")
            +(db.stage==="play"&&id===dbTurn?" 👈 輪到他喊":"")
            +(db.stage==="done"&&id===db.loserId?" 💥 爆炸":"")+"</span></div>";
        }).join("")+"</div>";
    if(db.stage==="done"){
      var dbLoser=playerById(db.loserId);
      html+='<p class="hint" style="text-align:center;font-size:16px;">💥 <b style="color:var(--gold)">'
        +esc(dbLoser?dbLoser.name:"")+"</b> 喊到炸彈數字 "+db.target+"，爆炸了！罰酒 2 🍺，其他人各 +2 ⭐</p>";
      if(isHost){
        html+=penaltyBtnHtml([db.loserId]);
        var range2=bombDiceRange(db.order.length),curDice2=clampBombDice(db.order.length);
        html+='<label class="lab" style="margin-top:12px;">下一局骰子數量（'+db.order.length+' 人，可選 '+range2.min+" ~ "+range2.max+' 顆）</label>'
          +'<div class="stepper"><button class="bombDiceMinus" aria-label="減少骰子">−</button>'
          +'<span class="n">'+curDice2+' 顆</span>'
          +'<button class="bombDicePlus" aria-label="增加骰子">＋</button></div>'
          +'<button class="btn-gold big-btn" id="diceBombNextBtn">⏭️ 跳過懲罰，下一局：輸家擲骰子 →</button>';
      }else html+='<p class="hint">結算中，即將自動下一局（輸家擲骰子）…</p>';
    }else{
      html+='<p class="hint" style="text-align:center;">目前喊到 <b style="color:var(--gold)">'+db.current
        +"</b>／炸彈 "+db.target+"，還差 "+(db.target-db.current)+" 點<br>輪到 <b style=\"color:var(--gold)\">"
        +esc(dbP?dbP.name:"")+(dbTurn===myId?"（你）":"")+"</b> 喊 +1~3</p>";
      if(dbTurn===myId){
        html+='<div class="bomb-btns">'+[1,2,3].map(function(n){
          return '<button class="btn-red" data-bombcount="'+n+'">+'+n+"<small>喊到 "+(db.current+n)+"</small></button>";
        }).join("")+"</div>";
      }
      if(isHost)html+='<div class="host-tools"><button class="btn-ghost forceBombBtn">⏭️ 主持人代喊 +1（強制推進）</button>'
        +'</div>';
    }
  }else if(state.phase==="pokerBomb"&&state.pokerBomb){
    var pb=state.pokerBomb,pbTurn=pokerBombCurrentId(),pbP=playerById(pbTurn);
    html+="<h2>🃏💣 撲克牌數字炸彈（第 "+pb.round+" 局）</h2>"
      +'<div class="big-display">'+pb.current+"</div>"
      +'<p class="hint" style="text-align:center;">目前喊到 <b style="color:var(--gold)">'+pb.current
      +"</b>（第 "+pb.cycle+" 圈）· 自己的牌自己看不到，喊中自己點數就爆炸 💥<br>喊超過 13 重新從 1 開始</p>"
      +'<div class="battle-list">'+pb.order.map(function(id){
          var p=playerById(id);
          var isMe=id===myId;
          var card,face;
          if(pb.stage==="done"){
            /* 結算只亮輸家的牌，其他人維持手牌不公開 */
            card=id===pb.loserId&&pb.revealed?pb.revealed[id]:null;
            face=card?pokerCardLabel(card)+"（"+card.rank+" 點）💥"
              :(isMe?"❓ 你的牌（自己看不到）":"🂠 維持手牌（不公開）");
          }else{
            card=myPokerView[id];
            face=!isMe?(card?pokerCardLabel(card)+"（"+card.rank+" 點）":"?")
              :"❓ 你的牌（自己看不到）";
          }
          var red=card&&(card.suit===1||card.suit===2);
          return '<div class="battle-row'+(pb.stage==="done"&&id===pb.loserId?" loser":"")+'">'
            +avatarHtml(p,"ava-sm")+'<span class="grow">'+esc(p?p.name:"")+(isMe?"（你）":"")
            +(pb.stage==="play"&&id===pbTurn?" 👈 輪到他喊":"")+'</span>'
            +'<span class="res bomb-card'+(red?" red-suit":"")+'">'+face+"</span></div>";
        }).join("")+"</div>";
    if(pb.stage==="done"){
      var pbLoser=playerById(pb.loserId);
      html+='<p class="hint" style="text-align:center;font-size:16px;">💥 <b style="color:var(--gold)">'
        +esc(pbLoser?pbLoser.name:"")+"</b> 喊中自己的牌面點數，爆炸了！罰酒 2 🍺，其他人各 +2 ⭐</p>";
      if(isHost){
        html+=penaltyBtnHtml([pb.loserId]);
        html+='<button class="btn-gold big-btn" id="pokerBombNextBtn">⏭️ 跳過懲罰，下一局：輸家重新抽牌並先喊 →</button>';
      }else html+='<p class="hint">結算中，即將自動下一局（只有輸家重新抽牌，其他人維持手上的牌）…</p>';
    }else{
      html+='<p class="hint" style="text-align:center;">輪到 <b style="color:var(--gold)">'
        +esc(pbP?pbP.name:"")+(pbTurn===myId?"（你）":"")+"</b> 喊 +1~3</p>";
      if(pbTurn===myId){
        html+='<div class="bomb-btns">'+[1,2,3].map(function(n){
          var nums=[];
          for(var i=1;i<=n;i++)nums.push(((pb.current+i-1)%13)+1);
          return '<button class="btn-red" data-pokercount="'+n+'">+'+n+"<small>喊 "+nums.join("、")+"</small></button>";
        }).join("")+"</div>";
      }
      if(isHost)html+='<div class="host-tools"><button class="btn-ghost forceBombBtn">⏭️ 主持人代喊 +1（強制推進）</button>'
        +'</div>';
    }
  }else if(state.phase==="oldMaid"&&state.oldMaid){
    var om=state.oldMaid,omTurn=oldMaidCurrentId();
    var omTarget=omTurn?oldMaidTargetId(omTurn):null;
    html+="<h2>🃏👻 抽鬼牌</h2>"
      +'<p class="hint" style="text-align:center;">成對的牌自動丟掉，先出完手牌的人安全，'
      +"最後剩鬼牌的人輸 👻</p>"
      +'<div class="battle-list">'+om.order.map(function(id){
          var p=playerById(id);
          var face=om.stage==="done"&&id===om.loserId?"👻 鬼牌在這裡！💀"
            :(om.safe.indexOf(id)>=0?"✅ 安全出完":"🂠 "+(om.counts[id]||0));
          return '<div class="battle-row'+(om.stage==="done"&&id===om.loserId?" loser":"")+'">'
            +avatarHtml(p,"ava-sm")+'<span class="grow">'+esc(p?p.name:"")
            +(id===myId?"（你）":"")
            +(om.stage==="play"&&id===omTurn?" 👈 輪到他抽":"")+"</span>"
            +'<span class="res">'+face+"</span></div>";
        }).join("")+"</div>";
    if(state.selectedIds.indexOf(myId)>=0){
      var myHand=myOldMaidHand.slice().sort(function(a,b){
        return (a.joker?99:a.rank)-(b.joker?99:b.rank);});
      html+='<label class="lab" style="margin-top:12px;">🤫 你的手牌（'
        +myOldMaidHand.length+' 張，只有你看得到）</label>'
        +(myHand.length?'<div class="hand-cards">'+myHand.map(handCardHtml).join("")+"</div>"
          :'<p class="hint">手牌出完了，你安全了 🎉</p>');
    }
    if(om.stage==="done"){
      var omLoser=playerById(om.loserId);
      html+='<p class="hint" style="text-align:center;font-size:16px;">👻 <b style="color:var(--gold)">'
        +esc(omLoser?omLoser.name:"")+"</b> 最後剩下鬼牌，輸了！罰酒 2 🍺，其他人各 +2 ⭐</p>";
      if(isHost){
        html+=penaltyBtnHtml([om.loserId]);
        html+='<button class="btn-gold big-btn continueBtn">⏭️ 跳過懲罰，立即下一輪 →</button>';
      }else html+='<p class="hint">結算中，即將自動下一輪…</p>';
    }else if(omTurn===myId&&omTarget){
      var omTp=playerById(omTarget);
      html+='<label class="lab" style="margin-top:12px;">👉 輪到你！從 '
        +esc(omTp?omTp.name:"")+' 手上盲抽一張（點一張牌背）</label>'
        +'<div class="hand-cards">'+Array.from({length:om.counts[omTarget]||0},
          function(_,i){
            return '<button class="card-back" data-oldmaid="'+i
              +'" aria-label="抽第 '+(i+1)+' 張">🂠</button>';
          }).join("")+"</div>";
    }else{
      var omTurnP=playerById(omTurn);
      html+='<p class="hint" style="text-align:center;">等 '
        +esc(omTurnP?omTurnP.name:"")+" 抽下家的牌…🃏</p>";
      if(isHost)html+='<div class="host-tools"><button class="btn-ghost forceOldMaidBtn">⏭️ 主持人代抽一張（強制推進）</button></div>';
    }
  }else if(state.phase==="heart"&&state.heart){
    var ht=state.heart,htTurn=heartCurrentId();
    var htIn=state.selectedIds.indexOf(myId)>=0&&ht.out.indexOf(myId)<0;
    html+="<h2>❤️ 心臟病</h2>";
    html+='<div class="heart-stage">'
      +'<div class="heart-cardbox">'+(ht.top?handCardHtml(ht.top):'<div class="hand-card card-empty">🂠</div>')+"</div>"
      +'<div class="heart-callbox"><small>目前數到</small><b>'
      +(ht.lastCall||ht.call)+"</b></div></div>"
      +'<p class="hint heart-hint">'
      +(ht.stage==="slap"
        ?"喊 "+ht.lastCall+" 翻到 "+(ht.top?pokerCardLabel(ht.top):"")+"，相同！快拍牌，最慢的人收中央 "+ht.pileCount+" 張"
        :(ht.top?"喊 "+ht.lastCall+" 翻到 "+pokerCardLabel(ht.top)+"，":"")
          +"中央牌堆 "+ht.pileCount+" 張；翻到相同點數就搶拍，拍錯罰收中央牌")
      +"</p>";
    html+='<div class="battle-list">'+ht.order.map(function(id){
        var p=playerById(id);
        var face=ht.stage==="done"&&id===ht.loserId?"💀 最後剩牌"
          :(ht.out.indexOf(id)>=0?"✅ 安全":"🂠 "+(ht.counts[id]||0))
          +(ht.slaps.indexOf(id)>=0?" 🖐️已拍":"");
        return '<div class="battle-row'+(ht.stage==="done"&&id===ht.loserId?" loser":"")+'">'
          +avatarHtml(p,"ava-sm")+'<span class="grow">'+esc(p?p.name:"")
          +(id===myId?"（你）":"")
          +(ht.stage==="play"&&id===htTurn?" 👈 輪到他翻牌":"")+"</span>"
          +'<span class="res">'+face+"</span></div>";
      }).join("")+"</div>";
    if(ht.stage==="done"){
      var htLoser=playerById(ht.loserId);
      html+='<p class="hint" style="text-align:center;font-size:16px;">❤️ <b style="color:var(--gold)">'
        +esc(htLoser?htLoser.name:"")+"</b> 最後手上還剩牌，輸了！罰酒 2 🍺，其他人各 +2 ⭐</p>";
      if(isHost){
        html+=penaltyBtnHtml([ht.loserId]);
        html+='<button class="btn-gold big-btn continueBtn">⏭️ 跳過懲罰，立即下一輪 →</button>';
      }else html+='<p class="hint">結算中，即將自動下一輪…</p>';
    }else{
      if(ht.stage==="play"&&htTurn===myId)
        html+='<button class="btn-gold big-btn" id="heartFlipBtn">翻牌喊 '+ht.call+"</button>";
      else if(ht.stage==="play"){
        var htTurnP=playerById(htTurn);
        html+='<p class="hint" style="text-align:center;">等 '
          +esc(htTurnP?htTurnP.name:"")+" 翻牌喊 "+ht.call+"…</p>";
      }
      if(htIn)
        html+='<button class="btn-red big-btn heartSlapBtn" '
          +(ht.slaps.indexOf(myId)>=0?"disabled":"")+">🖐️ 拍牌！"
          +(ht.stage==="play"?"<small>數字不同就拍會罰收中央牌</small>":"")
          +"</button>";
      if(isHost)html+='<div class="host-tools"><button class="btn-ghost forceHeartBtn">'
        +(ht.stage==="slap"?"⏭️ 主持人強制結算拍牌":"⏭️ 主持人代翻牌（強制推進）")
        +"</button></div>";
    }
  }else if(state.phase==="partyResult"&&state.partyResult){
    var pr=state.partyResult;
    html+="<h2>"+esc(pr.title)+"</h2>"
      +pr.lines.map(function(l){return '<p class="hint" style="text-align:center;font-size:16px;">'+esc(l)+"</p>";}).join("");
    if(isHost){
      html+=penaltyBtnHtml(pr.loserIds);
      html+='<button class="btn-gold big-btn" id="partyNextBtn">'
        +(state.penaltyTd&&pr.loserIds.length?"⏭️ 跳過懲罰，立即下一輪":"▶️ 立即下一輪")
        +"</button>";
    }else html+='<p class="hint">結算中，即將自動繼續下一輪…</p>';
  }
  if(state.phase!=="lobby"){
    if(state.nextAt){
      var remainNext=Math.max(0,Math.ceil((state.nextAt-(Date.now()+clockOffset))/1000));
      html+='<p class="hint" style="text-align:center;margin-top:12px;">⏳ <span class="countdown" data-ends-at="'
        +state.nextAt+'">'+remainNext+"</span> 秒後自動"+esc(state.nextLabel||"下一輪")
        +(isHost?"（按下方結束遊戲可攔截）":"")+"</p>";
    }
    if(isHost)
      html+='<div class="host-tools"><button class="btn-ghost endPartyBtn">⏹️ 結束遊戲回大廳</button></div>';
  }
  var ae=document.activeElement,keepInput=null;
  if(ae&&ae.tagName==="INPUT"&&ae.id&&el.contains(ae)){
    keepInput={id:ae.id,value:ae.value,
      start:ae.selectionStart,end:ae.selectionEnd};
  }
  if(isHost&&state.nextLabel&&hostPendingNext){
    html+='<button class="btn-gold big-btn" id="hostGoNextBtn">▶️ 下一步：'+esc(state.nextLabel)+"</button>";
  }else if(!isHost&&state.nextLabel){
    html+='<p class="hint" style="text-align:center;">⏳ 等主持人按下一步（'+esc(state.nextLabel)+"）…</p>";
  }
  el.innerHTML=html;
  lastPanelPhase=panelKey;
  Object.keys(savedInputs).forEach(function(id){
    var inp=$(id);if(inp&&!inp.value)inp.value=savedInputs[id];
  });
  if(keepScroll)el.scrollTop=keepScroll;
  if(keepInput){
    var ni=$(keepInput.id);
    if(ni){
      ni.value=keepInput.value;
      ni.focus();
      try{ni.setSelectionRange(keepInput.start,keepInput.end);}catch(e){}
    }
  }
  /* ===== 綁定事件 ===== */
  var spin=$("spinBtn");if(spin)spin.onclick=hostSpin;
  document.querySelectorAll(".addDemoBtn").forEach(function(b){b.onclick=hostAddDemo;});
  document.querySelectorAll(".cheersBtn").forEach(function(b){b.onclick=hostCheers;});
  document.querySelectorAll(".resetDrinksBtn").forEach(function(b){
    b.onclick=function(){
      state.players.forEach(function(p){p.drinks=0;p.points=0;p.streak=0;});
      broadcast();render();toast("記錄歸零，重新開始 🎉");
    };
  });
  document.querySelectorAll("[data-count]").forEach(function(b){
    b.onclick=function(){
      var v=b.getAttribute("data-count");
      hostPickCount=(v==="all"||v==="custom")?v:parseInt(v,10);
      syncSettings();renderPanel();
    };
  });
  var cMinus=$("customMinus"),cPlus=$("customPlus");
  if(cMinus)cMinus.onclick=function(){
    hostCustomCount=Math.max(1,hostCustomCount-1);syncSettings();renderPanel();
  };
  if(cPlus)cPlus.onclick=function(){
    hostCustomCount=Math.min(12,hostCustomCount+1);syncSettings();renderPanel();
  };
  document.querySelectorAll("[data-mode]").forEach(function(b){
    b.onclick=function(){hostMode=b.getAttribute("data-mode");syncSettings();renderPanel();};
  });
  document.querySelectorAll("[data-liardice]").forEach(function(b){
    b.onclick=function(){hostLiarDicePer=parseInt(b.getAttribute("data-liardice"),10);renderPanel();};
  });
  document.querySelectorAll("[data-stopwatchsec]").forEach(function(b){
    b.onclick=function(){hostStopwatchSec=parseInt(b.getAttribute("data-stopwatchsec"),10);renderPanel();};
  });
  document.querySelectorAll("[data-sevenbase]").forEach(function(b){
    b.onclick=function(){hostSevenBase=parseInt(b.getAttribute("data-sevenbase"),10);renderPanel();};
  });
  document.querySelectorAll("[data-gametype]").forEach(function(b){
    b.onclick=function(){hostGameType=b.getAttribute("data-gametype");syncSettings();renderPanel();};
  });
  var spb=$("startPartyBtn");if(spb)spb.onclick=hostStartParty;
  document.querySelectorAll("[data-liarwild]").forEach(function(b){
    b.onclick=function(){hostLiarWild=b.getAttribute("data-liarwild")==="1";renderPanel();};
  });
  document.querySelectorAll("[data-penalty]").forEach(function(b){
    b.onclick=function(){hostPenaltyTd=b.getAttribute("data-penalty")==="1";
      syncSettings();renderPanel();};
  });
  document.querySelectorAll("[data-designate]").forEach(function(b){
    b.onclick=function(){
      var id=b.getAttribute("data-designate");
      if(hostDesignated[id])delete hostDesignated[id];
      else hostDesignated[id]=true;
      renderPanel();
    };
  });
  var pMinus=$("partMinus"),pPlus=$("partPlus");
  if(pMinus)pMinus.onclick=function(){
    var actN=activePlayers().length,need=GAME_MIN[hostGameType]||2;
    var cur=hostPartCount==="all"?actN:hostPartCount;
    hostPartCount=Math.max(need,cur-1);
    renderPanel();
  };
  if(pPlus)pPlus.onclick=function(){
    var actN=activePlayers().length;
    var cur=hostPartCount==="all"?actN:hostPartCount;
    hostPartCount=cur+1>=actN?"all":cur+1;
    renderPanel();
  };
  document.querySelectorAll(".penaltyBtn").forEach(function(b){
    b.onclick=function(){
      startPenalty(b.getAttribute("data-losers").split(",").filter(Boolean));
    };
  });
  document.querySelectorAll("[data-qsrc]").forEach(function(b){
    b.onclick=function(){hostCustomQMode=b.getAttribute("data-qsrc");syncSettings();renderPanel();};
  });
  document.querySelectorAll("[data-qcount]").forEach(function(b){
    b.onclick=function(){hostQCount=parseInt(b.getAttribute("data-qcount"),10)||10;syncSettings();renderPanel();};
  });
  document.querySelectorAll("[data-qcountmode]").forEach(function(b){
    b.onclick=function(){hostQCountMode=b.getAttribute("data-qcountmode");syncSettings();renderPanel();};
  });
  document.querySelectorAll("[data-qper]").forEach(function(b){
    b.onclick=function(){hostQPer=parseInt(b.getAttribute("data-qper"),10)||1;syncSettings();renderPanel();};
  });
  var submitCQ=$("submitQuizQBtn")||$("submitEitherQBtn");
  if(submitCQ)submitCQ.onclick=function(){
    if(state.phase==="quiz"){
      var q=$("customQText").value.trim(),ans=$("customQAns").value.trim(),
          w1=$("customQWrong1").value.trim(),w2=$("customQWrong2").value.trim();
      if(!q||!ans||!w1||!w2){toast("題目、正確答案和兩個錯誤選項都要填 ✍️");return;}
      if(new Set([ans,w1,w2].map(function(x){return x.toLowerCase();})).size<3){
        toast("三個選項不能重複 ✍️");return;}
      sendAction({type:"submitCustomQ",q:q,answer:ans,wrong1:w1,wrong2:w2});
      ["customQText","customQAns","customQWrong1","customQWrong2"].forEach(function(id){
        $(id).value="";delete inputDrafts[id];});
      toast("投稿成功 ✍️ 可以再出一題");
    }else{
      var oa=$("customEitherA").value.trim(),ob=$("customEitherB").value.trim();
      if(!oa||!ob){toast("兩個選項都要填 ✍️");return;}
      if(oa.toLowerCase()===ob.toLowerCase()){toast("兩個選項不能一樣 ✍️");return;}
      sendAction({type:"submitCustomQ",a:oa,b:ob});
      $("customEitherA").value="";$("customEitherB").value="";
      delete inputDrafts.customEitherA;delete inputDrafts.customEitherB;
      toast("投稿成功 ✍️ 可以再出一題");
    }
  };
  var startCQ=$("startQuizQBtn")||$("startEitherQBtn");
  if(startCQ)startCQ.onclick=function(){hostStartCustomQs();};
  document.querySelectorAll("[data-qmode]").forEach(function(b){
    b.onclick=function(){hostQuestionMode=b.getAttribute("data-qmode");syncSettings();renderPanel();};
  });
  document.querySelectorAll("[data-betteam]").forEach(function(b){
    b.onclick=function(){sendAction({type:"betTeam",value:b.getAttribute("data-betteam")});};
  });
  document.querySelectorAll("[data-rps]").forEach(function(b){
    b.onclick=function(){sendAction({type:"pick",value:b.getAttribute("data-rps")});};
  });
  var draw=document.querySelector(".draw-btn");if(draw)draw.onclick=function(){sendAction({type:"pick"});};
  var ntb=$("numberTargetBtn");
  if(ntb)ntb.onclick=function(){
    var v=parseInt(keypadVal,10);
    if(v>=1&&v<=100)sendAction({type:"setNumberTarget",value:v});
    else toast("請輸入 1~100 🙏");
  };
  var ngb=$("numberGuessBtn");
  if(ngb)ngb.onclick=function(){
    var v=parseInt(keypadVal,10);
    if(v>=1&&v<=100)sendAction({type:"pick",value:v});
    else toast("請輸入 1~100 🙏");
  };
  var swPad=$("stopwatchPad");
  if(swPad){
    swPad.onpointerdown=function(e){
      e.preventDefault();
      if(stopwatchLocal.done)return;
      if(!stopwatchLocal.startedAt){
        stopwatchLocal.startedAt=Date.now();
        swPad.classList.remove("waiting");swPad.classList.add("go");
        swPad.innerHTML="⏱️ 計時中…<br><small style='font-size:15px;'>憑感覺停在目標秒數</small>";
      }else{
        var ms=Date.now()-stopwatchLocal.startedAt;
        stopwatchLocal.done=ms;
        swPad.classList.remove("go");swPad.classList.add("pressed");
        swPad.innerHTML="⏱️ "+(ms/1000).toFixed(2)+" 秒<br><small style='font-size:15px;'>已記錄，等其他人…</small>";
        sendAction({type:"pick",value:ms});
      }
    };
  }
  var pad=$("reactionPad");
  if(pad){
    var reactionPressed=false;
    pad.onpointerdown=function(e){press(e);};
    pad.onclick=function(e){press(e);};
    function press(e){
      if(e&&e.preventDefault)e.preventDefault();
      if(reactionPressed)return;
      reactionPressed=true;
      var ms=reactionLocal.goAt?Date.now()-reactionLocal.goAt:-1;
      pad.classList.remove("go","waiting");
      pad.classList.add("pressed");
      pad.innerHTML=ms<0?"💥 搶跑了！":"⚡ "+ms+" ms<br><small style='font-size:15px;'>已記錄，等其他人…</small>";
      sendAction({type:"pick",value:ms<0?9999:ms});
    }
  }
  document.querySelectorAll("[data-physical]").forEach(function(b){
    b.onclick=function(){
      var id=b.getAttribute("data-physical");
      if(physicalSel.ids[id])delete physicalSel.ids[id];
      else physicalSel.ids[id]=true;
      renderPanel();
    };
  });
  var pc=$("physicalConfirm");
  if(pc)pc.onclick=function(){
    var ids=Object.keys(physicalSel.ids);
    if(!ids.length){toast("先點選至少一位輸家 💀");return;}
    sendAction({type:"physicalResult",losers:ids});
  };
  var nt=$("newTaskBtn");if(nt)nt.onclick=hostNewPhysicalTask;
  var tapStart=$("tapStart");
  if(tapStart)tapStart.onclick=function(){
    tapLocal.started=true;tapLocal.count=0;
    tapLocal.endsAt=Date.now()+10000;tapLocal.submitted=false;
    renderPanel();
  };
  var tapPad=$("tapPad");
  if(tapPad){
    tapPad.onclick=function(){
      if(tapLocal.submitted||Date.now()>=tapLocal.endsAt)return;
      tapLocal.count++;
      var cEl=$("tapCount");if(cEl)cEl.textContent=tapLocal.count;
    };
    tapInterval=setInterval(function(){
      var remain=tapLocal.endsAt-Date.now();
      var tEl=$("tapTime");
      if(remain<=0){
        clearInterval(tapInterval);
        if(!tapLocal.submitted){
          tapLocal.submitted=true;
          sendAction({type:"pick",value:tapLocal.count});
        }
      }else if(tEl){
        tEl.textContent="剩下 "+(remain/1000).toFixed(1)+" 秒";
      }
    },100);
  }
  var fb=$("forceBtn");if(fb)fb.onclick=hostForceBattle;
  var lkBtn=$("lockBtn");
  if(lkBtn)lkBtn.onclick=function(){
    state.locked=!state.locked;
    state.message=state.locked?"房間已鎖定 🔒 新玩家與新觀戰不能加入":"房間解除鎖定 🔓";
    broadcast();render();
  };
  var nb=$("nextBattleBtn");if(nb)nb.onclick=hostNextBattle;
  var gn=$("hostGoNextBtn");if(gn)gn.onclick=hostGoNext;
  document.querySelectorAll("[data-choosetype]").forEach(function(b){
    b.onclick=function(){chooseSel.type=b.getAttribute("data-choosetype");renderPanel();};
  });
  document.querySelectorAll("[data-picklevel]").forEach(function(b){
    b.onclick=function(){
      pickLevelSel.level=parseInt(b.getAttribute("data-picklevel"),10);renderPanel();
    };
  });
  document.querySelectorAll("[data-pickcat]").forEach(function(b){
    b.onclick=function(){
      pickCatSel=b.getAttribute("data-pickcat");renderPanel();
    };
  });
  var cc=$("confirmChooseBtn");
  if(cc)cc.onclick=function(){
    sendAction({type:"choose",value:chooseSel.type});
  };
  document.querySelectorAll("[data-hostchoose]").forEach(function(b){
    b.onclick=function(){
      handleAction(b.getAttribute("data-hostchoose"),{type:"choose",
        value:Math.random()<0.5?"truth":"dare"});
    };
  });
  document.querySelectorAll("[data-pickq]").forEach(function(b){
    b.onclick=function(){
      pickSelQ=parseInt(b.getAttribute("data-pickq"),10);renderPanel();
    };
  });
  var pcBtn=$("pickConfirmBtn");
  if(pcBtn)pcBtn.onclick=function(){
    if(pickSelQ===null)return;
    var ix=pickSelQ;pickSelQ=null;
    sendAction({type:"pickQuestion",target:state.pickQueue[0],level:pickLevelSel.level,index:ix});
  };
  var cq=$("customQBtn");
  if(cq)cq.onclick=function(){
    var txt=$("customQ").value.trim();
    if(!txt){toast("先寫題目再送出 ✍️");return;}
    sendAction({type:"pickQuestion",target:state.pickQueue[0],level:pickLevelSel.level,customText:txt});
  };
  var hrq=$("hostRandomQBtn");
  if(hrq)hrq.onclick=function(){
    var target=state.pickQueue[0],ch=state.choices[target],bank=bankOf(ch.type);
    var cap=1+Math.floor(Math.random()*3);
    var opts=questionPool(ch.type).filter(function(ix){
      return bank[ix][1]<=cap&&usedOf(ch.type).indexOf(ix)<0;
    });
    if(opts.length){
      handleAction(myId,{type:"pickQuestion",target:target,level:cap,
        index:opts[Math.floor(Math.random()*opts.length)]});
    }
  };
  document.querySelectorAll("[data-resolve]").forEach(function(b){
    b.onclick=function(){
      sendAction({type:"resolve",how:b.getAttribute("data-resolve"),
        target:b.getAttribute("data-target")});
    };
  });
  document.querySelectorAll("[data-swap]").forEach(function(b){
    b.onclick=function(){sendAction({type:"swap"});};
  });
  document.querySelectorAll("[data-key]").forEach(function(b){
    b.onclick=function(){
      var k=b.getAttribute("data-key");
      if(k==="C")keypadVal="";
      else if(k==="⌫")keypadVal=keypadVal.slice(0,-1);
      else if(keypadVal.length<3)keypadVal+=k;
      renderPanel();
    };
  });
  var pwBtn=$("pwGuessBtn");
  if(pwBtn)pwBtn.onclick=function(){
    var v=parseInt(keypadVal,10);
    if(isNaN(v)){toast("先輸入數字 🔢");return;}
    sendAction({type:"pwGuess",value:v});
  };
  var ucBtn=$("ucDescBtn");
  if(ucBtn)ucBtn.onclick=function(){
    var t=$("ucDescInput").value.trim();
    if(!t){toast("先寫描述再送出 🕵️");return;}
    sendAction({type:"ucDescribe",text:t});
  };
  document.querySelectorAll("[data-ucvote]").forEach(function(b){
    b.onclick=function(){sendAction({type:"ucVote",target:b.getAttribute("data-ucvote")});};
  });
  document.querySelectorAll("[data-either]").forEach(function(b){
    b.onclick=function(){sendAction({type:"eitherVote",value:b.getAttribute("data-either")});};
  });
  var dgBtn=$("descGuessBtn");
  if(dgBtn)dgBtn.onclick=function(){
    var t=$("descGuessInput").value.trim();
    if(!t){toast("先輸入猜測 🗣️");return;}
    sendAction({type:"descGuess",text:t});
  };
  document.querySelectorAll("[data-kingnum]").forEach(function(b){
    b.onclick=function(){kingSel.num=parseInt(b.getAttribute("data-kingnum"),10);renderPanel();};
  });
  document.querySelectorAll("[data-kingdrinks]").forEach(function(b){
    b.onclick=function(){kingSel.drinks=parseInt(b.getAttribute("data-kingdrinks"),10);renderPanel();};
  });
  var kcBtn=$("kingCmdBtn");
  if(kcBtn)kcBtn.onclick=function(){
    sendAction({type:"kingCommand",targetNum:kingSel.num,drinks:kingSel.drinks,
      text:$("kingCmdInput").value.trim()});
  };
  document.querySelectorAll(".endPartyBtn").forEach(function(b){
    b.onclick=function(){
      if(window.confirm("結束遊戲回大廳？"))hostEndGame();
    };
  });
  document.querySelectorAll(".continueBtn").forEach(function(b){
    b.onclick=function(){continueWithReturn(captureReturn());};
  });
  var pnBtn=$("partyNextBtn");if(pnBtn)pnBtn.onclick=function(){continueWithReturn(captureReturn());};
  var enBtn=$("eitherNextBtn");if(enBtn)enBtn.onclick=hostEitherNext;
  var dnBtn=$("descNextBtn");if(dnBtn)dnBtn.onclick=hostDescNext;
  var knBtn=$("kingNextBtn");if(knBtn)knBtn.onclick=startKingRound;
  document.querySelectorAll("[data-bombcount]").forEach(function(b){
    b.onclick=function(){sendAction({type:"bombCount",value:parseInt(b.getAttribute("data-bombcount"),10)});};
  });
  document.querySelectorAll("[data-pokercount]").forEach(function(b){
    b.onclick=function(){sendAction({type:"pokerCount",value:parseInt(b.getAttribute("data-pokercount"),10)});};
  });
  var dbNext=$("diceBombNextBtn");if(dbNext)dbNext.onclick=hostDiceBombNext;
  var pbNext=$("pokerBombNextBtn");if(pbNext)pbNext.onclick=hostPokerBombNext;
  document.querySelectorAll(".forceBombBtn").forEach(function(b){b.onclick=hostForceBomb;});
  document.querySelectorAll("[data-oldmaid]").forEach(function(b){
    b.onclick=function(){sendAction({type:"oldMaidDraw",
      index:parseInt(b.getAttribute("data-oldmaid"),10)});};
  });
  document.querySelectorAll(".forceOldMaidBtn").forEach(function(b){b.onclick=hostForceOldMaid;});
  var hfBtn=$("heartFlipBtn");
  if(hfBtn)hfBtn.onclick=function(){sendAction({type:"heartFlip"});};
  document.querySelectorAll(".heartSlapBtn").forEach(function(b){
    b.onclick=function(){sendAction({type:"heartSlap"});};
  });
  document.querySelectorAll(".forceHeartBtn").forEach(function(b){b.onclick=hostForceHeart;});
  document.querySelectorAll(".bombDiceMinus").forEach(function(bdMinus){bdMinus.onclick=function(){
    var n=state.phase==="diceBomb"&&state.diceBomb?state.diceBomb.order.length
      :(hostPartCount==="all"?activePlayers().length:hostPartCount);
    hostBombDice=Math.max(bombDiceRange(n).min,clampBombDice(n)-1);renderPanel();
  };});
  document.querySelectorAll(".bombDicePlus").forEach(function(bdPlus){bdPlus.onclick=function(){
    var n=state.phase==="diceBomb"&&state.diceBomb?state.diceBomb.order.length
      :(hostPartCount==="all"?activePlayers().length:hostPartCount);
    hostBombDice=Math.min(bombDiceRange(n).max,clampBombDice(n)+1);renderPanel();
  };});
  document.querySelectorAll("[data-seven]").forEach(function(b){
    b.onclick=function(){sendAction({type:"sevenAct",value:b.getAttribute("data-seven")});};
  });
  var imBtn=$("idiomBtn");
  if(imBtn)imBtn.onclick=function(){
    var t=$("idiomInput").value.trim();
    if(!t){toast("先輸入成語 🐉");return;}
    sendAction({type:"idiomAct",text:t});
  };
  var imPass=$("idiomPassBtn");
  if(imPass)imPass.onclick=function(){sendAction({type:"idiomAct",value:"pass"});};
  document.querySelectorAll("[data-quiz]").forEach(function(b){
    b.onclick=function(){
      sendAction({type:"quizAnswer",value:parseInt(b.getAttribute("data-quiz"),10)});
    };
  });
  var qnBtn=$("quizNextBtn");if(qnBtn)qnBtn.onclick=hostQuizNext;
  var dg2Btn=$("drawGuessBtn");
  if(dg2Btn)dg2Btn.onclick=function(){
    var t=$("drawGuessInput").value.trim();
    if(!t){toast("先輸入猜測 🎨");return;}
    sendAction({type:"drawGuess",text:t});
  };
  var dn2Btn=$("drawNextBtn");if(dn2Btn)dn2Btn.onclick=hostDrawNext;
  var dcBtn=$("drawClearBtn");
  if(dcBtn)dcBtn.onclick=function(){sendAction({type:"drawStroke",clear:true});};
  var dcv=$("drawCanvas");
  if(dcv&&state.phase==="draw"&&state.draw){
    var dctx=dcv.getContext("2d");
    dctx.lineWidth=4;dctx.lineCap="round";dctx.lineJoin="round";dctx.strokeStyle="#222";
    (state.draw.strokes||[]).forEach(function(pts){
      if(!pts.length)return;
      dctx.beginPath();dctx.moveTo(pts[0][0],pts[0][1]);
      pts.forEach(function(pt){dctx.lineTo(pt[0],pt[1]);});
      dctx.stroke();
    });
    if(state.draw.drawerId===myId&&!state.draw.revealed){
      var drawing=false,curStroke=[];
      var pos=function(e){
        var r=dcv.getBoundingClientRect();
        return [(e.clientX-r.left)/r.width*300,(e.clientY-r.top)/r.height*300];
      };
      dcv.onpointerdown=function(e){
        drawing=true;curStroke=[pos(e)];
        dctx.beginPath();dctx.moveTo(curStroke[0][0],curStroke[0][1]);
        try{dcv.setPointerCapture(e.pointerId);}catch(err){}
      };
      dcv.onpointermove=function(e){
        if(!drawing)return;
        var pt=pos(e);curStroke.push(pt);
        dctx.lineTo(pt[0],pt[1]);dctx.stroke();
        if(curStroke.length>=40){
          sendAction({type:"drawStroke",points:curStroke});
          curStroke=[pt];
        }
      };
      dcv.onpointerup=dcv.onpointercancel=function(){
        if(!drawing)return;drawing=false;
        if(curStroke.length)sendAction({type:"drawStroke",points:curStroke});
        curStroke=[];
      };
    }
  }
  var esBtn=$("elimSpinBtn");if(esBtn)esBtn.onclick=hostElimSpin;
  var avBtn=$("avgBtn");
  if(avBtn)avBtn.onclick=function(){
    var v=parseInt(keypadVal,10);
    if(isNaN(v)||v<0||v>100){toast("輸入 0 ~ 100 的數字 🎯");return;}
    sendAction({type:"avgPick",value:v});
  };
  var anBtn=$("avgNextBtn");if(anBtn)anBtn.onclick=hostAvgNext;
  var lqm=$("liarQtyMinus"),lqp=$("liarQtyPlus");
  if(lqm)lqm.onclick=function(){liarSel.qty=Math.max(1,liarSel.qty-1);renderPanel();};
  if(lqp)lqp.onclick=function(){liarSel.qty=Math.min(liarTotalDice(),liarSel.qty+1);renderPanel();};
  document.querySelectorAll("[data-liarface]").forEach(function(b){
    b.onclick=function(){liarSel.face=parseInt(b.getAttribute("data-liarface"),10);renderPanel();};
  });
  var lbBtn=$("liarBidBtn");
  if(lbBtn)lbBtn.onclick=function(){
    sendAction({type:"liarBid",qty:liarSel.qty,face:liarSel.face});
  };
  var lcBtn=$("liarChallengeBtn");
  if(lcBtn)lcBtn.onclick=function(){sendAction({type:"liarChallenge"});};
  var lnBtn=$("liarNextBtn");if(lnBtn)lnBtn.onclick=hostLiarNext;
  var nr=$("nextRoundBtn");if(nr)nr.onclick=function(){continueAfterPenalty();};
  var sk=$("skipRoundBtn");if(sk)sk.onclick=function(){continueAfterPenalty();};
}

/* ============ 首頁小遊戲區（單人、不用進房間） ============ */
var MINI_GAMES=[
  {key:"dice",emoji:"🎲",label:"擲骰子",desc:"選顆數擲出總點數"},
  {key:"poker",emoji:"🃏",label:"抽撲克牌",desc:"抽一張或五張"},
  {key:"reaction",emoji:"⚡",label:"反應時間",desc:"變綠立刻按，計毫秒"},
  {key:"tap",emoji:"👆",label:"連點次數",desc:"10 秒能點幾下"},
  {key:"coin",emoji:"🪙",label:"拋硬幣",desc:"正面還是反面"},
  {key:"rps",emoji:"✊",label:"猜拳",desc:"跟電腦對決計分"},
  {key:"lucky",emoji:"🔢",label:"幸運數字",desc:"自訂範圍抽一個數"},
  {key:"memory",emoji:"🧠",label:"記憶翻牌",desc:"翻出 6 對相同圖案"}
];
var miniTimers=[],miniState={};
function miniClearTimers(){
  miniTimers.forEach(function(t){clearTimeout(t);clearInterval(t);});
  miniTimers=[];
}
function miniBest(key,val,lowerBetter){
  var k="mini-best-"+key,cur=null;
  try{cur=localStorage.getItem(k);}catch(e){}
  if(val!=null&&(cur==null||(lowerBetter?val<+cur:val>+cur))){
    try{localStorage.setItem(k,String(val));}catch(e){}
    return val;
  }
  return cur==null?null:+cur;
}
function miniOpen(key){
  miniClearTimers();miniState={};
  var grid=$("miniGrid"),play=$("miniPlay");
  if(!grid||!play)return;
  grid.hidden=true;play.hidden=false;
  var g=MINI_GAMES.filter(function(x){return x.key===key;})[0];
  play.innerHTML='<div class="mini-stage"><h3 style="margin:0;">'+g.emoji+" "+g.label+"</h3>"
    +'<div class="mini-body"></div>'
    +'<div class="mini-row"><button class="btn-ghost" id="miniBackBtn">← 回小遊戲區</button></div></div>';
  $("miniBackBtn").onclick=function(){
    miniClearTimers();play.hidden=true;play.innerHTML="";grid.hidden=false;
  };
  var body=play.querySelector(".mini-body");
  if(key==="dice")miniDice(body);
  else if(key==="poker")miniPoker(body);
  else if(key==="reaction")miniReaction(body);
  else if(key==="tap")miniTap(body);
  else if(key==="coin")miniCoin(body);
  else if(key==="rps")miniRps(body);
  else if(key==="lucky")miniLucky(body);
  else if(key==="memory")miniMemory(body);
}
function miniDice(body){
  var count=2;
  body.innerHTML='<div class="mini-display" id="miniDiceFaces">🎲🎲</div>'
    +'<p class="hint" id="miniDiceTotal">選顆數後按擲骰子</p>'
    +'<div class="stepper"><button id="miniDiceMinus" aria-label="減少骰子">−</button>'
    +'<span class="n" id="miniDiceCount">2 顆</span>'
    +'<button id="miniDicePlus" aria-label="增加骰子">＋</button></div>'
    +'<button class="btn-gold big-btn" id="miniDiceRoll">🎲 擲骰子</button>';
  function setCount(n){
    count=Math.max(1,Math.min(6,n));
    $("miniDiceCount").textContent=count+" 顆";
  }
  $("miniDiceMinus").onclick=function(){setCount(count-1);};
  $("miniDicePlus").onclick=function(){setCount(count+1);};
  $("miniDiceRoll").onclick=function(){
    var facesEl=$("miniDiceFaces"),totalEl=$("miniDiceTotal"),ticks=0;
    var finalDice=[],finalTotal=0;
    for(var i=0;i<count;i++){var fd=1+Math.floor(Math.random()*6);finalDice.push(fd);finalTotal+=fd;}
    hostMiniCast("dice",{dice:finalDice});
    miniClearTimers();
    var iv=setInterval(function(){
      ticks++;
      var dice=ticks>=10?finalDice:finalDice.map(function(){return 1+Math.floor(Math.random()*6);});
      facesEl.innerHTML=dice.map(function(d){return diceHTML(d,"die-lg");}).join("");
      if(ticks>=10){
        clearInterval(iv);
        SFX.play("spinStop");
        totalEl.innerHTML=count+" 顆總點數 <b style=\"color:var(--gold)\">"+finalTotal+"</b> 點";
      }
    },70);
    miniTimers.push(iv);
  };
}
function miniPoker(body){
  body.innerHTML='<div class="mini-cards" id="miniPokerCards">'
    +'<div class="mini-pcard"><div class="pc-rank">?</div><div class="pc-suit">🎉</div></div></div>'
    +'<p class="hint" id="miniPokerHint">抽一張看看手氣，或一次抽五張</p>'
    +'<div class="mini-row"><button class="btn-gold" id="miniPokerOne">🃏 抽一張</button>'
    +'<button class="btn-red" id="miniPokerFive">🃏 抽五張</button></div>';
  function draw(n){
    var deck=[];
    for(var r=1;r<=13;r++)for(var s=0;s<4;s++)deck.push({rank:r,suit:s});
    deck=shuffle(deck);
    var cards=deck.slice(0,n);
    $("miniPokerCards").innerHTML=cards.map(function(c){
      var red=c.suit===1||c.suit===2;
      return '<div class="mini-pcard'+(red?" red-suit":"")+'"><div class="pc-rank">'
        +pokerRankLabel(c.rank)+'</div><div class="pc-suit">'+SUITS[c.suit]+"</div></div>";
    }).join("");
    $("miniPokerHint").textContent="抽到："+cards.map(pokerCardLabel).join("、");
    hostMiniCast("poker",{cards:cards});
  }
  $("miniPokerOne").onclick=function(){draw(1);};
  $("miniPokerFive").onclick=function(){draw(5);};
}
function miniReaction(body){
  var best=miniBest("reaction",null,true);
  body.innerHTML='<button class="mini-pad idle" id="miniReactionPad">⚡ 點我開始<br><small>等變綠色再按，越快越好</small></button>'
    +'<p class="hint" id="miniReactionHint">'+(best?"最佳紀錄 "+best+" ms":"還沒有紀錄，來測一次！")+"</p>";
  var pad=$("miniReactionPad"),stage="idle",goAt=0;
  pad.onclick=function(){
    if(stage==="idle"||stage==="done"){
      stage="wait";pad.className="mini-pad wait";
      pad.innerHTML="🔴 等變綠色…<br><small>搶跑就失敗喔</small>";
      miniClearTimers();
      var t=setTimeout(function(){
        stage="go";goAt=Date.now();pad.className="mini-pad go";SFX.play("go");
        pad.innerHTML="🟢 按！！";
      },1500+Math.random()*2500);
      miniTimers.push(t);
    }else if(stage==="wait"){
      miniClearTimers();stage="done";pad.className="mini-pad idle";SFX.play("wrong");
      pad.innerHTML="😅 搶跑了！<br><small>點我再試一次</small>";
    }else if(stage==="go"){
      var ms=Date.now()-goAt;stage="done";pad.className="mini-pad idle";SFX.play("correct");
      var b=miniBest("reaction",ms,true);
      pad.innerHTML="⚡ "+ms+" ms<br><small>點我再測一次</small>";
      $("miniReactionHint").textContent="最佳紀錄 "+b+" ms"+(b===ms?"（新紀錄 🎉）":"");
    }
  };
}
function miniTap(body){
  var best=miniBest("tap",null,false);
  body.innerHTML='<button class="mini-pad idle" id="miniTapPad">👆 點我開始<br><small>10 秒連點挑戰</small></button>'
    +'<p class="hint" id="miniTapHint">'+(best?"最佳紀錄 "+best+" 下":"還沒有紀錄，來挑戰！")+"</p>";
  var pad=$("miniTapPad"),stage="idle",count=0,endsAt=0;
  pad.onclick=function(){
    if(stage==="idle"||stage==="done"){
      stage="run";count=1;endsAt=Date.now()+10000;
      pad.className="mini-pad go";
      pad.innerHTML="👆 "+count+"<br><small>剩下 10.0 秒，快點！</small>";
      miniClearTimers();
      var iv=setInterval(function(){
        var remain=endsAt-Date.now();
        if(remain<=0){
          clearInterval(iv);stage="done";pad.className="mini-pad idle";
          SFX.play("win");
          var b=miniBest("tap",count,false);
          pad.innerHTML="🏁 "+count+" 下<br><small>點我再挑戰一次</small>";
          $("miniTapHint").textContent="最佳紀錄 "+b+" 下"+(b===count?"（新紀錄 🎉）":"");
        }else{
          pad.innerHTML="👆 "+count+"<br><small>剩下 "+(remain/1000).toFixed(1)+" 秒，快點！</small>";
        }
      },100);
      miniTimers.push(iv);
    }else if(stage==="run"&&Date.now()<endsAt){
      count++;
      pad.innerHTML="👆 "+count+"<br><small>剩下 "+((endsAt-Date.now())/1000).toFixed(1)+" 秒，快點！</small>";
    }
  };
}
function miniCoin(body){
  body.innerHTML='<div class="mini-display" id="miniCoinFace">🪙</div>'
    +'<p class="hint" id="miniCoinHint">正面還是反面，交給命運</p>'
    +'<button class="btn-gold big-btn" id="miniCoinFlip">🪙 拋硬幣</button>';
  var heads=0,tails=0;
  $("miniCoinFlip").onclick=function(){
    var faceEl=$("miniCoinFace"),ticks=0;
    var finalHead=Math.random()<0.5;
    hostMiniCast("coin",{isHead:finalHead});
    miniClearTimers();
    var iv=setInterval(function(){
      faceEl.textContent=ticks%2?"🌕":"🌑";
      ticks++;
      if(ticks>=10){
        clearInterval(iv);
        var isHead=finalHead;
        if(isHead)heads++;else tails++;
        SFX.play("coin");
        faceEl.textContent=isHead?"🌕":"🌑";
        $("miniCoinHint").innerHTML="結果：<b style=\"color:var(--gold)\">"
          +(isHead?"正面":"反面")+"</b>（累計 正面 "+heads+" · 反面 "+tails+"）";
      }
    },70);
    miniTimers.push(iv);
  };
}
function miniRps(body){
  var score={win:0,lose:0,draw:0};
  body.innerHTML='<div class="mini-display" id="miniRpsFace">✊ ✌️ ✋</div>'
    +'<p class="hint" id="miniRpsHint">選一個出拳，跟電腦對決</p>'
    +'<div class="rps">'+Object.keys(RPS).map(function(k){
        return '<button data-minirps="'+k+'"><span class="hand">'+RPS[k].hand+"</span>"+RPS[k].label+"</button>";
      }).join("")+"</div>";
  var beats={rock:"scissors",scissors:"paper",paper:"rock"};
  body.querySelectorAll("[data-minirps]").forEach(function(b){
    b.onclick=function(){
      var mine=b.getAttribute("data-minirps");
      var keys=Object.keys(RPS);
      var cpu=keys[Math.floor(Math.random()*3)];
      var result=mine===cpu?"平手 🤝":beats[mine]===cpu?"你贏了 🎉":"電腦贏了 😅";
      if(mine===cpu){score.draw++;SFX.play("pop");}
      else if(beats[mine]===cpu){score.win++;SFX.play("correct");}
      else{score.lose++;SFX.play("wrong");}
      $("miniRpsFace").textContent=RPS[mine].hand+" vs "+RPS[cpu].hand;
      hostMiniCast("rps",{mine:mine,cpu:cpu});
      $("miniRpsHint").innerHTML="你出 "+RPS[mine].label+"，電腦出 "+RPS[cpu].label
        +"：<b style=\"color:var(--gold)\">"+result+"</b>（"+score.win+" 勝 "+score.lose+" 敗 "+score.draw+" 和）";
    };
  });
}
function miniLucky(body){
  body.innerHTML='<div class="mini-display" id="miniLuckyNum">🔢</div>'
    +'<div class="mini-range"><input type="text" id="miniLuckyMin" inputmode="numeric" value="1" aria-label="最小值">'
    +'<span>~</span><input type="text" id="miniLuckyMax" inputmode="numeric" value="100" aria-label="最大值"></div>'
    +'<button class="btn-gold big-btn" id="miniLuckyDraw">🔢 抽幸運數字</button>';
  $("miniLuckyDraw").onclick=function(){
    var min=parseInt($("miniLuckyMin").value,10),max=parseInt($("miniLuckyMax").value,10);
    if(isNaN(min)||isNaN(max)){toast("先輸入數字範圍 🔢");return;}
    if(min>max){var t=min;min=max;max=t;}
    var el=$("miniLuckyNum"),ticks=0;
    var finalVal=min+Math.floor(Math.random()*(max-min+1));
    hostMiniCast("lucky",{value:finalVal,min:min,max:max});
    miniClearTimers();
    var iv=setInterval(function(){
      ticks++;
      el.textContent=ticks>=12?finalVal:min+Math.floor(Math.random()*(max-min+1));
      if(ticks>=12){clearInterval(iv);SFX.play("spinStop");}
    },60);
    miniTimers.push(iv);
  };
}
function miniMemory(body){
  var emojis=["🍎","🍌","🍇","🍓","🍑","🍍"];
  var deck=shuffle(emojis.concat(emojis));
  var open=[],done={},moves=0,lock=false,startAt=Date.now();
  body.innerHTML='<p class="hint" id="miniMemoryHint">翻開兩張一樣的圖案配對，共 6 對</p>'
    +'<div class="mini-memory" id="miniMemoryGrid">'
    +deck.map(function(e,i){
        return '<button data-minimem="'+i+'" aria-label="翻牌">❓</button>';
      }).join("")+"</div>"
    +'<button class="btn-ghost" id="miniMemoryReset">🔄 重新洗牌</button>';
  $("miniMemoryReset").onclick=function(){miniMemory(body);};
  body.querySelectorAll("[data-minimem]").forEach(function(b){
    b.onclick=function(){
      var i=parseInt(b.getAttribute("data-minimem"),10);
      if(lock||done[i]||open.indexOf(i)>=0)return;
      b.textContent=deck[i];b.classList.add("open");open.push(i);
      if(open.length<2)return;
      moves++;
      var a=open[0],c=open[1];open=[];
      if(deck[a]===deck[c]){
        done[a]=done[c]=true;
        body.querySelectorAll("[data-minimem]").forEach(function(x){
          var xi=parseInt(x.getAttribute("data-minimem"),10);
          if(xi===a||xi===c)x.classList.add("done");
        });
        var pairs=Object.keys(done).length/2;
        SFX.play(pairs>=6?"win":"correct");
        if(pairs>=6){
          var sec=Math.round((Date.now()-startAt)/1000);
          $("miniMemoryHint").innerHTML="🎉 全部配對完成！用了 "+moves+" 步、"+sec+" 秒";
        }else $("miniMemoryHint").textContent="配對成功！已完成 "+pairs+"／6 對（"+moves+" 步）";
      }else{
        SFX.play("wrong");
        lock=true;
        var t=setTimeout(function(){
          body.querySelectorAll("[data-minimem]").forEach(function(x){
            var xi=parseInt(x.getAttribute("data-minimem"),10);
            if(xi===a||xi===c){x.textContent="❓";x.classList.remove("open");}
          });
          lock=false;
        },750);
        miniTimers.push(t);
      }
    };
  });
}

/* 主持人廣播小遊戲仲裁：結果由主持人產生並同步給所有人（含電視觀戰） */
var miniCastMode=false,miniCastSeenNonce=0;
function miniCastActive(){return miniCastMode&&role==="host"&&!!state;}
function hostMiniCast(key,data){
  if(!miniCastActive())return;
  state.miniCast={key:key,data:data,nonce:Date.now()};
  broadcast();miniCastSync();
}
function miniCastResultHtml(cast){
  var d=cast.data||{};
  if(cast.key==="dice"){
    var total=d.dice.reduce(function(s,x){return s+x;},0);
    return d.dice.map(function(x){return diceHTML(x,"die-lg");}).join("")
      +'<div class="cast-result">'+d.dice.length+' 顆總點數 <b style="color:var(--gold)">'+total+'</b> 點</div>';
  }
  if(cast.key==="coin")return '<div style="font-size:64px;">'+(d.isHead?"🌕":"🌑")+'</div>'
    +'<div class="cast-result">結果：<b style="color:var(--gold)">'+(d.isHead?"正面":"反面")+'</b></div>';
  if(cast.key==="poker")return '<div class="mini-cards">'+d.cards.map(function(c){
      var red=c.suit===1||c.suit===2;
      return '<div class="mini-pcard'+(red?" red-suit":"")+'"><div class="pc-rank">'
        +pokerRankLabel(c.rank)+'</div><div class="pc-suit">'+SUITS[c.suit]+"</div></div>";
    }).join("")+'</div><div class="cast-result">抽到：'
    +d.cards.map(pokerCardLabel).join("、")+"</div>";
  if(cast.key==="lucky")return '<div style="font-size:64px;font-weight:900;">'+d.value+'</div>'
    +'<div class="cast-result">範圍 '+d.min+" ~ "+d.max+"</div>";
  if(cast.key==="rps")return '<div style="font-size:56px;">'+RPS[d.mine].hand+" vs "+RPS[d.cpu].hand+"</div>"
    +'<div class="cast-result">主持人出 '+RPS[d.mine].label+"，電腦出 "+RPS[d.cpu].label+"</div>";
  return "";
}
var MINI_CAST_LABEL={dice:"🎲 擲骰子",coin:"🪙 拋硬幣",poker:"🃏 抽撲克牌",lucky:"🔢 幸運數字",rps:"✊ 猜拳"};
function miniCastSync(){
  var view=$("miniCastView");if(!view)return;
  var cast=state?state.miniCast:null;
  var btn=$("miniCastBtn");
  if(btn){
    btn.hidden=role!=="host"||!state;
    btn.textContent="📡 廣播給所有人："+(miniCastMode?"開（仲裁中）":"關");
    btn.classList.toggle("cast-on",miniCastMode);
  }
  if(!cast){view.hidden=true;view.innerHTML="";return;}
  view.hidden=false;
  view.innerHTML='<div class="cast-title">📡 主持人廣播仲裁 · '
    +(MINI_CAST_LABEL[cast.key]||cast.key)+"</div>"+miniCastResultHtml(cast);
  if(cast.nonce!==miniCastSeenNonce){
    miniCastSeenNonce=cast.nonce;
    if(role!=="host"&&!miniOverlayOpen)miniOverlayShow();
    SFX.play("spinStop");
  }
}
/* 房間內懸浮小遊戲：覆蓋層共用首頁小遊戲模組（搬 DOM，不複製程式） */
var miniOverlayOpen=false,miniHomeParent=null,miniHomeNext=null;
function miniFabSync(idle){
  var fab=$("miniFab");if(!fab)return;
  fab.hidden=!idle;
  if(!idle&&miniOverlayOpen)miniOverlayClose();
}
function miniOverlayShow(){
  var panel=$("miniPanel"),slot=$("miniSlot");
  if(!panel||!slot)return;
  if(!miniHomeParent){miniHomeParent=panel.parentNode;miniHomeNext=panel.nextSibling;}
  slot.appendChild(panel);
  panel.hidden=false;
  $("miniCloseBtn").textContent=state?"✕ 回到房間":"✕ 關閉";
  $("miniOverlay").hidden=false;miniOverlayOpen=true;
}
function miniOverlayClose(){
  var panel=$("miniPanel");
  miniClearTimers();
  if(panel){panel.hidden=true;
    if(miniHomeParent)miniHomeParent.insertBefore(panel,miniHomeNext);}
  var ov=$("miniOverlay");if(ov)ov.hidden=true;
  miniOverlayOpen=false;
}
(function initMiniFab(){
  var fab=$("miniFab");if(!fab)return;
  fab.onclick=miniOverlayShow;
  $("miniCastBtn").onclick=function(){
    miniCastMode=!miniCastMode;
    if(!miniCastMode&&state&&state.miniCast){
      state.miniCast=null;broadcast();
    }
    miniCastSync();
    toast(miniCastMode?"📡 廣播開啟：你玩的骰子／硬幣／撲克／幸運數字／猜拳結果會同步給所有人"
      :"📡 廣播關閉");
  };
  $("miniCloseBtn").onclick=miniOverlayClose;
  $("miniOverlay").addEventListener("click",function(e){
    if(e.target===this)miniOverlayClose();
  });
})();
(function initMiniGames(){
  var grid=$("miniGrid");
  if(!grid)return;
  grid.innerHTML=MINI_GAMES.map(function(g){
    return '<button class="mini-card" data-mini="'+g.key+'"><span class="mini-emoji">'
      +g.emoji+"</span>"+g.label+"<small>"+g.desc+"</small></button>";
  }).join("");
  grid.querySelectorAll("[data-mini]").forEach(function(b){
    b.onclick=function(){miniOpen(b.getAttribute("data-mini"));};
  });
})();

/* ============ 音效開關 / 電視觀戰入口綁定 ============ */
SFX.refreshToggles();
$("tvJoinBtn").onclick=function(){
  joinSpectator($("tvRoomInput").value.trim());
};
$("tvRoomInput").addEventListener("keydown",function(e){
  if(e.key==="Enter")joinSpectator($("tvRoomInput").value.trim());
});
$("tvLeaveBtn").onclick=function(){leaveSpectator();};
$("tvRetryBtn").onclick=function(){
  tvTries=0;joinSpectator(tvCode||$("tvRoomInput").value.trim());
};
$("tvLinkBtn").onclick=function(){
  var code=state?state.roomCode:"";
  var url=location.origin+location.pathname+"?tv="+encodeURIComponent(code);
  if(navigator.clipboard&&navigator.clipboard.writeText){
    navigator.clipboard.writeText(url).then(
      function(){toast("電視觀戰連結複製好了，在電視瀏覽器開啟就能看 📺");},
      function(){toast(url,6000);});
  }else toast(url,6000);
};
/* 電視遙控器：方向鍵在觀戰畫面按鈕間移動焦點，OK/Enter 原生觸發 */
document.addEventListener("keydown",function(e){
  if(!document.body.classList.contains("tv-mode"))return;
  if(["ArrowRight","ArrowLeft","ArrowDown","ArrowUp"].indexOf(e.key)<0)return;
  e.preventDefault();
  var btns=Array.prototype.filter.call(
    document.querySelectorAll("#tvView button"),
    function(b){return !b.hidden&&!b.disabled;});
  if(!btns.length)return;
  var idx=btns.indexOf(document.activeElement);
  var dir=(e.key==="ArrowRight"||e.key==="ArrowDown")?1:-1;
  var next=idx<0?btns[0]:btns[(idx+dir+btns.length)%btns.length];
  next.focus();
});
/* 網址 ?tv=123456 / ?spectate=123456 直達電視觀戰（等 PeerJS 載入） */
(function(){
  var m=location.search.match(/[?&](?:tv|spectate)=(\d{6})/);
  if(!m)return;
  $("tvRoomInput").value=m[1];
  var waited=0;
  (function waitPeer(){
    if(typeof Peer!=="undefined"){joinSpectator(m[1]);return;}
    waited+=200;
    if(waited<15000)setTimeout(waitPeer,200);
    else showTvScreen("連線元件載入失敗，請檢查網路後重新整理 📺");
  })();
})();

/* ============ 6 風格切換器（html[data-style]+data-theme，移植自 LifeHub） ============
   只改介面風格 token，不碰節日主題（applyTheme 的 inline 變數）與遊戲邏輯。 */
(function(){
  var STYLES=["cute","tech","literary","industrial","minimal","retro"];
  var toggle=document.getElementById("styleToggle"),menu=document.getElementById("styleMenu");
  if(!toggle||!menu)return;
  function applyStyle(style,theme){
    if(STYLES.indexOf(style)<0)style="minimal";
    if(theme!=="light"&&theme!=="dark")theme="dark";
    document.documentElement.dataset.style=style;
    document.documentElement.dataset.theme=theme;
    try{localStorage.setItem("game-style",style);localStorage.setItem("game-theme",theme);}catch(e){}
    var opts=menu.querySelectorAll("[data-style-option]");
    for(var i=0;i<opts.length;i++)opts[i].setAttribute("aria-checked",String(opts[i].getAttribute("data-style-option")===style));
    var lab=document.getElementById("styleThemeLabel");
    if(lab)lab.textContent=theme==="dark"?"深色模式":"淺色模式";
  }
  applyStyle(document.documentElement.dataset.style,document.documentElement.dataset.theme);
  function closeMenu(){menu.hidden=true;toggle.setAttribute("aria-expanded","false");}
  toggle.addEventListener("click",function(e){
    e.stopPropagation();
    var open=menu.hidden;menu.hidden=!open;
    toggle.setAttribute("aria-expanded",String(open));
  });
  menu.addEventListener("click",function(e){
    var b=e.target.closest?e.target.closest("[data-style-option]"):null;
    if(b){applyStyle(b.getAttribute("data-style-option"),document.documentElement.dataset.theme);closeMenu();return;}
    if(e.target.closest&&e.target.closest("#styleThemeToggle")){
      applyStyle(document.documentElement.dataset.style,
        document.documentElement.dataset.theme==="dark"?"light":"dark");
    }
  });
  document.addEventListener("click",function(e){
    if(!menu.hidden&&!(e.target.closest&&e.target.closest(".style-switcher")))closeMenu();
  });
  document.addEventListener("keydown",function(e){
    if(e.key==="Escape"&&!menu.hidden){closeMenu();toggle.focus();}
  });
})();

/* PWA 浮動重新整理：只在首頁顯示，進房間自動隱藏 */
if(navigator.standalone===true||matchMedia("(display-mode: standalone)").matches){
  var reloadBtn=document.createElement("button");
  reloadBtn.type="button";reloadBtn.className="pwa-reload-btn";reloadBtn.innerHTML='<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>';
  reloadBtn.setAttribute("aria-label","重新整理");reloadBtn.title="重新整理";
  reloadBtn.addEventListener("click",function(){try{sessionStorage.setItem("game-splash-force","1")}catch(e){}location.reload();});
  document.body.appendChild(reloadBtn);
  document.body.classList.toggle("at-home",!state&&role!=="spectator");
}
