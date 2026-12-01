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
  css.textContent='.mh,.mh-menu,.mh-ov{display:none}'
   +'@media(max-width:760px){'
   +'.mh-row{display:flex!important;align-items:center;flex-wrap:nowrap!important;gap:8px;width:100%;max-width:100%;box-sizing:border-box}'
   +'.mh-row>:not(.logo):not(.mh){display:none!important}'
   +'.mh{display:flex;align-items:center;gap:4px;margin-left:auto}'
   +'.mh a,.mh button{display:grid;place-items:center;width:48px;height:48px;border:0;background:none;color:#141B2D;cursor:pointer;border-radius:10px;padding:0;text-decoration:none}'
   +'.mh a:active,.mh button:active{background:#EEF1F5}'
   +'.mh .mh-b svg{width:34px;height:34px}'
   +'.mh a.mh-bal{width:auto!important;padding:0 4px!important;font:700 1rem "Nunito",system-ui,sans-serif;white-space:nowrap}.mh a.mh-bal[hidden]{display:none!important}'
   +'.mh-ov{position:fixed;inset:0;background:rgba(10,15,30,.45);z-index:60}.mh-ov.on{display:block}'
   +'.mh-menu{position:fixed;top:0;right:0;bottom:0;width:min(320px,86vw);background:#fff;z-index:61;overflow:auto;box-shadow:-8px 0 30px rgba(0,0,0,.18);transform:translateX(100%);transition:transform .22s ease;display:flex;flex-direction:column}'
   +'.mh-menu.on{transform:none}'
   +'.mh-menu .mh-top{display:flex;align-items:center;justify-content:space-between;padding:10px 10px 10px 18px;border-bottom:1px solid #E3E7EE;font:800 1.15rem "Nunito",sans-serif}'
   +'.mh-menu .mh-x{width:44px;height:44px;border:0;background:none;font-size:30px;line-height:1;color:#5B6478;cursor:pointer}'
   +'.mh-menu a,.mh-menu .mh-out{display:flex;align-items:center;min-height:50px;padding:0 18px;border:0;border-bottom:1px solid #F0F2F5;background:none;color:#141B2D;font:600 1rem "Nunito",system-ui,sans-serif;text-decoration:none;text-align:left;cursor:pointer;width:100%}'
   +'.mh-menu a.mh-g{color:#3E9726;font-weight:800}'
   +'.mh-menu .mh-ph{color:#5B6478}'
   +'.mh-menu .mh-out{color:#C23B2E}'
   +'body.mh-lock{overflow:hidden}'   +'}';
  document.head.appendChild(css);
  var box=document.createElement("div");box.className="mh";
  box.innerHTML='<a class="mh-p" href="/app.html#me" aria-label="Вход и кабинет">'+ic('<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>')+'</a>'
   +'<button type="button" class="mh-b" aria-label="Меню" aria-expanded="false">'+ic('<path d="M4 6h16M4 12h16M4 18h16"/>')+'</button>';
  row.appendChild(box);
  /* 01.12: у исполнителя рядом со значком профиля — баланс, как на oni.by; нажатие открывает «Баланс» */
  var bl=document.createElement("a");bl.className="mh-bal";bl.href="/app.html#pro/pay";bl.hidden=true;box.insertBefore(bl,box.firstChild);
  function bal(){var r="",v=null;try{r=localStorage.getItem("ds_role")||"";v=localStorage.getItem("ds_bal")}catch(e){}if(r==="master"&&v!==null&&v!==""){var n=+v;bl.textContent="("+n.toFixed(2)+")";bl.style.color=n<0?"#C23B2E":"#3E9726";bl.hidden=false}else bl.hidden=true}
  function inr(){var r="";try{r=localStorage.getItem("ds_role")||""}catch(e){}document.documentElement.classList.toggle("ds-in",!!r)}inr();addEventListener("dsrole",inr);bal();addEventListener("dsrole",bal);addEventListener("storage",function(e){if(e.key==="ds_bal"||e.key==="ds_role")bal()});
  var L=[["/app.html#new","Создать задание","mh-g"],["/app.html#tasks","Найти задания"],["/app.html#masters","Исполнители"],["/uslugi/","Все услуги"],["/ceny","Цены на услуги"],["/app.html#me","Кабинет клиента"],["/app.html#pro","Кабинет исполнителя"],["/app.html#reg","Стать исполнителем"],["/#how","Как это работает"],["/#faq","Поддержка для клиентов"],["/app.html#pro/help","Поддержка для исполнителей"],["/bezopasnost","Безопасность"],["tel:+375256160136","+375 (25) 616-01-36","mh-ph"],["https://t.me/desilvo_bot","Telegram @desilvo_bot","mh-ph"]];
  var ov=document.createElement("div");ov.className="mh-ov";
  var mn=document.createElement("nav");mn.className="mh-menu";mn.setAttribute("aria-label","Меню");
  document.body.appendChild(ov);document.body.appendChild(mn);
  var btn=box.querySelector(".mh-b");
  function fill(){
    var adm=document.getElementById("navAdmin"),out=document.getElementById("logout");
    mn.innerHTML='<div class="mh-top">desilvo<button type="button" class="mh-x" aria-label="Закрыть">×</button></div>'
      +meHead()
      +L.filter(function(x){var b=document.body.classList,rr="";try{rr=localStorage.getItem("ds_role")||""}catch(e){}if(rr&&/#(me|pro)$/.test(x[0]))return false;var pm=b.contains("pro-mode"),cm=b.contains("cl-mode");if(pm&&/#(new|masters|me|reg)$|\/#faq$/.test(x[0]))return false;if(cm&&/#(tasks|pro|pro\/help)$/.test(x[0]))return false;if(rr==="master"&&/#reg$/.test(x[0]))return false;return !(/#tasks$/.test(x[0])&&(b.contains("cl-mode")||!b.contains("is-master")))&&!(b.contains("pro-mode")&&/#(new|masters)$/.test(x[0]))}).map(function(x){return '<a href="'+x[0]+'"'+(x[2]?' class="'+x[2]+'"':'')+(/^https?:/.test(x[0])?' target="_blank" rel="noopener"':'')+'>'+x[1]+'</a>'}).join("")
      +(adm&&!adm.hidden?'<a href="/app.html#admin">Админка</a>':'')
      +(app&&out&&!out.hidden?'<button type="button" class="mh-out">Выйти</button>':'');
    mn.querySelector(".mh-x").onclick=close;
    var o=mn.querySelector(".mh-out");if(o)o.onclick=function(){close();out.click()};
  }
  /* 01.12: вошёл — в меню фото, имя и «Мои заказы», как на youdo */
  function meHead(){
    var r="",m={};try{r=localStorage.getItem("ds_role")||"";m=JSON.parse(localStorage.getItem("ds_me")||"{}")||{}}catch(e){}
    if(!r)return "";
    var e=function(t){return String(t||"").replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})};
    var av=m.p?'<img src="'+e(m.p)+'" alt="" style="width:72px;height:72px;border-radius:12px;object-fit:cover;display:block">':'<span style="width:72px;height:72px;border-radius:12px;background:#EAF6E5;color:#3E9726;display:flex;align-items:center;justify-content:center;font:800 28px Nunito,sans-serif">'+e((m.n||"Я").trim().charAt(0).toUpperCase())+'</span>';
    return '<div style="padding:8px 16px 14px;border-bottom:1px solid #EEF0F3;margin-bottom:6px">'+av+'<div style="font:800 18px/1.3 Nunito,sans-serif;margin-top:10px;color:#1F2430">'+e(m.n||"Мой профиль")+'</div></div>'
      +(function(){var bc=document.body.classList;if(bc.contains("pro-mode"))return '<a href="/app.html#pro" class="mh-g">Кабинет исполнителя</a>';if(bc.contains("cl-mode"))return '<a href="/app.html#me" class="mh-g">Мои заказы</a>';return '<a href="/app.html#me" class="mh-g">Мои заказы</a>'+(r==="master"?'<a href="/app.html#pro">Кабинет исполнителя</a>':'')})()+'<a href="/app.html#settings">Настройки</a>';
  }
  function open(){fill();ov.classList.add("on");requestAnimationFrame(function(){mn.classList.add("on")});document.body.classList.add("mh-lock");btn.setAttribute("aria-expanded","true")}
  function close(){mn.classList.remove("on");ov.classList.remove("on");document.body.classList.remove("mh-lock");btn.setAttribute("aria-expanded","false")}
  btn.onclick=function(e){e.stopPropagation();mn.classList.contains("on")?close():open()};
  ov.onclick=close;
  mn.addEventListener("click",function(e){if(e.target.closest("a"))close()});
  addEventListener("keydown",function(e){if(e.key==="Escape")close()});
  addEventListener("hashchange",close);
})();
