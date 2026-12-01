/* ydcat (01.12.2026): каталог на телефоне как на youdo.com —
   список разделов (значок, название, ›) → экран раздела: сверху лента всех разделов, ниже группы ›,
   затем услуги группы › → создание задания с этой услугой. Кнопка «Назад» телефона работает.
   Чтобы отключить — удалить блок ydcat в конце config.js */
(function(){
  var box=document.getElementById("cats");if(!box||!window.DCAT)return;
  var MQ=matchMedia("(max-width:760px)");
  var esc=function(t){return String(t==null?"":t).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})};
  var chev='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#B5B9C2" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
  var css=document.createElement("style");
  css.textContent='@media(max-width:760px){'
   +'#cats{display:block!important;margin:0 -4px}'
   +'#cats .cat{border-bottom:1px solid #E6E8EC!important}'
   +'#cats .cat summary{padding:14px 4px!important;gap:16px!important;font:500 1.12rem/1.3 "Nunito",system-ui,sans-serif!important;color:#2C313A}'
   +'#cats .cat summary:after{content:"";margin-left:auto;width:22px;height:22px;flex:none;background:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%23B5B9C2%27 stroke-width=%272%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27m9 6 6 6-6 6%27/%3E%3C/svg%3E") center/22px no-repeat;transform:none!important;border:0!important}'
   +'#cats .cat summary::-webkit-details-marker{display:none}'
   +'#cats .cat .cimg{width:46px!important;height:46px!important}'
   +'#cats .cat ul{display:none!important}'
   +'}'
   +'.ydc{position:fixed;inset:0;z-index:70;background:#fff;display:flex;flex-direction:column;transform:translateX(100%);transition:transform .22s ease}'
   +'.ydc.on{transform:none}'
   +'.ydc-h{display:flex;align-items:center;gap:6px;padding:10px 8px;border-bottom:1px solid #EEF0F3;min-height:60px}'
   +'.ydc-h button{width:44px;height:44px;border:0;background:none;display:grid;place-items:center;cursor:pointer;border-radius:10px;color:#141B2D}'
   +'.ydc-h b{font:800 1.15rem/1.2 "Nunito",system-ui,sans-serif;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
   +'.ydc-chips{display:flex;gap:10px;overflow-x:auto;padding:14px 16px;scroll-snap-type:x proximity;-webkit-overflow-scrolling:touch;scrollbar-width:none}'
   +'.ydc-chips::-webkit-scrollbar{display:none}'
   +'.ydc-chips button{flex:none;display:flex;align-items:center;gap:10px;height:64px;padding:0 18px 0 12px;border:1.5px solid #DADDE3;border-radius:14px;background:#fff;font:600 .98rem/1.2 "Nunito",system-ui,sans-serif;color:#2C313A;scroll-snap-align:start;cursor:pointer;max-width:240px;text-align:left}'
   +'.ydc-chips button img{width:36px;height:36px;object-fit:contain;flex:none}'
   +'.ydc-chips button.on{background:#EAF6E5;border-color:#4BAE2F;color:#2E7D1E}'
   +'.ydc-l{flex:1;overflow-y:auto;padding:0 20px 30px}'
   +'.ydc-l button{display:flex;align-items:center;width:100%;min-height:72px;padding:0;border:0;border-bottom:1px solid #E6E8EC;background:none;font:500 1.15rem/1.3 "Nunito",system-ui,sans-serif;color:#2C313A;text-align:left;cursor:pointer;gap:12px}'
   +'.ydc-l button span{flex:1}'
   +'.ydc-l .ydc-sub{font:800 1.05rem "Nunito",system-ui,sans-serif;color:#1F2430;padding:18px 0 6px;border-bottom:2px solid #4BAE2F;display:inline-block}'
   +'.ydc-l .ydc-all{color:#3E9726;font-weight:700}'
   +'body.ydc-lock{overflow:hidden}';
  document.head.appendChild(css);
  var D=window.DCAT;
  var ov=document.createElement("div");ov.className="ydc";ov.setAttribute("role","dialog");ov.setAttribute("aria-label","Выбор услуги");
  ov.innerHTML='<div class="ydc-h"><button type="button" class="ydc-back" aria-label="Назад"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg></button><b class="ydc-t">Услуги</b><button type="button" class="ydc-x" aria-label="Закрыть"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div><div class="ydc-chips"></div><div class="ydc-l"></div>';
  document.body.appendChild(ov);
  var chips=ov.querySelector(".ydc-chips"),list=ov.querySelector(".ydc-l"),title=ov.querySelector(".ydc-t");
  var st={s:0,g:-1},isOpen=false;
  chips.innerHTML=D.map(function(s,i){return '<button type="button" data-ys="'+i+'"><img src="/img/cats/'+esc(s.i)+'.webp?v=1" alt="" loading="lazy">'+esc(s.t)+'</button>'}).join("");
  function draw(){
    var s=D[st.s];title.textContent=st.g<0?s.t:s.c[st.g].t;
    chips.querySelectorAll("button").forEach(function(b){b.classList.toggle("on",+b.dataset.ys===st.s)});
    if(st.g<0){list.innerHTML=s.c.map(function(g,i){return '<button type="button" data-yg="'+i+'"><span>'+esc(g.t)+'</span>'+chev+'</button>'}).join("");}
    else{var g=s.c[st.g];list.innerHTML='<div class="ydc-sub">'+esc(g.t)+'</div>'+g.s.map(function(x){return '<button type="button" data-ysvc="'+esc(x.t)+'"><span>'+esc(x.t)+'</span>'+chev+'</button>'}).join("")
      +'<button type="button" class="ydc-all" data-ysvc=""><span>Нет нужного — описать своими словами</span>'+chev+'</button>';}
    list.scrollTop=0;
  }
  function open(i){st={s:i,g:-1};draw();if(!isOpen){isOpen=true;history.pushState({ydc:1},"");}ov.classList.add("on");document.body.classList.add("ydc-lock");var c=chips.querySelector(".on");if(c)c.scrollIntoView({inline:"center",block:"nearest"});}
  function hide(){isOpen=false;ov.classList.remove("on");document.body.classList.remove("ydc-lock");}
  function back(){if(st.g>=0){st.g=-1;draw();}else history.back();}
  addEventListener("popstate",function(){if(isOpen)hide()});
  ov.querySelector(".ydc-back").onclick=back;
  ov.querySelector(".ydc-x").onclick=function(){history.back()};
  chips.addEventListener("click",function(e){var b=e.target.closest("[data-ys]");if(!b)return;st={s:+b.dataset.ys,g:-1};draw();b.scrollIntoView({inline:"center",block:"nearest",behavior:"smooth"});});
  list.addEventListener("click",function(e){
    var g=e.target.closest("[data-yg]");if(g){st.g=+g.dataset.yg;draw();return}
    var v=e.target.closest("[data-ysvc]");if(!v)return;var svc=v.dataset.ysvc;
    hide();history.back();
    setTimeout(function(){if(svc&&typeof window.goOrder==="function")window.goOrder(svc);else if(svc)location.href="/app.html#new-"+encodeURIComponent(svc);else location.href="/app.html#new";},60);
  });
  /* разделы на главной: на телефоне — открывают экран раздела вместо раскрытия */
  box.addEventListener("click",function(e){
    if(!MQ.matches)return;var sm=e.target.closest(".cat summary");if(!sm)return;e.preventDefault();
    var all=[].slice.call(box.querySelectorAll(".cat"));var i=all.indexOf(sm.parentElement);if(i>=0&&D[i])open(i);
  },true);
  /* 01.12: поле поиска на главной при наборе поднимается вверх, чтобы варианты не прятались под клавиатурой */
  var hq=document.getElementById("heroQuery");
  if(hq){var lift=function(){if(innerWidth>760)return;setTimeout(function(){var hd=document.querySelector("header"),hh=hd?hd.getBoundingClientRect().bottom:0;var r=hq.getBoundingClientRect();var y=scrollY+r.top-Math.max(hh,0)-12;if(Math.abs(r.top-hh-12)>8)scrollTo({top:y,behavior:"smooth"});},250)};
    hq.addEventListener("focus",lift);hq.addEventListener("input",function(){var r=hq.getBoundingClientRect();if(r.top>innerHeight*0.35)lift()});hq.enterKeyHint="search";}
})();
