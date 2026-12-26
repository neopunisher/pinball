// The decision desk: every time the needle is decided it calls a race of the 2026 midterm elections, for whoever really won
// it, and keeps the tally on the two arcs over the needle. Five calls to a side light that side's kickback; the fifteenth in
// all is worth an extra ball. After a call the needle leans the other way for a while: the count goes on.
// Names, states and results only, both parties alike.
const BLUE = '#2f7bff';
const RED = '#ff3b45';
const CALL = 5000; // points for the first call of a ball,
const MORE = 1500; // and so many more for each that follows it
const EXTRA = 15; // calls for the extra ball
const STATE = 2500; // points for a race called on the plate
const POT = 500000; // the jackpot of the third party, at first,
const GROW = 10000; // and by how much every call makes it grow
const GOLD = '#ffd34a';
// the states in the order in which they are on the plate; where each has its tile; what was decided there: race, who, side, and its name
const CODES = 'AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' ');
const TILES = {AK:[0,0],ME:[10,0],VT:[9,1],NH:[10,1],WA:[0,2],ID:[1,2],MT:[2,2],ND:[3,2],MN:[4,2],IL:[5,2],WI:[5,1],MI:[6,2],NY:[8,2],RI:[9,3],MA:[9,2],OR:[0,3],NV:[1,3],WY:[2,3],SD:[3,3],IA:[4,3],IN:[5,3],OH:[6,3],PA:[7,3],NJ:[8,3],CT:[10,3],CA:[0,4],UT:[1,4],CO:[2,4],NE:[3,4],MO:[4,4],KY:[5,4],WV:[6,4],VA:[7,4],MD:[8,4],DE:[9,4],AZ:[1,5],NM:[2,5],KS:[3,5],AR:[4,5],TN:[5,5],NC:[6,5],SC:[7,5],OK:[3,6],LA:[4,6],MS:[5,6],AL:[6,6],GA:[7,6],HI:[0,7],TX:[3,7],FL:[8,7]};
const RACES = new Map([
  ['AL', ['ALABAMA SENATE', 'BARRY MOORE', 'right', 'ALABAMA']],
  ['AK', ['ALASKA GOVERNOR', 'JONATHAN KREISS-TOMKINS', 'left', 'ALASKA']],
  ['AZ', ['ARIZONA GOVERNOR', 'KATIE HOBBS', 'left', 'ARIZONA']],
  ['AR', ['ARKANSAS SENATE', 'TOM COTTON', 'right', 'ARKANSAS']],
  ['CA', ['CALIFORNIA GOVERNOR', 'XAVIER BECERRA', 'left', 'CALIFORNIA']],
  ['CO', ['COLORADO SENATE', 'JOHN HICKENLOOPER', 'left', 'COLORADO']],
  ['CT', ['CONNECTICUT GOVERNOR', 'NED LAMONT', 'left', 'CONNECTICUT']],
  ['DE', ['DELAWARE SENATE', 'CHRIS COONS', 'left', 'DELAWARE']],
  ['FL', ['FLORIDA SENATE', 'ASHLEY MOODY', 'right', 'FLORIDA']],
  ['GA', ['GEORGIA SENATE', 'JON OSSOFF', 'left', 'GEORGIA']],
  ['HI', ['HAWAII GOVERNOR', 'JOSH GREEN', 'left', 'HAWAII']],
  ['ID', ['IDAHO SENATE', 'JIM RISCH', 'right', 'IDAHO']],
  ['IL', ['ILLINOIS SENATE', 'JULIANA STRATTON', 'left', 'ILLINOIS']],
  ['IN', ['INDIANA SECRETARY OF STATE', 'BEAU BAYH', 'left', 'INDIANA']],
  ['IA', ['IOWA SENATE', 'JOSH TUREK', 'left', 'IOWA']],
  ['KS', ['KANSAS SENATE', 'ADAM HAMILTON', 'left', 'KANSAS']],
  ['KY', ['KENTUCKY SENATE', 'ANDY BARR', 'right', 'KENTUCKY']],
  ['LA', ['LOUISIANA SENATE', 'JULIA LETLOW', 'right', 'LOUISIANA']],
  ['ME', ['MAINE SENATE', 'TROY JACKSON', 'left', 'MAINE']],
  ['MD', ['MARYLAND GOVERNOR', 'WES MOORE', 'left', 'MARYLAND']],
  ['MA', ['MASSACHUSETTS SENATE', 'ED MARKEY', 'left', 'MASSACHUSETTS']],
  ['MI', ['MICHIGAN SENATE', 'ABDUL EL-SAYED', 'left', 'MICHIGAN']],
  ['MN', ['MINNESOTA SENATE', 'PEGGY FLANAGAN', 'left', 'MINNESOTA']],
  ['MS', ['MISSISSIPPI SENATE', 'SCOTT COLOM', 'left', 'MISSISSIPPI']],
  ['MO', ['MISSOURI AUDITOR', 'SCOTT FITZPATRICK', 'right', 'MISSOURI']],
  ['MT', ['MONTANA SENATE', 'KURT ALME', 'right', 'MONTANA']],
  ['NE', ['NEBRASKA SENATE', 'PETE RICKETTS', 'right', 'NEBRASKA']],
  ['NV', ['NEVADA GOVERNOR', 'AARON FORD', 'left', 'NEVADA']],
  ['NH', ['NEW HAMPSHIRE SENATE', 'CHRIS PAPPAS', 'left', 'NEW HAMPSHIRE']],
  ['NJ', ['NEW JERSEY SENATE', 'CORY BOOKER', 'left', 'NEW JERSEY']],
  ['NM', ['NEW MEXICO SENATE', 'BEN RAY LUJÁN', 'left', 'NEW MEXICO']],
  ['NY', ['NEW YORK GOVERNOR', 'KATHY HOCHUL', 'left', 'NEW YORK']],
  ['NC', ['NORTH CAROLINA SENATE', 'ROY COOPER', 'left', 'NORTH CAROLINA']],
  ['ND', ['NORTH DAKOTA HOUSE', 'JULIE FEDORCHAK', 'right', 'NORTH DAKOTA']],
  ['OH', ['OHIO SENATE', 'SHERROD BROWN', 'left', 'OHIO']],
  ['OK', ['OKLAHOMA SENATE', 'KEVIN HERN', 'right', 'OKLAHOMA']],
  ['OR', ['OREGON SENATE', 'JEFF MERKLEY', 'left', 'OREGON']],
  ['PA', ['PENNSYLVANIA GOVERNOR', 'JOSH SHAPIRO', 'left', 'PENNSYLVANIA']],
  ['RI', ['RHODE ISLAND SENATE', 'JACK REED', 'left', 'RHODE ISLAND']],
  ['SC', ['SOUTH CAROLINA SENATE', 'ANNIE ANDREWS', 'left', 'SOUTH CAROLINA']],
  ['SD', ['SOUTH DAKOTA SENATE', 'MIKE ROUNDS', 'right', 'SOUTH DAKOTA']],
  ['TN', ['TENNESSEE SENATE', 'BILL HAGERTY', 'right', 'TENNESSEE']],
  ['TX', ['TEXAS GOVERNOR', 'GINA HINOJOSA', 'left', 'TEXAS']],
  ['UT', ['UTAH HOUSE 1', 'BEN MCADAMS', 'left', 'UTAH']],
  ['VT', ['VERMONT GOVERNOR', 'PHIL SCOTT', 'right', 'VERMONT']],
  ['VA', ['VIRGINIA SENATE', 'MARK WARNER', 'left', 'VIRGINIA']],
  ['WA', ['WASHINGTON HOUSE 3', 'MARIE GLUESENKAMP PEREZ', 'left', 'WASHINGTON']],
  ['WV', ['WEST VIRGINIA SENATE', 'SHELLEY MOORE CAPITO', 'right', 'WEST VIRGINIA']],
  ['WI', ['WISCONSIN GOVERNOR', 'DAVID CROWLEY', 'left', 'WISCONSIN']],
  ['WY', ['WYOMING SENATE', 'HARRIET HAGEMAN', 'right', 'WYOMING']],
]);
const LEAN = 0.3; // how far the needle leans the other way after a call
const LEFT = [
  ['OHIO SENATE', 'SHERROD BROWN'],
  ['NORTH CAROLINA SENATE', 'ROY COOPER'],
  ['GEORGIA SENATE', 'JON OSSOFF'],
  ['MAINE SENATE', 'TROY JACKSON'],
  ['OHIO GOVERNOR', 'AMY ACTON'],
  ['MICHIGAN SENATE', 'ABDUL EL-SAYED'],
  ['IOWA SENATE', 'JOSH TUREK'],
  ['ARIZONA GOVERNOR', 'KATIE HOBBS'],
  ['KANSAS SENATE', 'ADAM HAMILTON'],
  ['WISCONSIN GOVERNOR', 'DAVID CROWLEY'],
  ['MINNESOTA SENATE', 'PEGGY FLANAGAN'],
  ['SOUTH CAROLINA SENATE', 'ANNIE ANDREWS'],
  ['PENNSYLVANIA GOVERNOR', 'JOSH SHAPIRO'],
  ['NEW HAMPSHIRE SENATE', 'CHRIS PAPPAS'],
  ['GEORGIA GOVERNOR', 'KEISHA LANCE BOTTOMS'],
  ['TEXAS GOVERNOR', 'GINA HINOJOSA'],
  ['ILLINOIS SENATE', 'JULIANA STRATTON'],
  ['MICHIGAN GOVERNOR', 'JOCELYN BENSON'],
  ['VIRGINIA SENATE', 'MARK WARNER'],
  ['NEVADA GOVERNOR', 'AARON FORD'],
  ['IOWA GOVERNOR', 'ROB SAND'],
  ['NEW JERSEY SENATE', 'CORY BOOKER'],
  ['CALIFORNIA GOVERNOR', 'XAVIER BECERRA'],
  ['KANSAS GOVERNOR', 'CINDY HOLSCHER'],
  ['COLORADO SENATE', 'JOHN HICKENLOOPER'],
  ['NEW YORK GOVERNOR', 'KATHY HOCHUL'],
  ['NEW MEXICO SENATE', 'BEN RAY LUJÁN'],
  ['MINNESOTA GOVERNOR', 'AMY KLOBUCHAR'],
  ['OREGON SENATE', 'JEFF MERKLEY'],
  ['MARYLAND GOVERNOR', 'WES MOORE'],
  ['MASSACHUSETTS SENATE', 'ED MARKEY'],
  ['ALASKA GOVERNOR', 'JONATHAN KREISS-TOMKINS'],
  ['DELAWARE SENATE', 'CHRIS COONS'],
  ['NEW MEXICO GOVERNOR', 'DEB HAALAND'],
  ['RHODE ISLAND SENATE', 'JACK REED'],
  ['COLORADO GOVERNOR', 'PHIL WEISER'],
  ['ILLINOIS GOVERNOR', 'JB PRITZKER'],
  ['MAINE GOVERNOR', 'HANNAH PINGREE'],
  ['CONNECTICUT GOVERNOR', 'NED LAMONT'],
  ['MASSACHUSETTS GOVERNOR', 'MAURA HEALEY'],
  ['OREGON GOVERNOR', 'TINA KOTEK'],
  ['HAWAII GOVERNOR', 'JOSH GREEN'],
  ['RHODE ISLAND GOVERNOR', 'HELENA FOULKES'],
];
const RIGHT = [
  ['NEW HAMPSHIRE GOVERNOR', 'KELLY AYOTTE'],
  ['FLORIDA SENATE', 'ASHLEY MOODY'],
  ['MONTANA SENATE', 'KURT ALME'],
  ['SOUTH CAROLINA GOVERNOR', 'ALAN WILSON'],
  ['NEBRASKA SENATE', 'PETE RICKETTS'],
  ['TENNESSEE GOVERNOR', 'MARSHA BLACKBURN'],
  ['KENTUCKY SENATE', 'ANDY BARR'],
  ['ARKANSAS GOVERNOR', 'SARAH HUCKABEE SANDERS'],
  ['ALABAMA SENATE', 'BARRY MOORE'],
  ['VERMONT GOVERNOR', 'PHIL SCOTT'],
  ['WEST VIRGINIA SENATE', 'SHELLEY MOORE CAPITO'],
  ['OKLAHOMA GOVERNOR', 'MIKE MAZZEI'],
  ['ARKANSAS SENATE', 'TOM COTTON'],
  ['ALABAMA GOVERNOR', 'TOMMY TUBERVILLE'],
  ['OKLAHOMA SENATE', 'KEVIN HERN'],
  ['IDAHO GOVERNOR', 'BRAD LITTLE'],
  ['TENNESSEE SENATE', 'BILL HAGERTY'],
  ['NEBRASKA GOVERNOR', 'JIM PILLEN'],
  ['SOUTH DAKOTA SENATE', 'MIKE ROUNDS'],
  ['WYOMING GOVERNOR', 'ERIC BARLOW'],
  ['IDAHO SENATE', 'JIM RISCH'],
  ['SOUTH DAKOTA GOVERNOR', 'LARRY RHODEN'],
  ['WYOMING SENATE', 'HARRIET HAGEMAN'],
];
// the races that have a chapter: which side they go to, and what is said when it is done
const OWN = new Map([
  ['texas', ['left', 'JAMES TALARICO', 'WINS TEXAS (D)']],
  ['florida', ['right', 'BYRON DONALDS', 'WINS FLORIDA (R)']],
  ['alaska', ['left', 'MARY PELTOLA', 'WINS ALASKA (D)']],
  ['louisiana', ['right', 'JULIA LETLOW', 'WINS LOUISIANA (R)']],
  ['mississippi', ['left', 'SCOTT COLOM', 'WINS MISSISSIPPI (D)']],
]);
export default {
  id: 'decision-desk',
  name: 'Decision Desk',
  kind: 'feature',
  description: 'Calls a race of the 2026 midterms whenever the needle is decided, and keeps the tally of both sides.',
  setup(api) {
    const { lamps } = api;
    // of each player: races called on either side, and how many lamps of the tally are lit
    const own = () => api.own(() => ({ blue: 0, red: 0, third: 0, lampsL: 0, lampsR: 0, calls: 0, extra: false, tour: 0, done: [], won: [], list: [], pot: POT }));
    const money = (n) => n.toLocaleString('en-US');
    let first = 35; // the state that a game begins with: Texas, then another one in every game
    let chapter = null;
    let news = 0; // which bulletin is on the screens
    // 17 has no divisor in common with 50: every state comes once before any comes again
    const code = () => (chapter === 'texas' ? 'TX' : CODES[+((first + 17 * own().tour) % CODES.length)]);
    /** What the big screens in the room show: all of it, every time. */
    const screens = (more) => {
      const me = own();
      const id = code();
      const face = api.part('plate').state?.cfg.faces?.[+CODES.indexOf(id)];
      api.emit('screens', {
        title: 'ELECTION NIGHT', colors: { left: BLUE, right: RED, third: GOLD },
        sides: [{ name: 'BLUE', side: 'left', n: me.blue }, { name: 'THIRD PARTY', side: 'third', n: me.third }, { name: 'RED', side: 'right', n: me.red }],
        list: me.list, pot: { name: 'THIRD PARTY JACKPOT', text: money(me.pot), note: '1% CHANCE' },
        map: { cells: TILES, won: me.won, now: id, text: me.tour + ' OF 50', name: face?.text, picture: face?.picture }, ...more,
      });
    };
    /** A race is called: it goes on the list and the map, and has the screens for itself for a moment. */
    const called = (race, who, side, note = 'RACE CALLED') => {
      const me = own();
      const party = side === 'left' ? ' (D)' : side === 'right' ? ' (R)' : '';
      const id = CODES.find((c) => race.startsWith(RACES.get(c)[3] + ' '));
      if (side !== 'third') {
        if (!me.done.includes(race)) me.done.push(race);
        if (side === 'left') me.blue += 1; else me.red += 1;
        me.pot += GROW;
        if (id) me.won.push([id, side]);
      }
      me.list = [{ who: who + party, what: race, side }, ...me.list].slice(0, 3);
      const mine = ++news;
      screens({ news: { who: who + party, what: race, side, note }, cheer: side });
      api.after(side === 'third' ? 6 : 2.6, () => { if (mine === news) screens(); });
    };
    /** The state whose turn it is comes in, and leans away from the side that won it: the next ball tips it there. */
    const turn = () => {
      const id = code();
      const goes = id === 'TX' ? 'left' : RACES.get(id)[2];
      api.part('plate').on({ face: CODES.indexOf(id), won: null, side: goes === 'left' ? 'right' : 'left' });
      screens();
    };
    /** One in a hundred: neither blue nor red. Nobody's race is given away, the real result still comes. */
    const jackpot = (e) => {
      const me = own();
      const pot = me.pot;
      me.pot = POT;
      me.third += 1;
      api.score.add(pot, 'third', { x: e.x, y: e.y });
      api.audio.play('landslide');
      api.hud.message('THIRD PARTY WINS  JACKPOT ' + money(pot), 5200, 6);
      api.fx.popup(e.x, e.y + 8, 'JACKPOT', { color: GOLD, size: 6 });
      api.fx.burst(e.x, e.y, 3, GOLD, 60);
      glow('third', 6);
      called('JACKPOT ' + money(pot), 'THIRD PARTY', 'third', '1 IN 100');
    };
    let streak = 0; // calls with this ball
    let story = false; // a chapter is running
    let warned = 0;

    api.audio.define('bulletin', (a, p) => {
      const up = p.side === 'right' ? 2 : 0;
      for (const [i, n] of [0, 0, 0, 4].entries()) a.tone({ type: 'sawtooth', f: a.note(n + up, 1), dur: i === 3 ? 0.42 : 0.07, a: 0.008, gain: 0.05, t: i * 0.1 });
      for (const [i, n] of [2, 4].entries()) a.tone({ type: 'triangle', f: a.note(n + up, 1), dur: 0.42, a: 0.01, gain: 0.07, t: 0.3 + i * 0.01 });
    });
    api.audio.define('teletype', (a) => { for (let i = 0; i < 7; i++) a.noise({ f: 2600 + 500 * (i % 3), q: 5, dur: 0.014, gain: 0.12, t: i * 0.048 }); });

    const tally = () => {
      const me = own();
      for (let i = 1; i <= 5; i++) {
        lamps.set('callL' + i, i <= me.lampsL);
        lamps.set('callR' + i, i <= me.lampsR);
      }
    };
    api.audio.define('landslide', (a) => {
      for (const [i, n] of [0, 2, 4, 7, 9, 11, 14].entries()) a.tone({ type: 'triangle', f: a.note(n, 1), dur: 0.5, a: 0.01, gain: 0.16, t: i * 0.09 });
      for (const n of [0, 4, 7]) a.tone({ type: 'sawtooth', f: a.note(n, 0), dur: 1.4, a: 0.03, gain: 0.05, t: 0.66 });
    });
    const glow = (side, sec) => {
      const color = side === 'third' ? GOLD : side === 'left' ? BLUE : RED;
      api.lights.gi(1, side === 'third' ? '#ffe28a' : side === 'left' ? '#a8c8ff' : '#ffb4b4');
      api.lights.flash(side === 'left' ? 'blue' : 'red', 0.6);
      api.room({ color, level: 0.9, haze: 0.25 }, 0.25);
      api.after(sec, () => { api.lights.gi(1, null); api.room(null, 0.8); });
    };
    /** One more for that side. Says whether it was the fifth. */
    const add = (side, x, y) => {
      const me = own();
      const left = side === 'left';
      me.calls += 1;
      const n = (left ? me.lampsL : me.lampsR) + 1;
      if (left) me.lampsL = n; else me.lampsR = n;
      tally();
      lamps.flash((left ? 'callL' : 'callR') + n, 1);
      if (me.calls >= EXTRA && !me.extra) { me.extra = true; api.after(2.6, () => api.ball.extra('FIFTEEN CALLS  EXTRA BALL')); }
      if (n < 5) return false;
      api.after(1.6, () => { const it = own(); if (left) it.lampsL = 0; else it.lampsR = 0; tally(); });
      api.score.add(20000, 'desk', { x, y });
      api.part(left ? 'kickL' : 'kickR').on();
      api.after(1.7, () => api.hud.message((left ? 'FIVE BLUE CALLS' : 'FIVE RED CALLS') + '  KICKBACK LIT  20,000', 2000, 3));
      return true;
    };

    api.on('needle', (e) => {
      if (e.phase === 'free') { api.part('forecast').on({ home: story || e.side === 'middle' ? 0 : e.side === 'left' ? LEAN : -LEAN }); return; }
      if (e.phase !== 'call' || !e.ball) return;
      if (e.side === 'middle') { jackpot(e); return; }
      const me = own();
      const left = e.side === 'left';
      const list = left ? LEFT : RIGHT;
      const [race, who] = list.find((o) => !me.done.includes(o[0])) || list[+((left ? me.blue : me.red) % list.length)];
      called(race, who, e.side);
      streak += 1;
      const pts = CALL + MORE * (streak - 1);
      api.score.add(pts, 'call', { x: e.x, y: e.y });
      api.audio.play('bulletin', { side: e.side });
      api.hud.message(race + '  ' + who + (left ? ' (D)' : ' (R)'), 2300, story ? 2 : 4);
      api.fx.popup(e.x, e.y + 9, 'CALLED', { color: left ? BLUE : RED, size: 3.4 });
      glow(e.side, 2.2);
      add(e.side, e.x, e.y);
    });
    api.on('ballot', (e) => {
      if (e.phase === 'pack') {
        api.audio.play('teletype');
        api.hud.message(e.count * 10 + ' BALLOTS IN  CAST THEM AT THE BOX', 1700, 2);
      } else if (e.phase === 'cast') {
        api.hud.message(e.count + (e.count === 1 ? ' BALLOT' : ' BALLOTS') + ' CAST', 1300, 2);
        if (e.count >= 10) api.fx.popup(e.x, e.y + 4, e.count + ' VOTES', { color: '#fff6e4', size: 3 });
      } else if (e.phase === 'box' && warned < 2) { warned += 1; api.hud.message('EMPTY BOX  SWEEP UP SOME BALLOTS', 1300, 1); }
    });
    api.on('seesaw', (e) => {
      if (!e.ball) return;
      if (e.phase === 'third') { jackpot(e); return; }
      if (e.phase !== 'tip') return;
      if (chapter === 'texas') { // it falls back by itself, until it has gone blue often enough
        api.hud.message(e.side === 'left' ? 'TEXAS TIPS BLUE' : 'TEXAS TIPS RED', 900, 1);
        api.after(1.3, () => { if (chapter === 'texas') turn(); });
        return;
      }
      const me = own();
      const [race, who, side] = RACES.get(code());
      if (e.side !== side || me.turning) return;
      me.turning = true;
      me.tour += 1;
      const n = me.tour;
      api.part('plate').on({ won: side });
      api.score.add(STATE, 'state', { x: e.x, y: e.y });
      api.audio.play('bulletin', { side });
      called(race, who, side);
      api.hud.message(race + '  ' + who + (side === 'left' ? ' (D)' : ' (R)'), 1900, story ? 2 : 3);
      if (n === 50) { api.score.add(250000, 'fifty', { x: e.x, y: e.y }); api.after(2, () => api.hud.message('ALL FIFTY STATES  250,000', 3000, 5)); }
      else if (n % 10 === 0) { api.score.add(10000, 'ten', { x: e.x, y: e.y }); api.after(2, () => api.hud.message(n + ' OF 50 STATES  10,000', 1800, 3)); }
      api.after(1.7, () => { me.turning = false; turn(); });
    });
    api.on('chapter', (e) => {
      story = e.phase === 'start';
      const was = chapter;
      chapter = story ? e.id : null;
      if (was === 'texas' || chapter === 'texas') api.after(0.4, turn);
      if (story) { api.audio.play('teletype'); return; }
      const race = e.phase === 'complete' && OWN.get(e.id);
      if (!race) return;
      const [side, who, what] = race;
      api.audio.play('bulletin', { side });
      api.after(2.9, () => api.hud.message(who + '  ' + what, 2800, 5));
      glow(side, 4);
      called(e.id.toUpperCase() + (e.id === 'florida' ? ' GOVERNOR' : ' SENATE'), who, side);
      add(side, 26, 62);
    });

    const fresh = () => { streak = 0; warned = 0; api.after(0.05, tally); };
    api.on('game:start', () => { fresh(); chapter = null; first = (35 + 7 * (api.game.nth + 1)) % CODES.length; api.after(0.05, turn); });
    api.on('player', () => api.after(0.05, () => { own().turning = false; tally(); turn(); }));
    api.on('skin', () => api.after(0.05, () => screens())); // the room is new
    api.on('ball:ready', (e) => { if (!e.relaunch) fresh(); });
    api.on('game:over', () => { story = false; chapter = null; screens({ cheer: 'all' }); api.room(null); api.lights.gi(1, null); });
    api.cleanup(() => api.lights.gi(1, null));
  },
};
