/* Drawing or SMILES -> stereochemistry, charge and spin -> 3D -> input file.
   Same recipes and file layout as the m2i package (gaussian_opt_freq_def2svp, orca_opt_freq). */
import * as OCL from '../lib/openchemlib.js';
const $ = id => document.getElementById(id), { Molecule } = OCL;
await OCL.Resources.registerFromUrl(new URL('../lib/openchemlib-resources.json', import.meta.url).href);

const EXAMPLES = [['(S)-Ibuprofen', 'CC(C)Cc1ccc(cc1)[C@H](C)C(=O)O'], ['Alanine, zwitterion', 'C[C@H]([NH3+])C(=O)[O-]'], ['Stereocentre left open', 'CC(O)C=Cc1ccc(Cl)cc1'], ['Phenoxyl radical', '[O]c1ccccc1']];
let program = 'gaussian', job = null, timer = 0;
const viewer = $3Dmol.createViewer($('view'), { backgroundColor: '#F6F7FA' });
const editor = new OCL.CanvasEditor($('editor'), { initialMode: 'molecule' });

function stereo(mol) {
  mol.ensureHelperArrays(Molecule.cHelperCIP);
  const out = [], open = [];
  for (let a = 0; a < mol.getAtoms(); a++) {
    if (mol.isAtomStereoCenter(a)) {
      const p = mol.getAtomCIPParity(a), n = mol.getAtomLabel(a) + (a + 1);
      if (mol.getAtomParity(a) === Molecule.cAtomParityUnknown) open.push(n);
      else if (p === Molecule.cAtomCIPParityRorM) out.push(n + ' R'); else if (p === Molecule.cAtomCIPParitySorP) out.push(n + ' S');
    }
  }
  for (let b = 0; b < mol.getBonds(); b++) {
    const n = mol.getAtomLabel(mol.getBondAtom(0, b)) + (mol.getBondAtom(0, b) + 1) + '=' + mol.getAtomLabel(mol.getBondAtom(1, b)) + (mol.getBondAtom(1, b) + 1), q = mol.getBondParity(b), p = mol.getBondCIPParity(b);
    if (q === Molecule.cBondParityUnknown) open.push(n); else if (p === Molecule.cBondCIPParityEorP) out.push(n + ' E'); else if (p === Molecule.cBondCIPParityZorM) out.push(n + ' Z');
  }
  return { out, open };
}

function understand(source) {
  const mol = source.getCompactCopy(); mol.ensureHelperArrays(Molecule.cHelperCIP);
  if (!mol.getAllAtoms()) return null;
  if (mol.getFragments().length > 1) throw new Error('There is more than one molecule in the drawing. Keep one.');
  const st = stereo(mol), formula = mol.getMolecularFormula().formula; let charge = 0, radicals = 0;
  for (let a = 0; a < mol.getAllAtoms(); a++) { charge += mol.getAtomCharge(a); const r = mol.getAtomRadical(a); radicals += r === Molecule.cAtomRadicalStateD ? 1 : r ? 2 : 0; }
  const three = new OCL.ConformerGenerator(42).getOneConformerAsMolecule(mol.getCompactCopy());
  if (!three) throw new Error('No 3D geometry could be built for this structure.');
  let relaxed = true;
  try { relaxed = new OCL.ForceFieldMMFF94(three, 'MMFF94s').minimise({ maxIts: 2000 }) === 0; } catch { relaxed = false; }
  const el = [], xyz = []; let electrons = -charge; const c = [0, 0, 0], N = three.getAllAtoms();
  for (let a = 0; a < N; a++) { el.push(three.getAtomLabel(a)); xyz.push([three.getAtomX(a), three.getAtomY(a), three.getAtomZ(a)]); electrons += three.getAtomicNo(a); }
  xyz.forEach(p => p.forEach((v, i) => { c[i] += v / N; })); xyz.forEach(p => p.forEach((v, i) => { p[i] = v - c[i]; }));
  // The 3D geometry must keep the stereochemistry of the drawing.
  three.setFragment(false); const kept = stereo(three).out.join() === st.out.join() || st.open.length > 0;
  const mult = radicals ? radicals + 1 : electrons % 2 ? 2 : 1;
  return { mol, three, el, xyz, charge, mult, electrons, formula, st, relaxed, kept, name: formula };
}

function geometry(j) { return j.el.map((e, i) => ' ' + e.padEnd(3) + j.xyz[i].map(v => v.toFixed(8).padStart(16)).join('')).join('\n'); }
function render(j) {
  if (program === 'xyz') return j.el.length + '\n' + j.name + ' charge=' + j.charge + ' mult=' + j.mult + '\n' + geometry(j) + '\n';
  if (program === 'orca') return ['# ' + j.name, '! B3LYP def2-SVP D3BJ Opt Freq RIJCOSX def2/J TightSCF', '%pal nprocs 8 end', '%maxcore 768', '', '* xyz ' + j.charge + ' ' + j.mult, geometry(j), '*', ''].join('\n');
  return ['%chk=' + j.name + '.chk', '%mem=200MW', '%nprocshared=8', '#p opt=maxcycle=200 freq=noraman b3lyp/def2svp empiricaldispersion=gd3bj int=grid=ultrafine', '', j.name, '', j.charge + ' ' + j.mult, geometry(j), '', ''].join('\n');
}

function paint() {
  const facts = [], warn = [];
  viewer.removeAllModels();
  if (job) {
    viewer.addModel(job.three.toMolfile(), 'sdf', { keepH: true }); viewer.setStyle({}, { stick: { radius: .13 }, sphere: { scale: .24 } }); viewer.zoomTo(); viewer.zoom(.8);
    facts.push(['Formula', job.formula], ['Charge', String(job.charge)], ['Multiplicity', String(job.mult)], ['Stereochemistry', job.st.out.join(', ') || (job.st.open.length ? 'not defined' : 'none')]);
    if (job.st.open.length) warn.push('Not defined in the drawing: ' + job.st.open.join(', ') + '. The geometry below picked one form. Draw a wedge or a clear double bond to choose it.');
    if (!job.kept) warn.push('The 3D geometry does not keep the drawn stereochemistry. Do not use this file.');
    if (job.mult > 1) warn.push('Open shell: the calculation needs an unrestricted reference.');
    if (!job.relaxed) warn.push('The geometry could not be fully relaxed with MMFF94. Check it before running.');
  }
  viewer.render();
  $('facts').replaceChildren(...facts.flatMap(([a, b]) => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = a; d.textContent = b; return [t, d]; }));
  $('warn').replaceChildren(...warn.map(w => { const l = document.createElement('li'); l.textContent = w; return l; }));
  $('out').textContent = job ? render(job) : 'Draw a molecule to see its input here.';
  $('copy').disabled = $('save').disabled = !job || !job.kept;
}
function update() {
  $('err').textContent = ''; job = null;
  try { job = understand(editor.getMolecule()); } catch (e) { $('err').textContent = e.message; }
  paint();
}
function use(smiles) {
  let mol; try { mol = Molecule.fromSmiles(smiles); if (!mol.getAllAtoms()) throw 0; } catch { $('err').textContent = 'That SMILES could not be read.'; return; }
  editor.setMolecule(mol); $('smiles').value = smiles; clearTimeout(timer); update();
}

EXAMPLES.forEach(([n, s]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.addEventListener('click', () => use(s)); $('examples').append(b); });
editor.setOnChangeListener(e => { if (e.type === 'molecule' && e.isUserEvent) { clearTimeout(timer); timer = setTimeout(() => { update(); $('smiles').value = job ? job.mol.toIsomericSmiles() : ''; }, 500); } });
$('smform').addEventListener('submit', e => { e.preventDefault(); use($('smiles').value.trim()); });
document.querySelectorAll('[data-p]').forEach(b => b.addEventListener('click', () => { program = b.dataset.p; document.querySelectorAll('[data-p]').forEach(o => o.setAttribute('aria-pressed', o === b)); paint(); }));
$('copy').addEventListener('click', async () => { try { await navigator.clipboard.writeText($('out').textContent); $('copy').textContent = 'Copied'; } catch { $('copy').textContent = 'Select the text to copy it'; } setTimeout(() => { $('copy').textContent = 'Copy'; }, 1600); });
$('save').addEventListener('click', () => { const a = document.createElement('a'), u = URL.createObjectURL(new Blob([$('out').textContent], { type: 'text/plain' })); a.href = u; a.download = job.name + { gaussian: '.gjf', orca: '.inp', xyz: '.xyz' }[program]; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000); });
new ResizeObserver(() => { viewer.resize(); viewer.zoomTo(); viewer.zoom(.8); viewer.render(); }).observe($('view'));
use(EXAMPLES[0][1]);
