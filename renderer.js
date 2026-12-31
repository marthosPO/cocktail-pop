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
    attribute vec2 texcoord;
    attribute float mat;
    uniform vec3 offset;
    uniform vec4 turn;
    uniform vec4 projection;
    uniform vec3 optics;
    uniform float size;
    uniform mediump float mirror;
    varying vec3 vEye,vN,vColor;
    varying vec2 uv;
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
      uv=texcoord;
      material=mat;
      h=pos.y;
    }`);
  shader(gl.FRAGMENT_SHADER,`
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    varying vec3 vEye,vN,vColor;
    varying vec2 uv;
    varying float material,h;
    uniform sampler2D cellar;
    uniform float detailed;
    uniform vec2 levels;
    uniform vec3 baseColor;
    uniform float flash;
    uniform mediump float mirror;
    uniform vec2 reflectionBounds;
    void main(){
      vec3 e=normalize(vEye),n=normalize(vN);
      float ndv=clamp(dot(e,n),-1.,1.);
      if(ndv<0.0)n=-n;
      float rim=pow(1.0-abs(ndv),2.7);
      vec3 r=reflect(-e,n);
      float light=dot(n,normalize(vec3(-.53,.82,.37)));
      float spec=pow(max(dot(r,normalize(vec3(-.65,.73,.33))),0.0),72.0);
      // Tall softboxes reflected by the glass and two thinner edge lights.
      float nx=normalize(n.xz+vec2(.00001)).x;
      float warm=1.-smoothstep(.015,.071,abs(nx-.78));
      float cool=1.-smoothstep(.021,.089,abs(nx+.66));
      float strip=(.8*warm+cool+.56*(1.-smoothstep(.008,.041,abs(nx+.83))))*
        (.46+.54*(1.-abs(r.y)));
      float fill=pow(max(dot(r,normalize(vec3(.7,.2,-.71))),0.0),20.0);
      vec3 sky=mix(vec3(.42,.42,.80),vec3(1.0,.92,.89),smoothstep(-.8,.6,r.y));
      vec4 tex=texture2D(cellar,uv);
      float useArt=detailed*tex.a*step(.001,uv.x);
      vec3 c=mix(vColor,tex.rgb,useArt*.66)*(.83+.29*light)+spec*.94+fill*.4+rim*vec3(.44,.36,.58);
      float a=1.;
      if(material>.5 && material<1.5){
        float edge=pow(1.-abs(ndv),1.7);
        c=mix(sky,vec3(.83,.94,1.),.72)+spec*.57+strip*.43;
        c+=vec3(.38,.16,.06)*warm;
        a=.018+edge*.79+strip*.48+spec*.76+fill*.46;
        if(ndv<0.)a*=.35;
      }else if(material>1.5 && material<2.5){
        float depth=clamp((h-levels.x)/(levels.y-levels.x),0.,1.);
        vec3 juice=mix(baseColor,vColor,smoothstep(.06,.84,depth));
        float crown=smoothstep(.92,1.,depth);
        c=mix(juice,tex.rgb,useArt*.76);
        c*=.95+.15*light+.09*depth;
        c+=juice*.12+rim*.24+spec*.68+strip*.07+fill*.32+crown*vec3(.10,.066,.052);
      }else if(material>2.5 && material<3.5){
        c=mix(vec3(.78,.95,1.),tex.rgb,.67*useArt)+spec+rim*.35+strip*.23;
        a=.32+.44*rim+.22*strip+.35*spec+.1*light;
      }else if(material>3.5 && material<4.5){
        // Crystal picks up the dark table, sky and a little colour from the drink.
        float band=.5+.5*cos(17.*r.x+5.*r.z);
        c=mix(vec3(.20,.12,.24)+baseColor*.15,sky+.18,band*.85);
        c+=strip*.76+spec+rim*.5+fill*.6+.1*light;
        a=.55+.32*rim+.32*strip+.25*band;
      }else if(material>4.5)c=mix(vColor,tex.rgb,useArt*.7)*(.88+.26*light)+.25*spec+.23*rim;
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
  const detailed=loc('detailed'),levels=loc('levels'),baseColor=loc('baseColor');
  // Keep one atlas on the GPU. A power-of-two backing store enables filtered
  // mip levels on WebGL 1, especially useful for the farthest row of glasses.
  const sheet=gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D,sheet);
  gl.uniform1i(loc('cellar'),0);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  let loaded=false;
  function loadTexture(){
    const img=globalThis.cellarArt?.image;
    if(loaded||!img?.complete||img.naturalWidth!==1536||img.naturalHeight!==1024)return;
    loaded=true;
    try {
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,2048,1024,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,img);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.uniform1f(detailed,1);
    } catch {
      // Opening index.html via file:// can block access to texture pixels.
      gl.uniform1f(detailed,0);
    }
  }
  // Bottom and top of the drink, base tint, centre of texture, vertical crop
  // and pixel scale. Map each 3D surface separately, including the floating ice.
  const styles=[
    [.354,.738,[.56,.006,.17],286,236,141,288],
    [.17,.789,[.008,.14,.84],768,355,138,285],
    [.311,.632,[.98,.12,.018],1249,274,163,339],
    [.073,.784,[.026,.56,.13],286,931,656,327],
    [.25,.745,[.33,.027,.65],742,854,658,344],
    [.465,.517,[1,.69,.33],1257,768,699,325]
  ];
  const coord=(u,v)=>[u/2048,v/1024];
  function texturePoint(t,[x,y,z],m,topFace){
    const [lo,hi,,axis,bottom,top,s]=styles[t];
    const a=Math.max(0,Math.min(1,(y-lo)/(hi-lo)));
    if(m===2){
      if(topFace) return coord(axis+x*s,top-21+z*72);
      const spread=t===0?.53+.47*a:t===1?.87:t===2?.91:1;
      return coord(axis+x*s*spread,bottom+(top-bottom)*a);
    }
    if(m===3){
      const [u,v]=[[245,123],[766,113],[1280,122],[294,657],[712,615],[1270,712]][t];
      return coord(u+x*132,v+z*78-(y-hi)*121);
    }
    if(m===0){
      if(t===0)return coord(385+(x-.224)*255,105-(y-.812)*219);
      if(t===4)return coord(857+(x-.18)*320,629-(y-.85)*325);
      if(t===2)return coord(1118+(x+.226)*340,120-(y-.738)*316+z*25);
      if(t===3)return coord(192+(x-.198)*368,616-(y-.873)*320+z*34);
      if(t===5&&y<.525)return coord(axis+x*326,967-y*360);
    }
    if(m===5&&t===3&&y>.768)return coord(335+(x+.13)*343,620-(y-.86)*300);
    return [0,0];
  }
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
    const opaque=[],glass=[],ice=[];
    makeCocktail(t,(a,b,c,hex,m,ns)=>{
      const rgb=hex.slice(1).match(/../g).map(k=>parseInt(k,16)/255);
      const part=m===3?ice:(m===1||m===4)?glass:opaque,flat=ns?null:face(a,b,c);
      const topFace=m===2 && Math.min(a[1],b[1],c[1])>styles[t][1]-.006;
      [a,b,c].forEach((p,i)=>part.push(...p,...(ns?ns[i]:flat),...rgb,m,...texturePoint(t,p,m,topFace)));
    });
    meshes.push([store.length/12,opaque.length/12,(ice.length+glass.length)/12]);
    for(const part of [opaque,ice,glass])for(const value of part)store.push(value);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(store),gl.STATIC_DRAW);
  for(const [name,n,off] of [['pos',3,0],['normal',3,12],['tint',3,24],['mat',1,36],['texcoord',2,40]]) {
    const a=gl.getAttribLocation(program,name);
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a,n,gl.FLOAT,false,48,off);
  }
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  return items=>{
    loadTexture();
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
        const [low,high,base]=styles[type];
        gl.uniform2f(levels,low,high);
        gl.uniform3fv(baseColor,base);
        gl.uniform3f(offset,x,y,z);
        gl.uniform4f(turn,Math.cos(yaw),Math.sin(yaw),Math.cos(tilt),Math.sin(tilt));
        gl.uniform1f(size,scale);
        gl.uniform1f(flash,item.flash||0);
        gl.drawArrays(gl.TRIANGLES,transparent?start+count:start,transparent?shell:count);
      }
    }
  };
};
