/* Skylog — UI. Data lives only in this browser (localStorage). */
(function () {
  'use strict';

  var Core = window.Core, AP = window.Airports.byIata, AP_LIST = window.Airports.list;
  var STORE = 'skylog.v1';
  var $ = function (s, el) { return (el || document).querySelector(s); };

  /* ---------- state ---------- */

  var state = load();
  var passportYear = 0;
  var maps = {};

  function load() {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(STORE)); } catch (e) { /* corrupt or blocked */ }
    s = s && typeof s === 'object' ? s : {};
    return {
      flights: Array.isArray(s.flights) ? s.flights.filter(validFlight) : [],
      settings: Object.assign({ units: 'km', clock: '24', lang: 'auto' }, s.settings || {})
    };
  }
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { toast(t('saveFailed')); }
  }
  function validFlight(f) {
    return f && typeof f.id === 'string' && AP[f.from] && AP[f.to] &&
      isFinite(f.depUtc) && isFinite(f.arrUtc) && f.arrUtc > f.depUtc;
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

  /* ---------- i18n ---------- */

  var STR = {
    en: {
      tabFlights: 'Flights', tabPassport: 'Passport', tabSettings: 'Settings',
      myFlights: 'My flights', addFlight: 'Add flight', upcoming: 'Upcoming', past: 'Past',
      emptyTitle: 'No flights yet', emptyText: 'Add your next trip to follow it on the map, or load a few sample flights to look around.',
      loadSamples: 'Load sample flights',
      scheduled: 'Scheduled', onTime: 'On time', delayed: 'Delayed', boarding: 'Boarding', enroute: 'In the air',
      landed: 'Landed', cancelled: 'Cancelled', early: 'Early',
      departsIn: 'Departs in {0}', landsIn: 'Lands in {0}', landedAgo: 'Landed {0} ago', landedOn: 'Landed {0}',
      lateBy: '{0} late', earlyBy: '{0} early', depLate: 'Departure {0} late', arrLate: 'arrival {0} late',
      flightCancelled: 'This flight was cancelled',
      departure: 'Departure', arrival: 'Arrival', duration: 'Duration', distance: 'Distance', timeChange: 'Time change',
      aircraft: 'Aircraft', seat: 'Seat', booking: 'Booking code', notes: 'Notes', none: 'None',
      elapsed: '{0} flown', remaining: '{0} to go', connection: 'Connection in {0}: {1}', tightConn: 'Tight connection in {0}: {1}',
      share: 'Share', calendar: 'Add to calendar', edit: 'Edit', del: 'Delete', back: 'Back',
      confirmDelete: 'Delete this flight?', deleted: 'Flight deleted', copied: 'Copied to clipboard', saved: 'Saved',
      mapNote: 'Position estimated from flight times',
      pickFlight: 'Select a flight', pickFlightText: 'Choose a flight from the list to see its route and details.',
      newFlight: 'New flight', editFlight: 'Edit flight', flightNo: 'Flight number', date: 'Date', from: 'From', to: 'To',
      departs: 'Departs', arrives: 'Arrives', localTime: 'local time', searchAirport: 'City or airport code',
      more: 'Seat, aircraft, booking, notes', revised: 'Delay or cancellation',
      newDep: 'New departure time', newArr: 'New arrival time', markCancelled: 'Flight was cancelled',
      estHint: 'Arrival estimated from the distance — change it to match your ticket.',
      cancel: 'Cancel', save: 'Save', add: 'Add',
      errAirports: 'Choose both airports from the list.', errSame: 'Origin and destination must differ.',
      errDate: 'Enter the date and departure time.', errArr: 'Enter the arrival time.', errNo: 'Use a flight number like TP1356.',
      errLong: 'That would be a flight of over 24 hours — check the times.',
      allTime: 'All time', flights: 'Flights', flightTime: 'Time in the air', airports: 'Airports', countries: 'Countries',
      airlines: 'Airlines', aroundEarth: '{0}× around the Earth', toMoon: '{0}% of the way to the Moon',
      domIntl: '{0} domestic · {1} international', longest: 'Longest flight', shortest: 'Shortest flight',
      topAirports: 'Most visited airports', topAirlines: 'Most flown airlines', topRoutes: 'Most flown routes',
      topAircraft: 'Aircraft types', visited: 'Countries visited', passportEmpty: 'Your passport fills up as flights land.',
      days: 'days', hours: 'hours',
      language: 'Language', auto: 'Auto', units: 'Distance', clock: 'Clock', data: 'Your data',
      dataText: 'Flights are stored only on this device.', exportBtn: 'Export backup', importBtn: 'Import backup',
      removeSamples: 'Remove sample flights', eraseAll: 'Erase everything', confirmErase: 'Erase all flights on this device?',
      imported: '{0} flights imported', importFailed: 'That file is not a Skylog backup', saveFailed: 'Could not save on this device',
      about: 'About', aboutText: 'Skylog follows your flights by their times: status and the aircraft position are worked out from the schedule you enter, and you can update the times when a flight is delayed. It does not receive live airline or radar data.',
      credits: 'Airport data: mwgg/Airports (MIT). Map outlines: Natural Earth (public domain).',
      investorLink: 'Open Investor Management'
    },
    pt: {
      tabFlights: 'Voos', tabPassport: 'Passaporte', tabSettings: 'Ajustes',
      myFlights: 'Meus voos', addFlight: 'Adicionar voo', upcoming: 'Próximos', past: 'Anteriores',
      emptyTitle: 'Nenhum voo ainda', emptyText: 'Adicione sua próxima viagem para acompanhá-la no mapa, ou carregue alguns voos de exemplo para conhecer o app.',
      loadSamples: 'Carregar voos de exemplo',
      scheduled: 'Programado', onTime: 'No horário', delayed: 'Atrasado', boarding: 'Embarque', enroute: 'Em voo',
      landed: 'Pousou', cancelled: 'Cancelado', early: 'Adiantado',
      departsIn: 'Parte em {0}', landsIn: 'Pousa em {0}', landedAgo: 'Pousou há {0}', landedOn: 'Pousou em {0}',
      lateBy: '{0} de atraso', earlyBy: '{0} adiantado', depLate: 'Partida com {0} de atraso', arrLate: 'chegada com {0} de atraso',
      flightCancelled: 'Este voo foi cancelado',
      departure: 'Partida', arrival: 'Chegada', duration: 'Duração', distance: 'Distância', timeChange: 'Fuso',
      aircraft: 'Aeronave', seat: 'Assento', booking: 'Localizador', notes: 'Notas', none: 'Nenhum',
      elapsed: '{0} voados', remaining: 'faltam {0}', connection: 'Conexão em {0}: {1}', tightConn: 'Conexão apertada em {0}: {1}',
      share: 'Compartilhar', calendar: 'Pôr no calendário', edit: 'Editar', del: 'Excluir', back: 'Voltar',
      confirmDelete: 'Excluir este voo?', deleted: 'Voo excluído', copied: 'Copiado', saved: 'Salvo',
      mapNote: 'Posição estimada pelos horários do voo',
      pickFlight: 'Selecione um voo', pickFlightText: 'Escolha um voo na lista para ver a rota e os detalhes.',
      newFlight: 'Novo voo', editFlight: 'Editar voo', flightNo: 'Número do voo', date: 'Data', from: 'Origem', to: 'Destino',
      departs: 'Partida', arrives: 'Chegada', localTime: 'hora local', searchAirport: 'Cidade ou código do aeroporto',
      more: 'Assento, aeronave, localizador, notas', revised: 'Atraso ou cancelamento',
      newDep: 'Novo horário de partida', newArr: 'Novo horário de chegada', markCancelled: 'O voo foi cancelado',
      estHint: 'Chegada estimada pela distância — ajuste para o horário da sua passagem.',
      cancel: 'Cancelar', save: 'Salvar', add: 'Adicionar',
      errAirports: 'Escolha os dois aeroportos na lista.', errSame: 'Origem e destino precisam ser diferentes.',
      errDate: 'Informe a data e o horário de partida.', errArr: 'Informe o horário de chegada.', errNo: 'Use um número de voo como TP1356.',
      errLong: 'Isso daria um voo de mais de 24 horas — confira os horários.',
      allTime: 'Tudo', flights: 'Voos', flightTime: 'Tempo no ar', airports: 'Aeroportos', countries: 'Países',
      airlines: 'Companhias', aroundEarth: '{0}× a volta na Terra', toMoon: '{0}% do caminho até a Lua',
      domIntl: '{0} nacionais · {1} internacionais', longest: 'Voo mais longo', shortest: 'Voo mais curto',
      topAirports: 'Aeroportos mais visitados', topAirlines: 'Companhias mais voadas', topRoutes: 'Rotas mais voadas',
      topAircraft: 'Tipos de aeronave', visited: 'Países visitados', passportEmpty: 'Seu passaporte se preenche conforme os voos pousam.',
      days: 'dias', hours: 'horas',
      language: 'Idioma', auto: 'Auto', units: 'Distância', clock: 'Relógio', data: 'Seus dados',
      dataText: 'Os voos ficam guardados só neste aparelho.', exportBtn: 'Exportar backup', importBtn: 'Importar backup',
      removeSamples: 'Remover voos de exemplo', eraseAll: 'Apagar tudo', confirmErase: 'Apagar todos os voos deste aparelho?',
      imported: '{0} voos importados', importFailed: 'Esse arquivo não é um backup do Skylog', saveFailed: 'Não foi possível salvar neste aparelho',
      about: 'Sobre', aboutText: 'O Skylog acompanha seus voos pelos horários: o status e a posição do avião são calculados a partir dos horários que você informa, e dá para atualizá-los quando um voo atrasa. Ele não recebe dados ao vivo das companhias nem de radar.',
      credits: 'Dados de aeroportos: mwgg/Airports (MIT). Contornos do mapa: Natural Earth (domínio público).',
      investorLink: 'Abrir o Investor Management'
    }
  };

  function lang() {
    var l = state.settings.lang;
    if (l === 'pt' || l === 'en') return l;
    return /^pt/i.test(navigator.language || '') ? 'pt' : 'en';
  }
  function locale() { return lang() === 'pt' ? 'pt-BR' : 'en-GB'; }
  function t(key) {
    var s = STR[lang()][key] || STR.en[key] || key, args = arguments;
    return s.replace(/\{(\d)\}/g, function (m, i) { return args[+i + 1]; });
  }

  /* ---------- formatting ---------- */

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmtTime(ms, tz) {
    return new Intl.DateTimeFormat(locale(), {
      timeZone: tz, hour: 'numeric', minute: '2-digit', hourCycle: state.settings.clock === '12' ? 'h12' : 'h23'
    }).format(ms).replace(/\s/g, ' ');
  }
  function fmtDate(ms, tz, long) {
    var sameYear = Core.wallParts(ms, tz).y === new Date().getFullYear();
    return new Intl.DateTimeFormat(locale(), {
      timeZone: tz, weekday: 'short', day: 'numeric', month: long ? 'long' : 'short', year: sameYear ? undefined : 'numeric'
    }).format(ms);
  }
  function tzName(ms, tz) {
    var p = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'shortOffset' }).formatToParts(ms)
      .filter(function (x) { return x.type === 'timeZoneName'; })[0];
    return p ? p.value.replace('GMT', 'UTC') : tz;
  }
  function fmtNum(n, digits) {
    return new Intl.NumberFormat(locale(), { maximumFractionDigits: digits || 0 }).format(n);
  }
  function distVal(km) { return state.settings.units === 'mi' ? km * 0.621371 : km; }
  function fmtDist(km) { return fmtNum(distVal(km)) + ' ' + state.settings.units; }
  var dur = Core.fmtDuration;
  function flightCode(f) { return (f.airline || '') + (f.airline && f.number ? ' ' : '') + (f.number || ''); }
  function hue(code) {
    var h = 0;
    for (var i = 0; i < code.length; i++) h = (h * 31 + code.charCodeAt(i)) % 360;
    return h;
  }
  function flag(cc) {
    if (!/^[A-Z]{2}$/.test(cc || '')) return '';
    return String.fromCodePoint(0x1F1E6 + cc.charCodeAt(0) - 65, 0x1F1E6 + cc.charCodeAt(1) - 65);
  }
  function countryName(cc) {
    try { return new Intl.DisplayNames([locale()], { type: 'region' }).of(cc) || cc; } catch (e) { return cc; }
  }

  var AIRLINES = {
    AA: 'American Airlines', AC: 'Air Canada', AD: 'Azul', AF: 'Air France', AI: 'Air India', AM: 'Aeroméxico',
    AR: 'Aerolíneas Argentinas', AS: 'Alaska Airlines', AT: 'Royal Air Maroc', AV: 'Avianca', AY: 'Finnair',
    AZ: 'ITA Airways', B6: 'JetBlue', BA: 'British Airways', BR: 'EVA Air', CA: 'Air China', CI: 'China Airlines',
    CM: 'Copa Airlines', CX: 'Cathay Pacific', CZ: 'China Southern', DL: 'Delta Air Lines', DY: 'Norwegian',
    EI: 'Aer Lingus', EK: 'Emirates', ET: 'Ethiopian Airlines', EW: 'Eurowings', EY: 'Etihad Airways',
    F9: 'Frontier Airlines', FR: 'Ryanair', G3: 'GOL', GA: 'Garuda Indonesia', H2: 'Sky Airline', HA: 'Hawaiian Airlines',
    IB: 'Iberia', JJ: 'LATAM Brasil', JL: 'Japan Airlines', KE: 'Korean Air', KL: 'KLM', LA: 'LATAM Airlines',
    LH: 'Lufthansa', LO: 'LOT Polish Airlines', LX: 'SWISS', LY: 'El Al', MH: 'Malaysia Airlines', MS: 'EgyptAir',
    MU: 'China Eastern', NH: 'ANA', NK: 'Spirit Airlines', NZ: 'Air New Zealand', OS: 'Austrian Airlines',
    OZ: 'Asiana Airlines', PR: 'Philippine Airlines', QF: 'Qantas', QR: 'Qatar Airways', RJ: 'Royal Jordanian',
    SA: 'South African Airways', SK: 'SAS', SN: 'Brussels Airlines', SQ: 'Singapore Airlines', SU: 'Aeroflot',
    SV: 'Saudia', TG: 'Thai Airways', TK: 'Turkish Airlines', TP: 'TAP Air Portugal', U2: 'easyJet', UA: 'United Airlines',
    UX: 'Air Europa', VA: 'Virgin Australia', VN: 'Vietnam Airlines', VS: 'Virgin Atlantic', VY: 'Vueling',
    W6: 'Wizz Air', WN: 'Southwest Airlines', WS: 'WestJet', '2Z': 'Voepass', '6E': 'IndiGo', '9W': 'Jet Airways'
  };
  function airlineName(code) { return AIRLINES[code] || code || ''; }

  var PLANE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21.500 12c0 .700-.600 1.300-1.400 1.300h-4.600l-4.300 6.200H9l2.100-6.200H6.400l-1.700 2.200H3l1-3.500-1-3.500h1.700l1.700 2.200h4.700L9 4.500h2.200l4.300 6.200h4.600c.800 0 1.400.600 1.400 1.300z"/></svg>';
  var ICON = {
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
    back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 6-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    share: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4m0 0L8 8m4-4 4 4M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    cal: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2.500" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 10h16M8 3v4M16 3v4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    edit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 20 4-1L19 8l-3-3L5 16l-1 4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
    trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };

  /* ---------- status text ---------- */

  function pill(f, st) {
    var cls = '', label;
    if (st.phase === 'cancelled') { cls = 'bad'; label = t('cancelled'); }
    else if (st.phase === 'landed') { label = t('landed'); }
    else if (st.phase === 'enroute') { cls = st.delayed ? 'warn' : 'air'; label = t('enroute'); }
    else if (st.delayed) { cls = 'warn'; label = t('delayed'); }
    else if (st.phase === 'boarding') { cls = 'ok'; label = t('boarding'); }
    else { cls = 'ok'; label = f.estDepUtc || f.estArrUtc ? t('onTime') : t('scheduled'); }
    return '<span class="pill ' + cls + '">' + esc(label) + '</span>';
  }
  function countdown(f, st, now) {
    if (st.phase === 'cancelled') return t('flightCancelled');
    if (st.phase === 'scheduled' || st.phase === 'boarding') return t('departsIn', dur(st.untilDep / Core.MIN));
    if (st.phase === 'enroute') return t('landsIn', dur(st.untilArr / Core.MIN));
    var ago = (now - st.arr) / Core.MIN;
    if (ago < 48 * 60) return t('landedAgo', dur(ago));
    return t('landedOn', fmtDate(st.arr, AP[f.to].tz));
  }
  function delayLine(st) {
    if (st.phase === 'cancelled') return '';
    if (st.depDelay >= 15 && st.arrDelay >= 15) {
      return '<b class="warn">' + esc(t('depLate', dur(st.depDelay))) + '</b>, ' + esc(t('arrLate', dur(st.arrDelay)));
    }
    if (st.arrDelay >= 15) return '<b class="warn">' + esc(t('lateBy', dur(st.arrDelay))) + '</b>';
    if (st.depDelay >= 15) return '<b class="warn">' + esc(t('depLate', dur(st.depDelay))) + '</b>';
    if (st.early) return '<b class="ok">' + esc(t('earlyBy', dur(-st.arrDelay))) + '</b>';
    return '';
  }
  function daySup(f, st) {
    var n = Core.dayShift(st.dep, AP[f.from].tz, st.arr, AP[f.to].tz);
    return n ? '<sup>' + (n > 0 ? '+' : '') + n + '</sup>' : '';
  }

  /* ---------- routing ---------- */

  function route() {
    var h = location.hash.replace(/^#\/?/, '');
    if (h === 'passport') return { view: 'passport' };
    if (h === 'settings') return { view: 'settings' };
    if (h.indexOf('f/') === 0) {
      var id = decodeURIComponent(h.slice(2));
      if (findFlight(id)) return { view: 'flight', id: id };
    }
    return { view: 'flights' };
  }
  function findFlight(id) { return state.flights.filter(function (f) { return f.id === id; })[0]; }
  function isWide() { return window.matchMedia('(min-width: 900px)').matches; }

  function render() {
    var r = route(), now = Date.now();
    document.documentElement.lang = lang() === 'pt' ? 'pt-BR' : 'en';
    document.body.dataset.view = r.view;
    document.querySelectorAll('[data-i18n]').forEach(function (el) { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('.tab').forEach(function (el) {
      var on = el.dataset.tab === (r.view === 'flight' ? 'flights' : r.view);
      el.classList.toggle('active', on);
      if (on) el.setAttribute('aria-current', 'page'); else el.removeAttribute('aria-current');
    });
    var list = $('#list'), detail = $('#detail');
    if (r.view === 'passport') { list.innerHTML = passportHTML(now); mountPassportMap(now); bindPassport(); return; }
    if (r.view === 'settings') { list.innerHTML = settingsHTML(); return; }
    var sorted = Core.sortFlights(state.flights, now);
    var selected = r.id;
    if (!selected && isWide()) {
      var first = sorted.upcoming[0] || sorted.past[0];
      selected = first && first.id;
    }
    list.innerHTML = listHTML(sorted, now, selected);
    var f = selected && findFlight(selected);
    if (f) { detail.innerHTML = detailHTML(f, now); mountDetailMap(f, now); }
    else detail.innerHTML = '<div class="empty">' + PLANE + '<h2>' + esc(t('pickFlight')) + '</h2><p>' + esc(t('pickFlightText')) + '</p></div>';
  }

  /* ---------- list ---------- */

  function cardHTML(f, now, selected) {
    var a = AP[f.from], b = AP[f.to], st = Core.status(f, now);
    var live = st.phase === 'enroute';
    var pct = Math.round(st.progress * 100);
    return '<a class="card' + (st.phase === 'landed' || st.phase === 'cancelled' ? ' past' : '') + (f.id === selected ? ' selected' : '') +
      '" href="#/f/' + encodeURIComponent(f.id) + '">' +
      '<div class="card-top">' +
        (f.airline ? '<span class="badge" style="--hue:' + hue(f.airline) + '">' + esc(f.airline) + '</span>' : '') +
        '<span class="name"><b>' + esc(flightCode(f) || f.from + '–' + f.to) + '</b>' + esc(airlineName(f.airline)) + '</span>' +
        pill(f, st) +
      '</div>' +
      '<div class="route">' +
        '<div class="end"><b>' + f.from + '</b><span class="num">' + esc(fmtTime(st.dep, a.tz)) + '</span></div>' +
        '<div class="track' + (live ? ' live' : '') + '">' + (live ? '<i style="width:' + pct + '%"></i>' : '') +
          '<span style="position:absolute;top:0;left:' + (live ? pct : 50) + '%">' + PLANE + '</span></div>' +
        '<div class="end r"><b>' + f.to + '</b><span class="num">' + esc(fmtTime(st.arr, b.tz)) + daySup(f, st) + '</span></div>' +
      '</div>' +
      '<div class="card-foot"><span>' + esc(fmtDate(st.dep, a.tz)) + '</span><b>' + esc(countdown(f, st, now)) + '</b></div>' +
    '</a>';
  }

  function listHTML(sorted, now, selected) {
    var h = '<div class="head"><h1>' + esc(t('myFlights')) + '</h1>' +
      '<button class="btn primary round" data-act="add" aria-label="' + esc(t('addFlight')) + '">' + ICON.plus + '</button></div>';
    if (!state.flights.length) {
      return h + '<div class="empty">' + PLANE + '<h2>' + esc(t('emptyTitle')) + '</h2><p>' + esc(t('emptyText')) + '</p>' +
        '<button class="btn primary" data-act="add">' + ICON.plus + esc(t('addFlight')) + '</button>' +
        '<button class="btn" data-act="samples">' + esc(t('loadSamples')) + '</button></div>';
    }
    if (sorted.upcoming.length) {
      h += '<div class="section-label">' + esc(t('upcoming')) + '</div>';
      sorted.upcoming.forEach(function (f, i) {
        h += cardHTML(f, now, selected);
        var c = Core.connection(f, sorted.upcoming[i + 1]);
        if (c) {
          h += '<div class="conn' + (c.tight ? ' tight' : '') + '">' +
            esc(t(c.tight ? 'tightConn' : 'connection', c.airport, dur(c.minutes))) + '</div>';
        }
      });
    }
    if (sorted.past.length) {
      h += '<div class="section-label">' + esc(t('past')) + '</div>';
      sorted.past.forEach(function (f) { h += cardHTML(f, now, selected); });
    }
    return h;
  }

  /* ---------- detail ---------- */

  function legHTML(kind, f, st) {
    var isDep = kind === 'dep', ap = AP[isDep ? f.from : f.to];
    var at = isDep ? st.dep : st.arr, sched = isDep ? f.depUtc : f.arrUtc;
    var diff = Math.round((at - sched) / Core.MIN), cls = diff >= 15 ? ' late' : diff <= -10 ? ' early' : '';
    return '<div class="leg' + (isDep ? '' : ' r') + '">' +
      '<div class="k">' + esc(t(isDep ? 'departure' : 'arrival')) + '</div>' +
      '<div class="code">' + ap.iata + '</div>' +
      '<div class="city">' + esc(ap.city || ap.name) + ' ' + flag(ap.country) + '</div>' +
      '<div class="ap">' + esc(ap.name) + '</div>' +
      '<div class="time num' + cls + '">' + (diff ? '<s>' + esc(fmtTime(sched, ap.tz)) + '</s>' : '') + esc(fmtTime(at, ap.tz)) + '</div>' +
      '<div class="date">' + esc(fmtDate(at, ap.tz)) + ' · ' + esc(tzName(at, ap.tz)) + '</div>' +
    '</div>';
  }

  function fact(k, v) { return '<div class="fact"><div class="k">' + esc(k) + '</div><div class="v">' + v + '</div></div>'; }

  function detailHTML(f, now) {
    var a = AP[f.from], b = AP[f.to], st = Core.status(f, now);
    var km = Core.distanceKm(a, b), min = Core.durationMin(f);
    var shiftH = (Core.tzOffsetMs(st.arr, b.tz) - Core.tzOffsetMs(st.arr, a.tz)) / Core.HOUR;
    var shift = shiftH === 0 ? t('none') : (shiftH > 0 ? '+' : '−') + fmtNum(Math.abs(shiftH), 2) + ' h';
    var extra = delayLine(st);
    var h = '<div class="d-head">' +
      '<a class="btn round back" href="#/" aria-label="' + esc(t('back')) + '">' + ICON.back + '</a>' +
      '<div class="t"><h1>' + esc(flightCode(f) || f.from + ' – ' + f.to) + '</h1><span>' + esc(airlineName(f.airline)) + '</span></div>' +
      pill(f, st) + '</div>';
    h += '<div class="hero"><div class="big num">' + esc(countdown(f, st, now)) + '</div>' +
      '<div class="sub">' + esc(a.city || a.name) + ' → ' + esc(b.city || b.name) + (extra ? ' · ' + extra : '') + '</div></div>';
    h += '<div class="map-wrap" id="map-detail"><span class="map-note">' + esc(st.phase === 'enroute' ? t('mapNote') : '') + '</span></div>';
    h += '<div class="panel">';
    if (st.phase === 'enroute') {
      h += '<div class="prog" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(st.progress * 100) +
        '"><i style="width:' + (st.progress * 100).toFixed(1) + '%"></i></div>' +
        '<div class="prog-legend num"><span>' + esc(t('elapsed', fmtDist(km * st.progress))) + '</span><span>' +
        esc(t('remaining', fmtDist(km * (1 - st.progress)))) + '</span></div><div style="height:14px"></div>';
    }
    h += '<div class="legs">' + legHTML('dep', f, st) + legHTML('arr', f, st) + '</div></div>';
    h += '<div class="panel"><div class="facts">' +
      fact(t('duration'), esc(dur(min))) + fact(t('distance'), esc(fmtDist(km))) + fact(t('timeChange'), esc(shift)) +
      (f.aircraft ? fact(t('aircraft'), esc(f.aircraft)) : '') + (f.seat ? fact(t('seat'), esc(f.seat)) : '') +
      (f.pnr ? fact(t('booking'), esc(f.pnr)) : '') + '</div></div>';
    if (f.notes) h += '<div class="panel"><h3>' + esc(t('notes')) + '</h3><div class="notes">' + esc(f.notes) + '</div></div>';
    h += '<div class="actions">' +
      '<button class="btn" data-act="share" data-id="' + esc(f.id) + '">' + ICON.share + esc(t('share')) + '</button>' +
      '<button class="btn" data-act="ics" data-id="' + esc(f.id) + '">' + ICON.cal + esc(t('calendar')) + '</button>' +
      '<button class="btn" data-act="edit" data-id="' + esc(f.id) + '">' + ICON.edit + esc(t('edit')) + '</button>' +
      '<button class="btn danger" data-act="delete" data-id="' + esc(f.id) + '">' + ICON.trash + esc(t('del')) + '</button></div>';
    return h;
  }

  function getMap(name) {
    if (!maps[name]) {
      var cv = document.createElement('canvas');
      cv.setAttribute('role', 'img');
      maps[name] = new window.MapView(cv);
    }
    return maps[name];
  }
  function mountDetailMap(f, now) {
    var slot = $('#map-detail'), m = getMap('detail'), st = Core.status(f, now);
    slot.insertBefore(m.canvas, slot.firstChild);
    m.canvas.setAttribute('aria-label', f.from + ' → ' + f.to);
    var prog = st.phase === 'enroute' ? st.progress : st.phase === 'landed' ? 1 : 0;
    m.setData([{ path: Core.greatCircle(AP[f.from], AP[f.to], 96), progress: prog, from: AP[f.from], to: AP[f.to] }], f.id + ':' + f.from + f.to);
  }

  /* ---------- passport ---------- */

  function rankHTML(title, items, label) {
    if (!items.length) return '';
    var max = items[0].count;
    return '<div class="panel"><h3>' + esc(title) + '</h3>' + items.map(function (it) {
      return '<div class="rank"><span class="n">' + label(it.key) + '</span><span class="c num">' + it.count + '</span>' +
        '<span class="bar"><i style="width:' + Math.round(it.count / max * 100) + '%"></i></span></div>';
    }).join('') + '</div>';
  }

  function passportHTML(now) {
    var all = Core.stats(state.flights, AP, now);
    if (passportYear && all.yearList.indexOf(passportYear) < 0) passportYear = 0;
    var s = passportYear ? Core.stats(state.flights, AP, now, passportYear) : all;
    var h = '<div class="wide-center"><div class="head"><h1>' + esc(t('tabPassport')) + '</h1></div>';
    if (!all.flights) {
      return h + '<div class="empty">' + PLANE + '<h2>' + esc(t('emptyTitle')) + '</h2><p>' + esc(t('passportEmpty')) + '</p></div></div>';
    }
    h += '<div class="chips"><button class="chip' + (passportYear ? '' : ' on') + '" data-year="0">' + esc(t('allTime')) + '</button>' +
      all.yearList.map(function (y) {
        return '<button class="chip' + (passportYear === y ? ' on' : '') + '" data-year="' + y + '">' + y + '</button>';
      }).join('') + '</div>';
    var hrs = s.minutes / 60, bigTime = hrs >= 48;
    h += '<div class="tiles">' +
      '<div class="tile"><div class="k">' + esc(t('flights')) + '</div><div class="v num">' + s.flights + '</div><div class="s">' +
        esc(t('domIntl', s.domestic, s.international)) + '</div></div>' +
      '<div class="tile"><div class="k">' + esc(t('distance')) + '</div><div class="v num">' + fmtNum(distVal(s.km)) + '<small>' + state.settings.units +
        '</small></div><div class="s">' + esc(t('aroundEarth', fmtNum(s.aroundEarth, 1))) + ' · ' + esc(t('toMoon', fmtNum(s.toMoon * 100, 1))) + '</div></div>' +
      '<div class="tile"><div class="k">' + esc(t('flightTime')) + '</div><div class="v num">' + fmtNum(bigTime ? hrs / 24 : hrs, 1) + '<small>' +
        esc(t(bigTime ? 'days' : 'hours')) + '</small></div><div class="s">' + esc(dur(s.minutes)) + '</div></div>' +
      '<div class="tile"><div class="k">' + esc(t('airports')) + '</div><div class="v num">' + s.airportCount + '</div><div class="s">' +
        s.countryCount + ' ' + esc(t('countries').toLowerCase()) + ' · ' + s.airlineCount + ' ' + esc(t('airlines').toLowerCase()) + '</div></div>' +
    '</div>';
    h += '<div class="map-wrap" id="map-passport"></div>';
    h += '<div class="cols">';
    if (s.longest) {
      h += '<div class="panel"><h3>' + esc(t('longest')) + '</h3><div class="rank"><span class="n">' + s.longest.from + ' → ' + s.longest.to +
        '</span><span class="c num">' + esc(fmtDist(s.longest.km)) + '</span></div><h3 style="margin-top:14px">' + esc(t('shortest')) +
        '</h3><div class="rank"><span class="n">' + s.shortest.from + ' → ' + s.shortest.to + '</span><span class="c num">' +
        esc(fmtDist(s.shortest.km)) + '</span></div></div>';
    }
    h += rankHTML(t('topAirports'), s.topAirports, function (k) { return '<b>' + k + '</b> ' + esc(AP[k].city || AP[k].name); });
    h += rankHTML(t('topRoutes'), s.topRoutes, function (k) { return esc(k.replace('–', ' ⇄ ')); });
    h += rankHTML(t('topAirlines'), s.topAirlines, function (k) { return esc(airlineName(k)); });
    h += rankHTML(t('topAircraft'), s.topAircraft, function (k) { return esc(k); });
    var cc = Object.keys(s.countries).sort(function (x, y) { return s.countries[y] - s.countries[x]; });
    h += '<div class="panel"><h3>' + esc(t('visited')) + '</h3><div class="flags" aria-hidden="true">' + cc.map(flag).join('') + '</div>' +
      '<div class="fine">' + esc(cc.map(countryName).join(', ')) + '</div></div>';
    return h + '</div></div>';
  }
  function mountPassportMap(now) {
    var slot = $('#map-passport');
    if (!slot) return;
    var s = Core.stats(state.flights, AP, now, passportYear || undefined), m = getMap('passport');
    slot.appendChild(m.canvas);
    var seen = {}, routes = [];
    s.legs.forEach(function (l) {
      var k = [l.from.iata, l.to.iata].sort().join();
      if (seen[k]) return;
      seen[k] = true;
      routes.push({ path: Core.greatCircle(l.from, l.to, 48), progress: 1, from: l.from, to: l.to });
    });
    m.setData(routes, 'passport:' + passportYear + ':' + routes.length, { labels: routes.length <= 12 });
  }
  function bindPassport() {
    document.querySelectorAll('.chip').forEach(function (c) {
      c.addEventListener('click', function () { passportYear = +c.dataset.year; render(); });
    });
  }

  /* ---------- settings ---------- */

  function seg(key, opts) {
    return '<div class="seg" role="group">' + opts.map(function (o) {
      var on = state.settings[key] === o[0];
      return '<button type="button" class="' + (on ? 'on' : '') + '" aria-pressed="' + on + '" data-set="' + key + '" data-val="' + o[0] + '">' + esc(o[1]) + '</button>';
    }).join('') + '</div>';
  }
  function settingsHTML() {
    var hasSamples = state.flights.some(function (f) { return f.sample; });
    return '<div class="wide-center" style="max-width:640px"><div class="head"><h1>' + esc(t('tabSettings')) + '</h1></div>' +
      '<div class="panel">' +
        '<div class="set-row"><div class="l"><b>' + esc(t('language')) + '</b></div>' + seg('lang', [['auto', t('auto')], ['en', 'English'], ['pt', 'Português']]) + '</div>' +
        '<div class="set-row"><div class="l"><b>' + esc(t('units')) + '</b></div>' + seg('units', [['km', 'km'], ['mi', 'mi']]) + '</div>' +
        '<div class="set-row"><div class="l"><b>' + esc(t('clock')) + '</b></div>' + seg('clock', [['24', '24h'], ['12', '12h']]) + '</div>' +
      '</div>' +
      '<div class="panel"><h3>' + esc(t('data')) + '</h3><p class="fine" style="margin-bottom:12px">' + esc(t('dataText')) + '</p><div class="actions">' +
        '<button class="btn" data-act="export">' + esc(t('exportBtn')) + '</button>' +
        '<button class="btn" data-act="import">' + esc(t('importBtn')) + '</button>' +
        (hasSamples ? '<button class="btn" data-act="unsample">' + esc(t('removeSamples')) + '</button>'
          : '<button class="btn" data-act="samples">' + esc(t('loadSamples')) + '</button>') +
        '<button class="btn danger" data-act="erase">' + esc(t('eraseAll')) + '</button>' +
      '</div><input type="file" id="import-file" accept="application/json,.json" hidden></div>' +
      '<div class="panel"><h3>' + esc(t('about')) + '</h3><p>' + esc(t('aboutText')) + '</p>' +
        '<p class="fine" style="margin-top:10px">' + esc(t('credits')) + '</p>' +
        '<p class="fine" style="margin-top:10px"><a href="../">' + esc(t('investorLink')) + '</a></p></div></div>';
  }

  /* ---------- add / edit sheet ---------- */

  function field(label, inner, cls) {
    return '<label class="field' + (cls ? ' ' + cls : '') + '"><span>' + esc(label) + '</span>' + inner + '</label>';
  }
  function apLabel(a) { return a ? a.iata + ' · ' + (a.city || a.name) : ''; }

  function openSheet(f) {
    var sheet = $('#sheet'), editing = !!f;
    var a = f && AP[f.from], b = f && AP[f.to];
    var depLocal = f ? Core.utcToLocal(f.depUtc, a.tz) : '';
    var v = {
      no: f ? (f.airline || '') + (f.number || '') : '',
      date: depLocal.slice(0, 10), dep: depLocal.slice(11),
      arr: f ? Core.utcToLocal(f.arrUtc, b.tz).slice(11) : '',
      estDep: f && f.estDepUtc ? Core.utcToLocal(f.estDepUtc, a.tz).slice(11) : '',
      estArr: f && f.estArrUtc ? Core.utcToLocal(f.estArrUtc, b.tz).slice(11) : ''
    };
    var hasMore = f && (f.seat || f.aircraft || f.pnr || f.notes);
    var hasRev = f && (f.estDepUtc || f.estArrUtc || f.cancelled);
    sheet.innerHTML = '<form method="dialog" novalidate autocomplete="off">' +
      '<h2>' + esc(t(editing ? 'editFlight' : 'newFlight')) + '</h2>' +
      '<div class="grid2">' +
        field(t('flightNo'), '<input name="no" placeholder="TP1356" autocapitalize="characters" maxlength="8" value="' + esc(v.no) + '">') +
        field(t('date'), '<input name="date" type="date" required value="' + esc(v.date) + '">') +
      '</div>' +
      '<div class="grid2">' +
        field(t('from'), '<input name="from" data-ap role="combobox" aria-autocomplete="list" aria-expanded="false" placeholder="' + esc(t('searchAirport')) +
          '" data-iata="' + (f ? f.from : '') + '" value="' + esc(apLabel(a)) + '"><div class="ac" hidden></div>') +
        field(t('to'), '<input name="to" data-ap role="combobox" aria-autocomplete="list" aria-expanded="false" placeholder="' + esc(t('searchAirport')) +
          '" data-iata="' + (f ? f.to : '') + '" value="' + esc(apLabel(b)) + '"><div class="ac" hidden></div>') +
      '</div>' +
      '<div class="grid2">' +
        field(t('departs') + ' (' + t('localTime') + ')', '<input name="dep" type="time" required value="' + esc(v.dep) + '">') +
        field(t('arrives') + ' (' + t('localTime') + ')', '<input name="arr" type="time" required value="' + esc(v.arr) + '">') +
      '</div>' +
      '<p class="hint" data-hint hidden>' + esc(t('estHint')) + '</p>' +
      '<div class="preview" data-preview hidden></div>' +
      '<details class="more"' + (hasMore ? ' open' : '') + '><summary>' + esc(t('more')) + '</summary>' +
        '<div class="grid2">' +
          field(t('seat'), '<input name="seat" maxlength="6" autocapitalize="characters" value="' + esc(f && f.seat) + '">') +
          field(t('booking'), '<input name="pnr" maxlength="12" autocapitalize="characters" value="' + esc(f && f.pnr) + '">') +
        '</div>' +
        field(t('aircraft'), '<input name="aircraft" maxlength="40" placeholder="Airbus A320neo" value="' + esc(f && f.aircraft) + '">') +
        field(t('notes'), '<textarea name="notes" maxlength="600">' + esc(f && f.notes) + '</textarea>') +
      '</details>' +
      (editing ? '<details class="more"' + (hasRev ? ' open' : '') + '><summary>' + esc(t('revised')) + '</summary>' +
        '<div class="grid2">' +
          field(t('newDep'), '<input name="estDep" type="time" value="' + esc(v.estDep) + '">') +
          field(t('newArr'), '<input name="estArr" type="time" value="' + esc(v.estArr) + '">') +
        '</div>' +
        '<label class="check"><input type="checkbox" name="cancelled"' + (f.cancelled ? ' checked' : '') + '>' + esc(t('markCancelled')) + '</label>' +
      '</details>' : '') +
      '<p class="err" data-err role="alert" hidden></p>' +
      '<div class="sheet-foot"><button type="button" class="btn" data-close>' + esc(t('cancel')) + '</button>' +
      '<button type="submit" class="btn primary">' + esc(t(editing ? 'save' : 'add')) + '</button></div></form>';

    var form = $('form', sheet), el = form.elements, arrTouched = editing;

    function compute() {
      var A = AP[el.from.dataset.iata], B = AP[el.to.dataset.iata];
      if (!A || !B || A === B || !el.date.value || !el.dep.value) return null;
      var dep = Core.localToUtc(el.date.value + 'T' + el.dep.value, A.tz);
      if (isNaN(dep)) return null;
      return { A: A, B: B, dep: dep, arr: el.arr.value ? Core.nextLocalTime(dep, el.arr.value, B.tz) : NaN };
    }
    function refresh() {
      var c = compute(), pv = $('[data-preview]', form), hint = $('[data-hint]', form);
      if (c && !arrTouched) {
        var est = c.dep + Core.estimateDurationMin(Core.distanceKm(c.A, c.B)) * Core.MIN;
        el.arr.value = Core.utcToLocal(est, c.B.tz).slice(11);
        c.arr = est;
      }
      hint.hidden = !(c && !arrTouched);
      if (c && !isNaN(c.arr)) {
        var n = Core.dayShift(c.dep, c.A.tz, c.arr, c.B.tz);
        pv.hidden = false;
        pv.innerHTML = c.A.iata + ' ' + esc(fmtTime(c.dep, c.A.tz)) + ' → ' + c.B.iata + ' ' + esc(fmtTime(c.arr, c.B.tz)) +
          (n ? ' (' + (n > 0 ? '+' : '') + n + ')' : '') +
          '<small>' + esc(dur((c.arr - c.dep) / Core.MIN)) + ' · ' + esc(fmtDist(Core.distanceKm(c.A, c.B))) + '</small>';
      } else pv.hidden = true;
    }

    form.querySelectorAll('[data-ap]').forEach(function (inp) { bindAirportInput(inp, refresh); });
    ['date', 'dep'].forEach(function (n) { el[n].addEventListener('input', refresh); });
    el.arr.addEventListener('input', function () { arrTouched = !!el.arr.value; refresh(); });
    $('[data-close]', form).addEventListener('click', function () { sheet.close(); });
    sheet.addEventListener('click', function (e) { if (e.target === sheet) sheet.close(); });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var err = $('[data-err]', form);
      function fail(msg) { err.textContent = msg; err.hidden = false; }
      var A = AP[el.from.dataset.iata], B = AP[el.to.dataset.iata];
      var parsed = el.no.value.trim() ? Core.parseFlightNo(el.no.value) : { airline: '', number: '' };
      if (!parsed) return fail(t('errNo'));
      if (!A || !B) return fail(t('errAirports'));
      if (A === B) return fail(t('errSame'));
      if (!el.date.value || !el.dep.value) return fail(t('errDate'));
      if (!el.arr.value) return fail(t('errArr'));
      var c = compute();
      if (!c || isNaN(c.arr)) return fail(t('errDate'));
      if (c.arr - c.dep > 24 * Core.HOUR) return fail(t('errLong'));
      var rec = f ? Object.assign({}, f) : { id: uid() };
      rec.airline = parsed.airline; rec.number = parsed.number;
      rec.from = A.iata; rec.to = B.iata; rec.depUtc = c.dep; rec.arrUtc = c.arr;
      ['seat', 'pnr', 'aircraft', 'notes'].forEach(function (k) {
        var val = el[k].value.trim();
        if (val) rec[k] = val; else delete rec[k];
      });
      delete rec.estDepUtc; delete rec.estArrUtc; delete rec.cancelled; delete rec.sample;
      if (editing) {
        if (el.estDep.value) {
          var ed = Core.nearestLocalTime(c.dep, el.estDep.value, A.tz);
          if (ed !== c.dep) rec.estDepUtc = ed;
        }
        if (el.estArr.value) {
          var ea = Core.nearestLocalTime(c.arr, el.estArr.value, B.tz);
          if (ea !== c.arr) rec.estArrUtc = ea;
        }
        // a late departure with no new arrival carries the delay through
        if (rec.estDepUtc && !rec.estArrUtc && rec.estDepUtc > c.dep) rec.estArrUtc = c.arr + (rec.estDepUtc - c.dep);
        if ((rec.estArrUtc || c.arr) <= (rec.estDepUtc || c.dep)) return fail(t('errDate'));
        if (el.cancelled.checked) rec.cancelled = true;
      }
      if (editing) state.flights = state.flights.map(function (x) { return x.id === rec.id ? rec : x; });
      else state.flights.push(rec);
      save();
      sheet.close();
      toast(t('saved'));
      if (location.hash === '#/f/' + encodeURIComponent(rec.id)) render();
      else location.hash = '#/f/' + encodeURIComponent(rec.id);
    });

    sheet.showModal();
    refresh();
  }

  function bindAirportInput(inp, onChange) {
    var box = inp.parentNode.querySelector('.ac'), items = [], active = -1;
    function close() { box.hidden = true; inp.setAttribute('aria-expanded', 'false'); active = -1; }
    function pick(a) {
      inp.value = apLabel(a); inp.dataset.iata = a.iata;
      inp.parentNode.classList.remove('bad');
      close(); onChange();
    }
    function show() {
      items = Core.searchAirports(AP_LIST, inp.value, 7);
      if (!items.length) return close();
      box.innerHTML = items.map(function (a, i) {
        return '<button type="button" tabindex="-1" data-i="' + i + '" class="' + (i === active ? 'on' : '') + '"><b>' + a.iata + '</b><span>' +
          esc(a.city || a.name) + ' <small>' + esc(a.name) + ' · ' + esc(a.country) + '</small></span></button>';
      }).join('');
      box.hidden = false; inp.setAttribute('aria-expanded', 'true');
    }
    inp.addEventListener('input', function () { inp.dataset.iata = ''; active = -1; show(); onChange(); });
    inp.addEventListener('focus', function () { if (!inp.dataset.iata && inp.value) show(); else inp.select(); });
    inp.addEventListener('keydown', function (e) {
      if (box.hidden) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        active = (active + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        show();
      } else if (e.key === 'Enter') { e.preventDefault(); pick(items[Math.max(0, active)]); }
      else if (e.key === 'Escape') { e.preventDefault(); close(); }
    });
    inp.addEventListener('blur', function () {
      setTimeout(function () {
        // typing an exact code ("GRU") and tabbing away is enough
        if (!inp.dataset.iata && items.length && items[0].iata === inp.value.trim().toUpperCase()) pick(items[0]);
        inp.parentNode.classList.toggle('bad', !!inp.value && !inp.dataset.iata);
        close();
      }, 150);
    });
    box.addEventListener('mousedown', function (e) { e.preventDefault(); });
    box.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (b) pick(items[+b.dataset.i]);
    });
  }

  /* ---------- actions ---------- */

  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg; el.classList.add('show');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(function () { el.classList.remove('show'); }, 2200);
  }
  function download(name, text, type) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: type }));
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }
  function shareText(f) {
    var a = AP[f.from], b = AP[f.to], st = Core.status(f, Date.now());
    return (flightCode(f) ? flightCode(f).replace(' ', ' ') + ' · ' : '') + (a.city || a.name) + ' (' + a.iata + ') → ' + (b.city || b.name) + ' (' + b.iata + ')\n' +
      t('departure') + ': ' + fmtDate(st.dep, a.tz) + ', ' + fmtTime(st.dep, a.tz) + ' (' + tzName(st.dep, a.tz) + ')\n' +
      t('arrival') + ': ' + fmtDate(st.arr, b.tz) + ', ' + fmtTime(st.arr, b.tz) + ' (' + tzName(st.arr, b.tz) + ')\n' +
      t('duration') + ': ' + dur(Core.durationMin(f));
  }
  function importBackup(file) {
    var reader = new FileReader();
    reader.onload = function () {
      var incoming;
      try { incoming = JSON.parse(reader.result); } catch (e) { incoming = null; }
      var list = incoming && Array.isArray(incoming.flights) ? incoming.flights.filter(validFlight) : null;
      if (!list || !list.length) return toast(t('importFailed'));
      var have = {};
      state.flights.forEach(function (f) { have[f.id] = true; });
      var added = list.filter(function (f) { return !have[f.id]; });
      state.flights = state.flights.concat(added);
      save(); render(); toast(t('imported', added.length));
    };
    reader.readAsText(file);
  }

  document.addEventListener('click', function (e) {
    var set = e.target.closest('[data-set]');
    if (set) { state.settings[set.dataset.set] = set.dataset.val; save(); render(); return; }
    var btn = e.target.closest('[data-act]');
    if (!btn) return;
    var act = btn.dataset.act, f = btn.dataset.id && findFlight(btn.dataset.id);
    if (act === 'add') openSheet(null);
    else if (act === 'edit' && f) openSheet(f);
    else if (act === 'samples') {
      var have = {};
      state.flights.forEach(function (x) { have[x.id] = true; });
      state.flights = state.flights.concat(Core.sampleFlights(AP, Date.now()).filter(function (x) { return !have[x.id]; }));
      save(); render();
    } else if (act === 'unsample') {
      state.flights = state.flights.filter(function (x) { return !x.sample; });
      save(); render();
    } else if (act === 'delete' && f) {
      if (!confirm(t('confirmDelete'))) return;
      state.flights = state.flights.filter(function (x) { return x.id !== f.id; });
      save(); toast(t('deleted'));
      if (location.hash === '#/') render(); else location.hash = '#/';
    } else if (act === 'share' && f) {
      var text = shareText(f);
      if (navigator.share) navigator.share({ text: text }).catch(function () { /* dismissed */ });
      else if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { toast(t('copied')); });
    } else if (act === 'ics' && f) {
      download((flightCode(f).replace(' ', '') || 'flight') + '-' + f.from + '-' + f.to + '.ics', Core.toICS(f, AP, Date.now()), 'text/calendar');
    } else if (act === 'export') {
      download('skylog-backup-' + new Date().toISOString().slice(0, 10) + '.json',
        JSON.stringify({ app: 'skylog', version: 1, flights: state.flights, settings: state.settings }, null, 2), 'application/json');
    } else if (act === 'import') {
      var inp = $('#import-file');
      inp.onchange = function () { if (inp.files[0]) importBackup(inp.files[0]); inp.value = ''; };
      inp.click();
    } else if (act === 'erase') {
      if (!confirm(t('confirmErase'))) return;
      state.flights = []; save(); render();
    }
  });

  window.addEventListener('hashchange', function () {
    render();
    var pane = route().view === 'flight' ? $('#detail') : $('#list');
    pane.scrollTop = 0;
  });
  window.matchMedia('(min-width: 900px)').addEventListener('change', render);
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () {
    Object.keys(maps).forEach(function (k) { maps[k].draw(); });
  });
  // keep countdowns and the aircraft position moving
  setInterval(function () { if (!document.hidden && !$('#sheet').open) render(); }, 30000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden && !$('#sheet').open) render(); });

  render();

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('sw.js').catch(function () { /* offline support is optional */ });
  }
})();
