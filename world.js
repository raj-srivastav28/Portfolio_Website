/* Raj's Realm • the falls
   Everything is drawn here, including the letters that make up the landscape.
   Static scenery is typeset once per size / lighting change. Each live frame
   composites it with water, wind, the traveller, rain and the mouse's wake. */
(() => {
  "use strict";
  const byId = id => document.getElementById(id);
  const canvas=byId("meadow"), ctx=canvas.getContext("2d",{alpha:false});
  if (!ctx) return;
  const welcome=byId("camp"), camp=byId("camper"), motion=byId("motion"), rainControl=byId("rain");
  const root=document.documentElement, reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const {PI,sin,cos,min,max,abs,sqrt,exp,round,floor}=Math;
  const tau=2*PI, pad=42;
  const clamp=(n,lo=0,hi=1)=>min(hi,max(lo,n));
  const frac=n=>n-floor(n);
  const lerp=(a,b,t)=>a+(b-a)*t;
  const smooth=x=>x*x*(3-2*x);
  let seed=92;
  function rnd() {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed / 4294967296;
  }
  const pick=text=>text[floor(rnd()*text.length)];
  // Smooth, repeatable value noise for ridgelines, water, craters and moss.
  const field=Float32Array.from({length:65536},rnd);
  function noise(x,y=0) {
    const i=floor(x),j=floor(y),a=smooth(x-i),b=smooth(y-j);
    const p=(i+j*256)&65535;
    return lerp(lerp(field[p],field[(p+1)&65535],a),
                lerp(field[(p+256)&65535],field[(p+257)&65535],a),b);
  }
  function fb(x,y=0) {
    return .53*noise(x,y)+.26*noise(x*2.3+37,y*2.2)+.14*noise(x*5.5,y*4.8+25)+.07*noise(x*12+5,y*13);
  }
  const colourCache=new Map();
  function colour(s) {
    if(!colourCache.has(s)) colourCache.set(s,[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)));
    return colourCache.get(s);
  }
  function mix(a,b,t) {
    a=colour(a); b=colour(b); t=clamp(t);
    return "#"+(0x1000000+round(lerp(a[0],b[0],t))*65536+round(lerp(a[1],b[1],t))*256+round(lerp(a[2],b[2],t))).toString(16).slice(1);
  }
  function curve(points,u) {
    for(let i=1;i<points.length;i++) {
      const [x,y]=points[i-1], [r,s]=points[i];
      if(u<=r) return lerp(y,s,clamp((u-x)/(r-x)));
    }
    return points[points.length-1][1];
  }
  // Palettes progress from the sky down into the deepest foreground shadow.
  const atmosphere={
    night:{
      sky:["#040c1c","#122e52","#4388a0"], sun:"#edfcff",halo:"#a2e9ff",cloud:"#7ca9ca",
      stone:["#3b6584","#213f5d","#102b40","#081d29","#04121c"],ice:"#bceaf5",
      water:["#285878","#112e47","#071928"], falls:"#85d7e4",
      grass:["#041519","#103731","#286556","#73b48a","#d2e698"], spark:"#e5ff88"
    },
    sunset:{
      sky:["#221c47","#914978","#ffac67"], sun:"#fff2b8",halo:"#ffae56",cloud:"#ffbc9e",
      stone:["#aa6374","#6c4368","#412f56","#27233d","#120f26"],ice:"#ffcdab",
      water:["#c06e73","#673c60","#241e39"], falls:"#eeb3af",
      grass:["#180f24","#392236","#71403d","#c5784e","#ffcf7b"],spark:"#ffe397"
    },
    morning:{
      sky:["#365e91","#db93a0","#ffe5aa"],sun:"#ffffe2",halo:"#ffda80",cloud:"#ffe4cc",
      stone:["#c38e93","#876e84","#4b526e","#263a4c","#112133"],ice:"#fff0d0",
      water:["#d8988c","#596782","#193953"],falls:"#d8e4df",
      grass:["#102421","#32503b","#6c8a47","#c3be5e","#ffdd85"],spark:"#fff39c"
    },
    day:{
      sky:["#07508c","#3a9fc5","#d5f4d8"],sun:"#fffde1",halo:"#fff1a3",cloud:"#e6fbf7",
      stone:["#77a9b4","#478299","#23607a","#103f52","#092a36"],ice:"#dcfff9",
      water:["#52b5c6","#157595","#063750"],falls:"#acfcff",
      grass:["#092721","#105341","#28885c","#83c94f","#efff94"],spark:"#f8ff8e"
    }
  };
  let phase=root.dataset.phase||"night", progress=.5, c=atmosphere[phase];
  let w=0,h=0,dpr=1,k,cell,horizon,sunX,sunY,sunR,fallX,fallY,fallW,poolY,heroX,heroY,unit;
  let sky,land,bank,meadow,atlas,blades,stars,glints,drops,spray,motes,streaks;
  let t=0,previous=0,request=0,manual=null,active=!reduced.matches,wet=true,gust=-20;
  let front=0,panX=0,panY=0,lastRipple=-1,lastPointer=null;
  const ripples=[],dust=[];
  const cursor={x:-200,y:-200,tx:0,ty:0,force:0,inside:false,side:1};
  const font=(p,n)=>{p.font=n+'px "Courier New",monospace';p.textBaseline="middle";p.textAlign="center";};
  function layer(width=w+2*pad,height=h+2*pad,margin=pad) {
    const el=document.createElement("canvas");
    el.width=round(width*dpr);el.height=round(height*dpr);
    const p=el.getContext("2d");
    p.setTransform(dpr,0,0,dpr,margin*dpr,margin*dpr);
    font(p,cell*1.6);
    return p;
  }
  function paste(p,x=0,y=0,other=ctx){
    other.drawImage(p.canvas,x-pad,y-pad,p.canvas.width/dpr,p.canvas.height/dpr);
  }
  function glow(p,x,y,r,tone,power=1,ratio=1){
    p.save();p.translate(x,y);p.scale(1,ratio);
    const g=p.createRadialGradient(0,0,0,0,0,r);
    g.addColorStop(0,tone);g.addColorStop(.29,tone+'8c');g.addColorStop(.68,tone+'22');g.addColorStop(1,tone+'00');
    p.globalAlpha*=power;p.fillStyle=g;p.fillRect(-r,-r,r*2,r*2);p.restore();
  }
  function wash(p,from,to,tones){
    const g=p.createLinearGradient(0,from,0,to);
    tones.forEach((v,i)=>g.addColorStop(i/(tones.length-1),v));
    p.fillStyle=g;p.fillRect(-pad,from,w+pad*2,to-from);
  }
  function makeSky(){
    const p=layer();stars=[];
    wash(p,-pad,horizon+35,c.sky);
    glow(p,sunX,sunY,sunR*3.55,c.halo,phase==="night"?.37:.54);
    glow(p,sunX,sunY,sunR*1.52,c.halo,.57);
    const dark=phase==="night"||phase==="sunset";
    for(let i=0;i<w*h/1650;i++){
      const x=rnd()*w,y=rnd()*h*.42;
      if((x-sunX)**2+(y-sunY)**2<sunR**2)continue;
      if(dark&&rnd()<.11)stars.push({x,y,start:rnd()*tau});
      p.fillStyle=c.sun;p.globalAlpha=(dark?.8:.22)*rnd();
      p.fillText(dark?pick("...+.' :"):pick("., .-"),x,y);
    }
    p.globalAlpha=1;
    // A solid rim keeps the disc legible. Its face is built from type, with
    // clustered lunar maria at night and bright sunspots in the other phases.
    const s=max(2.8,cell*.76),moon=phase==="night";
    const shade=moon?"#75a7c7":c.halo;
    p.fillStyle=mix(shade,c.sun,.78);
    for(let y=-sunR;y<sunR;y+=s){
      const span=round(sqrt(max(0,sunR*sunR-y*y))/s)*s;
      p.fillRect(sunX-span,sunY+y,2*span,s+.5);
    }
    font(p,s*1.67);
    for(let y=-sunR;y<=sunR;y+=s*1.45)for(let x=-sunR;x<sunR;x+=s){
      const u=x/sunR,v=y/sunR,d=u*u+v*v;
      if(d>1)continue;
      const maria=fb(u*3.7+16.5,v*3.1+4.8);
      const value=clamp((maria-.32)*2.55+v*.21+d*.15);
      const tint=moon?(.12+(1-value)*.86):.6+.4*maria;
      p.fillStyle=mix(shade,c.sun,tint);
      p.fillRect(sunX+x-s*.5,sunY+y-s*.7,s+.15,s*1.5);
      p.fillStyle=mix(shade,c.sun,moon?rnd()*.8:.5+rnd()*.5);
      p.fillText(pick(":+*%#:=@o."),sunX+x,sunY+y);
    }
    // Long, broken horizontal banks of cloud in the vocabulary of the lake.
    font(p,cell*1.5);
    for(let y=h*.045;y<h*.435;y+=cell*1.22){
      for(let x=-pad;x<=w+pad;x+=cell){
        const u=x/w,v=y/h;
        const f=fb(u*5,v*18+16.4)+.055*sin(u*14+v*30);
        if(f<.489||((x-sunX)**2+(y-sunY)**2<sunR**2&&v<sunY/h+.05))continue;
        const m=clamp((f-.484)*4.7);
        p.globalAlpha=m*(dark?.27:.57)*clamp((v-.045)*27);
        p.fillStyle=c.cloud;
        if(m>.65){p.globalAlpha*=.45;p.fillRect(x,y,cell+1,cell*1.3);p.globalAlpha*=2;}
        p.fillText(m>.75?pick("==~+_-"):pick("-_. ~:"),x,y+cell*.55);
      }
    }
    p.globalAlpha=1;
    return p;
  }

  // A branching silhouette under the needles prevents distant trees turning
  // into a flat field of noise as their character cells get smaller.
  function fir(p,x,y,size,col,lit,detail=false) {
    const width=size*(.114+rnd()*.082);
    const step=max(2.6,min(cell*1.2,size*.034)),lean=(rnd()-.5)*size*.054;
    p.fillStyle=col;
    p.fillRect(x-size*.011,y-size*.94,max(1,size*.022),size*.95);
    font(p,step*1.69);
    for(let i=0;i<14;i++){
      const v=i/14,cy=y-size+v*size*.86,cx=x+lean*(1-v);
      const b=width*(.1+v)*(.76+rnd()*.42),a=size*(.09+rnd()*.095);
      p.fillStyle=col;
      p.beginPath();p.moveTo(cx,cy-.018*size);
      p.lineTo(cx-b,cy+a);p.lineTo(cx-b*.43,cy+a*.76);
      p.lineTo(cx-b*.3,cy+a*.91);p.lineTo(cx,cy+a*.80);
      p.lineTo(cx+b*.48,cy+a);p.lineTo(cx+b*.42,cy+a*.77);p.lineTo(cx+b,cy+a*.91);p.closePath();p.fill();
      if(!detail)continue;
      const f=(x<sunX?1:-1);
      for(let j=0;j<b/step*4.6;j++){
        const side=rnd()<.5?1:-1,off=rnd()*1.17;
        const px=cx+side*off*b,py=cy+off*a*.9+(rnd()-.36)*step*2;
        p.fillStyle=side===f&&rnd()<.36?lit:col;
        p.fillText(pick("/|\\^v;:"),px,py);
      }
    }
  }
  const ridges=[
    [[0,.34],[.12,.27],[.24,.375],[.355,.212],[.43,.32],[.46,.295],[.54,.396],[.625,.361],[.67,.393],[.78,.245],[.89,.36],[1,.245]],
    [[0,.17],[.12,.298],[.18,.268],[.3,.371],[.375,.335],[.44,.423],[.555,.47],[.72,.36],[.81,.316],[.936,.265],[1,.186]],
    [[0,.325],[.21,.386],[.345,.43],[.46,.48],[.54,.512],[.65,.469],[.715,.462],[.87,.36],[1,.383]]
  ];
  function makeLand(){
    const p=layer(),step=cell*.92;
    for(let i=0;i<3;i++){
      const base=c.stone[i],light=mix(base,c.ice,.39-i*.087);
      const top=x=>h*(curve(ridges[i],x/w)+(fb(x/w*14,i*4+27)-.5)*(.117-i*.023));
      font(p,step*1.6);
      for(let x=-pad;x<w+pad;x+=step){
        const y0=round(top(x)/step)*step;
        const up=(top(x+step*2)-top(x-step*2))/step*(x<sunX?1:-1);
        p.fillStyle=mix(base,light,.12*up);
        p.fillRect(x,y0,step+.7,horizon-y0+3);
        for(let y=y0;y<horizon;y+=step*1.32){
          const u=x/w,v=y/h,q=(y-y0)/h;
          const crag=fb(u*54+v*16,v*19),du=top(x+(y-y0)*.35)-y0;
          let value=clamp(.15+crag*.53+du/h+.11*up-.9*q+.09*rnd());
          const snow=!i&&v<.326+(crag-.5)*.147&&q<.018+crag*.087;
          if(snow)value=clamp(value+.26);
          const b=snow?c.ice:light;
          p.fillStyle=mix(base,b,value*(snow?.65:.41));
          p.fillRect(x,y,step+.65,step*1.36+.45);
          p.fillStyle=mix(base,b,value);
          p.fillText(snow?pick("#/\\%*@="):up>0?pick(" /:;++x"):pick(".\\.,|-"),x+step*.5,y+step*.67);
        }
      }
      if(i>0)for(let x=-pad;x<w+pad;x+=step*(i===1?1.3:.9)){
        const height=h*(.01+rnd()*.037)*(i===1?.52:1);
        fir(p,x,top(x)+height*.17,height,base,light);
      }
      wash(p,h*.4,horizon+6,["#ffffff00",mix(c.sky[2],base,.49)+(i===2?"4c":"85")]);
    }
    // Reflected far shore is softened, then raked with shifting strokes at runtime.
    p.save();p.translate(0,2*horizon);p.scale(1,-1);
    p.drawImage(p.canvas,-pad,-pad,p.canvas.width/dpr,p.canvas.height/dpr);p.restore();
    p.globalAlpha=.78;wash(p,horizon,h+pad,c.water);p.globalAlpha=1;
    glow(p,sunX,horizon+7,h*.245,c.halo,.4,.36);
    glow(p,sunX,horizon+h*.077,h*.22,c.halo,.26,1.03);
    font(p,cell*1.45);
    for(let y=horizon;y<h;y+=cell*1.15){
      for(let x=-pad;x<w+pad;x+=cell){
        const a=fb(x/w*16,y/h*88);
        const b=clamp(1-abs(x-sunX)/(sunR*(.45+2*(y/h-.5)+a*.55)));
        p.globalAlpha=clamp(.12+(a-.37)*.7+b*.27)*.85;
        p.fillStyle=a>.39?mix(c.falls,c.sun,b):c.water[2];
        p.fillText(pick(" ~--=_.: -"),x,y);
      }
    }
    p.globalAlpha=1;return p;
  }
  function rock(p,x,y,r,base,light){
    const rh=r*(.42+.31*rnd()),w1=.3+.27*rnd();
    p.beginPath();p.moveTo(x-r,y);p.lineTo(x-r*.87,y-rh*.56);p.lineTo(x-r*w1,y-rh);
    p.lineTo(x+r*.36,y-rh*.89);p.lineTo(x+r*.86,y-rh*.5);p.lineTo(x+r,y);p.closePath();
    p.fillStyle=base;p.fill();
    p.beginPath();p.moveTo(x-r*.85,y-rh*.54);p.lineTo(x-r*w1,y-rh);
    p.lineTo(x+r*.36,y-rh*.9);p.lineTo(x+r*.08,y-rh*.53);p.closePath();
    p.fillStyle=light;p.fill();
    font(p,min(r*.48,cell*1.5));
    for(let i=0;i<r*.45;i++){
      const u=rnd()-.5,v=rnd()*.44+.43;
      p.fillStyle=rnd()<.6?base:light;
      p.fillText(pick("#+/:;.'"),x+u*r*1.35,y-rh*v);
    }
  }
  function makeBanks(){
    const p=layer();
    const ledge=[[0,.295],[.08,.34],[.135,.326],[.22,.35],[.277,.351],[.298,.43],[.323,.427],[.33,.491],[.377,.501],[.392,.526],[.417,.529],[.42,.56],[.543,.54],[.716,.548],[.742,.519],[.812,.49],[.821,.441],[.923,.39],[1,.36]];
    const waterline=u=>h*curve([[0,.68],[.165,.62],[.245,.61],[.296,.59],[.44,.543],[.623,.544],[.78,.555],[.865,.602],[1,.67]],u);
    const lip=x=>h*(curve(ledge,x/w)+.069*(fb(x/w*12,70)-.5));
    const s=cell*.86;
    const face=c.stone[3],shadow=c.stone[4],lit=mix(face,c.falls,.27);
    for(let x=-pad;x<w+pad;x+=s){
      const u=x/w;
      if(u>.421&&u<.716)continue;
      const y0=round(lip(x)/s)*s,y1=waterline(u)+h*.014*noise(x/s*.3);
      const v=fb(x/s*.22,90);
      const base=mix(shadow,lit,v*.58);
      p.fillStyle=base;p.fillRect(x,y0,s+1,y1-y0);
      font(p,cell*1.4);
      for(let y=y0;y<y1;y+=s*1.5){
        const l=fb(x/s*.34,y/h*16+v),top=y-y0<h*.014;
        const moss=top||(l>.6&&y-y0<h*.104);
        p.fillStyle=moss?mix(c.grass[1],c.grass[2],.68*l):mix(shadow,lit,l*v*.97);
        p.fillRect(x,y,s+1,s*1.56);
        p.fillStyle=moss?mix(c.grass[1],c.grass[3],l):mix(shadow,lit,v*l*1.32);
        p.fillText(moss?pick("'v@*^v\\/+"):pick(":#%|!/:;|."),x+s*.5,y+s*.7);
      }
      p.fillStyle=shadow;p.globalAlpha=.39;
      p.fillRect(x,y1,s+1,(.42+rnd()*.4)*(y1-y0)*.32);
      p.globalAlpha=1;
    }
    for(let i=0;i<110;i++){
      const x=rnd()*w,u=x/w;
      if((u>.415&&u<.72)||abs(x-fallX)<fallW*.61)continue;
      fir(p,x,lip(x)+4,h*(.018+.105*rnd())*(u>.31&&u<.83?.63:1),face,lit,true);
    }
    for(let i=0;i<88;i++){
      const x=rnd()*w,u=x/w;
      if(u>.405&&u<.715||abs(x-fallX)<fallW*.71)continue;
      const r=(.003+rnd()*.038)*min(w,h);
      rock(p,x,waterline(u)+.032*h*rnd(),r,shadow,lit);
    }
    for(const [u,size] of [[.018,.32],[.085,.2],[.165,.136],[.843,.195],[.885,.28],[.966,.36],[1,.43]]){
      const x=w*u;
      fir(p,x,lip(x)+.034*h,h*size,shadow,mix(face,c.grass[2],.57),true);
    }
    // The base is continuous. Streams, individual drops and mist move over it.
    const length=poolY-fallY;
    for(let x=-fallW*.53;x<=fallW*.53;x+=s){
      const f=x/fallW, strength=noise(x/s*.57,15);
      const top=fallY+s*rnd()*1.5;
      const a=mix(c.falls,c.sun,strength*.72);
      const g=p.createLinearGradient(0,top,0,poolY);
      g.addColorStop(0,a);g.addColorStop(.38,mix(a,c.water[1],.31));
      g.addColorStop(.84,mix(c.falls,c.water[1],.56));g.addColorStop(1,c.falls);
      p.fillStyle=g;p.globalAlpha=.41+strength*.38;
      p.beginPath();p.moveTo(fallX+x,top);p.lineTo(fallX+x+s+.7,top);
      p.lineTo(fallX+x*1.34+s,poolY);p.lineTo(fallX+x*1.34,poolY);p.closePath();p.fill();
      p.globalAlpha=.51;font(p,s*1.7);
      for(let y=0;y<length;y+=s*1.37) {
        p.fillStyle=rnd()<.6?c.falls:c.ice;
        p.fillText(pick("::!|.'|"),fallX+x*(1+.34*y/length),top+y);
      }
    }
    p.globalAlpha=1;
    glow(p,fallX,poolY,fallW*2.22,c.falls,.72,.43);
    glow(p,fallX,poolY,fallW,c.sun,.84,.25);
    return p;
  }
  const nearShore=[[0,.63],[.102,.73],[.241,.756],[.325,.79],[.408,.788],[.47,.78],[.54,.798],[.59,.827],[.671,.802],[.722,.819],[.808,.79],[.884,.708],[1,.682]];
  const shore=x=>h*(curve(nearShore,x/w)+.052*(fb(x/w*12,104)-.5));
  function makeMeadow(){
    const p=layer();
    const s=cell,grass=c.grass;
    const leftPine=w<640?.006:.04;
    for(const [u,size] of [[-.014,.71],[leftPine,.58],[.109,.36],[.163,.165],[.827,.217],[.9,.38],[.978,.58],[1.023,.78]]){
      let x=u*w,r=size*h*(w<h?.66:1);
      fir(p,x,shore(x)+.012*h,r,grass[0],mix(grass[1],grass[2],.36),true);
    }
    font(p,s*1.6);
    for(let x=-pad;x<w+pad;x+=s){
      const y0=shore(x);
      const landColour=mix(grass[0],grass[1],.39);
      p.fillStyle=landColour;p.fillRect(x,y0,s+1,h+pad-y0);
      for(let y=y0;y<h+pad;y+=s*1.43){
        const n=fb(x/w*18,y/h*29),f=(y-y0)/(h-y0);
        const val=clamp(n*1.38-f*.73);
        p.fillStyle=mix(grass[0],grass[2],val*.63);
        p.fillRect(x,y,s+1,s*1.51);
        p.fillStyle=mix(grass[0],grass[3],.14+val*.48);
        p.fillText(pick("/|\\v:,.'"),x+s*.54,y+s*.78);
      }
    }
    for(let i=0;i<32;i++){
      const x=rnd()*w;
      if(x>w*.31&&x<w*.68)continue;
      rock(p,x,shore(x)+h*.1*rnd(),min(w*.07,h*.04)*(.2+rnd()),grass[0],grass[1]);
    }
    blades=[];
    const count=clamp(round(w*h/310),1100,4700);
    for(let i=0;i<count;i++){
      const x=rnd()*(w+pad*2)-pad,top=shore(x),y=top+rnd()*(h+pad-top);
      const depth=clamp((y-top)/(h-top));
      const gap=abs((x-heroX-unit*10)/(unit*24));
      if(gap<1&&abs(y-heroY)<unit*8.5*(1-gap*.6))continue;
      const nd=fb(x/w*18,y/h*29),pale=clamp(nd+.34*rnd()-.32*depth);
      blades.push({x,y,phase:tau*rnd(),style:floor(rnd()*3),
        tone:clamp(floor(pale*4),0,3),size:clamp(floor((depth+.5*rnd())*2),0,2),
        bend:0,velocity:0,flower:rnd()<.034});
    }
    blades.sort((a,b)=>a.y-b.y);
    glow(p,heroX+unit*18,heroY,unit*36,"#ff9626",.35,.36);
    return p;
  }

  // Pre-type three sizes of small ASCII tufts. Each blade pivots about its
  // own root. The animation chooses a new tilt from this strip of poses.
  const aw=54,ah=37,levels=11;
  function makeAtlas(){
    const sheet=document.createElement("canvas");
    sheet.width=aw*levels;sheet.height=ah*(4*3*3+1);
    const p=sheet.getContext("2d");
    const letters=[["\\","|","/"],["'","/","|","/"],["\\",",","|"]];
    for(let tone=0;tone<4;tone++)for(let size=0;size<3;size++)for(let type=0;type<3;type++){
      const row=tone*9+size*3+type;
      for(let pose=0;pose<levels;pose++){
        const line=letters[type],n=10+size*4,slant=(pose-5)*.192;
        for(let j=0;j<line.length;j++){
          const dx=(j-(line.length-1)/2)*n*.31;
          const sy=j===1?1.35:.9;
          p.save();p.translate(aw*pose+aw/2+dx,(row+1)*ah-3);
          p.transform(1,0,-slant,sy,0,0);
          font(p,n);
          p.fillStyle=mix(c.grass[tone],c.grass[tone+1],j===1?.81:.42);
          p.fillText(line[j],0,-n*.36);
          p.restore();
        }
        p.fillStyle=c.grass[tone+1];p.fillRect(aw*pose+aw/2+slant*n,(row+1)*ah-n-3,1.2,1.4);
      }
    }
    return sheet;
  }
  function refresh(){
    c=atmosphere[phase];seed=281974;
    cell=clamp(min(w/196,h/112),4.15,8.1);
    k=clamp(min(w/1080,h/790),.68,1.35);
    horizon=h*.543;
    sunR=min(h*.106,w*.172);
    sunX=w*(.57+.077*progress);sunY=h*(.235-.06*sin(PI*progress));
    fallX=w*.225;fallY=h*.343;fallW=min(h*.11,w*.097);poolY=h*.614;
    heroX=w*.451;heroY=h*.803;unit=clamp(min(h/274,w/180),1.55,4.8);
    sky=makeSky();land=makeLand();bank=makeBanks();meadow=makeMeadow();atlas=makeAtlas();
    const series=(n,fn)=>Array.from({length:round(n)},fn);
    glints=series(w*.43,()=>({x:rnd(),y:rnd(),s:rnd(),a:tau*rnd()}));
    drops=series(w*h/2550,()=>({x:rnd(),y:rnd(),speed:rnd(),depth:rnd()}));
    spray=series(fallW*5.75,()=>({x:rnd()-.5,v:rnd(),t:rnd(),seed:rnd()}));
    streaks=series(fallW*1.59,()=>({x:rnd()-.5,v:rnd(),t:rnd()}));
    motes=series(w/20+12,()=>({x:rnd()*w,y:h*(.63+.32*rnd()),seed:rnd()*tau,size:rnd()}));
    camp.hidden=false;
    camp.style.width=max(44,unit*22)+"px";camp.style.height=max(50,unit*29)+"px";
    canvas.classList.add("painted");
    welcome.classList.add("ready");
  }
  function water(){
    const p=ctx,s=cell;
    font(p,s*1.54);
    for(const a of glints){
      const y=horizon+a.y*h*.292;
      const x=a.x*w+sin(t*.81+a.a)*11;
      const light=exp(-((x-sunX)**2)/((sunR*(.31+a.y*.62))**2));
      const wave=.5+.5*sin(t*(.82+a.s)+a.a+sin(t*.72+a.y*33));
      p.fillStyle=light>.24?c.sun:c.falls;
      p.globalAlpha=(.13+light*.77)*(.09+.91*wave);
      p.fillText(a.s>.9?"~":(a.s>.6?"-=":"-"),x,y);
    }
    // Light path reflected across the lake.
    for(let j=0;j<46;j++){
      const f=j/45,y=horizon+f*h*.29;
      const x=sunX+(sin(j*12.22+t*.8)*.17+sin(j*.29+t*.62)*.13)*sunR;
      const len=sunR*(.41+.44*sin(j*4.27+t*.74))*(1-f*.62);
      p.globalAlpha=.12+.56*(1-f)*(.5+.5*sin(2.7*j-t*1.47));
      p.fillStyle=c.sun;
      p.fillRect(x-len*.5,y,len,1.4*k);
    }
    function ring(x,y,r,f){
      p.strokeStyle=c.ice;p.lineWidth=1.12*k;
      p.globalAlpha=f;
      p.beginPath();p.ellipse(x,y,r,r*.249,0,0,tau);p.stroke();
      p.globalAlpha=f*.83;
      p.fillStyle=c.sun;p.fillText("~",x+r*.75,y-r*.155);
    }
    if(wet)for(let i=0;i<38;i++){
      const a=frac(t*.71+i*.372),x=w*noise(i*16,floor(t*.71+i*.372)*4),y=h*(.545+.23*noise(i*4,42));
      ring(x,y,(2+a*22)*k,(1-a)*.42);
    }
    for(let i=ripples.length-1;i>=0;i--){
      const a=ripples[i],age=t-a.t;
      if(age>1.76){ripples.splice(i,1);continue;}
      const r=(6+sqrt(age)*82)*a.power;
      ring(a.x,a.y,r,.73*(1-age/1.76));
      if(age>.14)ring(a.x,a.y,r*.67,.41*(1-age/1.76));
    }
    p.globalAlpha=1;
  }
  function falls(){
    const p=ctx;
    font(p,cell*1.83);
    for(const a of streaks){
      const life=frac(t*(.72+.36*a.v)+a.t),f=.13*life+.87*life*life;
      const x=fallX+a.x*fallW*(1+f*.45)+sin(a.v*12+life*7)*1.7*k;
      const y=lerp(fallY,poolY,f);
      p.globalAlpha=.34+.55*a.v;
      p.fillStyle=a.v>.42?c.sun:c.falls;
      p.fillText(a.v>.83?"!":a.v>.53?"|":":",x,y);
      p.globalAlpha*=.36;
      p.fillRect(x,y,1.25*k,-(1+f*19)*k);
    }
    p.globalAlpha=1;
    glow(p,fallX,poolY-h*.012,fallW*1.33,c.ice,.44+.09*sin(t*3),.45);
    for(let j=0;j<6;j++){
      const u=frac(t*.31+j/6);
      p.globalAlpha=(1-u)*.55;p.lineWidth=1.38*k;p.strokeStyle=c.falls;
      p.beginPath();p.ellipse(fallX,poolY+u*12,fallW*(.65+u*1.6),fallW*(.09+u*.18),0,0,PI);p.stroke();
    }
    font(p,cell*1.34);
    for(const a of spray){
      const life=frac(t*(.76+a.seed*.86)+a.t);
      const x=fallX+a.x*fallW*(1.2+life*1.35);
      const y=poolY+a.seed*11-life*(1-life)*fallW*(.21+a.v*a.v*1.8);
      p.globalAlpha=(1-life)*.85+.13;p.fillStyle=a.seed>.38?c.sun:c.falls;
      p.fillText(a.v>.84?"o":a.v>.48?":":".",x,y);
      if(a.seed>.75)p.fillRect(x,y,k*1.84,k*1.84);
    }
    p.globalAlpha=1;
  }
  function fieldOfGrass(dt,offsetX,offsetY){
    const size=clamp(k,.72,1.15);
    const gustX=(t-gust)*w*.74-w*.1;
    const reach=clamp(w*.104,72,145);
    const mx=cursor.x-offsetX,my=cursor.y-offsetY;
    for(const b of blades) {
      const dx=b.x-mx,dy=(b.y-my)*1.42;
      const r=dx*dx+dy*dy;
      const touch=r<reach*reach?cursor.force*(1-sqrt(r)/reach)**1.45:0;
      const fx=clamp(dx/38,-1,1)*4.5+cursor.side*2.9;
      const wind=sin(.012*b.x+.006*b.y-t*1.7)+.54*sin(.029*b.x+b.phase*.44-t*2.46);
      const wave=abs(gustX-b.x)<w*.2?3.5*(1-abs(gustX-b.x)/(w*.2)):0;
      const target=.44+wind*1.24+wave+fx*touch;
      if(dt){
        // Critically damped spring. Cap the step during background throttling.
        const step=min(dt,.045);
        b.velocity+=(target-b.bend)*step*158;
        b.velocity*=exp(-step*13.2);
        b.bend+=b.velocity*step;
      }
      const pose=clamp(5+round(b.bend),0,10);
      const tone=touch>.31?min(3,b.tone+1):b.tone;
      const row=tone*9+b.size*3+b.style;
      ctx.drawImage(atlas,pose*aw,row*ah,aw,ah,
        b.x-aw*.5*size,b.y-(ah-3)*size,aw*size,ah*size);
      if(b.flower&&b.tone>0){
        ctx.fillStyle=b.tone===3?c.spark:"#ee8967";
        const x=b.x+b.bend*1.93*size,y=b.y-(10+b.size*4)*size;
        ctx.fillRect(x-1,y,3,1.4);ctx.fillRect(x,y-.9,1.3,3);
      }
    }
  }

  // Little hooded traveller with a red scarf, staff and satchel.
  const traveller=[
    "       ++++       ",
    "     +^^^^^^+     ",
    "    +^@@@@@^^+    ",
    "   +^@@@%@@@@^+   ",
    "   +^@@%%%@@@^+   ",
    "  +^^@%%%%%@@^^+  ",
    "  +^@%.....%%@^+  ",
    "  +^%.......%%^+  ",
    "  +^%...*..*.%++  ",
    "   +@%......%++   ",
    "    ===++++++=    ",
    "   ====rrrrr==    ",
    "    %@@%%rr@%+    ",
    "   +@@@%%rr@@^+   ",
    "  +@@@%%rr%@@^+   ",
    "  +@@%rrr%%%@@^+  ",
    " +@@%rr%%%%%%@^+  ",
    " +@@rr%%###%%@^+  ",
    " +@rr%%%#=#%%@@+  ",
    "+@rr%%%%###%%@@^+ ",
    "+^%%%##%%%%%##@^+ ",
    "+^^^@@@@%%@@@@^^+ ",
    " +++^^^^^^^^^+++  ",
    "   ..##....##..   ",
    "    .##.  .##.    ",
    "   .....  .....   "
  ];
  const clothes={"+":"#bfe294","^":"#559968","@":"#26634f","%":"#143c36",".":"#090f18","*":"#ffd376","=":"#fd8d42","r":"#bc3e24","#":"#814226"};
  function visitor(){
    const p=ctx,u=unit,x=round(heroX),y=round(heroY),fx=x+u*18;
    glow(p,x,y+u,u*29,"#030e12",.98,.17);
    glow(p,fx,y-u*4,u*(26+1.6*sin(t*5)),"#ff9526",.42,.79);
    p.save();p.translate(x,y);p.scale(u,u);
    p.fillStyle="#4c3329";p.fillRect(10,-18,1.2,19);p.fillStyle="#e5b678";p.fillRect(10,-19,1.5,3);
    const breathe=sin(t*2.17)*.34;
    for(let j=0;j<traveller.length;j++){
      const row=traveller[j];
      for(let i=0;i<row.length;i++){
        const ch=row[i];if(ch===" ")continue;
        p.fillStyle=clothes[ch];p.fillRect(i-8.9,j-26+(j<20?breathe:0),1.04,1.07);
      }
    }
    for(let j=0;j<11;j++){
      p.fillStyle=j%3?"#c84823":"#fe9d51";
      p.fillRect(-j-5,-15+sin(j*.7-t*3)+j*.21,1.2,j<8?2:1);
    }
    p.restore();
    // A glyph fire, a low ring of stones, and sparks carried downwind.
    p.fillStyle="#542d20";p.fillRect(fx-u*6,y-u*1.2,u*12,u*2);
    for(let i=0;i<8;i++){
      p.fillStyle=i%2?"#8c6954":"#543f35";
      p.fillRect(fx+u*(i*1.7-6.65),y+sin(i)*u*.62,u*1.5,u*1.6);
    }
    glow(p,fx,y-u*4,u*11,"#ff8023",.93);
    font(p,u*2.84);
    for(let i=0;i<34;i++){
      const f=frac(t*(.77+(i%6)*.057)+i*.687);
      const x=fx+u*(cos(i*17)*(1-f)*3.35+f*sin(f*8-t*5));
      p.fillStyle=f>.6?"#ff7628":f>.31?"#ffb62c":"#fffa99";
      p.fillText(i%3===0?"^":i%3===1?"*":"#",x,y-u*(2+f*(7+i%6)));
    }
    font(p,cell*1.35);
    for(let i=0;i<19;i++){
      const f=frac(t*(.4+(i%9)*.023)+i*.748);
      p.fillStyle=i%3?"#ffaf50":"#fffac7";p.globalAlpha=1-f;
      p.fillText(i%5?".":"+",fx+u*(6*sin(i+f*3)+9*f),y-u*(8+f*24));
    }
    p.globalAlpha=1;
  }
  function weather(){
    const p=ctx;
    // A changing crosswind and a small pressure wave around the cursor.
    if(wet){
      const wind=.162+.042*sin(t*.54)+panX*.19;
      for(const d of drops){
        const f=frac(d.y+t*(.41+d.speed*.53));
        const y=f*(h+60)-30;
        let x=frac(d.x-f*wind*h/w)*(w+50)-25;
        const dx=x-cursor.x,dy=y-cursor.y;
        const impulse=cursor.force*clamp(1-(dx*dx+dy*dy)/16000);
        const lean=wind-.25*impulse*cursor.side;
        x+=impulse*dx*.69;
        const length=k*(4+11*d.depth);
        p.strokeStyle=c.ice;p.lineWidth=d.depth>.75?1.15:.76;
        p.globalAlpha=(.105+d.depth*.204)*(phase==="day"?.77:1);
        p.beginPath();p.moveTo(x,y);p.lineTo(x+lean*length,y-length);p.stroke();
      }
    }
    p.globalAlpha=1;
    for(const a of motes){
      const x=a.x+sin(t*.47+a.seed)*27*k,y=a.y+cos(t*.66+a.seed*6)*14*k;
      const power=.45+.48*sin(t*1.4+a.seed*2);
      if(power<.08)continue;
      const r=(.6+a.size*1.28)*k;
      glow(p,x,y,r*7,c.spark,power*.38);
      p.globalAlpha=power;p.fillStyle=c.spark;p.fillRect(x-r,y-r,r*2,r*2);p.globalAlpha=1;
    }
    if(cursor.force>.01){
      glow(p,cursor.x,cursor.y,134*k,c.halo,.23*cursor.force);
      font(p,cell*1.98);
      for(let i=0;i<7;i++){
        const a=i*2.39+t*.67,r=k*(12+i*5+3*sin(t+i));
        p.globalAlpha=(.3+.19*cos(a))*cursor.force;p.fillStyle=c.sun;
        p.fillText(i%2?".":"+",cursor.x+r*cos(a),cursor.y+r*sin(a));
      }
    }
    font(p,cell*1.64);
    for(let i=dust.length-1;i>=0;i--){
      const a=dust[i],age=t-a.t;
      if(age>1.15){dust.splice(i,1);continue;}
      p.globalAlpha=.83*(1-age/1.15);p.fillStyle=a.colour;
      p.fillText(a.char,a.x+a.dx*age,a.y+a.dy*age-age*age*14);
    }
    p.globalAlpha=1;
  }
  let targetX,targetY;
  function draw(dt){
    const ease=1-exp(-dt*4.6);
    panX+=(cursor.tx-panX)*ease;panY+=(cursor.ty-panY)*ease;
    cursor.force+=((cursor.inside?1:0)-cursor.force)*min(1,dt*8);
    const nearX=round(-panX*17),nearY=round(-panY*9-front*5);
    const midX=round(-panX*6),midY=round(-panY*3);
    const p=ctx;
    p.save();p.translate(round(panX*6),round(panY*4));
    paste(sky);font(p,cell*1.8);
    for(const star of stars){
      p.globalAlpha=.52+.46*sin(t*1.65+star.start);p.fillStyle=c.sun;
      p.fillText("+",star.x,star.y);
    }
    p.restore();
    paste(land);
    water();
    p.save();p.translate(midX,midY);
    paste(bank);falls();p.restore();
    p.save();p.translate(nearX,nearY);
    paste(meadow);fieldOfGrass(dt,nearX,nearY);visitor();p.restore();
    weather();
    // Keep the accessible hit target locked to the same parallax as the cloak.
    const x=round(heroX+nearX), y=round(heroY+nearY);
    if(x!==targetX||y!==targetY){
      targetX=x;targetY=y;
      camp.style.left=x+"px";camp.style.top=y+"px";
      camp.style.setProperty("--nudge",max(0,min(140,w*.5-18)+10-x)+"px");
    }
  }
  function animate(now){
    request=0;
    if(!active||document.hidden)return;
    const delay=front>=.98?63:30;
    if(!previous||now-previous>=delay){
      const dt=previous?min(.085,(now-previous)/1000):.033;
      previous=now;t+=dt;draw(dt);
    }
    request=requestAnimationFrame(animate);
  }
  function sync(){
    if(request)cancelAnimationFrame(request);
    request=0;previous=0;
    if(active&&!document.hidden)request=requestAnimationFrame(animate);
  }
  function setMotion(){
    active=manual===null?!reduced.matches:manual;
    root.classList.toggle("still",!active);
    const title=(active?"Pause":"Resume")+" scene animation";
    motion.setAttribute("aria-label",title);motion.title=title;
    motion.firstElementChild.className="icon "+(active?"pause":"play");
    if(!active){
      cursor.inside=false;cursor.tx=cursor.ty=panX=panY=cursor.force=0;
      ripples.length=0;dust.length=0;
      if(w)draw(0);
    }
    sync();
  }
  function onScroll(){
    front=clamp(window.scrollY/h);
    const away=front>.125;
    welcome.style.setProperty("--hint",clamp(1-front*8));
    welcome.classList.toggle("away",away);
    if(!!camp.inert!==away){
      camp.inert=away;
      if(away)camp.dispatchEvent(new CustomEvent("leave-camp"));
    }
  }
  function resize(){
    const width=round(canvas.clientWidth),height=round(canvas.clientHeight);
    if(!width||!height||w===width&&h===height)return;
    w=width;h=height;
    dpr=min(window.devicePixelRatio||1,2,sqrt(2500000/(w*h)));
    canvas.width=round(w*dpr);canvas.height=round(h*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    onScroll();refresh();draw(0);
  }
  function point(e,pressed=false){
    if(!active)return;
    const x=e.clientX,y=e.clientY;
    const dx=x-cursor.x,dy=y-cursor.y;
    if(abs(dx)>1)cursor.side=dx<0?-1:1;
    cursor.x=x;cursor.y=y;cursor.inside=true;
    cursor.tx=clamp(x/w*2-1,-1,1);cursor.ty=clamp(y/h*2-1,-1,1);
    if(e.target.closest?.(".portfolio,.speech")) return;
    if(y>horizon&&y<shore(x)&&((t-lastRipple>.096&&dx*dx+dy*dy>2)||pressed)){
      ripples.push({x,y,t,power:(pressed?1.42:.83)*k});lastRipple=t;
      if(ripples.length>22)ripples.shift();
    }
    if(pressed||!lastPointer||(x-lastPointer.x)**2+(y-lastPointer.y)**2>85){
      lastPointer={x,y};
      for(let i=0;i<(pressed?20:3);i++){
        const scale=pressed?170:51;
        dust.push({x,y,dx:(rnd()-.5)*scale,dy:(rnd()-.5)*scale,char:pick("+*.:o"),colour:rnd()>.45?c.spark:c.sun,t});
      }
      if(dust.length>100)dust.splice(0,dust.length-100);
    }
  }
  function leave(){cursor.inside=false;cursor.tx=cursor.ty=0;lastPointer=null;}
  window.addEventListener("pointermove",e=>point(e),{passive:true});
  window.addEventListener("pointerdown",e=>point(e,true),{passive:true});
  window.addEventListener("pointerup",e=>{if(e.pointerType!=="mouse")leave();},{passive:true});
  window.addEventListener("pointercancel",leave);
  document.documentElement.addEventListener("pointerleave",leave);
  window.addEventListener("blur",leave);
  window.addEventListener("scroll",onScroll,{passive:true});
  document.addEventListener("visibilitychange",sync);
  document.addEventListener("camp-time",({detail})=>{
    if(phase===detail.phase&&progress===detail.progress)return;
    const changed=phase!==detail.phase;
    phase=detail.phase;progress=detail.progress;
    if(!w)return;
    if(changed) refresh();
    else{
      sunX=w*(.57+.077*progress);sunY=h*(.235-.06*sin(PI*progress));
      seed=281974;sky=makeSky();land=makeLand();
    }
    draw(0);
  });
  rainControl.addEventListener("click",()=>{
    wet=!wet;rainControl.setAttribute("aria-pressed",String(wet));draw(0);
  });
  motion.addEventListener("click",()=>{manual=!active;setMotion();});
  reduced.addEventListener("change",()=>{manual=null;setMotion();});
  let clearGust=0;
  byId("gust").addEventListener("click",()=>{
    gust=t;
    if(!active){
      clearTimeout(clearGust);
      for(const b of blades)b.bend=4;
      draw(0);
      clearGust=setTimeout(()=>{
        if(!active){for(const b of blades)b.bend=0;draw(0);}
      },720);
    }
  });
  // Resize only after a phone address bar or window has stopped moving.
  let resizeTimer=0;
  function scheduleResize(){clearTimeout(resizeTimer);resizeTimer=setTimeout(resize,100);}
  if(window.ResizeObserver)new ResizeObserver(scheduleResize).observe(canvas);
  window.addEventListener("resize",scheduleResize,{passive:true});
  // The time picker fires during DOMContentLoaded before this listener.
  function start(){resize();setMotion();}
  if(document.readyState!=="complete")document.addEventListener("DOMContentLoaded",start);
  else start();
})();
