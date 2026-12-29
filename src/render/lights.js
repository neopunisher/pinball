// Lights that cannot reach a spot are not worked out for it. three.js works out the whole gleam of every lamp for every pixel, also of
// one that is off, too far away or behind the surface, and then multiplies it by nothing. A table has up to a dozen lamps that only
// flash now and then (a game cannot add one while it runs: all shaders would be made anew), and under lacquer each is worked out twice,
// so that most of a picture went into light that is not there. What is left out here is exactly nothing: no pixel changes.
//
// Import this before a material is first drawn; it changes the piece of GLSL that all of three's materials share.
import { ShaderChunk } from 'three';

const DONE = 'reaches(';

/** Whether a light that is on, and near enough, falls on the front of the surface or of the lacquer over it. */
const REACHES = `
#ifndef REACHES
#define REACHES
bool reaches( const in IncidentLight light, const in vec3 normal, const in vec3 coat ) {
	#ifdef USE_CLEARCOAT
		if ( dot( coat, light.direction ) > 0.0 ) return light.visible;
	#endif
	return light.visible && dot( normal, light.direction ) > 0.0;
}
#endif
`;

/** The same GLSL with the test in front of each light. Throws if three.js has changed so much that there is nothing to put it before. */
export function sparing(begin) {
  if (begin.includes(DONE)) return begin;
  let n = 0;
  const out = begin.replace(/\bRE_Direct\( directLight, /g, (call) => { n++; return `if ( reaches( directLight, geometryNormal, geometryClearcoatNormal ) ) ${call}`; });
  if (n < 3) throw new Error('lights.js: three.js lights its materials in another way now');
  return out;
}

/** Nor is it worked out how far away a point light is that is off. */
const OFF = `if ( pointLight.color == vec3( 0.0 ) ) { light.direction = vec3( 0.0, 1.0, 0.0 ); light.color = vec3( 0.0 ); light.visible = false; return; }`;
const HOW_FAR = 'vec3 lVector = pointLight.position - geometryPosition;';

if (!ShaderChunk.lights_fragment_begin.includes(DONE)) {
  ShaderChunk.lights_fragment_begin = sparing(ShaderChunk.lights_fragment_begin);
  ShaderChunk.lights_pars_begin = ShaderChunk.lights_pars_begin.replace(HOW_FAR, `${OFF}\n\t\t${HOW_FAR}`) + REACHES;
}
