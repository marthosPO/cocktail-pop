/* Cocktail meshes. Y is up, +Z faces the player. All sizes are board units. */
globalThis.makeCocktail = function makeCocktail(type, tri) {
  'use strict';
  const tau = 2 * Math.PI, {sin,cos} = Math;
  const up = [0,1,0], origin = [0,0,0];
  const add = (a,b,f=1) => a.map((v,i)=>v+f*b[i]);
  const unit = v => v.map(x=>x/Math.hypot(...v));
  const cross = ([a,b,c],[x,y,z]) => [b*z-c*y,c*x-a*z,a*y-b*x];
  const glass = '#c7f6ff', white = '#f1ffff';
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
  function sphere(center,r,color,mat=0,n=12) {
    const profile = [[0,-r]];
    for(let i=1;i<8;i++) profile.push([r*sin(i*tau/16),-r*cos(i*tau/16)]);
    lathe([...profile,[0,r]],color,mat,n,center);
  }
  function rod(start,end,r,color,mat=5,n=9) {
    const dir=add(end,start,-1), h=Math.hypot(...dir);
    lathe([[0,0],[r,0],[r,h],[0,h]],color,mat,n,start,dir);
  }
  function ring(r,h,w,color=white,mat=4) {
    lathe(Array.from({length:7},(_,i)=>[r+w*cos(i*tau/6),h+w*sin(i*tau/6)]),
      color,mat,26,origin,up,true);
  }
  function base(h) {
    lathe([[0,.005],[.167,.005],[.204,.021],[.195,.041],[.088,.06],
      [.043,.091],[.039,h-.033],[.075,h+.012]],glass,4,22);
  }
  function fill(profile,color,top,mat=2) {
    const [r,h]=profile[profile.length-1];
    lathe(profile,color,mat,26);
    lathe([[r,h],[0,h]],top,mat,26);
  }
  function bowl(profile) {
    lathe(profile,glass,1,26);
    const [r,h]=profile[profile.length-1];
    ring(r,h,.015);
  }
  function straw(start,knee,end,color) {
    const v=add(knee,start,-1);
    rod(start,knee,.024,white);
    for (let i=0;i<3;i++) rod(add(start,v,i*.33),add(start,v,i*.33+.16),.025,color);
    sphere(knee,.024,color,5,8);
    rod(knee,end,.024,color);
  }
  function leaf(start,end,width) {
    const axis=add(end,start,-1);
    const side=unit(cross(axis,[0,.74,.68]));
    const pts=[start,add(start,axis,.37),add(start,axis,.7),end];
    const mid=pts.map((v,i)=>add(v,[0,.76,.65],i===1||i===2?.026:0));
    for(const sign of [1,-1]) {
      const edge=pts.map((v,i)=>add(v,side,sign*width*[0,1,.78,0][i]));
      const c=sign===1 ? '#98ef35' : '#20ba52';
      for(let i=0;i<3;i++) {
        if(i!==0) tri(mid[i],edge[i],mid[i+1],c,5);
        if(i!==2) tri(edge[i],edge[i+1],mid[i+1],c,5);
      }
    }
  }
  function citrus(center,axis,r,lime=false) {
    const {pos,y}=frame(center,axis);
    const rind=lime?'#5cce11':'#ff7800';
    const flesh=lime?'#b6ee16':'#ffae00';
    lathe([[0,-.027],[r*.95,-.027],[r,-.019],[r,.02],[r*.96,.026],[0,.026]],rind,0,24,center,axis);
    lathe([[r*.9,.027],[0,.027]],'#fff7ad',0,24,center,axis);
    for(let j=0;j<8;j++) {
      const a=tau*j/8, tip=pos(.12*r,.028,a);
      for(let k=-1;k<=1;k++) {
        tri(tip,pos(.8*r,.028,a+(k+.5)*.22),pos(.8*r,.028,a+(k-.5)*.22),
          j%2 ? flesh : rind,0,[y,y,y]);
      }
    }
  }
  function cube(x,y,z,size,angle) {
    const {pos}=frame([x,y,z],[.24*cos(angle),1,.27*sin(angle)]);
    const rows=[[-1,.76],[-.73,1],[.73,1],[1,.76]].map(([h,w])=>
      Array.from({length:8},(_,i)=>pos(size*w,h*size*.79,angle+Math.floor(i/2)*tau/4+(i%2?.62:-.62))));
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
    const center=[-.185,.987,-.107], axis=[-.42,.88,.18];
    rod([-.086,.746,-.147],add(center,axis,.025),.012,'#ffdf63');
    const {pos}=frame(center,axis);
    for(let i=0;i<10;i++) {
      const a=tau*i/10;
      const A=pos(.192,-.102,a),B=pos(.175,-.079,a+tau/20),C=pos(.192,-.102,a+tau/10);
      const color=i%2 ? '#ff3b6c' : '#ffca41';
      tri(center,B,A,color,5); tri(center,C,B,color,5);
    }
  }
  switch(type) {
    case 0: {
      base(.306);
      bowl([[.035,.283],[.081,.313],[.425,.766]]);
      fill([[0,.327],[.066,.327],[.373,.731]],'#fc0847','#ff305f');
      const cherry=[.211,.782,-.094];
      sphere(cherry,.115,'#e50729',0,16);
      rod([.21,.86,-.095],[.221,.944,-.115],.013,'#6f371d');
      rod([.221,.944,-.115],[.308,1.005,-.112],.012,'#71431a');
      leaf([.24,.95,-.116],[.028,.996,-.185],.053);
      cube(-.135,.729,-.072,.096,.37);
      sphere([.097,.729,.182],.027,'#ffa4a4',3,9);
      sphere([.152,.73,.128],.018,'#ff91ba',3,9);
      break;
    }
    case 1:
      base(.165);
      bowl([[.042,.137],[.2,.16],[.287,.226],[.31,.333],[.293,.427],[.225,.56],[.204,.655],[.22,.734],[.289,.83]]);
      fill([[0,.171],[.17,.188],[.264,.241],[.291,.331],[.273,.421],[.204,.551],[.184,.658],[.202,.74],[.238,.792]],'#0088ff','#00dafa');
      straw([.102,.78,-.01],[.216,1.016,-.078],[.342,1.005,-.085],'#ff3060');
      parasol();
      cube(.031,.797,.099,.073,.8);
      break;
    case 2:
      base(.275);
      bowl([[.05,.264],[.177,.286],[.276,.327],[.357,.416],[.398,.535],[.402,.666]]);
      fill([[0,.295],[.169,.309],[.259,.349],[.334,.427],[.376,.54],[.38,.628]],'#ff8000','#ffbd00');
      citrus([-.182,.727,-.16],[-.21,.48,.86],.178);
      leaf([-.1,.65,-.195],[.15,.894,-.206],.07);
      cube(.127,.627,-.041,.096,.43);
      cube(.013,.628,.129,.075,-.35);
      break;
    case 3:
      lathe([[0,.002],[.245,.002],[.266,.025],[.267,.083],[0,.083]],glass,4);
      bowl([[.267,.072],[.309,.818]]);
      fill([[0,.08],[.249,.08],[.287,.782]],'#35e631','#98f51a');
      leaf([-.083,.774,-.058],[-.31,.987,-.05],.091);
      leaf([-.083,.779,-.051],[-.052,1.061,-.082],.091);
      citrus([.19,.852,-.135],[.31,.52,.8],.155,true);
      cube(-.089,.771,.061,.091,.2);
      cube(.112,.78,.104,.072,-.41);
      sphere([.04,.78,-.084],.029,'#bfff88',3,9);
      sphere([-.024,.782,-.11],.02,'#bfff88',3,9);
      sphere([-.057,.782,-.046],.015,'#bfff88',3,9);
      break;
    case 4:
      base(.234);
      bowl([[.05,.22],[.203,.25],[.314,.309],[.373,.416],[.382,.563],[.35,.68],[.293,.798]]);
      fill([[0,.249],[.186,.269],[.298,.331],[.354,.43],[.36,.556],[.327,.678],[.298,.75]],'#9021ed','#c342ff');
      leaf([.135,.827,-.167],[-.126,.931,-.237],.088);
      sphere([.209,.807,-.074],.096,'#6610b3');
      sphere([.103,.851,-.126],.093,'#a12dff');
      sphere([.233,.915,-.138],.088,'#881cda');
      cube(-.124,.756,.042,.083,.5);
      break;
    default:
      lathe([[0,.004],[.204,.004],[.316,.101],[.389,.234],[.418,.415],[.412,.518],[.347,.527]],'#984224',0,24);
      ring(.378,.516,.034,'#fff0b9',0);
      fill([[.351,.48],[.35,.519]],'#ffd263','#ffdf8e');
      straw([.046,.5,-.132],[.165,.829,-.184],[.29,.83,-.18],'#ff3164');
      leaf([-.136,.508,-.115],[-.343,.78,-.136],.082);
      leaf([-.136,.51,-.107],[-.153,.912,-.102],.079);
      leaf([-.136,.512,-.113],[.065,.841,-.091],.076);
      citrus([.219,.573,-.081],[.34,.51,.88],.152);
      cube(-.091,.516,.078,.112,.43);
      cube(.111,.52,.103,.085,-.4);
  }
};
