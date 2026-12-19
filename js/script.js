/* ---- Raider.IO auto-tracking config ----
   region/realm/name identify the guild for the RIO API.
   Each raid below may carry a `rioKey` = Raider.IO's raid slug. When RIO has
   live data for that slug, it auto-fills the count / bar / difficulty; otherwise
   the manual `bosses` list is used as a fallback.

   Note: RIO aggregates the whole first Midnight tier (Voidspire + Dreamrift +
   March on Quel'Danas = 9 bosses) under a single key `tier-mn-1`, so those three
   raids can't be tracked individually — they stay manual. Keys verified live
   against the API on 2026-07-01. */
var RIO = { region: "eu", realm: "tarren-mill", name: "Ravenguard" };

var seasons = [
	{
		id: "mn1",
		label: "Midnight S1",
		shot: { src: "images/screenshots/aotc-midnight.jpg", season: "Midnight, Season 1" },
		raids: [
			{
				raid: "The Voidspire",
				bosses: [
					{ name: "Imperator Averzian", cleared: "heroic" },
					{ name: "Vorasius", cleared: "heroic" },
					{ name: "Fallen-King Salhadaar", cleared: "heroic" },
					{ name: "Vaelgor & Ezzorak", cleared: "heroic" },
					{ name: "Lightblinded Vanguard", cleared: "heroic" },
					{ name: "Crown of the Cosmos", cleared: "heroic" },
				],
			},
			{ raid: "The Dreamrift", bosses: [{ name: "Chimaerus, the Undreamt God", cleared: "heroic" }] },
			{
				raid: "March on Quel'Danas",
				bosses: [
					{ name: "Belo'ren", cleared: "heroic" },
					{ name: "L'ura, Midnight Falls", cleared: "heroic" },
				],
			},
			{ raid: "Sporefall", rioKey: "sporefall", bosses: [{ name: "Rotmire", cleared: "none" }] },
		],
	},
	{
		id: "mn2",
		label: "Midnight S2",
		default: true,
		shot: { src: "images/screenshots/aotc-midnight-s2.jpg", season: "Midnight, Season 2" },
		raids: [
			/* RIO drives the count/bar automatically; the per-boss states below are the
         manual fallback and the expandable boss list (synced with RIO 2026-12-19). */
			{
				raid: "The Venomous Abyss",
				rioKey: "the-venomous-abyss",
				bosses: [
					{ name: "Nek'zali the Soulcoiler", cleared: "heroic" },
					{ name: "Entombed Sentinels", cleared: "heroic" },
					{ name: "The Lost Explorers", cleared: "heroic" },
					{ name: "Vashnik the Malignant", cleared: "heroic" },
					{ name: "Sszorak", cleared: "heroic" },
					{ name: "The Twin Fangs", cleared: "heroic" },
					{ name: "The Coiled Altar", cleared: "heroic" },
					{ name: "Ula'tek", cleared: "heroic" },
				],
			},
			{
				raid: "The Tidebound Grotto",
				rioKey: "the-tidebound-grotto",
				bosses: [{ name: "Nymrissa Wavecaller", cleared: "none" }],
			},
			/* Patch 12.1.5 (Oct 13, 2026) single-boss raid. */
			{
				raid: "The Unbinding of Kith'ix",
				rioKey: "the-unbinding-of-kithix",
				bosses: [{ name: "Kith'ix", cleared: "heroic" }],
			},
		],
	},
	{
		/* Opens Feb 24, 2027 (EU). No shot yet, so the recruiting note shows instead. */
		id: "mn3",
		label: "Midnight S3",
		raids: [
			{
				raid: "The Worldcore",
				rioKey: "the-worldcore",
				bosses: [
					{ name: "Azhemoth", cleared: "none" },
					{ name: "Keth'rezar, Oblivion's Grasp", cleared: "none" },
					{ name: "Forgewatcher Eccutus", cleared: "none" },
					{ name: "Vixilath", cleared: "none" },
					{ name: "Gemellus Prime", cleared: "none" },
					{ name: "The Oracle", cleared: "none" },
					{ name: "Echo of Archaedas", cleared: "none" },
					{ name: "Xal'atath", cleared: "none" },
				],
			},
			{ raid: "The Gearhold", rioKey: "the-gearhold", bosses: [{ name: "Noctinaxx", cleared: "none" }] },
		],
	},
];
var pastTiers = [
	{ id: "sl1", label: "Shadowlands S1", xpac: "Shadowlands — Season 1", raid: "Castle Nathria" },
	{ id: "sl2", label: "Shadowlands S2", xpac: "Shadowlands — Season 2", raid: "Sanctum of Domination" },
	{
		id: "tww1",
		label: "War Within S1",
		xpac: "The War Within — Season 1",
		raid: "Nerub-ar Palace",
		img: "images/screenshots/aotc-tww.jpg",
	},
];
function summarise(b) {
	var t = b.length,
		nH = b.filter(function (x) {
			return x.cleared === "heroic";
		}).length,
		nA = b.filter(function (x) {
			return x.cleared !== "none";
		}).length;
	if (nH === t) return { cls: "done", diff: "Heroic", count: t + "/" + t, pct: 100 };
	if (nH > 0) return { cls: "prog", diff: "Heroic", count: nH + "/" + t, pct: Math.round((nH / t) * 100) };
	if (nA > 0) return { cls: "prog", diff: "Normal", count: nA + "/" + t, pct: Math.round((nA / t) * 100) };
	return { cls: "pending", diff: "Not started", count: "0/" + t, pct: 0 };
}
/* Build a summary from a Raider.IO raid_progression entry (aggregate counts). */
function summariseRio(p) {
	var t = p.total_bosses || 0;
	if (!t) return null;
	var m = p.mythic_bosses_killed || 0,
		hi = Math.max(p.heroic_bosses_killed || 0, m),
		any = Math.max(p.normal_bosses_killed || 0, hi);
	/* Count at the highest difficulty reached, matching RIO's "7/8 H" summary. */
	var diff = m > 0 ? "Mythic" : hi > 0 ? "Heroic" : "Normal",
		n = m > 0 ? m : hi > 0 ? hi : any;
	if (m === t) return { cls: "done", diff: "Mythic", count: t + "/" + t, pct: 100 };
	if (hi === t) return { cls: "done", diff: "Heroic", count: t + "/" + t, pct: 100 };
	if (n > 0) return { cls: "prog", diff: diff, count: n + "/" + t, pct: Math.round((n / t) * 100) };
	return { cls: "pending", diff: "Not started", count: "0/" + t, pct: 0 };
}
/* Prefer live RIO data for a raid when available; otherwise use the manual list. */
function summariseFor(rd, rioMap) {
	if (rioMap && rd.rioKey && rioMap[rd.rioKey]) {
		var s = summariseRio(rioMap[rd.rioKey]);
		if (s) return s;
	}
	return summarise(rd.bosses);
}
var rioData = null,
	activeSeason = null;
/* Default to the season flagged `default: true`, else the latest one. */
function defaultSeason() {
	return (
		seasons.filter(function (sn) {
			return sn.default;
		})[0] || seasons[seasons.length - 1]
	);
}
function renderRaids() {
	var h = document.getElementById("midnight-raids"),
		f = [],
		cardSeq = 0;
	h.innerHTML = "";
	h.classList.toggle("single-raid", activeSeason.raids.length === 1);
	var shot = activeSeason.shot,
		ks = document.getElementById("killshot");
	ks.hidden = !shot;
	document.getElementById("recruitNote").hidden = !!shot;
	if (shot) {
		var img = ks.querySelector("img");
		img.src = shot.src;
		img.alt = "Ravenguard — Ahead of the Curve, " + shot.season;
		ks.querySelector("figcaption").innerHTML = 'Ahead of the Curve <span class="dim">&middot; ' + shot.season + "</span>";
	}
	activeSeason.raids.forEach(function (rd) {
		var s = summariseFor(rd, rioData),
			c = document.createElement("div"),
			listId = "boss-list-" + activeSeason.id + "-" + cardSeq++,
			hasBosses = (rd.bosses || []).length > 0,
			bossList = (rd.bosses || [])
				.map(function (b) {
					var state = b.cleared === "heroic" ? "Heroic" : b.cleared === "normal" ? "Normal" : "Not started";
					return (
						'<li class="boss-item"><span class="boss-name">' +
						b.name +
						'</span><span class="boss-state ' +
						b.cleared +
						'">' +
						state +
						"</span></li>"
					);
				})
				.join("");
		c.className = "raid-card reveal " + s.cls;
		c.innerHTML =
			'<div class="raid-head"><span class="raid-name">' +
			rd.raid +
			'</span><div class="raid-meta"><span class="raid-count">' +
			s.count +
			"</span></div></div>" +
			'<div class="bar"><div class="bar-fill' +
			(s.cls === "prog" ? " prog" : "") +
			'"></div></div><div class="raid-foot"><div class="raid-diff">' +
			s.diff +
			"</div>" +
			(hasBosses
				? '<button class="raid-toggle" type="button" aria-label="Show boss progress" aria-expanded="false" aria-controls="' +
					listId +
					'" title="Show boss progress">+</button>'
				: "") +
			"</div>" +
			(bossList ? '<ul class="boss-list" id="' + listId + '" hidden>' + bossList + "</ul>" : "");
		h.appendChild(c);
		if (hasBosses) {
			var t = c.querySelector(".raid-toggle"),
				bl = c.querySelector(".boss-list");
			t.addEventListener("click", function () {
				var open = t.getAttribute("aria-expanded") === "true";
				t.setAttribute("aria-expanded", open ? "false" : "true");
				t.textContent = open ? "+" : "-";
				t.setAttribute("title", open ? "Show boss progress" : "Hide boss progress");
				t.setAttribute("aria-label", open ? "Show boss progress" : "Hide boss progress");
				bl.hidden = open;
			});
		}
		f.push({ el: c.querySelector(".bar-fill"), pct: s.pct });
	});
	setTimeout(function () {
		f.forEach(function (x) {
			x.el.style.width = x.pct + "%";
		});
	}, 120);
}
function renderSeasonChips() {
	var h = document.getElementById("seasonChips");
	seasons.forEach(function (sn) {
		var c = document.createElement("button");
		c.className = "chip";
		c.dataset.id = sn.id;
		c.textContent = sn.label;
		c.addEventListener("click", function () {
			activeSeason = sn;
			Array.prototype.forEach.call(h.children, function (x) {
				x.classList.toggle("active", x.dataset.id === sn.id);
			});
			renderRaids();
		});
		h.appendChild(c);
	});
	Array.prototype.forEach.call(h.children, function (x) {
		x.classList.toggle("active", x.dataset.id === activeSeason.id);
	});
}
function renderPast() {
	var chips = document.getElementById("tierChips"),
		detail = document.getElementById("tierDetail"),
		panel = document.getElementById("pastPanel");
	function adjust() {
		if (panel.classList.contains("open")) {
			panel.style.maxHeight = panel.scrollHeight + "px";
		}
	}
	function show(t) {
		detail.innerHTML =
			'<div class="t-xpac">' +
			t.xpac +
			'</div><div class="t-raid">' +
			t.raid +
			'</div><span class="t-badge">Ahead of the Curve</span>' +
			(t.img ? '<img class="t-shot" src="' + t.img + '" alt="' + t.raid + ' kill" />' : "");
		Array.prototype.forEach.call(chips.children, function (c) {
			c.classList.toggle("active", c.dataset.id === t.id);
		});
		var im = detail.querySelector(".t-shot");
		if (im) {
			im.addEventListener("load", adjust);
		}
		adjust();
	}
	pastTiers.forEach(function (t) {
		var c = document.createElement("button");
		c.className = "chip";
		c.dataset.id = t.id;
		c.textContent = t.label;
		c.addEventListener("click", function () {
			show(t);
		});
		chips.appendChild(c);
	});
	if (pastTiers.length) show(pastTiers[0]);
	return adjust;
}
/* Fetch live progression from Raider.IO (free, CORS-enabled). Falls back
     silently to the manual data on any error or missing tier. */
function fetchRio() {
	var url =
		"https://raider.io/api/v1/guilds/profile?region=" +
		RIO.region +
		"&realm=" +
		RIO.realm +
		"&name=" +
		encodeURIComponent(RIO.name) +
		"&fields=raid_progression";
	return fetch(url)
		.then(function (r) {
			return r.ok ? r.json() : null;
		})
		.then(function (d) {
			return d && d.raid_progression ? d.raid_progression : null;
		})
		.catch(function () {
			return null;
		});
}

(function () {
	activeSeason = defaultSeason();
	renderSeasonChips();
	renderRaids();
	var adjustPast = renderPast();
	fetchRio().then(function (rioMap) {
		if (rioMap) {
			rioData = rioMap;
			renderRaids();
		}
	});
	var btn = document.getElementById("pastBtn"),
		panel = document.getElementById("pastPanel");
	btn.addEventListener("click", function () {
		var o = panel.classList.toggle("open");
		btn.setAttribute("aria-expanded", o ? "true" : "false");
		panel.style.maxHeight = o ? panel.scrollHeight + "px" : "0";
	});
	window.addEventListener("resize", adjustPast);
})();

/* ---- apply form -> structured email draft for recruitment ---- */
(function () {
	var form = document.getElementById("applyForm");
	if (!form) return;
	var MAX_MSG_CHARS = 1200;
	var messageField = document.getElementById("applyMessage");
	var nameField = document.getElementById("applyName");
	var contactField = document.getElementById("applyContact");
	var subjectField = document.getElementById("applySubject");
	var counter = document.getElementById("applyCounter");
	var status = document.getElementById("applyStatus");
	var submitBtn = form.querySelector('button[type="submit"]');

	if (messageField) {
		messageField.setAttribute("maxlength", String(MAX_MSG_CHARS));
	}

	function updateCounter() {
		if (!messageField || !counter) return;
		var len = messageField.value.length;
		counter.textContent = len + " / " + MAX_MSG_CHARS;
	}

	if (messageField) {
		messageField.addEventListener("input", updateCounter);
	}
	updateCounter();

	function setStatus(text, kind) {
		if (!status) return;
		status.textContent = text;
		status.className = "apply-status " + (kind || "");
		status.hidden = !text;
	}

	form.addEventListener("submit", function (e) {
		e.preventDefault();
		var name = (nameField && nameField.value ? nameField.value : "").trim();
		var contact = (contactField && contactField.value ? contactField.value : "").trim();
		var message = (messageField && messageField.value ? messageField.value : "").trim();

		if (message.length > MAX_MSG_CHARS) {
			message = message.slice(0, MAX_MSG_CHARS);
			if (messageField) messageField.value = message;
			updateCounter();
		}

		if (!name || !contact || !message) {
			if (typeof form.reportValidity === "function") form.reportValidity();
			setStatus("Please complete all required fields.", "err");
			return;
		}

		if (subjectField) {
			subjectField.value = "[Ravenguard Join] " + name;
		}

		setStatus("Sending...", "");
		if (submitBtn) submitBtn.disabled = true;

		var endpoint = form.getAttribute("action");
		var payload = new FormData(form);
		fetch(endpoint, {
			method: "POST",
			body: payload,
			headers: { Accept: "application/json" },
		})
			.then(function (res) {
				if (!res.ok) throw new Error("submit_failed");
				form.reset();
				updateCounter();
				setStatus("Got it! We'll send you a guild invite soon.", "ok");
			})
			.catch(function () {
				setStatus("Could not send right now. Please try again in a moment.", "err");
			})
			.finally(function () {
				if (submitBtn) submitBtn.disabled = false;
			});
	});
})();

/* ---- click-to-zoom lightbox for the kill shots ---- */
(function () {
	var lb = document.createElement("div");
	lb.className = "lightbox";
	lb.innerHTML =
		'<button class="lb-close" aria-label="Close">&times;</button><div class="lb-stage"><img alt=""></div><div class="lb-hint">Click image to zoom \u00B7 scroll to zoom more \u00B7 Esc to close</div>';
	document.body.appendChild(lb);
	var img = lb.querySelector("img"),
		stage = lb.querySelector(".lb-stage"),
		closeBtn = lb.querySelector(".lb-close");
	var scale = 1,
		DEF = 2.4;
	function clamp(v, a, b) {
		return Math.max(a, Math.min(b, v));
	}
	function apply() {
		img.style.transform = "scale(" + scale + ")";
		img.classList.toggle("zoomed", scale > 1.02);
	}
	function setOrigin(e) {
		var r = img.getBoundingClientRect(),
			p = e.touches ? e.touches[0] : e;
		img.style.transformOrigin =
			clamp(((p.clientX - r.left) / r.width) * 100, 0, 100) +
			"% " +
			clamp(((p.clientY - r.top) / r.height) * 100, 0, 100) +
			"%";
	}
	function open(src, alt) {
		img.src = src;
		img.alt = alt || "";
		scale = 1;
		img.style.transformOrigin = "center center";
		apply();
		lb.classList.add("open");
		document.body.style.overflow = "hidden";
	}
	function close() {
		lb.classList.remove("open");
		document.body.style.overflow = "";
		scale = 1;
		apply();
	}
	img.addEventListener("click", function (e) {
		e.stopPropagation();
		if (scale > 1.02) {
			scale = 1;
		} else {
			scale = DEF;
			setOrigin(e);
		}
		apply();
	});
	img.addEventListener("mousemove", function (e) {
		if (scale > 1.02) setOrigin(e);
	});
	img.addEventListener(
		"touchmove",
		function (e) {
			if (scale > 1.02) {
				e.preventDefault();
				setOrigin(e);
			}
		},
		{ passive: false },
	);
	img.addEventListener(
		"wheel",
		function (e) {
			e.preventDefault();
			if (scale <= 1.02) setOrigin(e);
			scale = clamp(scale + (e.deltaY < 0 ? 0.35 : -0.35), 1, 5);
			apply();
		},
		{ passive: false },
	);
	closeBtn.addEventListener("click", close);
	lb.addEventListener("click", function (e) {
		if (e.target === lb || e.target === stage) close();
	});
	document.addEventListener("keydown", function (e) {
		if (e.key === "Escape" || e.keyCode === 27) close();
	});
	document.addEventListener("click", function (e) {
		var t = e.target;
		if (t.tagName === "IMG" && (t.closest(".killshot") || t.classList.contains("t-shot"))) {
			open(t.getAttribute("src"), t.getAttribute("alt"));
		}
	});
})();
