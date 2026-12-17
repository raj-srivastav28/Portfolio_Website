/* Local time, including after sleep or a timezone change. The first check runs
   before styles load, so the opening colour scheme matches the selected sky. */
(() => {
  "use strict";
  // Start times are minutes after midnight. Keep them in ascending order.
  const phases = [
    { id:"morning", name:"Morning", start:5*60 },
    { id:"day",     name:"Day",     start:9*60 },
    { id:"sunset",  name:"Sunset",  start:17*60 },
    { id:"night",   name:"Night",   start:20*60 }
  ];
  const minutes = date => date.getHours()*60 + date.getMinutes();
  const timeText = value => String(Math.floor(value/60)).padStart(2,"0")+":"+String(value%60).padStart(2,"0");
  const next = entry => phases[(phases.indexOf(entry)+1)%phases.length];
  const since = (value,start) => (value-start+1440)%1440;
  function localPhase(value) {
    let active=phases[phases.length-1];
    for (const phase of phases) if (value>=phase.start) active=phase;
    return active;
  }
  const root=document.documentElement;
  const initial=localPhase(minutes(new Date())).id;
  root.dataset.phase=initial;
  const preload=document.createElement("link");
  preload.rel="preload";
  preload.as="image";
  preload.href="assets/overworld"+(initial==="night"?"":"-"+initial)+".png";
  document.head.append(preload);

  const symbols={
    auto:"M6 1h8v2H6zM4 3h2v2H4zM14 3h2v2h-2zM2 5h2v10H2zM16 5h2v10h-2zM4 15h2v2H4zM14 15h2v2h-2zM6 17h8v2H6zM9 5h2v5h3v2H9z",
    morning:"M9 1h2v4H9zM3 4h2v2H3zM15 4h2v2h-2zM7 7h6v2h2v3h4v2H1v-2h4V9h2zM4 16h12v2H4z",
    day:"M9 0h2v4H9zM9 16h2v4H9zM0 9h4v2H0zM16 9h4v2h-4zM3 3h2v2H3zM15 3h2v2h-2zM15 15h2v2h-2zM3 15h2v2H3zM8 5h4v2h2v6h-2v2H8v-2H6V7h2z",
    sunset:"M2 5h4v2H2zM14 5h4v2h-4zM7 4h6v2h2v4h4v2H1v-2h4V6h2zM4 14h12v2H4zM7 18h6v2H7z",
    night:"M8 1h4v2h-2v2H8v5h2v2h2v2h4v-2h3v2h-2v2h-2v2H6v-2H4v-2H2V6h2V4h2V2h2zM15 2h1v2h2v1h-2v2h-1V5h-2V4h2z"
  };

  document.addEventListener("DOMContentLoaded",()=>{
    const picker=document.getElementById("time-picker");
    const trigger=document.getElementById("time-toggle");
    const options=document.getElementById("time-options");
    const icon=document.getElementById("time-icon");
    const label=document.getElementById("time-label");
    const meta=document.querySelector('meta[name="theme-color"]');
    const choices=[{id:"auto",name:"Auto"}, ...phases];
    // Manual previews last for this page visit. Reload always resumes Auto.
    let choice=choices[0];
    let timer;
    const buttons=choices.map(entry=>{
      const button=document.createElement("button");
      button.type="button";
      const symbol=trigger.querySelector("svg").cloneNode(true);
      symbol.firstElementChild.removeAttribute("id");
      symbol.firstElementChild.setAttribute("d",symbols[entry.id]);
      const note=document.createElement("span");
      note.className="time-range";
      if(entry.id!=="auto") note.textContent=timeText(entry.start)+"–"+timeText(next(entry).start);
      button.append(symbol, entry.name, note);
      button.addEventListener("click",()=>{
        choice=entry;
        refresh();
        close(true);
      });
      options.append(button);
      return button;
    });
    function close(restoreFocus=false) {
      options.hidden=true;
      trigger.setAttribute("aria-expanded","false");
      if(restoreFocus) trigger.focus({preventScroll:true});
    }
    trigger.addEventListener("click",()=>{
      if(!options.hidden) return close();
      options.hidden=false;
      trigger.setAttribute("aria-expanded","true");
    });
    picker.addEventListener("keydown",event=>{
      if(event.key==="Escape" && !options.hidden) {
        event.stopPropagation();
        close(true);
      }
    });
    for (const type of ["pointerdown","focusin"]) {
      document.addEventListener(type,event=>{
        if(!options.hidden && !picker.contains(event.target)) close();
      });
    }
    function refresh() {
      clearTimeout(timer);
      const now=new Date(), value=minutes(now);
      const auto=choice.id==="auto";
      const phase=auto?localPhase(value):choice;
      // Account for the night interval wrapping through midnight.
      const duration=since(next(phase).start,phase.start);
      const progress=auto?since(value,phase.start)/duration:.5;
      root.dataset.phase=phase.id;
      label.textContent=phase.name;
      icon.setAttribute("d",symbols[phase.id]);
      const mode=auto?"Auto":"Preview";
      trigger.title="Time of day · "+mode+" · "+phase.name;
      trigger.setAttribute("aria-label","Time of day, "+mode+", "+phase.name);
      buttons[0].lastElementChild.textContent=timeText(value)+" local";
      buttons.forEach((button,i)=>button.setAttribute("aria-pressed",String(choices[i]===choice)));
      meta.content=getComputedStyle(root).getPropertyValue("--header-bg").trim();
      document.dispatchEvent(new CustomEvent("camp-time",{detail:{phase:phase.id,progress}}));
      if(!document.hidden) timer=setTimeout(refresh,60000-now.getSeconds()*1000-now.getMilliseconds());
    }
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("pageshow",refresh);
    window.addEventListener("focus",refresh);
    refresh();
  });
})();
