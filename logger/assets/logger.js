(function () {
  var state = {
    reports: [],
    selectedReportId: null,
    selectedEncounter: null,
  };

  var nodes = {
    fileInput: document.getElementById("fileInput"),
    clearBtn: document.getElementById("clearBtn"),
    reloadBtn: document.getElementById("reloadBtn"),
    sessions: document.getElementById("sessions"),
    emptyState: document.getElementById("emptyState"),
    reportView: document.getElementById("reportView"),
    reportTitle: document.getElementById("reportTitle"),
    reportMeta: document.getElementById("reportMeta"),
    wclLink: document.getElementById("wclLink"),
    copyLinkBtn: document.getElementById("copyLinkBtn"),
    kpis: document.getElementById("kpis"),
    encounters: document.getElementById("encounters"),
    encounterDetail: document.getElementById("encounterDetail"),
    encounterTitle: document.getElementById("encounterTitle"),
    encounterMeta: document.getElementById("encounterMeta"),
    pullRows: document.getElementById("pullRows"),
    topDeaths: document.getElementById("topDeaths"),
    topAbilities: document.getElementById("topAbilities"),
  };

  function esc(v) {
    return String(v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function playersArray(players) {
    if (Array.isArray(players)) return players;
    if (players && typeof players === "object") {
      return Object.keys(players).map(function (k) {
        return players[k];
      });
    }
    return [];
  }

  function sumField(players, keys) {
    var n = 0;
    for (var i = 0; i < players.length; i++) {
      for (var j = 0; j < keys.length; j++) {
        var v = players[i][keys[j]];
        if (typeof v === "number") {
          n += v;
          break;
        }
      }
    }
    return n;
  }

  function normalizeBossBreakdown(raw) {
    if (Array.isArray(raw.boss_breakdown) && raw.boss_breakdown.length) {
      return raw.boss_breakdown;
    }

    var fights = Array.isArray(raw.fights) ? raw.fights : [];
    var byBoss = {};

    fights.forEach(function (f) {
      var boss = f.name || f.boss_name || "Unknown Boss";
      if (!byBoss[boss]) {
        byBoss[boss] = {
          boss: boss,
          total_pulls: 0,
          kills: 0,
          wipes: 0,
          total_time_min: 0,
          best_wipe_remaining_pct: null,
          pulls: [],
          top_deaths: [],
          top_death_abilities: [],
        };
      }

      var b = byBoss[boss];
      var kill = !!(f.kill || f.is_kill);
      var durationS = Number(f.duration_s || 0);
      var wipe = null;
      if (!kill && f.boss_percent !== null && f.boss_percent !== undefined) {
        wipe = Number(f.boss_percent) / 100;
        if (b.best_wipe_remaining_pct === null || wipe < b.best_wipe_remaining_pct) {
          b.best_wipe_remaining_pct = wipe;
        }
      }

      b.total_pulls += 1;
      b.total_time_min += durationS / 60;
      if (kill) b.kills += 1;
      else b.wipes += 1;
      b.pulls.push({
        fight_id: f.id,
        result: kill ? "kill" : "wipe",
        duration_s: Number(durationS.toFixed(1)),
        wipe_remaining_pct: wipe !== null ? Number(wipe.toFixed(1)) : null,
      });
    });

    return Object.keys(byBoss).map(function (k) {
      byBoss[k].total_time_min = Number(byBoss[k].total_time_min.toFixed(1));
      return byBoss[k];
    });
  }

  function normalizeReport(raw, sourceName, hostedPath) {
    var meta = raw.report_meta || {};
    var players = playersArray(raw.players);
    var encounters = normalizeBossBreakdown(raw);
    var fights = Array.isArray(raw.fights) ? raw.fights : [];

    var kills = 0;
    var wipes = 0;
    fights.forEach(function (f) {
      if (f.kill || f.is_kill) kills += 1;
      else wipes += 1;
    });

    return {
      id: hostedPath || sourceName || (meta.title || "report") + "-" + Math.random().toString(16).slice(2),
      title: meta.title || sourceName || "Raid Session",
      meta: meta,
      reportUrl: meta.url || (meta.code ? "https://www.warcraftlogs.com/reports/" + meta.code : ""),
      players: players,
      fights: fights,
      encounters: encounters,
      hostedPath: hostedPath || null,
      kpis: {
        encounters: encounters.length,
        pulls: fights.length,
        kills: kills,
        wipes: wipes,
        deaths: sumField(players, ["deaths"]),
        healthstones: sumField(players, ["used_healthstone", "healthstones"]),
        healthpots: sumField(players, ["used_health_pot", "health_pots"]),
        dpspots: sumField(players, ["used_dps_pot", "dps_pots"]),
      },
    };
  }

  function selectedReport() {
    for (var i = 0; i < state.reports.length; i++) {
      if (state.reports[i].id === state.selectedReportId) return state.reports[i];
    }
    return null;
  }

  function renderSessions() {
    nodes.sessions.innerHTML = "";
    if (!state.reports.length) {
      nodes.sessions.innerHTML = '<p class="muted small">No sessions loaded yet.</p>';
      return;
    }

    state.reports.forEach(function (r) {
      var el = document.createElement("div");
      el.className = "session" + (r.id === state.selectedReportId ? " active" : "");
      el.innerHTML =
        '<div class="title">' +
        esc(r.title) +
        "</div>" +
        '<div class="meta">' +
        esc(r.meta.start || "Unknown date") +
        " | " +
        r.kpis.kills +
        "K/" +
        r.kpis.wipes +
        "W</div>";
      el.addEventListener("click", function () {
        state.selectedReportId = r.id;
        state.selectedEncounter = null;
        render();
      });
      nodes.sessions.appendChild(el);
    });
  }

  function renderKpis(report) {
    var entries = [
      ["Encounters", report.kpis.encounters],
      ["Pulls", report.kpis.pulls],
      ["Kills", report.kpis.kills],
      ["Wipes", report.kpis.wipes],
      ["Deaths", report.kpis.deaths],
      ["Healthstones", report.kpis.healthstones],
      ["Health Pots", report.kpis.healthpots],
      ["DPS Pots", report.kpis.dpspots],
    ];

    nodes.kpis.innerHTML = entries
      .map(function (it) {
        return '<div class="kpi"><div class="label">' + esc(it[0]) + '</div><div class="value">' + it[1] + "</div></div>";
      })
      .join("");
  }

  function renderEncounters(report) {
    nodes.encounters.innerHTML = "";
    if (!report.encounters.length) {
      nodes.encounters.innerHTML = '<p class="muted">No encounter data.</p>';
      nodes.encounterDetail.hidden = true;
      return;
    }

    if (!state.selectedEncounter) {
      state.selectedEncounter = report.encounters[0].boss;
    }

    report.encounters.forEach(function (enc) {
      var card = document.createElement("div");
      card.className = "encounter" + (enc.boss === state.selectedEncounter ? " active" : "");
      var best = enc.best_wipe_remaining_pct === null || enc.best_wipe_remaining_pct === undefined
        ? "-"
        : enc.best_wipe_remaining_pct.toFixed(1) + "%";
      card.innerHTML =
        '<div class="title">' +
        esc(enc.boss) +
        "</div>" +
        '<div class="enc-meta">' +
        enc.kills +
        " kills | " +
        enc.wipes +
        " wipes | best wipe " +
        best +
        "</div>";
      card.addEventListener("click", function () {
        state.selectedEncounter = enc.boss;
        render();
      });
      nodes.encounters.appendChild(card);
    });

    var chosen = report.encounters.find(function (x) {
      return x.boss === state.selectedEncounter;
    });

    if (!chosen) {
      nodes.encounterDetail.hidden = true;
      return;
    }

    nodes.encounterDetail.hidden = false;
    nodes.encounterTitle.textContent = chosen.boss;
    nodes.encounterMeta.textContent =
      chosen.total_pulls + " pulls | " + chosen.kills + " kills | " + chosen.wipes + " wipes | total " + Number(chosen.total_time_min || 0).toFixed(1) + "m";

    nodes.pullRows.innerHTML = (chosen.pulls || [])
      .map(function (p, idx) {
        var result = p.result === "kill" ? '<span class="kill">Kill</span>' : '<span class="wipe">Wipe</span>';
        var wipe = p.wipe_remaining_pct === null || p.wipe_remaining_pct === undefined ? "-" : p.wipe_remaining_pct.toFixed(1) + "%";
        return (
          "<tr>" +
          "<td>" +
          (idx + 1) +
          "</td>" +
          "<td>" +
          result +
          "</td>" +
          "<td>" +
          Number(p.duration_s || 0).toFixed(1) +
          "s</td>" +
          "<td>" +
          wipe +
          "</td>" +
          "</tr>"
        );
      })
      .join("");

    var topDeaths = chosen.top_deaths || [];
    nodes.topDeaths.innerHTML = topDeaths.length
      ? topDeaths.map(function (d) { return "<li>" + esc(d.name) + " (" + d.count + ")</li>"; }).join("")
      : "<li class='muted'>No death ranking for this encounter yet.</li>";

    var topAbilities = chosen.top_death_abilities || [];
    nodes.topAbilities.innerHTML = topAbilities.length
      ? topAbilities.map(function (a) { return "<li>" + esc(a.ability) + " (" + a.count + ")</li>"; }).join("")
      : "<li class='muted'>No death ability ranking for this encounter yet.</li>";
  }

  function renderReportPanel() {
    var report = selectedReport();
    if (!report) {
      nodes.emptyState.hidden = false;
      nodes.reportView.hidden = true;
      return;
    }

    nodes.emptyState.hidden = true;
    nodes.reportView.hidden = false;

    nodes.reportTitle.textContent = report.title;
    nodes.reportMeta.textContent =
      (report.meta.zone || "Unknown zone") +
      " | " +
      (report.meta.start || "Unknown start") +
      " | " +
      (report.meta.owner ? "Logger: " + report.meta.owner : "No owner");

    if (report.reportUrl) {
      nodes.wclLink.hidden = false;
      nodes.wclLink.href = report.reportUrl;
    } else {
      nodes.wclLink.hidden = true;
    }

    renderKpis(report);
    renderEncounters(report);
  }

  function render() {
    renderSessions();
    renderReportPanel();
  }

  function addReport(raw, sourceName, hostedPath) {
    var r = normalizeReport(raw, sourceName, hostedPath);
    state.reports = state.reports.filter(function (x) {
      return x.id !== r.id;
    });
    state.reports.unshift(r);
    state.selectedReportId = r.id;
    state.selectedEncounter = null;
    render();
  }

  function loadFiles(files) {
    Array.prototype.slice.call(files || []).forEach(function (f) {
      var reader = new FileReader();
      reader.onload = function () {
        try {
          addReport(JSON.parse(String(reader.result || "{}")), f.name, null);
        } catch (e) {
          alert("Could not parse JSON: " + f.name);
        }
      };
      reader.readAsText(f);
    });
  }

  function fetchJson(path) {
    return fetch(path, { cache: "no-store" }).then(function (res) {
      if (!res.ok) throw new Error("http_" + res.status);
      return res.json();
    });
  }

  function loadHosted() {
    if (window.location.protocol === "file:") {
      return Promise.resolve();
    }

    return fetchJson("../logger/data/index.json")
      .then(function (idx) {
        if (!idx || !Array.isArray(idx.reports)) return [];
        return idx.reports;
      })
      .then(function (refs) {
        return Promise.all(
          refs.map(function (r) {
            var path = r.url || ("../logger/data/reports/" + r.slug + ".json");
            return fetchJson(path)
              .then(function (raw) {
                addReport(raw, r.title || r.slug || path, path);
              })
              .catch(function () {
                console.warn("Failed hosted report:", path);
              });
          })
        );
      })
      .catch(function () {
        console.warn("No hosted report index found");
      });
  }

  function copyShareLink() {
    var report = selectedReport();
    if (!report || !report.hostedPath) {
      alert("Share links work for hosted reports loaded from logger/data.");
      return;
    }
    var url = window.location.href.split("?")[0] + "?report=" + encodeURIComponent(report.hostedPath);
    navigator.clipboard.writeText(url).then(function () {
      alert("Share link copied.");
    }).catch(function () {
      alert("Copy failed. Link:\n" + url);
    });
  }

  function loadFromQuery() {
    var params = new URLSearchParams(window.location.search);
    var reportPath = params.get("report");
    if (!reportPath) return Promise.resolve();
    return fetchJson(reportPath)
      .then(function (raw) {
        addReport(raw, reportPath, reportPath);
      })
      .catch(function () {
        console.warn("Could not load report from query", reportPath);
      });
  }

  nodes.fileInput.addEventListener("change", function (e) {
    loadFiles(e.target.files);
  });
  nodes.clearBtn.addEventListener("click", function () {
    state.reports = [];
    state.selectedReportId = null;
    state.selectedEncounter = null;
    render();
  });
  nodes.reloadBtn.addEventListener("click", function () {
    loadHosted();
  });
  nodes.copyLinkBtn.addEventListener("click", copyShareLink);

  loadFromQuery().then(function () {
    if (!state.reports.length) loadHosted();
  });
  render();
})();
