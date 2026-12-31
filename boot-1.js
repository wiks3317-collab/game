/* LINE 內建瀏覽器：自動改用外部瀏覽器開啟（LINE 官方 openExternalBrowser 參數） */
(function(){
  try{
    var ua=navigator.userAgent||"";
    if(/\bLine\//i.test(ua)&&location.search.indexOf("openExternalBrowser=1")<0){
      var sep=location.search?"&":"?";
      location.replace(location.href.split("#")[0]+sep+"openExternalBrowser=1"+location.hash);
    }
  }catch(e){}
})();
