// The end of every picture: light spreads from what shines (Glow), and the picture goes on the screen (Screen).
//
// three's own way is to add the glow to the picture in one pass over the whole screen and to bring that to the screen in a
// second one. Here the second one does both, which is a whole screen less to read and write in every picture: on a phone that
// is what a picture costs most. A phone also spreads the light on pictures half the size, with half as many steps: the same
// glow, as wide as before, for an eighth of the work.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputShader } from 'three/examples/jsm/shaders/OutputShader.js';

const KERNELS = [6, 10, 14, 18, 22]; // three's own: how far each of the five pictures is blurred, in its own pixels
const TONES = {
  [THREE.LinearToneMapping]: 'LINEAR_TONE_MAPPING', [THREE.ReinhardToneMapping]: 'REINHARD_TONE_MAPPING', [THREE.CineonToneMapping]: 'CINEON_TONE_MAPPING',
  [THREE.ACESFilmicToneMapping]: 'ACES_FILMIC_TONE_MAPPING', [THREE.AgXToneMapping]: 'AGX_TONE_MAPPING', [THREE.NeutralToneMapping]: 'NEUTRAL_TONE_MAPPING', [THREE.CustomToneMapping]: 'CUSTOM_TONE_MAPPING',
};

/** three's shaders are changed where they stand. If three changes them first, that must not pass unseen. */
function swap(text, from, to) {
  if (!text.includes(from)) throw new Error(`three has changed its shaders: render/glow.js looks for "${from}"`);
  return text.replace(from, to);
}

/**
 * The scene, drawn into the picture that the passes after it read. Nobody reads how deep it was, unless smoke has asked for
 * that (it brings a depthTexture): so the card is told that it need not keep it.
 *
 * With smooth edges every pixel is drawn as several samples, and those have done their work as soon as they have become one
 * colour. three keeps them all the same, and the depth of each, on everything but one headset: on a large screen that is some
 * 400 MB written for nothing in every picture, and was a fifth of what a picture cost.
 */
export class Draw extends RenderPass {
  render(renderer, write, read, ...more) {
    const to = this.renderToScreen ? null : read;
    if (to) to.resolveDepthBuffer = !!to.depthTexture;
    super.render(renderer, write, read, ...more);
    if (!to?.depthBuffer || renderer.getRenderTarget() !== to) return;
    const gl = renderer.getContext();
    const depth = to.stencilBuffer ? gl.DEPTH_STENCIL_ATTACHMENT : gl.DEPTH_ATTACHMENT;
    if (to.samples > 0) {
      this.many ??= gl.getParameter(gl.SAMPLES) > 0; // it is the samples that three leaves at hand, and not the finished picture. Asked once: the answer takes long
      if (this.many) gl.invalidateFramebuffer(gl.DRAW_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, depth]);
    } else if (!to.depthTexture) gl.invalidateFramebuffer(gl.FRAMEBUFFER, [depth]);
  }
}

/**
 * What is brighter than `threshold` spreads its light. The result is `texture`: Screen adds it to the picture.
 * scale: 1 as three does it, 0.5 on pictures half as large, blurred half as far in their own pixels, which looks the same.
 */
export class Glow extends UnrealBloomPass {
  constructor(strength, radius, threshold, scale = 1) {
    super(new THREE.Vector2(256, 256), strength, radius, threshold);
    this.scale = scale;
    const high = this.materialHighPassFilter;
    this.highPassUniforms.smoothWidth.value = threshold; // little by little, or the edge of a glow would flicker
    high.fragmentShader = swap(high.fragmentShader, 'luminance( texel.xyz )', 'max( texel.r, max( texel.g, texel.b ) )'); // a blue lamp glows as well as a yellow one
    if (scale < 1) {
      for (const m of this.separableBlurMaterials) m.dispose();
      this.separableBlurMaterials = KERNELS.map((k) => this._getSeparableBlurMaterial(Math.max(2, Math.round(k * scale))));
      // one pixel here is sixteen of the picture: it looks at all of them, or a small lamp would flicker as it moves
      this.highPassUniforms.uStep = { value: new THREE.Vector2() };
      const four = 'uniform sampler2D tDiffuse;\nuniform vec2 uStep;\nvec4 four( vec2 at ) { return clamp( texture2D( tDiffuse, at ), 0.0, 65504.0 ); }';
      high.fragmentShader = swap(swap(high.fragmentShader, 'uniform sampler2D tDiffuse;', four), 'clamp( texture2D( tDiffuse, vUv ), 0.0, 65504.0 )',
        '0.25 * ( four( vUv + uStep ) + four( vUv - uStep ) + four( vUv + vec2( uStep.x, - uStep.y ) ) + four( vUv - vec2( uStep.x, - uStep.y ) ) )');
    }
  }
  get texture() {
    return this.renderTargetsHorizontal[0].texture;
  }
  setSize(w, h) {
    super.setSize(Math.max(64, w * this.scale), Math.max(64, h * this.scale));
    this.highPassUniforms.uStep?.value.set(1 / w, 1 / h);
  }
  // three's own, without its last step, which Screen does
  render(renderer, write, read) {
    const quad = this._fsQuad;
    const clear = renderer.autoClear;
    renderer.getClearColor(this._oldClearColor);
    this._oldClearAlpha = renderer.getClearAlpha();
    renderer.autoClear = false;
    renderer.setClearColor(this.clearColor, 0);
    const draw = (material, to) => {
      quad.material = material;
      renderer.setRenderTarget(to);
      renderer.clear();
      quad.render(renderer);
    };
    this.highPassUniforms.tDiffuse.value = read.texture;
    this.highPassUniforms.luminosityThreshold.value = this.threshold;
    draw(this.materialHighPassFilter, this.renderTargetBright);
    let from = this.renderTargetBright;
    for (let i = 0; i < this.nMips; i++) {
      const u = this.separableBlurMaterials[i].uniforms;
      u.colorTexture.value = from.texture;
      u.direction.value = UnrealBloomPass.BlurDirectionX;
      draw(this.separableBlurMaterials[i], this.renderTargetsHorizontal[i]);
      u.colorTexture.value = this.renderTargetsHorizontal[i].texture;
      u.direction.value = UnrealBloomPass.BlurDirectionY;
      draw(this.separableBlurMaterials[i], (from = this.renderTargetsVertical[i]));
    }
    const u = this.compositeMaterial.uniforms;
    u.bloomStrength.value = this.strength;
    u.bloomRadius.value = this.radius;
    u.bloomTintColors.value = this.bloomTintColors;
    draw(this.compositeMaterial, this.renderTargetsHorizontal[0]);
    renderer.setClearColor(this._oldClearColor, this._oldClearAlpha);
    renderer.autoClear = clear;
  }
}

// how a picture's numbers become those of the screen, with nothing read that was not read before
const EDGE = 'uniform sampler2D tDiffuse;\nuniform sampler2D tGlow;\nuniform float uEdge;';
const DARKEN = 'vec2 fromMiddle = vUv - 0.5;\ngl_FragColor.rgb *= 1.0 - uEdge * smoothstep( 0.1, 0.62, dot( fromMiddle, fromMiddle ) );';
// a screen has 256 steps of brightness, and in a dark room the steps of a slow gradient show as bands: each pixel is rounded up or down by its place
const FINE = 'gl_FragColor.rgb += ( fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) - 0.5 ) / 255.0;';

/**
 * The picture, with the light that `glow` has spread, in the colours of the screen. edge: how much darker the corners are
 * than the middle, as through a lens (0: not at all), which draws the eye to the table.
 */
export class Screen extends Pass {
  constructor(glow, edge = 0) {
    super();
    this.glow = glow;
    this.needsSwap = false; // or every other picture would be drawn into the first target
    this.uniforms = { tDiffuse: { value: null }, tGlow: { value: null }, toneMappingExposure: { value: 1 }, uEdge: { value: edge } };
    this.material = new THREE.RawShaderMaterial({
      name: 'Screen',
      uniforms: this.uniforms,
      vertexShader: OutputShader.vertexShader,
      fragmentShader: swap(swap(swap(OutputShader.fragmentShader, 'uniform sampler2D tDiffuse;', EDGE),
        'gl_FragColor = texture2D( tDiffuse, vUv );', `gl_FragColor = vec4( texture2D( tDiffuse, vUv ).rgb, 1.0 );\n#ifdef GLOW\ngl_FragColor.rgb += texture2D( tGlow, vUv ).rgb;\n#endif\n${DARKEN}`), // opaque: what is in alpha is not for the page (the floor of a room keeps there how far it is a mirror), or its black would show through
        'gl_FragColor = sRGBTransferOETF( gl_FragColor );', `gl_FragColor = sRGBTransferOETF( gl_FragColor );\n${FINE}`),
      depthTest: false,
      depthWrite: false,
    });
    this.quad = new FullScreenQuad(this.material);
    this.key = '';
  }
  render(renderer, write, read) {
    const glows = this.glow.enabled;
    this.uniforms.tDiffuse.value = read.texture;
    this.uniforms.tGlow.value = glows ? this.glow.texture : null;
    this.uniforms.toneMappingExposure.value = renderer.toneMappingExposure;
    const key = `${renderer.outputColorSpace} ${renderer.toneMapping} ${glows}`;
    if (key !== this.key) {
      this.key = key;
      const d = (this.material.defines = {});
      if (THREE.ColorManagement.getTransfer(renderer.outputColorSpace) === THREE.SRGBTransfer) d.SRGB_TRANSFER = '';
      if (TONES[renderer.toneMapping]) d[TONES[renderer.toneMapping]] = '';
      if (glows) d.GLOW = '';
      this.material.needsUpdate = true;
    }
    renderer.setRenderTarget(this.renderToScreen ? null : write);
    this.quad.render(renderer);
  }
  dispose() {
    this.material.dispose();
    this.quad.dispose();
  }
}
