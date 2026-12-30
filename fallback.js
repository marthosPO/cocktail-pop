// Canvas fallback. Bake the same meshes used by WebGL into small, reusable
// angle views. Depth testing happens during baking, not on every frame.
globalThis.softBar = function softBar(canvas) {
  'use strict';
  const ctx = canvas.getContext('2d');
  const meshes = [], cache = new Map();
  const W = 144, H = 178, U = 128, X = W / 2, Y = 135;
  const angles = 16, tau = Math.PI * 2, q = Math.SQRT1_2;
  const depth = new Float32Array(W * H);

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

  function bake(type, angle) {
    const image = document.createElement('canvas');
    image.width = W;
    image.height = H;
    const painter = image.getContext('2d');
    const frame = painter.createImageData(W,H);
    const data = frame.data;
    depth.fill(-Infinity);
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const vertex = ([x,y,z]) => {
      const back = z*cos-x*sin;
      return [X+U*(x*cos+z*sin),Y+U*q*(back-y),q*(back+y)];
    };
    const rotate = ([x,y,z]) => [x*cos+z*sin,y,z*cos-x*sin];
    for (const face of mesh(type)) {
      const {mat,r,g,b0,normals} = face;
      const [ax,ay,az] = vertex(face.a);
      const [bx,by,bz] = vertex(face.b);
      const [cx,cy,cz] = vertex(face.c);
      const det = (bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
      if (Math.abs(det) < .00001) continue;
      const left = Math.max(0,Math.floor(Math.min(ax,bx,cx)));
      const right = Math.min(W-1,Math.ceil(Math.max(ax,bx,cx)));
      const top = Math.max(0,Math.floor(Math.min(ay,by,cy)));
      const bottom = Math.min(H-1,Math.ceil(Math.max(ay,by,cy)));
      const A=rotate(normals[0]), B=rotate(normals[1]), C=rotate(normals[2]);
      for (let y=top; y<=bottom; y++) {
        for (let x=left; x<=right; x++) {
          const dx=x+.5-ax, dy=y+.5-ay;
          const v=(dx*(cy-ay)-dy*(cx-ax))/det;
          const w=(dy*(bx-ax)-dx*(by-ay))/det;
          const u=1-v-w;
          if (Math.min(u,v,w)<-1e-6) continue;
          const d=u*az+v*bz+w*cz, p=y*W+x;
          if (d<=depth[p]+.000001) continue;
          depth[p]=d;
          let nx=u*A[0]+v*B[0]+w*C[0];
          let ny=u*A[1]+v*B[1]+w*C[1];
          let nz=u*A[2]+v*B[2]+w*C[2];
          const sign=ny+nz<0 ? -1 : 1;
          const inv=sign / (Math.sqrt(nx*nx+ny*ny+nz*nz) || 1);
          nx*=inv; ny*=inv; nz*=inv;
          // A warm key, a pink bounce and two narrow reflections of the bar.
          const light=Math.max(0,-.51*nx+.79*ny+.34*nz);
          const edge=1-q*(ny+nz);
          const rim=edge*edge;
          const glint=Math.pow(Math.max(0,-.34*nx+.79*ny+.51*nz),36);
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
    painter.putImageData(frame,0,0);
    return image;
  }

  function sprite(type,yaw) {
    const index=(Math.round(yaw*angles/tau)%angles+angles)%angles;
    const key=type*angles+index;
    if (!cache.has(key)) cache.set(key,bake(type,index*tau/angles));
    return cache.get(key);
  }

  return function draw(items,project,pixel) {
    ctx.save();
    ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.imageSmoothingEnabled=true;
    ctx.imageSmoothingQuality='high';
    for (const item of [...items].sort((a,b)=>(a.z+a.y)-(b.z+b.y))) {
      const {type,x,y=0,z,scale=1,yaw=0,tilt=0,flash=0}=item;
      if (scale<=0) continue;
      const foot=project(x,y,z), head=project(x,y+scale,z);
      const size=foot.s*scale/U;
      if (!(size>0)) continue;
      // Anchor the glass at the projected foot and lean it toward the local
      // vertical vanishing point. The stage handles shadows and particles.
      const lean=(foot.x-head.x)/(q*U);
      const rise=Math.max(size*.78,Math.min(size*1.22,(foot.y-head.y)/(q*U)));
      const view=sprite(type,yaw);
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
