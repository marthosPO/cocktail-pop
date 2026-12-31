/* Original cocktail illustrations. Each call creates an independent SVG. */
(() => {
  'use strict';
  // Original transparent atlas. Bounds, central axis and contact point in pixels.
  const image = new Image();
  const frames = [
    [128,2,332,487,286,453], [597,2,290,493,768,462],
    [1028,34,388,457,1249,452], [105,512,355,494,286,968],
    [580,512,380,495,742,966], [1030,503,416,501,1257,971]
  ];
  globalThis.cellarArt = {image,frames};
  image.src='cellar.png';
  const ink = '#351843', pearl = '#fffefa', ice = '#c6ffff';
  const line = (c, w) => c ? ` stroke="${c}" stroke-width="${w}"` : '';
  const p = (d, c, s, w = 2) => `<path d="${d}" fill="${c}"${line(s,w)}/>`;
  const draw = (d, c, w) => p(d, 'none', c, w);
  const oval = (x, y, a, b, c, s, w = 2) =>
    `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${c}"${line(s,w)}/>`;
  const dot = (x,y,r,c,s,w) => oval(x,y,r,r,c,s,w);
  const at = (t, content, opacity = 1) =>
    `<g transform="${t}" opacity="${opacity}">${content}</g>`;
  const spark = (x,y,size,c = pearl) => at(`translate(${x} ${y}) scale(${size})`,
    p('M0-1 Q.09-.13 .78 0 Q.09.13 0 1 Q-.09.13-.78 0 Q-.09-.13 0-1Z',c));
  const bubble = (x,y,r) => at(`translate(${x} ${y}) scale(${r})`,
    dot(0,0,1,pearl) + dot(.23,.24,.65,ice),.82);
  const cube = (x,y,size,angle) => at(`translate(${x} ${y}) rotate(${angle}) scale(${size})`,
    '<rect x="-8" y="-8" width="16" height="16" rx="4" fill="#e7ffff" fill-opacity=".52" stroke="white" stroke-width="1.8"/>' +
    draw('M-5 0V-3Q-5-5-2-5H2',pearl,2.6),.75);
  const leaf = (x,y,angle,size) => at(`translate(${x} ${y}) rotate(${angle}) scale(${size})`,
    p('M0 0Q-15-12 2-28Q15-8 0 0Z','#38e694',ink,2.6) +
    p('M0 0Q-9-12 1-25L-1-8Q5-18 6-15Q7-7 0 0Z','#b4ff55') +
    draw('M0 0L1-15','#13936b',1.6));
  function citrus(x,y,r,lime = false) {
    const rind = lime ? '#60d900' : '#ff780b';
    const flesh = lime ? '#a7f42a' : '#ffac00';
    const core = lime ? '#f8ffc4' : '#fff6a5';
    return at(`translate(${x} ${y}) scale(${r / 20}) rotate(15)`,
      dot(0,0,20,rind,ink,2.8) + dot(0,0,17,core) +
      Array.from({length:8}, (_,i) => at(`rotate(${45 * i})`,
        p('M0-3L-4.9-13Q0-16 4.9-13Z', i % 2 ? flesh : rind))).join('') +
      draw('M-18 0Q-18-10-8-16',pearl,2.4));
  }
  const stem = (top,glass) =>
    p(`M45 ${top}H55V80C55 85 69 83 70 89C71 97 29 97 30 89C31 83 45 85 45 80Z`,glass,ink,3.4) +
    draw(`M48 ${top}V80C48 86 42 86 36 88`,pearl,2.8) +
    draw('M41 91Q51 93 64 90','#f9fcff',1.6);
  const rim = (x,y,rx,ry,color,s = pearl) =>
    oval(x,y,rx,ry,color,s,2.7) +
    oval(x-rx*.59,y-ry*.14,rx*.2,ry*.26,pearl) +
    oval(x+rx*.71,y+ry*.06,rx*.08,ry*.2,pearl);
  const straw = (d,c,marks) =>
    draw(d,ink,9) + draw(d,pearl,5) + draw(marks,c,5.1);

  const recipes = [
    // Cherry martini
    (g,glass) => {
      const pink = g('ff90aa ff3d85 f50f53 bb1147');
      return stem(66,glass) +
        p('M9 28C5 15 94 15 91 28L57 69Q50 76 43 69Z',glass,ink,3.6) +
        p('M13 29L46 66Q50 70 54 66L87 29Z',pink) +
        p('M34 42L50 66L84 30Z','#f40948') +
        p('M14 31L47 67L28 34Z','#ff94bb') +
        draw('M23 36L36 51',pearl,3.8) + draw('M40 56L42 58',pearl,3) +
        draw('M73 40L55 61','#ff8da0',2.5) +
        rim(50,27,39.5,6.4,'#ff7490') +
        draw('M43 46L68 22','#ffb379',2.6) +
        draw('M65 22Q65 9 79 5',ink,5) +
        draw('M65 22Q65 9 79 5','#ffee86',2.5) +
        leaf(69,11,-70,.7) +
        dot(64,23,11.5,'#e80941',ink,2.8) +
        dot(62,21,8.4,'#ff2c4e') +
        oval(60,19,4,2.6,pearl) +
        draw('M67 31Q72 29 73 23','#ff9c75',2.1) +
        bubble(47,37,2) + spark(79,55,8,'#ffcfdd') + spark(16,12,6);
    },
    // Blue lagoon
    (g,glass) => {
      const sea = g('65fffc 02dcff 1190ff 3344dc');
      return stem(70,glass) +
        straw('M56 33L72 7L88 12','#ff5093','M61 26L63 23M67 16L69 13M78 9L81 10') +
        p('M22 27C18 17 82 17 78 27C66 48 84 48 79 63C73 84 27 84 21 63C16 48 34 46 22 27Z',glass,ink,3.4) +
        p('M26 28H74C62 47 82 50 75 63C67 80 31 79 25 63C18 50 38 47 26 28Z',sea) +
        p('M36 39Q37 47 29 56C25 63 39 71 43 72Q24 70 24 59C24 52 33 46 30 36Z','#84fbff') +
        p('M70 36C66 52 89 64 57 73C78 59 60 53 70 36Z','#0f72f7') +
        rim(50,27,25.6,5.6,'#4bf6ff') +
        cube(44,31,.94,-15) + cube(61,34,.73,24) +
        bubble(52,49,2.7) + bubble(46,54,1.6) + bubble(59,62,2.3) +
        draw('M33 51Q25 60 33 64',pearl,4) +
        draw('M67 67Q74 62 71 56','#83eaff',2.4) +
        at('translate(26 13) rotate(-21)',
          draw('M0-8V25','#70405a',4.5) + draw('M0-8V25','#ffde78',2.4) +
          p('M-22 8Q-18-3 0-8Q18-3 22 8Q15 4 10 10Q0 5-10 10Q-15 4-22 8Z','#ff416b',ink,2.7) +
          p('M-9 8Q-6-4 0-7Q7-3 9 8Q1 4-9 8Z','#ffb931') +
          draw('M-14 1L-7-3','#ffecd8',2)) +
        spark(88,43,7,ice) + spark(14,71,5.4);
    },
    // Orange sunrise
    (g,glass) => {
      const honey = g('fffd83 ffcb11 ff9018 f74516');
      return stem(68,glass) +
        leaf(44,29,30,1) +
        citrus(29,24,20) +
        p('M10 37C7 23 93 23 90 37C88 61 70 76 50 76C30 76 12 60 10 37Z',glass,ink,3.5) +
        p('M14 37H86C82 61 66 72 50 72C32 72 18 60 14 37Z',honey) +
        p('M21 55Q47 68 82 51Q71 73 50 72Q32 72 21 55Z','#ff6811') +
        p('M37 68Q59 69 77 55Q61 76 37 68Z','#fa3c20') +
        rim(50,37,37.5,7.6,'#ffbc19') +
        cube(47,35,.94,-16) + cube(64,37,.83,24) +
        draw('M21 46Q24 54 30 58',pearl,4.8) +
        draw('M34 61L36 62',pearl,3.3) +
        draw('M68 60Q74 55 77 48','#ffeb80',3.3) +
        bubble(51,54,2.3) + bubble(56,49,1.6) +
        spark(76,16,8,'#fffbbe') + spark(18,70,5.7);
    },
    // Lime mojito
    (g,glass) => {
      const mint = g('f4ff79 bff81b 4de536 00b88b');
      return leaf(39,35,-51,1.22) + leaf(40,34,-8,1.15) +
        p('M17 30C15 18 85 18 83 30L76 85C74 96 26 96 24 85Z',glass,ink,3.4) +
        p('M21 31H79L72 82C70 90 31 90 28 82Z',mint) +
        p('M27 38L34 82Q40 85 44 84L37 37Z','#e1ff7c') +
        p('M66 35L61 85Q70 84 71 81L77 35Z','#46dc40') +
        rim(50,30,31.2,6.5,'#bbfc25') +
        cube(36,39,.93,-27) + cube(54,35,.85,13) +
        cube(45,59,1.05,18) + cube(61,72,.85,-14) +
        bubble(64,52,2.8) + bubble(61,58,1.6) + bubble(42,76,2.5) +
        draw('M27 41L29 60',pearl,3.8) + draw('M30 67L31 73',pearl,3.4) +
        draw('M72 47L69 71','#afff8c',2.5) +
        citrus(72,23,19,true) +
        spark(11,54,6,ice) + spark(85,72,6.7);
    },
    // Grape fizz
    (g,glass) => {
      const grape = g('fd92ff d24fff 9c39ff 561cbb');
      const berry = (x,y,r) => at(`translate(${x} ${y}) scale(${r})`,
        dot(0,0,1,'#6331b4',ink,.3) + dot(-.15,-.2,.73,'#a45eff') +
        oval(-.29,-.4,.35,.22,'#ffedff'));
      return stem(65,glass) +
        p('M23 24C25 13 75 13 77 24C94 57 78 73 50 73C22 73 6 57 23 24Z',glass,ink,3.5) +
        p('M24 32Q49 37 76 32C89 59 70 69 50 69C30 69 11 59 24 32Z',grape) +
        p('M21 50Q52 68 80 42Q80 68 50 69Q23 68 21 50Z','#7b23e2') +
        p('M29 53Q56 63 73 40Q65 59 38 61Z','#ab55fb') +
        oval(50,31,27,6,'#ee92ff','#fbd4ff',2.3) +
        rim(50,23,25.5,5,'#9668bd') +
        draw('M28 37Q23 48 28 54',pearl,4.5) +
        draw('M32 58L35 60',pearl,3.4) +
        draw('M71 56Q77 48 74 42','#f2b8ff',3) +
        bubble(48,42,2.6) + bubble(42,47,1.5) + bubble(56,57,2.5) +
        leaf(72,16,-66,.89) +
        draw('M70 17Q71 8 80 5',ink,4.6) + draw('M70 17Q71 8 80 5','#baff7d',2.4) +
        berry(72,31,7.6) + berry(62,21,8.7) + berry(79,20,8.7) +
        spark(16,14,6.6,'#ffd9ff') + spark(84,65,6);
    },
    // Coconut colada
    (g) => {
      const shell = g('ffbc6b da712c 873232 602441');
      return straw('M51 48L64 9L81 7','#ff5379','M55 36L56 33M59 25L60 22M62 15L63 12M72 8L75 8') +
        leaf(37,46,-51,1.35) + leaf(37,41,-12,1.48) + leaf(38,43,23,1.13) +
        p('M8 47C4 26 96 26 92 47C90 79 70 93 50 93C30 93 9 77 8 47Z',shell,ink,3.6) +
        draw('M18 57Q20 72 35 82M31 65Q34 79 44 85M44 67L49 83','#ffb45f',3.4) +
        draw('M79 62Q75 77 60 84M65 67L59 78','#661f3b',3.3) +
        oval(50,46,40,13,'#fff7c5',ink,2) +
        oval(50,45,34,9,'#ffbf56','#ffed95',2) +
        oval(50,48,30,6,'#fff099') +
        cube(37,44,.95,-14) + cube(55,44,.8,18) +
        p('M61 42L62 17Q78 16 90 30L70 47Z','#ffcb14',ink,2.8) +
        draw('M64 20Q76 20 87 31','#ffe880',4) +
        draw('M68 28L68 35M77 30L73 36','#ff8b21',2.7) +
        at('translate(76 52)',Array.from({length:5},(_,i) => at(`rotate(${72*i})`,
          p('M0 0C-22-15 8-25 2-3L0 0','#ff6086','#eb326b',1.7))).join('') +
          dot(0,0,5,'#ffdc40',pearl,1.8)) +
        spark(13,18,6.6) + spark(83,81,7,'#fff2bd');
    }
  ];

  let serial = 0;
  window.drinkSVG = function (type) {
    const prefix = 'mixglass-' + (++serial) + '-';
    const defs = [];
    function gradient(colors, across = false) {
      const id = prefix + defs.length;
      const stops = colors.split(' ').map((c,i,a) =>
        `<stop offset="${i/(a.length-1)}" stop-color="#${c}"/>`).join('');
      defs.push(`<linearGradient id="${id}" x2="${across ? 1 : 0}" y2="${across ? 0 : 1}">${stops}</linearGradient>`);
      return 'url(#' + id + ')';
    }
    const glass = gradient('aefaff ffffff 9cecff fbc8ff b296ee',true);
    const paint = Number.isInteger(type) && recipes[type] || recipes[0];
    const content = paint(gradient,glass);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true" focusable="false" stroke-linejoin="round" stroke-linecap="round"><defs>${defs.join('')}</defs>${content}</svg>`;
  };
})();
