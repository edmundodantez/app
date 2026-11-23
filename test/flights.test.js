/*
 * Valida a lógica do Skylog (flights/core.js): geometria, fusos, status,
 * estatísticas e exportação de calendário.
 * Rodar: node test/flights.test.js
 */
'use strict';
const Core = require('../flights/core.js');
const Airports = require('../flights/airports.js');
const A = Airports.byIata;

let fails = 0, count = 0;
function ok(label, cond, extra) {
  count++;
  if (!cond) { fails++; console.log(`FAIL ${label}${extra !== undefined ? ': ' + extra : ''}`); }
}
function near(label, got, want, tol) {
  ok(label, Math.abs(got - want) <= tol, `got ${got}, want ${want}`);
}

/* geometry — reference great-circle distances */
near('JFK–LHR km', Core.distanceKm(A.JFK, A.LHR), 5540, 25);
near('GRU–LIS km', Core.distanceKm(A.GRU, A.LIS), 7925, 40);
near('SYD–LAX km', Core.distanceKm(A.SYD, A.LAX), 12050, 60);
near('same point', Core.distanceKm(A.JFK, A.JFK), 0, 1e-6);
const mid = Core.intermediate(A.JFK, A.LHR, 0.5);
near('midpoint equidistant', Core.distanceKm(A.JFK, mid), Core.distanceKm(mid, A.LHR), 0.01);
ok('midpoint bulges north', mid.lat > Math.max(A.JFK.lat, A.LHR.lat));
const gc = Core.greatCircle(A.HND, A.SFO, 32);
ok('great circle endpoints', gc.length === 33 && Math.abs(gc[0].lat - A.HND.lat) < 1e-6 && Math.abs(gc[32].lon - A.SFO.lon) < 1e-6);
near('bearing due east on equator', Core.bearing({ lat: 0, lon: 0 }, { lat: 0, lon: 10 }), 90, 1e-6);
near('bearing due north', Core.bearing({ lat: 0, lon: 0 }, { lat: 10, lon: 0 }), 0, 1e-6);
ok('duration estimate grows', Core.estimateDurationMin(8000) > Core.estimateDurationMin(400));
near('JFK–LHR estimate ~7h', Core.estimateDurationMin(5540), 435, 30);

/* time zones */
ok('localToUtc Sao Paulo (UTC-3)', Core.localToUtc('2026-11-23T10:00', 'America/Sao_Paulo') === Date.UTC(2026, 10, 23, 13, 0));
ok('localToUtc Tokyo (UTC+9)', Core.localToUtc('2026-01-01T00:30', 'Asia/Tokyo') === Date.UTC(2025, 11, 31, 15, 30));
ok('localToUtc NY summer (UTC-4)', Core.localToUtc('2026-07-04T12:00', 'America/New_York') === Date.UTC(2026, 6, 4, 16, 0));
ok('localToUtc NY winter (UTC-5)', Core.localToUtc('2026-01-15T12:00', 'America/New_York') === Date.UTC(2026, 0, 15, 17, 0));
ok('localToUtc Kolkata (+5:30)', Core.localToUtc('2026-03-01T05:30', 'Asia/Kolkata') === Date.UTC(2026, 2, 1, 0, 0));
ok('round trip', Core.utcToLocal(Core.localToUtc('2026-03-29T23:45', 'Europe/Lisbon'), 'Europe/Lisbon') === '2026-03-29T23:45');
ok('bad input is NaN', isNaN(Core.localToUtc('nope', 'UTC')));
near('offset Lisbon winter', Core.tzOffsetMs(Date.UTC(2026, 0, 10), 'Europe/Lisbon'), 0, 0);
near('offset Lisbon summer', Core.tzOffsetMs(Date.UTC(2026, 6, 10), 'Europe/Lisbon'), 3600000, 0);

// overnight GRU→LIS: leaves 22:00 in São Paulo, lands 11:05 next day in Lisbon
const dep = Core.localToUtc('2026-11-23T22:00', 'America/Sao_Paulo');
const arr = Core.nextLocalTime(dep, '11:05', 'Europe/Lisbon');
ok('nextLocalTime picks next day', Core.utcToLocal(arr, 'Europe/Lisbon') === '2026-11-24T11:05');
near('overnight block time', (arr - dep) / 60000, 605, 0);
ok('day shift +1', Core.dayShift(dep, 'America/Sao_Paulo', arr, 'Europe/Lisbon') === 1);
// westbound across the date line lands "before" it left
const depT = Core.localToUtc('2026-05-10T17:00', 'Asia/Tokyo');
const arrT = Core.nextLocalTime(depT, '10:30', 'America/Los_Angeles');
ok('date line: same local day', Core.utcToLocal(arrT, 'America/Los_Angeles') === '2026-05-10T10:30');
ok('date line: day shift 0', Core.dayShift(depT, 'Asia/Tokyo', arrT, 'America/Los_Angeles') === 0);
near('date line: 9.5h flight', (arrT - depT) / 3600000, 9.5, 1e-9);
const sched = Core.localToUtc('2026-11-23T23:50', 'America/Sao_Paulo');
ok('nearestLocalTime rolls past midnight', Core.utcToLocal(Core.nearestLocalTime(sched, '00:40', 'America/Sao_Paulo'), 'America/Sao_Paulo') === '2026-11-24T00:40');
ok('nearestLocalTime can be earlier', Core.nearestLocalTime(sched, '23:30', 'America/Sao_Paulo') === sched - 20 * 60000);
ok('nextLocalTime rejects junk', isNaN(Core.nextLocalTime(dep, 'x', 'UTC')));

/* flight numbers */
ok('parse TP1356', JSON.stringify(Core.parseFlightNo('tp1356')) === '{"airline":"TP","number":"1356"}');
ok('parse G3 1021', JSON.stringify(Core.parseFlightNo(' G3 1021 ')) === '{"airline":"G3","number":"1021"}');
ok('parse strips zeros', Core.parseFlightNo('BA0117').number === '117');
ok('parse rejects words', Core.parseFlightNo('hello') === null);
ok('parse rejects digits only', Core.parseFlightNo('1234') === null);

/* status */
const H = Core.HOUR, M = Core.MIN;
const f = { id: 'x', airline: 'TP', number: '82', from: 'GRU', to: 'LIS', depUtc: dep, arrUtc: arr };
ok('scheduled', Core.status(f, dep - 5 * H).phase === 'scheduled');
ok('boarding', Core.status(f, dep - 30 * M).phase === 'boarding');
const en = Core.status(f, dep + (arr - dep) / 4);
ok('enroute', en.phase === 'enroute');
near('progress 25%', en.progress, 0.25, 1e-9);
ok('landed', Core.status(f, arr + M).phase === 'landed' && Core.status(f, arr + M).progress === 1);
ok('not delayed', !Core.status(f, dep - H).delayed);
const late = Object.assign({}, f, { estDepUtc: dep + 40 * M, estArrUtc: arr + 20 * M });
const ls = Core.status(late, dep + 10 * M);
ok('delay pushes boarding', ls.phase === 'boarding' && ls.delayed && ls.depDelay === 40 && ls.arrDelay === 20);
near('duration uses estimates', Core.durationMin(late), 585, 0);
ok('early arrival', Core.status(Object.assign({}, f, { estArrUtc: arr - 20 * M }), dep).early);
ok('cancelled', Core.status(Object.assign({}, f, { cancelled: true }), dep + H).phase === 'cancelled');

/* ordering + connections */
const f2 = { id: 'y', from: 'LIS', to: 'LHR', depUtc: arr + 50 * M, arrUtc: arr + 50 * M + 3 * H };
const old = { id: 'z', from: 'CGH', to: 'SDU', depUtc: dep - 30 * 24 * H, arrUtc: dep - 30 * 24 * H + H };
const older = { id: 'w', from: 'SDU', to: 'CGH', depUtc: dep - 60 * 24 * H, arrUtc: dep - 60 * 24 * H + H };
const sorted = Core.sortFlights([f2, older, f, old], dep - H);
ok('upcoming soonest first', sorted.upcoming.map((x) => x.id).join() === 'x,y');
ok('past newest first', sorted.past.map((x) => x.id).join() === 'z,w');
const conn = Core.connection(f, f2);
ok('tight connection', conn && conn.airport === 'LIS' && conn.minutes === 50 && conn.tight);
ok('no connection at different airport', Core.connection(f2, f) === null);

/* stats */
const now = arr + 100 * 24 * H;
const st = Core.stats([f, f2, old, older, Object.assign({}, f, { id: 'c', cancelled: true })], A, now);
ok('stats count skips cancelled', st.flights === 4);
near('stats km', st.km,
  Core.distanceKm(A.GRU, A.LIS) + Core.distanceKm(A.LIS, A.LHR) + 2 * Core.distanceKm(A.CGH, A.SDU), 1e-6);
ok('stats airports', st.airportCount === 5);
ok('stats countries', st.countryCount === 3 && st.countries.BR === 3);
ok('stats domestic/international', st.domestic === 2 && st.international === 2);
ok('stats longest', st.longest.from === 'GRU' && st.shortest.km < 400);
ok('stats top route merges directions', st.topRoutes[0].key === 'CGH–SDU' && st.topRoutes[0].count === 2);
ok('stats ignores future', Core.stats([f], A, dep - H).flights === 0);
ok('stats year filter', Core.stats([f, f2, old, older], A, now, 2026).flights === 4 &&
  Core.stats([f, f2, old, older], A, now, 2020).flights === 0);

/* search */
const names = (q) => Core.searchAirports(Airports.list, q).map((a) => a.iata);
ok('search by code', names('gru')[0] === 'GRU');
ok('search by city', names('lisbon').includes('LIS'));
ok('search ignores accents', names('são paulo').includes('GRU') && names('sao paulo').includes('CGH'));
ok('search empty', names('  ').length === 0);

/* calendar */
const ics = Core.toICS(Object.assign({ seat: '23A', pnr: 'ABC123', notes: 'a; b, c' }, f), A, Date.UTC(2026, 0, 1));
ok('ics start', ics.includes('DTSTART:20261124T010000Z'));
ok('ics end', ics.includes('DTEND:20261124T110500Z'));
ok('ics summary', ics.includes('SUMMARY:TP82 GRU → LIS'));
ok('ics escapes', ics.includes('a\\; b\\, c') && ics.includes('Seat: 23A'));
ok('ics line endings', ics.endsWith('END:VCALENDAR\r\n') && !/[^\r]\n/.test(ics));

/* misc */
ok('fmtDuration', Core.fmtDuration(605) === '10h 05m' && Core.fmtDuration(45) === '45m' && Core.fmtDuration(3000) === '2d 2h');
const sample = Core.sampleFlights(A, now);
ok('sample flights resolve', sample.length === 15 && sample.every((s) => A[s.from] && A[s.to] && s.arrUtc > s.depUtc));
ok('sample has one in the air', sample.filter((s) => Core.status(s, now).phase === 'enroute').length === 1);

console.log(fails ? `\n${fails} of ${count} checks FAILED` : `flights: all ${count} checks passed`);
process.exit(fails ? 1 : 0);
