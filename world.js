/* A fixed, low-resolution character field stays aligned with the painted world.
   Wind and pointer forces bend the tips of the glyphs while their roots stay put. */
(() => {
  "use strict";
  const world = document.getElementById("world");
  const canvas = document.getElementById("meadow");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const hero = world.closest(".hero");
  const camper = document.getElementById("camper");
  const motionButton = document.getElementById("motion");
  const gustButton = document.getElementById("gust");
  const media = matchMedia("(prefers-reduced-motion: reduce)");
  const width = canvas.width;
  const height = canvas.height;
  const tau = 2 * Math.PI;
  let phase=document.documentElement.dataset.phase || "night";
  let progress=.5;
  const palettes={
    morning:[
      ["#48623e","#78914c","#b2c764"], ["#405d3f","#7a9654","#b9c777"],
      ["#51633c","#8e9e50","#d0ce76"], ["#796638","#b9a858","#ebda84"],
      ["#815f33","#bb9146","#f4cb6e"]
    ],
    day:[
      ["#285838","#5e943d","#92c74b"], ["#2c6041","#519247","#97c967"],
      ["#38683e","#70a44f","#bbd963"], ["#617334","#99ac3f","#d4d961"],
      ["#776733","#ba9b42","#e4cd65"]
    ],
    sunset:[
      ["#423741","#855445","#bf7645"], ["#483744","#775041","#ad6d45"],
      ["#51383e","#95573d","#cf864c"], ["#683e33","#ab6732","#e69351"],
      ["#6d4035","#bc6935","#ffae62"]
    ],
    night:[
      ["#2b463b","#4d6b50","#79906a"], ["#29443e","#456958","#62866d"],
      ["#334737","#627451","#8e9b6b"], ["#3b4c3b","#6d7851","#a19f70"],
      ["#464937","#84744c","#b89a61"]
    ]
  };
  const terrain = [[0,239],[95,233],[167,249],[250,235],[342,235],[427,256],[504,252],
    [572,242],[639,252],[687,243],[728,242],[783,249],[844,237],[900,243]];
  const clumps = [];
  const sparks = [];
  let seed = 863794;
  let elapsed = 0;
  let lastFrame = 0;
  let frameId = 0;
  let gustStart = -10;
  let inView = true;
  let overrideMotion = null;
  let running = !media.matches;
  let worldBounds = null;
  const pointer = { x:-1000, y:-1000, strength:0, active:false, direction:1 };

  function random() {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function groundAt(x) {
    const j = terrain.findIndex(point => point[0] >= x);
    if (j <= 0) return terrain[0][1];
    const [a,b] = terrain[j-1], [c,d] = terrain[j];
    return b + (d-b)*(x-a)/(c-a);
  }
  function pathAt(y) {
    return 657 - (y-263)*.93 + 12*Math.sin((y-253)/14);
  }
  for (let i = 0; i < 2100; i++) {
    const x = random()*width;
    const ground = groundAt(x)+2;
    const y = ground + 2 + random()*(height-ground-2);
    const depth = (y-ground)/(height-ground);
    const pathWidth = Math.max(0,(y-255)*.31+10);
    if (y>=252 && Math.abs(x-pathAt(y)) < pathWidth+2 && random()<.97) continue;
    if (x>612 && x<809 && y<277 && random()<.98) continue;
    if (depth<.2 && random()<.45) continue;
    // Patches and gaps give waves an edge the eye can follow.
    const cover = .51 + .2*Math.sin(x*.112 + y*.075) + .22*Math.cos(x*.051-y*.14);
    if (random() > cover+.14) continue;
    const warm = x>588 && x<754 && y<289;
    clumps.push({
      x:Math.round(x), y:Math.round(y), depth,
      pattern:Math.floor(random()*4),
      size:Math.min(2,Math.floor(depth*2.26+random()*.56)),
      colour:warm ? (random()<.52 ? 4 : 3) : Math.floor(random()*3),
      phase:random()*tau, bend:0, velocity:0
    });
  }
  clumps.sort((a,b) => a.y-b.y);
  for (let i=0;i<15;i++) sparks.push({phase:random(), side:random()-.5, rate:random()*.3+.65});

  // An atlas stores a family of bitmap glyphs based on the marks backslash,
  // vertical bar, slash, apostrophe and comma. Each strip is an ASCII tuft.
  const cellW=31, cellH=16, levels=13;
  const tufts=[
    [[-3,-2,.62],[-1,0,1],[2,2,.86]],
    [[-4,-3,.65],[-2,-1,.75],[1,1,1],[4,3,.63]],
    [[-2,-1,1],[1,2,.77]],
    [[-4,-2,.54],[-1,-1,.94],[2,1,1],[4,3,.72]]
  ];
  function atlasRow(colour,pattern,size) {return (colour*4+pattern)*3+size;}
  function grassAtlas(palette) {
    const atlas=document.createElement("canvas");
    atlas.width=cellW*levels;
    atlas.height=cellH*palette.length*4*3;
    const pen=atlas.getContext("2d");
    for (let col=0;col<palette.length;col++) {
      for (let type=0;type<tufts.length;type++) {
        for (let size=0;size<3;size++) {
          const row=atlasRow(col,type,size)*cellH;
          for (let state=0;state<levels;state++) {
            const bend=state-6;
            const ax=state*cellW+15, ay=row+cellH-2;
            for (const [offset,tilt,length] of tufts[type]) {
              const bladeH=Math.max(2,Math.round((3.5+size*2.0)*length));
              const rootX=ax+Math.round(offset*(.61+size*.23));
              const rootY=ay-(Math.abs(offset)%2);
              let prevX=rootX;
              for (let k=0;k<=bladeH;k++) {
                const fraction=k/bladeH;
                const x=rootX+Math.round(tilt*fraction*(.49+size*.18)+bend*(.48+size*.19)*fraction*fraction);
                pen.fillStyle=palette[col][fraction>.73?2:(fraction>.22?1:0)];
                pen.fillRect(Math.min(x,prevX),rootY-k,Math.abs(x-prevX)+1,1);
                prevX=x;
              }
            }
          }
        }
      }
    }
    return atlas;
  }

  // Render the pixel halo and disc only when the light changes. A minute tick
  // moves the whole sprite on its arc, independently of the animation loop.
  function skySprite(phase) {
    const light=document.createElement("canvas");
    light.width=light.height=144;
    const brush=light.getContext("2d");
    const night=phase==="night";
    const radius={morning:21,day:17,sunset:22,night:18}[phase];
    const tint={
      morning:["#fff8d6","#ffe396","#fff2a5"],
      day:["#fffde0","#ffec95","#fffad2"],
      sunset:["#fff5ba","#ffc76f","#ffac44"],
      night:["#fff1c8","#efd498","#cfdaff"]
    }[phase];
    for(let y=-71;y<72;y+=2) {
      for(let x=-71;x<72;x+=2) {
        const d=Math.hypot(x,y);
        const lit=d<=radius && (!night || Math.hypot(x-7,y+6)>15.8);
        if(lit) {
          brush.fillStyle=(d>radius-2.1 || (!night && y>radius*.65)) ? tint[1] : tint[0];
          brush.fillRect(71+x,71+y,2,2);
          continue;
        }
        const intensity=Math.max(0,1-Math.max(0,d-radius)/(night?37:50));
        if(intensity>0) {
          brush.globalAlpha=(night ? .14 : .38)*Math.round(intensity*intensity*12)/12;
          brush.fillStyle=tint[2];
          brush.fillRect(71+x,71+y,2,2);
          brush.globalAlpha=1;
        }
      }
    }
    return light;
  }
  // Coordinates stay clear of the highest peaks and the mobile crop.
  const arcs={
    morning:[553,80,651,51,4], day:[651,51,720,51,13],
    sunset:[720,51,809,83,6], night:[550,68,802,66,24]
  };
  let atlas=grassAtlas(palettes[phase]);
  let disc=skySprite(phase);
  function sky(t) {
    const [x0,y0,x1,y1,lift]=arcs[phase];
    const x=Math.round(x0+(x1-x0)*progress);
    const y=Math.round(y0+(y1-y0)*progress-lift*Math.sin(Math.PI*progress));
    ctx.drawImage(disc,x-72,y-72);
    if(phase==="night") {
      // The star coordinates match the highlights in the night painting.
      ctx.fillStyle="#fff8d9";
      let index=0;
      for (const [sx,sy] of [[537,40],[812,26],[746,80],[498,78],[873,87],[634,69]]) {
        const shimmer=Math.sin(t*1.8+index++*2.3);
        if (shimmer<.2 || Math.hypot(sx-x,sy-y)<26) continue;
        ctx.globalAlpha=shimmer*.8;
        ctx.fillRect(sx-4,sy,9,1);
        ctx.fillRect(sx,sy-4,1,9);
        ctx.fillRect(sx-1,sy-1,3,3);
      }
      ctx.globalAlpha=1;
      return;
    }
    // A small flock follows the breeze. Wings alternate between two shapes.
    const lead=305+(260+t*6)%665;
    ctx.fillStyle=phase==="sunset"?"#5f4058":"#456071";
    let i=0;
    for (const [ox,oy] of [[0,0],[-13,-6],[-22,5],[-39,9],[-26,-10]]) {
      const bx=Math.round(lead+ox), by=Math.round(65+oy+2*Math.sin(t*.92+i));
      const wing=Math.sin(t*4.1+i++*1.5)>.05?1:0;
      ctx.fillRect(bx,by,2,1);
      ctx.fillRect(bx-2,by-wing,2,1);
      ctx.fillRect(bx+2,by-wing,2,1);
      ctx.fillRect(bx-4,by-1-wing,2,1);
      ctx.fillRect(bx+4,by-1-wing,2,1);
    }
  }
  ctx.imageSmoothingEnabled=false;
  function paint(dt,still=false) {
    ctx.clearRect(0,0,width,height);
    const t=elapsed, gustAge=t-gustStart;
    sky(t);
    pointer.strength += ((pointer.active ? 1 : 0)-pointer.strength)*Math.min(1,dt*12);
    const gustHead=(gustAge/1.9)*1040-50;
    for (const blade of clumps) {
      const {x,y,depth,phase}=blade;
      const slowWave=Math.sin(x*.022+y*.041-t*1.42);
      const ripple=Math.sin(x*.049-y*.05-t*2.2+phase*.14);
      const breeze=still?0:((1.15+depth*.64)*slowWave + .8*ripple);
      const dx=x-pointer.x, dy=y-pointer.y;
      const distance=Math.hypot(dx,dy*1.3);
      let touch=0;
      if (distance<43 && pointer.strength>.005) {
        const direction=Math.abs(dx) > 2 ? Math.sign(dx) : pointer.direction;
        touch=direction*Math.pow(1-distance/43,1.23)*pointer.strength*7.6;
      }
      const gust=gustAge>=0 && gustAge<2.2 ? 4.5*Math.exp(-((x-gustHead)**2)/3400) : 0;
      // A critically damped approximation gives a short, visible return to rest.
      const target=touch+gust;
      if (dt>0) {
        const step=Math.min(dt,.05);
        blade.velocity += ((target-blade.bend)*95 - blade.velocity*15)*step;
        blade.bend += blade.velocity*step;
      }
      const state=Math.max(0,Math.min(12,Math.round(breeze+blade.bend)+6));
      const sy=atlasRow(blade.colour,blade.pattern,blade.size)*cellH;
      ctx.drawImage(atlas,state*cellW,sy,cellW,cellH,x-15,y-cellH+2,cellW,cellH);
    }
    // The underlying painting contains a still fire. The luminous core and
    // embers add motion without changing the camp's layout.
    const flick=still?0:Math.sin(t*6.2)*1.5+Math.sin(t*12)*.6;
    ctx.fillStyle="#ffca69";
    ctx.fillRect(659,259-Math.round(flick),2,6+Math.round(flick));
    ctx.fillStyle="#fff0bd";
    ctx.fillRect(661,262-Math.round(flick),2,5+Math.round(flick));
    for (const spark of sparks) {
      const f=(spark.phase+t*.26*spark.rate)%1;
      const x=Math.round(661+spark.side*11+f*f*9+Math.sin(f*5+spark.phase*8)*f*5);
      const y=Math.round(255-31*f);
      ctx.fillStyle=f<.32?"#ffcc78":(f<.66?"#dc9a5c":"#947155");
      if (f<.92) ctx.fillRect(x,y,1,f<.25?2:1);
    }
    if (phase==="day" || phase==="morning") return;
    for (let i=0;i<12;i++) {
      const phase=i*6.13, x0=440+(i*91)%404, y0=235+(i*31)%61;
      const glow=.5+.5*Math.sin(t*.74+phase);
      if (glow<.53) continue;
      const x=Math.round(x0+Math.sin(t*.25+phase)*3),y=Math.round(y0+Math.sin(t*.37-phase)*2);
      ctx.fillStyle=glow>.87?"#d6ca8f":"#80936e";
      ctx.fillRect(x,y,1,1);
    }
  }
  function tick(now) {
    frameId=0;
    if (!running || !inView || document.hidden) return;
    if (!lastFrame) lastFrame=now-34;
    const dt=(now-lastFrame)/1000;
    if (dt>=1/30) {
      const step=Math.min(.075,dt);
      elapsed+=step;lastFrame=now;
      paint(step);
    }
    frameId=requestAnimationFrame(tick);
  }
  function syncAnimation() {
    cancelAnimationFrame(frameId);frameId=0;lastFrame=0;
    if (running && inView && !document.hidden) frameId=requestAnimationFrame(tick);
  }
  function updateMotion() {
    running=overrideMotion ?? !media.matches;
    document.documentElement.classList.toggle("still",!running);
    const label=running?"Pause scene animation":"Play scene animation";
    motionButton.setAttribute("aria-label",label);
    motionButton.title=label;
    motionButton.firstElementChild.className="icon "+(running?"pause":"play");
    pointer.active=false;
    if (!running) {
      pointer.strength=0;
      for (const tuft of clumps) {tuft.bend=0;tuft.velocity=0;}
      paint(0,true);
    }
    syncAnimation();
  }
  motionButton.addEventListener("click",()=>{overrideMotion=!running;updateMotion();});
  media.addEventListener("change",()=>{overrideMotion=null;updateMotion();});
  function measure() {
    const box=world.getBoundingClientRect();
    const scale=Math.max(box.width/width,box.height/height);
    const anchor=Number(getComputedStyle(world).getPropertyValue("--anchor")) || .86;
    worldBounds={box,scale,offset:(box.width-width*scale)*anchor,top:box.height-height*scale};
  }
  // The sprite is painted at (620,235) in each 900 × 340 landscape.
  // Reuse the grass's object-fit crop so its target never drifts on resize.
  function placeCamper() {
    measure();
    if (!camper) return;
    const {scale,offset}=worldBounds;
    const x=offset+633*scale;
    camper.style.left=x+"px";
    camper.style.setProperty("--room-right",(worldBounds.box.width-x)+"px");
    camper.style.bottom=((height-253)*scale)+"px";
    camper.style.width=Math.max(44,30*scale)+"px";
    camper.style.height=Math.max(44,38*scale)+"px";
    camper.hidden=false;
  }
  function point(event) {
    if (!running) return;
    if (!worldBounds) measure();
    const {box,scale,offset,top}=worldBounds;
    const x=(event.clientX-box.left-offset)/scale;
    const y=(event.clientY-box.top-top)/scale;
    pointer.direction=x>=pointer.x?1:-1;
    pointer.x=x;pointer.y=y;
    pointer.active=x>=0 && x<=width && y>=groundAt(x)-22 && y<=height+12;
  }
  hero.addEventListener("pointermove",point,{passive:true});
  hero.addEventListener("pointerdown",point,{passive:true});
  const release=()=>{pointer.active=false;};
  hero.addEventListener("pointerleave",release);
  hero.addEventListener("pointercancel",release);
  hero.addEventListener("pointerup",event=>{if(event.pointerType!=="mouse") release();});
  window.addEventListener("scroll",()=>{worldBounds=null;},{passive:true});
  new ResizeObserver(placeCamper).observe(world);
  placeCamper();
  let resetBend=0;
  gustButton.addEventListener("click",()=>{
    if (running) {gustStart=elapsed;return;}
    // With motion paused, an explicit press shows one pose and returns to rest.
    clearTimeout(resetBend);
    for (const blade of clumps) blade.bend=3;
    paint(0,true);
    resetBend=setTimeout(()=>{
      if (!running) {for (const blade of clumps) blade.bend=0;paint(0,true);}
    },700);
  });
  document.addEventListener("camp-time",({detail})=>{
    if (phase!==detail.phase) {
      phase=detail.phase;
      atlas=grassAtlas(palettes[phase]);
      disc=skySprite(phase);
    }
    progress=detail.progress;
    // Update even when ambient movement is paused. Preserve the wind state.
    paint(0,!running);
  });
  document.addEventListener("visibilitychange",syncAnimation);
  new IntersectionObserver(entries=>{
    inView=entries[0].isIntersecting;syncAnimation();
  },{rootMargin:"20px"}).observe(world);
  paint(0,!running);
  updateMotion();
})();
