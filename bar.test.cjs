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
