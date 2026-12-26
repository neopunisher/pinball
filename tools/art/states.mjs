// The outlines of the fifty states, drawn by hand from longitude and latitude, a couple of dozen points each: enough to know a
// state by its silhouette. Neighbours share the points of their border, so that they also fit together as one map.
import { r1 } from '../machines/lib.mjs';

/** 'x y  x y  ...' as [[x, y], ...]. */
const p = (s) => s.trim().split(/\s{2,}|\n/).map((q) => q.trim().split(' ').map(Number));
/** Some points of a border, and the same the other way round. */
const way = (s) => { const a = p(s); return [a, [...a].reverse()]; };

// rivers, crests and lines that two states have in common, each from its north or west end
const [columbia, columbiaBack] = way('-124.05 46.27  -123.5 46.25  -123.2 46.15  -122.85 46  -122.77 45.65  -122.25 45.55  -121.8 45.7  -121.2 45.65  -120.6 45.73  -119.3 45.93  -118.98 46  -116.92 46');
const [snake, snakeBack] = way('-116.92 46  -116.5 45.5  -116.85 45  -117.2 44.4  -117.03 43.85  -117.03 42');
const [bitterroot, bitterrootBack] = way('-116.05 49  -116.05 47.98  -115.72 47.45  -114.9 46.92  -114.33 46.65  -114.55 45.56  -113.95 45.7  -113.45 45.05  -113 44.45  -111.5 44.54  -111.05 44.48');
const [colorado, coloradoBack] = way('-114.04 36.2  -114.75 36.1  -114.7 35.5  -114.63 35');
const [lowerColorado, lowerColoradoBack] = way('-114.63 35  -114.57 34.8  -114.14 34.3  -114.43 34  -114.72 33.4  -114.53 33  -114.72 32.72');
const [redNorth, redNorthBack] = way('-97.23 49  -97.1 48  -96.85 47.5  -96.8 46.9  -96.56 45.94');
const [bigStone, bigStoneBack] = way('-96.56 45.94  -96.85 45.6  -96.45 45.3  -96.45 43.5');
const [sioux, siouxBack] = way('-96.45 43.5  -96.45 43.1  -96.6 42.85  -96.45 42.49');
const [niobrara, niobraraBack] = way('-104.05 43  -98.5 43  -97.9 42.8  -97 42.77  -96.45 42.49');
const [omaha, omahaBack] = way('-96.45 42.49  -96.1 41.7  -95.9 41.2  -95.77 40.58');
const [nemaha, nemahaBack] = way('-95.77 40.58  -95.3 40');
const [kansasCity, kansasCityBack] = way('-95.3 40  -94.9 39.75  -95.1 39.55  -94.6 39.12  -94.62 37');
const [redRiver, redRiverBack] = way('-100 34.56  -99.2 34.3  -98.1 34.13  -97.2 33.85  -96.5 33.8  -95.5 33.9  -94.48 33.64');
const [saintCroix, saintCroixBack] = way('-92.05 46.7  -92.3 46.65  -92.3 46.1  -92.87 45.6  -92.75 44.75  -91.9 44.3  -91.22 43.5');
const [dubuque, dubuqueBack] = way('-91.22 43.5  -91.15 42.9  -90.64 42.5');
const [davenport, davenportBack] = way('-90.64 42.5  -90.15 41.8  -91.05 41.2  -91.1 40.7  -91.42 40.38');
const [hannibal, hannibalBack] = way('-91.42 40.38  -91.5 40  -90.72 39.2  -90.65 38.9  -90.15 38.8  -90.2 38.4  -89.9 37.95  -89.5 37.3  -89.15 37');
const [desMoines, desMoinesBack] = way('-95.77 40.58  -91.73 40.6  -91.42 40.38');
const [bootheel, bootheelBack] = way('-94.62 36.5  -90.15 36.5  -90.37 36  -89.7 36');
const [memphis, memphisBack] = way('-89.7 36  -90.05 35.2  -90.3 35');
const [delta, deltaBack] = way('-90.3 35  -90.6 34.6  -90.9 34.1  -91.15 33.7  -91.17 33');
const [natchez, natchezBack] = way('-91.17 33  -91.1 32.2  -91.6 31.4  -91.6 31  -89.73 31  -89.85 30.67  -89.55 30.18');
const [sabine, sabineBack] = way('-94.04 33.02  -94.04 31.99  -93.85 31.6  -93.55 31.1  -93.7 30.3  -93.85 29.7');
const [iron, ironBack] = way('-90.4 46.55  -89.1 46.13  -88.1 45.9  -87.8 45.35  -87.6 45.1');
const [wabash, wabashBack] = way('-87.53 41.7  -87.53 39.35  -87.6 39  -87.5 38.5  -87.95 38  -88.05 37.8');
const [louisville, louisvilleBack] = way('-84.82 39.1  -85.4 38.7  -85.75 38.27  -86.3 38.1  -87.1 37.8  -88.05 37.8');
const [cairo, cairoBack] = way('-88.05 37.8  -88.1 37.5  -88.45 37.1  -89.15 37');
const [cincinnati, cincinnatiBack] = way('-82.6 38.4  -82.9 38.73  -83.7 38.65  -84.3 38.95  -84.82 39.1');
const [wheeling, wheelingBack] = way('-80.52 40.64  -80.67 40.2  -80.85 39.7  -81.5 39.37  -81.75 39  -82.2 38.6  -82.6 38.4');
const [cumberland, cumberlandBack] = way('-82.6 38.4  -82.6 38.15  -82 37.53');
const [bigSandy, bigSandyBack] = way('-82 37.53  -83.68 36.6');
const [tennessee, tennesseeBack] = way('-89.5 36.5  -88.07 36.5  -88.07 36.65  -83.68 36.6');
const [smoky, smokyBack] = way('-81.68 36.59  -81.7 36.35  -82 36.1  -82.6 36  -83.1 35.75  -84 35.4  -84.32 34.99');
const [columbus, columbusBack] = way('-85.61 34.98  -85.18 32.87  -85 32.3  -85.05 31.5  -85 31');
const [okefenokee, okefenokeeBack] = way('-85 31  -84.86 30.7  -82.2 30.55  -82.05 30.36  -82 30.75  -81.45 30.7');
const [savannah, savannahBack] = way('-83.11 35  -83.35 34.7  -82.9 34.45  -81.95 33.5  -81.5 33  -81.1 32.1  -80.9 32.03');
const [carolinas, carolinasBack] = way('-83.11 35  -82.3 35.2  -81.04 35.15  -80.93 35.1  -80.78 34.82  -79.67 34.8  -78.55 33.86');
const [mobile, mobileBack] = way('-88.2 35  -88.1 34.9  -88.47 31.9  -88.4 30.37');
const [allegheny, alleghenyBack] = way('-82 37.53  -81.7 37.2  -81.25 37.25  -80.3 37.5  -80.2 37.9  -79.65 38.55  -79.25 38.45  -78.87 38.77  -78.35 39.4  -77.83 39.13  -77.72 39.32');
const [potomacNorth, potomacNorthBack] = way('-79.48 39.72  -79.48 39.2  -78.75 39.58  -78.35 39.62  -77.72 39.32');
const [potomac, potomacBack] = way('-77.72 39.32  -77.5 39.1  -77.05 38.85  -77.3 38.4  -76.95 38.3  -76.35 38.05');
const [delmarva, delmarvaBack] = way('-75.79 39.72  -75.7 38.46  -75.05 38.45');
const [delaware, delawareBack] = way('-74.7 41.36  -75.1 40.95  -75.2 40.65  -74.75 40.2  -75.42 39.82');
const [hudson, hudsonBack] = way('-74.7 41.36  -73.9 41  -74.03 40.7');
const [champlain, champlainBack] = way('-73.35 45  -73.4 44  -73.25 43.6  -73.27 42.75');
const [berkshire, berkshireBack] = way('-73.27 42.75  -73.5 42.05');
const [connecticut, connecticutBack] = way('-71.5 45.01  -71.6 44.5  -72.05 44.1  -72.35 43.5  -72.46 42.73');
const [merrimack, merrimackBack] = way('-72.46 42.73  -71.3 42.7  -71.18 42.8  -70.82 42.87');
const [piscataqua, piscataquaBack] = way('-71.08 45.3  -70.98 43.4  -70.7 43.07');
const [blackstone, blackstoneBack] = way('-71.8 42.02  -71.38 42.02  -71.33 41.83  -71.13 41.65  -71.13 41.5');

/** Longitude and latitude of every outline. */
export const DEGREES = {
  AL: [[...mobileBack, ...p('-85.61 34.98'), ...columbus, ...p('-87.6 31  -87.4 30.65  -87.5 30.28  -88 30.25  -87.95 30.65  -88.1 30.6  -88.15 30.36')]],
  AK: [p('-141 69.65  -141 60.3  -139.5 59.9  -137.5 58.9  -135.5 59.7  -133.5 58.4  -131.8 56.6  -130 55.9  -130.3 54.8  -132.5 55  -134.5 56.6  -136.4 58.1  -139.5 59.5  -143.9 60  -146.5 60.8  -148.5 60  -151.7 59.2  -151.4 60.8  -153.5 59.8  -154.2 58.6  -156.5 57.3  -159 55.9  -162.5 55  -164.9 54.6  -161.5 55.9  -158.5 57.5  -157.5 58.7  -159.5 58.6  -162 58.7  -162.2 60.1  -165.2 60.8  -166 61.7  -164.6 63.1  -161 63.6  -161.2 64.5  -166.3 64.5  -168 65.6  -164.5 66.5  -162 66.2  -163.8 67.2  -166.4 68.3  -163.2 69.4  -160 70.5  -156.6 71.35  -152 70.8  -148 70.4  -143.5 70.1')],
  AZ: [[...p('-114.04 37  -109.05 37  -109.05 31.33  -111.07 31.33  -114.81 32.5'), ...lowerColoradoBack, ...coloradoBack]],
  AR: [[...bootheel, ...memphis, ...delta, ...p('-94.04 33.02  -94.04 33.55  -94.48 33.64  -94.43 35.4')]],
  CA: [[...p('-124.21 42  -120 42  -120 39'), ...lowerColorado, ...p('-117.12 32.53  -117.3 33.1  -118 33.65  -118.4 33.75  -118.5 34.03  -119.2 34.15  -119.6 34.42  -120.47 34.45  -120.65 34.9  -121.3 35.65  -121.9 36.3  -121.8 36.85  -122.05 36.95  -122.5 37.5  -122.5 37.8  -123 38  -123.7 38.9  -123.8 39.5  -124.35 40.4  -124.1 41')]],
  CO: [p('-109.05 41  -102.05 41  -102.05 37  -109.05 37')],
  CT: [[...p('-73.5 42.05  -71.8 42.02  -71.85 41.32  -72.9 41.25  -73.65 41  -73.5 41.3')]],
  DE: [[...delmarva, ...p('-75.1 38.78  -75.4 39.05  -75.55 39.5  -75.42 39.82')]],
  FL: [[...p('-87.6 31'), ...okefenokee, ...p('-81.3 29.9  -80.9 29  -80.55 28.4  -80.3 27.4  -80.03 26.8  -80.1 25.8  -80.4 25.2  -81.1 25.15  -81.8 26.1  -82.1 26.8  -82.7 27.5  -82.8 28.1  -82.65 28.9  -83.1 29.15  -83.6 29.75  -84.1 30.1  -85 29.6  -85.4 29.75  -86.2 30.35  -87.5 30.28  -87.4 30.65')]],
  GA: [[...p('-85.61 34.98'), ...savannah, ...p('-81.3 31.3'), ...okefenokeeBack, ...columbusBack.slice(1, -1)]],
  HI: [
    p('-155.9 20.25  -155.1 19.9  -154.8 19.5  -155.65 18.92  -155.92 19.1  -156.05 19.75'), p('-156.7 20.9  -156.6 21.03  -156.25 20.93  -156 20.78  -156.4 20.58  -156.5 20.78'),
    p('-157.3 21.22  -156.7 21.17  -156.85 21.03  -157.3 21.08'), p('-157.07 20.92  -156.82 20.84  -156.95 20.72'), p('-158.28 21.57  -157.97 21.71  -157.65 21.3  -158.1 21.29'), p('-159.78 22.1  -159.4 22.23  -159.3 21.97  -159.6 21.88'),
  ],
  ID: [[...p('-117.03 49'), ...bitterroot, ...p('-111.05 42'), ...snakeBack, ...p('-117.04 46.43')]],
  IL: [[...p('-90.64 42.5  -87.8 42.5  -87.6 41.9'), ...wabash, ...cairo, ...hannibalBack, ...davenportBack.slice(0, -1)]],
  IN: [[...p('-87.53 41.7  -86.8 41.76  -84.81 41.7'), ...louisville, ...wabashBack.slice(1, -1)]],
  IA: [[...p('-96.45 43.5'), ...dubuque, ...davenport, ...desMoinesBack, ...omahaBack, ...siouxBack.slice(1, -1)]],
  KS: [[...p('-102.05 40'), ...kansasCity, ...p('-102.05 37')]],
  KY: [[...cincinnati, ...louisville, ...cairo, ...tennessee, ...bigSandyBack, ...cumberlandBack.slice(1, -1)]],
  LA: [[...p('-94.04 33.02'), ...natchez, ...p('-89.4 29.9  -89.4 29.4  -89.05 29.1  -89.4 28.95  -90.1 29.1  -90.9 29.05  -91.3 29.35  -91.8 29.5  -92.3 29.55  -93.2 29.78'), ...sabineBack.slice(0, -1)]],
  ME: [[...piscataquaBack, ...p('-70.4 45.8  -70.25 46.2  -70 46.7  -69.22 47.45  -68.3 47.35  -67.8 47.07  -67.78 45.75  -67.45 45.3  -66.97 44.82  -68 44.4  -68.8 44.45  -69.1 44  -70.2 43.6')]],
  MD: [[...p('-79.48 39.72'), ...delmarva, ...p('-75.25 38.03  -75.65 37.95  -76 38.3  -76.25 38.7  -76.15 39.1  -76 39.5  -76.45 39.15  -76.5 38.8  -76.4 38.3'), ...potomacBack, ...potomacNorthBack.slice(1, -1)]],
  MA: [[...berkshireBack, ...merrimack, ...p('-70.6 42.66  -71 42.3  -70.65 41.95  -70.5 41.78  -70 41.8  -70.06 41.98  -70.25 42.04  -70.12 42.09  -69.95 41.9  -69.95 41.67  -70.65 41.53'), ...blackstoneBack]],
  MI: [
    p('-86.8 41.76  -84.81 41.7  -83.45 41.73  -83.1 42.25  -82.5 42.6  -82.42 43  -82.6 43.9  -83 44.07  -83.4 43.9  -83.9 43.65  -83.3 44.3  -83.35 45.05  -84.2 45.63  -84.75 45.78  -85.1 45.4  -85.55 44.85  -86.1 44.9  -86.25 44.65  -86.5 43.9  -86.25 43  -86.55 42.2'),
    [...iron, ...p('-87 45.75  -86.3 45.9  -85.6 46.05  -84.75 45.87  -84.1 46  -84.1 46.3  -84.6 46.47  -85 46.75  -86.2 46.65  -87.4 46.5  -87.9 46.9  -88.45 46.8  -87.9 47.47  -88.8 47.15  -89.6 46.83')],
  ],
  MN: [[...p('-97.23 49  -95.15 49  -95.15 49.38  -94.65 48.75  -93.3 48.63  -92 48.3  -90.8 48.2  -89.5 48  -90.8 47.3'), ...saintCroix, ...bigStoneBack, ...redNorthBack.slice(1, -1)]],
  MS: [[...p('-90.3 35'), ...mobile, ...natchezBack, ...deltaBack.slice(1, -1)]],
  MO: [[...desMoines, ...hannibal, ...p('-89.5 36.5'), ...bootheelBack, ...kansasCityBack, ...nemahaBack.slice(1, -1)]],
  MT: [[...p('-104.04 49  -104.04 45  -111.05 45'), ...bitterrootBack]],
  NE: [[...niobrara, ...omaha, ...nemaha, ...p('-102.05 40  -102.05 41  -104.05 41')]],
  NV: [[...p('-120 42  -114.04 42'), ...colorado, ...p('-120 39')]],
  NH: [[...connecticutBack, ...piscataqua, ...merrimackBack.slice(0, -1)]],
  NJ: [[...hudson, ...p('-74.25 40.5  -74 40.45  -74.1 39.75  -74.9 38.93  -75.3 39.3  -75.55 39.5'), ...delawareBack.slice(0, -1)]],
  NM: [p('-109.05 37  -103 37  -103.04 36.5  -103.06 32  -106.6 32  -106.53 31.78  -108.2 31.78  -108.2 31.33  -109.05 31.33')],
  NY: [
    [...p('-79.76 42.27  -78.9 42.85  -79.05 43.27  -77.5 43.25  -76.3 43.5  -76.2 44.1  -75.3 44.85  -74.7 45'), ...champlain, ...berkshire, ...p('-73.5 41.3  -73.65 41  -73.78 40.85'), ...hudsonBack, ...p('-75.35 42  -79.76 42')],
    p('-74 40.58  -73.3 40.63  -72.4 40.85  -71.88 41.07  -72.65 40.97  -73.7 40.87'),
  ],
  NC: [[...smokyBack, ...p('-75.87 36.55  -75.5 35.7  -75.53 35.25  -76.55 34.65  -77.4 34.45  -77.95 33.87'), ...carolinasBack]],
  ND: [[...p('-104.04 49'), ...redNorth, ...p('-104.04 45.94')]],
  OH: [[...p('-84.81 41.7  -83.45 41.73  -82.7 41.5  -81.7 41.5  -80.52 41.98'), ...wheeling, ...cincinnati.slice(1)]],
  OK: [[...p('-103 37  -94.62 37  -94.43 35.4'), ...redRiverBack, ...p('-100 36.5  -103 36.5')]],
  OR: [[...columbia, ...snake.slice(1), ...p('-124.21 42  -124.4 42.6  -124.55 42.84  -124.1 44  -124.07 44.7  -123.95 45.9')]],
  PA: [[...p('-80.52 41.98  -79.76 42.27  -79.76 42  -75.35 42'), ...delaware, ...p('-75.79 39.72  -80.52 39.72')]],
  RI: [[...blackstone, ...p('-71.25 41.48  -71.36 41.72  -71.44 41.45  -71.85 41.32')]],
  SC: [[...carolinas, ...p('-79.2 33.2  -79.9 32.7'), ...savannahBack.slice(0, -1)]],
  SD: [[...p('-104.04 45.94'), ...bigStone, ...sioux.slice(1), ...niobraraBack.slice(1)]],
  TN: [[...tennessee, ...smoky, ...memphisBack]],
  TX: [[...p('-103.04 36.5  -100 36.5'), ...redRiver, ...p('-94.04 33.55'), ...sabine, ...p('-94.7 29.4  -95.2 29  -96.4 28.4  -97.2 27.6  -97.4 26.9  -97.15 25.95  -98.2 26.05  -99.1 26.4  -99.5 27.5  -100.3 28.3  -100.7 29.1  -101.4 29.77  -102.3 29.88  -102.7 29.7  -103.2 28.98  -104 29.3  -104.5 29.65  -104.9 30.6  -106 31.4  -106.6 31.9  -103.06 32')]],
  UT: [p('-114.04 42  -111.05 42  -111.05 41  -109.05 41  -109.05 37  -114.04 37')],
  VT: [[...p('-73.35 45'), ...connecticut, ...champlainBack.slice(0, -1)]],
  VA: [[...bigSandyBack, ...allegheny.slice(1), ...potomac.slice(1), ...p('-76.3 37.9  -76.4 37.2  -76 36.9  -75.87 36.55')], p('-75.25 38.03  -75.65 37.95  -75.97 37.15')],
  WA: [[...p('-122.76 49  -117.03 49  -117.04 46.43'), ...columbiaBack, ...p('-124.1 46.9  -124.4 47.6  -124.7 48.38  -123.9 48.17  -123.1 48.15  -122.75 48.12  -122.6 47.4  -122.35 47.35  -122.3 47.9  -122.5 48.5')]],
  WV: [[...wheeling, ...cumberland.slice(1), ...allegheny.slice(1), ...potomacNorthBack.slice(1), ...p('-80.52 39.72')]],
  WI: [[...p('-92.05 46.7  -90.8 46.95'), ...iron, ...p('-88 44.55  -87.05 45.28  -87.5 44.5  -87.7 43.7  -87.9 43  -87.8 42.5'), ...dubuqueBack, ...saintCroixBack.slice(1, -1)]],
  WY: [p('-111.05 45  -104.05 45  -104.05 41  -111.05 41')],
};

/** The same outlines without the points that come twice in a row. */
const tidy = (pts) => pts.filter(([x, y], i) => { const [a, b] = pts[(i + pts.length - 1) % pts.length]; return a !== x || b !== y; });
/** Every state in a square from -1 to 1, y to the north: a list of outlines, because some have islands. */
export const STATES = Object.fromEntries(Object.entries(DEGREES).map(([id, outlines]) => {
  const all = outlines.flat();
  const [low, high] = [Math.min(...all.map((q) => q[1])), Math.max(...all.map((q) => q[1]))];
  const k = Math.cos(((low + high) / 2) * (Math.PI / 180));
  const [xs, ys] = [all.map((q) => q[0] * k), all.map((q) => q[1])];
  const mid = [(Math.min(...xs) + Math.max(...xs)) / 2, (low + high) / 2];
  const half = Math.max(Math.max(...xs) - mid[0], Math.max(...ys) - mid[1]);
  return [id, outlines.map((pts) => tidy(pts).map(([x, y]) => [r1(((x * k - mid[0]) / half) * 10) / 10, r1(((y - mid[1]) / half) * 10) / 10]))];
}));

export const NAMES = {
  AL: 'ALABAMA', AK: 'ALASKA', AZ: 'ARIZONA', AR: 'ARKANSAS', CA: 'CALIFORNIA', CO: 'COLORADO', CT: 'CONNECTICUT', DE: 'DELAWARE', FL: 'FLORIDA', GA: 'GEORGIA', HI: 'HAWAII', ID: 'IDAHO', IL: 'ILLINOIS', IN: 'INDIANA', IA: 'IOWA', KS: 'KANSAS', KY: 'KENTUCKY',
  LA: 'LOUISIANA', ME: 'MAINE', MD: 'MARYLAND', MA: 'MASSACHUSETTS', MI: 'MICHIGAN', MN: 'MINNESOTA', MS: 'MISSISSIPPI', MO: 'MISSOURI', MT: 'MONTANA', NE: 'NEBRASKA', NV: 'NEVADA', NH: 'NEW HAMPSHIRE', NJ: 'NEW JERSEY', NM: 'NEW MEXICO', NY: 'NEW YORK', NC: 'NORTH CAROLINA', ND: 'NORTH DAKOTA',
  OH: 'OHIO', OK: 'OKLAHOMA', OR: 'OREGON', PA: 'PENNSYLVANIA', RI: 'RHODE ISLAND', SC: 'SOUTH CAROLINA', SD: 'SOUTH DAKOTA', TN: 'TENNESSEE', TX: 'TEXAS', UT: 'UTAH', VT: 'VERMONT', VA: 'VIRGINIA', WA: 'WASHINGTON', WV: 'WEST VIRGINIA', WI: 'WISCONSIN', WY: 'WYOMING',
};
/** The country in tiles, a square for each state: [column, row]. */
export const TILES = { AK: [0, 0], ME: [10, 0], VT: [9, 1], NH: [10, 1], WA: [0, 2], ID: [1, 2], MT: [2, 2], ND: [3, 2], MN: [4, 2], IL: [5, 2], WI: [5, 1], MI: [6, 2], NY: [8, 2], RI: [9, 3], MA: [9, 2], OR: [0, 3], NV: [1, 3], WY: [2, 3], SD: [3, 3], IA: [4, 3], IN: [5, 3], OH: [6, 3], PA: [7, 3], NJ: [8, 3], CT: [10, 3], CA: [0, 4], UT: [1, 4], CO: [2, 4], NE: [3, 4], MO: [4, 4], KY: [5, 4], WV: [6, 4], VA: [7, 4], MD: [8, 4], DE: [9, 4], AZ: [1, 5], NM: [2, 5], KS: [3, 5], AR: [4, 5], TN: [5, 5], NC: [6, 5], SC: [7, 5], OK: [3, 6], LA: [4, 6], MS: [5, 6], AL: [6, 6], GA: [7, 6], HI: [0, 7], TX: [3, 7], FL: [8, 7] };
