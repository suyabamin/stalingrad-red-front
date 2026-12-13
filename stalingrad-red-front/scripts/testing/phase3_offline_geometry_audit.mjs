#!/usr/bin/env node
// Offline, read-only source geometry inspection for Phase 3 Recovery.
// Optional outputs are written only to new audit/derived paths; original assets are never rewritten.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptDir, '../..');
const writeMode = process.argv.includes('--write');
const verifyMode = process.argv.includes('--verify');
const tolScales = [1e6, 1e5, 1e4];

const rel = p => path.relative(projectRoot, p).split(path.sep).join('/');
const mosinPath = path.join(projectRoot, 'assets/library/incoming_downloads/mosin_nagant/mosin_nagant_lowpoly.glb');
const ppshGltfPath = path.join(projectRoot, 'assets/library/weapons/soviet/ww2_weapons_pack/scene.gltf');
const ppshLicensePath = path.join(path.dirname(ppshGltfPath), 'license.txt');
const existingMosinSplit = path.join(projectRoot, 'assets/library/derived/mosin_nagant/mosin_bolt_geometry_split.tscn');
const derivedDir = path.join(projectRoot, 'assets/library/derived/ppsh_41');
const derivedPpshPath = path.join(derivedDir, 'ppsh_41_validation.gltf');
const prototypePpshPath = path.join(derivedDir, 'ppsh_41_prototype.gltf');
const auditDir = path.join(projectRoot, 'docs/phase3_offline_geometry_audit');
const jsonOut = path.join(auditDir, 'geometry_audit.json');
const csvOut = path.join(auditDir, 'mosin_component_inventory.csv');
const reportOut = path.join(auditDir, 'PHASE_3_OFFLINE_GEOMETRY_AUDIT.md');

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function sha256(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function readDocument(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.glb') {
    const bytes = fs.readFileSync(filePath);
    assert(bytes.toString('ascii', 0, 4) === 'glTF', `Invalid GLB magic: ${rel(filePath)}`);
    assert(bytes.readUInt32LE(4) === 2, `Unsupported GLB version: ${rel(filePath)}`);
    assert(bytes.readUInt32LE(8) === bytes.length, `GLB declared length mismatch: ${rel(filePath)}`);
    let offset = 12;
    let json = null;
    const binaryChunks = [];
    while (offset < bytes.length) {
      assert(offset + 8 <= bytes.length, `Truncated GLB chunk header: ${rel(filePath)}`);
      const length = bytes.readUInt32LE(offset);
      const type = bytes.readUInt32LE(offset + 4);
      offset += 8;
      assert(offset + length <= bytes.length, `Truncated GLB chunk: ${rel(filePath)}`);
      const chunk = bytes.subarray(offset, offset + length);
      if (type === 0x4e4f534a) json = JSON.parse(chunk.toString('utf8').replace(/\0+$/g, '').trim());
      if (type === 0x004e4942) binaryChunks.push(chunk);
      offset += length;
    }
    assert(json, `Missing JSON chunk: ${rel(filePath)}`);
    const buffers = (json.buffers || []).map((b, i) => {
      if (b.uri) {
        const uriPath = decodeURIComponent(b.uri.split('?')[0]);
        return fs.readFileSync(path.resolve(path.dirname(filePath), uriPath));
      }
      assert(i === 0 && binaryChunks.length > 0, `Missing embedded binary buffer: ${rel(filePath)}`);
      return binaryChunks[0];
    });
    return { json, buffers, sourcePath: filePath };
  }
  const json = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  const buffers = (json.buffers || []).map(b => {
    assert(b.uri, `External glTF buffer URI required in ${rel(filePath)}`);
    return fs.readFileSync(path.resolve(path.dirname(filePath), decodeURIComponent(b.uri.split('?')[0])));
  });
  return { json, buffers, sourcePath: filePath };
}

const componentInfo = {
  5120: { bytes: 1, read: (b, o) => b.readInt8(o) },
  5121: { bytes: 1, read: (b, o) => b.readUInt8(o) },
  5122: { bytes: 2, read: (b, o) => b.readInt16LE(o) },
  5123: { bytes: 2, read: (b, o) => b.readUInt16LE(o) },
  5125: { bytes: 4, read: (b, o) => b.readUInt32LE(o) },
  5126: { bytes: 4, read: (b, o) => b.readFloatLE(o) },
};
const typeCount = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };

function accessorValues(doc, accessorIndex) {
  const { json, buffers } = doc;
  const a = json.accessors[accessorIndex];
  assert(a, `Invalid accessor ${accessorIndex}`);
  assert(!a.sparse, `Sparse accessor ${accessorIndex} requires sparse decoder`);
  const info = componentInfo[a.componentType];
  assert(info, `Unsupported component type ${a.componentType}`);
  const width = typeCount[a.type];
  assert(width, `Unsupported accessor type ${a.type}`);
  const view = json.bufferViews[a.bufferView];
  assert(view, `Invalid buffer view for accessor ${accessorIndex}`);
  const buffer = buffers[view.buffer || 0];
  const elementSize = info.bytes * width;
  const stride = view.byteStride || elementSize;
  const base = (view.byteOffset || 0) + (a.byteOffset || 0);
  assert(base + Math.max(0, a.count - 1) * stride + elementSize <= buffer.length, `Accessor ${accessorIndex} exceeds buffer bounds`);
  const rows = new Array(a.count);
  for (let i = 0; i < a.count; i++) {
    const row = new Array(width);
    const off = base + i * stride;
    for (let j = 0; j < width; j++) row[j] = info.read(buffer, off + j * info.bytes);
    rows[i] = width === 1 ? row[0] : row;
  }
  return rows;
}

function identity() { return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; }
function mul(a, b) {
  const out = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
    for (let k = 0; k < 4; k++) out[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return out;
}
function nodeMatrix(n) {
  if (n.matrix) return n.matrix.slice();
  const [x, y, z, w] = n.rotation || [0, 0, 0, 1];
  const sx = n.scale?.[0] ?? 1, sy = n.scale?.[1] ?? 1, sz = n.scale?.[2] ?? 1;
  const tx = n.translation?.[0] ?? 0, ty = n.translation?.[1] ?? 0, tz = n.translation?.[2] ?? 0;
  const x2 = x + x, y2 = y + y, z2 = z + z;
  const xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2;
  const wx = w * x2, wy = w * y2, wz = w * z2;
  return [
    (1 - (yy + zz)) * sx, (xy + wz) * sx, (xz - wy) * sx, 0,
    (xy - wz) * sy, (1 - (xx + zz)) * sy, (yz + wx) * sy, 0,
    (xz + wy) * sz, (yz - wx) * sz, (1 - (xx + yy)) * sz, 0,
    tx, ty, tz, 1,
  ];
}
function transformPoint(m, p) {
  return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12],
    m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
    m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
}
function inverseAffine(m) {
  const a = m[0], b = m[4], c = m[8], d = m[1], e = m[5], f = m[9], g = m[2], h = m[6], i = m[10];
  const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  assert(Math.abs(det) > 1e-15, 'Singular transform');
  const r = 1 / det;
  const A = (e * i - f * h) * r, B = (c * h - b * i) * r, C = (b * f - c * e) * r;
  const D = (f * g - d * i) * r, E = (a * i - c * g) * r, F = (c * d - a * f) * r;
  const G = (d * h - e * g) * r, H = (b * g - a * h) * r, I = (a * e - b * d) * r;
  const tx = m[12], ty = m[13], tz = m[14];
  return [A, D, G, 0, B, E, H, 0, C, F, I, 0, -(A * tx + B * ty + C * tz), -(D * tx + E * ty + F * tz), -(G * tx + H * ty + I * tz), 1];
}
function parentMap(json) {
  const p = new Map();
  (json.nodes || []).forEach((n, i) => (n.children || []).forEach(c => p.set(c, i)));
  return p;
}
function worldMatrix(json, nodeIndex, parents = parentMap(json)) {
  const chain = [];
  let i = nodeIndex;
  while (i !== undefined) { chain.unshift(i); i = parents.get(i); }
  let m = identity();
  for (const n of chain) m = mul(m, nodeMatrix(json.nodes[n]));
  return m;
}
function aabb(points) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const p of points) for (let j = 0; j < 3; j++) { min[j] = Math.min(min[j], p[j]); max[j] = Math.max(max[j], p[j]); }
  return { min, max, dimensions: max.map((v, i) => v - min[i]), center: max.map((v, i) => (v + min[i]) / 2) };
}
function aabbGap(a, b) {
  const g = a.min.map((v, i) => Math.max(0, b.min[i] - a.max[i], a.min[i] - b.max[i]));
  return { axisGap: g, euclidean: Math.hypot(...g) };
}
function minVertexPair(a, b) {
  let d2 = Infinity, pa = null, pb = null;
  for (const x of a) for (const y of b) {
    const dx = x[0] - y[0], dy = x[1] - y[1], dz = x[2] - y[2], q = dx * dx + dy * dy + dz * dz;
    if (q < d2) { d2 = q; pa = x; pb = y; }
  }
  return { distance: Math.sqrt(d2), pointA: pa, pointB: pb };
}
function materialName(json, meshPrimitive) {
  return meshPrimitive.material === undefined ? null : (json.materials?.[meshPrimitive.material]?.name || `material_${meshPrimitive.material}`);
}
function meshPrimitiveRecords(doc, meshIndex, matrix = identity()) {
  const mesh = doc.json.meshes[meshIndex];
  const out = [];
  (mesh.primitives || []).forEach((pr, primitiveIndex) => {
    const positions = accessorValues(doc, pr.attributes.POSITION).map(p => transformPoint(matrix, p));
    const indices = pr.indices === undefined ? positions.map((_, i) => i) : accessorValues(doc, pr.indices);
    assert(indices.length % 3 === 0, `Non-triangle index count for ${mesh.name || meshIndex}`);
    out.push({ meshIndex, primitiveIndex, meshName: mesh.name || `mesh_${meshIndex}`, triangleCount: indices.length / 3,
      indices, positions, localAccessor: pr.attributes.POSITION, uvAccessor: pr.attributes.TEXCOORD_0,
      normalAccessor: pr.attributes.NORMAL, materialIndex: pr.material, material: materialName(doc.json, pr) });
  });
  return out;
}

function buildUnionFind(n) {
  const parent = new Int32Array(n), size = new Uint8Array(n);
  for (let i = 0; i < n; i++) { parent[i] = i; size[i] = 1; }
  function find(x) { let r = x; while (parent[r] !== r) r = parent[r]; while (parent[x] !== x) { const n = parent[x]; parent[x] = r; x = n; } return r; }
  function union(a, b) { let ra = find(a), rb = find(b); if (ra === rb) return; if (size[ra] < size[rb]) [ra, rb] = [rb, ra]; parent[rb] = ra; size[ra] += size[rb]; }
  return { find, union };
}
function connectedComponents(positions, indices, weldScale) {
  const uf = buildUnionFind(positions.length), owner = new Map();
  for (let i = 0; i < positions.length; i++) {
    const p = positions[i], key = `${Math.round(p[0] * weldScale)},${Math.round(p[1] * weldScale)},${Math.round(p[2] * weldScale)}`;
    if (owner.has(key)) uf.union(i, owner.get(key)); else owner.set(key, i);
  }
  for (let i = 0; i < indices.length; i += 3) { uf.union(indices[i], indices[i + 1]); uf.union(indices[i + 1], indices[i + 2]); }
  const map = new Map();
  for (let t = 0; t < indices.length; t += 3) {
    const root = uf.find(indices[t]);
    if (!map.has(root)) map.set(root, { triangleIndices: [], vertexSet: new Set() });
    const c = map.get(root);
    c.triangleIndices.push(t, t + 1, t + 2);
    c.vertexSet.add(indices[t]); c.vertexSet.add(indices[t + 1]); c.vertexSet.add(indices[t + 2]);
  }
  const list = [...map.values()].map(c => {
    const vertices = [...c.vertexSet];
    const pts = vertices.map(i => positions[i]);
    const box = aabb(pts);
    const center = [0, 0, 0];
    for (const p of pts) for (let k = 0; k < 3; k++) center[k] += p[k] / pts.length;
    return { triangles: c.triangleIndices.length / 3, vertexCount: vertices.length, vertices, triangleIndices: c.triangleIndices, bounds: box, centroid: center };
  }).sort((a, b) => b.triangles - a.triangles || a.centroid[2] - b.centroid[2]);
  list.forEach((c, i) => c.id = i + 1);
  return list;
}
function componentPair(a, b, positions) {
  const pa = a.vertices.map(i => positions[i]), pb = b.vertices.map(i => positions[i]);
  return { idA: a.id, idB: b.id, aabbGap: aabbGap(a.bounds, b.bounds), nearestVertexPair: minVertexPair(pa, pb) };
}
const vsub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const vadd = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const vscale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const vdot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const vcross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const vdist2 = (a, b) => vdot(vsub(a, b), vsub(a, b));
function pointTriangleClosest(p, a, b, c) {
  const ab = vsub(b, a), ac = vsub(c, a), ap = vsub(p, a), d1 = vdot(ab, ap), d2 = vdot(ac, ap);
  if (d1 <= 0 && d2 <= 0) return a;
  const bp = vsub(p, b), d3 = vdot(ab, bp), d4 = vdot(ac, bp);
  if (d3 >= 0 && d4 <= d3) return b;
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) return vadd(a, vscale(ab, d1 / (d1 - d3)));
  const cp = vsub(p, c), d5 = vdot(ab, cp), d6 = vdot(ac, cp);
  if (d6 >= 0 && d5 <= d6) return c;
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) return vadd(a, vscale(ac, d2 / (d2 - d6)));
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return vadd(b, vscale(vsub(c, b), (d4 - d3) / ((d4 - d3) + (d5 - d6))));
  const denom = 1 / (va + vb + vc), v = vb * denom, w = vc * denom;
  return vadd(a, vadd(vscale(ab, v), vscale(ac, w)));
}
function segmentSegmentClosest(p1, q1, p2, q2) {
  const d1 = vsub(q1, p1), d2 = vsub(q2, p2), r = vsub(p1, p2), a = vdot(d1, d1), e = vdot(d2, d2), f = vdot(d2, r);
  let s = 0, t = 0;
  if (a <= 1e-20 && e <= 1e-20) return [p1, p2];
  if (a <= 1e-20) t = Math.max(0, Math.min(1, f / e));
  else {
    const c = vdot(d1, r);
    if (e <= 1e-20) s = Math.max(0, Math.min(1, -c / a));
    else {
      const b = vdot(d1, d2), denom = a * e - b * b;
      if (Math.abs(denom) > 1e-20) s = Math.max(0, Math.min(1, (b * f - c * e) / denom));
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = Math.max(0, Math.min(1, -c / a)); }
      else if (t > 1) { t = 1; s = Math.max(0, Math.min(1, (b - c) / a)); }
    }
  }
  return [vadd(p1, vscale(d1, s)), vadd(p2, vscale(d2, t))];
}
function segmentTriangleIntersection(p, q, a, b, c) {
  const direction = vsub(q, p), edge1 = vsub(b, a), edge2 = vsub(c, a), h = vcross(direction, edge2), det = vdot(edge1, h);
  if (Math.abs(det) < 1e-12) return null;
  const inv = 1 / det, s = vsub(p, a), u = inv * vdot(s, h);
  if (u < -1e-10 || u > 1 + 1e-10) return null;
  const qq = vcross(s, edge1), v = inv * vdot(direction, qq);
  if (v < -1e-10 || u + v > 1 + 1e-10) return null;
  const t = inv * vdot(edge2, qq);
  return t >= -1e-10 && t <= 1 + 1e-10 ? vadd(p, vscale(direction, Math.max(0, Math.min(1, t)))) : null;
}
function triangleRecords(component, positions, indices) {
  const out = [];
  for (let i = 0; i < component.triangleIndices.length; i += 3) {
    const a = positions[indices[component.triangleIndices[i]]], b = positions[indices[component.triangleIndices[i + 1]]], c = positions[indices[component.triangleIndices[i + 2]]];
    const normal0 = vcross(vsub(b, a), vsub(c, a)), nlen = Math.hypot(...normal0);
    out.push({ points: [a, b, c], bounds: aabb([a, b, c]), normal: nlen > 1e-15 ? vscale(normal0, 1 / nlen) : [0, 0, 0] });
  }
  return out;
}
function triangleSurfacePair(aComp, bComp, positions, indices) {
  const as = triangleRecords(aComp, positions, indices), bs = triangleRecords(bComp, positions, indices);
  let best2 = Infinity, closestA = null, closestB = null, triA = null, triB = null;
  const set = (pa, pb, ta, tb) => { const d2 = vdist2(pa, pb); if (d2 < best2) { best2 = d2; closestA = pa; closestB = pb; triA = ta; triB = tb; } };
  for (const ta of as) for (const tb of bs) {
    const gap = aabbGap(ta.bounds, tb.bounds);
    if (gap.euclidean * gap.euclidean > best2) continue;
    const [a, b, c] = ta.points, [d, e, f] = tb.points;
    const edgesA = [[a, b], [b, c], [c, a]], edgesB = [[d, e], [e, f], [f, d]];
    for (const p of ta.points) set(p, pointTriangleClosest(p, d, e, f), ta, tb);
    for (const p of tb.points) set(pointTriangleClosest(p, a, b, c), p, ta, tb);
    for (const [p, q] of edgesA) for (const [r, s] of edgesB) { const [pa, pb] = segmentSegmentClosest(p, q, r, s); set(pa, pb, ta, tb); }
    for (const [p, q] of edgesA) { const hit = segmentTriangleIntersection(p, q, d, e, f); if (hit) set(hit, hit, ta, tb); }
    for (const [p, q] of edgesB) { const hit = segmentTriangleIntersection(p, q, a, b, c); if (hit) set(hit, hit, ta, tb); }
  }
  const normalDot = triA && triB ? Math.max(-1, Math.min(1, vdot(triA.normal, triB.normal))) : null;
  return { distance: Math.sqrt(best2), closestPointA: closestA, closestPointB: closestB,
    triangleNormalA: triA?.normal || null, triangleNormalB: triB?.normal || null,
    normalDot, normalAngleDegrees: normalDot === null ? null : Math.acos(normalDot) * 180 / Math.PI,
    trianglePairCount: as.length * bs.length };
}
function parseMosin() {
  const digestBefore = sha256(mosinPath);
  const doc = readDocument(mosinPath), json = doc.json;
  const meshNodes = json.nodes.map((n, i) => ({ n, i })).filter(x => x.n.mesh !== undefined);
  assert(meshNodes.length === 1, `Expected one Mosin mesh node, found ${meshNodes.length}`);
  const { n: meshNode, i: nodeIndex } = meshNodes[0];
  const meshWorld = worldMatrix(json, nodeIndex);
  const rec = meshPrimitiveRecords(doc, meshNode.mesh, identity());
  assert(rec.length === 1, `Expected one Mosin primitive, found ${rec.length}`);
  const primitive = rec[0];
  const rawPositions = accessorValues(doc, primitive.localAccessor);
  const componentsByTolerance = Object.fromEntries(tolScales.map(scale => [scale, connectedComponents(rawPositions, primitive.indices, scale)]));
  const components = componentsByTolerance[1e5];
  const expected = new Map([[4, 1234], [7, 916], [9, 720], [12, 538]]);
  for (const [id, count] of expected) assert(components[id - 1]?.triangles === count, `Component #${id} triangle count mismatch; got ${components[id - 1]?.triangles}`);
  const pairs = [];
  for (const a of [4, 7, 9, 12]) for (const b of [4, 7, 9, 12]) if (a < b) {
    pairs.push({ ...componentPair(components[a - 1], components[b - 1], rawPositions),
      triangleSurfacePair: triangleSurfacePair(components[a - 1], components[b - 1], rawPositions, primitive.indices) });
  }
  const positionAccessor = json.accessors[primitive.localAccessor];
  const indexAccessor = json.accessors[meshNode.mesh !== undefined ? json.meshes[meshNode.mesh].primitives[0].indices : 0];
  return {
    source: rel(mosinPath), sha256: digestBefore, fileBytes: fs.statSync(mosinPath).size,
    node: { index: nodeIndex, name: meshNode.name, meshIndex: meshNode.mesh, meshWorldMatrix: meshWorld },
    mesh: { meshCount: json.meshes.length, primitiveCount: json.meshes[meshNode.mesh].primitives.length,
      sourceVertexCount: rawPositions.length, triangleCount: primitive.triangleCount, indexCount: primitive.indices.length,
      positionsAccessor: primitive.localAccessor, indicesAccessor: json.meshes[meshNode.mesh].primitives[0].indices,
      positionBounds: positionAccessor.min && positionAccessor.max ? { min: positionAccessor.min, max: positionAccessor.max } : aabb(rawPositions),
      hasUV0: primitive.uvAccessor !== undefined, hasNormals: primitive.normalAccessor !== undefined,
      hasTangents: json.meshes[meshNode.mesh].primitives[0].attributes.TANGENT !== undefined,
      material: materialName(json, json.meshes[meshNode.mesh].primitives[0]) },
    topologyByWeldScale: Object.fromEntries(Object.entries(componentsByTolerance).map(([scale, c]) => [scale, { componentCount: c.length, topCounts: c.slice(0, 12).map(x => x.triangles) }])),
    components: components.map(c => ({ id: c.id, triangles: c.triangles, vertices: c.vertexCount, min: c.bounds.min, max: c.bounds.max, centroid: c.centroid, dimensions: c.bounds.dimensions })),
    selectedPairMetrics: pairs,
    historicalDerivedScene: { path: rel(existingMosinSplit), exists: fs.existsSync(existingMosinSplit), extractedHandleNode: fs.existsSync(existingMosinSplit) && fs.readFileSync(existingMosinSplit, 'utf8').includes('BoltAssembly_ExtractedComponent07') },
    sourceHashAfter: sha256(mosinPath),
  };
}

function descendants(json, rootIndex) {
  const out = [];
  const walk = i => { out.push(i); for (const c of json.nodes[i].children || []) walk(c); };
  walk(rootIndex);
  return out;
}
function gltfMeshInfo(doc, nodeIndex, transform) {
  const node = doc.json.nodes[nodeIndex];
  const parts = meshPrimitiveRecords(doc, node.mesh, transform);
  const allPoints = parts.flatMap(p => p.positions);
  const scales = [0, 1, 2].map(c => Math.hypot(transform[c * 4], transform[c * 4 + 1], transform[c * 4 + 2]));
  return { nodeIndex, nodeName: node.name, meshIndex: node.mesh, meshName: doc.json.meshes[node.mesh].name,
    localMatrix: nodeMatrix(node), worldMatrix: transform, worldScale: scales,
    vertexCount: parts.reduce((s, p) => s + p.positions.length, 0),
    triangles: parts.reduce((s, p) => s + p.triangleCount, 0), parts: parts.map(p => ({ primitive: p.primitiveIndex, vertices: p.positions.length, triangles: p.triangleCount, material: p.material, uv0: p.uvAccessor !== undefined, normals: p.normalAccessor !== undefined })), bounds: aabb(allPoints), points: allPoints };
}
function summarizeRoot(doc, rootName) {
  const roots = doc.json.nodes.map((n, i) => ({ n, i })).filter(x => x.n.name === rootName);
  assert(roots.length === 1, `Expected one node named ${rootName}, got ${roots.length}`);
  const rootIndex = roots[0].i, parents = parentMap(doc.json);
  const rootWorld = worldMatrix(doc.json, rootIndex, parents);
  const nodes = descendants(doc.json, rootIndex).filter(i => doc.json.nodes[i].mesh !== undefined);
  const meshes = nodes.map(i => gltfMeshInfo(doc, i, worldMatrix(doc.json, i, parents)));
  return { rootIndex, rootName, rootParentIndex: parents.get(rootIndex) ?? null, rootWorldMatrix: rootWorld, meshNodes: meshes,
    triangleCount: meshes.reduce((s, m) => s + m.triangles, 0), bounds: aabb(meshes.flatMap(m => m.points)) };
}
function parsePpsh() {
  const before = sha256(ppshGltfPath), binPath = path.join(path.dirname(ppshGltfPath), 'scene.bin'), binBefore = sha256(binPath);
  const doc = readDocument(ppshGltfPath), body = summarizeRoot(doc, 'PPSH 41_23'), magazine = summarizeRoot(doc, 'PPSH 41 Magazine_27');
  const relativeMagazine = mul(inverseAffine(body.rootWorldMatrix), magazine.rootWorldMatrix);
  const imageRefs = (doc.json.images || []).map(i => i.uri || `bufferView:${i.bufferView}`);
  const mats = [...new Set([...body.meshNodes, ...magazine.meshNodes].flatMap(m => m.parts.map(p => p.material)).filter(Boolean))];
  const materials = mats.map(name => {
    const m = doc.json.materials.find(x => x.name === name);
    return { name, baseColorFactor: m?.pbrMetallicRoughness?.baseColorFactor || null,
      metallicFactor: m?.pbrMetallicRoughness?.metallicFactor ?? null, roughnessFactor: m?.pbrMetallicRoughness?.roughnessFactor ?? null,
      hasBaseColorTexture: !!m?.pbrMetallicRoughness?.baseColorTexture,
      hasNormalTexture: !!m?.normalTexture, hasMetallicRoughnessTexture: !!m?.pbrMetallicRoughness?.metallicRoughnessTexture };
  });
  const bodyMagPair = minVertexPair(body.meshNodes.flatMap(m => m.points), magazine.meshNodes.flatMap(m => m.points));
  return {
    source: rel(ppshGltfPath), sourceSha256: before, binary: rel(binPath), binarySha256: binBefore, binaryBytes: fs.statSync(binPath).size,
    asset: doc.json.asset, sceneCount: doc.json.scenes?.length || 0, nodeCount: doc.json.nodes.length,
    imageCount: imageRefs.length, imageRefs, textureCount: doc.json.textures?.length || 0,
    body, magazine, magazineRelativeToBodyRoot: relativeMagazine,
    bodyMagazineAabbGap: aabbGap(body.bounds, magazine.bounds), bodyMagazineNearestVertexPair: bodyMagPair,
    materials, licensePath: rel(ppshLicensePath), licenseText: fs.readFileSync(ppshLicensePath, 'utf8'),
    sourceHashAfter: sha256(ppshGltfPath), binaryHashAfter: sha256(binPath),
  };
}

function referencedIndices(mesh) {
  const set = new Set();
  for (const pr of mesh.primitives || []) {
    if (pr.indices !== undefined) set.add(pr.indices);
    for (const i of Object.values(pr.attributes || {})) set.add(i);
    for (const target of pr.targets || []) for (const i of Object.values(target)) set.add(i);
  }
  return set;
}
function makeDerivedPpsh(doc, ppsh) {
  const rootBody = ppsh.body.rootIndex, rootMag = ppsh.magazine.rootIndex;
  const parents = parentMap(doc.json);
  const meshNodes = [...ppsh.body.meshNodes, ...ppsh.magazine.meshNodes];
  const usedMeshIndices = [...new Set(meshNodes.map(n => n.meshIndex))];
  const meshMap = new Map(usedMeshIndices.map((x, i) => [x, i]));
  const meshes = usedMeshIndices.map(i => JSON.parse(JSON.stringify(doc.json.meshes[i])));
  const usedMaterialIndices = [...new Set(meshes.flatMap(m => m.primitives.map(p => p.material).filter(i => i !== undefined)))];
  const materialMap = new Map(usedMaterialIndices.map((x, i) => [x, i]));
  const materials = usedMaterialIndices.map(i => JSON.parse(JSON.stringify(doc.json.materials[i])));
  for (const mesh of meshes) for (const primitive of mesh.primitives) if (primitive.material !== undefined) primitive.material = materialMap.get(primitive.material);
  const usedTextureIndices = new Set();
  const collectTextureRefs = x => {
    if (!x || typeof x !== 'object') return;
    for (const [k, v] of Object.entries(x)) {
      if (['baseColorTexture', 'metallicRoughnessTexture', 'normalTexture', 'occlusionTexture', 'emissiveTexture'].includes(k) && v?.index !== undefined) usedTextureIndices.add(v.index);
      collectTextureRefs(v);
    }
  };
  materials.forEach(collectTextureRefs);
  const usedTextureList = [...usedTextureIndices];
  const textureMap = new Map(usedTextureList.map((x, i) => [x, i]));
  const textures = usedTextureList.map(i => JSON.parse(JSON.stringify(doc.json.textures[i])));
  for (const m of materials) {
    const remapTextureRefs = x => {
      if (!x || typeof x !== 'object') return;
      for (const [k, v] of Object.entries(x)) {
        if (['baseColorTexture', 'metallicRoughnessTexture', 'normalTexture', 'occlusionTexture', 'emissiveTexture'].includes(k) && v?.index !== undefined) v.index = textureMap.get(v.index);
        remapTextureRefs(v);
      }
    };
    remapTextureRefs(m);
  }
  const usedImageIndices = [...new Set(textures.map(t => t.source).filter(i => i !== undefined))];
  const imageMap = new Map(usedImageIndices.map((x, i) => [x, i]));
  const images = usedImageIndices.map(i => JSON.parse(JSON.stringify(doc.json.images[i])));
  for (const im of images) if (im.uri) {
    const originalImage = path.resolve(path.dirname(ppshGltfPath), decodeURIComponent(im.uri.split('?')[0]));
    im.uri = path.relative(derivedDir, originalImage).split(path.sep).join('/');
  }
  textures.forEach(t => { if (t.source !== undefined) t.source = imageMap.get(t.source); });
  const usedSamplerIndices = [...new Set(textures.map(t => t.sampler).filter(i => i !== undefined))];
  const samplerMap = new Map(usedSamplerIndices.map((x, i) => [x, i]));
  const samplers = usedSamplerIndices.map(i => JSON.parse(JSON.stringify(doc.json.samplers[i])));
  textures.forEach(t => { if (t.sampler !== undefined) t.sampler = samplerMap.get(t.sampler); });
  const accessorSet = new Set(meshes.flatMap(mesh => [...referencedIndices(mesh)]));
  const accessors = [...accessorSet].sort((a, b) => a - b).map(i => JSON.parse(JSON.stringify(doc.json.accessors[i])));
  const accessorMap = new Map([...accessorSet].sort((a, b) => a - b).map((x, i) => [x, i]));
  const bufferViewSet = new Set();
  for (const a of accessors) {
    if (a.bufferView !== undefined) bufferViewSet.add(a.bufferView);
    if (a.sparse) { bufferViewSet.add(a.sparse.indices.bufferView); bufferViewSet.add(a.sparse.values.bufferView); }
  }
  const viewList = [...bufferViewSet].sort((a, b) => a - b);
  const viewMap = new Map(viewList.map((x, i) => [x, i]));
  const bufferViews = viewList.map(i => ({ ...doc.json.bufferViews[i], buffer: 0 }));
  for (const a of accessors) {
    if (a.bufferView !== undefined) a.bufferView = viewMap.get(a.bufferView);
    if (a.sparse) { a.sparse.indices.bufferView = viewMap.get(a.sparse.indices.bufferView); a.sparse.values.bufferView = viewMap.get(a.sparse.values.bufferView); }
  }
  for (const mesh of meshes) for (const primitive of mesh.primitives) {
    if (primitive.indices !== undefined) primitive.indices = accessorMap.get(primitive.indices);
    for (const k of Object.keys(primitive.attributes || {})) primitive.attributes[k] = accessorMap.get(primitive.attributes[k]);
    for (const target of primitive.targets || []) for (const k of Object.keys(target)) target[k] = accessorMap.get(target[k]);
  }
  const invBody = inverseAffine(worldMatrix(doc.json, rootBody, parents));
  const bodyNodeIndices = meshNodes.map((m, i) => ({ m, i })).filter(x => ppsh.body.meshNodes.some(b => b.nodeIndex === x.m.nodeIndex)).map(x => x.i + 1);
  const magazineNodeIndices = meshNodes.map((m, i) => ({ m, i })).filter(x => ppsh.magazine.meshNodes.some(b => b.nodeIndex === x.m.nodeIndex)).map(x => x.i + 1);
  const nodes = [{ name: 'PPSH41_OfflineValidation_NormalizedToBody', matrix: invBody,
    children: meshNodes.map((_, i) => i + 1), extras: { sourceRoot: 'PPSH 41_23', magazineRoot: 'PPSH 41 Magazine_27', bodyMeshNodeIndices: bodyNodeIndices, magazineMeshNodeIndices: magazineNodeIndices, note: 'Static geometry only; source magazine remains a separate node.' } }];
  meshNodes.forEach((m, i) => {
    const originalNode = doc.json.nodes[m.nodeIndex];
    const isMagazine = ppsh.magazine.meshNodes.some(x => x.nodeIndex === m.nodeIndex);
    nodes.push({ name: `${isMagazine ? 'Magazine' : 'Body'}_${originalNode.name}`, mesh: meshMap.get(m.meshIndex), matrix: worldMatrix(doc.json, m.nodeIndex, parents),
      extras: { sourceNodeIndex: m.nodeIndex, sourceMeshIndex: m.meshIndex, sourceName: originalNode.name } });
  });
  const bufferPath = path.join(path.dirname(ppshGltfPath), 'scene.bin');
  const bufferUri = path.relative(derivedDir, bufferPath).split(path.sep).join('/');
  const out = {
    asset: { ...doc.json.asset, generator: `${doc.json.asset.generator || 'GLTF'}; isolated offline PPSH validation derivative`, extras: {
      sourceTitle: 'WW2 Low Poly Weapons Pack', creator: 'J.AkioHonda', license: 'CC BY 4.0',
      source: 'https://sketchfab.com/3d-models/ww2-low-poly-weapons-pack-4242e664ec1a489b99dc0d543f958915',
      licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
      attribution: 'This work is based on "WW2 Low Poly Weapons Pack" by J.AkioHonda, licensed under CC BY 4.0.',
      modificationNotice: 'Isolated and normalized to the body root; source geometry and materials retained.' } },
    scene: 0, scenes: [{ name: 'PPSH41_OfflineValidation', nodes: [0] }], nodes, meshes, materials,
    accessors, bufferViews, buffers: [{ byteLength: doc.json.buffers[0].byteLength, uri: bufferUri }],
  };
  if (textures.length) out.textures = textures;
  if (images.length) out.images = images;
  if (samplers.length) out.samplers = samplers;
  for (const k of ['extensionsUsed', 'extensionsRequired']) if (doc.json[k]?.length) out[k] = doc.json[k];
  return out;
}
function makePpshPrototype(validation, ppsh) {
  const out = JSON.parse(JSON.stringify(validation));
  out.asset.generator += '; static PPSH prototype with geometric-center magazine pivot';
  out.asset.extras.modificationNotice = 'Isolated static assembly with a geometric-center magazine pivot; detachable fit and motion are unverified.';
  const rootIndex = out.nodes.findIndex(n => n.extras?.sourceRoot === 'PPSH 41_23');
  assert(rootIndex >= 0, 'PPSH validation root missing for prototype');
  const root = out.nodes[rootIndex];
  const magIndex = out.nodes.findIndex(n => n.name.startsWith('Magazine_') && n.mesh !== undefined);
  assert(magIndex >= 0, 'PPSH magazine node missing for prototype');
  const mag = out.nodes[magIndex], sourceMatrix = mag.matrix.slice(), pivotMatrix = sourceMatrix.slice();
  pivotMatrix[12] = ppsh.magazine.bounds.center[0];
  pivotMatrix[13] = ppsh.magazine.bounds.center[1];
  pivotMatrix[14] = ppsh.magazine.bounds.center[2];
  mag.matrix = mul(inverseAffine(pivotMatrix), sourceMatrix);
  const pivotIndex = out.nodes.length;
  out.nodes.push({ name: 'Magazine_Pivot_GeometricCenter', matrix: pivotMatrix, children: [magIndex], extras: {
    pivotBasis: 'source magazine orientation retained', pivotOrigin: 'center of transformed magazine bounds',
    caveat: 'Convenience pivot only; attachment point, insertion axis and detachable mechanism are unverified.' } });
  root.children = root.children.filter(i => i !== magIndex);
  root.children.push(pivotIndex);
  root.extras.magazinePivotNodeIndex = pivotIndex;
  return out;
}

function csvEscape(v) { const s = String(v); return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s; }
function makeCsv(mosin) {
  const heads = ['component_id', 'triangle_count', 'unique_vertex_count', 'min_x', 'min_y', 'min_z', 'max_x', 'max_y', 'max_z', 'centroid_x', 'centroid_y', 'centroid_z', 'dim_x', 'dim_y', 'dim_z'];
  return [heads.join(','), ...mosin.components.map(c => [c.id, c.triangles, c.vertices, ...c.min, ...c.max, ...c.centroid, ...c.dimensions].map(csvEscape).join(','))].join('\n') + '\n';
}
function mdReport(data) {
  const mosin = data.mosin, p = data.ppsh;
  const selected = mosin.components.filter(c => [4, 7, 9, 12].includes(c.id));
  const ppshMaterials = p.materials.map(m => `| ${m.name} | ${m.baseColorFactor?.join(', ') || 'none'} | ${m.metallicFactor} | ${m.roughnessFactor} | ${m.hasBaseColorTexture ? 'yes' : 'no'} |`).join('\n');
  const ppshParts = [...p.body.meshNodes, ...p.magazine.meshNodes].map(n => `| ${n.nodeName} | ${n.vertexCount} | ${n.triangles} | ${n.bounds.dimensions.map(x => x.toFixed(5)).join(' x ')} | ${n.parts.map(x => `${x.material} (UV0=${x.uv0}, normals=${x.normals})`).join(', ')} |`).join('\n');
  const parts = selected.map(c => `| #${c.id} | ${c.triangles} | ${c.vertices} | ${c.min.map(x => x.toFixed(6)).join(', ')} | ${c.max.map(x => x.toFixed(6)).join(', ')} |`).join('\n');
  return `# Phase 3 Offline Geometry Audit

Generated by \`scripts/testing/phase3_offline_geometry_audit.mjs\` using Node.js standard library only. Source assets were read-only; SHA-256 before/after values match.

## Mosin source mesh

- File: \`${mosin.source}\` (${mosin.fileBytes} bytes), SHA-256: \`${mosin.sha256}\`.
- GLB 2.0; mesh node \`${mosin.node.name}\`; ${mosin.mesh.sourceVertexCount} accessor vertices, ${mosin.mesh.triangleCount} indexed triangles, UV0=${mosin.mesh.hasUV0}, normals=${mosin.mesh.hasNormals}, tangents=${mosin.mesh.hasTangents}.
- Connected-component counts by weld scale: ${Object.entries(mosin.topologyByWeldScale).map(([s, x]) => `${s}: ${x.componentCount}`).join('; ')}.
- Component IDs follow descending triangle-count ordering, matching the Step 5A inventory.

| ID | Triangles | Unique vertices | Min x,y,z | Max x,y,z |
|---:|---:|---:|---|---|
${parts}

### Pair geometry evidence

Distances are mesh-space source units. Triangle-surface distances use vertex-to-triangle, edge-to-edge, and segment-triangle distances; the face-normal angle is from the closest triangle pair. These values are geometric evidence only and do not prove mechanical assembly.

| Pair | AABB gap | Closest vertices | Triangle-surface distance | Face-normal angle |
|---|---:|---:|---:|---:|
${mosin.selectedPairMetrics.map(x => `| #${x.idA} / #${x.idB} | ${x.aabbGap.euclidean.toFixed(6)} | ${x.nearestVertexPair.distance.toFixed(6)} | ${x.triangleSurfacePair.distance.toFixed(6)} | ${x.triangleSurfacePair.normalAngleDegrees.toFixed(2)}° |`).join('\n')}

**Finding:** topology proves #07, #09, and #12 are independently extractable shells. Component names/roles are not encoded in source node names (the GLB has one mesh node). The old gallery and report call #07 the handle, #09 a cocking-piece/connector, and #12 bolt body. Offline topology and bounds cannot prove that #09 moves with #07/#12 or establish a true travel axis/pivot; no complete bolt scene is generated by this tool.

## PPSH source mesh

- File: \`${p.source}\`; source GLTF SHA-256 \`${p.sourceSha256}\`; external BIN \`${p.binary}\` (${p.binaryBytes} bytes; SHA-256 \`${p.binarySha256}\`).
- GLTF has ${p.imageCount} images and ${p.textureCount} textures. The selected materials use factors only; standalone texture maps are absent.
- Body bounds in source-scene meters: ${p.body.bounds.dimensions.map(x => x.toFixed(6)).join(' x ')}. Magazine bounds: ${p.magazine.bounds.dimensions.map(x => x.toFixed(6)).join(' x ')}.
- Magazine root transform relative to body root (column-major): \`${p.magazineRelativeToBodyRoot.map(x => +x.toFixed(8)).join(', ')}\`.
- Body-to-magazine AABB gap: ${p.bodyMagazineAabbGap.euclidean.toFixed(6)} m; nearest mesh-vertex separation: ${p.bodyMagazineNearestVertexPair.distance.toFixed(6)} m. The source nodes are separate; static transforms do not prove a working detachable attachment.

| Source mesh node | Accessor vertices | Triangles | Transformed dimensions (m) | Material and vertex attributes |
|---|---:|---:|---|---|
${ppshParts}

| Material | Base color factor | Metallic | Roughness | Base color image |
|---|---|---:|---:|---|
${ppshMaterials}

### Isolated derivative

The script writes \`${rel(derivedPpshPath)}\` as a three-mesh validation scene and \`${rel(prototypePpshPath)}\` as a static assembly with a convenience pivot at the magazine bounds center. Both use exact source accessor data and transforms, include CC BY attribution metadata, and reference the existing source BIN rather than copying it. The geometric-center pivot is not a verified attachment point; no detach motion or fit is claimed. An automatic Godot scan emitted import metadata/cache, but no import log or visual inspection was captured and runtime behavior remains unverified.

## Automated checks and limitations

- GLB header/chunk lengths, accessor bounds, index ranges, topology at 1e-6/1e-5/1e-4 weld scales, expected known triangle counts, PPSH node/mesh/accessor/material references, derived mesh separation, and source hashes are checked.
- It does not infer mechanical names from appearance, validate Godot runtime behavior, or provide visual acceptance.
- No Mosin geometry was modified or reassembled. PPSH derived GLTF is isolated from gameplay.
`;
}

function main() {
  const mosin = parseMosin();
  const ppsh = parsePpsh();
  assert(mosin.mesh.triangleCount === 28041, `Mosin triangle count mismatch: ${mosin.mesh.triangleCount}`);
  assert(mosin.mesh.sourceVertexCount === 22570, `Mosin vertex count mismatch: ${mosin.mesh.sourceVertexCount}`);
  for (const [scale, v] of Object.entries(mosin.topologyByWeldScale)) assert(v.componentCount === 75, `Topology at ${scale} changed: ${v.componentCount} components`);
  assert(ppsh.body.triangleCount === 2656, `PPSH body triangle count mismatch: ${ppsh.body.triangleCount}`);
  assert(ppsh.magazine.triangleCount === 888, `PPSH magazine triangle count mismatch: ${ppsh.magazine.triangleCount}`);
  assert(ppsh.imageCount === 0 && ppsh.textureCount === 0, 'PPSH pack unexpectedly gained image/texture data; review before derivative build');
  assert(mosin.sha256 === mosin.sourceHashAfter, 'Mosin source changed during audit');
  assert(ppsh.sourceSha256 === ppsh.sourceHashAfter && ppsh.binarySha256 === ppsh.binaryHashAfter, 'PPSH source changed during audit');
  const data = { generatedAt: new Date().toISOString(), mosin, ppsh,
    existingDerivedMosinSceneText: fs.existsSync(existingMosinSplit) ? fs.readFileSync(existingMosinSplit, 'utf8').match(/\[node name="[^"]+" type="MeshInstance3D"/g) : [] };
  const summary = { mosin: { triangles: mosin.mesh.triangleCount, vertices: mosin.mesh.sourceVertexCount, topology: Object.fromEntries(Object.entries(mosin.topologyByWeldScale).map(([k, v]) => [k, v.componentCount])), selectedComponents: [4, 7, 9, 12].map(id => ({ id, triangles: mosin.components[id - 1].triangles, dimensions: mosin.components[id - 1].dimensions })) },
    ppsh: { bodyTriangles: ppsh.body.triangleCount, magazineTriangles: ppsh.magazine.triangleCount, bodyBoundsMeters: ppsh.body.bounds, magazineBoundsMeters: ppsh.magazine.bounds, relativeTransform: ppsh.magazineRelativeToBodyRoot, materials: ppsh.materials, images: ppsh.imageCount, textures: ppsh.textureCount },
    sourceHashesUnchanged: mosin.sha256 === mosin.sourceHashAfter && ppsh.sourceSha256 === ppsh.sourceHashAfter && ppsh.binarySha256 === ppsh.binaryHashAfter };
  if (writeMode) {
    const generatedJson = f => { try { const x = JSON.parse(fs.readFileSync(f, 'utf8')); return !!x.generatedAt && x.mosin?.source === rel(mosinPath) && x.ppsh?.source === rel(ppshGltfPath); } catch { return false; } };
    const generatedCsv = f => fs.readFileSync(f, 'utf8').startsWith('component_id,triangle_count,unique_vertex_count,');
    const generatedReport = f => fs.readFileSync(f, 'utf8').startsWith('# Phase 3 Offline Geometry Audit\n\nGenerated by `scripts/testing/phase3_offline_geometry_audit.mjs`');
    const generatedGltf = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')).asset?.generator?.includes('isolated offline PPSH validation derivative') === true; } catch { return false; } };
    const generatedPrototype = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')).asset?.generator?.includes('static PPSH prototype with geometric-center magazine pivot') === true; } catch { return false; } };
    for (const [f, isGenerated] of [[jsonOut, generatedJson], [csvOut, generatedCsv], [reportOut, generatedReport], [derivedPpshPath, generatedGltf], [prototypePpshPath, generatedPrototype]])
      assert(!fs.existsSync(f) || isGenerated(f), `Refusing to overwrite file not created by this audit: ${rel(f)}`);
    fs.mkdirSync(auditDir, { recursive: true }); fs.mkdirSync(derivedDir, { recursive: true });
    const derived = makeDerivedPpsh(readDocument(ppshGltfPath), ppsh);
    const prototype = makePpshPrototype(derived, ppsh);
    fs.writeFileSync(derivedPpshPath, JSON.stringify(derived, null, 2) + '\n');
    fs.writeFileSync(prototypePpshPath, JSON.stringify(prototype, null, 2) + '\n');
    const reloaded = readDocument(derivedPpshPath);
    const childMeshNodes = reloaded.json.nodes.filter(n => n.mesh !== undefined);
    const derivedTris = childMeshNodes.reduce((sum, n) => sum + reloaded.json.meshes[n.mesh].primitives.reduce((s, pr) => s + accessorValues(reloaded, pr.indices).length / 3, 0), 0);
    assert(childMeshNodes.length === 3 && derivedTris === 3544, `Derived PPSH verification failed: nodes=${childMeshNodes.length}, triangles=${derivedTris}`);
    assert(childMeshNodes.some(n => n.name.startsWith('Magazine_')) && childMeshNodes.filter(n => n.name.startsWith('Body_')).length === 2, 'Derived body/magazine node separation invalid');
    assert(fs.existsSync(path.resolve(path.dirname(derivedPpshPath), reloaded.json.buffers[0].uri)), 'Derived BIN URI does not resolve');
    const sourceDoc = readDocument(ppshGltfPath), sourceParents = parentMap(sourceDoc.json), derivedParents = parentMap(reloaded.json);
    const invBodyMatrix = inverseAffine(worldMatrix(sourceDoc.json, ppsh.body.rootIndex, sourceParents));
    let maxPositionError = 0;
    for (const sourceNode of [...ppsh.body.meshNodes, ...ppsh.magazine.meshNodes]) {
      const derivedNode = childMeshNodes.find(n => n.extras?.sourceNodeIndex === sourceNode.nodeIndex);
      assert(derivedNode, `Derived node missing source node index ${sourceNode.nodeIndex}`);
      const src = meshPrimitiveRecords(sourceDoc, sourceNode.meshIndex, mul(invBodyMatrix, worldMatrix(sourceDoc.json, sourceNode.nodeIndex, sourceParents)));
      const dst = meshPrimitiveRecords(reloaded, derivedNode.mesh, worldMatrix(reloaded.json, reloaded.json.nodes.indexOf(derivedNode), derivedParents));
      assert(src.length === dst.length, `Primitive count mismatch for ${derivedNode.name}`);
      for (let pi = 0; pi < src.length; pi++) {
        assert(src[pi].positions.length === dst[pi].positions.length, `Vertex count mismatch for ${derivedNode.name}`);
        const sourcePrimitive = sourceDoc.json.meshes[sourceNode.meshIndex].primitives[pi];
        const derivedPrimitive = reloaded.json.meshes[derivedNode.mesh].primitives[pi];
        assert(JSON.stringify(Object.keys(sourcePrimitive.attributes).sort()) === JSON.stringify(Object.keys(derivedPrimitive.attributes).sort()), `Attribute set mismatch for ${derivedNode.name}`);
        for (const semantic of Object.keys(sourcePrimitive.attributes)) {
          const sourceValues = accessorValues(sourceDoc, sourcePrimitive.attributes[semantic]);
          const derivedValues = accessorValues(reloaded, derivedPrimitive.attributes[semantic]);
          assert(sourceValues.length === derivedValues.length, `${semantic} accessor count mismatch for ${derivedNode.name}`);
          for (let ai = 0; ai < sourceValues.length; ai++) {
            const av = Array.isArray(sourceValues[ai]) ? sourceValues[ai] : [sourceValues[ai]];
            const bv = Array.isArray(derivedValues[ai]) ? derivedValues[ai] : [derivedValues[ai]];
            assert(av.length === bv.length && av.every((v, j) => Math.abs(v - bv[j]) <= 1e-7), `${semantic} accessor data mismatch for ${derivedNode.name}`);
          }
        }
        const sourceMaterialName = materialName(sourceDoc.json, sourcePrimitive);
        assert(materialName(reloaded.json, derivedPrimitive) === sourceMaterialName, `Material mapping mismatch for ${derivedNode.name}`);
        for (let vi = 0; vi < src[pi].positions.length; vi++) for (let axis = 0; axis < 3; axis++)
          maxPositionError = Math.max(maxPositionError, Math.abs(src[pi].positions[vi][axis] - dst[pi].positions[vi][axis]));
        assert(src[pi].triangleCount === dst[pi].triangleCount, `Triangle count mismatch for ${derivedNode.name}`);
      }
    }
    assert(maxPositionError < 1e-6, `Derived world-space vertex mismatch: max ${maxPositionError}`);
    const prototypeDoc = readDocument(prototypePpshPath), prototypeNodes = prototypeDoc.json.nodes.filter(n => n.mesh !== undefined);
    assert(prototypeNodes.length === 3, `Prototype mesh-node count mismatch: ${prototypeNodes.length}`);
    let prototypeMaxPositionError = 0;
    const prototypeParents = parentMap(prototypeDoc.json);
    for (const sourceNode of [...ppsh.body.meshNodes, ...ppsh.magazine.meshNodes]) {
      const prototypeNode = prototypeNodes.find(n => n.extras?.sourceNodeIndex === sourceNode.nodeIndex);
      assert(prototypeNode, `Prototype lost source node ${sourceNode.nodeIndex}`);
      const src = meshPrimitiveRecords(sourceDoc, sourceNode.meshIndex, mul(invBodyMatrix, worldMatrix(sourceDoc.json, sourceNode.nodeIndex, sourceParents)));
      const dst = meshPrimitiveRecords(prototypeDoc, prototypeNode.mesh, worldMatrix(prototypeDoc.json, prototypeDoc.json.nodes.indexOf(prototypeNode), prototypeParents));
      assert(src.length === dst.length, `Prototype primitive count mismatch for ${prototypeNode.name}`);
      for (let pi = 0; pi < src.length; pi++) {
        assert(src[pi].positions.length === dst[pi].positions.length, `Prototype vertex count mismatch for ${prototypeNode.name}`);
        for (let vi = 0; vi < src[pi].positions.length; vi++) for (let axis = 0; axis < 3; axis++)
          prototypeMaxPositionError = Math.max(prototypeMaxPositionError, Math.abs(src[pi].positions[vi][axis] - dst[pi].positions[vi][axis]));
        assert(src[pi].triangleCount === dst[pi].triangleCount, `Prototype triangle count mismatch for ${prototypeNode.name}`);
      }
    }
    assert(prototypeMaxPositionError < 1e-6, `Prototype world-space vertex mismatch: max ${prototypeMaxPositionError}`);
    const pivotNode = prototypeDoc.json.nodes.find(n => n.name === 'Magazine_Pivot_GeometricCenter');
    const prototypeRoot = prototypeDoc.json.nodes.find(n => n.extras?.sourceRoot === 'PPSH 41_23');
    assert(pivotNode && prototypeRoot && pivotNode.children?.length === 1 && prototypeRoot.children.includes(prototypeDoc.json.nodes.indexOf(pivotNode)), 'Prototype magazine pivot hierarchy invalid');
    assert(fs.existsSync(path.resolve(path.dirname(prototypePpshPath), prototypeDoc.json.buffers[0].uri)), 'Prototype BIN URI does not resolve');
    fs.writeFileSync(jsonOut, JSON.stringify(data, null, 2) + '\n');
    fs.writeFileSync(csvOut, makeCsv(mosin));
    fs.writeFileSync(reportOut, mdReport(data));
    summary.derivedPpsh = { path: rel(derivedPpshPath), meshNodes: childMeshNodes.map(n => n.name), triangleCount: derivedTris, bufferUri: reloaded.json.buffers[0].uri, maxTransformedVertexError: maxPositionError, tested: 'JSON/accessor/buffer-reference/source-transform static validation only' };
    summary.prototypePpsh = { path: rel(prototypePpshPath), meshNodes: prototypeNodes.map(n => n.name), pivotNode: pivotNode.name, pivotOrigin: 'magazine transformed AABB center', triangleCount: derivedTris, maxTransformedVertexError: prototypeMaxPositionError, detachableBehavior: 'unverified; no removal test' };
    summary.outputFiles = [jsonOut, csvOut, reportOut, derivedPpshPath, prototypePpshPath].map(rel);
  }
  if (verifyMode) {
    assert(fs.existsSync(derivedPpshPath), 'Derived PPSH validation GLTF does not exist; run with --write first');
    const d = readDocument(derivedPpshPath);
    const meshNodes = d.json.nodes.filter(n => n.mesh !== undefined);
    const triangles = meshNodes.reduce((sum, n) => sum + d.json.meshes[n.mesh].primitives.reduce((s, pr) => s + accessorValues(d, pr.indices).length / 3, 0), 0);
    assert(meshNodes.length === 3 && triangles === 3544, `Derived verification failed: ${meshNodes.length} nodes, ${triangles} triangles`);
    summary.derivedPpshVerified = { meshNodes: meshNodes.map(n => n.name), triangles, bufferResolves: fs.existsSync(path.resolve(path.dirname(derivedPpshPath), d.json.buffers[0].uri)) };
    assert(fs.existsSync(prototypePpshPath), 'PPSH static prototype does not exist; run with --write first');
    const prototype = readDocument(prototypePpshPath), prototypeNodes = prototype.json.nodes.filter(n => n.mesh !== undefined);
    const prototypeTriangles = prototypeNodes.reduce((sum, n) => sum + prototype.json.meshes[n.mesh].primitives.reduce((s, pr) => s + accessorValues(prototype, pr.indices).length / 3, 0), 0);
    const prototypePivot = prototype.json.nodes.find(n => n.name === 'Magazine_Pivot_GeometricCenter');
    assert(prototypeNodes.length === 3 && prototypeTriangles === 3544 && prototypePivot, `PPSH prototype verification failed: meshes=${prototypeNodes.length}, triangles=${prototypeTriangles}, pivot=${!!prototypePivot}`);
    assert(fs.existsSync(path.resolve(path.dirname(prototypePpshPath), prototype.json.buffers[0].uri)), 'Prototype BIN URI does not resolve');
    summary.prototypePpshVerified = { meshNodes: prototypeNodes.map(n => n.name), triangles: prototypeTriangles, pivotNode: prototypePivot.name, bufferResolves: true, staticOnly: true };
  }
  console.log(JSON.stringify(summary, null, 2));
}

try { main(); } catch (e) { console.error(`OFFLINE_AUDIT_FAILED: ${e.stack || e.message}`); process.exitCode = 1; }
