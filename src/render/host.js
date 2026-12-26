// What a browser tells about the device it runs on. Which picture a device is given goes by it (quality.js), and so does what
// the site is told about how well it kept up (meter.js, stats.js). None of it names who is playing.

/** gl: of the canvas that is drawn into: it knows what the graphics card calls itself. */
export function host(gl) {
  const told = gl.getExtension('WEBGL_debug_renderer_info');
  return {
    coarse: matchMedia('(pointer: coarse)').matches, // it is held in the hand (no mouse)
    memory: navigator.deviceMemory || 0, // GB, where the browser tells
    cores: navigator.hardwareConcurrency || 0, // of its processor
    card: String((told && gl.getParameter(told.UNMASKED_RENDERER_WEBGL)) || ''),
  };
}

/**
 * The same in the words the site counts by, with the size of the picture.
 *   screen   the window in the page's pixels, and how many of the screen's make one of them: '390x844@3'
 *   px       the picture as it is drawn: '585x1266'
 */
export function described(h, canvas) {
  const fine = Math.round((window.devicePixelRatio || 1) * 100) / 100;
  return { card: h.card.slice(0, 120), cores: h.cores, mem: h.memory, touch: h.coarse, screen: `${window.innerWidth}x${window.innerHeight}@${fine}`, px: `${canvas.width}x${canvas.height}` };
}
