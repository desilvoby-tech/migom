/* combo (30.11.2026): списки с вариантами (города, услуги и т. п.) — набор с подсказками и стрелка ▾ для выбора из всего списка.
   Обычный <select> остаётся в странице скрытым, код сайта работает с ним как раньше.
   Включается для списков от 8 вариантов. Отключить для отдельного списка: data-nocombo. Отключить совсем — удалить блок combo в конце config.js */
(function(){
  if(window.__combo)return;window.__combo=1;
  var MIN=8;
  var css=document.createElement("style");
  css.textContent='.cb{position:relative;display:block;width:100%}'
   +'.cb input.cb-in{width:100%;padding-right:40px!important;cursor:text}'
   +'.cb .cb-tg{position:absolute;right:2px;top:50%;transform:translateY(-50%);width:36px;height:36px;border:0;background:none;cursor:pointer;color:#6B7385;display:grid;place-items:center;border-radius:8px;padding:0}'
   +'.cb .cb-tg:hover{background:rgba(0,0,0,.05)}.cb .cb-tg svg{width:16px;height:16px;transition:transform .15s}.cb.open .cb-tg svg{transform:rotate(180deg)}'
   +'.cb-ls{position:absolute;left:0;right:0;top:calc(100% + 4px);z-index:40;background:#fff;border:1px solid #DDE2EB;border-radius:10px;box-shadow:0 12px 30px rgba(16,26,51,.14);max-height:280px;overflow:auto;padding:4px 0;display:none}'
   +'.cb.open .cb-ls{display:block}'
   +'.cb-ls div{padding:9px 14px;cursor:pointer;font:500 .95rem/1.3 inherit;color:#141B2D}'
   +'.cb-ls div.on,.cb-ls div:hover{background:#EEF6EA}.cb-ls div.sel{font-weight:800}'
   +'.cb-ls .cb-no{color:#8A91A0;cursor:default;background:none!important}'
   +'.cb-ls b{color:#3E9726}';
  document.head.appendChild(css);
  var norm=function(t){return String(t||"").toLowerCase().replace(/ё/g,"е").trim()};
  var escH=function(t){return String(t).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})};
  function enhance(S){
    if(S.dataset.cb||S.multiple||S.dataset.nocombo!==undefined||S.options.length<MIN)return;
    S.dataset.cb="1";
    var wrap=document.createElement("span");wrap.className="cb";
    var inp=document.createElement("input");inp.type="text";inp.className="cb-in";inp.autocomplete="off";inp.setAttribute("role","combobox");inp.setAttribute("aria-expanded","false");
    if(S.id){inp.setAttribute("aria-label",(S.closest("label")&&S.closest("label").firstChild&&S.closest("label").firstChild.nodeType===3?S.closest("label").firstChild.nodeValue.trim():"")||S.getAttribute("aria-label")||"")}
    var emptyOpt=[].find.call(S.options,function(o){return o.value===""});
    inp.placeholder=(emptyOpt&&emptyOpt.text)||"Начните вводить или выберите";
    var tg=document.createElement("button");tg.type="button";tg.className="cb-tg";tg.tabIndex=-1;tg.setAttribute("aria-label","Показать все варианты");
    tg.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';
    var ls=document.createElement("div");ls.className="cb-ls";ls.setAttribute("role","listbox");
    wrap.appendChild(inp);wrap.appendChild(tg);wrap.appendChild(ls);
    S.style.display="none";S.after(wrap);
    var items=[],act=-1;
    function cur(){var o=S.options[S.selectedIndex];return o&&o.value!==""?o.text:""}
    function sync(){if(document.activeElement!==inp)inp.value=cur()}
    sync();
    function render(q){
      var nq=norm(q);items=[].filter.call(S.options,function(o){return !o.disabled&&o.value!==""&&(!nq||norm(o.text).indexOf(nq)>=0)}); /* 01.12: подсказка «Введите город» в список не попадает */
      if(nq){items.sort(function(a,b){return (norm(a.text).indexOf(nq)===0?0:1)-(norm(b.text).indexOf(nq)===0?0:1)})}
      act=-1;
      ls.innerHTML=items.length?items.slice(0,300).map(function(o,i){var t=escH(o.text);if(nq){var k=norm(o.text).indexOf(nq);if(k>=0)t=escH(o.text.slice(0,k))+"<b>"+escH(o.text.slice(k,k+nq.length))+"</b>"+escH(o.text.slice(k+nq.length))}return '<div role="option" data-i="'+i+'" class="'+(o.index===S.selectedIndex?"sel":"")+'">'+t+'</div>'}).join(""):'<div class="cb-no">Ничего не найдено — проверьте написание или нажмите ▾</div>';
    }
    /* 01.12: на телефоне список не прячется под клавиатурой — поле поднимается вверх, высота списка = свободное место над клавиатурой */
    function fit(){var vv=window.visualViewport,vh=vv?vv.height:innerHeight,r=inp.getBoundingClientRect(),top=vv?r.bottom-vv.offsetTop:r.bottom;ls.style.maxHeight=Math.max(140,Math.min(320,vh-top-12))+"px"}
    function lift(){if(innerWidth>760)return;var hd=document.querySelector("header"),hh=hd&&getComputedStyle(hd).position==="sticky"?hd.offsetHeight:0;var r=inp.getBoundingClientRect();var y=scrollY+r.top-hh-14;if(Math.abs(r.top-hh-14)>8)window.scrollTo({top:y,behavior:"smooth"});setTimeout(fit,320)}
    function open(q){render(q);wrap.classList.add("open");inp.setAttribute("aria-expanded","true");fit();var s=ls.querySelector(".sel");if(s&&!q)ls.scrollTop=s.offsetTop-40;}
    function close(){wrap.classList.remove("open");inp.setAttribute("aria-expanded","false")}
    function pick(o,go){if(!o)return;var ch=S.value!==o.value;S.value=o.value;inp.value=o.value===""?"":o.text;close();if(ch)S.dispatchEvent(new Event("change",{bubbles:true}));if(go)setTimeout(next,60);}
    /* после выбора — сразу следующее поле формы (например «Район, улица») */
    function next(){var all=[].filter.call(document.querySelectorAll("input,textarea,select"),function(e){return !e.disabled&&e.type!=="hidden"&&e.type!=="checkbox"&&e.type!=="radio"&&e.offsetParent!==null});var i=all.indexOf(inp);var n=i>=0?all[i+1]:null;if(n&&(!inp.form||n.form===inp.form||inp.closest(".card")===n.closest(".card")))n.focus();else inp.blur();}
    function hl(i){var d=ls.querySelectorAll("[data-i]");if(!d.length)return;act=(i+d.length)%d.length;d.forEach(function(x,k){x.classList.toggle("on",k===act)});d[act].scrollIntoView({block:"nearest"})}
    inp.enterKeyHint="next";
    inp.addEventListener("focus",function(){inp.select();open("");lift()});
    if(window.visualViewport)visualViewport.addEventListener("resize",function(){if(wrap.classList.contains("open"))fit()});
    inp.addEventListener("input",function(){open(inp.value)});
    inp.addEventListener("keydown",function(e){
      if(e.key==="ArrowDown"){e.preventDefault();if(!wrap.classList.contains("open"))open(inp.value);hl(act+1)}
      else if(e.key==="ArrowUp"){e.preventDefault();hl(act-1)}
      else if(e.key==="Enter"){e.preventDefault();if(wrap.classList.contains("open"))pick(items[act>=0?act:0],1);else next()}
      else if(e.key==="Escape"){close();inp.value=cur()}
    });
    inp.addEventListener("blur",function(){setTimeout(function(){
      if(wrap.contains(document.activeElement))return;
      var v=norm(inp.value);
      if(!v){if(emptyOpt)pick(emptyOpt);else inp.value=cur();close();return}
      var ex=[].find.call(S.options,function(o){return norm(o.text)===v});
      if(ex)pick(ex);else{inp.value=cur();close()}
    },150)});
    ls.addEventListener("mousedown",function(e){e.preventDefault()});
    ls.addEventListener("click",function(e){var d=e.target.closest("[data-i]");if(d)pick(items[+d.dataset.i],1)});
    tg.addEventListener("mousedown",function(e){e.preventDefault()});
    tg.addEventListener("click",function(){if(wrap.classList.contains("open")){close()}else{inp.focus();open("")}});
    S.addEventListener("change",sync);
    var lab=S.closest("label");if(lab)lab.addEventListener("click",function(e){if(e.target===lab||e.target.nodeType===3){e.preventDefault();inp.focus()}});
    document.addEventListener("click",function(e){if(!wrap.isConnected)return;if(!wrap.contains(e.target))close()});
  }
  function scan(root){(root.querySelectorAll?root:document).querySelectorAll("select").forEach(enhance)}
  scan(document);
  new MutationObserver(function(ms){ms.forEach(function(m){m.addedNodes.forEach(function(n){if(n.nodeType===1){if(n.tagName==="SELECT")enhance(n);else if(n.querySelector&&n.querySelector("select"))scan(n)}})})}).observe(document.body,{childList:true,subtree:true});
  /* если код сайта меняет значение списка без события — обновляем поле */
  setInterval(function(){document.querySelectorAll("select[data-cb]").forEach(function(S){var w=S.nextElementSibling;if(!w||!w.classList||!w.classList.contains("cb"))return;var i=w.querySelector(".cb-in");if(document.activeElement===i)return;var o=S.options[S.selectedIndex];var t=o&&o.value!==""?o.text:"";if(i.value!==t)i.value=t})},700);
})();
