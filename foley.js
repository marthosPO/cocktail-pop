// Short, gesture-timed bar sounds. Every event uses one mono voice on the game's mixer.
globalThis.BarFoley = function BarFoley(context, master) {
  'use strict';
  const rate = context.sampleRate;
  const tau = 2 * Math.PI;
  const rand = (lo, hi) => lo + Math.random() * (hi - lo);
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

  // Mix damped glass modes, filtered impacts and liquid into a short Web Audio buffer.
  function play(length, drive, synthesize) {
    const start = context.currentTime;
    const buffer = context.createBuffer(1, Math.ceil(length * rate), rate);
    const pcm = buffer.getChannelData(0);
    function mode(at, hz, gain, decay) {
      if (hz > rate * .45) return;
      const first = Math.round(at * rate);
      const last = Math.min(pcm.length, first + Math.ceil(6 * decay * rate));
      const loss = Math.exp(-1 / (rate * decay));
      const a = 2 * Math.cos(tau * hz / rate) * loss, b = loss * loss;
      let v = 0, u = -gain * Math.sin(tau * hz / rate);
      for (let i = first; i < last; i++) {
        const next = a * v - b * u;
        pcm[i] += next;
        u = v;
        v = next;
      }
    }
    function impact(at, gain, decay, low, high) {
      const a = 1 - Math.exp(-tau * low / rate), b = 1 - Math.exp(-tau * high / rate);
      const loss = Math.exp(-1 / (rate * decay));
      const first = Math.round(at * rate);
      const last = Math.min(pcm.length, first + Math.ceil(6 * decay * rate));
      let slow = 0, fast = 0;
      for (let i = first; i < last; i++) {
        const noise = rand(-1, 1);
        slow += a * (noise - slow);
        fast += b * (noise - fast);
        pcm[i] += gain * (fast - slow);
        gain *= loss;
      }
    }
    function droplet(at, hz, gain) {
      const first = Math.round(at * rate), length = Math.round(rate * .065);
      for (let i = 0; i < length && first + i < pcm.length; i++) {
        const s = i / length;
        pcm[first+i] += gain * Math.sin(tau * hz * i / rate * (1 + .77 * s))
          * Math.min(1, 20*s) * Math.exp(-5*s);
      }
    }
    synthesize(pcm, mode, impact, droplet);
    for (let i=0; i<pcm.length; i++) {
      const fade = Math.min(1, (pcm.length-i-1) / (rate * .008));
      pcm[i] = .86 * Math.tanh(pcm[i] * drive) * fade;
    }
    const voice = context.createBufferSource();
    voice.buffer = buffer;
    voice.connect(master);
    voice.onended = () => voice.disconnect();
    // Keep the end aligned with the collision, including on slower devices.
    const offset = Math.max(0, context.currentTime - start);
    if (offset < length) voice.start(0, Math.min(offset, length * .08));
    else voice.disconnect();
  }

  function slide(seconds = .4) {
    const length = clamp(seconds - .016, .035, .65);
    play(length, 1.65, (pcm, mode, impact, droplet) => {
      impact(0, .35, .012, 170, 2400);
      mode(.001, rand(320,390), .09, .023);
      mode(.003, rand(780,860), .044, .033);
      let wood = 0, hiss = 0, rough = 0, grain = 0;
      const slow = 1 - Math.exp(-tau * 105 / rate);
      for (let i = 0; i < pcm.length; i++) {
        const s = i / pcm.length, noise = rand(-1,1);
        const speed = 1 - s * .6;
        const env = Math.min(1,s*13,(1-s)*7) * (.45 + speed*.55);
        wood += slow * (noise - wood);
        rough += (1 - Math.exp(-tau * (350 + 500*speed) / rate)) * (noise - rough);
        hiss += (1 - Math.exp(-tau * (880 + 3300*speed) / rate)) * (noise - hiss);
        grain += (rand(-1,1)-grain) * (420 / rate);
        pcm[i] += env * (.85 + 1.6*grain) * (.31*(rough-wood) + .18*(hiss-rough));
      }
      for (let n=0; n<length*30; n++) {
        impact(rand(.01,.86)*length,rand(.03,.12),.005,490,3600);
      }
      droplet(length*.18, rand(395,490), .038);
    });
  }

  function clink() {
    const hz = rand(925,1140);
    play(.37, 1.6, (_, mode, impact) => {
      for (const [at, pitch, gain] of [[0,hz,1],[.014,hz*1.19,.54]]) {
        impact(at,.42*gain,.006,420,4900);
        mode(at,270,.11*gain,.021);
        mode(at,pitch,.17*gain,.078);
        mode(at,pitch*1.016,.064*gain,.068);
        mode(at,pitch*2.57,.087*gain,.047);
        mode(at,pitch*4.11,.033*gain,.024);
      }
    });
  }

  function shatter(count = 3, chain = 1) {
    const hits = clamp(Math.round(count), 1, 6);
    const pitch = 1 + .044 * clamp(chain-1,0,5);
    play(.61, 1.42, (_, mode, impact, droplet) => {
      // A heavy base hits first, followed by staggered rim fractures and a splash.
      mode(0,154,.18,.027);
      impact(0,.74,.029,130,3600);
      impact(.023,.36,.089,430,4600);
      for (let i=0; i<hits; i++) {
        const at = i*.021 + rand(0,.006), f = rand(760,1420)*pitch;
        const gain = 1 / (1 + i*.22);
        impact(at,.54*gain,.012,720,6900);
        mode(at,f,.158*gain,.037);
        mode(at,f*1.89,.092*gain,.023);
        mode(at,f*2.65,.062*gain,.037);
      }
      // Shards bounce with inharmonic ringing and lose energy on each contact.
      for (let i=0; i<8+hits; i++) {
        const at = rand(.052,.39), f = rand(1330,3560)*pitch;
        const strength = rand(.42,1) * (1-at*1.65);
        for (let j=0; j<2; j++) {
          const t = at + j * rand(.028,.095), gain = strength * (j ? .47 : 1);
          impact(t,.32*gain,.005,900,6400);
          mode(t,f,.108*gain,.028);
          mode(t,f*1.61,.045*gain,.017);
        }
      }
      for (let i=0; i<7; i++) droplet(.066+i*.044+rand(0,.016),rand(350,920),.072);
    });
  }
  return Object.freeze({slide, clink, shatter});
};
