/* mhead (30.11.2026): шапка на телефоне как на zeon.by — справа ☰ (меню), слева от него значок профиля.
   Чтобы отключить — удалить блок mhead в конце config.js */
(function(){
  var head=document.querySelector("header"),logo=head&&head.querySelector("a.logo");
  if(!logo||head.querySelector(".mh"))return;
  if(!logo.querySelector("img")){var li=document.createElement("img");li.src="/logo.svg";li.alt="";li.width=32;li.height=32;li.style.cssText="width:32px;height:32px;flex:none";logo.prepend(li);if(getComputedStyle(logo).display!=="flex")logo.style.cssText+=";display:flex;align-items:center;gap:9px"}
  var row=logo.parentElement;row.classList.add("mh-row");
  var app=/\/app\.html$/.test(location.pathname);
  var ic=function(d){return '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>'};
  var css=document.createElement("style");
  css.textContent='.mh,.mh-menu,.mh-ov,.mh-pd{display:none}'
   +'@media(max-width:760px){'
   +'.mh-row{display:flex!important;align-items:center;flex-wrap:nowrap!important;gap:8px;width:100%;max-width:100%;box-sizing:border-box}'
   +'.mh-row>:not(.logo):not(.mh){display:none!important}'
   +'.mh{display:flex;align-items:center;gap:4px;margin-left:auto}'
   +'.mh a,.mh button{display:grid;place-items:center;width:48px;height:48px;border:0;background:none;color:#141B2D;cursor:pointer;border-radius:10px;padding:0;text-decoration:none}'
   +'.mh a:active,.mh button:active{background:#EEF1F5}'
   +'.mh .mh-b svg{width:34px;height:34px}'
   +'.mh-ov{position:fixed;inset:0;background:rgba(10,15,30,.45);z-index:60}.mh-ov.on{display:block}'
   +'.mh-menu{position:fixed;top:0;right:0;bottom:0;width:min(320px,86vw);background:#fff;z-index:61;overflow:auto;box-shadow:-8px 0 30px rgba(0,0,0,.18);transform:translateX(100%);transition:transform .22s ease;display:flex;flex-direction:column}'
   +'.mh-menu.on{transform:none}'
   +'.mh-menu .mh-top{display:flex;align-items:center;justify-content:space-between;padding:10px 10px 10px 18px;border-bottom:1px solid #E3E7EE;font:800 1.15rem "Nunito",sans-serif}'
   +'.mh-menu .mh-x{width:44px;height:44px;border:0;background:none;font-size:30px;line-height:1;color:#5B6478;cursor:pointer}'
   +'.mh-menu a,.mh-menu .mh-out{display:flex;align-items:center;min-height:50px;padding:0 18px;border:0;border-bottom:1px solid #F0F2F5;background:none;color:#141B2D;font:600 1rem "Nunito",system-ui,sans-serif;text-decoration:none;text-align:left;cursor:pointer;width:100%}'
   +'.mh-menu a.mh-g{color:#3E9726;font-weight:800}'
   +'.mh-menu .mh-ph{color:#5B6478}'
   +'.mh-menu .mh-out{color:#C23B2E}'
   +'body.mh-lock{overflow:hidden}'+'.mh-pd{position:fixed;right:8px;z-index:62;background:#fff;border:1px solid #E3E7EE;border-radius:12px;box-shadow:0 12px 32px rgba(16,26,51,.18);min-width:260px;padding:6px 0;display:none}.mh-pd.on{display:block}'+'.mh-pd a{display:flex;align-items:center;gap:12px;padding:12px 18px;color:#1F4E8C;text-decoration:none;font:600 1rem "Nunito",system-ui,sans-serif}.mh-pd a:active{background:#F4F6F9}'+'.mh-pd .mh-h{display:flex;align-items:center;gap:12px;padding:12px 18px 6px;color:#141B2D;font:800 1rem "Nunito",system-ui,sans-serif}'+'.mh-pd .mh-sub{padding-left:52px}.mh-pd hr{border:0;border-top:1px solid #E3E7EE;margin:6px 0}.mh-pd svg{width:24px;height:24px;flex:none;color:#5B6478}'
   +'}';
  document.head.appendChild(css);
  var box=document.createElement("div");box.className="mh";
  box.innerHTML='<button type="button" class="mh-p" aria-label="Профиль" aria-expanded="false">'+ic('<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>')+'</button>'
   +'<button type="button" class="mh-b" aria-label="Меню" aria-expanded="false">'+ic('<path d="M4 6h16M4 12h16M4 18h16"/>')+'</button>';
  row.appendChild(box);
  var L=[["/app.html#new","Создать задание","mh-g"],["/app.html#tasks","Найти задания"],["/app.html#masters","Исполнители"],["/uslugi/","Все услуги"],["/ceny","Цены на услуги"],["/app.html#me","Кабинет клиента"],["/app.html#pro","Кабинет исполнителя"],["/app.html#reg","Стать исполнителем"],["/#how","Как это работает"],["/#faq","Вопросы и ответы"],["/bezopasnost","Безопасность"],["tel:+375256160136","+375 (25) 616-01-36","mh-ph"]];
  var ov=document.createElement("div");ov.className="mh-ov";
  var mn=document.createElement("nav");mn.className="mh-menu";mn.setAttribute("aria-label","Меню");
  document.body.appendChild(ov);document.body.appendChild(mn);
  var btn=box.querySelector(".mh-b"),pb=box.querySelector(".mh-p");
  var si=function(d){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+d+'</svg>'};
  var pd=document.createElement("div");pd.className="mh-pd";pd.setAttribute("role","menu");
  pd.innerHTML='<div class="mh-h">'+si('<path d="M10 17l5-5-5-5"/><path d="M15 12H3"/><path d="M14 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5"/>')+'Войти / кабинет</div>'
   +'<a class="mh-sub" href="/app.html#me">Я клиент</a><a class="mh-sub" href="/app.html#pro">Я исполнитель</a>'
   +'<a href="/app.html#reg">'+si('<circle cx="12" cy="12" r="9"/><path d="M15 9.5c-.5-1-1.6-1.5-3-1.5-1.7 0-3 .8-3 2s1.3 1.7 3 2 3 .8 3 2-1.3 2-3 2c-1.4 0-2.5-.5-3-1.5M12 6v2M12 16v2"/>')+'Стать исполнителем</a>'
   +'<a href="/#faq">'+si('<path d="M4 13a8 8 0 1 1 16 0v3a2 2 0 0 1-2 2h-1v-6h3M4 13v3a2 2 0 0 0 2 2h1v-6H4"/>')+'Поддержка для клиентов</a>'
   +'<a href="/app.html#pro/help">'+si('<path d="M4 13a8 8 0 1 1 16 0v3a2 2 0 0 1-2 2h-1v-6h3M4 13v3a2 2 0 0 0 2 2h1v-6H4"/><path d="M9 9l3-1.5L15 9l-3 1.5z"/>')+'Поддержка для исполнителей</a>'
   +'<hr><a href="tel:+375256160136">'+si('<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>')+'+375 (25) 616-01-36</a>'
   +'<a href="https://t.me/desilvo_bot" target="_blank" rel="noopener">'+si('<path d="M21 4 3 11l6 2 2 6 3-4 5 4z"/><path d="m9 13 8-6"/>')+'Telegram @desilvo_bot</a>';
  document.body.appendChild(pd);
  function pclose(){pd.classList.remove("on");pb.setAttribute("aria-expanded","false")}
  pb.onclick=function(e){e.stopPropagation();if(pd.classList.contains("on"))return pclose();close();var r=head.getBoundingClientRect();pd.style.top=Math.max(0,r.bottom)+"px";pd.classList.add("on");pb.setAttribute("aria-expanded","true")};
  document.addEventListener("click",function(e){if(!e.target.closest(".mh-pd"))pclose()});
  pd.addEventListener("click",function(e){if(e.target.closest("a"))pclose()});
  addEventListener("scroll",pclose,{passive:true});
  function fill(){
    var adm=document.getElementById("navAdmin"),out=document.getElementById("logout");
    mn.innerHTML='<div class="mh-top">desilvo<button type="button" class="mh-x" aria-label="Закрыть">×</button></div>'
      +L.map(function(x){return '<a href="'+x[0]+'"'+(x[2]?' class="'+x[2]+'"':'')+'>'+x[1]+'</a>'}).join("")
      +(adm&&!adm.hidden?'<a href="/app.html#admin">Админка</a>':'')
      +(app&&out&&!out.hidden?'<button type="button" class="mh-out">Выйти</button>':'');
    mn.querySelector(".mh-x").onclick=close;
    var o=mn.querySelector(".mh-out");if(o)o.onclick=function(){close();out.click()};
  }
  function open(){fill();ov.classList.add("on");requestAnimationFrame(function(){mn.classList.add("on")});document.body.classList.add("mh-lock");btn.setAttribute("aria-expanded","true")}
  function close(){mn.classList.remove("on");ov.classList.remove("on");document.body.classList.remove("mh-lock");btn.setAttribute("aria-expanded","false")}
  btn.onclick=function(e){e.stopPropagation();pclose();mn.classList.contains("on")?close():open()};
  ov.onclick=close;
  mn.addEventListener("click",function(e){if(e.target.closest("a"))close()});
  addEventListener("keydown",function(e){if(e.key==="Escape")close()});
  addEventListener("hashchange",function(){close();pclose()});
})();
