import * as THREE from 'three'
import { describe, expect, test } from 'vitest'
import { box, cylinder, lathe, limb, plate, ring, sphere, tube } from '../src/world/geometry'

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
/** The share of a shape's surface that is drawn from the inside only. One sees straight through such a face. */
function inside(shape: THREE.BufferGeometry) {
  const g = shape.index ? shape.toNonIndexed() : shape, p = g.getAttribute('position'), n = g.getAttribute('normal'), a = V(), b = V(), c = V(), m = V()
  let wrong = 0, all = 0
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2)
    const face = b.clone().sub(a).cross(c.clone().sub(a)), area = face.length()
    if (area < 1e-9) continue
    m.set(0, 0, 0); for (let k = i; k < i + 3; k++) m.add(V().fromBufferAttribute(n, k))
    all += area; if (face.dot(m) < 0) wrong += area
  }
  return wrong / all
}
describe('Every shape is closed: no face can be seen through', () => {
  const line = [V(0, 0, 0), V(0.1, 1, 0), V(0, 2, 0)]
  test.each([
    ['box', box(1, 2, 3, 0.1)], ['box without bevel', box(1, 1, 1, 0)], ['cylinder', cylinder(0.5, 1, 20, 0.05)], ['ring', ring(1, 0.2, 0.1)], ['sphere', sphere(1)],
    ['plate', plate([[-1, -1], [1, -1], [1, 1], [-1, 1]], 0.4, 0.05)], ['tube', tube(line, 0.2)], ['limb', limb(line, [0.2, 0.2, 0.1])], ['lathe', lathe([[0, 0], [1, 0], [1, 1], [0, 1]])],
  ] as const)('%s', (_, g) => { expect(inside(g)).toBe(0) })
})
