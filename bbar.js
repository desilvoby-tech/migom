/* bbar (30.11.2026): нижние кнопки на телефоне, как на s.onliner.by.
   Листаешь вниз — прячутся, вверх — сразу появляются. Чтобы отключить — удалить блок bbar в конце config.js */
(function(){
  if(document.getElementById("bbar"))return;
  var css=document.createElement("style");
  css.textContent='#bbar{display:none}'
   +'@media(max-width:760px){'
   +'#bbar{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:50;gap:6px;padding:6px 6px calc(6px + env(safe-area-inset-bottom));transition:transform .2s ease;will-change:transform}'
   +'#bbar.off{transform:translateY(110%)}#bbar[hidden]{display:none}'
   +'#bbar a{flex:1 1 0;display:flex;align-items:center;justify-content:center;height:44px;border-radius:4px;font:700 15px/1 "Nunito",system-ui,sans-serif;text-decoration:none;white-space:nowrap;padding:0 8px;box-shadow:0 1px 3px rgba(0,0,0,.12)}'
   +'#bbar .b1{background:#4BAE2F;color:#fff}#bbar .b1:active{background:#3E9726}'
   +'#bbar .b2{background:#EBECEE;color:#4A505C}#bbar .b2:active{background:#DCDEE2}'
   +'#bbar.one{justify-content:center}#bbar.one a.b1{flex:0 0 calc(50% - 9px)}'+'body.bb{padding-bottom:62px}'
   +'.pf-sticky{display:none!important}'
   +'body.bb header a.btn[href$="#new"],body.bb .hero .become{display:none!important}'
   +'}';
  document.head.appendChild(css);
  var app=/\/app\.html$/.test(location.pathname);
  var bar=document.createElement("div");bar.id="bbar";
  bar.innerHTML='<a class="b1" href="/app.html#new">Разместить заказ</a><a class="b2" href="/app.html#reg">Стать исполнителем</a>';
  document.body.appendChild(bar);
  var b1=bar.querySelector(".b1");
  function sync(){
    var h=location.hash||"";
    /* 01.12: вошёл исполнитель — нижние кнопки не нужны; вошёл клиент — только «Разместить заказ» */
    var role="";try{role=localStorage.getItem("ds_role")||""}catch(e){}
    var b2=bar.querySelector(".b2");b2.hidden=!!role;b2.style.display=role?"none":"";
    /* 01.12 (поздно): клиент — одна кнопка «Разместить заказ» по центру, тоже прячется при прокрутке; на вкладке «Я исполнитель» — нет */
    var pro=document.body.classList.contains("pro-mode")||app&&/^#(pro|admin|reg)/.test(h);
    var hide=role==="master"&&!document.body.classList.contains("cl-mode")||pro||app&&/^#(new|login)/.test(h)||app&&h===""&&!role;
    bar.classList.toggle("one",!!role);
    bar.hidden=hide;document.body.classList.toggle("bb",!hide);
    if(app&&/^#m-/.test(h)){
      var s=document.querySelector(".pf-sticky");
      b1.textContent="Связаться";b1.href=s?s.getAttribute("href"):"/app.html#new";
    }else{b1.textContent="Разместить заказ";b1.href=app?"#new":"/app.html#new";}
    bar.classList.remove("off");
  }
  addEventListener("hashchange",function(){setTimeout(sync,50)});
  addEventListener("dsrole",sync);new MutationObserver(function(){sync()}).observe(document.body,{attributes:true,attributeFilter:["class"]});addEventListener("storage",function(e){if(e.key==="ds_role")sync()});
  if(app){var v=document.getElementById("view");if(v)new MutationObserver(function(){if(/^#m-/.test(location.hash))sync()}).observe(v,{childList:true});}
  sync();
  var last=scrollY,tick=false;
  addEventListener("scroll",function(){
    if(tick)return;tick=true;
    requestAnimationFrame(function(){
      var y=scrollY,d=y-last;
      if(y<40||d<-4)bar.classList.remove("off");
      else if(d>4)bar.classList.add("off");
      if(Math.abs(d)>4)last=y;
      tick=false;
    });
  },{passive:true});
})();
