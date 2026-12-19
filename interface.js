(() => {
  "use strict";
  document.documentElement.classList.add("enhanced");
  const $ = (query,root=document) => root.querySelector(query);
  const $$ = (query,root=document) => [...root.querySelectorAll(query)];
  const menu = $("#menu"), nav = $("#navigation");
  const navLinks = $$("a",nav);
  const sections = navLinks.map(link => $(link.hash));
  // A single light moves across the polished border of the pane under the pointer.
  let lightPane, pendingLight;
  document.addEventListener("pointermove",event=>{
    if (event.pointerType!=="mouse" || document.documentElement.classList.contains("still")) return;
    if(pendingLight) cancelAnimationFrame(pendingLight);
    pendingLight=requestAnimationFrame(()=>{
      const pane=event.target.closest(".glass");
      if(lightPane && pane!==lightPane) lightPane.style.removeProperty("--glint");
      lightPane=pane;
      if(!pane) return;
      const rect=pane.getBoundingClientRect();
      pane.style.setProperty("--glint",(event.clientX-rect.left)+"px "+(event.clientY-rect.top)+"px");
    });
  },{passive:true});

  function setMenu(open) {
    nav.classList.toggle("is-open",open);
    menu.setAttribute("aria-expanded",String(open));
    menu.setAttribute("aria-label",open ? "Close navigation" : "Open navigation");
    menu.firstElementChild.className = "icon "+(open ? "close" : "menu");
  }
  menu.addEventListener("click",()=>setMenu(!nav.classList.contains("is-open")));
  nav.addEventListener("click",event=>{if(event.target.closest("a")) setMenu(false);});
  document.addEventListener("pointerdown",event=>{
    if (nav.classList.contains("is-open") && !event.target.closest(".site-header")) setMenu(false);
  });
  document.addEventListener("keydown",event=>{
    if (event.key==="Escape" && nav.classList.contains("is-open")) {setMenu(false);menu.focus();}
  });
  matchMedia("(min-width:801px)").addEventListener("change",event=>{if(event.matches) setMenu(false);});

  function activeSection() {
    const marker = $(".site-header").offsetHeight + Math.min(140,innerHeight*.18);
    let current=sections[0];
    for (const section of sections) {
      if (section.getBoundingClientRect().top <= marker) current=section;
    }
    if (Math.ceil(scrollY+innerHeight)>=document.documentElement.scrollHeight-3) current=sections[sections.length-1];
    for (const link of navLinks) {
      if (link.hash==="#"+current.id) link.setAttribute("aria-current","location");
      else link.removeAttribute("aria-current");
    }
  }
  let scrollFrame=0;
  function refreshSection() {
    if (!scrollFrame) scrollFrame=requestAnimationFrame(()=>{scrollFrame=0;activeSection();});
  }
  window.addEventListener("scroll",refreshSection,{passive:true});
  window.addEventListener("resize",refreshSection,{passive:true});
  activeSection();

  // The campsite sprite and its portrait share one dialogue. A mouse can
  // enter the bubble without losing it. A tap keeps it open until dismissed.
  for (const host of $$(".encounter")) {
    const trigger=$(".talk-target",host);
    const bubble=$("#camp-speech").content.firstElementChild.cloneNode(true);
    const take=$(".take",bubble), pass=$(".decline",bubble);
    const offer=$(".offer",bubble), reward=$(".reward",bubble);
    let pinned=false, closing=false, leaveTimer;
    host.append(bubble);
    bubble.id=host.id+"-speech";
    trigger.disabled=false;
    trigger.setAttribute("aria-controls",bubble.id);

    function show() {
      clearTimeout(leaveTimer);
      if(!bubble.hidden || closing) return;
      offer.hidden=false;
      reward.hidden=true;
      pass.hidden=false;
      take.textContent="Take one";
      host.classList.remove("received");
      bubble.hidden=false;
      host.classList.add("talking");
      trigger.setAttribute("aria-expanded","true");
    }
    function hide(restoreFocus=false) {
      clearTimeout(leaveTimer);
      if(bubble.hidden) return;
      closing=true;
      pinned=false;
      bubble.hidden=true;
      host.classList.remove("talking","received");
      trigger.setAttribute("aria-expanded","false");
      if(restoreFocus) trigger.focus({preventScroll:true});
      closing=false;
    }
    host.addEventListener("pointerenter",event=>{
      if(event.pointerType==="mouse") show();
    });
    host.addEventListener("pointerleave",event=>{
      if(event.pointerType!=="mouse" || pinned) return;
      leaveTimer=setTimeout(()=>{
        const focus=document.activeElement;
        if(!pinned && !(host.contains(focus) && focus.matches(":focus-visible"))) hide();
      },220);
    });
    host.addEventListener("leave-camp",()=>hide());
    trigger.addEventListener("focus",()=>{
      if(trigger.matches(":focus-visible")) show();
    });
    trigger.addEventListener("click",()=>{
      if(pinned && !bubble.hidden) return hide();
      show();
      pinned=true;
    });
    pass.addEventListener("click",()=>hide(true));
    take.addEventListener("click",()=>{
      if(!reward.hidden) return hide(true);
      pinned=true;
      offer.hidden=true;
      pass.hidden=true;
      reward.hidden=false;
      take.textContent="Thanks, Raj!";
      host.classList.add("received");
    });
    for(const type of ["pointerdown","focusin"]) {
      document.addEventListener(type,event=>{
        if(!bubble.hidden && !host.contains(event.target)) hide();
      });
    }
    document.addEventListener("keydown",event=>{
      if(event.key==="Escape" && !bubble.hidden) hide(host.contains(document.activeElement));
    });
  }

  // Completion lives on the original card so reopening the cloned field
  // notes or changing a filter keeps the result for this visit.
  function prepareChallenge(card,container) {
    const challenge=$(".challenge",container);
    if(!challenge) return;
    const feedback=$(".feedback",challenge);
    const buttons=$$("button",challenge);
    const correct=$("[data-solution]",challenge);
    challenge.hidden=false;
    function solve() {
      card.dataset.solved="true";
      $(".card-action span",card).textContent="Side quest solved";
      const summary=$("summary",card);
      summary.setAttribute("aria-label","Review solved side quest for "+$(".card-title",card).textContent);
      for(const button of buttons){
        button.classList.remove("tried");
        button.setAttribute("aria-disabled","true");
      }
      correct.classList.add("correct");
      feedback.textContent="Solved! "+correct.dataset.solution;
      challenge.classList.add("solved");
    }
    if(card.dataset.solved==="true") return solve();
    for(const button of buttons) button.addEventListener("click",()=>{
      if(card.dataset.solved==="true") return;
      if(button===correct) solve();
      else {
        button.classList.add("tried");
        feedback.textContent=button.dataset.hint;
      }
      const back=challenge.closest("dialog")?.querySelector(".dialog-return");
      const target=back?.offsetHeight?back:feedback;
      target.scrollIntoView({block:"nearest"});
    });
  }

  const cards=$$(".quest-card");
  const filters=$$("[data-filter]");
  filters.forEach(button=>button.addEventListener("click",()=>{
    const category=button.dataset.filter;
    for (const filter of filters) filter.setAttribute("aria-pressed",String(filter===button));
    for (const card of cards) card.hidden=category!=="all" && card.dataset.category!==category;
    const count=cards.filter(card=>!card.hidden).length;
    $("#filter-result").textContent=count+(count===1?" quest shown":" quests shown");
    refreshSection();
  }));

  for(const card of cards) {
    if($(".challenge",card)) $(".card-action span",card).textContent="Open side quest";
  }
  const dialog=$("#quest-dialog"), content=$("#dialog-content");
  let opener=null;
  if (typeof dialog.showModal==="function") {
    for (const card of cards) {
      const summary=$("summary",card), title=$(".card-title",card).textContent;
      const action=$(".challenge",card)?"Open side quest for ":"Read field notes for ";
      summary.setAttribute("aria-label",action+title);
      summary.setAttribute("aria-haspopup","dialog");
      summary.setAttribute("role","button");
      summary.addEventListener("click",event=>{
        event.preventDefault();
        opener=summary;
        const banner=$(".quest-art",card).cloneNode();
        banner.className="dialog-banner";
        const heading=document.createElement("div");
        heading.className="dialog-heading";
        heading.append($(".card-type",card).cloneNode(true));
        const headingText=document.createElement("h2");
        headingText.id="dialog-title";headingText.textContent=title;
        heading.append(headingText);
        content.replaceChildren(banner,heading,$(".field-content",card).cloneNode(true));
        prepareChallenge(card,content);
        dialog.className="quest-dialog "+card.classList[1];
        dialog.showModal();
        document.body.classList.add("dialog-open");
        dialog.scrollTop=0;
      });
    }
    for(const close of $$(".dialog-close,.dialog-return",dialog)) {
      close.addEventListener("click",()=>dialog.close());
    }
    dialog.addEventListener("click",event=>{
      if (event.target!==dialog) return;
      const rect=dialog.getBoundingClientRect();
      if (event.clientX<rect.left || event.clientX>rect.right || event.clientY<rect.top || event.clientY>rect.bottom) dialog.close();
    });
    dialog.addEventListener("close",()=>{
      document.body.classList.remove("dialog-open");
      if (opener?.isConnected) opener.focus({preventScroll:true});
      content.replaceChildren();opener=null;
    });
  } else {
    for (const card of cards) prepareChallenge(card,card);
  }

  const emailLink=$(".address a"), copy=$("#copy"), copyResult=$("#copy-result");
  let feedbackTimer;
  copy.addEventListener("click",async()=>{
    const address=emailLink.textContent.trim();
    try {
      await navigator.clipboard.writeText(address);
      copyResult.textContent="Email address copied.";
    } catch {
      const range=document.createRange();
      range.selectNodeContents(emailLink);
      const selection=window.getSelection();
      selection.removeAllRanges();selection.addRange(range);
      let copied=false;
      try {copied=document.execCommand("copy");} catch { /* Selection remains available. */ }
      copyResult.textContent=copied?"Email address copied.":"Email selected. Use your device’s copy command.";
    }
    clearTimeout(feedbackTimer);
    feedbackTimer=setTimeout(()=>{copyResult.textContent="";},4000);
  });

  const sound=$("#sound"), soundLabel=$("#sound-label"), soundStatus=$("#sound-status");
  const Context=window.AudioContext || window.webkitAudioContext;
  if (!Context) {sound.classList.remove("js-only");sound.hidden=true;return;}
  let audio=null, volume=null, enabled=false, revision=0;
  // Audio is synthesised locally and starts only after the visitor enables it.
  function makeAmbience() {
    audio=new Context();
    const length=audio.sampleRate*7, buffer=audio.createBuffer(1,length,audio.sampleRate);
    const samples=buffer.getChannelData(0);
    let previous=0;
    for (let i=0;i<length;i++) {
      previous=(previous+Math.random()*.12-.06)/1.025;
      const envelope=.74+.18*Math.sin(i/length*Math.PI*2)+.08*Math.sin(i/length*Math.PI*6);
      samples[i]=previous*envelope;
    }
    for (let j=0;j<39;j++) {
      const start=Math.floor(Math.random()*(length-800)), strength=.07+Math.random()*.2;
      for (let k=0;k<540;k++) samples[start+k]+=(Math.random()*2-1)*strength*Math.exp(-k/(35+j%29));
    }
    const source=audio.createBufferSource();source.buffer=buffer;source.loop=true;
    const filter=audio.createBiquadFilter();filter.type="lowpass";filter.frequency.value=1700;
    volume=audio.createGain();volume.gain.value=0;
    source.connect(filter);filter.connect(volume);volume.connect(audio.destination);source.start();
  }
  function labelSound() {
    sound.setAttribute("aria-pressed",String(enabled));sound.title="Turn camp sound "+(enabled?"off":"on");
    soundLabel.textContent=enabled?"Sound on":"Sound off";
    sound.firstElementChild.className="icon "+(enabled?"sound":"mute");
  }
  async function syncSound() {
    const pass=++revision;
    if (!audio) return;
    if (!enabled || document.hidden) {
      volume.gain.cancelScheduledValues(audio.currentTime);
      volume.gain.setTargetAtTime(0,audio.currentTime,.018);
      setTimeout(()=>{if(revision===pass && audio.state==="running") audio.suspend().catch(()=>{});},110);
      return;
    }
    await audio.resume();
    if (revision!==pass) return;
    volume.gain.cancelScheduledValues(audio.currentTime);
    volume.gain.setTargetAtTime(.38,audio.currentTime,.12);
  }
  sound.addEventListener("click",async()=>{
    try {
      if (!audio) makeAmbience();
      enabled=!enabled;labelSound();await syncSound();
    } catch {
      enabled=false;labelSound();soundStatus.textContent="Camp sound is unavailable in this browser.";
    }
  });
  document.addEventListener("visibilitychange",()=>{syncSound().catch(()=>{});});
  window.addEventListener("pagehide",()=>{if(audio) audio.suspend().catch(()=>{});});
})();
