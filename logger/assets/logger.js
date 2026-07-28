(function () {
  var WCL_BACKEND = "http://localhost:3000";
  var WCL_API = "https://www.warcraftlogs.com/api/v2/client";

  var state = {
    reports: [],
    selectedReportId: null,
    selectedEncounter: null,
    selectedFight: null,
    wclAccessToken: null,
    allFights: [],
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
    encounters: document.getElementById("encounters"),
    encounterDetail: document.getElementById("encounterDetail"),
    encounterTitle: document.getElementById("encounterTitle"),
    encounterMeta: document.getElementById("encounterMeta"),
    pullRows: document.getElementById("pullRows"),
    topDeaths: document.getElementById("topDeaths"),
    topAbilities: document.getElementById("topAbilities"),
    playersTableBody: document.getElementById("playersTableBody"),
    encountersTab: document.getElementById("encounters-tab"),
    playersTab: document.getElementById("players-tab"),
    encounterModal: document.getElementById("encounterModal"),
    modalBossName: document.getElementById("modalBossName"),
    encountersList: document.getElementById("encountersList"),
    authWclBtn: document.getElementById("authWclBtn"),
    wclUrlInput: document.getElementById("wclUrlInput"),
    fetchWclBtn: document.getElementById("fetchWclBtn"),
    wclCommand: document.getElementById("wclCommand"),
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

  function renderPlayersTable(report) {
    nodes.playersTableBody.innerHTML = (report.players || [])
      .map(function (p) {
        return (
          "<tr>" +
          "<td>" + esc(p.name) + "</td>" +
          "<td>" + (p.deaths || 0) + "</td>" +
          "<td>" + (p.used_health_pot || 0) + "</td>" +
          "<td>" + (p.used_healthstone || 0) + "</td>" +
          "<td>" + (p.used_dps_pot || 0) + "</td>" +
          "</tr>"
        );
      })
      .join("");
  }

  function getProgressColor(percent) {
    if (percent >= 90) return "#a78bfa"; // purple - very close
    if (percent >= 60) return "#60a5fa"; // blue - close
    return "#6b7280"; // grey - low
  }

  function toggleEncounterDetails(boss, clickedCard) {
    var existingDetails = clickedCard.nextElementSibling;
    if (existingDetails && existingDetails.classList.contains("encounter-details")) {
      existingDetails.remove();
      return;
    }

    // Remove other open details
    document.querySelectorAll(".encounter-details").forEach(function (d) {
      d.remove();
    });

    var fightsForBoss = state.allFights.filter(function (f) {
      return f.name === boss;
    });

    var detailsDiv = document.createElement("div");
    detailsDiv.className = "encounter-details";

    detailsDiv.innerHTML = fightsForBoss
      .map(function (f, idx) {
        var duration = f.duration_s ? (f.duration_s / 60).toFixed(1) + "m" : "-";
        var percent = f.boss_percent || 0;
        var isKill = f.kill;
        var color = getProgressColor(percent);

        var leftContent = isKill
          ? '<div class="pull-status kill">✓</div>'
          : '<div class="pull-progress" style="color: ' +
            color +
            '"><strong>' +
            percent.toFixed(0) +
            '%</strong><div class="pull-phase">P1</div></div>';

        return (
          '<div class="pull-card" data-fight-id="' +
          f.id +
          '">' +
          '<div class="pull-left">' +
          leftContent +
          "</div>" +
          '<div class="pull-right">' +
          '<div class="pull-number">Pull #' +
          (idx + 1) +
          " - " +
          duration +
          "</div>" +
          '<div class="pull-time">8:38 PM</div>' +
          "</div>" +
          "</div>"
        );
      })
      .join("");

    clickedCard.parentNode.insertBefore(detailsDiv, clickedCard.nextSibling);

    document.querySelectorAll(".pull-card").forEach(function (card) {
      card.addEventListener("click", function () {
        var fightId = this.getAttribute("data-fight-id");
        var fight = state.allFights.find(function (f) {
          return f.id == fightId;
        });
        if (fight) {
          state.selectedFight = fight;
          state.selectedEncounter = boss;
          renderEncounterDetail(fight, boss);
        }
      });
    });
  }

  function renderEncounterDetail(fight, boss) {
    nodes.encounterDetail.hidden = false;
    nodes.encounterTitle.textContent = boss + " - Pull #X";
    nodes.encounterMeta.textContent =
      (fight.duration_s ? (fight.duration_s / 60).toFixed(1) + "m" : "-") +
      " | " +
      (fight.kill ? "✓ Kill" : "× Wipe @ " + (fight.boss_percent ? fight.boss_percent.toFixed(1) + "%" : "?"));

    // Placeholder for more detailed stats
    nodes.pullRows.innerHTML = '<tr><td colspan="4" class="muted">Fight details coming soon</td></tr>';
    nodes.topDeaths.innerHTML = '<li class="muted">Death data coming soon</li>';
    nodes.topAbilities.innerHTML = '<li class="muted">Ability data coming soon</li>';
  }

  function renderEncounters(report) {
    nodes.encounters.innerHTML = "";
    state.allFights = report.fights || [];

    // Filter encounters to only known raids
    var knownEncounters = (report.encounters || []).filter(function (enc) {
      return RAID_MAPPING[enc.boss];
    });

    if (!knownEncounters.length) {
      nodes.encounters.innerHTML = '<p class="muted">No known encounters.</p>';
      nodes.encounterDetail.hidden = true;
      return;
    }

    // Group by raid
    var raidGroups = {};
    knownEncounters.forEach(function (enc) {
      var raidName = RAID_MAPPING[enc.boss];
      if (!raidGroups[raidName]) raidGroups[raidName] = [];
      raidGroups[raidName].push(enc);
    });

    // Render grouped encounters
    Object.keys(raidGroups).forEach(function (raidName) {
      var header = document.createElement("div");
      header.className = "raid-header";
      header.textContent = raidName;
      nodes.encounters.appendChild(header);

      raidGroups[raidName].forEach(function (enc) {
        var card = document.createElement("div");
        card.className = "encounter" + (enc.boss === state.selectedEncounter ? " active" : "");
        var icon = BOSS_ICONS[enc.boss] || "🐉";
        card.innerHTML =
          '<div class="encounter-icon">' +
          icon +
          "</div>" +
          '<div class="encounter-info">' +
          '<div class="title">' +
          esc(enc.boss) +
          "</div>" +
          '<div class="enc-meta">' +
          enc.kills +
          " K | " +
          enc.wipes +
          " W</div>" +
          "</div>";
        card.addEventListener("click", function () {
          toggleEncounterDetails(enc.boss, this);
        });
        nodes.encounters.appendChild(card);
      });
    });

    nodes.encounterDetail.hidden = true;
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

    renderEncounters(report);
    renderPlayersTable(report);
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

  function startOAuthFlow() {
    nodes.wclCommand.textContent = "Redirecting to WCL...";
    fetch(WCL_BACKEND + "/api/wcl/auth")
      .then(function (res) {
        return res.json();
      })
      .then(function (data) {
        window.location.href = data.authUrl;
      })
      .catch(function (err) {
        nodes.wclCommand.textContent = "Error: " + err.message;
      });
  }

  function handleOAuthCallback() {
    var params = new URLSearchParams(window.location.search);
    var token = params.get("token");

    if (token) {
      state.wclAccessToken = token;
      window.history.replaceState({}, document.title, window.location.pathname);
      nodes.wclCommand.textContent = "✓ Authenticated! Paste a WCL link and click Fetch.";
    }
  }

  function extractWclCode(input) {
    var match = input.match(/reports\/([a-zA-Z0-9]+)/);
    return match ? match[1] : ((/^[a-zA-Z0-9]+$/.test(input.trim())) ? input.trim() : null);
  }

  function fetchWclReport(code) {
    var query = `
      query {
        reportData {
          report(code: "${code}") {
            title
            zone { name }
            startTime
            endTime
            fights {
              id
              name
              kill
            }
          }
        }
      }
    `;

    return fetch(WCL_API, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + state.wclAccessToken,
      },
      body: JSON.stringify({ query: query }),
    })
      .then(function (res) {
        return res.json().then(function (data) {
          if (!res.ok) {
            var errorMsg = "HTTP " + res.status;
            if (data.errors) {
              errorMsg = data.errors.map(function (e) { return e.message; }).join("; ");
            }
            throw new Error(errorMsg);
          }
          return data;
        });
      })
      .then(function (data) {
        if (data.errors) {
          throw new Error(data.errors.map(function (e) {
            return e.message;
          }).join("; "));
        }
        if (!data.data || !data.data.reportData || !data.data.reportData.report) {
          throw new Error("Invalid report data");
        }
        return data.data.reportData.report;
      });
  }

  function normalizeWclReport(wclData, code) {
    var meta = {
      title: wclData.title || "WCL Report",
      code: code,
      url: "https://www.warcraftlogs.com/reports/" + code,
      zone: wclData.zone ? wclData.zone.name : "Unknown",
      start: wclData.startTime ? new Date(wclData.startTime).toISOString().split("T")[0] : "Unknown",
      owner: "Warcraft Logs"
    };

    var fights = (wclData.fights || []).map(function (f) {
      return {
        id: f.id,
        name: f.name || "Unknown",
        duration_s: 0,
        kill: f.kill || false,
        boss_percent: f.kill ? null : null,
      };
    });

    return {
      report_meta: meta,
      players: [],
      fights: fights,
    };
  }

  function handleWclInput() {
    var input = nodes.wclUrlInput.value.trim();
    if (!input) {
      nodes.wclCommand.textContent = "";
      return;
    }

    if (!state.wclAccessToken) {
      nodes.wclCommand.textContent = "Click 'Authenticate' first to authorize WCL access.";
      return;
    }

    var code = extractWclCode(input);
    if (!code) {
      nodes.wclCommand.textContent = "Invalid WCL link or code";
      return;
    }

    nodes.wclCommand.textContent = "Fetching report...";

    fetchWclReport(code)
      .then(function (wclData) {
        var normalized = normalizeWclReport(wclData, code);
        addReport(normalized, "WCL: " + wclData.title, null);
        nodes.wclCommand.textContent = "Report loaded";
      })
      .catch(function (err) {
        nodes.wclCommand.textContent = "Error: " + err.message;
        console.error("WCL fetch error:", err);
      });
  }

  nodes.fileInput.addEventListener("change", function (e) {
    loadFiles(e.target.files);
  });
  nodes.clearBtn.addEventListener("click", function () {
    state.reports = [];
    state.selectedReportId = null;
    state.selectedEncounter = null;
    nodes.wclUrlInput.value = "";
    nodes.wclCommand.textContent = "";
    render();
  });
  nodes.reloadBtn.addEventListener("click", function () {
    loadHosted();
  });
  nodes.copyLinkBtn.addEventListener("click", copyShareLink);
  nodes.authWclBtn.addEventListener("click", startOAuthFlow);
  nodes.fetchWclBtn.addEventListener("click", handleWclInput);

  // Tab switching
  document.querySelectorAll(".tab-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var tabName = this.getAttribute("data-tab");
      document.querySelectorAll(".tab-btn").forEach(function (b) {
        b.classList.remove("active");
      });
      document.querySelectorAll(".tab-content").forEach(function (t) {
        t.classList.remove("active");
      });
      this.classList.add("active");
      document.getElementById(tabName + "-tab").classList.add("active");
    });
  });


  handleOAuthCallback();

  loadFromQuery().then(function () {
    if (!state.reports.length) loadHosted();
  });
  render();
})();
