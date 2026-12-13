#!/usr/bin/env node
// Read-only static QA for Phase 3 reload assets, German animation code and local license evidence.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = p => fs.readFileSync(path.join(projectRoot, p), 'utf8');
const assert = (ok, message) => { if (!ok) throw new Error(message); };
const rel = p => path.relative(projectRoot, p).split(path.sep).join('/');

function walk(dir) {
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walk(p)); else out.push(p);
  }
  return out;
}
function gltfNames(filePath) {
  const bytes = fs.readFileSync(filePath);
  let json;
  if (path.extname(filePath).toLowerCase() === '.glb') {
    if (bytes.toString('ascii', 0, 4) !== 'glTF' || bytes.readUInt32LE(4) !== 2 || bytes.readUInt32LE(8) !== bytes.length) return [];
    let offset = 12;
    while (offset + 8 <= bytes.length) {
      const length = bytes.readUInt32LE(offset), type = bytes.readUInt32LE(offset + 4); offset += 8;
      if (offset + length > bytes.length) return [];
      if (type === 0x4e4f534a) { json = JSON.parse(bytes.subarray(offset, offset + length).toString('utf8').replace(/\0+$/g, '').trim()); break; }
      offset += length;
    }
  } else json = JSON.parse(bytes.toString('utf8'));
  return [...(json.nodes || []).map(n => n.name), ...(json.meshes || []).map(m => m.name)].filter(Boolean);
}

function main() {
  const firePath = 'scripts/testing/phase3_german_firing_animation.gd';
  const reloadPath = 'scripts/testing/phase3_german_reload_animation.gd';
  const gripPath = 'scripts/testing/phase3_german_rifle_grip.gd';
  const fire = read(firePath), reload = read(reloadPath), grip = read(gripPath);
  const packLicensePath = 'assets/library/weapons/soviet/ww2_weapons_pack/license.txt';
  const packLicense = read(packLicensePath);
  const fbx = 'assets/library/incoming_downloads/german_soldie/LowpolySoldier/LowpolySoldier.fbx';
  const mosin = 'assets/library/incoming_downloads/mosin_nagant/mosin_nagant_lowpoly.glb';
  const audioFire = 'assets/library/audio/weapons/soviet/mosin_fire.wav';
  const audioReload = 'assets/library/audio/weapons/soviet/mosin_reload.wav';
  const geometryFiles = walk(path.join(projectRoot, 'assets'))
    .filter(p => ['.glb', '.gltf', '.fbx', '.obj', '.blend', '.dae', '.tscn'].includes(path.extname(p).toLowerCase()));
  const namePattern = /(?:ammo|bullet|cartridge|stripper|round|clip)/i;
  const namedGeometry = geometryFiles.filter(p => namePattern.test(path.basename(p))).map(rel);
  const gltfNodeCandidates = geometryFiles.filter(p => ['.glb', '.gltf'].includes(path.extname(p).toLowerCase()))
    .flatMap(p => gltfNames(p).filter(name => namePattern.test(name)).map(name => ({ file: rel(p), name })))
    .filter((item, index, all) => all.findIndex(x => x.file === item.file && x.name === item.name) === index);
  const mosinSpecificCandidates = gltfNodeCandidates.filter(x => /mosin|7[._ -]?62(?:x|[._ -])?54r?/i.test(x.name));
  const unrelatedAmmunitionNodes = gltfNodeCandidates.filter(x => !mosinSpecificCandidates.includes(x));

  assert(/var firing_duration\s*:=\s*0\.26/.test(fire), 'German fire duration declaration changed');
  assert(/_test_repeated_firing_drift\(10\)/.test(fire), 'Expected static ten-cycle firing QA call missing');
  assert(/var reload_duration\s*:=\s*2\.40/.test(reload), 'German reload duration declaration changed');
  assert(/_test_repeated_reload_drift\(5\)/.test(reload), 'Expected static five-cycle reload QA call missing');
  assert(/for cycle in range\(3\)/.test(reload), 'Expected three-cycle reload capture loop missing');
  assert(/BoneAttachment3D/.test(grip) && /_solve_two_bone/.test(grip), 'Expected static weapon attachment/arm IK code missing');
  assert(fs.existsSync(path.join(projectRoot, fbx)) && fs.existsSync(path.join(projectRoot, mosin)), 'Expected incoming model file missing');
  assert(!fs.existsSync(path.join(projectRoot, 'assets/library/incoming_downloads/german_soldie/LowpolySoldier/license.txt')), 'Unexpected adjacent incoming soldier license appeared; review provenance');
  assert(!fs.existsSync(path.join(projectRoot, 'assets/library/incoming_downloads/mosin_nagant/license.txt')), 'Unexpected adjacent Mosin license appeared; review provenance');
  assert(/J\.AkioHonda/.test(packLicense) && /CC-BY-4\.0/.test(packLicense) && /WW2 Low Poly Weapons Pack/.test(packLicense), 'PPSH/StG local pack license evidence mismatch');
  assert(namedGeometry.length === 0 && mosinSpecificCandidates.length === 0, `Unexpected Mosin-specific clip/cartridge geometry candidates found: ${JSON.stringify({ files: namedGeometry, nodes: mosinSpecificCandidates })}`);

  console.log(JSON.stringify({
    staticOnly: true,
    germanAnimationCode: {
      firingDurationSeconds: 0.26,
      firingDriftCycleCountConfigured: 10,
      reloadDurationSeconds: 2.4,
      reloadDriftCycleCountConfigured: 5,
      reloadCaptureCycleCountConfigured: 3,
      gripUsesBoneAttachmentAndTwoBoneSolver: true,
      fireAudioExists: fs.existsSync(path.join(projectRoot, audioFire)),
      reloadAudioExists: fs.existsSync(path.join(projectRoot, audioReload)),
    },
    mosinReloadGeometry: { mosinSpecificFilenameCandidates: namedGeometry, mosinSpecificNodeCandidates: mosinSpecificCandidates,
      unrelatedAmmunitionNodes, mosinClipOrCompleteCartridgeFound: namedGeometry.length > 0 || mosinSpecificCandidates.length > 0 },
    licenseEvidence: { path: packLicensePath, creator: 'J.AkioHonda', license: 'CC-BY-4.0', localProof: true,
      incomingGermanSoldierAdjacentLicense: false, incomingMosinAdjacentLicense: false },
    runtimeOrVisualResults: 'not run',
  }, null, 2));
}

try { main(); }
catch (e) { console.error(`PHASE3_STATIC_QA_FAILED: ${e.stack || e}`); process.exitCode = 1; }
