/* Cocktail meshes. Y is up, +Z faces the player. All sizes are board units. */
globalThis.makeCocktail = function makeCocktail(type, tri) {
  'use strict';
  const tau = 2 * Math.PI, {sin,cos} = Math;
  const up = [0,1,0], origin = [0,0,0];
  const add = (a,b,f=1) => a.map((v,i)=>v+f*b[i]);
  const unit = v => {const s=Math.hypot(...v);return v.map(x=>x/s)};
  const cross = ([a,b,c],[x,y,z]) => [b*z-c*y,c*x-a*z,a*y-b*x];
  const glass = '#d8f6ff', white = '#f1ffff';
  function frame(center,axis) {
    const y = unit(axis);
    const x = unit(cross(y,Math.abs(y[2])>.95 ? up : [0,0,1]));
    const z = cross(x,y);
    const radial = a => add(x.map(v=>v*cos(a)),z,sin(a));
    const pos = (r,h,a) => add(add(center,y,h),radial(a),r);
    return {y,radial,pos};
  }
  // Sweep radius-height profiles. Split sharp edges, blend curved side normals.
  function lathe(profile,color,mat,n=24,center=origin,axis=up,closed=false) {
    const {y,radial,pos} = frame(center,axis);
    const slopes = profile.slice(1).map(([r,h],j)=>
      unit([h-profile[j][1],profile[j][0]-r]));
    function join(a,b) {
      return b && a[0]*b[0]+a[1]*b[1]>.55 ? unit(add(a,b)) : a;
    }
    slopes.forEach((s,j)=>{
      const [r,h] = profile[j], [R,H] = profile[j+1];
      const lower = join(s,slopes[j-1] || (closed && slopes[slopes.length-1]));
      const upper = join(s,slopes[j+1] || (closed && slopes[0]));
      const normal = ([v,w],a) => add(radial(a).map(k=>k*v),y,w);
      for(let i=0;i<n;i++) {
        const a=tau*i/n,b=tau*(i+1)/n;
        const A=pos(r,h,a), B=pos(R,H,a), C=pos(R,H,b), D=pos(r,h,b);
        const N=normal(lower,a), M=normal(upper,a), L=normal(upper,b), K=normal(lower,b);
        if (r) tri(A,B,D,color,mat,[N,M,K]);
        if (R) tri(D,B,C,color,mat,[K,M,L]);
      }
    });
  }
  function berry(center,r,color) {
    const profile = [[0,-r]];
    for(let i=1;i<7;i++) profile.push([r*sin(i*tau/14),-r*1.06*cos(i*tau/14)]);
    lathe([...profile,[0,r*1.06]],color,0,14,center);
  }
  function rod(start,end,r,color,mat=5,n=7) {
    const dir=add(end,start,-1), h=Math.hypot(...dir);
    lathe([[0,0],[r,0],[r,h],[0,h]],color,mat,n,start,dir);
  }
  function ring(r,h,w,color=glass,mat=4,n=36) {
    lathe(Array.from({length:7},(_,i)=>[r+w*cos(i*tau/6),h+w*sin(i*tau/6)]),
      color,mat,n,origin,up,true);
  }
  // The tapered stem flares at both ends, with a rolled edge at the foot.
  function base(h,w=.206) {
    lathe([[0,.012],[w*.74,.006],[w*.94,.003],[w,.012],[w*.98,.021],
      [w*.89,.026],[.083,.039],[.045,.054],[.027,.078],[.022,h*.59],
      [.028,h-.035],[.044,h-.013],[.066,h+.003]],glass,4,28);
  }
  function fill(profile,color,top,n=36) {
    const [r,h]=profile.at(-1);
    lathe(profile,color,2,n);
    // Narrow meniscus where the liquid meets the inside of the glass.
    lathe([[r,h],[r-.011,h-.004],[0,h-.004]],top,2,n);
  }
  function bowl(profile,n=36) {
    lathe(profile,glass,1,n);
    const [r,h]=profile.at(-1);
    ring(r,h,.0095,glass,4,n);
  }
  function straw(start,knee,end,color) {
    // Open paper straw, with a spiral stripe running all the way to the mouth.
    for(const [a,b,turns] of [[start,knee,3.2],[knee,end,1.3]]) {
      const v=add(b,a,-1),len=Math.hypot(...v),{pos}=frame(a,v);
      const radius=.018;
      lathe([[radius,-.003],[radius,len]],white,5,14,a,v);
      const steps=Math.ceil((turns+.44)*16);
      let prev;
      for(let i=0;i<=steps;i++) {
        const t=(turns+.44)*i/steps-.44;
        const side=[0,.44].map(w=>pos(radius+.0008,len*Math.min(1,Math.max(0,t+w)/turns),t*tau));
        if(i>1)tri(prev[0],prev[1],side[0],color,5);
        if(i&&i<steps)tri(prev[1],side[1],side[0],color,5);
        prev=side;
      }
    }
    lathe([[0,-.019],[.015,-.012],[.019,0],[.015,.012],[0,.019]],color,5,10,knee);
    const v=add(end,knee,-1);
    lathe([[.018,0],[.012,0],[.012,-.016]],white,5,10,end,v);
    lathe([[.012,-.015],[0,-.015]],'#54112c',5,10,end,v);
  }
  function leaf(start,end,width,mint=false) {
    const axis=add(end,start,-1), side=unit(cross(axis,[0,.5,1]));
    const face=unit(cross(side,axis)),steps=10;
    const center=t=>add(add(start,axis,t),face,sin(t*Math.PI)*width*.48);
    for(const sign of [1,-1]) {
      const rim=i=>{
        const t=i/steps;
        const spread=Math.pow(Math.max(0,sin(t*Math.PI)),.76)*width;
        const serration=mint&&i%2?.84:1;
        return add(add(center(t),side,sign*spread*serration),face,spread*-.39);
      };
      const shades=sign>0?['#68b532','#8bce47']:['#158241','#2f9b30'];
      for(let i=0;i<steps;i++) {
        const a=center(i/steps),b=center((i+1)/steps);
        if(i)tri(a,rim(i),b,shades[0],5);
        if(i!==steps-1)tri(rim(i),rim(i+1),b,mint?shades[1]:shades[0],5);
        // Tapered veins follow the fold of the leaf.
        if(i%2&&i<steps-2) {
          const v=add(a,face,.001);
          tri(v,add(v,axis,.037),add(rim(i+2),face,.002),'#a5d94c',5);
        }
      }
    }
    const vein=t=>add(center(t),face,.002);
    for(let i=0;i<4;i++)rod(vein(i/4),vein((i+1)/4),width*.042,'#b4dc65',5,4);
  }
  function citrus(center,axis,r,lime=false) {
    const {pos,y}=frame(center,axis),n=36;
    const rind=lime?'#438d12':'#fc6910';
    const flesh=lime?['#bbdb39','#9cd427','#c3ed51','#d9ec67']:['#ffa119','#ff8614','#ffb222','#ffce52'];
    const pith=lime?'#edffb7':'#fff5ce';
    lathe([[0,-.023],[r*.965,-.023],[r,-.017],[r,.017],[r*.965,.024]],rind,0,n,center,axis);
    lathe([[r*.965,.024],[0,.024]],pith,0,n,center,axis);
    for(let j=0;j<9;j++) {
      const a=tau*(j+.3)/9,tip=pos(.103*r,.025,a);
      let inner,outer;
      for(let k=0;k<=6;k++) {
        const h=a+(k-3)*.105;
        const pulp=pos((.45+.048*sin(j*5+k*7))*r,.026,h);
        const edge=pos((.86-.005*(k-3)**2)*r,.025,h);
        if(k){
          tri(tip,pulp,inner,flesh[(j+k)%3],0,[y,y,y]);
          tri(inner,pulp,outer,flesh[(j*3+k)%4],0,[y,y,y]);
          tri(outer,pulp,edge,flesh[(j+k)%3],0,[y,y,y]);
        }
        outer=edge;inner=pulp;
      }
    }
  }
  function cube(x,y,z,size,angle) {
    const {pos}=frame([x,y,z],[.27*cos(angle),1,.34*sin(angle)]);
    const rows=[[-1,.75],[-.7,1],[.75,1],[1,.78]].map(([h,w])=>
      Array.from({length:8},(_,i)=>pos(size*w,h*size*.79,angle+Math.floor(i/2)*tau/4+(i%2?.625:-.625))));
    const c='#cbffff';
    for(let i=0;i<8;i++) {
      const j=(i+1)%8;
      for(let k=0;k<3;k++) {
        const a=rows[k],b=rows[k+1];
        tri(a[i],b[i],a[j],c,3); tri(a[j],b[i],b[j],c,3);
      }
      tri(rows[3][j],rows[3][i],pos(0,size*.79,0),c,3);
      tri(rows[0][i],rows[0][j],pos(0,-size*.79,0),c,3);
    }
  }
  function parasol() {
    const center=[-.19,1.007,-.094],axis=[-.38,.88,.22];
    rod(add(center,axis,-.301),add(center,axis,.026),.008,'#f4c88d');
    const {pos}=frame(center,axis);
    for(let i=0;i<10;i++) {
      const a=tau*i/10;
      const A=pos(.218,-.12,a),B=pos(.2,-.085,a+tau/20),C=pos(.218,-.12,a+tau/10);
      const M=pos(.121,-.037,a),N=pos(.121,-.039,a+tau/20),O=pos(.121,-.037,a+tau/10);
      const color=i%2 ? '#ff275e' : '#ffbb37';
      for(const points of [[center,N,M],[center,O,N],[M,N,A],[A,N,B],[N,O,B],[B,O,C]])
        tri(...points,color,5);
      tri(center,A,pos(.215,-.12,a+.024),'#ffe1a5',5);
    }
  }
  function cherry() {
    const center=[.224,.812,-.106],axis=[-.12,.98,.1];
    lathe([[0,-.105],[.043,-.1],[.079,-.079],[.108,-.042],[.12,.002],
      [.116,.042],[.096,.077],[.061,.096],[.034,.091],[0,.072]],'#b60528',0,24,center,axis);
    const stem=[[.215,.88,-.096],[.208,.925,-.091],[.211,.966,-.083],
      [.23,1.0,-.08],[.256,1.025,-.085],[.289,1.045,-.09],[.329,1.059,-.096]];
    for(let i=1;i<stem.length;i++)rod(stem[i-1],stem[i],.0085,'#614523');
    leaf(stem[3],[-.047,1.03,-.14],.061);
  }
  function coconut() {
    const profile=[[0,.004],[.173,.004],[.247,.041],[.324,.11],[.38,.207],
      [.411,.319],[.418,.423],[.406,.523],[.387,.534]];
    lathe(profile,'#824129',0,40);
    // Uneven strands follow the curvature of the husk.
    for(let i=0;i<63;i++){
      const a=tau*i/63+.02*sin(i*4),w=.009+.016*(1+sin(i*9));
      const color=['#44261f','#c47c45','#61301e','#a15631'][i%4];
      const first=1+i%3,last=7-(i%5===0?2:0);
      let left,right;
      for(let j=first;j<=last;j++){
        const [r,h]=profile[j],t=a+.027*sin(i+j*.8);
        const v=u=>[(r+.003)*cos(u),h,(r+.003)*sin(u)];
        const A=v(t-w),B=v(t+w);
        if(j>first){
          tri(left,A,right,color,0);
          tri(right,A,B,color,0);
        }
        left=A;right=B;
      }
    }
    lathe([[.407,.522],[.395,.536],[.372,.539],[.352,.535],[.343,.524],[.341,.491]],
      '#fff1cf',0,40);
  }
  switch(type) {
    case 0:
      base(.322,.214);
      bowl([[.042,.306],[.064,.323],[.094,.344],[.421,.764],[.427,.775]],48);
      fill([[0,.354],[.08,.354],[.381,.738]],'#ed0747','#ff325f',48);
      cherry();
      cube(-.163,.742,-.099,.114,.57);
      cube(-.004,.732,.096,.087,1.46);
      cube(-.207,.721,.084,.074,-.37);
      break;
    case 1:
      base(.138,.185);
      bowl([[.042,.123],[.139,.142],[.224,.17],[.282,.216],[.313,.295],
        [.315,.36],[.294,.439],[.23,.561],[.21,.621],[.208,.679],[.22,.737],[.253,.793],[.293,.83]],32);
      fill([[0,.17],[.166,.17],[.244,.207],[.281,.254],[.297,.319],[.289,.397],
        [.258,.471],[.206,.568],[.19,.638],[.194,.703],[.213,.757],[.235,.789]],'#0086ed','#09d8f4',32);
      straw([.077,.75,-.092],[.19,1.03,-.116],[.329,1.034,-.135],'#ed2053');
      parasol();
      cube(.044,.795,.098,.078,.65);
      cube(-.102,.776,.054,.096,-.55);
      cube(-.01,.813,-.04,.07,.09);
      break;
    case 2:
      base(.283);
      bowl([[.053,.271],[.119,.283],[.182,.298],[.26,.328],[.333,.379],
        [.375,.449],[.397,.548],[.403,.67]]);
      fill([[0,.311],[.156,.311],[.245,.343],[.323,.396],[.36,.464],[.381,.55],[.39,.632]],'#ff8311','#ffbf15');
      citrus([-.226,.738,-.157],[-.29,.43,.87],.194);
      leaf([-.115,.647,-.221],[.132,.881,-.195],.066);
      cube(.172,.647,-.095,.106,.66);
      cube(.067,.632,.088,.092,-.21);
      cube(-.099,.621,.137,.08,1.47);
      break;
    case 3:
      lathe([[0,.014],[.199,.009],[.246,.003],[.264,.009],[.276,.024],
        [.278,.057],[.262,.073],[0,.073]],glass,4,36);
      bowl([[.277,.039],[.282,.185],[.297,.744],[.3,.821]]);
      fill([[0,.073],[.253,.073],[.262,.183],[.281,.696],[.286,.784]],'#3acf39','#aeef47');
      for(const [p,w] of [[[-.334,.951,-.08],.073],[[-.186,1.051,-.157],.089],
        [[.016,1.019,-.161],.08],[[-.274,.89,.089],.061]])leaf([-.085,.775,-.062],p,w,true);
      citrus([.198,.873,-.118],[.29,.46,.84],.17,true);
      cube(-.09,.79,.079,.1,.33);
      cube(.104,.795,.103,.089,-.44);
      cube(.012,.789,-.05,.096,.91);
      break;
    case 4:
      base(.233);
      bowl([[.05,.222],[.157,.239],[.24,.266],[.312,.311],[.36,.382],
        [.383,.465],[.384,.549],[.366,.637],[.333,.722],[.293,.789]],32);
      fill([[0,.25],[.133,.25],[.221,.278],[.3,.326],[.346,.394],
        [.368,.476],[.365,.558],[.342,.657],[.302,.745]],'#8d1cdc','#c551fd',32);
      leaf([.149,.803,-.167],[-.138,.955,-.197],.1,true);
      rod([.119,.788,-.129],[.204,.985,-.077],.009,'#6e5328');
      berry([.215,.795,.008],.086,'#550f94');
      berry([.08,.801,-.058],.077,'#852cd7');
      berry([.163,.842,-.163],.083,'#401377');
      berry([.277,.864,-.091],.074,'#7e229e');
      berry([.161,.922,-.028],.085,'#6314a8');
      cube(-.144,.754,-.026,.092,.72);
      cube(-.026,.75,.124,.086,-.15);
      cube(-.025,.745,-.121,.072,.35);
      break;
    default:
      coconut();
      fill([[0,.465],[.336,.465],[.346,.517]],'#ffcc66','#ffdf9e');
      straw([.04,.488,-.153],[.162,.896,-.18],[.286,.895,-.186],'#f53052');
      leaf([-.127,.498,-.12],[-.354,.791,-.106],.071);
      leaf([-.129,.504,-.131],[-.198,.966,-.134],.066);
      leaf([-.128,.503,-.118],[.035,.875,-.096],.067);
      citrus([.244,.566,-.069],[.31,.51,.88],.156);
      cube(-.112,.53,.101,.115,.43);
      cube(.111,.523,.109,.102,-.38);
      cube(.006,.529,-.078,.084,-.92);
  }
};
