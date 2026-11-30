/* profile-ext (29.11.2026): поля, перенесённые с внешней площадки. Чтобы отключить — удалить блок profile-ext в конце config.js */
(function(){
  var V=document.getElementById("view");
  if(!V||typeof sb==="undefined") return;
  function el(tag,text,cls){var e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e}
  function list(a){return Array.isArray(a)?a:[]}
  async function load(id){
    var base="prices,ext_source,ext_reviews";
    var r=await sb.from("masters").select(base+",ext_badges,object_districts").eq("id",id).limit(1);
    var full=!r.error;
    if(!full) r=await sb.from("masters").select(base).eq("id",id).limit(1);
    return r.error||!r.data||!r.data[0]?null:Object.assign({_full:full},r.data[0]);
  }
  /* цена без разброса: «40–40» → «40»; без цены — «договорная» */
  function exactPrices(){
    V.querySelectorAll(".item>b,.item .top>b").forEach(function(b){
      var t=b.textContent.replace(/^(\d+(?:\.\d+)?)–\1(?=\sƃ)/,"$1").replace(/^по договорённости$/,"договорная").replace(/^цена по договорённости$/,"цена договорная");
      if(t!==b.textContent)b.textContent=t;
    });
    V.querySelectorAll(".card>p.small").forEach(function(p){
      var t=p.textContent.replace("«по договорённости»","«договорная»");
      if(t!==p.textContent)p.textContent=t;
    });
  }
  function review(r,src){
    var it=el("div",null,"item"),top=el("div",null,"top"),who=el("span");
    if(r.r){who.appendChild(el("span",stars(r.r),"stars"));who.appendChild(document.createTextNode(" "))}
    who.appendChild(el("b",r.a||"Клиент"));
    if(r.s){who.appendChild(document.createTextNode(" · "));who.appendChild(el("span",r.s,"small muted"))}
    top.appendChild(who);
    top.appendChild(el("span",/^\d{4}-\d{2}-\d{2}$/.test(r.d||"")?r.d.split("-").reverse().join("."):(r.d||""),"small muted"));
    it.appendChild(top);it.appendChild(el("div",r.t||""));
    it.appendChild(el("div",(r.p?"Стоимость услуги: "+r.p+" ƃ · ":"")+"Отзыв с "+src,"small muted"));
    return it;
  }
  function publicProfile(m){
    var places=list(m.object_districts);
    var ob=document.getElementById("pfObj");
    if(places.length&&ob){
      ob.appendChild(el("div","Выезжаю на объект","small muted"));
      var dd=el("div",null,"pf-dots");dd.style.paddingLeft="0";
      places.forEach(function(p){dd.appendChild(el("span",p))});ob.appendChild(dd);
    }else if(places.length){
      var lab=[].find.call(V.querySelectorAll("b"),function(b){return b.textContent==="Выезд:"});
      if(lab){var d=el("div");d.appendChild(el("b","Выезд на объект:"));d.appendChild(document.createTextNode(" "+places.join(", ")));lab.parentElement.after(d)}
    }
    var h=[].find.call(V.querySelectorAll("h2"),function(x){return x.textContent.indexOf("Рейтинг и отзывы на")===0});
    if(!h||!m.ext_source) return;
    var card=h.parentElement,badges=list(m.ext_badges);
    if(badges.length){
      var box=el("div");box.appendChild(el("div","Отметки на "+m.ext_source+" (desilvo их не проверял):","small muted"));
      badges.forEach(function(b){box.appendChild(el("span",b,"chip"));box.appendChild(document.createTextNode(" "))});
      var first=card.querySelector(":scope>.item");card.insertBefore(box,first);
    }
    var all=list(m.ext_reviews);if(!all.length) return;
    card.querySelectorAll(":scope>.item").forEach(function(x){x.remove()});
    var shown=0,more=el("button",null,"btn s sm");more.type="button";card.appendChild(more);
    function next(n){
      all.slice(shown,shown+n).forEach(function(r){card.insertBefore(review(r,m.ext_source),more)});
      shown=Math.min(all.length,shown+n);
      if(shown>=all.length)more.remove();else more.textContent="Показать ещё отзывы (осталось "+(all.length-shown)+")";
    }
    more.onclick=function(){next(20)};next(10);
  }
  /* редактор анкеты: единицы «шт.» и «точка», поле «Выезжаю на объект» */
  function editorUnits(){
    if(typeof master==="undefined"||!master) return;
    V.querySelectorAll("select[data-pu]:not([data-x])").forEach(function(s){
      s.setAttribute("data-x","1");
      ["шт.","точку"].forEach(function(u){s.add(new Option(u,u))});
      var name=master.services[+s.getAttribute("data-pu")];
      var p=list(master.prices).find(function(x){return x.s===name});
      if(p&&p.u)s.value=p.u;
    });
  }
  async function editorPlaces(input){
    var id=master&&master.id;if(!id)return;
    var m=await load(id);if(!m||!m._full||!input.isConnected)return;
    var lab=el("label","Выезжаю на объект (районы через запятую)"),f=el("input");f.id="pobj";f.value=list(m.object_districts).join(", ");lab.appendChild(f);
    var btn=el("button","Сохранить выезд на объект","btn s sm");btn.type="button";
    var msg=el("span","","small muted"),row=el("div");row.appendChild(btn);row.appendChild(msg);
    btn.onclick=async function(){
      btn.disabled=true;
      var v=f.value.split(",").map(function(s){return s.trim()}).filter(Boolean);
      var r=await sb.from("masters").update({object_districts:v}).eq("id",id);
      btn.disabled=false;msg.textContent=r.error?" Не сохранено: "+r.error.message:" Сохранено";
    };
    input.closest("label").after(lab,row);
  }
  function run(){
    var h=V.querySelector("h1:not([data-x])");
    if(h&&location.hash.indexOf("#m-")===0){
      h.setAttribute("data-x","1");
      load(location.hash.slice(3).split(/[/?]/)[0]).then(function(m){if(m&&h.isConnected)publicProfile(m)});
    }
    exactPrices();editorUnits();
    var d=V.querySelector("#pdist:not([data-x])");
    if(d){d.setAttribute("data-x","1");editorPlaces(d)}
  }
  new MutationObserver(run).observe(V,{childList:true,subtree:true});
  run();
})();
