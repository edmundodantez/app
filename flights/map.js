/*
 * Skylog — dependency-free canvas map (Web Mercator) with great-circle routes.
 * Colours come from CSS custom properties on the canvas, so it follows the theme.
 */
(function (root) {
  'use strict';

  var RAD = Math.PI / 180, MAX_LAT = 84;

  function mercY(lat) {
    lat = Math.max(-MAX_LAT, Math.min(MAX_LAT, lat));
    return Math.log(Math.tan(Math.PI / 4 + lat * RAD / 2));
  }
  var Y_LIMIT = mercY(MAX_LAT);

  // Pre-project the land rings once: [lon°, mercatorY, ...] plus a lon range.
  var land = null;
  function prepareLand() {
    if (land || !root.WorldLand) return;
    land = root.WorldLand.map(function (r) {
      // Rings may cross the antimeridian: unwrap longitudes so each ring is
      // continuous (values can then run past ±180; drawing repeats the world).
      var out = [], lo = 999, hi = -999, prev = r[0];
      for (var i = 0; i < r.length; i += 2) {
        var lon = r[i];
        while (lon - prev > 180) lon -= 360;
        while (prev - lon > 180) lon += 360;
        prev = lon;
        out.push(lon, mercY(r[i + 1]));
        if (lon < lo) lo = lon;
        if (lon > hi) hi = lon;
      }
      // A ring that circles the pole (Antarctica) ends a full turn away from
      // its start: close it along the bottom edge of the map.
      if (Math.abs(out[out.length - 2] - out[0]) > 180) {
        out.push(out[out.length - 2], -Y_LIMIT * 2, out[0], -Y_LIMIT * 2);
      }
      return { pts: new Float32Array(out), lo: lo, hi: hi };
    });
  }

  function MapView(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.routes = [];   // {path:[{lat,lon}], progress:0..1|null, from, to}
    this.key = null;
    this.lon0 = 0; this.y0 = 0; this.scale = 100;
    this.w = 0; this.h = 0;
    this.labels = true;
    prepareLand();
    this.bind();
    var self = this;
    if (root.ResizeObserver) {
      new ResizeObserver(function () { self.resize(); }).observe(canvas);
    }
  }

  MapView.prototype.resize = function () {
    var r = this.canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    var first = !this.w;
    var dpr = Math.min(root.devicePixelRatio || 1, 3);
    if (Math.round(r.width) === this.w && Math.round(r.height) === this.h && this.dpr === dpr) return;
    var oldW = this.w;
    this.w = Math.round(r.width); this.h = Math.round(r.height); this.dpr = dpr;
    this.canvas.width = this.w * dpr; this.canvas.height = this.h * dpr;
    if (first || this.pendingFit || !oldW) this.fit(); else this.clamp();
    this.draw();
  };

  // New data only re-frames the view when `key` changes, so periodic refreshes
  // of the same flight keep whatever pan/zoom the user chose.
  MapView.prototype.setData = function (routes, key, opts) {
    this.routes = routes || [];
    this.labels = !opts || opts.labels !== false;
    if (key !== this.key) { this.key = key; this.pendingFit = true; }
    if (!this.w) { this.resize(); return; }
    if (this.pendingFit) this.fit();
    this.draw();
  };

  MapView.prototype.fit = function () {
    if (!this.w) return;
    this.pendingFit = false;
    var pts = [];
    this.routes.forEach(function (r) { r.path.forEach(function (p) { pts.push(p); }); });
    var minScale = this.w / (2 * Math.PI);
    if (!pts.length) { this.lon0 = 0; this.y0 = mercY(20); this.scale = minScale; this.clamp(); return; }
    // circular mean keeps Pacific routes together across the antimeridian
    var sx = 0, sy = 0;
    pts.forEach(function (p) { sx += Math.cos(p.lon * RAD); sy += Math.sin(p.lon * RAD); });
    var mean = Math.atan2(sy, sx) / RAD;
    var lo = 999, hi = -999, ylo = 99, yhi = -99;
    pts.forEach(function (p) {
      var d = ((p.lon - mean + 540) % 360) - 180;
      if (d < lo) lo = d;
      if (d > hi) hi = d;
      var y = mercY(p.lat);
      if (y < ylo) ylo = y;
      if (y > yhi) yhi = y;
    });
    var pad = Math.min(this.w, this.h) * 0.16 + 14;
    var spanX = Math.max((hi - lo) * RAD, 0.02), spanY = Math.max(yhi - ylo, 0.02);
    var s = Math.min((this.w - 2 * pad) / spanX, (this.h - 2 * pad) / spanY);
    this.scale = Math.max(minScale, Math.min(s, 9000));
    this.lon0 = mean + (lo + hi) / 2;
    this.y0 = (ylo + yhi) / 2;
    this.clamp();
  };

  MapView.prototype.clamp = function () {
    var minScale = Math.max(this.w / (2 * Math.PI), this.h / (2 * Y_LIMIT));
    this.scale = Math.max(minScale, Math.min(this.scale, 20000));
    var half = this.h / 2 / this.scale;
    var lim = Math.max(0, Y_LIMIT - half);
    this.y0 = Math.max(-lim, Math.min(lim, this.y0));
    this.lon0 = ((this.lon0 + 540) % 360) - 180;
  };

  MapView.prototype.sx = function (lon) { return (lon - this.lon0) * RAD * this.scale + this.w / 2; };
  MapView.prototype.sy = function (lat) { return (this.y0 - mercY(lat)) * this.scale + this.h / 2; };

  // Screen x of a longitude, choosing the world copy nearest to `nearX`.
  MapView.prototype.sxNear = function (lon, nearX) {
    var world = 2 * Math.PI * this.scale, x = this.sx(lon);
    while (x - nearX > world / 2) x -= world;
    while (nearX - x > world / 2) x += world;
    return x;
  };

  MapView.prototype.css = function (name, fallback) {
    var v = getComputedStyle(this.canvas).getPropertyValue(name).trim();
    return v || fallback;
  };

  MapView.prototype.draw = function () {
    if (!this.w) return;
    var c = this.ctx, w = this.w, h = this.h, self = this;
    var col = {
      sea: this.css('--map-sea', '#0c1626'), land: this.css('--map-land', '#1c2b44'),
      edge: this.css('--map-edge', '#2b3d5c'), grid: this.css('--map-grid', 'rgba(255,255,255,.05)'),
      route: this.css('--map-route', '#ffb454'), rest: this.css('--map-rest', 'rgba(255,255,255,.45)'),
      text: this.css('--map-text', '#fff'), halo: this.css('--map-halo', '#0c1626')
    };
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.fillStyle = col.sea; c.fillRect(0, 0, w, h);
    var world = 2 * Math.PI * this.scale;

    // graticule
    c.strokeStyle = col.grid; c.lineWidth = 1; c.beginPath();
    for (var g = -180; g < 180; g += 30) {
      for (var k = -1; k <= 1; k++) {
        var gx = Math.round(this.sx(g) + k * world) + 0.5;
        if (gx >= 0 && gx <= w) { c.moveTo(gx, 0); c.lineTo(gx, h); }
      }
    }
    for (var la = -60; la <= 60; la += 30) {
      var gy = Math.round(this.sy(la)) + 0.5;
      if (gy >= 0 && gy <= h) { c.moveTo(0, gy); c.lineTo(w, gy); }
    }
    c.stroke();

    // land
    if (land) {
      c.fillStyle = col.land; c.strokeStyle = col.edge; c.lineWidth = 0.8; c.lineJoin = 'round';
      c.beginPath();
      for (var i = 0; i < land.length; i++) {
        var ring = land[i], p = ring.pts;
        for (var kk = -2; kk <= 2; kk++) {
          var off = kk * world;
          if (this.sx(ring.hi) + off < 0 || this.sx(ring.lo) + off > w) continue;
          for (var j = 0; j < p.length; j += 2) {
            var x = (p[j] - this.lon0) * RAD * this.scale + w / 2 + off;
            var y = (this.y0 - p[j + 1]) * this.scale + h / 2;
            if (j) c.lineTo(x, y); else c.moveTo(x, y);
          }
          c.closePath();
        }
      }
      c.fill(); c.stroke();
    }

    // routes
    var many = this.routes.length > 1;
    this.routes.forEach(function (r) { self.drawRoute(r, col, many); });
    // airports on top, each once
    var seen = {};
    this.placed = [];
    this.routes.forEach(function (r) {
      [r.from, r.to].forEach(function (a) {
        if (!a || seen[a.iata]) return;
        seen[a.iata] = true;
        self.drawAirport(a, col, many);
      });
    });
    this.routes.forEach(function (r) {
      if (r.progress != null && r.progress > 0 && r.progress < 1) self.drawPlane(r, col);
    });
  };

  // Project a path to screen space as one continuous polyline.
  MapView.prototype.project = function (path) {
    var out = [], prev = this.w / 2;
    for (var i = 0; i < path.length; i++) {
      var x = this.sxNear(path[i].lon, prev);
      out.push([x, this.sy(path[i].lat)]);
      prev = x;
    }
    return out;
  };

  MapView.prototype.eachCopy = function (pts, fn) {
    var world = 2 * Math.PI * this.scale, lo = Infinity, hi = -Infinity;
    pts.forEach(function (p) { if (p[0] < lo) lo = p[0]; if (p[0] > hi) hi = p[0]; });
    for (var k = -1; k <= 1; k++) {
      var off = k * world;
      if (hi + off < -20 || lo + off > this.w + 20) continue;
      fn(off);
    }
  };

  MapView.prototype.drawRoute = function (r, col, many) {
    var c = this.ctx, pts = this.project(r.path), n = pts.length - 1;
    if (n < 1) return;
    var prog = r.progress == null ? 1 : r.progress;
    var cut = Math.max(0, Math.min(n, prog * n));
    function stroke(from, to, off) {
      var i0 = Math.floor(from), i1 = Math.ceil(to);
      c.beginPath();
      for (var i = i0; i <= i1; i++) {
        var p = pts[Math.min(i, n)], x = p[0], y = p[1];
        // trim first/last segment to the exact fraction
        if (i === i0 && from > i0) {
          var q = pts[i0 + 1], f = from - i0; x = p[0] + (q[0] - p[0]) * f; y = p[1] + (q[1] - p[1]) * f;
        } else if (i === i1 && to < i1) {
          var a = pts[i1 - 1], g = to - (i1 - 1); x = a[0] + (p[0] - a[0]) * g; y = a[1] + (p[1] - a[1]) * g;
        }
        if (i === i0) c.moveTo(x + off, y); else c.lineTo(x + off, y);
      }
      c.stroke();
    }
    c.lineCap = 'round'; c.lineJoin = 'round';
    this.eachCopy(pts, function (off) {
      if (cut < n) {
        c.strokeStyle = col.rest; c.lineWidth = many ? 1.2 : 2; c.setLineDash(many ? [] : [2, 6]);
        stroke(cut, n, off);
        c.setLineDash([]);
      }
      if (cut > 0) {
        c.strokeStyle = col.route; c.lineWidth = many ? 1.4 : 3; c.globalAlpha = many ? 0.75 : 1;
        stroke(0, cut, off);
        c.globalAlpha = 1;
      }
    });
  };

  MapView.prototype.drawAirport = function (a, col, many) {
    var c = this.ctx, x = this.sxNear(a.lon, this.w / 2), y = this.sy(a.lat);
    var self = this;
    this.eachCopy([[x, y]], function (off) {
      c.beginPath(); c.arc(x + off, y, many ? 2.6 : 5, 0, 7);
      c.fillStyle = col.halo; c.fill();
      c.lineWidth = many ? 1.4 : 2.5; c.strokeStyle = col.route; c.stroke();
      if (!self.labels) return;
      c.font = '700 12px ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif';
      c.textBaseline = 'middle';
      var tw = c.measureText(a.iata).width;
      var lx = x + off + 10, ly = y - 12;
      if (lx + tw + 8 > self.w) lx = x + off - 10 - tw;
      if (ly < 12) ly = y + 14;
      // skip a label that would sit on top of one already drawn
      var box = [lx - 3, ly - 9, lx + tw + 3, ly + 9];
      for (var i = 0; i < self.placed.length; i++) {
        var o = self.placed[i];
        if (box[0] < o[2] && box[2] > o[0] && box[1] < o[3] && box[3] > o[1]) return;
      }
      self.placed.push(box);
      c.lineWidth = 4; c.strokeStyle = col.halo; c.strokeText(a.iata, lx, ly);
      c.fillStyle = col.text; c.fillText(a.iata, lx, ly);
    });
  };

  MapView.prototype.drawPlane = function (r, col) {
    var c = this.ctx, pts = this.project(r.path), n = pts.length - 1;
    var t = r.progress * n, i = Math.min(n - 1, Math.floor(t)), f = t - i;
    var x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f;
    var y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f;
    var ang = Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]);
    this.eachCopy([[x, y]], function (off) {
      c.save();
      c.translate(x + off, y); c.rotate(ang);
      c.beginPath(); // nose points along +x
      c.moveTo(13, 0); c.lineTo(3, -2.6); c.lineTo(-3, -11); c.lineTo(-6.5, -11); c.lineTo(-3.5, -2.6);
      c.lineTo(-9.5, -2.2); c.lineTo(-12, -5.5); c.lineTo(-14, -5.5); c.lineTo(-12.5, 0);
      c.lineTo(-14, 5.5); c.lineTo(-12, 5.5); c.lineTo(-9.5, 2.2); c.lineTo(-3.5, 2.6);
      c.lineTo(-6.5, 11); c.lineTo(-3, 11); c.lineTo(3, 2.6); c.closePath();
      c.lineWidth = 4; c.strokeStyle = col.halo; c.lineJoin = 'round'; c.stroke();
      c.fillStyle = col.text; c.fill();
      c.restore();
    });
  };

  /* ----- pan / zoom ----- */

  MapView.prototype.zoomAt = function (px, py, factor) {
    var lon = this.lon0 + (px - this.w / 2) / this.scale / RAD;
    var y = this.y0 - (py - this.h / 2) / this.scale;
    this.scale *= factor;
    this.clamp();
    this.lon0 = lon - (px - this.w / 2) / this.scale / RAD;
    this.y0 = y + (py - this.h / 2) / this.scale;
    this.clamp();
    this.draw();
  };

  MapView.prototype.bind = function () {
    var self = this, cv = this.canvas, active = {}, last = null;
    function pos(e) { var r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    function gesture() {
      var ids = Object.keys(active);
      if (!ids.length) return null;
      if (ids.length === 1) return { x: active[ids[0]].x, y: active[ids[0]].y, d: 0 };
      var a = active[ids[0]], b = active[ids[1]];
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) };
    }
    cv.addEventListener('pointerdown', function (e) {
      active[e.pointerId] = pos(e); last = gesture();
      try { cv.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer */ }
    });
    cv.addEventListener('pointermove', function (e) {
      if (!active[e.pointerId]) return;
      active[e.pointerId] = pos(e);
      var g = gesture();
      if (last && g) {
        self.lon0 -= (g.x - last.x) / self.scale / RAD;
        self.y0 += (g.y - last.y) / self.scale;
        if (g.d && last.d) { self.clamp(); self.zoomAt(g.x, g.y, g.d / last.d); }
        else { self.clamp(); self.draw(); }
      }
      last = g;
    });
    function up(e) { delete active[e.pointerId]; last = gesture(); }
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', function (e) {
      e.preventDefault();
      var p = pos(e);
      self.zoomAt(p.x, p.y, Math.exp(-e.deltaY * 0.0015));
    }, { passive: false });
    cv.addEventListener('dblclick', function (e) { var p = pos(e); self.zoomAt(p.x, p.y, 1.8); });
  };

  root.MapView = MapView;
})(typeof self !== 'undefined' ? self : this);
