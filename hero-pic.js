/* hero-pic (04.12.2026, ЗАМ): картинка в первом блоке главной desilvo.by.
   Компьютер (от 900 px): текст слева (по центру своей половины), картинка /img/hero.svg справа. Телефон и планшет — без картинки, как было.
   Чтобы убрать — удалить блок hero-pic в config.js. */
(function(){try{
  var w=document.querySelector(".hero .wrap");
  if(!w||w.querySelector(".hero-pic")||!document.getElementById("heroSearch"))return;
  var st=document.createElement("style");
  st.textContent=".hero-pic{display:none}"+
    "@media(min-width:900px){"+
    ".hero .wrap.hp{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:40px;align-items:center;text-align:center}"+
    ".hero .wrap.hp .sub{margin-left:auto;margin-right:auto}"+
    ".hero .wrap.hp .search{margin-left:auto;margin-right:auto;max-width:none}"+
    ".hero .wrap.hp .tags{justify-content:center}"+
    ".hero-pic{display:block}"+
    ".hero-pic img{display:block;width:100%;height:auto;max-width:520px;margin-left:auto}}";
  document.head.appendChild(st);
  var t=document.createElement("div");t.className="hero-txt";
  while(w.firstChild)t.appendChild(w.firstChild);
  var p=document.createElement("div");p.className="hero-pic";p.setAttribute("aria-hidden","true");
  p.innerHTML='<img src="/img/hero.svg?v=1" alt="" width="560" height="440" decoding="async">';
  w.appendChild(t);w.appendChild(p);w.classList.add("hp");
}catch(e){}})();
