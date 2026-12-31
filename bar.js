// The playing surface, moving glasses and airborne debris use the same camera.
globalThis.openBar = function(stage,colors,reduce) {
  'use strict';
  // Looking along the counter. Leave enough space between rows for the
  // garnish on the next glass to clear the bowl of the one behind it.
  const step=2.7, launchZ=8.9*step, bottomZ=launchZ+1.22;
  const tableSize=1.12, handSize=1.89;
  // Foreshortening is strongest at the far end. Widen those intervals
  // without closing the gap between the last row and the serving area.
  const rowZ=row=>step*row+.069*row*(7-row);
  const pitch=22*Math.PI/180;
  const camera={mid:launchZ/2,sin:Math.sin(pitch),cos:Math.cos(pitch),distance:62,top:.50};
  camera.f=(camera.distance-camera.mid*camera.cos)/8.28;
  camera.front=bottomZ;
  const {mid,sin,cos,distance,f,top}=camera;
  const floor=stage.querySelector('#counter'), dust=stage.querySelector('#debris');
  let screen=stage.querySelector('#models');
  const ctx=floor.getContext('2d'), air=dust.getContext('2d');
  const clamp=(x,l,h)=>Math.min(h,Math.max(l,x));
  const tau=Math.PI*2;
  let width=0,height=0,pixel=1,render;
  function project(x,y,z) {
    const s=width*f/(distance-(z-mid)*cos-y*sin);
    return {x:width*.5+x*s,y:width*top+((z-mid)*sin-y*cos)*s,s};
  }
  function column(clientX,clientY) {
    const r=stage.getBoundingClientRect(), k=(clientY-r.top)/r.width-top;
    const z=mid+distance*k/(sin*f+cos*k);
    const p=project(0,0,clamp(z,0,launchZ));
    return clamp(Math.round(3+((clientX-r.left)/r.width-.5)*width/p.s),0,6);
  }
  function fallback() {
    const replacement=screen.cloneNode(false);
    screen.replaceWith(replacement);
    screen=replacement;
    render=softBar(screen,camera);
    screen.addEventListener('contextrestored',request);
    request();
  }
  function init(){
    try {
      render=cocktailRenderer(screen,camera,project);
      screen.addEventListener('webglcontextlost',fallback,{once:true});
      screen.addEventListener('contextrestored',request);
    } catch(error) {
      console.warn('Switching to software rendering',error);
      fallback();
    }
  }
  function path(c,points,fill,stroke,lineWidth=1) {
    c.beginPath();
    points.forEach(({x,y},i)=>i?c.lineTo(x,y):c.moveTo(x,y));
    if(fill){c.closePath();c.fillStyle=fill;c.fill()}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=lineWidth;c.stroke()}
  }
  function quad(c,left,right,start,end,paint,y=0) {
    path(c,[project(left,y,start),project(right,y,start),project(right,y,end),project(left,y,end)],paint);
  }
  function gradient(c,y1,y2,stops) {
    const g=c.createLinearGradient(0,y1,0,y2);
    stops.forEach(([v,color])=>g.addColorStop(v,color));
    return g;
  }
  function glow(c,x,y,w,h,color,inner=.2) {
    c.save();c.translate(x,y);c.scale(w,h);
    const g=c.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,color);g.addColorStop(inner,color);g.addColorStop(1,'transparent');
    c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
  }
  function oval(c,p,w,h,fill,stroke,lw=1){
    c.beginPath();c.ellipse(p.x,p.y,w,h,0,0,tau);
    if(fill){c.fillStyle=fill;c.fill()}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=lw;c.stroke()}
  }
  const glass=(type,x,z,scale=tableSize)=>({type,x,z,y:0,scale,yaw:0,tilt:0,flash:0});
  let board=[],objects=[],entrant=null,current=0,aimed=3,launcher=null;
  let anim=null,frame=0,ready=false;
  const shards=[],splashes=[];
  function rebuild(cols){
    board=cols;
    objects=[];
    cols.forEach((col,i)=>col.forEach((type,j)=>{
      const item=glass(type,i-3,rowZ(j));
      item.row=j;
      item.key=i+'-'+j;
      item.yaw=.16*Math.sin(3*i+5*j);
      objects.push(item);
    }));
  }
  function shadow(item){
    const p=project(item.x,0,item.z), s=p.s*item.scale, color=colors[item.type];
    glow(ctx,p.x+s*.045,p.y+s*.015,s*.47,s*.175,'#11051ecb',.25);
    glow(ctx,p.x,p.y+s*.13,s*.32,s*.32,color+'32',.12);
    glow(ctx,p.x,p.y+s*.01,s*.28,s*.095,'#140c23d0');
    oval(ctx,p,.19*s,.072*s,null,'#ffe3fc55',.012*s);
    if(item===entrant) {
      const end=Math.min(launchZ+.35,item.z+3.1);
      const trail=gradient(ctx,p.y,project(item.x,0,end).y,[[0,color+'60'],[1,color+'00']]);
      quad(ctx,item.x-.155,item.x+.155,item.z,end,trail);
      for(const side of [-1,1]) {
        const x=item.x+side*.21;
        path(ctx,[project(x,0,item.z),project(x,0,end)],null,trail,.023*s);
      }
    }
  }
  function guide(){
    const y=board[aimed]?.length||0;
    if(y>7)return;
    const x=aimed-3,z=rowZ(y),p=project(x,0,z),accent=colors[current];
    const end=project(x,0,launchZ);
    quad(ctx,x-.475,x+.475,z-.45,launchZ+.34,gradient(ctx,p.y,end.y,[[0,accent+'12'],[1,accent+'32']]));
    glow(ctx,p.x,p.y,.61*p.s,.48*p.s,accent+'6c');
    oval(ctx,p,.4*p.s,.195*p.s,accent+'48',accent,.023*p.s);
    for(let i=0;i<2;i++){
      const t=i*.27;
      path(ctx,[project(x-.17,0,z+t+.03),project(x,0,z+t-.24),project(x+.17,0,z+t+.03)],null,'#fff7ed',.054*p.s);
    }
    for(let h=z+.99;h<launchZ-.8;h+=.57){
      const a=project(x,0,h);
      oval(ctx,a,a.s*.035,a.s*.03,'#fffbefcc');
    }
    if(launcher) {
      const a=project(launcher.x,0,launcher.z);
      glow(ctx,a.x,a.y,1.02*a.s,.46*a.s,accent+'59');
      oval(ctx,a,.74*a.s,.31*a.s,accent+'27',accent,.021*a.s);
      oval(ctx,a,.69*a.s,.282*a.s,null,'#fff2d9',.012*a.s);
    }
  }
  function smash(item,start){
    const color=colors[item.type];
    splashes.push({x:item.x,z:item.z,start,color});
    for(let i=0;i<33;i++){
      const a=tau*(i+Math.random())/33,r=.13+Math.random()*.2, v=1+Math.random()*3.3;
      const kind=i<15?'glass':i<30?'drop':'ice';
      shards.push({kind,x:item.x+Math.cos(a)*r,z:item.z+Math.sin(a)*r,y:.22+Math.random()*.55,
        vx:Math.cos(a)*v,vz:Math.sin(a)*v-.67,vy:1.4+Math.random()*4.2,
        spin:Math.random()*15+8,angle:a,length:.052+Math.random()*.13,
        life:.53+Math.random()*.42,color,start,last:start,bounces:0});
    }
  }
  function debris(now){
    for(let i=splashes.length-1;i>=0;i--){
      const {x,z,start,color}=splashes[i],t=Math.max(0,now-start)/850;
      if(t>=1){splashes.splice(i,1);continue}
      const p=project(x,0,z),r=p.s*(.15+.78*Math.min(1,t*4));
      ctx.globalAlpha=Math.min(1,2*(1-t));
      oval(ctx,p,r,r*.39,color+'59',color+'ca',.015*p.s);
      for(let j=0;j<9;j++){
        const a=j*2.4;
        const k=project(x+Math.sin(a)*r/p.s*1.1,0,z+Math.cos(a)*r/p.s*1.05);
        oval(ctx,k,.09*r,.05*r,color+'ba');
      }
      ctx.globalAlpha=1;
      if(t<.21)glow(air,p.x,p.y-p.s*.42,p.s*.84,p.s*.91,'#fffddfc4',.015);
    }
    for(let i=shards.length-1;i>=0;i--){
      const bit=shards[i],age=Math.max(0,now-bit.start)*.001;
      if(age>=bit.life){shards.splice(i,1);continue}
      const delta=clamp((now-bit.last)*.001,0,.05);
      bit.last=Math.max(now,bit.last);bit.vy-=24*delta;bit.y+=bit.vy*delta;
      bit.x+=bit.vx*delta;bit.z+=bit.vz*delta;bit.angle+=bit.spin*delta;
      if(bit.y<0){
        bit.y=0;bit.bounces++;
        bit.vy=bit.bounces<3?Math.abs(bit.vy)*.34:0;
        bit.vx*=.57;bit.vz*=.57;bit.spin*=.55;
      }
      const p=project(bit.x,bit.y,bit.z),l=p.s*bit.length;
      air.save();air.translate(p.x,p.y);air.rotate(bit.angle);
      air.globalAlpha=clamp((bit.life-age)*4.3,0,1);
      if(bit.kind==='drop'){
        air.fillStyle=bit.color;air.beginPath();air.ellipse(0,0,l*.36,l*.26,0,0,tau);air.fill();
        air.fillStyle='#fff9';air.beginPath();air.arc(-l*.08,-l*.1,l*.105,0,tau);air.fill();
      } else {
        const shine=Math.cos(bit.angle*1.5);
        air.scale(1,.18+.82*Math.abs(shine));
        const poly=bit.kind==='ice'?[[-.52,-.45],[.47,-.47],[.45,.49],[-.5,.4]]:[[-.84,-.29],[.72,-.14],[.12,.63]];
        path(air,poly.map(([x,y])=>({x:x*l,y:y*l})),shine>.56?'#f2ffffeb':'#a6e5ff8a','#f5ffffdc',p.s*.012);
        path(air,[{x:-.51*l,y:-.19*l},{x:.48*l,y:-.08*l},{x:.05*l,y:.29*l}],bit.color+'88');
      }
      air.restore();
    }
  }
  function paint(now){
    if(!width || !height)return;
    // The counter itself is a permanent CSS layer. Clear only the effects.
    ctx.clearRect(0,0,width,height);air.clearRect(0,0,width,height);
    if(ready)guide();
    if(board.some(c=>c.length>=7))quad(ctx,-3.5,3.5,rowZ(6.54),rowZ(6.54)+.08,'#ff3b75');
    const items=[...objects];
    if(entrant)items.push(entrant);
    if(ready && launcher)items.push(launcher);
    for(const item of items){
      item.reflect=item===entrant || item===launcher || item.row>=(board[item.x+3]?.length||0)-1;
      shadow(item);
    }
    debris(now);
    render(items,project,pixel);
  }
  function request(){if(!frame)frame=requestAnimationFrame(loop)}
  function loop(now){
    frame=0;
    const work=anim;
    let done=false;
    if(work){
      const t=clamp((now-work.start)/work.ms,0,1);
      work.tick(t,now);
      if(t===1){done=true;anim=null}
    }
    paint(now);
    if(done)work.resolve();
    if(anim||shards.length||splashes.length)request();
  }
  function tween(ms,tick) {
    if(reduce.matches){tick(1,performance.now());request();return Promise.resolve()}
    return new Promise(resolve=>{
      anim={ms,tick,start:performance.now(),resolve};
      request();
    });
  }
  function resize(){
    const r=stage.getBoundingClientRect();
    if(!r.width || !r.height)return;
    pixel=Math.min(2.4,Math.max(window.devicePixelRatio,1.45),1450/r.width);
    const w=Math.round(r.width*pixel),h=Math.round(r.height*pixel);
    if(!w || !h || (w===width && h===height))return;
    width=w;height=h;
    for(const canvas of [floor,screen,dust]){
      if(canvas.width!==w)canvas.width=w;
      if(canvas.height!==h)canvas.height=h;
    }
    // ResizeObserver runs after animation callbacks. Repaint before compositing.
    paint(performance.now());
  }
  function choose(x){aimed=x;request()}
  function load(cols,type,x){
    rebuild(cols);entrant=null;ready=true;current=type;
    launcher=glass(type,0,launchZ,handSize);
    choose(x);
  }
  function dragTo(clientX,travel){
    if(!ready)return;
    const r=stage.getBoundingClientRect();
    launcher.x=clamp(((clientX-r.left)/r.width-.5)*width/project(0,0,launchZ).s,-3,3);
    launcher.z=launchZ-clamp(travel/r.width*7.5,0,1.48);
    launcher.yaw=launcher.x*.13;
    launcher.tilt=clamp((launcher.x-(aimed-3))*.05,-.08,.08);
    request();
  }
  function release(){
    if(launcher){launcher.z=launchZ;launcher.x=0;launcher.yaw=0;launcher.tilt=0}
    request();
  }
  function atHand(clientX,clientY) {
    const rect=stage.getBoundingClientRect();
    const dx=Math.abs((clientX-rect.left)/rect.width-.5);
    const y=(clientY-rect.top)/rect.width;
    const start=project(0,handSize*1.1,launchZ-.3).y/width;
    return dx<=.14 && y>=start-.015 && y<project(0,0,bottomZ).y/width;
  }
  function slideTime(row){
    return reduce.matches?55:Math.round(343+((8.9-row)*34));
  }
  async function slide(x,row,ms){
    const from={...launcher}, dest=x-3;
    // Touch the last glass in the lane before bouncing back into its slot.
    const goal=row ? rowZ(row-1)+.81*tableSize : 0;
    ready=false;entrant=launcher;launcher=null;
    // First line up along the serving edge, then slide straight up that lane.
    await tween(ms,t=>{
      const k=clamp(t/(.19+.045*Math.abs(dest-from.x)),0,1);
      const p=k*k*(3-2*k);
      const travel=1.18*t-.18*t*t;
      entrant.x=from.x+(dest-from.x)*p;
      entrant.z=from.z+(goal-from.z)*travel;
      const shrink=Math.min(1,travel*1.26);
      entrant.scale=tableSize+(from.scale-tableSize)*(1-shrink)*(1-shrink);
      entrant.yaw=from.yaw*(1-t)+.32*Math.sin(t*3.8);
      entrant.tilt=.028*Math.sin(t*tau);
    });
    objects.push(entrant);entrant.key=x+'-'+row;entrant.row=row;entrant=null;
  }
  async function contact(x,row,hit){
    const group=objects.filter(o=>o.x===x-3);
    const z=group.map(o=>o.z);
    const touching=hit && row>0 && group[row].type===group[row-1].type;
    await tween(hit?90:190,t=>group.forEach((o,i)=>{
      const impact=Math.sin(Math.PI*t)*(.9**(row-i));
      const rebound=i===row&&row>0 ? (touching ? .12 : 1)*(1-(1-t)**3)*(rowZ(row)-z[i]) : 0;
      o.z=z[i]+rebound-.17*impact;
      o.tilt=.078*impact*(i%2?1:-1);
      o.flash=hit?.3*impact:0;
    }));
  }
  async function breakWave(wave,hitZ){
    const removed=new Set(wave.removed.map(o=>o.x+'-'+o.y));
    const victims=objects.filter(o=>removed.has(o.key));
    const survivors=objects.filter(o=>!removed.has(o.key));
    if(!reduce.matches){
      const ordered=victims.slice().sort((a,b)=>Math.abs(a.z-hitZ)-Math.abs(b.z-hitZ));
      const duration=105+Math.min(200,ordered.length*38);
      await tween(duration,(t,now)=>{
        ordered.forEach((o,i)=>{
          const p=clamp((t*duration-i*(duration-98)/ordered.length)/88,0,1);
          o.flash=p*.66;
          o.tilt=(i%2?-1:1)*p*.16;
          if(p>=1&&!o.gone){o.gone=true;smash(o,now)}
        });
        objects=objects.filter(o=>!o.gone);
      });
    }
    objects=survivors;
    const original=survivors.map(item=>item.z);
    const dest=survivors.map(item=>rowZ(item.row-victims.filter(o=>o.x===item.x&&o.row<item.row).length));
    if(original.some((v,i)=>dest[i]!==v)){
      await tween(255,t=>{
        const p=1-Math.pow(1-t,3)*Math.cos(t*5);
        survivors.forEach((o,i)=>o.z=original[i]+(dest[i]-original[i])*p);
      });
    }else await tween(125,()=>{});
    rebuild(wave.after);request();
  }
  async function rise(cols){
    rebuild(cols);
    const z=objects.map(o=>o.z);
    await tween(325,t=>objects.forEach((o,i)=>o.z=z[i]+(rowZ(o.row-1)-z[i])*(1-t)*(1-t)));
  }
  function label(x,y) {
    const p=project(x-3,.6,rowZ(y));
    return {left:clamp(p.x/width, .2,.8)*100+'%',top:Math.max(.1,p.y/height)*100+'%'};
  }
  function reset(){
    shards.length=splashes.length=0;
    release();
  }
  init();resize();
  globalThis.cellarArt?.image.addEventListener('load',request,{once:true});
  for(const layer of [floor,dust])layer.addEventListener('contextrestored',request);
  function resume(){
    if(document.hidden)return;
    resize();
    request();
  }
  document.addEventListener?.('visibilitychange',resume);
  window.addEventListener?.('pageshow',resume);
  new ResizeObserver(resize).observe(stage);
  return {column,choose,load,dragTo,release,slideTime,slide,contact,breakWave,rise,label,reset,rowZ,atHand};
};
