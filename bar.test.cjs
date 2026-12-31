'use strict';
const assert = require('node:assert/strict');
require('./glasses.js');
require('./foley.js');
const {makeCocktail, BarFoley} = globalThis;

function checkVector(v) {
  assert.equal(v.length, 3);
  assert.ok(v.every(Number.isFinite), 'Invalid coordinate');
}

function checkMesh(type) {
  let bottom = Infinity, top = 0, width = 0, faces = 0, surface = 0;
  const materials = new Set(), liquids = new Set();
  makeCocktail(type, (a, b, c, color, material, normals) => {
    faces++;
    assert.match(color, /^#[a-f\d]{6}$/i);
    assert.ok(Number.isInteger(material) && material >= 0 && material <= 5);
    materials.add(material);
    for (const v of [a, b, c]) {
      checkVector(v);
      const [x, y, z] = v;
      bottom = Math.min(bottom, y);
      top = Math.max(top, y);
      width = Math.max(width, Math.hypot(x, z));
    }
    const [p,q,r] = b.map((v,i) => v-a[i]);
    const [s,t,u] = c.map((v,i) => v-a[i]);
    const cross = [q*u-r*t, r*s-p*u, p*t-q*s];
    const twiceArea = Math.hypot(...cross);
    assert.ok(twiceArea > 1e-9, 'Degenerate triangle');
    if (normals) {
      assert.equal(normals.length, 3);
      for (const n of normals) {
        checkVector(n);
        assert.ok(Math.abs(Math.hypot(...n)-1) < 1e-5, 'Non-unit normal');
        assert.ok(cross.reduce((sum,v,i) => sum + v*n[i], 0) > 0, 'Inverted normal');
      }
    }
    if (material === 2) {
      liquids.add(color.toLowerCase());
      if (cross[1] > .9999 * twiceArea) surface += twiceArea / 2;
    }
  });
  assert.ok(bottom >= 0 && bottom < .02, 'Base must rest on the counter');
  assert.ok(top > .75 && top <= 1.15, 'Incorrect height');
  assert.ok(width > .3 && width < .5, 'Glass must fit in one lane');
  assert.ok(surface > .08, 'Missing liquid surface');
  // The last drink uses an opaque coconut shell instead of glass.
  for (const id of type === 5 ? [0,2,3,5] : [1,2,3,4,5]) {
    assert.ok(materials.has(id), 'Missing material ' + id + ' in drink ' + type);
  }
  assert.ok(liquids.size >= 2);
  return {faces, palette: [...liquids].sort().join('/')};
}
const meshes = Array.from({length:6}, (_,i) => checkMesh(i));
assert.equal(new Set(meshes.map(m => m.palette)).size, 6, 'Duplicate drink colors');

function checkAudio(sampleRate) {
  const master = {}, events = [];
  const context = {
    currentTime: 4,
    sampleRate,
    createBuffer(channels, frames, rate) {
      assert.equal(channels, 1);
      assert.equal(rate, sampleRate);
      const data = new Float32Array(frames);
      return {getChannelData(i) { assert.equal(i, 0); return data; }};
    },
    createBufferSource() {
      let connected = false;
      return {
        connect(node) { assert.equal(node, master); connected = true; },
        disconnect() { connected = false; },
        start(when, offset) {
          assert.ok(connected);
          assert.equal(when, 0);
          assert.equal(offset, 0);
          events.push(this.buffer.getChannelData(0));
          this.onended();
          assert.ok(!connected, 'Source did not disconnect');
        }
      };
    }
  };
  const sounds = BarFoley(context, master);
  for (const [name, ...args] of [
    ['slide',.2], ['slide',.55], ['clink'], ['shatter',3,1], ['shatter',15,8]
  ]) {
    sounds[name](...args);
    assert.equal(events.length, 1, 'Expected one voice for ' + name);
    const pcm = events.pop();
    const duration = pcm.length / sampleRate;
    assert.ok(duration >= .15 && duration < .651);
    if (name === 'slide') {
      assert.ok(duration < args[0] && duration > args[0] - .03, 'Incorrect impact timing');
    }
    let energy = 0;
    for (const sample of pcm) {
      assert.ok(Number.isFinite(sample) && Math.abs(sample) < 1, 'Clipped or invalid sample');
      energy += sample * sample;
    }
    const rms = Math.sqrt(energy / pcm.length);
    assert.ok(rms > .005 && rms < .25, 'Silent or excessive level in ' + name);
    assert.ok(Math.abs(pcm.at(-1)) < .001, 'Abrupt audio tail');
  }
}
const originalRandom = Math.random;
try {
  let seed = 42;
  Math.random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
  for (const rate of [22050, 44100, 48000, 96000]) checkAudio(rate);
} finally {
  Math.random = originalRandom;
}
console.log('Passed 6 meshes,', meshes.reduce((n,m) => n + m.faces, 0), 'triangles and 20 audio cases.');

// Exercise the actual bar projection and input code with a headless canvas stub.
require('./bar.js');
function checkTable(width) {
  const noop=()=>{};
  const context=new Proxy({createLinearGradient:()=>({addColorStop:noop}),
    createRadialGradient:()=>({addColorStop:noop})},{get:(o,k)=>o[k]??noop});
  const canvas=()=>({getContext:()=>context,addEventListener:noop});
  let paint,project,camera,items;
  const bounds={width,height:width*1.17,left:20,top:96};
  globalThis.document={createElement:canvas};
  globalThis.window={devicePixelRatio:2};
  globalThis.ResizeObserver=class {observe(){}};
  globalThis.requestAnimationFrame=cb=>{paint=cb;return 1};
  globalThis.cocktailRenderer=(screen,cam,toScreen)=>{
    camera=cam;project=toScreen;
    return all=>{items=all};
  };
  const stage={querySelector:canvas,getBoundingClientRect:()=>bounds};
  const bar=openBar(stage,Array(6).fill('#ffbbaa'),{matches:true});
  const cols=Array.from({length:7},()=>[0,1,2,3]);
  bar.load(cols,0,3);
  paint(0);
  const hand=items.at(-1),w=project(0,0,0).x*2;
  const map=p=>[bounds.left+p.x*width/w,bounds.top+p.y*width/w];
  assert.ok(camera.sin<.5 && camera.sin>.3);
  assert.ok(hand.scale>1.7 && hand.scale>items[0].scale);
  for(const y of [.08,.78,1.01])assert.ok(bar.atHand(...map(project(0,y*hand.scale,hand.z))));
  for(let x=0;x<7;x++)for(let row=0;row<8;row++){
    const foot=project(x-3,0,bar.rowZ(row));
    const rim=project(x-3,.8*items[0].scale,bar.rowZ(row));
    assert.equal(bar.column(...map(foot)),x);
    assert.equal(bar.column(...map(rim)),x);
    assert.ok(rim.y>0 && foot.y<1.17*w);
    assert.ok(rim.x-.49*rim.s>0 && rim.x+.49*rim.s<w);
    if(row>0)assert.ok(rim.y>project(x-3,.25,bar.rowZ(row-1)).y);
  }
  assert.ok(project(3.96,0,camera.front).x<w);
  assert.ok(project(0,-.47,camera.front).y<1.17*w);
  assert.ok(project(0,1.06*hand.scale,hand.z).y>project(0,0,bar.rowZ(7)).y);
}
for(const size of [320,390,768,950]) checkTable(size);
console.log('Passed camera bounds and aiming at 4 widths, 7 lanes and 8 rows.');
