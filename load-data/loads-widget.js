/*
 * loadDataLoads.js — lightweight interactive Published Loads table embedded directly
 * on /load-data/{cartridges,powders,bullets}/<slug>/ pages.
 *
 * Fetches compact per-entity grouped loads from db.empiricalprecision.com/api/v1/loads/packed
 * (with automatic fallback to /api/v1/snapshot/library + master + calibration so it works
 * offline via PWA cache and before API rollout).
 */
(function () {
  'use strict';

  var host = document.getElementById('ep-inline-loads');
  if (!host) return;

  var kind = host.getAttribute('data-kind') || '';
  var entityId = host.getAttribute('data-id') || '';
  var entityName = host.getAttribute('data-name') || '';
  var apiOrigin = (host.getAttribute('data-api-origin') || 'https://db.empiricalprecision.com').replace(/\/+$/, '');
  var browseHref = host.getAttribute('data-browse-href') || '/published-loads/';
  if (!kind || !entityId) return;

  var GRAMS_PER_GRAIN = 0.06479891;
  var MM_PER_INCH = 25.4;
  var PA_PER_PSI = 6894.757293168;
  var INITIAL_VISIBLE_GROUPS = 12;

  var ICON_CHEVRON =
    '<svg class="ld-chev" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>';
  var ICON_BOOK =
    '<svg class="ld-book" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/></svg>';
  var ICON_EXT =
    '<svg class="ld-ext-ico" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>';
  var ICON_COPY =
    '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/><path d="M8 11h.01"/><path d="M8 16h.01"/></svg>';
  var ICON_SIM =
    '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/></svg>';
  var ICON_OPT =
    '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/></svg>';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmtInt(n) {
    return Number(n).toLocaleString('en-US');
  }

  function mmToIn(mm) {
    return mm / MM_PER_INCH;
  }

  function clientHeaders() {
    var h = { 'X-EP-Client': 'ep-web/static' };
    try {
      var id = localStorage.getItem('ep_install_id_v1');
      if (id && /^[A-Za-z0-9_-]{16,64}$/.test(id)) {
        h['X-EP-Install'] = id;
      }
    } catch (_e) {
      // Ignore blocked storage.
    }
    return h;
  }

  function pressureInfo(step, cartMeta) {
    var q = step && step.q;
    if (!q || !q.length) return null;
    var code = q[0];
    if (code === 1 && typeof q[1] === 'number') {
      return { text: fmtInt(Math.round(q[1])) + ' psi', ceiling: false, title: 'Measured peak pressure printed by the publisher.' };
    }
    if (code === 2 && typeof q[1] === 'number') {
      return { text: fmtInt(Math.round(q[1])) + ' CUP', ceiling: false, title: 'Measured in Copper Units of Pressure (CUP).' };
    }
    if (code === 3) {
      var bar = cartMeta && cartMeta.maxCipPa != null ? Math.round(cartMeta.maxCipPa / 100000) : null;
      return {
        text: bar != null ? 'CIP Max (' + fmtInt(bar) + ' bar)' : 'CIP Max',
        ceiling: true,
        title: 'Publisher maximum load. No measured pressure printed.',
      };
    }
    if (code === 0) {
      var psi = cartMeta && cartMeta.maxSaamiPa != null ? Math.round(cartMeta.maxSaamiPa / PA_PER_PSI) : null;
      return {
        text: psi != null ? 'SAAMI Max (' + fmtInt(psi) + ' psi)' : 'SAAMI Max',
        ceiling: true,
        title: 'Publisher maximum load. No measured pressure printed.',
      };
    }
    return null;
  }

  function copyHref(cartId, bulId, pwdId, primerId, chargeGr, coalMm) {
    var p = new URLSearchParams();
    p.set('cartridge', cartId);
    p.set('bullet', bulId);
    p.set('powder', pwdId);
    if (primerId) p.set('primer', primerId);
    if (typeof chargeGr === 'number' && isFinite(chargeGr)) p.set('chargeGr', chargeGr.toFixed(2));
    if (typeof coalMm === 'number' && isFinite(coalMm)) p.set('coalIn', mmToIn(coalMm).toFixed(3));
    return '/loads/?' + p.toString();
  }

  function simHref(cartId, bulId, pwdId, chargeGr, coalMm, barrelMm) {
    var p = new URLSearchParams();
    p.set('tab', 'anaflexi');
    p.set('cartridge', cartId);
    p.set('bullet', bulId);
    p.set('powder', pwdId);
    if (typeof chargeGr === 'number' && isFinite(chargeGr)) {
      p.set('chargeG', (chargeGr * GRAMS_PER_GRAIN).toFixed(4));
    }
    if (typeof coalMm === 'number' && isFinite(coalMm)) p.set('coalMm', coalMm.toFixed(2));
    if (typeof barrelMm === 'number' && isFinite(barrelMm)) p.set('barrelMm', barrelMm.toFixed(2));
    return '/heurisko/?' + p.toString();
  }

  function optHref(cartId, bulId) {
    var p = new URLSearchParams();
    p.set('tab', 'optimizer');
    p.set('cartridge', cartId);
    p.set('bullet', bulId);
    return '/burn-chart/?' + p.toString();
  }

  function formatLabel(name, mfg) {
    var n = (name || '').trim();
    var m = (mfg || '').trim();
    if (!m) return n;
    var ln = n.toLowerCase();
    var lm = m.toLowerCase();
    if (ln === lm || ln.indexOf(lm + ' ') === 0) return n;
    return m + ' ' + n;
  }

  function fmtWeightText(gr) {
    if (!gr || !(gr > 0)) return '';
    return gr === Math.floor(gr) ? String(gr) : gr.toFixed(1).replace(/\.0$/, '');
  }

  function formatBulletName(b, mfgMap) {
    var mfg = mfgMap[b.manufacturerId] || '';
    var grams = b.physis && typeof b.physis.weightGrams === 'number' ? b.physis.weightGrams : 0;
    var gr = grams > 0 ? Math.round((grams / GRAMS_PER_GRAIN) * 10) / 10 : 0;
    var wtTxt = fmtWeightText(gr);
    var base = formatLabel(b.name, mfg);
    var lbl = wtTxt ? wtTxt + 'gr ' + base : base;
    return { name: lbl, weightGr: gr };
  }

  function bulletDisplayName(entry, fallbackId) {
    if (!entry || !entry.name) return fallbackId;
    var raw = String(entry.name).trim();
    var mMfg = raw.match(/^(.+?)\s+-\s+(.+?)\s*\((\d+(?:\.\d+)?)\s*gr\)$/i);
    if (mMfg) {
      var wt1 = fmtWeightText(Number(mMfg[3])) || mMfg[3];
      return wt1 + 'gr ' + formatLabel(mMfg[2], mMfg[1]);
    }
    var mNoMfg = raw.match(/^(.+?)\s*\((\d+(?:\.\d+)?)\s*gr\)$/i);
    if (mNoMfg) {
      var wt2 = fmtWeightText(Number(mNoMfg[2])) || mNoMfg[2];
      return wt2 + 'gr ' + mNoMfg[1].trim();
    }
    if (entry.weightGr > 0 && !/^\d+(?:\.\d+)?\s*gr\b/i.test(raw)) {
      return fmtWeightText(entry.weightGr) + 'gr ' + raw;
    }
    return raw;
  }

  function packFromSnapshots(lib, master, cal) {
    var mfgMap = {};
    (master.manufacturers || []).forEach(function (m) { mfgMap[m.id] = m.name || m.id; });
    var cartRecs = {};
    (master.cartridges || []).forEach(function (c) { cartRecs[c.id] = c; });
    var bulRecs = {};
    (master.bullets || []).forEach(function (b) { bulRecs[b.id] = b; });
    var pwdRecs = {};
    (master.powders || []).forEach(function (p) { pwdRecs[p.id] = p; });
    var prmRecs = {};
    (master.primers || []).forEach(function (pr) { prmRecs[pr.id] = pr; });

    var calCarts = (cal && cal.cartridges) || {};
    var calPwds = (cal && cal.powders) || {};

    var groups = [];
    var cartridges = {};
    var bullets = {};
    var powders = {};
    var primers = {};
    var brassMakers = {};
    var total = 0;

    for (var ti = 0; ti < (lib.tables || []).length; ti++) {
      var t = lib.tables[ti];
      var cid = lib.cartridges[t.c];
      var bid = lib.bullets[t.b];
      if (kind === 'cartridge' && cid !== entityId) continue;
      if (kind === 'bullet' && bid !== entityId) continue;

      for (var ri = 0; ri < t.rows.length; ri++) {
        var r = t.rows[ri];
        var wid = lib.powders[r.w];
        if (kind === 'powder' && wid !== entityId) continue;

        var prId = t.pr != null ? lib.primers[t.pr] : undefined;
        var bmId = t.br != null ? lib.brass[t.br] : undefined;
        var g = { c: cid, b: bid, w: wid, u: t.u, s: r.s };
        if (prId) g.pr = prId;
        if (bmId) g.bm = bmId;
        if (t.bl != null) g.bl = t.bl;
        groups.push(g);
        total += r.s.length;

        if (!cartridges[cid]) {
          var cr = cartRecs[cid] || {};
          cartridges[cid] = {
            name: cr.name || cid,
            maxSaamiPa: cr.maxSaamiPa != null ? cr.maxSaamiPa : null,
            maxCipPa: cr.maxCipPa != null ? cr.maxCipPa : null,
            calibrated: Boolean(calCarts[cid]),
          };
        }
        if (!bullets[bid]) {
          var br = bulRecs[bid];
          bullets[bid] = br ? formatBulletName(br, mfgMap) : { name: bid, weightGr: 0 };
        }
        if (!powders[wid]) {
          var pr = pwdRecs[wid];
          powders[wid] = {
            name: pr ? formatLabel(pr.name, mfgMap[pr.manufacturerId] || '') : wid,
            calibrated: Boolean(calPwds[wid]),
          };
        }
        if (prId && !primers[prId]) {
          var pm = prmRecs[prId];
          primers[prId] = pm ? formatLabel(pm.name, mfgMap[pm.manufacturerId] || '') : prId;
        }
        if (bmId && !brassMakers[bmId]) {
          brassMakers[bmId] = mfgMap[bmId] || bmId;
        }
      }
    }

    return {
      total: total,
      cartridges: cartridges,
      bullets: bullets,
      powders: powders,
      primers: primers,
      brassMakers: brassMakers,
      publishers: lib.publishers || [],
      groups: groups,
    };
  }

  function fetchJson(url) {
    return fetch(url, { headers: clientHeaders() }).then(function (res) {
      if (!res.ok) {
        var err = new Error('HTTP ' + res.status);
        err.status = res.status;
        throw err;
      }
      return res.json();
    });
  }

  function loadData() {
    var paramName = kind === 'cartridge' ? 'cartridge_id' : kind === 'powder' ? 'powder_id' : 'bullet_id';
    var packedUrl = apiOrigin + '/api/v1/loads/packed?' + paramName + '=' + encodeURIComponent(entityId);
    return fetchJson(packedUrl).catch(function () {
      return Promise.all([
        fetchJson(apiOrigin + '/api/v1/snapshot/library'),
        fetchJson(apiOrigin + '/api/v1/snapshot/master'),
        fetchJson(apiOrigin + '/api/v1/calibration').catch(function () { return {}; }),
      ]).then(function (res) {
        return packFromSnapshots(res[0], res[1], res[2]);
      });
    });
  }

  function summarizeRows(ladders) {
    var overallStart = null;
    var overallMax = null;
    var minCharge = Infinity;
    var maxCharge = -Infinity;
    var totalSteps = 0;

    for (var i = 0; i < ladders.length; i++) {
      var steps = ladders[i].s || [];
      totalSteps += steps.length;
      var rStart = null;
      var rMax = null;
      if (steps.length === 1) {
        if (steps[0].p === 1) rMax = steps[0];
        else rStart = steps[0];
      } else if (steps.length > 1) {
        for (var j = 0; j < steps.length; j++) {
          if (steps[j].p === 0 && !rStart) rStart = steps[j];
          if (steps[j].p === 1) rMax = steps[j];
        }
        if (!rStart) rStart = steps[0];
        if (!rMax) rMax = steps[steps.length - 1];
      }
      if (rStart && rStart.c < minCharge) {
        minCharge = rStart.c;
        overallStart = rStart;
      }
      if (rMax && rMax.c > maxCharge) {
        maxCharge = rMax.c;
        overallMax = rMax;
      }
    }
    var pressureStep = overallMax || overallStart || (ladders[0] && ladders[0].s && ladders[0].s[0]) || null;
    return {
      start: overallStart,
      max: overallMax,
      pressureStep: pressureStep,
      totalSteps: totalSteps,
      sourceCount: ladders.length,
    };
  }

  function buildHierarchy(data) {
    var sectionMap = {};
    var sections = [];

    for (var i = 0; i < data.groups.length; i++) {
      var g = data.groups[i];
      var secKey = kind === 'cartridge' ? g.b : g.c;
      var rowKey = kind === 'powder' ? g.b : g.w;

      var sec = sectionMap[secKey];
      if (!sec) {
        var secTitle =
          kind === 'cartridge'
            ? bulletDisplayName(data.bullets[g.b], g.b)
            : (data.cartridges[g.c] ? data.cartridges[g.c].name : g.c);
        var secWeight = kind === 'cartridge' && data.bullets[g.b] ? data.bullets[g.b].weightGr : 0;
        sec = {
          key: secKey,
          title: secTitle,
          weightGr: secWeight,
          cartId: kind === 'cartridge' ? entityId : g.c,
          bulId: kind === 'cartridge' ? g.b : (kind === 'bullet' ? entityId : null),
          stepCount: 0,
          rowMap: {},
          rows: [],
        };
        sectionMap[secKey] = sec;
        sections.push(sec);
      }

      var row = sec.rowMap[rowKey];
      if (!row) {
        var rowTitle =
          kind === 'powder'
            ? bulletDisplayName(data.bullets[g.b], g.b)
            : (data.powders[g.w] ? data.powders[g.w].name : g.w);
        var rowWeight = kind === 'powder' && data.bullets[g.b] ? data.bullets[g.b].weightGr : 0;
        row = {
          key: rowKey,
          title: rowTitle,
          weightGr: rowWeight,
          cartId: g.c,
          bulId: g.b,
          pwdId: g.w,
          ladders: [],
        };
        sec.rowMap[rowKey] = row;
        sec.rows.push(row);
      }
      row.ladders.push(g);
      sec.stepCount += (g.s || []).length;
    }

    if (kind === 'cartridge') {
      sections.sort(function (a, b) {
        return a.weightGr - b.weightGr || a.title.localeCompare(b.title, undefined, { numeric: true });
      });
    } else if (kind === 'bullet') {
      sections.sort(function (a, b) {
        return b.stepCount - a.stepCount || a.title.localeCompare(b.title, undefined, { numeric: true });
      });
    } else {
      sections.sort(function (a, b) {
        return a.title.localeCompare(b.title, undefined, { numeric: true });
      });
    }

    sections.forEach(function (sec) {
      if (kind === 'powder') {
        sec.rows.sort(function (a, b) {
          return a.weightGr - b.weightGr || a.title.localeCompare(b.title, undefined, { numeric: true });
        });
      } else {
        sec.rows.sort(function (a, b) {
          return a.title.localeCompare(b.title, undefined, { numeric: true });
        });
      }
      var hayParts = [sec.title];
      if (sec.weightGr > 0) hayParts.push(fmtWeightText(sec.weightGr) + ' gr');
      sec.rows.forEach(function (r) {
        hayParts.push(r.title);
        if (r.weightGr > 0) hayParts.push(fmtWeightText(r.weightGr) + ' gr');
      });
      sec.hay = hayParts.join(' ').toLowerCase();
    });

    return sections;
  }

  function renderLadderDetail(row, data) {
    var cartMeta = data.cartridges[row.cartId] || {};
    var pwdMeta = data.powders[row.pwdId] || {};
    var canSim = Boolean(cartMeta.calibrated && pwdMeta.calibrated);
    var parts = [];

    for (var i = 0; i < row.ladders.length; i++) {
      var lad = row.ladders[i];
      var pub = (data.publishers && data.publishers[lad.u]) || { name: 'Manual', site: null };
      var steps = lad.s || [];
      var rCoal = null;
      for (var k = steps.length - 1; k >= 0; k--) {
        if (steps[k].l != null) { rCoal = steps[k].l; break; }
      }

      var pubHead = pub.site
        ? '<a class="ld-src-link" href="' + esc(pub.site) + '" target="_blank" rel="noopener noreferrer">' + esc(pub.name) + ' ' + ICON_EXT + '</a>'
        : esc(pub.name);
      var bblTxt = lad.bl != null ? mmToIn(lad.bl).toFixed(0) + '"' : '—';
      var prmTxt = lad.pr ? (data.primers[lad.pr] || lad.pr) : '—';
      var caseTxt = lad.bm ? (data.brassMakers[lad.bm] || lad.bm) : '—';
      var coalTxt = rCoal != null ? mmToIn(rCoal).toFixed(3) + '"' : '—';

      var stepRows = [];
      var stepCards = [];
      for (var si = 0; si < steps.length; si++) {
        var st = steps[si];
        var stCoal = st.l != null ? st.l : rCoal;
        var pInfo = pressureInfo(st, cartMeta);
        var chgTxt = st.c.toFixed(1) + ' gr';
        var velTxt = st.v != null ? fmtInt(Math.round(st.v)) + ' fps' : '—';
        var coalStepTxt = st.l != null ? mmToIn(st.l).toFixed(3) + '"' : '';
        var posHtml =
          st.p === 0
            ? '<span class="ld-pos-start">start</span>'
            : st.p === 1
              ? '<span class="ld-pos-max">max</span>'
              : '';
        var pHtml = pInfo
          ? '<span class="' + (pInfo.ceiling ? 'ld-ceil' : 'ld-meas') + '" title="' + esc(pInfo.title) + '">' + esc(pInfo.text) + '</span>'
          : '';
        var actions =
          '<a class="ld-act ld-act-copy" href="' +
          esc(copyHref(row.cartId, row.bulId, row.pwdId, lad.pr, st.c, stCoal)) +
          '" title="Copy this step into My Loads as a draft recipe">' +
          ICON_COPY +
          ' Copy to My Loads</a>';
        if (canSim) {
          actions +=
            '<a class="ld-act ld-act-sim" href="' +
            esc(simHref(row.cartId, row.bulId, row.pwdId, st.c, stCoal, lad.bl)) +
            '" title="Open this step in Anaflexi internal ballistics">' +
            ICON_SIM +
            ' Simulate</a>';
        }
        stepRows.push(
          '<tr>' +
            '<td class="num ld-step-chg">' + esc(chgTxt) + '</td>' +
            '<td class="num ld-step-vel">' + esc(velTxt) + '</td>' +
            '<td class="ld-step-pos">' + posHtml + '</td>' +
            '<td class="ld-step-coal">' + esc(coalStepTxt) + '</td>' +
            '<td class="ld-step-prs">' + pHtml + '</td>' +
            '<td class="ld-acts">' + actions + '</td>' +
          '</tr>',
        );
        var cardMetaBits = [];
        if (coalStepTxt) cardMetaBits.push('<span class="ld-card-coal">COAL ' + esc(coalStepTxt) + '</span>');
        if (pHtml) cardMetaBits.push(pHtml);
        stepCards.push(
          '<div class="ld-step-card">' +
            '<div class="ld-card-top">' +
              '<div class="ld-card-nums"><span class="ld-card-chg">' + esc(chgTxt) + '</span><span class="ld-card-vel">' + esc(velTxt) + '</span></div>' +
              posHtml +
            '</div>' +
            (cardMetaBits.length > 0 ? '<div class="ld-card-meta">' + cardMetaBits.join('') + '</div>' : '') +
            '<div class="ld-card-acts">' + actions + '</div>' +
          '</div>',
        );
      }

      parts.push(
        '<div class="ld-src-block">' +
          '<div class="ld-src-hd"><strong>Source: ' + pubHead + '</strong><span class="ld-src-cnt">' + steps.length + ' ' + (steps.length === 1 ? 'step' : 'steps') + '</span></div>' +
          '<div class="ld-setup">' +
            '<div><span>Barrel</span><b>' + esc(bblTxt) + '</b></div>' +
            '<div><span>Primer</span><b>' + esc(prmTxt) + '</b></div>' +
            '<div><span>Case</span><b>' + esc(caseTxt) + '</b></div>' +
            '<div><span>COAL</span><b>' + esc(coalTxt) + '</b></div>' +
          '</div>' +
          '<div class="ld-step-wrap"><table class="ld-step-tbl"><tbody>' + stepRows.join('') + '</tbody></table></div>' +
          '<div class="ld-step-cards">' + stepCards.join('') + '</div>' +
        '</div>',
      );
    }
    return '<div class="ld-detail-pad">' + parts.join('') + '</div>';
  }

  function renderSectionTable(sec, data) {
    var colLabel = kind === 'powder' ? 'Bullet' : 'Powder';
    var cartMeta = data.cartridges[sec.cartId] || {};
    var canOptimizeRow = kind === 'powder' && Boolean(cartMeta.calibrated);
    var bodyRows = [];

    for (var i = 0; i < sec.rows.length; i++) {
      var row = sec.rows[i];
      var sum = summarizeRows(row.ladders);
      var pInfo = sum.pressureStep ? pressureInfo(sum.pressureStep, cartMeta) : null;
      var metaTxt =
        sum.sourceCount > 1
          ? sum.sourceCount + ' sources · ' + sum.totalSteps + ' steps'
          : sum.totalSteps + ' ' + (sum.totalSteps === 1 ? 'step' : 'steps');
      var rowOptHtml = canOptimizeRow
        ? '<a class="ld-act ld-act-opt ld-row-opt" href="' +
          esc(optHref(row.cartId, row.bulId)) +
          '" title="Rank calibrated powders for this cartridge and bullet in Powder Optimizer">' +
          ICON_OPT +
          ' Optimize Powders</a>'
        : '';

      bodyRows.push(
        '<tr class="ld-row" data-row-idx="' + i + '" tabindex="0" role="button" aria-expanded="false">' +
          '<td><div class="ld-row-main">' + ICON_CHEVRON + '<div class="ld-row-text"><span class="ld-row-name">' + esc(row.title) + '</span><span class="ld-row-meta">' + esc(metaTxt) + '</span>' + rowOptHtml + '</div></div></td>' +
          '<td class="num ld-grp-l' + (sum.start ? '' : ' ld-empty') + '">' + (sum.start ? esc(sum.start.c.toFixed(1)) : '—') + '</td>' +
          '<td class="num' + (sum.start && sum.start.v != null ? '' : ' ld-empty') + '">' + (sum.start && sum.start.v != null ? esc(fmtInt(Math.round(sum.start.v))) : '—') + '</td>' +
          '<td class="num ld-grp-l' + (sum.max ? ' ld-max' : ' ld-empty') + '">' + (sum.max ? esc(sum.max.c.toFixed(1)) : '—') + '</td>' +
          '<td class="num' + (sum.max && sum.max.v != null ? ' ld-max' : ' ld-empty') + '">' + (sum.max && sum.max.v != null ? esc(fmtInt(Math.round(sum.max.v))) : '—') + '</td>' +
          '<td class="ld-press ld-grp-l">' + (pInfo ? '<span class="' + (pInfo.ceiling ? 'ld-ceil' : 'ld-meas') + '" title="' + esc(pInfo.title) + '">' + esc(pInfo.text) + '</span>' : '<span class="ld-empty">—</span>') + '</td>' +
        '</tr>',
      );
    }

    return (
      '<div class="tbl-wrap">' +
        '<table class="ld-tbl">' +
          '<thead>' +
            '<tr class="ld-hdr-top">' +
              '<th scope="col" rowspan="2" class="ld-th-b">' + colLabel + '</th>' +
              '<th scope="col" colspan="2" class="ld-th-grp ld-grp-l">Start</th>' +
              '<th scope="col" colspan="2" class="ld-th-grp ld-grp-l">Maximum</th>' +
              '<th scope="col" rowspan="2" class="ld-th-b ld-grp-l">Pressure</th>' +
            '</tr>' +
            '<tr class="ld-hdr-sub">' +
              '<th scope="col" class="num ld-grp-l">Grains</th>' +
              '<th scope="col" class="num">fps</th>' +
              '<th scope="col" class="num ld-grp-l">Grains</th>' +
              '<th scope="col" class="num">fps</th>' +
            '</tr>' +
          '</thead>' +
          '<tbody>' + bodyRows.join('') + '</tbody>' +
        '</table>' +
      '</div>'
    );
  }

  function renderWidget(data) {
    var sections = buildHierarchy(data);
    if (sections.length === 0) {
      host.innerHTML =
        '<h2>Published Loads</h2>' +
        '<p class="muted">No published manual loads are currently recorded for ' + esc(entityName || 'this item') + '.</p>';
      return;
    }

    var limitsHtml = '';
    if (kind === 'cartridge' && data.cartridges[entityId]) {
      var cm = data.cartridges[entityId];
      var bits = [];
      if (cm.maxSaamiPa != null) bits.push('SAAMI ' + fmtInt(Math.round(cm.maxSaamiPa / PA_PER_PSI)) + ' psi');
      if (cm.maxCipPa != null) bits.push('C.I.P. ' + fmtInt(Math.round(cm.maxCipPa / 100000)) + ' bar');
      if (bits.length > 0) {
        limitsHtml = '<p class="ld-limits">Maximum average pressure: <strong>' + esc(bits.join(' · ')) + '</strong></p>';
      }
    }

    var placeholder =
      kind === 'cartridge'
        ? 'Filter loads by bullet or powder (e.g. 168, Varget)…'
        : kind === 'powder'
          ? 'Filter loads by cartridge or bullet (e.g. 308, 168)…'
          : 'Filter loads by cartridge or powder (e.g. 6.5, H4350)…';
    var groupNoun = kind === 'cartridge' ? 'bullets' : 'cartridges';
    var autoExpandFirst = sections.length <= 3;

    host.innerHTML =
      '<div class="ld-hdr">' +
        '<div>' +
          '<h2>Published Loads (' + esc(fmtInt(data.total)) + ')</h2>' +
          '<p class="muted">Start and maximum charges quoted from published manuals. Click a group and row to inspect test barrel, primer, case, and steps.</p>' +
          limitsHtml +
        '</div>' +
        '<a class="ld-browse-link" href="' + esc(browseHref) + '">Open full Published Loads browser &rarr;</a>' +
      '</div>' +
      '<div class="ld-search-bar">' +
        '<input id="ep-ld-filter" type="search" placeholder="' + esc(placeholder) + '" aria-label="Filter published loads" autocomplete="off" />' +
        '<span id="ep-ld-status" class="filter-status">' + esc(fmtInt(sections.length)) + ' ' + groupNoun + '</span>' +
      '</div>' +
      '<div id="ep-ld-groups" class="ld-groups"></div>' +
      '<div id="ep-ld-more-wrap" class="ld-more-wrap" hidden>' +
        '<button type="button" id="ep-ld-more" class="ld-more-btn"></button>' +
      '</div>';

    var groupsEl = document.getElementById('ep-ld-groups');
    var inputEl = document.getElementById('ep-ld-filter');
    var statusEl = document.getElementById('ep-ld-status');
    var moreWrap = document.getElementById('ep-ld-more-wrap');
    var moreBtn = document.getElementById('ep-ld-more');
    var showAll = false;

    function attachSectionBehavior(secEl, sec) {
      var hd = secEl.querySelector('.ld-sec-hd');
      var btn = secEl.querySelector('.ld-sec-btn');
      var body = secEl.querySelector('.ld-sec-body');
      var rendered = false;

      function toggle(forceOpen) {
        var open = forceOpen != null ? forceOpen : body.hidden;
        if (open && !rendered) {
          body.innerHTML = renderSectionTable(sec, data);
          rendered = true;
          var rows = body.querySelectorAll('tr.ld-row');
          for (var r = 0; r < rows.length; r++) {
            (function (tr) {
              var idx = Number(tr.getAttribute('data-row-idx'));
              var rowObj = sec.rows[idx];
              function toggleRow() {
                var next = tr.nextElementSibling;
                if (next && next.classList.contains('ld-detail-row')) {
                  next.remove();
                  tr.classList.remove('is-open');
                  tr.setAttribute('aria-expanded', 'false');
                  return;
                }
                var detailTr = document.createElement('tr');
                detailTr.className = 'ld-detail-row';
                var td = document.createElement('td');
                td.colSpan = 6;
                td.innerHTML = renderLadderDetail(rowObj, data);
                detailTr.appendChild(td);
                tr.parentNode.insertBefore(detailTr, tr.nextSibling);
                tr.classList.add('is-open');
                tr.setAttribute('aria-expanded', 'true');
              }
              tr.addEventListener('click', function (e) {
                if (e.target && e.target.closest && e.target.closest('a')) return;
                toggleRow();
              });
              tr.addEventListener('keydown', function (e) {
                if (e.target && e.target.closest && e.target.closest('a')) return;
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  toggleRow();
                }
              });
            })(rows[r]);
          }
        }
        body.hidden = !open;
        btn.classList.toggle('is-open', open);
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      }

      hd.addEventListener('click', function (e) {
        if (e.target && e.target.closest && e.target.closest('a')) return;
        toggle();
      });
      return toggle;
    }

    function paint() {
      var q = (inputEl.value || '').trim().toLowerCase();
      var tokens = q ? q.split(/\s+/).filter(Boolean) : [];
      var filtered = sections.filter(function (s) {
        for (var i = 0; i < tokens.length; i++) {
          if (s.hay.indexOf(tokens[i]) === -1) return false;
        }
        return true;
      });

      var limit = showAll || tokens.length > 0 ? filtered.length : Math.min(filtered.length, INITIAL_VISIBLE_GROUPS);
      groupsEl.innerHTML = '';

      if (filtered.length === 0) {
        groupsEl.innerHTML = '<p class="muted">No published loads match that filter.</p>';
      } else {
        for (var i = 0; i < limit; i++) {
          var sec = filtered[i];
          var rowNoun = kind === 'powder' ? 'bullet' : 'powder';
          var rowCountTxt = sec.rows.length + ' ' + (sec.rows.length === 1 ? rowNoun : rowNoun + 's');
          var secCartMeta = data.cartridges[sec.cartId] || {};
          var secOptHtml =
            sec.bulId && secCartMeta.calibrated
              ? '<a class="ld-act ld-act-opt ld-sec-opt" href="' +
                esc(optHref(sec.cartId, sec.bulId)) +
                '" title="Rank calibrated powders for this cartridge and bullet in Powder Optimizer">' +
                ICON_OPT +
                ' Optimize Powders</a>'
              : '';
          var secEl = document.createElement('div');
          secEl.className = 'ld-sec';
          secEl.innerHTML =
            '<div class="ld-sec-hd">' +
              '<button type="button" class="ld-sec-btn" aria-expanded="false">' +
                '<span class="ld-sec-l">' + ICON_CHEVRON + ICON_BOOK + '<span class="ld-sec-t">' + esc(sec.title) + '</span></span>' +
              '</button>' +
              '<span class="ld-sec-badge">' + esc(fmtInt(sec.stepCount)) + ' ' + (sec.stepCount === 1 ? 'load' : 'loads') + ' · ' + esc(rowCountTxt) + '</span>' +
              secOptHtml +
            '</div>' +
            '<div class="ld-sec-body" hidden></div>';
          groupsEl.appendChild(secEl);
          var toggle = attachSectionBehavior(secEl, sec);
          if (autoExpandFirst && i === 0 && tokens.length === 0) {
            toggle(true);
          }
        }
      }

      statusEl.textContent = tokens.length > 0
        ? 'Showing ' + fmtInt(filtered.length) + ' of ' + fmtInt(sections.length) + ' ' + groupNoun
        : fmtInt(sections.length) + ' ' + groupNoun;

      var remaining = filtered.length - limit;
      if (remaining > 0) {
        moreWrap.hidden = false;
        moreBtn.textContent = 'Show all ' + fmtInt(filtered.length) + ' ' + groupNoun + ' (+' + fmtInt(remaining) + ' more)';
      } else {
        moreWrap.hidden = true;
      }
    }

    inputEl.addEventListener('input', paint);
    moreBtn.addEventListener('click', function () {
      showAll = true;
      paint();
    });
    paint();
  }

  host.innerHTML =
    '<div class="ld-hdr">' +
      '<div>' +
        '<h2>Published Loads</h2>' +
        '<p class="muted">Loading published manual data for ' + esc(entityName || 'this item') + '…</p>' +
      '</div>' +
      '<a class="ld-browse-link" href="' + esc(browseHref) + '">Open full Published Loads browser &rarr;</a>' +
    '</div>';

  loadData()
    .then(renderWidget)
    .catch(function () {
      host.innerHTML =
        '<div class="ld-hdr">' +
          '<div>' +
            '<h2>Published Loads</h2>' +
            '<p class="muted">Could not load live manual tables right now. Open the full browser below or retry once online.</p>' +
          '</div>' +
          '<a class="ld-browse-link" href="' + esc(browseHref) + '">Open Published Loads &rarr;</a>' +
        '</div>';
    });
})();
