/*
 * Skylog — pure logic (no DOM): geometry, time zones, flight status, stats, .ics.
 * Works in the browser (window.Core) and in Node (require) for the tests.
 */
(function (root) {
  'use strict';

  var R_KM = 6371.0088;
  var RAD = Math.PI / 180;
  var MIN = 60000, HOUR = 3600000, DAY = 86400000;

  /* ---------- geometry ---------- */

  function distanceKm(a, b) {
    var p1 = a.lat * RAD, p2 = b.lat * RAD;
    var dp = p2 - p1, dl = (b.lon - a.lon) * RAD;
    var h = Math.sin(dp / 2) * Math.sin(dp / 2) +
      Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) * Math.sin(dl / 2);
    return 2 * R_KM * Math.asin(Math.min(1, Math.sqrt(h)));
  }

  // Point at fraction f (0..1) along the great circle from a to b.
  function intermediate(a, b, f) {
    var p1 = a.lat * RAD, l1 = a.lon * RAD, p2 = b.lat * RAD, l2 = b.lon * RAD;
    var d = distanceKm(a, b) / R_KM;
    if (d < 1e-9) return { lat: a.lat, lon: a.lon };
    var A = Math.sin((1 - f) * d) / Math.sin(d), B = Math.sin(f * d) / Math.sin(d);
    var x = A * Math.cos(p1) * Math.cos(l1) + B * Math.cos(p2) * Math.cos(l2);
    var y = A * Math.cos(p1) * Math.sin(l1) + B * Math.cos(p2) * Math.sin(l2);
    var z = A * Math.sin(p1) + B * Math.sin(p2);
    return { lat: Math.atan2(z, Math.sqrt(x * x + y * y)) / RAD, lon: Math.atan2(y, x) / RAD };
  }

  function greatCircle(a, b, n) {
    n = n || 64;
    var pts = [];
    for (var i = 0; i <= n; i++) pts.push(intermediate(a, b, i / n));
    return pts;
  }

  // Initial bearing in degrees (0 = north, clockwise).
  function bearing(a, b) {
    var p1 = a.lat * RAD, p2 = b.lat * RAD, dl = (b.lon - a.lon) * RAD;
    var y = Math.sin(dl) * Math.cos(p2);
    var x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
    return (Math.atan2(y, x) / RAD + 360) % 360;
  }

  // Rough block time for a distance: cruise plus taxi/climb/descent overhead.
  function estimateDurationMin(km) {
    return Math.round((km / 830 * 60 + 35) / 5) * 5;
  }

  /* ---------- time zones ---------- */

  var fmtCache = {};
  function partsFmt(tz) {
    if (!fmtCache[tz]) {
      fmtCache[tz] = new Intl.DateTimeFormat('en-US', {
        timeZone: tz, hourCycle: 'h23',
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit'
      });
    }
    return fmtCache[tz];
  }

  // Wall-clock fields of an instant in a time zone.
  function wallParts(ms, tz) {
    var o = {};
    partsFmt(tz).formatToParts(new Date(ms)).forEach(function (p) {
      if (p.type !== 'literal') o[p.type] = +p.value;
    });
    return { y: o.year, m: o.month, d: o.day, h: o.hour % 24, mi: o.minute, s: o.second };
  }

  // Offset of a zone from UTC, in ms, at a given instant (east positive).
  function tzOffsetMs(ms, tz) {
    var w = wallParts(ms, tz);
    var asUtc = Date.UTC(w.y, w.m - 1, w.d, w.h, w.mi, w.s);
    return asUtc - Math.floor(ms / 1000) * 1000;
  }

  // "YYYY-MM-DDTHH:mm" read as wall-clock time in `tz` -> epoch ms.
  function localToUtc(local, tz) {
    var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(local || '');
    if (!m) return NaN;
    var guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
    var utc = guess - tzOffsetMs(guess, tz);
    return guess - tzOffsetMs(utc, tz); // second pass settles DST edges
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function utcToLocal(ms, tz) {
    var w = wallParts(ms, tz);
    return w.y + '-' + pad(w.m) + '-' + pad(w.d) + 'T' + pad(w.h) + ':' + pad(w.mi);
  }

  // First instant after `afterMs` whose wall clock in `tz` reads "HH:mm".
  // Lets the form ask only for an arrival *time*: the date follows from it.
  function nextLocalTime(afterMs, hhmm, tz) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(hhmm || '');
    if (!m) return NaN;
    var w = wallParts(afterMs, tz);
    for (var add = 0; add <= 2; add++) {
      var d = new Date(Date.UTC(w.y, w.m - 1, w.d + add));
      var local = d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()) +
        'T' + pad(+m[1]) + ':' + m[2];
      var t = localToUtc(local, tz);
      if (t > afterMs) return t;
    }
    return NaN;
  }

  // The instant nearest to `nearMs` whose wall clock in `tz` reads "HH:mm" —
  // used for revised times, which may fall before or after the schedule.
  function nearestLocalTime(nearMs, hhmm, tz) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(hhmm || '');
    if (!m) return NaN;
    var w = wallParts(nearMs, tz), best = NaN;
    for (var add = -1; add <= 1; add++) {
      var d = new Date(Date.UTC(w.y, w.m - 1, w.d + add));
      var t = localToUtc(d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()) +
        'T' + pad(+m[1]) + ':' + m[2], tz);
      if (isNaN(best) || Math.abs(t - nearMs) < Math.abs(best - nearMs)) best = t;
    }
    return best;
  }

  // Calendar-day difference between two instants as seen in their own zones.
  function dayShift(depMs, depTz, arrMs, arrTz) {
    var a = wallParts(depMs, depTz), b = wallParts(arrMs, arrTz);
    return Math.round((Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(a.y, a.m - 1, a.d)) / DAY);
  }

  /* ---------- flights ---------- */

  function parseFlightNo(s) {
    var m = /^\s*([A-Za-z][A-Za-z0-9]|[A-Za-z0-9][A-Za-z])\s*-?\s*(\d{1,4})\s*([A-Za-z]?)\s*$/.exec(s || '');
    if (!m) return null;
    return { airline: m[1].toUpperCase(), number: String(+m[2]) + m[3].toUpperCase() };
  }

  // Times in effect: the user's updated estimate when present, else schedule.
  function times(f) {
    return {
      dep: f.estDepUtc || f.depUtc,
      arr: f.estArrUtc || f.arrUtc
    };
  }

  /*
   * Phase of a flight at `now`. Everything is derived from the clock and the
   * stored times — there is no live feed — so "enroute" means "should be in
   * the air according to its times".
   */
  function status(f, now) {
    var t = times(f);
    var depDelay = Math.round((t.dep - f.depUtc) / MIN);
    var arrDelay = Math.round((t.arr - f.arrUtc) / MIN);
    var phase, progress = 0;
    if (f.cancelled) phase = 'cancelled';
    else if (now < t.dep - 45 * MIN) phase = 'scheduled';
    else if (now < t.dep) phase = 'boarding';
    else if (now < t.arr) { phase = 'enroute'; progress = (now - t.dep) / (t.arr - t.dep); }
    else { phase = 'landed'; progress = 1; }
    return {
      phase: phase,
      progress: Math.max(0, Math.min(1, progress)),
      depDelay: depDelay,
      arrDelay: arrDelay,
      delayed: !f.cancelled && (depDelay >= 15 || arrDelay >= 15),
      early: !f.cancelled && arrDelay <= -10,
      dep: t.dep, arr: t.arr,
      untilDep: t.dep - now, untilArr: t.arr - now
    };
  }

  function durationMin(f) {
    var t = times(f);
    return Math.round((t.arr - t.dep) / MIN);
  }

  // Upcoming first (soonest on top), then past (most recent on top).
  function sortFlights(flights, now) {
    var up = [], past = [];
    flights.forEach(function (f) { (times(f).arr >= now ? up : past).push(f); });
    up.sort(function (a, b) { return times(a).dep - times(b).dep; });
    past.sort(function (a, b) { return times(b).dep - times(a).dep; });
    return { upcoming: up, past: past };
  }

  // Do two flights overlap, or connect too tightly at the same airport?
  function connection(prev, next) {
    if (!prev || !next || prev.to !== next.from) return null;
    var gap = Math.round((times(next).dep - times(prev).arr) / MIN);
    if (gap < 0 || gap > 24 * 60) return null;
    return { airport: prev.to, minutes: gap, tight: gap < 60 };
  }

  /* ---------- stats ("passport") ---------- */

  function top(map, n) {
    return Object.keys(map).map(function (k) { return { key: k, count: map[k] }; })
      .sort(function (a, b) { return b.count - a.count || (a.key < b.key ? -1 : 1); })
      .slice(0, n || 5);
  }

  // Only flights that have already landed count. `airports` is the byIata map.
  function stats(flights, airports, now, year) {
    var s = {
      flights: 0, km: 0, minutes: 0,
      airports: {}, countries: {}, airlines: {}, routes: {}, aircraft: {},
      longest: null, shortest: null, years: {}, domestic: 0, international: 0, legs: []
    };
    flights.forEach(function (f) {
      if (f.cancelled || times(f).arr > now) return;
      var a = airports[f.from], b = airports[f.to];
      if (!a || !b) return;
      var y = wallParts(f.depUtc, a.tz).y;
      s.years[y] = (s.years[y] || 0) + 1;
      if (year && y !== year) return;
      var km = distanceKm(a, b), min = durationMin(f);
      s.flights++; s.km += km; s.minutes += min;
      s.airports[f.from] = (s.airports[f.from] || 0) + 1;
      s.airports[f.to] = (s.airports[f.to] || 0) + 1;
      s.countries[a.country] = (s.countries[a.country] || 0) + 1;
      if (b.country !== a.country) s.countries[b.country] = (s.countries[b.country] || 0) + 1;
      if (a.country === b.country) s.domestic++; else s.international++;
      if (f.airline) s.airlines[f.airline] = (s.airlines[f.airline] || 0) + 1;
      if (f.aircraft) s.aircraft[f.aircraft] = (s.aircraft[f.aircraft] || 0) + 1;
      var rk = [f.from, f.to].sort().join('–');
      s.routes[rk] = (s.routes[rk] || 0) + 1;
      if (!s.longest || km > s.longest.km) s.longest = { id: f.id, from: f.from, to: f.to, km: km };
      if (!s.shortest || km < s.shortest.km) s.shortest = { id: f.id, from: f.from, to: f.to, km: km };
      s.legs.push({ from: a, to: b });
    });
    s.airportCount = Object.keys(s.airports).length;
    s.countryCount = Object.keys(s.countries).length;
    s.airlineCount = Object.keys(s.airlines).length;
    s.topAirports = top(s.airports, 5);
    s.topAirlines = top(s.airlines, 5);
    s.topRoutes = top(s.routes, 5);
    s.topAircraft = top(s.aircraft, 5);
    s.aroundEarth = s.km / 40075;
    s.toMoon = s.km / 384400;
    s.yearList = Object.keys(s.years).map(Number).sort(function (a, b) { return b - a; });
    return s;
  }

  /* ---------- airport search ---------- */

  function fold(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  }

  function searchAirports(list, q, limit) {
    q = fold(q).trim();
    if (!q) return [];
    var scored = [];
    for (var i = 0; i < list.length; i++) {
      var a = list[i], score = 0;
      var code = a.iata.toLowerCase(), city = fold(a.city), name = fold(a.name);
      if (code === q) score = 100;
      else if (city === q) score = 80;
      else if (city.indexOf(q) === 0) score = 60;
      else if (q.length <= 3 && code.indexOf(q) === 0) score = 50;
      else if (name.indexOf(q) === 0) score = 40;
      else if (q.length >= 3 && (city.indexOf(q) > 0 || name.indexOf(q) > 0)) score = 20;
      if (!score) continue;
      if (/international|intl/i.test(a.name)) score += 5; // prefer main airports
      scored.push({ a: a, score: score });
    }
    scored.sort(function (x, y) { return y.score - x.score || (x.a.iata < y.a.iata ? -1 : 1); });
    return scored.slice(0, limit || 8).map(function (x) { return x.a; });
  }

  /* ---------- calendar export ---------- */

  function icsStamp(ms) {
    var d = new Date(ms);
    return d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) + 'T' +
      pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + pad(d.getUTCSeconds()) + 'Z';
  }

  function icsEscape(s) {
    return String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  }

  function toICS(f, airports, now) {
    var a = airports[f.from] || {}, b = airports[f.to] || {};
    var t = times(f);
    var title = (f.airline || '') + (f.number || '') + ' ' + f.from + ' → ' + f.to;
    var desc = [];
    if (f.pnr) desc.push('Booking: ' + f.pnr);
    if (f.seat) desc.push('Seat: ' + f.seat);
    if (f.aircraft) desc.push('Aircraft: ' + f.aircraft);
    if (f.notes) desc.push(f.notes);
    return [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Skylog//EN', 'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',
      'UID:' + f.id + '@skylog',
      'DTSTAMP:' + icsStamp(now),
      'DTSTART:' + icsStamp(t.dep),
      'DTEND:' + icsStamp(t.arr),
      'SUMMARY:' + icsEscape(title.trim()),
      'LOCATION:' + icsEscape(a.name || f.from),
      'DESCRIPTION:' + icsEscape(desc.join('\n') + (b.name ? (desc.length ? '\n' : '') + '→ ' + b.name : '')),
      'END:VEVENT', 'END:VCALENDAR'
    ].join('\r\n') + '\r\n';
  }

  /* ---------- formatting helpers shared by UI and tests ---------- */

  function fmtDuration(min) {
    min = Math.max(0, Math.round(min));
    var d = Math.floor(min / 1440), h = Math.floor((min % 1440) / 60), m = min % 60;
    if (d) return d + 'd ' + h + 'h';
    if (h) return h + 'h ' + pad(m) + 'm';
    return m + 'm';
  }

  /* ---------- sample data ---------- */

  // A small, plausible history placed relative to `now` so the demo always
  // shows one flight in the air, a couple ahead and a few in the past.
  function sampleFlights(airports, now) {
    var defs = [
      // [airline, number, from, to, start offset in hours from now, aircraft, seat]
      ['TP', '82', 'GRU', 'LIS', -4.5, 'Airbus A330-900', '23A'],
      ['TP', '1356', 'LIS', 'LHR', 26, 'Airbus A320neo', '11C'],
      ['BA', '117', 'LHR', 'JFK', 24 * 6 + 3, 'Boeing 777-300ER', '34K'],
      ['LA', '8084', 'JFK', 'GRU', 24 * 15, 'Boeing 787-9', '18A'],
      ['LA', '3310', 'CGH', 'SDU', -24 * 12, 'Airbus A319', '7F'],
      ['G3', '1021', 'SDU', 'CGH', -24 * 10, 'Boeing 737-800', '14D'],
      ['AF', '457', 'GRU', 'CDG', -24 * 64, 'Boeing 777-300ER', '41J'],
      ['AF', '1280', 'CDG', 'FCO', -24 * 60, 'Airbus A321', '9A'],
      ['AZ', '674', 'FCO', 'GRU', -24 * 52, 'Airbus A350-900', '27L'],
      ['EK', '262', 'GRU', 'DXB', -24 * 190, 'Airbus A380-800', '52A'],
      ['EK', '318', 'DXB', 'NRT', -24 * 188, 'Boeing 777-300ER', '30H'],
      ['JL', '6', 'HND', 'JFK', -24 * 176, 'Airbus A350-1000', '45C'],
      ['AA', '951', 'JFK', 'GRU', -24 * 170, 'Boeing 777-200', '21B'],
      ['AD', '4012', 'VCP', 'REC', -24 * 400, 'Embraer E195-E2', '5A'],
      ['AD', '4013', 'REC', 'VCP', -24 * 393, 'Embraer E195-E2', '6D']
    ];
    var out = [];
    defs.forEach(function (d, i) {
      var a = airports[d[2]], b = airports[d[3]];
      if (!a || !b) return;
      var dep = Math.round((now + d[4] * HOUR) / (5 * MIN)) * 5 * MIN;
      var arr = dep + estimateDurationMin(distanceKm(a, b)) * MIN;
      var f = {
        id: 'sample-' + (i + 1), airline: d[0], number: d[1], from: d[2], to: d[3],
        depUtc: dep, arrUtc: arr, aircraft: d[5], seat: d[6], sample: true
      };
      if (i === 1) { f.estDepUtc = dep + 35 * MIN; f.estArrUtc = arr + 25 * MIN; }
      out.push(f);
    });
    return out;
  }

  var api = {
    MIN: MIN, HOUR: HOUR, DAY: DAY,
    distanceKm: distanceKm, intermediate: intermediate, greatCircle: greatCircle, bearing: bearing,
    estimateDurationMin: estimateDurationMin,
    wallParts: wallParts, tzOffsetMs: tzOffsetMs, localToUtc: localToUtc, utcToLocal: utcToLocal,
    nextLocalTime: nextLocalTime, nearestLocalTime: nearestLocalTime, dayShift: dayShift,
    parseFlightNo: parseFlightNo, times: times, status: status, durationMin: durationMin,
    sortFlights: sortFlights, connection: connection, stats: stats,
    fold: fold, searchAirports: searchAirports, toICS: toICS, fmtDuration: fmtDuration,
    sampleFlights: sampleFlights
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Core = api;
})(typeof self !== 'undefined' ? self : this);
