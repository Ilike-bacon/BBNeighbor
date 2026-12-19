(()=>{const b=document.getElementById("menuToggle"),n=document.getElementById("mainNav");if(!b||!n)return;b.addEventListener("click",()=>{const open=n.classList.toggle("open");b.setAttribute("aria-expanded",String(open));b.setAttribute("aria-label",open?"Закрыть меню":"Открыть меню");b.innerHTML=open?"×":"<span></span><span></span><span></span>";});n.querySelectorAll("a").forEach(a=>a.addEventListener("click",()=>{n.classList.remove("open");b.setAttribute("aria-expanded","false");b.setAttribute("aria-label","Открыть меню");b.innerHTML="<span></span><span></span><span></span>";}));})();

// Version download links are managed in versions.txt.
// Format: [Version name] = [https://download-link]
(async () => {
  const containers = document.querySelectorAll("[data-version-links]");
  if (!containers.length) return;

  const fallbackMessage = "Список версий пока не удалось загрузить. Проверь, что versions.txt лежит рядом с HTML-файлами сайта.";
  try {
    const response = await fetch("versions.txt?v=7", { cache: "no-store" });
    if (!response.ok) throw new Error("versions.txt не найден");
    const text = await response.text();

    const entries = [];
    for (const rawLine of text.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;
      const match = line.match(/^\s*\[(.+?)\]\s*=\s*\[(https?:\/\/[^\]\s]+)\]\s*$/);
      if (!match) continue;

      const label = match[1].trim();
      const url = match[2].trim();
      if (!label || !/^https?:\/\//i.test(url)) continue;
      entries.push({ label, url });
    }

    containers.forEach(container => {
      container.replaceChildren();
      if (!entries.length) {
        const empty = document.createElement("p");
        empty.className = "version-empty";
        empty.textContent = "Пока нет добавленных ссылок на отдельные версии. Добавь их в файл versions.txt.";
        container.appendChild(empty);
        return;
      }

      entries.forEach((entry, index) => {
        const link = document.createElement("a");
        link.className = "version-download-card";
        link.href = entry.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";

        const icon = document.createElement("span");
        icon.className = "version-download-icon";
        icon.setAttribute("aria-hidden", "true");
        icon.textContent = "↓";

        const info = document.createElement("span");
        info.className = "version-download-info";
        const title = document.createElement("b");
        title.textContent = entry.label;
        const caption = document.createElement("small");
        caption.textContent = "Открыть ссылку для скачивания";
        info.append(title, caption);

        const arrow = document.createElement("span");
        arrow.className = "version-download-arrow";
        arrow.setAttribute("aria-hidden", "true");
        arrow.textContent = "↗";

        link.append(icon, info, arrow);
        container.appendChild(link);
      });
    });
  } catch (error) {
    containers.forEach(container => {
      const message = document.createElement("p");
      message.className = "version-empty";
      message.textContent = fallbackMessage;
      container.replaceChildren(message);
    });
  }
})();


// ===== V7: удобства (всё необязательное: без JS сайт работает как раньше) =====
(()=>{
  document.documentElement.classList.add("js");
  const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];

  // меню: Esc и клик вне меню закрывают его
  const b=$("#menuToggle"), n=$("#mainNav");
  if(b&&n){
    const close=()=>{n.classList.remove("open");b.setAttribute("aria-expanded","false");b.setAttribute("aria-label","Открыть меню");b.innerHTML="<span></span><span></span><span></span>";};
    document.addEventListener("keydown",e=>{if(e.key==="Escape"&&n.classList.contains("open")){close();b.focus();}});
    document.addEventListener("click",e=>{if(n.classList.contains("open")&&!n.contains(e.target)&&!b.contains(e.target))close();});
  }

  // индикатор чтения и кнопка «Наверх»
  const bar=$("#readProgress"), top=$("#toTop");
  const onScroll=()=>{
    const h=document.documentElement, max=h.scrollHeight-h.clientHeight, y=h.scrollTop||document.body.scrollTop;
    if(bar)bar.style.width=(max>0?Math.min(100,y/max*100):0)+"%";
    if(top)top.classList.toggle("show",y>500);
  };
  addEventListener("scroll",onScroll,{passive:true}); onScroll();
  if(top)top.addEventListener("click",()=>scrollTo({top:0,behavior:"smooth"}));

  // плавное появление блоков
  const rev=$$(".reveal");
  if(rev.length&&"IntersectionObserver" in window){
    const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add("in");io.unobserve(e.target);}}),{threshold:.08});
    rev.forEach(r=>io.observe(r));
  }else rev.forEach(r=>r.classList.add("in"));

  // подсветка текущего раздела в оглавлении
  const toc=$$(".toc a");
  if(toc.length&&"IntersectionObserver" in window){
    const map=new Map(toc.map(a=>[a.getAttribute("href").slice(1),a]));
    const io2=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){toc.forEach(a=>a.classList.remove("on"));const a=map.get(e.target.id);if(a)a.classList.add("on");}}),{rootMargin:"-30% 0px -60% 0px"});
    map.forEach((a,id)=>{const el=document.getElementById(id);if(el)io2.observe(el);});
  }

  // спойлеры на странице сюжета: по умолчанию скрыты, выбор запоминается
  const gate=$("#spoilerGate");
  if(gate){
    const KEY="bbn_spoilers", root=document.body;
    const set=show=>{
      root.classList.toggle("spoiler-hidden",!show); gate.hidden=show;
      const hide=$("#spoilerHide"); if(hide)hide.hidden=!show;
      try{localStorage.setItem(KEY,show?"show":"hide");}catch(e){}
    };
    let saved=null; try{saved=localStorage.getItem(KEY);}catch(e){}
    // ссылка с якорем (например story.html#endings) сразу показывает сюжет
    set(saved==="show"||!!location.hash);
    $("#spoilerShow").addEventListener("click",()=>{set(true);scrollTo({top:0});});
    const hide=$("#spoilerHide"); if(hide)hide.addEventListener("click",()=>{set(false);scrollTo({top:0});});
    addEventListener("hashchange",()=>{if(location.hash)set(true);});
  }
})();
