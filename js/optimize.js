// Draw-call optimisation (QA: 126 calls > 100). Own code.
// 1) Merge static meshes that share parent + material + shadow flags into one mesh.
// 2) Only the PCB body casts the floor shadow (small parts' shadows are invisible at this scale).
import * as THREE from '../vendor/three.module.min.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';

export function optimizeBoard(scene, board) {
  const pcb = board.userData.parts.pcb;
  // 2) shadows: keep only the pcb body (the rounded box that is a direct child of pcb)
  scene.traverse((o) => { if (o.isMesh && o.castShadow && !(o.parent === pcb && o.geometry.type === 'RoundedBoxGeometry')) o.castShadow = false; });

  // 1) merge
  const parents = new Set();
  board.traverse((o) => { if (o.isMesh) parents.add(o.parent); });
  let merged = 0;
  for (const parent of parents) {
    const groups = new Map();
    for (const o of parent.children) {
      if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material)) continue;
      if (o.userData.footprintFor || o.userData.partId === 'antenna' || o.name === 'antenna-zone') continue;
      if (o.children.some((c) => c.isMesh)) continue; // has mesh children: keep hierarchy (picking relies on parents)
      if (Object.keys(o.userData).length) continue;
      const k = [o.material.uuid, o.castShadow, o.receiveShadow, o.visible, o.renderOrder].join('|');
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(o);
    }
    for (const list of groups.values()) {
      if (list.length < 2) continue;
      const geos = list.map((o) => { o.updateMatrix(); const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); return g.applyMatrix4(o.matrix); });
      const geo = mergeGeometries(geos, false);
      if (!geo) continue;
      const m = new THREE.Mesh(geo, list[0].material);
      m.castShadow = list[0].castShadow; m.receiveShadow = list[0].receiveShadow; m.visible = list[0].visible; m.renderOrder = list[0].renderOrder;
      m.name = 'merged';
      for (const o of list) parent.remove(o);
      parent.add(m);
      merged += list.length - 1;
    }
  }
  return merged;
}
