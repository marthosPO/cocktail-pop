// Canvas fallback. Bake the same meshes used by WebGL into small, reusable
// angle views. Depth testing happens during baking, not on every frame.
globalThis.softBar = function softBar(canvas,camera) {
  'use strict';
  const ctx = canvas.getContext('2d');
  const meshes = [], cache = new Map();
  const angles = 16, tau = Math.PI * 2, pitchStep = tau/72;
  // Small board views are cheap to bake. Reserve higher resolution for the
  // glass held in front. Leave room above the stem for a low camera angle.
  const sizes = [96,168].map(U => {
    const W=Math.ceil(U*1.125), Y=Math.ceil(U*1.28), H=Y+Math.ceil(U*.36);
    return {W,H,U,X:W/2,Y,depth:new Float32Array(W*H)};
  });

  function mesh(type) {
    if (meshes[type]) return meshes[type];
    const faces = [];
    globalThis.makeCocktail(type, (a,b,c,hex,mat,normals) => {
      if (!normals) {
        const [i,j,k] = b.map((v,n) => v-a[n]);
        const [u,v,w] = c.map((value,n) => value-a[n]);
        const normal = [j*w-k*v,k*u-i*w,i*v-j*u];
        normals = [normal,normal,normal];
      }
      const rgb = parseInt(hex.slice(1),16);
      const pass = mat === 1 ? 2 : mat === 3 ? 1 : 0;
      faces.push({a,b,c,normals,mat,pass,r:rgb>>16,g:(rgb>>8)&255,b0:rgb&255});
    });
    // Opaque surfaces first, then translucent ice, then the clear bowl.
    meshes[type] = faces.sort((a,b) => a.pass-b.pass);
    return meshes[type];
  }

  function bake(type, angle, pitch, large) {
    const {W,H,U,X,Y,depth} = sizes[large];
    const image = document.createElement('canvas');
    image.width = W;
    image.height = H;
    const painter = image.getContext('2d');
    const frame = painter.createImageData(W,H);
    const data = frame.data;
    depth.fill(-Infinity);
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const vy = Math.sin(pitch), vz = Math.cos(pitch);
    const half = 1/Math.hypot(-.51,.79+vy,.34+vz);
    // Reuse the projected vertices across all triangles in this view.
    const P = new Float64Array(18);
    const vertex = (p,n,i) => {
      const back = p[2]*cos-p[0]*sin;
      P[i]=X+U*(p[0]*cos+p[2]*sin);
      P[i+1]=Y+U*(vy*back-vz*p[1]);
      P[i+2]=vz*back+vy*p[1];
      P[i+3]=n[0]*cos+n[2]*sin;
      P[i+4]=n[1];
      P[i+5]=n[2]*cos-n[0]*sin;
    };
    function triangle(face) {
      const {mat,r,g,b0,normals} = face;
      vertex(face.a,normals[0],0);
      vertex(face.b,normals[1],6);
      vertex(face.c,normals[2],12);
      const ax=P[0],ay=P[1],az=P[2],bx=P[6],by=P[7],bz=P[8],cx=P[12],cy=P[13],cz=P[14];
      const det = (bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
      if (Math.abs(det) < .00001) return;
      const invDet = 1/det;
      const left = Math.max(0,Math.floor(Math.min(ax,bx,cx)));
      const right = Math.min(W-1,Math.ceil(Math.max(ax,bx,cx)));
      const top = Math.max(0,Math.floor(Math.min(ay,by,cy)));
      const bottom = Math.min(H-1,Math.ceil(Math.max(ay,by,cy)));
      for (let y=top; y<=bottom; y++) {
        for (let x=left; x<=right; x++) {
          const dx=x+.5-ax, dy=y+.5-ay;
          const v=(dx*(cy-ay)-dy*(cx-ax))*invDet;
          const w=(dy*(bx-ax)-dx*(by-ay))*invDet;
          const u=1-v-w;
          if (Math.min(u,v,w)<-1e-6) continue;
          const d=u*az+v*bz+w*cz, p=y*W+x;
          if (d<=depth[p]+.000001) continue;
          depth[p]=d;
          let nx=u*P[3]+v*P[9]+w*P[15];
          let ny=u*P[4]+v*P[10]+w*P[16];
          let nz=u*P[5]+v*P[11]+w*P[17];
          const sign=vy*ny+vz*nz<0 ? -1 : 1;
          const inv=sign / (Math.sqrt(nx*nx+ny*ny+nz*nz) || 1);
          nx*=inv; ny*=inv; nz*=inv;
          // A warm key, a pink bounce and two narrow reflections of the bar.
          const light=Math.max(0,-.51*nx+.79*ny+.34*nz);
          const edge=1-(vy*ny+vz*nz);
          const rim=edge*edge;
          const h=Math.max(0,(-.51*nx+(.79+vy)*ny+(.34+vz)*nz)*half);
          const h4=h*h*h*h,h16=h4*h4*h4*h4;
          const glint=h16*h16*h4;
          const strip=Math.max(0,1-Math.abs(nx+.63)*10, .66-Math.abs(nx-.75)*9);
          let shade=.65+.53*light, alpha=1, shine=glint*126+rim*27;
          if (mat===1) {
            alpha=Math.min(.94,.064+rim*.54+strip*.7+glint*.32);
            shade=.9;
            shine=32*strip+42*glint;
          } else if (mat===2) {
            shade=.8+.35*light+.08*(X-x)/U;
            shine=glint*73+rim*22;
          } else if (mat===3) {
            alpha=.35+.38*rim+.22*light;
            shade=.81+.22*light;
            shine+=25;
          } else if (mat===4) {
            shade=.54+.56*light;
            shine+=strip*65+rim*66;
          }
          const i=4*p;
          const under=(1-alpha)*data[i+3]/255;
          const opacity=alpha+under;
          const rose=Math.max(0,nx)*rim*35;
          data[i]=((r*shade+shine+rose)*alpha+under*data[i])/opacity;
          data[i+1]=((g*shade+shine)*alpha+under*data[i+1])/opacity;
          data[i+2]=((b0*shade+shine+(1-light)*22)*alpha+under*data[i+2])/opacity;
          data[i+3]=255*opacity;
        }
      }
    }
    for (const face of mesh(type)) triangle(face);
    painter.putImageData(frame,0,0);
    return image;
  }

  function sprite(type,yaw,pitch,large) {
    const index=(Math.round(yaw*angles/tau)%angles+angles)%angles;
    const key=((pitch*6+type)*angles+index)*2+large;
    let image=cache.get(key);
    if (image) cache.delete(key);
    else {
      image=bake(type,index*tau/angles,pitch*pitchStep,large);
      if (cache.size>=72) cache.delete(cache.keys().next().value);
    }
    cache.set(key,image);
    return image;
  }

  return function draw(items,project,pixel) {
    ctx.save();
    ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.imageSmoothingEnabled=true;
    ctx.imageSmoothingQuality='high';
    const slope=camera ? camera.sin/camera.cos : .5;
    const distance=item=>item.z+(item.y||0)*slope;
    for (const item of [...items].sort((a,b)=>distance(a)-distance(b))) {
      const {type,x,y=0,z,scale=1,yaw=0,tilt=0,flash=0}=item;
      if (scale<=0) continue;
      const foot=project(x,y,z), head=project(x,y+scale,z);
      // Two equal offsets from the bowl center give its local viewing angle.
      // Dividing by each endpoint's projected scale cancels foreshortening.
      const center=project(x,y+.6*scale,z);
      const front=project(x,y+.6*scale,z+.4*scale);
      const elevation=Math.atan2((front.y-center.y)/front.s,(center.y-head.y)/head.s);
      const pitch=Math.max(0,Math.min(15,Math.round(elevation/pitchStep)));
      const large=Number(scale>=1.4);
      const {U,X,Y}=sizes[large];
      const size=center.s*scale/U;
      if (!(size>0)) continue;
      // Anchor the glass at the projected foot and lean it toward the local
      // vertical vanishing point. The stage handles shadows and particles.
      const projected=U*Math.cos(pitch*pitchStep);
      const lean=(foot.x-head.x)/projected;
      const rise=Math.max(size*.78,Math.min(size*1.22,(foot.y-head.y)/projected));
      const view=sprite(type,yaw,pitch,large);
      ctx.setTransform(size,0,lean,rise,foot.x,foot.y);
      if (tilt) ctx.rotate(-tilt);
      ctx.drawImage(view,-X,-Y);
      if (flash>0) {
        ctx.globalCompositeOperation='lighter';
        ctx.globalAlpha=Math.min(1,flash);
        ctx.drawImage(view,-X,-Y);
        ctx.globalAlpha=1;
        ctx.globalCompositeOperation='source-over';
      }
    }
    ctx.restore();
  };
};
