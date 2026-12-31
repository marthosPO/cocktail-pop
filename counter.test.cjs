'use strict';
// Run with node counter.test.cjs. No DOM, GPU or external dependencies.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('./engine.js');
require('./bar.js');

const css=fs.readFileSync(path.join(__dirname,'style.css'),'utf8');
assert.match(css,/#board::after\s*\{[^}]*url\(counter\.svg\)/);
assert.match(fs.readFileSync(path.join(__dirname,'counter.svg'),'utf8'),/viewBox="0 0 1000 1170"/);
let seed=42;
Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);

const noop = () => {};
const frames = new Map();
let now = 0, id = 0, resize, renders = 0, resets = 0, copies = 0;
let models = [];
const bounds = {left: 0, top: 0, width: 440, height: 515};
const events = () => {
  const handlers = {};
  return {
    addEventListener(name, fn) { (handlers[name] ??= []).push(fn); },
    emit(name) {
      for (const fn of handlers[name] || []) fn({type:name, preventDefault:noop});
    }
  };
};
function canvas(name) {
  const node = {...events(), style:{}, paints:0};
  const gradient = () => ({addColorStop:noop});
  const ctx = new Proxy({
    createLinearGradient:gradient, createRadialGradient:gradient,
    isContextLost:()=>false,
    clearRect(){ node.paints++; },
    drawImage(){ if (name === 'counter') copies++; },
    ellipse(x,y,rx,ry) {
      assert.ok([x,y,rx,ry].every(Number.isFinite) && rx>=0 && ry>=0,
        'Invalid ellipse on ' + name + ': ' + [x,y,rx,ry]);
    }
  }, {get:(target,key)=>target[key] ?? noop});
  node.getContext = () => ctx;
  for (const prop of ['width','height']) {
    let value = 0;
    Object.defineProperty(node,prop,{
      get:()=>value,
      set(n){ value=n; if (name!=='cache') resets++; }
    });
  }
  return node;
}
const nodes = {counter:canvas('counter'),debris:canvas('debris'),models:canvas('models')};
const stage = {...events(), style:{}, getBoundingClientRect:()=>bounds,
  querySelector:selector=>nodes[selector.slice(1)]};
Object.defineProperty(globalThis,'performance',{value:{now:()=>now},configurable:true});
globalThis.document = {...events(), hidden:false, visibilityState:'visible',
  createElement:()=>canvas('cache')};
globalThis.window = {...events(),devicePixelRatio:2};
globalThis.ResizeObserver = class {constructor(fn){resize=fn} observe(){}};
globalThis.requestAnimationFrame = fn => {frames.set(++id,fn);return id};
globalThis.cancelAnimationFrame = key => frames.delete(key);
globalThis.cocktailRenderer = () => items => {
  renders++;
  models = items.slice();
  for (const item of items) {
    assert.ok([item.x,item.y,item.z,item.scale].every(Number.isFinite));
    assert.ok(item.scale>0 && Number.isInteger(item.type));
  }
};
function frame(lag=0) {
  // A long task can delay the callback after its timestamp was sampled.
  now+=16+lag;
  const pending = [...frames.values()];
  frames.clear();
  for (const fn of pending) fn(now-lag);
}
async function finish(promise,lag) {
  let done=false, error;
  promise.then(()=>{done=true},e=>{error=e;done=true});
  for (let i=0; i<90 && !done; i++) {
    frame(lag);
    await Promise.resolve();
  }
  if (error) throw error;
  assert.ok(done,'Animation did not finish under '+lag+'ms of callback lag');
}
function idle(){
  for(let i=0; i<90 && frames.size; i++) frame();
  assert.equal(frames.size,0,'Animation never returned to idle');
}
async function test() {
  const bar = openBar(stage,Array(6).fill('#ffaaaa'),{matches:false});
  const {start,shoot,hint,pick}=globalThis.FizzEngine;
  let {board,current,next}=start(1);
  bar.load(board,current,3);
  idle();
  assert.ok(renders && nodes.counter.paints);
  assert.equal(copies,0,'The counter must not depend on a cached background bitmap');

  const initial=resets;
  for(let i=0;i<60;i++){
    bounds.width=440+(i%5)*.02;
    resize();
    frame();
  }
  assert.equal(resets,initial,'Unchanged pixel dimensions reset the drawing buffers');
  for(let i=0;i<24;i++){
    bounds.width=445+i;
    bounds.height=bounds.width*1.17;
    const paints=nodes.counter.paints, previous=renders;
    resize();
    assert.equal(nodes.counter.width,2*bounds.width);
    assert.ok(nodes.counter.paints>paints && renders>previous,
      'Resize must repaint before presentation, not wait for the next frame');
    frame();
  }
  for (const node of [nodes.counter,nodes.debris]) {
    idle();
    const before=node.paints;
    node.emit('contextrestored');
    frame();
    assert.ok(node.paints>before,'Restored layer was not redrawn');
  }
  for (const [node,event] of [[document,'visibilitychange'],[window,'pageshow']]) {
    idle();
    const before=renders;
    node.emit(event);
    frame();
    assert.ok(renders>before,'Missing redraw on '+event);
    assert.equal(models.length,board.flat().length+1);
  }

  let waves=0;
  for(let turn=0;turn<12;turn++){
    const lag=[50,75,100][turn%3];
    const x=hint(board,current), row=board[x].length;
    const result=shoot(board,x,current);
    await finish(bar.slide(x,row,bar.slideTime(row)),lag);
    await finish(bar.contact(x,row,result.waves.length>0),lag);
    for(const wave of result.waves){
      await finish(bar.breakWave(wave,bar.rowZ(row)),lag);
      waves++;
    }
    board=result.board;
    current=next;
    next=pick(board,1,current);
    bar.load(board,current,hint(board,current));
    frame(lag);
    assert.equal(models.length,board.flat().length+1);
    assert.equal(models.at(-1).type,current);
  }
  idle();
  assert.ok(waves>=2);
  assert.equal(copies,0);
  console.log('Passed 84 resizes, recovery of both 2D layers, 12 shots and',waves,'breaks.');
}
test().catch(error=>{console.error(error);process.exitCode=1});
