// Entry point. With ?machine=<id> you are standing at that machine and playing it;
// without it you are in the arcade room, walking along the row to pick one.
const id = new URLSearchParams(location.search).get('machine');

function fail(e) {
  console.error(e);
  const box = document.createElement('div');
  box.id = 'fatal';
  const h = document.createElement('b');
  h.textContent = id ? `Could not start "${id}"` : 'Could not open the arcade';
  const p = document.createElement('pre');
  p.textContent = String(e?.message || e);
  const a = document.createElement('a');
  a.href = location.pathname;
  a.textContent = 'Back to the arcade';
  box.append(h, p, a);
  document.body.append(box);
}

if (id) import('./play.js').then((m) => m.boot(id)).catch(fail);
else import('./arcade.js').then((m) => m.startArcade()).catch(fail);
