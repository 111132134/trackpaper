'use strict';

// Fictional local east/north coordinates in metres. The longer example
// crosses the antimeridian, the shorter one loses elevation for a stretch.
function sampleGPX(short) {
  const legs = short ? [[
    [0,0,8],[80,100,11],[140,290,27],[310,260,31],[335,390,47],
    [480,440,50],[515,375,45],[670,415,40],[740,350,31],[810,215,23],
    [720,150,19],[655,185,30],[550,100,23],[465,140,21],[380,65,15],
    [270,110,20],[165,15,13],[25,20,8],
  ]] : [
    [[0,0,254],[260,120,278],[530,80,291],[830,245,337],[810,520,380],
     [590,760,389],[720,920,426],[1120,950,455],[1420,1270,494],[1560,1070,462],
     [1500,840,442],[1680,730,411],[2030,760,460],[1960,1050,489],[2240,1290,503],
     [2110,1600,546],[2290,1790,592],[2730,1690,612],[2880,1980,631],[3230,2320,655],
     [3330,2100,641],[3610,2020,620],[3540,1700,590],[3800,1420,577]],
    [[4290,1350,572],[4470,1200,539],[4800,1340,498],[5100,1220,469],
     [5010,880,431],[5300,590,400],[5570,740,412],[5560,1090,450],[5830,1290,475],
     [6080,1250,507],[6210,1450,541],[6150,1620,593],[5910,1710,637],
     [5880,1900,681],[6290,2010,703],[6420,2320,720],[6670,2640,742],
     [6920,2420,725],[6790,2210,690],[7120,2120,666],[7390,2290,654],
     [7350,2630,610],[7620,2880,578],[7980,2800,555],[8240,3020,521]],
  ];
  let seed = 137;
  const jitter = () => ((seed = seed * 16807 % 2147483647) / 2147483647 - 0.5);
  const title = short ? 'Lantern Inlet' : 'Paper Fir Ridge';
  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<gpx version="1.1" creator="TrackPaper" xmlns="http://www.topografix.com/GPX/1/1">\n' +
    '<trk><name>Fictional sample / ' + title + '</name>\n';
  for (const leg of legs) {
    xml += '<trkseg>\n';
    leg.slice(1).forEach((b, i) => {
      const a = leg[i];
      const steps = Math.ceil(Math.hypot(b[0]-a[0], b[1]-a[1]) / (short ? 18 : 40));
      for (let k = i ? 1 : 0; k <= steps; k++) {
        const t = k / steps;
        const sample = (j, amount) => a[j] + t * (b[j] - a[j]) + Math.sin(t * Math.PI) * jitter() * amount;
        const east = sample(0, short ? 18 : 92);
        const north = sample(1, short ? 20 : 92);
        const height = sample(2, short ? 4 : 11);
        const lat = -48 + north / 111195;
        const lon = ((179.95 + east / 74403 + 180) % 360) - 180;
        const ele = short && i >= 7 && i < 10 ? '' : '<ele>' + height.toFixed(1) + '</ele>';
        xml += '<trkpt lat="' + lat.toFixed(7) + '" lon="' + lon.toFixed(7) + '">' + ele + '</trkpt>\n';
      }
    });
    xml += '</trkseg>\n';
  }
  return xml + '</trk>\n</gpx>\n';
}
