/* Le rapport de Bob — navigation, recherche, filtres de la ligne du temps. */
(function () {
  "use strict";

  function pret(fn) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn);
    else fn();
  }

  pret(function () {
    var btn = document.querySelector(".back-top");
    if (btn) {
      var maj = function () {
        if (window.scrollY > 400) btn.removeAttribute("hidden");
        else btn.setAttribute("hidden", "");
      };
      maj();
      window.addEventListener("scroll", maj, { passive: true });
      btn.addEventListener("click", function () {
        window.scrollTo({ top: 0, behavior: "smooth" });
        var skip = document.querySelector(".skip-link, .site-brand");
        if (skip) skip.focus();
      });
    }

    var current = document.querySelector(".vol-tl-scroll a[aria-current='page'], .vol-tl-scroll a.is-current");
    if (current && current.scrollIntoView) {
      current.scrollIntoView({ inline: "center", block: "nearest", behavior: "auto" });
    }

    if (document.body.classList.contains("page-timeline")) initTimeline();
  });

  var LIBELLES = {
    "faits-divers": "Faits divers",
    "culture": "Culture",
    "science-ia": "Science et IA",
    "independance": "L’indépendance",
    "retour": "Retour en arrière"
  };

  function initTimeline() {
    var cont = document.getElementById("axe-articles");
    if (!cont) return;
    var etat = { section: "tous", q: "", epoque: "", debut: "", fin: "", auteur: "", entite: "", orientation: "", langue: "" };
    var params = new URLSearchParams(window.location.search);
    if (params.get("section") && LIBELLES[params.get("section")]) etat.section = params.get("section");
    if (params.get("q")) etat.q = params.get("q");
    if (params.get("epoque")) etat.epoque = params.get("epoque");
    if (params.get("debut")) etat.debut = params.get("debut");
    if (params.get("fin")) etat.fin = params.get("fin");
    if (params.get("auteur")) etat.auteur = params.get("auteur");
    if (params.get("entite")) etat.entite = params.get("entite");
    if (params.get("orientation")) etat.orientation = params.get("orientation");
    if (params.get("langue") === "fr" || params.get("langue") === "en") etat.langue = params.get("langue");
    var champ = document.querySelector(".site-search input, #q-site, #recherche-articles");
    if (champ && etat.q) champ.value = etat.q;

    var donnees = [];
    var embarque = document.getElementById("articles-data");
    if (embarque && embarque.textContent.trim()) {
      try { donnees = JSON.parse(embarque.textContent).articles || JSON.parse(embarque.textContent); }
      catch (e) { donnees = []; }
    }
    var aller = function (arts) {
      donnees = arts;
      remplirListes(arts, etat);
      syncForm(etat);
      rendre(cont, donnees, etat, champ);
    };
    if (donnees.length) aller(donnees);
    else {
      var racine = document.body.getAttribute("data-root") || ".";
      fetch((racine.replace(/\/?$/, "/")) + "articles.json")
        .then(function (r) { return r.json(); })
        .then(function (j) { aller(j.articles || j); })
        .catch(function () {
          cont.innerHTML = "<p class='vide'>Impossible de charger les articles pour le moment.</p>";
        });
    }

    document.querySelectorAll(".filtres [data-section]").forEach(function (b) {
      b.addEventListener("click", function () {
        etat.section = b.getAttribute("data-section") || "tous";
        syncForm(etat);
        rendre(cont, donnees, etat, champ);
      });
    });
    document.querySelectorAll(".raccourcis [data-epoque]").forEach(function (b) {
      b.addEventListener("click", function () {
        var v = b.getAttribute("data-epoque") || "";
        etat.epoque = (etat.epoque === v) ? "" : v;
        etat.debut = "";
        etat.fin = "";
        syncForm(etat);
        rendre(cont, donnees, etat, champ);
      });
    });
    var d1 = document.getElementById("filtre-debut");
    var d2 = document.getElementById("filtre-fin");
    function datesChangees() {
      etat.debut = (d1 && d1.value) || "";
      etat.fin = (d2 && d2.value) || "";
      if (etat.debut || etat.fin) etat.epoque = "";
      syncForm(etat);
      rendre(cont, donnees, etat, champ);
    }
    if (d1) d1.addEventListener("change", datesChangees);
    if (d2) d2.addEventListener("change", datesChangees);
    ["filtre-auteur", "filtre-entite", "filtre-orientation", "filtre-langue"].forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      el.addEventListener("change", function () {
        if (id === "filtre-auteur") etat.auteur = el.value;
        if (id === "filtre-entite") etat.entite = el.value;
        if (id === "filtre-orientation") etat.orientation = el.value;
        if (id === "filtre-langue") etat.langue = el.value;
        rendre(cont, donnees, etat, champ);
      });
    });
    var reset = document.getElementById("reset-filtres");
    if (reset) reset.addEventListener("click", function () {
      etat = { section: "tous", q: etat.q, epoque: "", debut: "", fin: "", auteur: "", entite: "", orientation: "", langue: "" };
      syncForm(etat);
      rendre(cont, donnees, etat, champ);
    });
    if (champ) {
      var t;
      champ.addEventListener("input", function () {
        clearTimeout(t);
        t = setTimeout(function () {
          etat.q = champ.value || "";
          rendre(cont, donnees, etat, champ);
        }, 120);
      });
    }
  }

  function uniqueTries(arts, cle) {
    var vus = {};
    arts.forEach(function (a) {
      var v = (a[cle] || "Non indiqué").trim();
      if (v) vus[v] = true;
    });
    return Object.keys(vus).sort(function (a, b) {
      var ax = (a === "Non indiqué" || a === "Non précisée") ? 1 : 0;
      var bx = (b === "Non indiqué" || b === "Non précisée") ? 1 : 0;
      if (ax !== bx) return ax - bx;
      return a.localeCompare(b, "fr");
    });
  }

  function remplirListes(arts, etat) {
    function fill(id, vals, current) {
      var sel = document.getElementById(id);
      if (!sel) return;
      var first = sel.querySelector("option[value='']");
      sel.innerHTML = "";
      if (first) sel.appendChild(first);
      else {
        var o = document.createElement("option");
        o.value = "";
        o.textContent = "Toutes";
        sel.appendChild(o);
      }
      vals.forEach(function (v) {
        var o = document.createElement("option");
        o.value = v;
        o.textContent = v;
        sel.appendChild(o);
      });
      sel.value = current || "";
    }
    remplirListes._done = true;
    fill("filtre-auteur", uniqueTries(arts, "auteur"), etat.auteur);
    fill("filtre-entite", uniqueTries(arts, "entite"), etat.entite);
    fill("filtre-orientation", uniqueTries(arts, "orientation"), etat.orientation);
  }

  function syncForm(etat) {
    document.querySelectorAll(".filtres [data-section]").forEach(function (b) {
      b.setAttribute("aria-pressed", (b.getAttribute("data-section") || "tous") === etat.section ? "true" : "false");
    });
    document.querySelectorAll(".raccourcis [data-epoque]").forEach(function (b) {
      b.setAttribute("aria-pressed", (b.getAttribute("data-epoque") || "") === etat.epoque ? "true" : "false");
    });
    var d1 = document.getElementById("filtre-debut");
    var d2 = document.getElementById("filtre-fin");
    if (d1) d1.value = etat.debut || "";
    if (d2) d2.value = etat.fin || "";
    var a = document.getElementById("filtre-auteur");
    var e = document.getElementById("filtre-entite");
    var o = document.getElementById("filtre-orientation");
    if (a) a.value = etat.auteur || "";
    if (e) e.value = etat.entite || "";
    if (o) o.value = etat.orientation || "";
    var lg = document.getElementById("filtre-langue");
    if (lg) lg.value = etat.langue || "";
  }

  function normaliser(s) {
    return (s || "").toString().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }

  function dansPlage(a, debut, fin) {
    if (!debut && !fin) return true;
    var iso = a.date_iso || "";
    var jour = "";
    if (iso && /^\d{4}-\d{2}-\d{2}/.test(iso)) jour = iso.slice(0, 10);
    else if (iso && /^\d{4}$/.test(iso)) jour = iso + "-01-01";
    else if (typeof a.sort_year === "number" && a.sort_year >= 1 && a.sort_year <= 9999) {
      var y = Math.floor(a.sort_year);
      jour = y + "-01-01";
    } else {
      return false;
    }
    if (debut && jour < debut) return false;
    if (fin && jour > fin) return false;
    return true;
  }

  function filtrer(arts, etat) {
    var q = normaliser(etat.q).trim();
    return arts.filter(function (a) {
      if (etat.section !== "tous" && a.section !== etat.section) return false;
      if (etat.epoque && a.epoque_id !== etat.epoque) return false;
      if (!dansPlage(a, etat.debut, etat.fin)) return false;
      if (etat.auteur && (a.auteur || "Non indiqué") !== etat.auteur) return false;
      if (etat.entite && (a.entite || "Non indiqué") !== etat.entite) return false;
      if (etat.orientation && (a.orientation || "Non précisée") !== etat.orientation) return false;
      if (etat.langue === "fr" && a.langue === "en") return false;
      if (etat.langue === "en" && a.langue !== "en" && !a.url_en) return false;
      if (!q) return true;
      var tas = [a.titre, a.resume, a.source, a.date_affichee, a.section_libelle, a.vol_label, a.auteur, a.entite].join(" ");
      return normaliser(tas).indexOf(q) !== -1;
    });
  }

  function rendre(cont, arts, etat, champ) {
    if (!arts || !arts.length) return;
    var liste = filtrer(arts, etat).slice().sort(function (a, b) {
      if (a.sort_year !== b.sort_year) return a.sort_year - b.sort_year;
      return (a.date_iso || "").localeCompare(b.date_iso || "");
    });
    var compte = document.querySelector(".timeline-outils .compte");
    if (compte) {
      compte.textContent = liste.length + " article" + (liste.length > 1 ? "s" : "") + " affiché" + (liste.length > 1 ? "s" : "") + " sur " + arts.length + ".";
    }
    var resume = document.getElementById("resume-filtres");
    if (resume) resume.textContent = liste.length + " résultat" + (liste.length > 1 ? "s" : "");
    if (!liste.length) {
      cont.innerHTML = "<p class='vide'>Aucun article ne correspond à ces filtres. Essayez d’élargir la plage ou de réinitialiser.</p>";
      return;
    }
    var eras = {}, ordre = [];
    liste.forEach(function (a) {
      var id = a.epoque_id || "autre";
      if (!eras[id]) { eras[id] = { titre: a.epoque || "Autres", items: [] }; ordre.push(id); }
      eras[id].items.push(a);
    });
    var html = "";
    ordre.forEach(function (id) {
      var e = eras[id];
      html += "<section class='ere' aria-labelledby='ere-" + id + "'>";
      html += "<h2 id='ere-" + id + "'>" + echap(e.titre) + "</h2><ol>";
      e.items.forEach(function (a) { html += itemHTML(a); });
      html += "</ol></section>";
    });
    cont.innerHTML = html;
  }

  function itemHTML(a) {
    var orig = "";
    if (a.date_origine === "volume") {
      orig = ' · <span class="origine">date de parution du volume (aucune date d’événement indiquée)</span>';
    }
    var src = "";
    if (a.source_url) {
      var lab = "Source" + (a.source ? " : " + echap(a.source) : "");
      src = '<a href="' + echap(a.source_url) + '" target="_blank" rel="noopener noreferrer">' + lab + "</a>";
    }
    var qui = echap(a.auteur || "Non indiqué");
    var ent = echap(a.entite || "Non indiqué");
    var ori = "";
    if (a.orientation && a.orientation !== "Non précisée") {
      ori = " · orientation : " + echap(a.orientation);
    }
    var langInd = "";
    if (a.langue === "en") {
      langInd = " · <span class='langue-art' lang='en'>English</span>";
    } else if (a.url_en) {
      langInd = " · <span class='langue-art' lang='fr'>Français</span> · <a class='langue-art' href='" + echap(a.url_en) + "' lang='en' hreflang='en'>English</a>";
    }
    return (
      "<li><time class='quand' datetime='" + echap(a.date_iso || "") + "'>" + echap(a.date_affichee) + "</time>" +
      "<a class='titre-art' href='" + echap(a.url) + "'>" + echap(a.titre) + "</a>" +
      "<span class='meta-art'>" + echap(a.section_libelle) + " · " + echap(a.vol_label) + orig + langInd + "</span>" +
      "<span class='meta-art'>Auteur : " + qui + " · Publié par : " + ent + ori + "</span>" +
      "<span class='liens-art'><a href='" + echap(a.url) + "'>Lire dans l’édition</a>" + src + "</span></li>"
    );
  }

  function echap(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
})();
