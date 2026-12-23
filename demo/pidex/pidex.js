/* Penetration Index of two atoms, from their distance and tabulated radii:
   PI = 100 (vA + vB - d) / (vA + vB - rA - rB)   (Echeverría and Álvarez, Chem. Sci. 2023) */
(function () {
  const $ = id => document.getElementById(id), NS = 'http://www.w3.org/2000/svg';
  const COLOURS = { H: '#C9CEDA', C: '#5B6275', N: '#3F66E0', O: '#E0316F', F: '#2FA36B', Cl: '#2FA36B', Br: '#A95500', I: '#8E3FBF', S: '#E0A21B', P: '#E8801F' };
  let example = null, frames = [], atoms = [], picked = [];
  const viewer = $3Dmol.createViewer($('view'), { backgroundColor: '#F6F7FA' });

  function index(a, b, d) { const A = RADII[a], B = RADII[b]; return 100 * (A[1] + B[1] - d) / (A[1] + B[1] - A[0] - B[0]); }
  function distance(i, j) { const a = atoms[i], b = atoms[j]; return Math.hypot(a[1] - b[1], a[2] - b[2], a[3] - b[3]); }

  function circle(x, r, fill, dashed) {
    const c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', x); c.setAttribute('cy', 105); c.setAttribute('r', r);
    if (dashed) { c.setAttribute('fill', 'none'); c.setAttribute('stroke', fill); c.setAttribute('stroke-width', 2.5); c.setAttribute('stroke-dasharray', '7 7'); } else c.setAttribute('fill', fill);
    $('spheres').append(c);
  }
  function show(a, b, d, title) {
    const pi = index(a, b, d), k = Math.min(36, 440 / (d + RADII[a][1] + RADII[b][1])), left = 230 - (d + RADII[b][1] - RADII[a][1]) * k / 2;
    $('pair').textContent = title || a + ' … ' + b; $('pi').textContent = pi.toFixed(0) + ' %';
    $('mark').style.left = Math.max(0, Math.min(100, pi)) + '%'; $('dist').textContent = d.toFixed(2) + ' Å apart' + (pi < 0 ? ': not touching yet' : pi > 100 ? ': shorter than a typical single bond' : '');
    $('spheres').replaceChildren();
    [[a, left], [b, left + d * k]].forEach(([e, x]) => { circle(x, RADII[e][0] * k, COLOURS[e] || '#8D93A6'); circle(x, RADII[e][1] * k, COLOURS[e] || '#8D93A6', true); });
    [[a, left], [b, left + d * k]].forEach(([e, x]) => { const t = document.createElementNS(NS, 'text'); t.setAttribute('x', x); t.setAttribute('y', 112); t.textContent = e; $('spheres').append(t); });
    $('ea').value = a; $('eb').value = b; $('d').value = d; $('dout').textContent = d.toFixed(2) + ' Å';
  }
  function measure() {
    const [i, j] = picked, name = n => atoms[n][0] + (n + 1);
    show(atoms[i][0], atoms[j][0], distance(i, j), name(i) + ' … ' + name(j));
  }
  function draw(fit) {
    viewer.removeAllModels(); viewer.removeAllShapes(); viewer.removeAllLabels();
    const model = viewer.addModel(), bonded = (i, j) => { const pi = index(atoms[i][0], atoms[j][0], distance(i, j)); return pi > 80 && !(atoms[i][0] === 'H' && atoms[j][0] === 'H'); };
    model.addAtoms(atoms.map((a, i) => { const bonds = atoms.length > 1500 ? [] : atoms.map((_, j) => j).filter(j => j !== i && bonded(i, j)); return { elem: a[0], x: a[1], y: a[2], z: a[3], index: i, serial: i, bonds, bondOrder: bonds.map(() => 1), properties: {} }; }));
    atoms.forEach((a, i) => viewer.setStyle({ serial: i }, { stick: { radius: .11, color: '#8D93A6' }, sphere: { scale: a[0] === 'H' ? .26 : .3, color: COLOURS[a[0]] || '#8D93A6' } }));
    viewer.setClickable({}, true, atom => { if (picked.length !== 1) picked = [atom.serial]; else if (picked[0] !== atom.serial) picked.push(atom.serial); if (picked.length === 2) measure(); else { $('pair').textContent = atoms[picked[0]][0] + (picked[0] + 1) + ' selected: now click another atom'; } draw(false); });
    picked.forEach(i => viewer.addSphere({ center: { x: atoms[i][1], y: atoms[i][2], z: atoms[i][3] }, radius: .62, color: '#C3135A', opacity: .28 }));
    if (picked.length === 2) { const [a, b] = picked.map(i => atoms[i]); viewer.addCylinder({ start: { x: a[1], y: a[2], z: a[3] }, end: { x: b[1], y: b[2], z: b[3] }, radius: .05, color: '#C3135A', dashed: true }); }
    if (fit) { viewer.setView([0, 0, 0, 0, 0, 0, 0, 1]); viewer.rotate(90, 'y'); viewer.rotate(18, 'x'); viewer.zoomTo(); viewer.zoom(.85); }
    viewer.render();
  }
  function table() {
    const rows = [], N = atoms.length;
    if (N <= 1500) for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) { const d = distance(i, j); if (d < 4.5 && !(atoms[i][0] === 'H' && atoms[j][0] === 'H')) { const pi = index(atoms[i][0], atoms[j][0], d); if (pi > 0) rows.push([i, j, d, pi]); } }
    rows.sort((a, b) => b[3] - a[3]);
    $('rows').replaceChildren(...rows.slice(0, 14).map(([i, j, d, pi]) => {
      const tr = document.createElement('tr'), b = document.createElement('button'); b.type = 'button'; b.textContent = atoms[i][0] + (i + 1) + '–' + atoms[j][0] + (j + 1);
      [b, d.toFixed(2), pi.toFixed(0)].forEach(c => { const td = document.createElement('td'); td.append(c); tr.append(td); });
      tr.addEventListener('click', () => { picked = [i, j]; measure(); draw(false); }); return tr;
    }));
  }
  function load(e) {
    example = e; frames = e.frames; atoms = frames[0]; picked = e.pair ? e.pair.slice() : []; $('err').textContent = '';
    $('path').hidden = frames.length < 2; $('step').max = frames.length - 1; $('step').value = 0; $('note').textContent = e.note;
    document.querySelectorAll('#examples button').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === e.id));
    if (picked.length === 2) measure(); else { $('pair').textContent = 'Click two atoms'; $('pi').textContent = '–'; $('dist').textContent = ''; $('spheres').replaceChildren(); }
    table(); draw(true);
  }
  function parse(text, name) {
    const fix = s => { s = s.replace(/[^A-Za-z]/g, ''); return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase(); }, lines = text.split(/\r?\n/); let out;
    if (/\.pdb$/i.test(name)) {
      out = [];
      for (const l of lines) { if (l.startsWith('ENDMDL')) break; if (/^(ATOM|HETATM)/.test(l)) out.push([fix(l.slice(76, 78)) || fix(l.slice(12, 14)), +l.slice(30, 38), +l.slice(38, 46), +l.slice(46, 54)]); }
    } else out = lines.slice(2, 2 + parseInt(lines[0], 10)).map(l => l.trim().split(/\s+/)).map(p => [fix(p[0]), +p[1], +p[2], +p[3]]);
    if (!out.length || out.some(a => a.slice(1).some(x => !isFinite(x)))) throw new Error('That file could not be read as .xyz or .pdb.');
    const unknown = out.find(a => !RADII[a[0]]); if (unknown) throw new Error('No radii for element "' + unknown[0] + '".');
    if (out.length > 1500) throw new Error('This page takes up to 1,500 atoms; that file has ' + out.length.toLocaleString('en') + '. The full package has no such limit.');
    return out;
  }

  EXAMPLES.forEach(e => { const b = document.createElement('button'); b.type = 'button'; b.dataset.id = e.id; b.textContent = e.name; b.addEventListener('click', () => load(e)); $('examples').append(b); });
  Object.keys(RADII).forEach(k => { $('ea').add(new Option(k, k)); $('eb').add(new Option(k, k)); });
  function manual() { picked = []; draw(false); show($('ea').value, $('eb').value, +$('d').value); }
  ['ea', 'eb', 'd'].forEach(id => $(id).addEventListener('input', manual));
  $('step').addEventListener('input', () => { atoms = frames[+$('step').value]; if (picked.length === 2) measure(); table(); draw(false); });
  $('file').addEventListener('change', async ev => {
    const f = ev.target.files[0]; if (!f) return;
    try { load({ id: 'own', note: f.name, pair: null, frames: [parse(await f.text(), f.name)] }); } catch (e) { $('err').textContent = e.message; }
    ev.target.value = '';
  });
  load(EXAMPLES[0]);
  new ResizeObserver(() => { viewer.resize(); viewer.render(); }).observe($('view'));
})();
