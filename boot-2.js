/* 風格切換防閃爍：CSS 載入前先套用 localStorage 的 data-style/data-theme */
(function(){try{
  var s=localStorage.getItem("game-style"),t=localStorage.getItem("game-theme");
  document.documentElement.dataset.style=["cute","tech","literary","industrial","minimal","retro"].indexOf(s)>=0?s:"minimal";
  document.documentElement.dataset.theme=(t==="light"||t==="dark")?t:"dark";
}catch(e){document.documentElement.dataset.style="minimal";document.documentElement.dataset.theme="dark";}})();
