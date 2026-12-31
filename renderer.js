// A small WebGL renderer for the cocktail meshes. Coordinates are in bar units.
globalThis.cocktailRenderer = function (canvas, camera, project) {
  const gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true});
  if(!gl) return softBar(canvas,camera);
  const program=gl.createProgram();
  function shader(kind,source) {
    const s=gl.createShader(kind);
    gl.shaderSource(s,source);
    gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(program,s);
    gl.deleteShader(s);
  }
  shader(gl.VERTEX_SHADER,`
    attribute vec3 pos, normal, tint;
    attribute float mat;
    uniform vec3 offset;
    uniform vec4 turn;
    uniform vec4 projection;
    uniform vec3 optics;
    uniform float size;
    uniform mediump float mirror;
    varying vec3 vEye,vN,vColor;
    varying float material,h;
    vec3 rotate(vec3 p) {
      p.xz=mat2(turn.x,-turn.y,turn.y,turn.x)*p.xz;
      p.xy=mat2(turn.z,turn.w,-turn.w,turn.z)*p.xy;
      return p;
    }
    void main() {
      vec3 p=rotate(pos)*size+offset;
      p.y*=mirror;
      p.z-=projection.x;
      float s=projection.y, c=projection.z, d=projection.w;
      float w=d-c*p.z-s*p.y;
      gl_Position=vec4(p.x*optics.x,(c*p.y-s*p.z)*optics.y+optics.z*w,1.25*w-28.0,w);
      vEye=vec3(0.0,s*d,c*d)-p;
      vN=rotate(normal);
      vN.y*=mirror;
      vColor=tint;
      material=mat;
      h=pos.y;
    }`);
  shader(gl.FRAGMENT_SHADER,`
    precision mediump float;
    varying vec3 vEye,vN,vColor;
    varying float material,h;
    uniform float flash;
    uniform mediump float mirror;
    uniform vec2 reflectionBounds;
    void main(){
      vec3 e=normalize(vEye),n=normalize(vN);
      float ndv=dot(e,n);
      if(ndv<0.0)n=-n;
      float rim=pow(1.0-abs(ndv),2.7);
      vec3 r=reflect(-e,n);
      float light=dot(n,normalize(vec3(-.53,.82,.37)));
      float spec=pow(max(dot(r,normalize(vec3(-.65,.73,.33))),0.0),42.0);
      float strip=smoothstep(.88,.98,abs(dot(normalize(r.xz+vec2(.0001)),vec2(.96,.28))));
      strip*=.38+.62*(1.0-abs(r.y));
      float fill=pow(max(dot(r,normalize(vec3(.7,.2,-.71))),0.0),20.0);
      vec3 sky=mix(vec3(.42,.42,.80),vec3(1.0,.92,.89),smoothstep(-.8,.6,r.y));
      vec3 c=vColor*(.70+.34*light)+spec*.9+fill*.54+rim*vec3(.44,.36,.58);
      float a=1.;
      if(material>.5 && material<1.5){
        float edge=pow(1.-abs(ndv),1.7);
        c=sky+vec3(.10,.19,.29)+spec*.54+strip*.55;
        a=.042+edge*.72+strip*.54+spec*.66+fill*.46;
        if(ndv<0.)a*=.43;
      }else if(material>1.5 && material<2.5){
        float lift=smoothstep(.12,.85,h);
        c=vColor*(.70+.32*lift+.22*light)+vColor*vColor*.18;
        c+=vec3(1.,.72,.43)*pow(max(0.,1.-abs(h-.34)*4.),3.)*.15;
        c+=rim*.39+spec*.86+strip*.11+fill*.4;
        if(n.y>.95)c+=.11*pow(max(0.,e.y),2.);
      }else if(material>2.5 && material<3.5){
        c=vec3(.75,.96,1.)+spec*.7;
        a=.24+.44*rim+.3*strip+.35*spec;
      }else if(material>3.5 && material<4.5){
        c=mix(vec3(.26,.32,.62),vColor,.42+.33*light)+strip*.64+spec+rim*.55+fill*.55;
      }else if(material>4.5)c=vColor*(.86+.24*light)+.25*spec+.2*rim;
      if(mirror<0.) {
        // Glossy reflection in the lacquer. Fade toward the rim of the glass.
        float remaining=(gl_FragCoord.y-reflectionBounds.y)/reflectionBounds.x;
        a*=.19*(1.-smoothstep(.03,.84,h))*smoothstep(.0,.03,remaining);
        c=mix(c,vec3(.83,.42,.33),.14);
      }
      c=mix(c,vec3(1.),flash);
      gl_FragColor=vec4(c,min(a,1.));
    }`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const loc=k=>gl.getUniformLocation(program,k);
  const reflectionBounds=loc('reflectionBounds');
  const projection=loc('projection'),optics=loc('optics'),offset=loc('offset'),
    turn=loc('turn'),size=loc('size'),flash=loc('flash'),mirror=loc('mirror');
  const store=[], meshes=[];
  function face(a,b,c){
    const [u,v,w]=b.map((k,i)=>k-a[i]),[x,y,z]=c.map((k,i)=>k-a[i]);
    const n=[v*z-w*y,w*x-u*z,u*y-v*x], l=Math.hypot(...n)||1;
    return n.map(k=>k/l);
  }
  for(let t=0;t<6;t++){
    const opaque=[],glass=[];
    makeCocktail(t,(a,b,c,hex,m,ns)=>{
      const rgb=hex.slice(1).match(/../g).map(k=>parseInt(k,16)/255);
      const part=(m===1||m===3)?glass:opaque,flat=ns?null:face(a,b,c);
      [a,b,c].forEach((p,i)=>part.push(...p,...(ns?ns[i]:flat),...rgb,m));
    });
    meshes.push([store.length/10,opaque.length/10,glass.length/10]);
    store.push(...opaque);store.push(...glass);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(store),gl.STATIC_DRAW);
  for(const [name,n,off] of [['pos',3,0],['normal',3,12],['tint',3,24],['mat',1,36]]) {
    const a=gl.getAttribLocation(program,name);
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a,n,gl.FLOAT,false,40,off);
  }
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  return items=>{
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform4f(projection,camera.mid,camera.sin,camera.cos,camera.distance);
    const ratio=canvas.width/canvas.height;
    gl.uniform3f(optics,2*camera.f,2*camera.f*ratio,1-2*camera.top*ratio);
    gl.uniform2f(reflectionBounds,canvas.width,canvas.height-project(0,0,camera.front-.27).y);
    for(const pass of ['reflection','solid','shell']) {
      const reflection=pass==='reflection', transparent=pass==='shell';
      if(transparent||reflection) gl.enable(gl.BLEND); else gl.disable(gl.BLEND);
      gl.uniform1f(mirror,reflection?-1:1);
      if(pass==='solid') gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.depthMask(!transparent);
      for(const item of items){
        if(reflection&&!item.reflect) continue;
        const {type,x,y=0,z,scale=1,yaw=0,tilt=0}=item;
        const [start,count,shell]=meshes[type];
        gl.uniform3f(offset,x,y,z);
        gl.uniform4f(turn,Math.cos(yaw),Math.sin(yaw),Math.cos(tilt),Math.sin(tilt));
        gl.uniform1f(size,scale);
        gl.uniform1f(flash,item.flash||0);
        gl.drawArrays(gl.TRIANGLES,transparent?start+count:start,transparent?shell:count);
      }
    }
  };
};
