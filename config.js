// Настройки подключения к Supabase.
// Вставьте в key ключ "anon public" (или "publishable") из Supabase: Project Settings -> API Keys.
window.MIGOM = {
  url: "https://api.desilvo.by",
  key: "sb_publishable_DlHP4iYq9B2nmeEo-IU-LY_stINl2i2",
  yandex: true,   // включить после настройки функции oauth
  mailru: true
};
/* antibot — ОБЩИЙ для abisto.by, desilvo.by, kepler.by (03.12.2026, ЗАМ). Один и тот же блок на всех сайтах.
   Cloudflare Turnstile (аккаунт primerakc), у каждого сайта свой виджет и ключ: abisto-vhod, desilvo-vhod, kepler-zayavki — ключ выбирается по адресу сайта.
   window.Antibot.token() — окно «Проверка, что вы не робот», возвращает токен.
   Вход Supabase (письма и коды входа, регистрация, сброс пароля) защищается автоматически: токен уходит как captchaToken.
   Нужен https://challenges.cloudflare.com в CSP (script-src, frame-src). Чтобы отключить — удалить этот блок. */
(function(){try{
  if(window.Antibot)return;
  var KEYS={"abisto.by":"0x4AAAAAAGd9vNIbAqrGE_V6","desilvo.by":"0x4AAAAAAGeAQ-_j-b5CbPJj","kepler.by":"0x4AAAAAAGeAY8V02OSyeGqv"};
  var SITEKEY=KEYS[location.hostname.replace(/^www\./,"")]||KEYS["abisto.by"], apiP=null;
  function loadApi(){
    if(window.turnstile)return Promise.resolve();
    if(apiP)return apiP;
    apiP=new Promise(function(res,rej){var s=document.createElement("script");s.src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";s.async=true;s.onload=function(){res()};s.onerror=function(){apiP=null;rej(new Error("captcha_load"))};document.head.appendChild(s)});
    return apiP;
  }
  function token(){return loadApi().then(function(){return new Promise(function(res,rej){
    var ov=document.createElement("div");
    ov.setAttribute("style","position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:16px");
    var box=document.createElement("div");
    box.setAttribute("style","background:#fff;color:#222;border-radius:12px;padding:20px;max-width:360px;width:100%;text-align:center;font:15px/1.4 system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.25)");
    box.innerHTML='<div style="margin-bottom:12px;font-weight:600">Проверка, что вы не робот</div><div class="ts-slot" style="display:flex;justify-content:center;min-height:65px"></div><button type="button" style="margin-top:12px;background:none;border:0;color:#0098cc;cursor:pointer;font:inherit">Отмена</button>';
    ov.appendChild(box);document.body.appendChild(ov);
    var done=false,wid=null;
    function close(){try{if(wid!=null)window.turnstile.remove(wid)}catch(e){}ov.remove()}
    box.querySelector("button").onclick=function(){if(done)return;done=true;close();rej(new Error("captcha_cancel"))};
    wid=window.turnstile.render(box.querySelector(".ts-slot"),{sitekey:SITEKEY,language:"ru",
      callback:function(t){if(done)return;done=true;close();res(t)},
      "error-callback":function(){if(done)return;done=true;close();rej(new Error("captcha_error"))}});
  })})}
  function fail(e){var m=(e&&e.message==="captcha_cancel")?"Проверка отменена — ничего не отправлено.":"Не удалось пройти проверку «не робот». Обновите страницу и попробуйте ещё раз.";
    return {data:{user:null,session:null},error:{message:m,name:"CaptchaError",status:400}}}
  function wrapAuth(a){
    if(!a||a.__antibot)return;
    ["signInWithOtp","signUp","signInWithPassword"].forEach(function(n){
      if(typeof a[n]!=="function")return;var f=a[n].bind(a);
      a[n]=function(p){return token().then(function(t){p=Object.assign({},p);p.options=Object.assign({},p.options,{captchaToken:t});return f(p)},fail)};
    });
    if(typeof a.resetPasswordForEmail==="function"){var rp=a.resetPasswordForEmail.bind(a);
      a.resetPasswordForEmail=function(em,o){return token().then(function(t){return rp(em,Object.assign({},o,{captchaToken:t}))},fail)};}
    a.__antibot=1;
  }
  function patchLib(lib){
    if(!lib||lib.__antibot||typeof lib.createClient!=="function")return false;
    var orig=lib.createClient;
    lib.createClient=function(){var c=orig.apply(this,arguments);try{wrapAuth(c.auth)}catch(e){}return c};
    lib.__antibot=1;return true;
  }
  window.Antibot={siteKey:SITEKEY,token:token};
  if(!patchLib(window.supabase)){
    var real=window.supabase;
    try{Object.defineProperty(window,"supabase",{configurable:true,enumerable:true,
      get:function(){if(real&&!real.__antibot)patchLib(real);return real},
      set:function(v){real=v}})}catch(e){}
  }
}catch(e){}})();
/* qa-fix (27.11.2026): замечания проверки. Чтобы отключить — удалить этот блок. */
document.addEventListener("DOMContentLoaded",function(){var s=document.createElement("script");s.src="/qa-fix.js?v=2";document.head.appendChild(s)});
/* profile-ext (29.11.2026): перенесённые поля анкеты. Чтобы отключить — удалить этот блок. */
document.addEventListener("DOMContentLoaded",function(){var s=document.createElement("script");s.src="/profile-ext.js?v=2";document.head.appendChild(s)});
/* bbar (30.11.2026): нижние кнопки на телефоне, как на onliner. Чтобы отключить — удалить этот блок. */
document.addEventListener("DOMContentLoaded",function(){var s=document.createElement("script");s.src="/bbar.js?v=6";document.head.appendChild(s)});
/* mhead (30.11.2026): шапка на телефоне — значок профиля и ☰ меню. Чтобы отключить — удалить этот блок. */
document.addEventListener("DOMContentLoaded",function(){var s=document.createElement("script");s.src="/mhead.js?v=12";document.head.appendChild(s)});
/* combo (30.11.2026): списки — подсказки при наборе и выбор из всего списка. Чтобы отключить — удалить этот блок. */
document.addEventListener("DOMContentLoaded",function(){var s=document.createElement("script");s.src="/combo.js?v=3";document.head.appendChild(s)});
/* phone + addr (30.11.2026): телефон приводится к +375 (XX) XXX-XX-XX с проверкой; подсказки района и улицы под город. Чтобы отключить — удалить этот блок. */
document.addEventListener("DOMContentLoaded",function(){["/phone.js?v=2","/addr.js?v=2"].forEach(function(u){var s=document.createElement("script");s.src=u;document.head.appendChild(s)})});
/* yd (01.12.2026): ровный вид кабинета как у youdo.com / s.onliner.by. Чтобы отключить — удалить этот блок. */
(function(){var l=document.createElement("link");l.rel="stylesheet";l.href="/yd.css?v=29";document.head.appendChild(l)})();
/* ydcat (01.12.2026): каталог на телефоне как на youdo — разделы → группы → услуги. Чтобы отключить — удалить этот блок. */
document.addEventListener("DOMContentLoaded",function(){if(!document.getElementById("cats"))return;var s=document.createElement("script");s.src="/ydcat.js?v=2";document.head.appendChild(s)});
/* шрифт Fira Sans (01.12.2026) — как у redsale. Чтобы вернуть прежний — удалить этот блок и правило «шрифт везде» в yd.css */
(function(){var p=document.createElement("link");p.rel="preconnect";p.href="https://fonts.gstatic.com";p.crossOrigin="";document.head.appendChild(p);var l=document.createElement("link");l.rel="stylesheet";l.href="https://fonts.googleapis.com/css2?family=Fira+Sans:wght@400;500;600;700&display=swap";document.head.appendChild(l)})();

/* email-kod (03.12.2026, ЗАМ): в письме входа desilvo приходит код — под формой «По e-mail» появляется поле для кода (как на abisto.by).
   Ссылка из письма тоже работает. Чтобы отключить — удалить этот блок. */
(function(){try{
  function client(){try{if(typeof sb!=="undefined"&&sb&&sb.auth)return sb}catch(e){}
    return window.supabase&&window.MIGOM?window.supabase.createClient(window.MIGOM.url,window.MIGOM.key):null}
  function show(f,m,email,keep){
    if(!keep)m.textContent="Письмо отправлено на "+email+". Введите код из письма или нажмите на ссылку в нём. Письмо может попасть в «Спам».";
    var old=document.getElementById("lcodeBox");if(old)old.remove();
    var box=document.createElement("div");box.id="lcodeBox";box.style.cssText="margin-top:10px";
    box.innerHTML='<div style="display:flex;gap:8px"><input id="lcode" inputmode="numeric" autocomplete="one-time-code" maxlength="10" placeholder="Код из письма" aria-label="Код из письма" style="flex:1;min-width:0"><button type="button" class="btn">Войти</button></div><p class="small err" hidden style="margin-top:6px"></p>';
    f.insertAdjacentElement("afterend",box);
    var inp=box.querySelector("input"),btn=box.querySelector("button"),p=box.querySelector("p");
    function err(t){p.textContent=t;p.hidden=false;btn.disabled=false}
    async function go(){
      var code=inp.value.replace(/\D/g,"");if(code.length<6)return err("Введите код из письма (6 цифр).");
      btn.disabled=true;p.hidden=true;
      try{var c=client();if(!c)return err("Не удалось войти. Обновите страницу.");
        var r=await c.auth.verifyOtp({email:email,token:code,type:"email"});
        if(r.error){var r2=await c.auth.verifyOtp({email:email,token:code,type:"magiclink"});if(!r2.error)r=r2}
        if(r.error)return err(/expired|invalid/i.test(r.error.message)?"Код неверный или устарел. Запросите новый.":"Не удалось войти: "+r.error.message);
        location.hash="#me";location.reload();
      }catch(x){err("Не удалось войти. Попробуйте ещё раз.")}
    }
    btn.onclick=go;inp.onkeydown=function(e){if(e.key==="Enter"){e.preventDefault();go()}};
    try{inp.focus()}catch(e){}
  }
  document.addEventListener("submit",function(e){
    var f=e.target;if(!f||f.id!=="lf")return;
    var em=f.querySelector("input[type=email]"),email=em?em.value.trim():"",n=0;
    var old=document.getElementById("lcodeBox");if(old)old.remove();
    var t=setInterval(function(){
      var m=document.getElementById("lmsg");if(++n>240){clearInterval(t);return}
      if(!m||m.hidden||!m.textContent)return;
      clearInterval(t);
      if(/err/.test(m.className)){var s=/after (\d+) second/i.exec(m.textContent);
        if(s){m.textContent="Письмо уже отправлено — введите код из него. Новое можно запросить через "+s[1]+" сек.";if(email)show(f,m,email,true)}return}
      if(email)show(f,m,email);
    },250);
  },true);
}catch(e){}})();
/* hero-pic (04.12.2026, ЗАМ): картинка справа в первом блоке главной на компьютере. Чтобы отключить — удалить этот блок. */
document.addEventListener("DOMContentLoaded",function(){if(!document.getElementById("heroSearch"))return;var s=document.createElement("script");s.src="/hero-pic.js?v=1";document.head.appendChild(s)});
/* tasks-city (05.12.2026, ЗАМ, P2-1): в кабинете «Задания» (#tasks) по умолчанию «Все города» — город из геолокации больше не подставляется;
   город фильтра берётся только из явного выбора в списке «Город» (localStorage "tasks_city"). Если в выбранном городе пусто —
   «В городе X пока нет заданий — есть N в других городах» + кнопка «Показать все города». Чтобы отключить — удалить этот блок. */
(function(){try{
  if(!/^\/app(\.html)?$/.test(location.pathname))return;
  var K="tasks_city";
  function chosen(){try{var c=localStorage.getItem(K)||"";return (typeof CITIES!=="undefined"&&CITIES.indexOf(c)>=0)?c:""}catch(e){return ""}}
  function wrap(){
    if(typeof window.vTasks!=="function"||window.vTasks.__tc)return;
    var orig=window.vTasks;
    var w=async function(){
      try{tCity=chosen()}catch(e){}
      await orig.apply(this,arguments);
      try{
        var el=document.querySelector("#tl .empty");
        if(!tCity||!el||!/Открытых заданий пока нет/.test(el.textContent))return;
        var city=tCity,q=sb.from("public_tasks").select("*",{count:"exact",head:true});if(tSvc)q=q.eq("service",tSvc);
        var r=await q,n=r&&r.count;
        if(!(n>0)||!el.isConnected||tCity!==city)return;
        el.textContent="В городе "+city+" пока нет заданий — есть "+n+" в других городах.";
        var d=document.createElement("div");d.style.marginTop="10px";
        var b=document.createElement("button");b.type="button";b.className="btn sm";b.textContent="Показать все города";
        b.onclick=function(){try{localStorage.removeItem(K)}catch(_){}window.vTasks()};
        d.appendChild(b);el.appendChild(d);
      }catch(e){}
    };
    w.__tc=1;window.vTasks=w;
  }
  document.addEventListener("change",function(e){var t=e.target;if(t&&t.id==="tc"){try{t.value?localStorage.setItem(K,t.value):localStorage.removeItem(K)}catch(_){}}},true);
  /* обёртку ставим в момент GEO.start() — app.html вызывает его прямо перед первым route() */
  var g0;Object.defineProperty(window,"GEO",{configurable:true,enumerable:true,get:function(){return g0},
    set:function(v){g0=v;if(v&&typeof v.start==="function"&&!v.start.__tc){var s=v.start;v.start=function(){wrap();return s.apply(this,arguments)};v.start.__tc=1}}});
  document.addEventListener("DOMContentLoaded",wrap);
}catch(e){}})();
