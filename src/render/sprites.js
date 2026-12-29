// Two little things that whatever glows, sparks or hangs in the air is made of.
import * as THREE from 'three';

/** A square from -1 to 1, of which as many copies are drawn as you give it numbers for: setAttribute(name, an InstancedBufferAttribute), instanceCount. */
export function sprites() {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}

/** The vertex shader of a flat piece whose picture is worked out: `at` tells the fragment shader where on it a pixel lies. */
export const FLAT = 'varying vec2 at; void main() { at = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
