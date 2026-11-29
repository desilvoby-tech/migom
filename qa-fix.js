/* qa-fix (27.11.2026): замечания проверки. Чтобы отключить — удалить блок qa-fix в конце config.js */
(function(){
  /* телефон: шапка кабинета в две строки, без второй кнопки «Создать задание» */
  if(document.querySelector('header .nav>a.btn[href="#new"]')){
    var st=document.createElement("style");
    st.textContent='@media(max-width:560px){header .nav{gap:6px 10px;padding:8px 12px;justify-content:space-between}header .nav .logo{flex:1 0 60%;order:-2}header #logout{order:-1}header .nav .sp,header .nav>a.btn[href="#new"]{display:none}header .nav a.l{font-size:.82rem;line-height:1.2;padding:6px 0}}';
    document.head.appendChild(st);
  }
  /* каталог услуг: «231 услуг» → «231 услуга» */
  if(location.pathname.indexOf("/uslugi")===0){
    var p=document.querySelector(".hero p"),t=p&&p.firstChild;
    if(t&&t.nodeType===3) t.nodeValue=t.nodeValue.replace(/^(\d+) услуг(?= )/,function(m,n){var a=n%10,b=n%100;return n+" услуг"+(a===1&&b!==11?"а":a>=2&&a<=4&&(b<12||b>14)?"и":"")});
  }
  /* один термин (29.11): в меню, заголовках и кнопках «Исполнители» → «Мастера»; текст политики не меняем */
  (function(){
    var RE=/([Ии])сполнител(ями|ях|ям|ей|ем|ь|я|ю|е|и)(?![а-яё])/g;
    var END={"ь":"","я":"а","ю":"у","ем":"ом","е":"е","и":"а","ей":"ов","ям":"ам","ями":"ами","ях":"ах"};
    var swap=function(s){return s.replace(RE,function(m,i,e){return (i==="И"?"М":"м")+"астер"+END[e]})};
    /* на главной и в кабинете есть тексты пользователей, поэтому там меняем только перечисленные надписи сайта */
    var path=location.pathname, dyn=path==="/"||/^\/(index|app)(\.html)?$/.test(path);
    var UI=/^(Исполнители|Все исполнители|Стать исполнителем|Станьте исполнителем|Я исполнитель|Регистрация исполнителя|Исполнители скоро появятся\..*)$/;
    var SEL=path.indexOf("/politika")===0?"header a,footer a":dyn?"header a,footer a,nav a,h1,h2,button,a.btn,footer li a,.empty":"header a,footer a,nav a,h1,h2,h3,a.btn,button,p>a";
    function fix(el){
      var w=document.createTreeWalker(el,4),n;
      while((n=w.nextNode())){var t=swap(n.nodeValue);if(t!==n.nodeValue)n.nodeValue=t}
    }
    function run(){
      document.querySelectorAll(SEL).forEach(function(el){
        if(dyn&&!el.matches("header a,footer a,nav a")&&!UI.test(el.textContent.trim()))return;
        fix(el);
      });
      document.querySelectorAll("a.meta").forEach(function(a){var n=a.firstChild;if(n&&n.nodeType===3&&n.nodeValue.indexOf("Исполнитель: ")===0)n.nodeValue="Мастер: "+n.nodeValue.slice(13)});
      var title=dyn&&!/^(Исполнители|Регистрация исполнителя|Анкета исполнителя) —/.test(document.title)?document.title:swap(document.title);
      if(title!==document.title)document.title=title;
    }
    run();
    new MutationObserver(run).observe(document.body,{childList:true,subtree:true});
  })();
  /* поиск: «починить кран» → ищем по слову «кран», если по всей фразе ничего нет */
  if(typeof window.dsSearch!=="function") return;
  var SKIP=/^(починить|почините|починка|отремонтировать|ремонт|исправить|сделать|нужен|нужна|нужно|надо|мне|помогите|заказать|вызвать)$/;
  var orig=window.dsSearch;
  window.dsSearch=function(qs,fuzzy){
    var r=orig(qs,fuzzy); if(r.length) return r;
    var rest=qs.filter(function(w){return !SKIP.test(w)});
    return rest.length&&rest.length<qs.length?orig(rest,fuzzy):r;
  };
})();
