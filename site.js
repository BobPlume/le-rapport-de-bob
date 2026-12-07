/* Le rapport de Bob — navigation, recherche, bouton haut de page. */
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

    var current = document.querySelector(".vol-tl a[aria-current='page'], .vol-tl a.is-current");
    if (current && current.scrollIntoView) {
      current.scrollIntoView({ inline: "center", block: "nearest", behavior: "auto" });
    }

    var racine = document.body.getAttribute("data-root") || ".";
    var form = document.querySelector(".site-search");
    if (form) {
      form.addEventListener("submit", function () {
        /* action déjà pointée vers timeline.html */
      });
    }

    if (document.body.classList.contains("page-timeline")) initTimeline(racine);
  });

  var LIBELLES = {
    "faits-divers": "Faits divers",
    "culture": "Culture",
    "science-ia": "Science et IA",
    "independance": "L’indépendance",
    "retour": "Retour en arrière"
  };
  var ORDRE_SECTIONS = ["faits-divers", "culture", "science-ia", "independance", "retour"];

  function initTimeline(racine) {
    var cont = document.getElementById("axe-articles");
    if (!cont) return;
    var etat = { section: "tous", q: "" };
    var params = new URLSearchParams(window.location.search);
    if (params.get("section") && LIBELLES[params.get("section")]) etat.section = params.get("section");
    if (params.get("q")) etat.q = params.get("q");
    var champ = document.querySelector(".site-search input, #recherche-articles");
    if (champ && etat.q) champ.value = etat.q;

    var donnees = [];
    var embarque = document.getElementById("articles-data");
    if (embarque && embarque.textContent.trim()) {
      try { donnees = JSON.parse(embarque.textContent).articles || JSON.parse(embarque.textContent); }
      catch (e) { donnees = []; }
    }
    var aller = function (arts) {
      donnees = arts;
      rendre(cont, donnees, etat, champ);
    };
    if (donnees.length) aller(donnees);
    else {
      fetch((racine.replace(/\/?$/, "/")) + "articles.json")
        .then(function (r) { return r.json(); })
        .then(function (j) { aller(j.articles || j); })
        .catch(function () {
          cont.innerHTML = "<p class='vide'>Impossible de charger les articles pour le moment.</p>";
        });
    }

    document.querySelectorAll(".filtres button").forEach(function (b) {
      b.addEventListener("click", function () {
        etat.section = b.getAttribute("data-section") || "tous";
        document.querySelectorAll(".filtres button").forEach(function (x) {
          x.setAttribute("aria-pressed", x === b ? "true" : "false");
        });
        rendre(cont, donnees, etat, champ);
      });
    });
    document.querySelectorAll(".filtres button").forEach(function (b) {
      b.setAttribute("aria-pressed", (b.getAttribute("data-section") || "tous") === etat.section ? "true" : "false");
    });
    if (champ) {
      var t;
      var appliquer = function () {
        etat.q = champ.value || "";
        rendre(cont, donnees, etat, champ);
      };
      champ.addEventListener("input", function () {
        clearTimeout(t);
        t = setTimeout(appliquer, 120);
      });
    }
  }

  function normaliser(s) {
    return (s || "").toString().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }

  function filtrer(arts, etat) {
    var q = normaliser(etat.q).trim();
    return arts.filter(function (a) {
      if (etat.section !== "tous" && a.section !== etat.section) return false;
      if (!q) return true;
      var tas = [a.titre, a.resume, a.source, a.date_affichee, a.section_libelle, a.vol_label].join(" ");
      return normaliser(tas).indexOf(q) !== -1;
    });
  }

  function rendre(cont, arts, etat, champ) {
    if (!arts || !arts.length) return;
    var liste = filtrer(arts, etat).slice().sort(function (a, b) {
      var ay = a.sort_year, by = b.sort_year;
      if (ay !== by) return ay - by;
      return (a.date_iso || "").localeCompare(b.date_iso || "");
    });
    var compte = document.querySelector(".timeline-outils .compte");
    if (compte) {
      var lab = etat.section === "tous" ? "" : " dans « " + (LIBELLES[etat.section] || etat.section) + " »";
      compte.textContent = liste.length + " article" + (liste.length > 1 ? "s" : "") + lab + (etat.q ? " pour « " + etat.q + " »" : "") + ".";
    }
    if (!liste.length) {
      cont.innerHTML = "<p class='vide'>Aucun article ne correspond à ce filtre ou à cette recherche.</p>";
      return;
    }
    var eras = {};
    var ordre = [];
    liste.forEach(function (a) {
      var id = a.epoque_id || "autre";
      if (!eras[id]) {
        eras[id] = { titre: a.epoque || "Autres", items: [] };
        ordre.push(id);
      }
      eras[id].items.push(a);
    });
    var html = "";
    ordre.forEach(function (id) {
      var e = eras[id];
      html += "<section class='ere' aria-labelledby='ere-" + id + "'>";
      html += "<h2 id='ere-" + id + "'>" + echap(e.titre) + "</h2><ol>";
      e.items.forEach(function (a) {
        html += "<li>";
        html += "<time class='quand' datetime='" + echap(a.date_iso || "") + "'>" + echap(a.date_affichee) + "</time>";
        html += "<a class='titre-art' href='" + echap(a.url) + "'>" + echap(a.titre) + "</a>";
        html += "<span class='meta-art'>" + echap(a.section_libelle) + " · " + echap(a.vol_label);
        if (a.date_origine === "volume") {
          html += " · <span class='origine'>date de parution du volume (aucune date d’événement indiquée)</span>";
        }
        html += "</span>";
        html += "<span class='liens-art'>";
        html += "<a href='" + echap(a.url) + "'>Lire dans l’édition</a>";
        if (a.source_url) {
          html += "<a href='" + echap(a.source_url) + "' target='_blank' rel='noopener noreferrer'>Source" + (a.source ? " : " + echap(a.source) : "") + "</a>";
        }
        html += "</span></li>";
      });
      html += "</ol></section>";
    });
    cont.innerHTML = html;
  }

  function echap(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
})();
