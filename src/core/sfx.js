// Maps physics/game events onto audio voices. Loudness and timbre come from the
// event payload (impact speed, flipper swing, spinner rate), so the sound is the
// physics, not a canned sample per event.
export function bindSfx({ bus, audio, physics, game, layout }) {
  const pan = (x) => Math.max(-1, Math.min(1, ((x ?? layout.width / 2) / layout.width - 0.5) * 1.6));
  const on = (n, f) => bus.on(n, f, 'sfx');
  let noteIdx = 0;
  const lastStyle = new Map(); // ball id → last ride surface, to tell a wire-rail exit from a plastic one

  on('impact', (e) => {
    if (e.kind === 'wall' && /^sling/.test(e.id || '') ) return;
    const mat = e.kind === 'ball' || e.kind === 'plunger' ? 'metal' : e.kind === 'flipper' ? 'rubber' : e.mat;
    audio.play('impact', { mat, speed: e.speed, pan: pan(e.x) });
  });
  on('flipper', (e) => audio.play(e.dir === 'up' ? 'flipperUp' : 'flipperDown', { pan: e.key === 'left' ? -0.5 : 0.5, minGap: 0.03 }));
  on('bumper', (e) => {
    audio.play('bumper', { pan: pan(e.x), minGap: 0.03 });
    audio.play('bell', { note: (noteIdx++ % 5) * 1, oct: 1, gain: 0.1, minGap: 0.04 });
  });
  on('sling', (e) => audio.play('sling', { pan: pan(e.x) }));
  on('standup', (e) => audio.play('standup', { pan: pan(e.x) }));
  on('drop', (e) => audio.play('dropHit', { pan: -0.7 }));
  on('drops:reset', () => audio.play('dropReset', { pan: -0.7 }));
  on('spinner', (e) => audio.play('spinner', { omega: Math.abs(e.omega), pan: 0.6, minGap: 0.02 }));
  on('rollover', (e) => audio.play('rollover', { pan: pan(e.x), note: ((e.def.id.charCodeAt(e.def.id.length - 1) || 0) % 5) + 2 }));
  on('kicker', () => audio.play('kicker', { pan: 0 }));
  on('eject', () => audio.play('eject', { pan: 0 }));
  on('plunger', (e) => {
    if (e.phase === 'fire') audio.play('plungerFire', { power: e.power, pan: 0.9 });
  });
  on('drain', () => audio.play('drain', { pan: 0 }));
  on('ramp', (e) => audio.play(e.phase === 'enter' ? 'rampEnter' : e.phase === 'fail' ? 'rampFail' : e.ball && lastStyle.get(e.ball.id) === 'wire' ? 'wireExit' : 'rampExit', { pan: pan(e.x) }));
  on('hole', (e) => audio.play('holeDrop', { pan: pan(e.x) }));
  on('tunnel', (e) => audio.play(e.phase === 'enter' ? 'tunnelEnter' : 'vuk', { pan: pan(e.x) }));
  on('bash', (e) => audio.play('bash', { pan: pan(e.x), speed: e.speed }));
  on('magnet', (e) => {
    if (e.phase === 'on') audio.play('magnetOn', { pan: pan(e.x) });
    else if (e.phase === 'grab') audio.play('magnetGrab', { pan: pan(e.x) });
    else if (e.phase === 'release') audio.play('magnetRelease', { pan: pan(e.x) });
  });
  on('entry', () => audio.play('initial'));
  on('tilt:warning', () => audio.play('nudge'));
  on('nudge', () => audio.play('nudge'));
  on('tilt', () => audio.play('tilt'));
  on('game:start', () => audio.play('start'));
  on('game:over', () => audio.play('gameOver'));
  on('score', (e) => {
    if (e.silent) {
      audio.play('bonusTick', { n: 2 });
      return;
    }
    if (e.points >= 2000) audio.play('bell', { note: 4, oct: 1, gain: 0.2 });
    else if (e.points >= 500) audio.play('bell', { note: 2, oct: 1, gain: 0.14 });
  });

  // per-frame: rolling noise per ball, plunger ratchet while pulling
  let lastPull = 0;
  on('frame', () => {
    for (const b of physics.balls) {
      if (b.held) { audio.rollUpdate(b.id, 0); continue; }
      const style = b.ride ? b.ride.style || 'ramp' : 'wood';
      if (b.ride && style === 'wire' && lastStyle.get(b.id) !== 'wire') audio.play('wireEnter', { pan: pan(b.x) }); // plastic ramp hands the ball to the wire rail
      if (b.ride) lastStyle.set(b.id, style);
      else if (!b.rideCool || b.rideCool <= 0) lastStyle.delete(b.id);
      audio.rollUpdate(b.id, b.ride ? Math.abs(b.ride.v) : Math.hypot(b.vx, b.vy), { surface: style, pan: pan(b.x) });
    }
    for (const m of physics.magnets) audio.hum(m.def.id, m.on ? (m.held ? 1.6 : 1) : 0);
    for (const id of audio.rolls.keys()) if (!physics.balls.some((b) => b.id === id)) audio.rollStop(id);
    const p = physics.plunger;
    if (p.pulling && p.pull - lastPull > 0.06) {
      audio.play('plungerPull', { pull: p.pull, pan: 0.9, minGap: 0.03 });
      lastPull = p.pull;
    }
    if (!p.pulling) lastPull = 0;
  });
}
