/* ============================================================
   TAF — Travail à Faire · by Majin
   Stockage local, aucune dépendance externe.
   ============================================================ */
(function () {
"use strict";

/* ---------- Constantes ---------- */
const STORE_KEY = "pic-majin:v1";   // inchangé : renommer la clé effacerait vos données
const APP_TITLE = "TAF - TRAVAIL À FAIRE";

const DEFAULT_COLUMNS = [
  { key:"date",          label:"Date",             type:"date", visible:true },
  { key:"sujet",         label:"Sujet",            type:"text", visible:true },
  { key:"collaboration", label:"Collaboration",    type:"text", visible:true },
  { key:"objectif",      label:"Objectif",         type:"text", visible:true },
  { key:"echeance",      label:"Date d'échéance",  type:"date", visible:true },
  { key:"statut",        label:"Statut",           type:"statut", visible:true },
  { key:"action",        label:"Action",           type:"long", visible:true },
  { key:"commentaire",   label:"Commentaire",      type:"long", visible:true },
  { key:"score",         label:"Difficulté",       type:"score", visible:true },
  { key:"rex",           label:"REX",              type:"long", visible:true }
];

/* Ordre d'affichage et de tri des statuts */
const STATUT_ORDER = ["en-cours", "en-attente", "bloquee", "deleguee"];

const COL_WIDTH = { date:7, sujet:12, collaboration:10, objectif:10,
                    echeance:9, action:15, commentaire:17, rex:15 };

const DEFAULT_SETTINGS = {
  reminders:true, lead:1, sound:true, rexRapide:true, dense:false, intro:true, introSon:true,
  sortKey:"echeance", sortDir:"asc",
  bilanVendredi:true,    // du vendredi au dimanche : proposer le bilan de la semaine
  bilanRappele:"",       // lundi de la dernière semaine rappelée
  bilanMasque:"",        // lundi de la semaine masquée
  anneeRappelee:"",      // dernière année dont le bilan a été rappelé, en janvier
  anneeMasquee:"",       // année dont la carte de bilan est masquée
  rappelSauv:true,       // sans synchronisation : proposer un export quand le dernier date de plus de 30 jours
  sauvegardeLe:"",       // dernier export JSON complet, sur cet appareil
  sauvRappelLe:"",       // dernier jour où l'export a été proposé
  matin:true,            // première ouverture du jour : vue « Aujourd'hui »
  matinVu:"",            // dernier jour où la vue du matin a été proposée
  vueAvant:null,         // vue à retrouver après celle du matin
  favoris:[],            // filtres favoris : [{q, collab, ech, tag, statut}]
  favorisLe:"",          // date du dernier changement, pour la synchronisation
  vue:"liste",           // jour | liste | calendrier | frise
  friseZoom:"mois",      // semaine | mois | trimestre
  calArchives:false,     // calendrier : afficher les tâches archivées
  friseArchives:false,   // frise : afficher les tâches archivées
  friseCharge:true,      // frise : ligne de charge (tâches ouvertes par semaine)
  feries:true,           // jours fériés au calendrier et sur la frise
  alsace:false,          // Alsace-Moselle : Vendredi saint et 26 décembre en plus
  conges:[],             // [{ id, du, au, nom }]
  congesLe:"",           // date du dernier changement des trois réglages ci-dessus, pour la synchronisation
  couleursLe:"",         // date du choix, pour la synchronisation
  couleurs:"orange",     // orange | jaune | rouge | vert — toujours avec le noir
  cfgSection:"apparence", // section des réglages ouverte en dernier
  theme:"auto",          // auto | clair | sombre
  ficheDetails:false,    // nouvelle tâche : détails dépliés
  closedGroups:{}        // groupes de statut repliés dans la liste
};

/* Valeurs par défaut d'une tâche — utilisées à la création et à la migration */
function taskDefaults() {
  return {
    statut:"en-cours",   // en-cours | en-attente | bloquee | deleguee
    tags:[],             // ["formation","déploiement",…]
    score:null,          // 1-5 étoiles, posé à l'archivage
    recurrence:null,     // null | { freq:"semaine"|"mois"|"trimestre", count:0, jour:31 } — jour : quantième visé
    linkedTo:[],         // [id, id, …]
    jalons:[],           // [{id,titre,date,fait}] — dates clés affichées sur la frise
    etapes:[],           // [{id,titre,fait}] — étapes à cocher, dans l'ordre
    comments:[],         // [{id,texte,at,updatedAt}] — stocké localement, sync par D1
    reports:0,           // nombre de fois où l'échéance a été repoussée
    shareToken:null      // token de partage lecture seule
  };
}

/* Statuts disponibles */
const STATUTS = {
  "en-cours":   { label:"En cours",   pluriel:"En cours",   color:"var(--brand)",    railCls:"st-encours" },
  "en-attente": { label:"En attente", pluriel:"En attente", color:"var(--signal)",    railCls:"st-attente" },
  "bloquee":    { label:"Bloquée",    pluriel:"Bloquées",   color:"var(--st-bloquee)",  railCls:"st-bloquee" },
  "deleguee":   { label:"Déléguée",   pluriel:"Déléguées",  color:"var(--st-deleguee)", railCls:"st-deleguee"}
};

const DEFAULT_SYNC = { enabled:false, space:"", lastAt:null, pushEndpoint:null };
const API = "/api";
const TOMBSTONE_DAYS = 120;

/* Déclaré avant le chargement : migrateSettings() s'exécute pendant load(). */
let migrated = false;

/* ---------- Utilitaires ---------- */
const $  = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const uid = () => "t" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

function todayISO(d) {
  const x = d ? new Date(d) : new Date();
  return new Date(x.getTime() - x.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
}
/* Les horodatages sont gardés en temps universel, mais s'affichent à l'heure de l'appareil */
function heureLocale(ts) {
  const d = new Date(ts);
  return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
}
function frDate(iso) {
  if (!iso) return "";
  const p = String(iso).split("-");
  return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : iso;
}
function daysUntil(iso) {
  if (!iso) return null;
  const a = new Date(todayISO() + "T00:00:00");
  const b = new Date(iso + "T00:00:00");
  return Math.round((b - a) / 864e5);
}
function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, c =>
    ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
}
/* Jour de clôture, à l'heure de l'appareil */
const jourClos = t => t.archivedAt && !isNaN(new Date(t.archivedAt)) ? todayISO(t.archivedAt) : "";
const MONTHS = ["janv","févr","mars","avr","mai","juin","juil","août","sept","oct","nov","déc"];
const MOIS = ["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"];
const JOURS = ["lun.","mar.","mer.","jeu.","ven.","sam.","dim."];

/* ---------- Affichage : initiales, couleurs de tags, échéance relative ---------- */
function initials(name) {
  const w = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!w.length) return "";
  return (w.length === 1 ? w[0].slice(0, 2) : w[0][0] + w[1][0]).toUpperCase();
}
/* Collaborations déjà saisies : une seule graphie par nom, la plus employée, les plus fréquentes d'abord */
function collaborationsConnues(sauf) {
  const noms = new Map();
  live().forEach(t => {
    const v = (t.collaboration || "").trim();
    if (!v || t.id === sauf) return;
    const g = noms.get(sansAccent(v)) || new Map();
    g.set(v, (g.get(v) || 0) + 1);
    noms.set(sansAccent(v), g);
  });
  return [...noms].map(([cle, g]) => {
    const l = [...g].sort((a, b) => b[1] - a[1]);
    return { cle, nom:l[0][0], n:l.reduce((s, x) => s + x[1], 0) };
  }).sort((a, b) => b.n - a.n || a.nom.localeCompare(b.nom, "fr"));
}
/* Un même nom écrit autrement : accents, majuscules, espaces, ponctuation ou ordre des mots */
const cleNom = v => motsDe(sansAccent(v).replace(/[^\p{L}\p{N}]+/gu, " ")).sort().join(" ");
/* Pour les tags, le pluriel compte aussi comme une variante */
const cleTag = v => cleNom(v).split(" ").map(m => m.length > 3 ? m.replace(/[sx]$/, "") : m).sort().join(" ");
const DOUBLONS = {
  collab:{ box:"#doublons", mot:"nom", cle:cleNom, filtres:["collab", "collabArch"],
    lire:t => (t.collaboration || "").trim() ? [t.collaboration] : [], champ:"collaboration",
    poser:(t, de, vers) => { t.collaboration = vers; } },
  tags:{ box:"#doublons-tags", mot:"tag", cle:cleTag, filtres:["tag", "tagArch"],
    lire:t => t.tags || [], champ:"tags",
    poser:(t, de, vers) => { t.tags = [...new Set(t.tags.map(x => de.includes(x) ? vers : x))]; } }
};
function valeursEmployees(d) {
  const n = new Map();
  live().forEach(t => d.lire(t).forEach(v => n.set(v, (n.get(v) || 0) + 1)));
  return [...n].map(([nom, nb]) => ({ nom, nb })).sort((a, b) => b.nb - a.nb || a.nom.localeCompare(b.nom, "fr"));
}
function chercherDoublons(d) {
  const g = new Map();
  valeursEmployees(d).forEach(x => { const k = d.cle(x.nom); if (k) g.set(k, (g.get(k) || []).concat(x)); });
  return [...g.values()].filter(l => l.length > 1);
}
/* lots : [{ de:[noms], vers }] — actives et archives, avec annulation */
function reunir(d, lots) {
  const faits = new Map();
  lots.forEach(({ de, vers }) => live().forEach(t => {
    if (!d.lire(t).some(v => v !== vers && de.includes(v))) return;
    if (!faits.has(t.id)) faits.set(t.id, { avant:t[d.champ] });
    d.poser(t, de, vers); touch(t);
    faits.get(t.id).apres = JSON.stringify(t[d.champ]);
  }));
  const n = faits.size;
  if (!n) return;
  const suite = () => { save(); queueSync(); renderAll(); renderDoublons(); };
  const filtre = d.filtres.map(k => filters[k]), favoris = data.settings.favoris;
  const renomme = (f, k) => { const l = lots.find(x => x.de.includes(f[k])); return l ? { ...f, [k]:l.vers } : f; };
  if (favoris.some(f => d.filtres.some(k => renomme(f, k) !== f))) poserFavoris(favoris.map(f => d.filtres.reduce(renomme, f)));
  lots.forEach(({ de, vers }) => d.filtres.forEach(k => { if (de.includes(filters[k])) filters[k] = vers; }));
  suite();
  toast(`${P.s(n, "tâche")} ${n > 1 ? "modifiées" : "modifiée"}${lots.length === 1 ? ` : « ${lots[0].vers} »` : ""}.`, "ok", "Annuler", () => {
    faits.forEach((f, id) => {
      const t = data.tasks.find(x => x.id === id);
      if (t && JSON.stringify(t[d.champ]) === f.apres) { t[d.champ] = f.avant; touch(t); }
    });
    d.filtres.forEach((k, i) => { filters[k] = filtre[i]; });
    if (data.settings.favoris !== favoris) poserFavoris(favoris);
    suite();
  });
}
function renderDoublons() { Object.values(DOUBLONS).forEach(blocDoublons); majEtatsCfg(); }
function blocDoublons(d) {
  const box = $(d.box), Mot = d.mot.replace(/^./, c => c.toUpperCase());
  box.textContent = "";
  const noms = valeursEmployees(d), groupes = chercherDoublons(d);
  const choixNom = (liste, label) => {
    const s = el("select", { "aria-label":label });
    liste.forEach(x => s.appendChild(el("option", { value:x.nom }, `${x.nom} (${x.nb})`)));
    return s;
  };
  const lots = groupes.map(l => {
    const li = el("div", { class:"dbl" });
    li.appendChild(el("p", {}, l.map(x => `« ${x.nom} »`).join(", ")));
    const s = choixNom(l, Mot + " à garder"), b = el("button", { type:"button", class:"ghost-btn" }, "Réunir");
    const lot = () => ({ de:l.map(x => x.nom), vers:s.value });
    b.addEventListener("click", () => reunir(d, [lot()]));
    const act = el("div", { class:"dbl-act" });
    act.append(s, b); li.appendChild(act); box.appendChild(li);
    return lot;
  });
  if (!lots.length) box.appendChild(el("p", { class:"cfg-note" }, `Aucun ${d.mot} en double.`));
  if (lots.length > 1) {
    const b = el("button", { type:"button", class:"primary-btn" }, "Tout réunir");
    b.addEventListener("click", () => reunir(d, lots.map(f => f())));
    box.appendChild(b);
  }
  if (noms.length > 1) {
    const det = el("details", { class:"dbl-main" }), act = el("div", { class:"dbl-act" });
    det.appendChild(el("summary", {}, `Remplacer un ${d.mot} par un autre`));
    const de = choixNom(noms, Mot + " à remplacer"), vers = choixNom(noms, "Nouveau " + d.mot);
    vers.selectedIndex = 0; de.selectedIndex = 1;
    const b = el("button", { type:"button", class:"ghost-btn" }, "Remplacer");
    const maj = () => { b.disabled = de.value === vers.value; };
    de.addEventListener("change", maj); vers.addEventListener("change", maj);
    b.addEventListener("click", () => reunir(d, [{ de:[de.value], vers:vers.value }]));
    act.append(de, el("span", {}, "par"), vers, b); det.appendChild(act); box.appendChild(det);
  }
}
function proposerCollaborations(input, id) {
  const dl = el("datalist", { id:"collabs-" + input.id });
  collaborationsConnues(id).forEach(c => dl.appendChild(el("option", { value:c.nom })));
  input.setAttribute("list", dl.id);
  input.setAttribute("autocomplete", "off");
  return dl;
}
/* Une couleur stable par tag, tirée de la palette secondaire Orange */
function tagCls(tag) {
  let h = 0;
  for (const ch of String(tag).toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return "tag-chip tag-c" + (h % 6);
}
function relOf(iso) {
  const d = daysUntil(iso);
  if (d === null) return null;
  if (d < 0)  return { k:"late",  cls:"rel rel-late",  label: (-d) + " j de retard" };
  if (d === 0) return { k:"today", cls:"rel rel-today", label:"aujourd'hui" };
  if (d <= 7) return { k:"soon",  cls:"rel rel-soon",  label:"dans " + d + " j" };
  return { k:"later", cls:"rel rel-later", label:"dans " + d + " j" };
}
const railOf = t => "r-" + ((relOf(t.echeance) || {}).k || "none");
const ICO = {
  comment:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/></svg>',
  chevron:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
  x:'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  moon:'<svg class="svg-ico" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
  sun:'<svg class="svg-ico" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'
};
function svgSpan(cls, svg, label) {
  const s = el("span", label ? { class:cls, role:"img", "aria-label":label, title:label } : { class:cls });
  s.innerHTML = svg;
  return s;
}

/* ---------- Pièces jointes (liens internet, captures d'écran) ----------
   Module dans js/ : il range les images dans IndexedDB et, si la synchro
   est active et le bucket R2 relié, les envoie sur Cloudflare R2. */
const PJ = () => (window.TAF && window.TAF.piecesJointes) ? window.TAF : null;
const aDesPJ = t => !!((t.liens || []).length || (t.captures || []).length);
const aDuContenu = t => aDesPJ(t) || (t.jalons || []).length > 0 || (t.etapes || []).length > 0;
/* Jalons datés, du plus ancien au plus lointain */
const jalonsDe = t => (t.jalons || []).filter(j => j && j.date).slice().sort((a, b) => a.date.localeCompare(b.date));
/* Copie des jalons pour une nouvelle tâche : nouveaux identifiants, à refaire, décalés si besoin */
const copierJalons = (t, jours) => jalonsDe(t).map(j => ({ ...j, id: uid(), fait:false, notifiedFor:undefined, date: jours ? ajoutJours(j.date, jours) : j.date }));
/* Étapes à cocher : avancement, et copie remise à zéro */
const avancement = t => { const l = t.etapes || []; return l.length ? { n:l.filter(e => e.fait).length, sur:l.length } : null; };
/* Tâches nées d'un découpage : combien sont terminées. Celles de la v30 n'ont pas « issueDe » : on les reconnaît à leur sujet. */
function tachesIssues(t) {
  const liees = new Set(t.linkedTo || []);
  return liees.size ? live().filter(x => liees.has(x.id) &&
    (x.issueDe === t.id || (!x.issueDe && t.sujet && (x.linkedTo || [])[0] === t.id && String(x.sujet).endsWith(" · " + t.sujet)))) : [];
}
const avancementIssues = t => { const l = tachesIssues(t); return l.length ? { n:l.filter(x => x.archived).length, sur:l.length } : null; };
const texteIssues = a => `${P.s(a.n, "tâche liée")} sur ${a.sur} ${a.n > 1 ? "terminées" : "terminée"}`;
const copierEtapes = t => (t.etapes || []).map(e => ({ id: uid(), titre:e.titre, fait:false }));
/* Copie des liens avec de nouveaux identifiants (duplication, récurrence) */
const copierLiens = liens => (liens || []).map(l => ({ ...l, id: uid() }));

/* ---------- État ---------- */
let data = load();
let view = "taches";
let filters = { q:"", collab:"", ech:"", tag:"", statut:"", qArch:"", collabArch:"", tagArch:"", anneeArch:"", rexTodo:false };
let editing = null;          // fonction de validation de la cellule en cours
let lastUndo = null;         // { type, id, suite } — suite : tâche récurrente créée par l'archivage

function load() {
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(STORE_KEY) || "null"); } catch (e) { raw = null; }
  const d = raw && typeof raw === "object" ? raw : {};
  const cols = Array.isArray(d.columns) && d.columns.length ? d.columns : DEFAULT_COLUMNS;
  return {
    version: 1,
    columns: DEFAULT_COLUMNS.map(def => {
      const found = cols.find(c => c.key === def.key);
      return found ? { ...def, label: found.label || def.label, visible: found.visible !== false } : { ...def };
    }),
    tasks: Array.isArray(d.tasks) ? d.tasks : [],
    settings: migrateSettings({ ...DEFAULT_SETTINGS, ...(d.settings || {}) }),
    sync: { ...DEFAULT_SYNC, ...(d.sync || {}) },
    metaUpdatedAt: d.metaUpdatedAt || new Date(0).toISOString()
  };
}

/* Migration des tâches existantes vers le modèle v2 */
function migrateTasks() {
  let changed = false;
  const defs = taskDefaults();
  data.tasks.forEach(t => {
    Object.entries(defs).forEach(([k, v]) => {
      if (t[k] === undefined) { t[k] = Array.isArray(v) ? [] : v; changed = true; }
    });
  });
  if (changed) save();
}

/* Ancien réglage « ambiance sonore » : seul le marimba subsiste. */
function migrateSettings(s) {
  if (typeof s.introSound === "string") {
    s.introSon = s.introSound !== "aucun";
    delete s.introSound;
    migrated = true;
  }
  return s;
}

/* Les suppressions laissent une trace le temps que les autres appareils
   la reçoivent, puis disparaissent pour de bon. */
/* Une ligne créée puis laissée entièrement vide ne veut rien dire :
   on la retire au chargement suivant. */
function pruneEmptyTasks() {
  const keys = ["sujet", "collaboration", "objectif", "echeance", "action", "commentaire", "rex"];
  let n = 0;
  live().forEach(t => {
    if (keys.every(k => !String(t[k] || "").trim()) && !aDuContenu(t)) {
      t.deleted = true;
      t.deletedAt = new Date().toISOString();
      touch(t);
      n++;
    }
  });
  if (n) { save(); queueSync(); }
  return n;
}

function purgeTombstones() {
  const limit = Date.now() - TOMBSTONE_DAYS * 864e5;
  const before = data.tasks.length;
  const purgees = data.tasks.filter(t => t.deleted && new Date(t.deletedAt || 0).getTime() <= limit);
  data.tasks = data.tasks.filter(t => !t.deleted || new Date(t.deletedAt || 0).getTime() > limit);
  if (data.tasks.length !== before) save();
  /* Une tâche supprimée garde ses images tant que l'annulation reste possible
     sur un autre appareil ; elles partent avec la trace de suppression. */
  purgees.forEach(supprimerImages);
}
/* ---------- Ctrl+Z : historique des actions sur les tâches, notes et modèles ----------
   À chaque enregistrement, on compare avec l'état précédent : toute action est suivie, d'où qu'elle vienne.
   Annuler ne touche que les champs restés tels que l'action les a laissés. Rien n'est gardé au rechargement. */
const HORS_HISTORIQUE = ["updatedAt", "notifiedFor", "captures", "synchro"];   // une image effacée ne peut pas revenir
const estVide = v => v === undefined || v === null || v === "" || v === false || v === 0 || (Array.isArray(v) && !v.length);
const videDe = v => Array.isArray(v) ? [] : typeof v === "string" ? "" : typeof v === "boolean" ? false : null;
const photo = t => JSON.stringify(Object.fromEntries(Object.entries(t).filter(([, v]) => !estVide(v))), (k, v) => HORS_HISTORIQUE.includes(k) ? undefined : v);
let etatConnu = null, silence = 0, tourEnCours = null;
let aAnnuler = [], aRefaire = [];        // [{ groupe, chg: Map(id → { nouveau, photo, champs:{ clé:{ avant, apres } } }) }]
function silencieux(f) { silence++; try { return f(); } finally { silence--; } }
function oublierHistorique() { aAnnuler = []; aRefaire = []; etatConnu = new Map(data.tasks.map(t => [t.id, photo(t)])); }
/* Une fiche ouverte ou un REX en cours de frappe ne font qu'une action ; sinon, une action par geste */
function groupeAction() {
  if (sheetId) return "fiche" + sheetSession;
  if (suite) return "suite" + suite.session + suite.ids[suite.i];
  if (rexOuvert && rexOuvert.carte) return "rex" + rexOuvert.t.id;
  if (!tourEnCours) { tourEnCours = {}; setTimeout(() => { tourEnCours = null; }, 0); }
  return tourEnCours;
}
function suivreHistorique() {
  if (!etatConnu) return;
  const vu = new Map(), diff = [];
  data.tasks.forEach(t => { const p = photo(t); vu.set(t.id, p); if (etatConnu.get(t.id) !== p) diff.push([t.id, etatConnu.get(t.id), p]); });
  etatConnu = vu;
  if (silence || !diff.length) return;
  aRefaire = [];
  const groupe = groupeAction();
  let e = aAnnuler[aAnnuler.length - 1];
  const creee = e && sheetId && sheetIsNew && e.chg.has(sheetId) && e.chg.get(sheetId).nouveau;     // saisie d'une nouvelle tâche
  if (!e || (e.groupe !== groupe && !creee)) { e = { groupe, chg:new Map() }; aAnnuler.push(e); if (aAnnuler.length > 50) aAnnuler.shift(); }
  diff.forEach(([id, avant, apres]) => {
    const a = avant ? JSON.parse(avant) : {}, b = JSON.parse(apres);
    const c = e.chg.get(id) || { nouveau:!avant, champs:{} };
    c.photo = apres;
    new Set([...Object.keys(a), ...Object.keys(b)]).forEach(k => {
      if (JSON.stringify(a[k]) === JSON.stringify(b[k])) return;
      const x = c.champs[k] = c.champs[k] || { avant:a[k] };
      x.apres = b[k];
      if (JSON.stringify(x.avant) === JSON.stringify(x.apres)) delete c.champs[k];
    });
    if (c.nouveau || Object.keys(c.champs).length) e.chg.set(id, c); else e.chg.delete(id);
  });
  if (!e.chg.size) aAnnuler.pop();
}
/* sens : "avant" pour annuler, "apres" pour rétablir. Rend le nombre d'éléments réellement modifiés. */
function appliquerAction(e, sens) {
  const depuis = sens === "avant" ? "apres" : "avant";
  let n = 0;
  e.chg.forEach((c, id) => {
    const t = data.tasks.find(x => x.id === id);
    if (!t || (t.sansRetour && !nomElement(t))) return;      // contenu effacé pour de bon
    if (c.nouveau) {
      if (sens === "avant") {
        if (t.deleted || photo(t) !== c.photo) return;      // modifiée depuis, ailleurs : on la garde
        t.deleted = true; t.deletedAt = new Date().toISOString(); t.sansRetour = e.chg.size > 1;
        touch(t);
      } else { if (!t.deleted) return; t.sansRetour = false; retablir(t); }
      n++; return;
    }
    const ici = JSON.parse(photo(t));
    let change = false;
    Object.entries(c.champs).forEach(([k, x]) => {
      if (JSON.stringify(ici[k]) !== JSON.stringify(x[depuis])) return;
      t[k] = x[sens] === undefined ? videDe(t[k]) : JSON.parse(JSON.stringify(x[sens]));
      change = true;
    });
    if (change) { touch(t); n++; }
  });
  return n;
}
function nomAction(e) {
  const l = [...e.chg], arch = l.find(([, c]) => c.champs.archived);
  const lot = k => l.filter(([, c]) => !c.nouveau && c.champs[k] && c.champs[k].apres).length;
  if (lot("archived") > 1) return `archivage de ${lot("archived")} tâches`;
  if (lot("deleted") > 1) return `suppression de ${lot("deleted")} éléments`;
  if (l.length > 1 && !arch) return `modification de ${l.length} éléments`;
  const [id, c] = arch || l[0], t = data.tasks.find(x => x.id === id), nom = (t && nomElement(t)) || "Sans sujet";
  const quoi = c.nouveau ? "création" : c.champs.deleted ? (c.champs.deleted.apres ? "suppression" : "rétablissement")
    : c.champs.archived ? (c.champs.archived.apres ? "archivage" : "réactivation") : "modification";
  return `${quoi} de « ${nom.length > 60 ? nom.slice(0, 59) + "…" : nom} »`;
}
function annulerAction(refaire) {
  const pile = refaire ? aRefaire : aAnnuler;
  if (rexOuvert) fermerRex();
  let e;
  while ((e = pile.pop())) {
    const nom = nomAction(e);
    if (!silencieux(() => { const n = appliquerAction(e, refaire ? "apres" : "avant"); if (n) save(); return n; })) continue;   // déjà annulée autrement
    (refaire ? aAnnuler : aRefaire).push(e);
    /* Les messages qui proposaient d'agir sur ce qui vient d'être annulé n'ont plus lieu d'être */
    $$("#toasts > .toast").filter(x => $$("button", x).some(b => /^(Annuler|Rétablir|Décaler|La clore)/.test(b.textContent))).forEach(x => x.fermer());
    queueSync(); renderAll();
    toast(refaire ? `Rétabli : ${nom}.` : `Annulé : ${nom}.`, "ok", refaire ? "Annuler" : "Rétablir", () => { if ((refaire ? aAnnuler : aRefaire).includes(e)) annulerAction(!refaire); });
    return;
  }
  toast(refaire ? "Rien à rétablir." : "Rien à annuler depuis l'ouverture de TAF.");
}
function save() {
  suivreHistorique();
  try { localStorage.setItem(STORE_KEY, JSON.stringify(data)); }
  catch (e) { toast("Sauvegarde impossible : l'espace du navigateur est plein.", "warn"); }
}
/* « false » plutôt qu'un champ retiré : la fusion recopie les champs présents, un champ absent
   laisserait la tâche supprimée sur les autres appareils. */
function retablir(t) { t.deleted = false; t.deletedAt = ""; touch(t); }
function supprimerImages(t) {
  if (!PJ() || !(t.captures || []).length) return;
  PJ().capturesDb.supprimerParTache(t.id).catch(() => {});
  const s = PJ().capturesSync;
  if (s && s.estActif()) t.captures.forEach(c => s.supprimer(c.id).catch(() => {}));
}
/* Corbeille : ce qui a été supprimé à la main et garde un contenu, jusqu'à purgeTombstones() */
function corbeille() {
  const crees = new Set(data.tasks.filter(t => !t.kind).map(t => t.createdAt));
  return data.tasks.filter(t => t.deleted && !t.sansRetour && nomElement(t) &&
    !(t.kind === "note" && crees.has(t.deletedAt)))          // note devenue une tâche
    .sort((a, b) => String(b.deletedAt || "").localeCompare(String(a.deletedAt || "")));
}
const nomElement = t => String((t.kind === "note" ? t.texte : t.sujet || t.action || t.objectif || t.commentaire || t.collaboration) || "").trim();
/* Efface le contenu et ne garde que la trace utile aux autres appareils. Sans retour possible. */
function effacerContenu(t) {
  supprimerImages(t);
  const garder = ["id", "kind", "createdAt", "updatedAt", "deleted", "deletedAt", "captures"];
  Object.keys(t).forEach(k => {
    if (garder.includes(k)) return;
    const v = t[k];
    t[k] = Array.isArray(v) ? [] : typeof v === "string" ? "" : typeof v === "boolean" ? false : typeof v === "number" ? 0 : null;
  });
  t.captures = (t.captures || []).map(c => ({ id:c.id, synchro:true }));      // pour que chaque appareil efface ses copies
  if (!t.deleted) { t.deleted = true; t.deletedAt = new Date().toISOString(); }
  t.sansRetour = true; touch(t);
}
const cols     = () => data.columns;
const visCols  = () => data.columns.filter(c => c.visible);
const labelOf  = k => (data.columns.find(c => c.key === k) || {}).label || k;
/* kind : absent pour une tâche, "note" pour une note en attente, "modele" pour un modèle */
const live     = () => data.tasks.filter(t => !t.deleted && !t.kind);
const modeles  = () => data.tasks.filter(t => !t.deleted && t.kind === "modele")
  .sort((a, b) => String(a.sujet).localeCompare(String(b.sujet), "fr"));
const notes    = () => data.tasks
  .filter(t => !t.deleted && t.kind === "note")
  .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
const actives  = () => live().filter(t => !t.archived);
const archived = () => live().filter(t => t.archived);
const touch    = t => { t.updatedAt = new Date().toISOString(); };
function touchMeta() { data.metaUpdatedAt = new Date().toISOString(); }

/* ---------- Jours fériés et congés ---------- */
const feriesCache = {};
function feriesDe(annee) {
  const cle = annee + (data.settings.alsace ? "a" : "");
  if (feriesCache[cle]) return feriesCache[cle];
  /* Dimanche de Pâques, calendrier grégorien (algorithme de Meeus) */
  const a = annee % 19, b = Math.floor(annee / 100), c = annee % 100, d = Math.floor(b / 4), e = b % 4;
  const g = Math.floor((8 * b + 13) / 25), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 19 * l) / 433);
  const mois = Math.floor((h + l - 7 * m + 90) / 25), jour = (h + l - 7 * m + 33 * mois + 19) % 32;
  const paques = isoLocal(new Date(annee, mois - 1, jour)), f = {};
  [["01-01", "Jour de l'an"], ["05-01", "Fête du Travail"], ["05-08", "Victoire 1945"], ["07-14", "Fête nationale"], ["08-15", "Assomption"],
    ["11-01", "Toussaint"], ["11-11", "Armistice 1918"], ["12-25", "Noël"]].forEach(([j, nom]) => { f[annee + "-" + j] = nom; });
  [[1, "Lundi de Pâques"], [39, "Ascension"], [50, "Lundi de Pentecôte"]].forEach(([n, nom]) => { const j = ajoutJours(paques, n); f[j] = f[j] ? f[j] + ", " + nom : nom; });
  if (data.settings.alsace) { f[ajoutJours(paques, -2)] = "Vendredi saint"; f[annee + "-12-26"] = "Saint-Étienne"; }
  return feriesCache[cle] = f;
}
/* Jour férié ou de congé : { k, nom }, sinon null. Les week-ends n'en font pas partie. */
function jourOff(iso) {
  if (!/^\d{4}-\d\d-\d\d$/.test(iso || "")) return null;
  const f = data.settings.feries !== false && feriesDe(Number(iso.slice(0, 4)))[iso];
  if (f) return { k:"ferie", nom:f };
  const c = (data.settings.conges || []).find(c => iso >= c.du && iso <= c.au);
  return c ? { k:"conge", nom:c.nom || "Congés" } : null;
}
const travaille = iso => { const j = dateDe(iso).getDay(); return j > 0 && j < 6 && !jourOff(iso); };
/* Jour travaillé le plus proche, en avant (1) ou en arrière (-1) ; "" au-delà d'un an */
function jourTravaille(iso, pas) {
  for (let i = 0; i < 366; i++) { if (travaille(iso)) return iso; iso = ajoutJours(iso, pas); }
  return "";
}
/* Jours non travaillés qui se suivent, réunis en plages, pour les deux frises */
function plagesOff(min, max) {
  const l = [];
  for (let iso = min; iso <= max; iso = ajoutJours(iso, 1)) {
    if (!jourOff(iso)) continue;
    const d = l[l.length - 1];
    if (d && ajoutJours(d.au, 1) === iso) d.au = iso; else l.push({ du:iso, au:iso });
  }
  return l;
}
/* « (férié : Noël) » à la suite d'une date, sinon rien */
function mentionOff(iso) {
  const o = jourOff(iso);
  return o ? ` (${o.k === "ferie" ? "férié : " + o.nom : o.nom === "Congés" ? "pendant vos congés" : "congés : " + o.nom})` : "";
}
/* Où mettre une échéance qui tombe un jour non travaillé : la veille travaillée, ou après si elle est déjà passée */
function autreJour(iso) {
  const today = todayISO(), avant = jourTravaille(iso, -1);
  return avant && avant >= today ? ["Avancer", avant] : ["Reporter", jourTravaille(iso, 1)];
}

/* ---------- Statut d'échéance ---------- */
function statusOf(t) {
  if (t.archived) return { cls:"st-done", label:"Archivée" };
  // Statut personnalisé non-en-cours prime sur l'échéance
  const st = t.statut || "en-cours";
  if (st !== "en-cours") {
    const s = STATUTS[st] || STATUTS["en-cours"];
    return { cls:"st-statut st-" + st, label:s.label };
  }
  const d = daysUntil(t.echeance);
  if (d === null) return { cls:"st-none",  label:"Sans échéance" };
  if (d < 0)      return { cls:"st-late",  label:"En retard" };
  if (d === 0)    return { cls:"st-today", label:"Aujourd'hui" };
  if (d <= 7)     return { cls:"st-soon",  label:"Sous 7 jours" };
  return { cls:"st-far", label:"À venir" };
}

/* ---------- Filtrage & tri ---------- */
/* Recherche sans accents ni majuscules, dans toute la tâche : chaque mot saisi doit s'y trouver. */
const sansAccent = s => String(s == null ? "" : s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const motsDe = q => sansAccent(q).split(/\s+/).filter(Boolean);
function champsRecherche(t) {
  return [
    ...cols().map(c => [c.label, c.type === "date" ? (t[c.key] || "") + " " + frDate(t[c.key]) : c.type === "statut" ? cellValue(t, c) : t[c.key]]),
    ["tags", (t.tags || []).join(" ")],
    ["étapes", (t.etapes || []).map(e => e.titre).join(" ")],
    ["jalons", jalonsDe(t).map(j => j.titre + " " + frDate(j.date)).join(" ")],
    ["journal de bord", (t.comments || []).filter(c => !c.deleted).map(c => c.texte).join(" ")],
    ["liens", (t.liens || []).map(l => (l.titre || "") + " " + (l.url || "")).join(" ")],
    ["captures", (t.captures || []).map(c => c.nom || "").join(" ")]
  ].map(([nom, v]) => [nom, sansAccent(v)]);
}
function matches(t, q) {
  const mots = motsDe(q);
  if (!mots.length) return true;
  const champs = champsRecherche(t);
  return mots.every(m => champs.some(c => c[1].includes(m)));
}
/* Dit où se trouve le mot cherché quand rien de visible ne l'explique */
function trouveDans(t, q, visible) {
  const mots = motsDe(q);
  if (!mots.length) return null;
  const vu = sansAccent(visible), champs = champsRecherche(t);
  const noms = [...new Set(mots.filter(m => !vu.includes(m)).map(m => (champs.find(c => c[1].includes(m)) || [""])[0]).filter(Boolean))];
  return noms.length ? el("span", { class:"trouve" }, "trouvé dans : " + noms.join(", ")) : null;
}
/* Avancement des étapes : « 2/5 » et une petite jauge */
function pastilleEtapes(t) {
  const a = avancement(t);
  if (!a) return null;
  const s = el("span", { class:"etp-pill" + (a.n === a.sur ? " is-full" : ""), title:a.n + " étape" + (a.n > 1 ? "s" : "") + " sur " + a.sur });
  const j = el("i", { "aria-hidden":"true" });
  j.style.setProperty("--p", Math.round(a.n / a.sur * 100) + "%");
  s.append(j, el("span", { class:"sr-only" }, "Étapes : "), a.n + "/" + a.sur);
  return s;
}
function pastilleIssues(t) {
  const a = avancementIssues(t);
  if (!a) return null;
  const s = el("span", { class:"etp-pill is-issues" }), j = el("i", { "aria-hidden":"true" });
  j.style.setProperty("--p", Math.round(a.n / a.sur * 100) + "%");
  s.append(j, texteIssues(a));
  return s;
}
function filteredActives() {
  let list = actives().filter(t => matches(t, filters.q));
  if (filters.collab) list = list.filter(t => (t.collaboration || "") === filters.collab);
  if (filters.tag) list = list.filter(t => (t.tags || []).includes(filters.tag));
  if (filters.statut) list = list.filter(t => (t.statut || "en-cours") === filters.statut);
  if (filters.ech) {
    list = list.filter(t => {
      const d = daysUntil(t.echeance);
      if (filters.ech === "none")  return d === null;
      if (d === null) return false;
      if (filters.ech === "late")  return d < 0;
      if (filters.ech === "today") return d === 0;
      if (filters.ech === "7")     return d >= 0 && d <= 7;
      return true;
    });
  }
  return sortList(list);
}
function sortList(list) {
  const { sortKey:k, sortDir:dir } = data.settings;
  const sign = dir === "desc" ? -1 : 1;
  const col = cols().find(c => c.key === k);
  const type = col ? col.type : "text";

  return list.slice().sort((a, b) => {
    if (type === "statut") {
      const ia = STATUT_ORDER.indexOf(a.statut || "en-cours");
      const ib = STATUT_ORDER.indexOf(b.statut || "en-cours");
      return (ia - ib) * sign;
    }
    if (type === "score") {
      const sa = a.score || 0, sb = b.score || 0;
      if (!sa && !sb) return 0;
      if (!sa) return 1;         // non notées toujours en fin
      if (!sb) return -1;
      return (sa - sb) * sign;
    }
    const va = a[k] || "", vb = b[k] || "";
    if (!va && !vb) return 0;
    if (!va) return 1;
    if (!vb) return -1;
    if (type === "date") return (va < vb ? -1 : va > vb ? 1 : 0) * sign;
    return String(va).localeCompare(String(vb), "fr", { sensitivity:"base", numeric:true }) * sign;
  });
}
function filteredArchives() {
  let list = archived().filter(t => matches(t, filters.qArch));
  if (filters.collabArch) list = list.filter(t => (t.collaboration || "") === filters.collabArch);
  if (filters.tagArch) list = list.filter(t => (t.tags || []).includes(filters.tagArch));
  if (filters.anneeArch) list = list.filter(t => jourClos(t).slice(0, 4) === filters.anneeArch);
  if (filters.rexTodo) list = list.filter(t => !(t.rex || "").trim());
  return list.sort((a, b) => String(b.archivedAt || "").localeCompare(String(a.archivedAt || "")));
}

/* ============================================================
   RENDU — Tableau des tâches
   ============================================================ */
function renderTable() {
  if ((data.settings.vue || "liste") !== "liste") { renderView(); return; }
  const head = $("#head-row");
  head.innerHTML = "";
  head.appendChild(el("th", { class:"col-check" }, el("span", { class:"sr-only" }, selection ? "Sélectionner" : "Archiver")));
  const W = { sujet:"24%", collaboration:"170px", echeance:"130px", date:"110px", statut:"120px", score:"110px" };
  visCols().forEach(c => {
    const on = data.settings.sortKey === c.key;
    const th = el("th", {
      class:"sortable" + (on ? " is-sorted" : ""), "data-sort":c.key, tabindex:"0", role:"button",
      title:"Trier par " + c.label, "aria-sort": on ? (data.settings.sortDir === "asc" ? "ascending" : "descending") : "none"
    });
    if (W[c.key]) th.style.width = W[c.key];
    th.append(c.label, el("span", { class:"sort-mark" }, on ? (data.settings.sortDir === "asc" ? "↑" : "↓") : ""));
    head.appendChild(th);
  });
  head.appendChild(el("th", { class:"col-tools" }, el("span", { class:"sr-only" }, "Ouvrir la fiche")));

  const body = $("#body-taches");
  body.innerHTML = "";
  const list = filteredActives();
  const ncol = String(visCols().length + 2);
  const closed = data.settings.closedGroups || {};
  let i = 0;

  /* Un groupe par statut, dans l'ordre métier ; le tri choisi s'applique dans chaque groupe. */
  STATUT_ORDER.forEach(st => {
    const rows = list.filter(t => (t.statut || "en-cours") === st);
    if (!rows.length) return;
    const isClosed = !!closed[st];
    const grp = el("tr", { class:"grp" });
    const td = el("td", { colspan:ncol });
    const btn = el("button", { type:"button", class:"grp-btn", "data-grp":st, "aria-expanded": String(!isClosed) });
    const sq = el("span", { class:"grp-sq", "aria-hidden":"true" });
    sq.style.background = STATUTS[st].color;
    btn.append(sq, el("span", { class:"grp-label" }, STATUTS[st].label),
      el("span", { class:"grp-n" }, String(rows.length)),
      el("span", { class:"grp-arrow" }, isClosed ? "Afficher" : "Réduire"));
    td.appendChild(btn);
    grp.appendChild(td);
    body.appendChild(grp);
    if (!isClosed) rows.forEach(t => body.appendChild(rowFor(t, i++)));
  });

  $("#empty-taches").hidden = list.length > 0;
  $(".table-scroll").hidden = list.length === 0;
  $(".hint").hidden = list.length === 0;
  refreshCounters();
}

/* Une ligne du tableau (et, sur mobile, une carte) */
/* ---------- Sélection multiple ----------
   selection : null hors du mode, sinon les identifiants cochés. Seules les lignes affichées comptent. */
let selection = null, dernierCoche = null;
const lignesAffichees = () => { if (view === "archives") return filteredArchives(); const f = data.settings.closedGroups || {}; return filteredActives().filter(t => !f[t.statut || "en-cours"]); };
const selectionnees = () => selection ? lignesAffichees().filter(t => selection.has(t.id)) : [];
function modeSelection(on) {
  const arch = view === "archives";
  if (on && !arch && (data.settings.vue || "liste") !== "liste") setVue("liste");
  selection = on ? new Set() : null; dernierCoche = null;
  if (arch) renderArchives(); else renderTable();
  const c = (on && $((arch ? "#rex-list" : "#body-taches") + " .sel-box")) || $(arch ? "#btn-sel-arch" : "#btn-selection");
  c.focus({ preventScroll:true });
}
function cocherLigne(id, jusque) {
  const lignes = $$(view === "archives" ? "#rex-list .rex-card" : "#body-taches tr.row");
  const on = !selection.has(id), ids = lignes.map(x => x.dataset.id);
  const a = jusque ? ids.indexOf(dernierCoche) : -1, b = ids.indexOf(id);
  (a < 0 ? [id] : ids.slice(Math.min(a, b), Math.max(a, b) + 1)).forEach(x => { if (on) selection.add(x); else selection.delete(x); });
  dernierCoche = id;
  lignes.forEach(tr => { const c = selection.has(tr.dataset.id); tr.classList.toggle("is-sel", c); $(".sel-box", tr).checked = c; });
  renderBarreSelection();
}
function renderBarreSelection() {
  const bar = $("#sel-barre"), arch = view === "archives";
  const ici = !!selection && (arch || (view === "taches" && (data.settings.vue || "liste") === "liste"));
  document.body.classList.toggle("is-selection", ici);
  ["#btn-selection", "#btn-sel-arch"].forEach(x => $(x).setAttribute("aria-pressed", String(!!selection)));
  bar.hidden = !ici;
  if (!ici) return;
  /* Une tâche terminée n'a plus ni statut ni échéance à changer */
  ["#sel-statut", "#sel-duo-date"].forEach(x => { $(x).hidden = arch; });
  $("#sel-archiver").textContent = arch ? "Réactiver" : "Archiver";
  $("#sel-collab-ok").textContent = arch ? "Appliquer" : "Confier";
  const l = selectionnees(), n = l.length, tout = lignesAffichees().length;
  $("#sel-n").textContent = n ? `${P.s(n, "tâche")} ${n > 1 ? "sélectionnées" : "sélectionnée"}` : "Cochez des tâches";
  $("#sel-tout").textContent = n && n === tout ? "Tout décocher" : `Tout cocher (${tout})`;
  $("#sel-tout").hidden = !tout;
  ["#sel-actions", "#sel-archiver", "#sel-supprimer"].forEach(x => { $(x).disabled = !n; });
  const st = $("#sel-statut");
  if (st.options.length < 2) STATUT_ORDER.forEach(k => st.appendChild(el("option", { value:k }, STATUTS[k].label)));
  st.value = "";
  fillSelect($("#sel-tag-moins"), [...new Set(l.flatMap(t => t.tags || []))].sort((a, b) => a.localeCompare(b, "fr")), "", "Retirer un tag");
  const dl = $("#sel-tags");
  dl.textContent = "";
  [...new Set(live().flatMap(t => t.tags || []))].sort((a, b) => a.localeCompare(b, "fr")).forEach(tg => dl.appendChild(el("option", { value:tg })));
  const dc = $("#sel-collabs");
  dc.textContent = "";
  collaborationsConnues().forEach(c => dc.appendChild(el("option", { value:c.nom })));
  document.body.style.setProperty("--sel-h", bar.offsetHeight + "px");      // les messages et la fin de page passent au-dessus
}
/* modifier(t) rend true si la tâche change. Un seul message, une seule annulation pour tout le lot. */
function modifierSelection(modifier, dire, seconde) {
  const l = selectionnees().filter(t => modifier(t) !== false && (touch(t), true));
  if (!l.length) { toast("Rien à changer : c'est déjà le cas.", "ok"); renderBarreSelection(); return; }
  save(); queueSync(); renderTable(); renderArchives(); renderBoard();
  const e = aAnnuler[aAnnuler.length - 1];
  toast(`${P.s(l.length, "tâche")} : ${typeof dire === "function" ? dire(l) : dire}.`, "ok", "Annuler", () => {
    const i = aAnnuler.indexOf(e);
    if (i < 0) return;
    aAnnuler.push(aAnnuler.splice(i, 1)[0]);
    annulerAction(false);
  }, seconde && seconde(l));
  return l;
}
function wireSelection() {
  window.addEventListener("resize", () => { if (selection) renderBarreSelection(); });
  ["#btn-selection", "#btn-sel-arch"].forEach(x => $(x).addEventListener("click", () => modeSelection(!selection)));
  $("#sel-fin").addEventListener("click", () => modeSelection(false));
  $("#sel-tout").addEventListener("click", () => {
    const l = lignesAffichees(), plein = l.every(t => selection.has(t.id));
    selection = new Set(plein ? [] : l.map(t => t.id));
    if (view === "archives") renderArchives(); else renderTable();
  });
  $("#sel-statut").addEventListener("change", e => {
    const st = e.target.value;
    if (STATUTS[st]) modifierSelection(t => { if ((t.statut || "en-cours") === st) return false; t.statut = st; return true; }, `statut « ${STATUTS[st].label} »`);
  });
  const fixer = () => {
    const iso = $("#sel-date").value, avant = new Map();
    if (!iso) { $("#sel-date").focus(); return; }
    modifierSelection(t => {
      if (t.echeance === iso) return false;
      const a = t.echeance; avant.set(t.id, a);
      t.echeance = iso; t.notifiedFor = undefined; compterReport(t, a);
      return true;
    }, `échéance le ${frDate(iso)}${mentionOff(iso)}`, l => suiteJalons(l.map(t => ({ id:t.id, de:avant.get(t.id), vers:iso }))));
    $("#sel-date").value = "";
  };
  const ajouter = () => {
    const saisis = $("#sel-tag-plus").value.split(",").map(v => v.trim()).filter(Boolean);
    if (!saisis.length) { $("#sel-tag-plus").focus(); return; }
    const connus = [...new Set(live().flatMap(t => t.tags || []))];
    const tags = saisis.map(v => connus.find(c => c === v) || connus.find(c => sansAccent(c) === sansAccent(v)) || v);      // même tag, même écriture
    modifierSelection(t => {
      const l = [...new Set([...(t.tags || []), ...tags])];
      if (l.length === (t.tags || []).length) return false;
      t.tags = l; return true;
    }, `${tags.length > 1 ? "tags" : "tag"} « ${tags.join(" », « ")} » ${tags.length > 1 ? "ajoutés" : "ajouté"}`);
    $("#sel-tag-plus").value = "";
  };
  const confier = () => {
    const v = $("#sel-collab").value.trim();
    if (!v) { $("#sel-collab").focus(); return; }
    const connue = collaborationsConnues().find(c => c.cle === sansAccent(v)), nom = connue ? connue.nom : v;      // même personne, même écriture
    modifierSelection(t => { if ((t.collaboration || "") === nom) return false; t.collaboration = nom; }, `collaboration « ${nom} »`);
    $("#sel-collab").value = "";
  };
  $("#sel-collab-ok").addEventListener("click", confier);
  $("#sel-collab").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); confier(); } });
  $("#sel-archiver").addEventListener("click", e => {
    if (view === "archives") {
      modifierSelection(t => { t.archived = false; delete t.archivedAt; }, l => l.length > 1 ? "réactivées" : "réactivée");
      return;
    }
    let suites = 0;
    burst(e.currentTarget.getBoundingClientRect()); ding();
    const l = modifierSelection(t => { if (clore(t)) suites++; },
      l => `${l.length > 1 ? "archivées" : "archivée"}${suites ? `, ${suites} ${suites > 1 ? "replanifiées" : "replanifiée"}` : ""}`,
      l => { const n = l.filter(t => !(t.rex || "").trim()).length; return n ? [`Écrire ${n > 1 ? `les ${n} REX` : "le REX"}`, () => ouvrirSuite(l)] : null; });
    if (l) l.some(proposerCloture);
  });
  $("#sel-supprimer").addEventListener("click", () => {
    const n = selectionnees().length;
    if (!confirm(`Supprimer ${P.s(n, "tâche")} ? ${n > 1 ? "Elles restent" : "Elle reste"} 120 jours dans la corbeille, dans les Réglages.`)) return;
    modifierSelection(t => { t.deleted = true; t.deletedAt = new Date().toISOString(); }, n > 1 ? "supprimées" : "supprimée");
  });
  $("#sel-plus").addEventListener("click", e => {
    const on = $("#sel-barre").classList.toggle("is-plus");
    e.currentTarget.setAttribute("aria-expanded", String(on));
    renderBarreSelection();
  });
  $("#sel-date-ok").addEventListener("click", fixer);
  $("#sel-tag-ok").addEventListener("click", ajouter);
  $("#sel-date").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); fixer(); } });
  $("#sel-tag-plus").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); ajouter(); } });
  $("#sel-tag-moins").addEventListener("change", e => {
    const tg = e.target.value;
    if (tg) modifierSelection(t => { if (!(t.tags || []).includes(tg)) return false; t.tags = t.tags.filter(x => x !== tg); return true; }, `tag « ${tg} » retiré`);
  });
}
function rowFor(t, i) {
  const tr = el("tr", { class:"row", "data-id":t.id });
  tr.style.animationDelay = Math.min(i * 18, 360) + "ms";

  const tdC = el("td", { class:"col-check " + railOf(t) });
  if (selection) {
    const ck = el("input", { type:"checkbox", class:"sel-box", "aria-label":"Sélectionner « " + (t.sujet || "cette tâche") + " »" });
    ck.checked = selection.has(t.id);
    tr.classList.toggle("is-sel", ck.checked);
    tdC.appendChild(ck);
  } else tdC.appendChild(el("button", { class:"check-box", "data-act":"archive", type:"button",
    title:"Archiver la tâche", "aria-label":"Archiver « " + (t.sujet || "cette tâche") + " »" }));
  tr.appendChild(tdC);

  visCols().forEach(c => {
    const td = el("td", { class:"k-" + c.key });
    const shown = cellValue(t, c);
    const isSujet = c.key === "sujet";
    const cell = el("div", {
      class:"cell", "data-act": isSujet ? "sujet" : "edit", "data-key":c.key, tabindex:"0", role:"button",
      title: isSujet ? "Ouvrir la fiche" : c.label + " — cliquez pour modifier"
    });

    if (isSujet) {
      cell.appendChild(el("span", { class:"sujet-link" }, t.sujet || "Sans sujet"));
      const meta = el("div", { class:"sujet-meta" });
      (t.tags || []).forEach(tg => meta.appendChild(el("span", { class:tagCls(tg) }, tg)));
      const rep = mentionReports(t);
      if (rep) meta.appendChild(rep);
      if (t.date && !visCols().some(x => x.key === "date")) meta.appendChild(el("span", { class:"sujet-date" }, "créée le " + frDate(t.date)));
      if (PJ() && aDesPJ(t)) meta.appendChild(PJ().piecesJointes.indicateurs(t));
      const ou = trouveDans(t, filters.q, [t.sujet, ...(t.tags || []), ...visCols().map(x => cellValue(t, x))].join(" "));
      if (ou) meta.appendChild(ou);
      if (meta.childNodes.length) cell.appendChild(meta);
    } else if (c.key === "collaboration") {
      if (shown) {
        const w = el("div", { class:"collab" });
        w.append(el("span", { class:"avatar", "aria-hidden":"true" }, initials(shown)), el("span", {}, shown));
        cell.appendChild(w);
      } else cell.classList.add("is-empty");
    } else if (c.key === "echeance") {
      const r = relOf(t.echeance);
      if (r) {
        cell.appendChild(el("span", { class:r.cls }, r.label));
        cell.appendChild(el("div", { class:"rel-date" }, frDate(t.echeance)));
      } else cell.appendChild(el("span", { class:"no-date" }, "Sans date"));
    } else if (c.type === "statut") {
      cell.appendChild(el("span", { class:"statut-badge badge-" + (t.statut || "en-cours") }, shown));
    } else if (c.type === "score") {
      if (t.score) {
        const sc = el("span", { class:"score-cell", title:t.score + " sur 5" });
        sc.append(el("b", {}, "★".repeat(t.score)), el("i", {}, "★".repeat(5 - t.score)));
        cell.appendChild(sc);
      } else cell.classList.add("is-empty");
    } else if (shown) {
      cell.appendChild(el("span", { class:"cell-text" }, shown));
    } else cell.classList.add("is-empty");

    td.appendChild(cell);
    if (isSujet && avancement(t)) td.appendChild(zoneEtapes(t));
    const issues = isSujet && pastilleIssues(t);
    if (issues) { const z = el("div", { class:"etp-zone" }); z.appendChild(issues); td.appendChild(z); }
    tr.appendChild(td);
  });

  const tdT = el("td", { class:"col-tools" });
  const tools = el("div", { class:"tools" });
  if ((t.commentaire || "").trim() || (t.comments || []).some(x => !x.deleted)) {
    tools.appendChild(svgSpan("tool-ico", ICO.comment, "A un commentaire ou un journal"));
  }
  const open = el("button", { class:"tool-open", "data-act":"open", type:"button", "aria-label":"Ouvrir la fiche", title:"Ouvrir la fiche" });
  open.innerHTML = ICO.chevron;
  tools.appendChild(open);
  tdT.appendChild(tools);
  tr.appendChild(tdT);
  return tr;
}

/* Étapes dans la liste : la jauge déplie les cases à cocher, sans ouvrir la fiche */
const etapesOuvertes = new Set();
function zoneEtapes(t) {
  const zone = el("div", { class:"etp-zone" });
  const rendre = () => {
    zone.innerHTML = "";
    const ouvert = etapesOuvertes.has(t.id);
    const bt = el("button", { type:"button", class:"etp-btn", "aria-expanded":String(ouvert), title: ouvert ? "Replier les étapes" : "Voir les étapes" });
    bt.append(pastilleEtapes(t), el("span", { class:"etp-fl", "aria-hidden":"true" }, ouvert ? "▴" : "▾"));
    bt.addEventListener("click", () => {
      if (ouvert) etapesOuvertes.delete(t.id); else etapesOuvertes.add(t.id);
      rendre(); $(".etp-btn", zone).focus();
    });
    zone.appendChild(bt);
    if (!ouvert) return;
    const ul = el("ul", { class:"etp-vite" });
    (t.etapes || []).forEach((e, i) => {
      const li = el("li");
      li.appendChild(caseEtape(t, e, () => { rendre(); const c = $$("input", zone)[i]; if (c) c.focus(); }));
      ul.appendChild(li);
    });
    zone.appendChild(ul);
  };
  rendre();
  return zone;
}
function caseEtape(t, e, apres) {
  const l = el("label", { class:"etp-case" + (e.fait ? " is-fait" : "") });
  const ck = el("input", { type:"checkbox" });
  ck.checked = !!e.fait;
  ck.addEventListener("change", () => {
    /* On relit l'étape : une synchro a pu remplacer la liste entre-temps. */
    const x = (t.etapes || []).find(y => y.id === e.id);
    if (x) { x.fait = ck.checked; touch(t); save(); queueSync(); }
    apres();
  });
  l.append(ck, el("span", {}, e.titre));
  return l;
}

/* Rendu texte d'une cellule, selon le type de colonne */
function cellValue(t, col) {
  const v = t[col.key];
  if (col.type === "date")   return frDate(v);
  if (col.type === "statut")  return (STATUTS[v || "en-cours"] || STATUTS["en-cours"]).label;
  if (col.type === "score")   return v ? "★".repeat(v) + "☆".repeat(5 - v) : "";
  return v || "";
}

function pctWidth(key) {
  const total = visCols().reduce((s, c) => s + (COL_WIDTH[c.key] || 10), 0) || 1;
  return (((COL_WIDTH[key] || 10) / total) * 93).toFixed(2);
}
function el(tag, attrs, text) {
  const n = document.createElement(tag);
  if (attrs) for (const k in attrs) if (attrs[k] != null) n.setAttribute(k, attrs[k]);
  if (text != null) n.append(text);
  return n;
}

function refreshCounters() {
  const a = actives();
  const late = a.filter(t => { const d = daysUntil(t.echeance); return d !== null && d < 0; }).length;
  const soon = a.filter(t => { const d = daysUntil(t.echeance); return d !== null && d >= 0 && d <= 7; }).length;
  $("#head-count").textContent = a.length;
  $("#head-late").textContent = late;
  $("#head-soon").textContent = soon;
  $("#head-sub-word").textContent = a.length > 1 ? "tâches actives" : "tâche active";
  $("#badge-taches").textContent = a.length;
  $("#badge-archives").textContent = archived().length;
  const opts = list => [...new Set(list.map(t => (t.collaboration || "").trim()).filter(Boolean))]
    .sort((x, y) => x.localeCompare(y, "fr"));
  fillSelect($("#f-collab"), opts(actives()), filters.collab, "Collaboration");
  fillSelect($("#f-collab-arch"), opts(archived()), filters.collabArch, "Collaboration");
  const annees = [...new Set(archived().map(t => jourClos(t).slice(0, 4)).filter(Boolean))].sort().reverse();
  if (!annees.includes(filters.anneeArch)) filters.anneeArch = "";
  fillSelect($("#f-annee-arch"), annees, filters.anneeArch, "Année");
  $("#f-annee-arch").hidden = annees.length < 2;      // rien à trier avec une seule année
  refreshTagSelects();
  renderStatutSeg();
  renderRexSeg();
  renderFavoris();
  renderBarreSelection();
  $$(".fsel").forEach(sel => sel.classList.toggle("is-set", !!sel.value));
}

/* ---------- Filtres favoris ---------- */
const CLES_FILTRE = ["q", "collab", "ech", "tag", "statut"];
const filtresEnCours = () => Object.fromEntries(CLES_FILTRE.map(k => [k, filters[k] || ""]));
const memesFiltres = (a, b) => CLES_FILTRE.every(k => (a[k] || "") === (b[k] || ""));
function appliquerFiltres(f) {
  CLES_FILTRE.forEach(k => { filters[k] = (f && f[k]) || ""; });
  $("#q").value = filters.q; $("#filtre-echeance").value = filters.ech;
  renderView();
}
function poserFavoris(l) {
  data.settings.favoris = l; data.settings.favorisLe = new Date().toISOString();
  touchMeta(); save(); queueSync(); renderFavoris();
}
function renderFavoris() {
  const box = $("#favoris"), ici = filtresEnCours(), actif = CLES_FILTRE.some(k => ici[k]), l = data.settings.favoris || [];
  const courant = l.find(f => memesFiltres(f, ici));
  box.textContent = "";
  box.hidden = !l.length && !actif;
  l.forEach(f => {
    Object.assign(filters, f);
    const n = filteredActives().length;
    Object.assign(filters, ici);
    const nom = filtresTexte(f).join(", ").replace(/^./, c => c.toUpperCase());
    const b = el("button", { type:"button", class:"fav", "aria-pressed":String(f === courant), title:f === courant ? "Retirer ces filtres" : "Appliquer ces filtres" });
    b.append(el("span", {}, nom), el("span", { class:"cnt" }, String(n)));
    b.addEventListener("click", () => { const i = l.indexOf(f); appliquerFiltres(f === courant ? null : f); const x = $$("#favoris .fav")[i]; if (x) x.focus(); });
    box.appendChild(b);
  });
  if (!actif) return;
  const lien = (txt, f) => { const b = el("button", { type:"button", class:"link-btn" }, txt); b.addEventListener("click", f); box.appendChild(b); };
  if (courant) lien("Retirer des favoris", () => {
    const avant = data.settings.favoris;
    poserFavoris(avant.filter(f => f !== courant));
    toast("Favori retiré.", "ok", "Annuler", () => poserFavoris(avant));
  });
  else lien("Garder en favori", () => { poserFavoris([...l, ici]); const x = $("#favoris .fav[aria-pressed=true]"); if (x) x.focus(); });
  lien("Effacer les filtres", () => { appliquerFiltres(null); $("#q").focus({ preventScroll:true }); });
}
/* Filtre par statut, en boutons avec leur nombre */
function renderStatutSeg() {
  const box = $("#seg-statut");
  if (!box) return;
  const a = actives();
  box.innerHTML = "";
  [{ k:"", label:"Toutes", n:a.length }]
    .concat(STATUT_ORDER.map(k => ({ k, label:STATUTS[k].pluriel, n:a.filter(t => (t.statut || "en-cours") === k).length })))
    .forEach(s => {
      const b = el("button", { type:"button", class:"seg", "data-statut":s.k, "aria-pressed": String(filters.statut === s.k) });
      b.append(s.label + " ", el("span", { class:"cnt" }, String(s.n)));
      box.appendChild(b);
    });
}
function renderRexSeg() {
  const box = $("#seg-rex");
  if (!box) return;
  const ar = archived();
  const todo = ar.filter(t => !(t.rex || "").trim()).length;
  box.innerHTML = "";
  const all = el("button", { type:"button", class:"seg", "data-todo":"0", "aria-pressed": String(!filters.rexTodo) });
  all.append("Toutes ", el("span", { class:"cnt" }, String(ar.length)));
  const td = el("button", { type:"button", class:"seg", "data-todo":"1", "aria-pressed": String(!!filters.rexTodo) });
  td.append("REX à rédiger ", el("span", { class:"cnt" }, String(todo)));
  box.append(all, td);
}
function fillSelect(sel, values, current, placeholder) {
  sel.innerHTML = "";
  sel.appendChild(el("option", { value:"" }, placeholder));
  values.forEach(v => {
    const o = el("option", { value:v }, v);
    if (v === current) o.selected = true;
    sel.appendChild(o);
  });
}

/* ============================================================
   Édition en ligne
   ============================================================ */
function openEditorFor(id, key) {
  // Toute saisie en cours est validée avant d'ouvrir la suivante
  if (editing) { const done = editing; editing = null; done(false); }

  const tr = $(`tr[data-id="${id}"]`);
  if (!tr) return;
  const cellEl = $(`.cell[data-key="${key}"]`, tr);
  const task = data.tasks.find(t => t.id === id);
  const col = cols().find(c => c.key === key);
  if (!cellEl || !task || !col) return;

  /* Statut : liste déroulante, validée au choix */
  if (col.type === "statut") {
    const sel = el("select", { class:"cell-editor" });
    STATUT_ORDER.forEach(k => {
      const o = el("option", { value:k }, STATUTS[k].label);
      if ((task.statut || "en-cours") === k) o.selected = true;
      sel.appendChild(o);
    });
    cellEl.replaceWith(sel);
    sel.focus();
    const done = () => {
      if (sel.value !== (task.statut || "en-cours")) {
        task.statut = sel.value; touch(task); save(); queueSync();
      }
      editing = null; renderTable();
    };
    sel.addEventListener("change", done);
    sel.addEventListener("blur", () => { if (editing) { editing = null; renderTable(); } });
    sel.addEventListener("keydown", e => {
      if (e.key === "Escape") { editing = null; renderTable(); }
    });
    editing = () => {};
    return;
  }

  /* Difficulté : cinq étoiles cliquables directement dans la cellule */
  if (col.type === "score") {
    const box = el("div", { class:"cell-stars" });
    for (let i = 1; i <= 5; i++) {
      const b = el("button", { class:"cell-star" + (i <= (task.score || 0) ? " is-on" : ""),
        "data-v":i, title:i + " sur 5" }, "★");
      b.addEventListener("mousedown", e => {
        e.preventDefault();
        task.score = task.score === i ? null : i;
        touch(task); save(); queueSync();
        editing = null; renderTable();
      });
      box.appendChild(b);
    }
    cellEl.replaceWith(box);
    box.setAttribute("tabindex", "0");
    box.focus();
    box.addEventListener("blur", () => { if (editing) { editing = null; renderTable(); } });
    editing = () => {};
    return;
  }

  const input = col.type === "date"
    ? el("input", { type:"date", class:"cell-editor" })
    : el(col.type === "long" ? "textarea" : "input", { class:"cell-editor", type:"text" });
  input.value = task[key] || "";

  cellEl.replaceWith(input);
  if (key === "collaboration") { input.id = "cell-collab"; input.after(proposerCollaborations(input, id)); }
  input.focus();
  if (input.select && col.type !== "date") input.select();

  function commit(moveNext) {
    const v = input.value.trim();
    if (v !== (task[key] || "")) {
      const avant = task[key];
      task[key] = v;
      if (key === "echeance") compterReport(task, avant);
      touch(task);
      save(); queueSync();
      if (key === "echeance" && !proposerJalons(id, avant) && v >= todayISO() && jourOff(v)) {
        const [mot, iso] = autreJour(v);
        toast(`« ${task.sujet || "Tâche"} » : échéance le ${frDate(v)}${mentionOff(v)}.`, "", iso && `${mot} au ${frDate(iso).slice(0, 5)}`, () => deplacerEcheance(id, iso));
      }
    }
    const target = moveNext ? nextCell(id, key) : null;
    renderTable();
    if (target) openEditorFor(target.id, target.key);
  }
  editing = commit;

  input.addEventListener("blur", () => { if (editing === commit) { editing = null; commit(false); } });
  input.addEventListener("keydown", e => {
    if (e.key === "Escape") { e.preventDefault(); editing = null; renderTable(); }
    else if (e.key === "Tab") { e.preventDefault(); editing = null; commit(!e.shiftKey); }
    else if (e.key === "Enter" && (col.type !== "long" || e.ctrlKey || e.metaKey)) {
      e.preventDefault(); editing = null; commit(false);
    }
  });
}
function nextCell(id, key) {
  const keys = visCols().map(c => c.key);
  const i = keys.indexOf(key);
  if (i < keys.length - 1) return { id, key:keys[i + 1] };
  const closed = data.settings.closedGroups || {};
  const list = filteredActives();
  const shown = STATUT_ORDER.filter(st => !closed[st])
    .flatMap(st => list.filter(t => (t.statut || "en-cours") === st));
  const pos = shown.findIndex(t => t.id === id);
  if (pos > -1 && pos < shown.length - 1) return { id:shown[pos + 1].id, key:keys[0] };
  return null;
}

/* ============================================================
   Créer / archiver / restaurer / supprimer
   ============================================================ */
function newTask(preset, modele) {
  /* Appelée aussi comme écouteur d'événement : on ignore alors l'événement reçu. */
  const extra = (preset && typeof preset === "object" && !(preset instanceof Event)) ? preset : {};
  const t = { id:uid(), date:todayISO(), sujet:"", collaboration:"", objectif:"",
              echeance:"", action:"", commentaire:"", rex:"",
              archived:false, deleted:false,
              ...taskDefaults(), ...extra,
              createdAt:new Date().toISOString(), updatedAt:new Date().toISOString() };
  data.tasks.unshift(t);
  modelePose = null;
  if (modele && typeof modele === "string") poserModele(t, modele);
  save(); queueSync();
  if ((data.settings.vue || "liste") === "liste") { data.settings.sortKey = "date"; data.settings.sortDir = "desc"; }
  renderView();
  openSheet(t.id, { isNew:true });
}

/* ============================================================
   Modèles de tâches
   Rangés avec les tâches (kind:"modele") : la synchronisation et les sauvegardes les emportent.
   Les dates sont gardées en nombre de jours depuis le début de la tâche.
   ============================================================ */
function contenuModele(t) {
  const debut = debutTache(t), delai = t.echeance ? ecartJours(debut, t.echeance) : null;
  return {
    sujet:t.sujet || "", collaboration:t.collaboration || "", objectif:t.objectif || "", action:t.action || "",
    commentaire:t.commentaire || "", statut:t.statut || "en-cours", tags:[...(t.tags || [])],
    recurrence:t.recurrence ? t.recurrence.freq : "", delai:delai !== null && delai >= 0 ? delai : null,
    etapes:(t.etapes || []).map(e => e.titre),
    jalons:jalonsDe(t).map(j => ({ titre:j.titre, jours:Math.max(0, ecartJours(debut, j.date)) })),
    liens:(t.liens || []).map(l => ({ ...l }))
  };
}
function enregistrerModele(t) {
  if (jalonEnAttente) jalonEnAttente();
  if (etapeEnAttente) etapeEnAttente();
  const nom = (t.sujet || "").trim();
  if (!nom) { toast("Donnez d'abord un sujet à la tâche.", "warn"); return; }
  const now = new Date().toISOString(), m = modeles().find(x => cleNom(x.sujet) === cleNom(nom));
  const avant = m ? m.modele : null;
  const cible = m || { id:"m" + uid(), kind:"modele", sujet:nom, createdAt:now };
  cible.modele = contenuModele(t); touch(cible);
  if (!m) data.tasks.unshift(cible);
  save(); queueSync();
  toast(`Modèle « ${cible.sujet} » ${m ? "mis à jour" : "enregistré"}.`, "ok", "Annuler", () => {
    if (avant) cible.modele = avant;
    else { cible.deleted = cible.sansRetour = true; cible.deletedAt = new Date().toISOString(); }
    touch(cible); save(); queueSync();
  });
}
function resumeModele(c) {
  return [c.etapes.length ? P.s(c.etapes.length, "étape") : "", c.jalons.length ? P.s(c.jalons.length, "jalon") : "",
    c.delai !== null ? (c.delai ? "échéance à " + P.s(c.delai, "jour") : "échéance le jour même") : ""].filter(Boolean).join(" · ");
}
/* Applique un modèle à la tâche en création. Ce qui a été saisi à la main n'est jamais remplacé. */
let modelePose = null;           // { tache, id, valeurs } : dernier modèle appliqué
function poserModele(t, id) {
  const m = modeles().find(x => x.id === id), c = m && m.modele, debut = debutTache(t);
  const valeurs = c ? {
    sujet:c.sujet, collaboration:c.collaboration, objectif:c.objectif, action:c.action, commentaire:c.commentaire,
    statut:c.statut, tags:[...c.tags], echeance:c.delai !== null ? ajoutJours(debut, c.delai) : "",
    recurrence:c.recurrence ? { freq:c.recurrence, count:0 } : null,
    etapes:c.etapes.map(titre => ({ id:uid(), titre, fait:false })),
    jalons:c.jalons.map(j => ({ id:uid(), titre:j.titre, date:ajoutJours(debut, j.jours), fait:false })),
    liens:copierLiens(c.liens)
  } : { sujet:"", collaboration:"", objectif:"", action:"", commentaire:"", statut:"en-cours", tags:[], echeance:"", recurrence:null, etapes:[], jalons:[], liens:[] };
  const ancien = modelePose && modelePose.tache === t.id ? modelePose.valeurs : {};
  const vide = (k, v) => v == null || v === "" || (Array.isArray(v) && !v.length) || (k === "statut" && v === "en-cours");
  Object.entries(valeurs).forEach(([k, v]) => { if (vide(k, t[k]) || JSON.stringify(t[k]) === ancien[k]) t[k] = v; });
  modelePose = { tache:t.id, id:c ? id : "", valeurs:Object.fromEntries(Object.entries(valeurs).map(([k, v]) => [k, JSON.stringify(v)])) };
  touch(t); save(); queueSync();
}
function choixModele(t) {
  const l = modeles();
  if (!l.length) return null;
  const pose = modelePose && modelePose.tache === t.id ? modelePose.id : "";
  const w = el("div", { class:"form-field" }), s = el("select", { id:"f-modele" });
  s.appendChild(el("option", { value:"" }, "Aucun"));
  l.forEach(m => s.appendChild(el("option", { value:m.id }, m.sujet)));
  s.value = pose;
  s.addEventListener("change", () => {
    if (jalonEnAttente) jalonEnAttente();
    if (etapeEnAttente) etapeEnAttente();
    poserModele(t, s.value);
    openSheet(t.id, { isNew:true });
    $("#f-sujet").select();
  });
  w.append(el("label", { for:"f-modele" }, "Partir d'un modèle"), s);
  const m = l.find(x => x.id === pose), info = m && resumeModele(m.modele);
  if (info) w.appendChild(el("p", { class:"cfg-note" }, info));
  return w;
}
function renderModeles() {
  const box = $("#modeles"), l = modeles();
  box.textContent = "";
  if (!l.length) box.appendChild(el("p", { class:"cfg-note" }, "Aucun modèle. Ouvrez une tâche type, puis « Enregistrer comme modèle » en bas de sa fiche."));
  l.forEach(m => {
    const d = el("div", { class:"dbl" }), nom = el("input", { type:"text", class:"modele-nom", "aria-label":"Nom du modèle", maxlength:"160" });
    nom.value = m.sujet;
    nom.addEventListener("change", () => { const v = nom.value.trim(); if (v) { m.sujet = v; touch(m); save(); queueSync(); } else nom.value = m.sujet; });
    const ut = el("button", { type:"button", class:"ghost-btn" }, "Utiliser"), rm = el("button", { type:"button", class:"link-btn" }, "Supprimer");
    ut.addEventListener("click", () => { closeCfg(); setView("taches"); newTask(null, m.id); });
    rm.addEventListener("click", () => {
      const poser = v => { if (v) { m.deleted = true; m.deletedAt = new Date().toISOString(); touch(m); } else retablir(m); save(); queueSync(); renderModeles(); renderCorbeille(); majEtatsCfg(); };
      poser(true);
      toast(`Modèle « ${m.sujet} » supprimé.`, "ok", "Annuler", () => poser(false));
    });
    const act = el("div", { class:"dbl-act" });
    act.append(ut, rm);
    d.appendChild(nom);
    const info = resumeModele(m.modele);
    if (info) d.appendChild(el("p", { class:"cfg-note" }, info));
    d.appendChild(act); box.appendChild(d);
  });
}

/* ---------- Corbeille (Réglages) ---------- */
let corbeilleEntiere = false;
function renderCorbeille() {
  const box = $("#corbeille"), l = corbeille(), vus = corbeilleEntiere ? l : l.slice(0, 10);
  box.textContent = "";
  $("#corbeille-vider").hidden = !l.length;
  if (!l.length) box.appendChild(el("li", { class:"cfg-note" }, "La corbeille est vide."));
  vus.forEach(t => {
    const li = el("li", { class:"corb-l" }), c = el("div"), nom = nomElement(t);
    c.append(el("b", {}, nom), el("small", {}, [t.kind === "note" ? "Note" : t.kind === "modele" ? "Modèle" : t.archived ? "Tâche archivée" : "Tâche",
      "supprimé" + (t.kind === "modele" ? "" : "e") + " le " + frDate(todayISO(t.deletedAt))].join(" · ")));
    const b = el("button", { type:"button", class:"ghost-btn", "aria-label":`Rétablir « ${nom} »` }, "Rétablir");
    b.addEventListener("click", () => {
      retablir(t); save(); queueSync(); renderAll(); renderCorbeille(); renderModeles(); renderDoublons();
      toast(`« ${nom} » ${t.kind === "modele" ? "rétabli" : "rétablie"}${t.kind === "note" ? " dans les notes" : t.kind ? "" : t.archived ? " dans les archives" : " dans les tâches"}.`, "ok");
      ($("#corbeille button") || $('[data-cfg="corbeille"] > summary')).focus();
    });
    li.append(c, b); box.appendChild(li);
  });
  if (l.length > vus.length) {
    const li = el("li"), b = el("button", { type:"button", class:"link-btn" }, `Afficher les ${l.length - vus.length} autres`);
    b.addEventListener("click", () => { corbeilleEntiere = true; renderCorbeille(); });
    li.appendChild(b); box.appendChild(li);
  }
}
function viderCorbeille() {
  const l = corbeille();
  if (!l.length || !confirm(`Effacer définitivement ${P.s(l.length, "élément")}, captures comprises${data.sync.enabled ? ", ici et sur vos autres appareils" : ""} ? Cette fois, rien ne pourra être rétabli.`)) return;
  $$("#toasts > .toast").forEach(x => x.fermer());          // un « Annuler » encore affiché n'aurait plus rien à rétablir
  l.forEach(effacerContenu);
  lastUndo = null;
  save(); oublierHistorique(); queueSync(); renderCorbeille(); majEtatsCfg();
  toast("Corbeille vidée.", "ok");
}

/* ============================================================
   Découper une tâche : chaque étape restante devient une tâche liée
   ============================================================ */
/* Échéances étalées d'aujourd'hui à la date finale, la dernière tombant ce jour-là. Un week-end est ramené au vendredi. */
function repartirEcheances(fin, n) {
  const today = todayISO(), jours = fin ? ecartJours(today, fin) : 0;
  return Array.from({ length:n }, (_, i) => {
    if (i === n - 1 || jours < 1) return fin || "";
    const d = ajoutJours(today, Math.max(1, Math.round(jours * (i + 1) / n))), v = jourTravaille(d, -1);
    return v > today ? v : d;
  });
}
const etapesRestantes = t => (t.etapes || []).filter(e => !e.fait);
function decouperTache(id) {
  const t = data.tasks.find(x => x.id === id), reste = t ? etapesRestantes(t) : [];
  if (!t || t.archived || reste.length < 2) return;
  const now = new Date().toISOString(), avant = { etapes:t.etapes, linkedTo:t.linkedTo, reports:t.reports };
  const dates = repartirEcheances(t.echeance, reste.length), reparties = dates.some(d => d !== dates[0]);
  const filles = reste.map((e, i) => ({
    id:uid(), date:todayISO(), sujet:e.titre + (t.sujet ? " · " + t.sujet : ""), collaboration:t.collaboration || "", objectif:t.objectif || "",
    echeance:dates[i], action:"", commentaire:"", rex:"", archived:false, deleted:false,
    ...taskDefaults(), tags:[...(t.tags || [])], linkedTo:[t.id], issueDe:t.id, createdAt:now, updatedAt:now
  }));
  data.tasks.unshift(...filles);
  t.etapes = t.etapes.filter(e => e.fait);
  t.linkedTo = [...(t.linkedTo || []), ...filles.map(f => f.id)];
  t.reports = 0;
  touch(t); save(); queueSync(); renderAll();
  toast(`« ${t.sujet || "Tâche"} » découpée en ${filles.length} tâches liées${reparties ? `, réparties jusqu'au ${frDate(t.echeance)}` : ""}.`, "ok", "Annuler", () => {
    const ids = new Set(filles.map(f => f.id));
    data.tasks.forEach(x => { if (ids.has(x.id)) { x.deleted = x.sansRetour = true; x.deletedAt = new Date().toISOString(); touch(x); } });
    const c = data.tasks.find(x => x.id === id);
    if (c) { c.etapes = avant.etapes; c.linkedTo = avant.linkedTo; c.reports = avant.reports; touch(c); }
    save(); queueSync(); renderAll();
  }, reparties ? ["Même date pour toutes", () => {
    const fin = dates[dates.length - 1];
    filles.forEach((f, i) => {
      const x = data.tasks.find(y => y.id === f.id);           // une date changée entre-temps est gardée
      if (x && !x.archived && !x.deleted && x.echeance === dates[i]) { x.echeance = fin; touch(x); }
    });
    save(); queueSync(); renderAll();
    toast(`Échéance au ${frDate(fin)} pour toutes.`, "ok");
  }] : undefined);
}

/* Duplication : tout est repris sauf l'historique propre à la tâche d'origine */
function duplicateTask(id) {
  const src = data.tasks.find(x => x.id === id);
  if (!src) return;
  const now = new Date().toISOString();
  const copy = {
    ...src,
    id: uid(),
    sujet: (src.sujet || "Sans sujet") + " (copie)",
    date: todayISO(),
    archived: false,
    archivedAt: undefined,
    deleted: false,
    deletedAt: undefined,
    rex: "",
    score: null,
    comments: [],
    linkedTo: [], issueDe: undefined,
    liens: copierLiens(src.liens),
    jalons: copierJalons(src, 0).filter(j => j.date >= todayISO()),   // la copie démarre aujourd'hui
    etapes: copierEtapes(src),
    captures: [],            // recopiées juste après, avec leurs propres identifiants
    notifiedFor: undefined,
    reports: 0,
    createdAt: now,
    updatedAt: now
  };
  data.tasks.unshift(copy);
  save(); queueSync();
  renderTable(); renderBoard();
  openSheet(copy.id);
  toast("Tâche dupliquée. Ajustez le sujet et l'échéance.", "ok");

  /* Les images sont copiées sous de nouveaux identifiants : retirer une capture
     de la copie ne doit pas l'effacer de l'original. */
  if (PJ() && (src.captures || []).length) {
    PJ().capturesDb.dupliquerVers(src.id, copy.id, PJ().liens.nouvelId).then(copies => {
      copy.captures = copies.map(c => ({ id:c.id, nom:c.nom, largeur:c.largeur, hauteur:c.hauteur,
        taille:c.taille, type:c.type, ajouteLe:c.ajouteLe }));
      touch(copy); save(); queueSync(); renderView();
      if (sheetId === copy.id) openSheet(copy.id);
    }).catch(() => {});
  }
}

/* Archive la tâche et rend la prochaine occurrence d'une tâche récurrente, sinon null */
function clore(t) {
  t.archived = true;
  t.archivedAt = new Date().toISOString();
  touch(t);
  if (!t.recurrence || !t.recurrence.freq) return null;
  const next = { ...t, id:uid(), archived:false, archivedAt:undefined,
                 rex:"", score:null, comments:[], linkedTo:[], issueDe:undefined,
                 liens:copierLiens(t.liens), captures:[], etapes:copierEtapes(t), notifiedFor:undefined, reports:0,
                 createdAt:new Date().toISOString(), updatedAt:new Date().toISOString() };
  const base = t.echeance || todayISO();
  const suivante = echeanceSuivante(base, t.recurrence);
  next.echeance = suivante.iso;
  next.jalons = copierJalons(t, ecartJours(base, suivante.iso));   // les jalons suivent la nouvelle échéance
  next.date = todayISO();
  next.recurrence = { ...t.recurrence, count:(t.recurrence.count||0) + 1, jour:suivante.jour };
  data.tasks.unshift(next);
  return next;
}
function archiveTask(id, sourceEl, depuis) {
  /* depuis : position du bouton quand l'archivage part d'une fiche déjà refermée */
  const t = data.tasks.find(x => x.id === id);
  if (!t) return;
  if (sourceEl) sourceEl.classList.add("is-on");
  if (sourceEl || depuis) burst(depuis || sourceEl.getBoundingClientRect());
  ding();
  const tr = $(`tr[data-id="${id}"]`);
  const finish = () => {
    const next = clore(t);
    const suite = next && { id:next.id, le:next.updatedAt };
    if (next) toast(`Tâche récurrente replanifiée au ${frDate(next.echeance)}${mentionOff(next.echeance)}.`, "ok");
    save(); queueSync();
    renderTable(); renderArchives(); renderBoard();
    const action = lastUndo = { type:"archive", id, suite };
    /* Le REX s'ouvre quand les éclats de cubes retombent */
    const eclats = (sourceEl || depuis) && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    proposerRex(t, action, eclats ? (tr ? 500 : 900) : 0);
  };
  if (tr) { tr.classList.add("is-leaving"); setTimeout(finish, 420); } else finish();
}
/* Prochaine échéance d'une tâche récurrente, au même quantième.
   Le 31 devient le dernier jour des mois plus courts, puis redevient le 31 ensuite. */
function echeanceSuivante(iso, rec) {
  const d = dateDe(iso);
  const pas = { mois:1, trimestre:3 }[rec.freq];
  if (!pas) return { iso: ajoutJours(iso, 7), jour: undefined };
  const dernier = (a, m) => new Date(a, m + 1, 0).getDate();
  const finDeMois = d.getDate() === dernier(d.getFullYear(), d.getMonth());
  const jour = finDeMois && rec.jour > d.getDate() ? rec.jour : d.getDate();
  const cible = new Date(d.getFullYear(), d.getMonth() + pas, 1);
  cible.setDate(Math.min(jour, dernier(cible.getFullYear(), cible.getMonth())));
  return { iso: isoLocal(cible), jour };
}

/* ---------- REX au moment de cocher ----------
   Une carte facultative, sans bloquer l'écran : ce qui est écrit est gardé au fil de la frappe. */
let rexOuvert = null;        // { t, action, minuteur, carte }
function toastArchivee(t, action) {
  toast(`« ${t.sujet || "Tâche"} » archivée.` + ((t.rex || "").trim() ? "" : " Pensez à écrire le REX."), "ok", "Annuler", () => undo(action));
}
function fermerRex(remplace) {
  const r = rexOuvert;
  if (!r) return;
  rexOuvert = null;
  clearTimeout(r.minuteur);
  if (r.carte) { r.carte.remove(); renderArchives(); }
  if (remplace && r.t.archived) toastArchivee(r.t, r.action);      // l'annulation reste possible
  setTimeout(() => proposerCloture(r.t), 0);      // après une éventuelle annulation de l'archivage
}
/* Dernière tâche liée terminée : on propose de clore la tâche d'origine, avec son REX */
function proposerCloture(t) {
  if (!t.archived || t.deleted) return false;
  const p = actives().find(x => (x.linkedTo || []).includes(t.id) && !etapesRestantes(x).length &&
    (l => l.includes(t) && l.every(y => y.archived))(tachesIssues(x)));
  if (p) toast(`Toutes les tâches issues de « ${p.sujet || "la tâche d'origine"} » sont terminées.`, "ok", "La clore", () => {
    const c = data.tasks.find(x => x.id === p.id);
    if (c && !c.archived && !c.deleted) archiveTask(c.id);
  });
  return !!p;
}
function proposerRex(t, action, attente) {
  fermerRex(true);
  if (data.settings.rexRapide === false || (t.rex || "").trim()) { toastArchivee(t, action); proposerCloture(t); return; }
  const r = rexOuvert = { t, action, carte:null };
  r.minuteur = setTimeout(() => {
    if (["#sheet-backdrop", "#cfg-backdrop", "#export-backdrop", "#synth-backdrop"].some(s => !$(s).hidden)) { fermerRex(true); return; }
    r.carte = carteRex(r);
    $("#toasts").appendChild(r.carte);
    /* Au clavier d'un ordinateur, on peut écrire tout de suite ; sur téléphone, le clavier ne surgit pas. */
    if (matchMedia("(hover: hover) and (pointer: fine)").matches) $("textarea", r.carte).focus({ preventScroll:true });
  }, attente);
}
function carteRex(r) {
  const t = r.t;
  const carte = el("section", { class:"rex-vite", role:"group", "aria-labelledby":"rv-titre" });
  const tete = el("div", { class:"rv-tete" });
  const tt = el("div");
  tt.append(el("p", { class:"rv-sur" }, "Tâche terminée · REX facultatif"), el("h3", { id:"rv-titre" }, t.sujet || "Sans sujet"));
  const annuler = el("button", { type:"button", class:"link-btn" }, "Annuler l'archivage");
  annuler.addEventListener("click", () => { fermerRex(); silencieux(() => undo(r.action)); });
  tete.append(tt, annuler);

  const champ = el("div", { class:"form-field is-rex" });
  champ.appendChild(el("label", { for:"rv-texte" }, labelOf("rex")));
  const ta = el("textarea", { id:"rv-texte", rows:"3", placeholder:"Ce qui a marché, ce que je referais autrement." });
  ta.addEventListener("input", () => { t.rex = ta.value; touch(t); save(); queueSync(); });
  champ.appendChild(ta);

  const pied = el("div", { class:"rv-pied" });
  const tard = el("button", { type:"button", class:"ghost-btn" }, "Plus tard");
  const ok = el("button", { type:"button", class:"primary-btn" }, "Enregistrer");
  tard.addEventListener("click", () => fermerRex());
  ok.addEventListener("click", () => { fermerRex(); if ((t.rex || "").trim()) toast("REX enregistré dans les archives.", "ok"); });
  pied.append(tard, ok);
  carte.addEventListener("keydown", e => {
    if (e.key === "Escape") { e.stopPropagation(); fermerRex(); }
    else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); ok.click(); }
  });
  const c = cols().find(x => x.key === "score");
  carte.append(tete, champ);
  if (c) carte.appendChild(sheetScore(t, c, false));
  carte.appendChild(pied);
  return carte;
}

function restoreTask(id) {
  const t = data.tasks.find(x => x.id === id);
  if (!t) return;
  t.archived = false; delete t.archivedAt;
  retablir(t);
  save(); queueSync(); renderTable(); renderArchives(); renderBoard();
  toast(`« ${t.sujet || "Tâche"} » réactivée.`, "ok");
}
function deleteTask(id) {
  const t = data.tasks.find(x => x.id === id);
  if (!t) return;
  t.deleted = true;
  t.deletedAt = new Date().toISOString();
  touch(t);
  save(); queueSync(); renderTable(); renderArchives(); renderBoard();
  const action = lastUndo = { type:"delete", id };
  toast(`« ${t.sujet || "Tâche"} » supprimée.`, "warn", "Annuler", () => undo(action));
}
/* action : ce que propose d'annuler le message cliqué, même si autre chose a été fait depuis */
function undo(action) {
  const a = action || lastUndo;
  if (!a) return;
  if (a.type === "archive") {
    /* La prochaine occurrence créée par l'archivage s'en va aussi, sauf si elle a déjà été modifiée. */
    const s = a.suite && data.tasks.find(x => x.id === a.suite.id);
    if (s && !s.deleted && s.updatedAt === a.suite.le) { s.deleted = s.sansRetour = true; s.deletedAt = new Date().toISOString(); touch(s); }
    restoreTask(a.id);
  }
  else if (a.type === "delete") {
    const t = data.tasks.find(x => x.id === a.id);
    if (t) {
      retablir(t);
      save(); queueSync(); renderTable(); renderArchives(); renderBoard();
      toast("Tâche rétablie.", "ok");
    }
  }
  lastUndo = null;
}

/* Éclats à l'archivage : cubes en volume, ou carrés plats si le poste ne suit pas */
function burst(r) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (window.TAFIntro3D && window.TAFIntro3D.burst(r.left + r.width / 2, r.top + r.height / 2)) return;
  const wrap = el("div", { class:"burst" });
  wrap.style.left = (r.left + r.width / 2) + "px";
  wrap.style.top = (r.top + r.height / 2) + "px";
  const palette = [PCOUL.marque, "#FFFFFF", "#000000", PCOUL.marque, "#8F8F8F"];
  for (let i = 0; i < 12; i++) {
    const p = el("i");
    const ang = (Math.PI * 2 * i) / 12 + Math.random();
    const dist = 42 + Math.random() * 46;
    p.style.background = palette[i % palette.length];
    p.style.setProperty("--bx", Math.cos(ang) * dist + "px");
    p.style.setProperty("--by", Math.sin(ang) * dist + "px");
    p.style.setProperty("--br", (Math.random() * 320 - 160) + "deg");
    p.style.animation = `burstOut ${520 + Math.random() * 260}ms cubic-bezier(.2,.8,.3,1) forwards`;
    wrap.appendChild(p);
  }
  document.body.appendChild(wrap);
  setTimeout(() => wrap.remove(), 900);
}
let audioCtx = null;
function ding() {
  if (!data.settings.sound) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const now = audioCtx.currentTime;
    [880, 1318.5].forEach((f, i) => {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = "sine"; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, now + i * 0.09);
      g.gain.exponentialRampToValueAtTime(0.16, now + i * 0.09 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.09 + 0.22);
      o.connect(g); g.connect(audioCtx.destination);
      o.start(now + i * 0.09); o.stop(now + i * 0.09 + 0.25);
    });
  } catch (e) { /* audio indisponible */ }
}

/* ============================================================
   Panneau détail
   ============================================================ */
let sheetId = null, sheetIsNew = false, sheetSession = 0;
const datesJalons = t => jalonsDe(t).map(j => j.id + j.date).join();
let echeanceOuverte = null;      // { id, echeance, jalons } à l'ouverture de la fiche : un report se compte à la fermeture
function cloreEcheance() {
  const o = echeanceOuverte, t = o && data.tasks.find(x => x.id === o.id);
  echeanceOuverte = null;
  if (!t || t.archived || t.deleted || !o.echeance || !t.echeance || t.echeance === o.echeance) return;
  if (t.echeance > o.echeance) { compterReport(t, o.echeance); touch(t); save(); queueSync(); }
  if (datesJalons(t) === o.jalons) proposerJalons(t.id, o.echeance);     // jalons déjà retouchés à la main : on n'insiste pas
}
let ouvrirPlus = null;                   // déplie les détails d'une nouvelle tâche
let sheetPJ = null, sheetRex = null;     // modules montés dans la fiche ouverte

function demonterPJ() {
  if (sheetPJ) { sheetPJ.detruire(); sheetPJ = null; }
  if (sheetRex) { sheetRex.detruire(); sheetRex = null; }
}

/* Liens internet, captures d'écran et, pour une tâche archivée, le choix avant / après du REX */
function buildSheetPJ(t, body) {
  if (!PJ()) return;
  body.appendChild(el("div", { class:"sheet-divider" }, "Liens et captures"));
  const zone = el("div", { class:"form-field sheet-pj" });
  body.appendChild(zone);
  const zoneRex = t.archived ? el("div", { class:"form-field sheet-pj-rex" }) : null;
  if (zoneRex) body.appendChild(zoneRex);

  const monterRex = () => {
    if (!zoneRex || !PJ().rexCaptures) return;
    if (sheetRex) sheetRex.detruire();
    sheetRex = PJ().rexCaptures.monter(zoneRex, { tache:t, onChange: changement });
  };
  function changement() {
    if (ouvrirPlus) ouvrirPlus();
    touch(t); save(); queueSync();
    monterRex();               // la liste avant / après suit les captures ajoutées ou retirées
  }
  sheetPJ = PJ().piecesJointes.monter(zone, { tache:t, onChange: changement });
  monterRex();
}

function openSheet(id, opts) {
  const t = data.tasks.find(x => x.id === id);
  if (!t) return;
  fermerRex();
  demonterPJ();
  cloreEcheance();
  sheetId = id;
  sheetIsNew = !!(opts && opts.isNew);
  sheetSession++;
  echeanceOuverte = sheetIsNew ? null : { id, echeance:t.echeance, jalons:datesJalons(t) };
  $("#sheet-eyebrow").textContent = sheetIsNew
    ? "Nouvelle tâche"
    : t.archived
      ? "Archivée le " + frDate(jourClos(t)) + " · REX"
      : "Tâche · créée le " + frDate(t.date || String(t.createdAt || "").slice(0, 10)) + (t.reports ? ` · reportée ${t.reports} fois` : "");
  $("#sheet-title").textContent = t.sujet || "Nouvelle tâche";

  const body = $("#sheet-body");
  body.innerHTML = "";
  const col = k => cols().find(c => c.key === k);
  const ordre = ["sujet", "statut", "collaboration", "echeance", "date", "score", "tags", "objectif", "action", "etapes", "commentaire", "rex"];
  const demi = { collaboration:1, echeance:1, date:1, score:1 };
  /* À la création : l'essentiel d'abord, le reste dans un volet dont l'état est retenu */
  const plus = sheetIsNew ? el("div", { class:"sheet-plus", id:"sheet-plus" }) : null;
  const suite = plus || body;
  ouvrirPlus = null;
  if (plus) {
    const cm = choixModele(t);
    if (cm) body.appendChild(cm);
    ["sujet", "collaboration", "echeance", "action"].forEach(k => { const c = col(k); if (c) body.appendChild(sheetField(t, c, !!demi[k])); });
    body.appendChild(sheetSimilaires(t));
    const bt = el("button", { type:"button", class:"plus-btn", "aria-controls":"sheet-plus" });
    bt.append(el("b"), el("small", {}, "Statut, tags, objectif, étapes, jalons, liens et captures, récurrence…"));
    const poser = ouvert => {
      plus.hidden = !ouvert;
      bt.setAttribute("aria-expanded", String(ouvert));
      bt.firstChild.textContent = ouvert ? "Moins de détails" : "Plus de détails";
    };
    bt.addEventListener("click", () => { data.settings.ficheDetails = plus.hidden; save(); poser(plus.hidden); });
    ouvrirPlus = () => poser(true);          // une capture collée déplie le volet, sans changer la préférence
    poser(!!data.settings.ficheDetails);
    body.append(bt, plus);
  }

  ordre.forEach(k => {
    if (plus && ["sujet", "collaboration", "echeance", "action"].includes(k)) return;
    if (k === "tags") { suite.appendChild(sheetTags(t)); if (!t.archived && !plus) suite.appendChild(sheetSimilaires(t)); return; }
    if (k === "etapes") { suite.appendChild(sheetEtapes(t)); return; }
    const c = col(k);
    if (!c) return;
    if (c.type === "statut") suite.appendChild(sheetStatut(t, c));
    else if (c.type === "score") suite.appendChild(sheetScore(t, c, true));
    else suite.appendChild(sheetField(t, c, !!demi[k]));
  });
  /* Colonnes éventuellement ajoutées plus tard */
  cols().filter(c => !ordre.includes(c.key)).forEach(c => suite.appendChild(sheetField(t, c, false)));

  buildSheetJalons(t, suite);
  buildSheetPJ(t, suite);

  suite.appendChild(el("div", { class:"sheet-divider" }, "Compléments"));
  buildSheetExtra(t, suite);

  $("#sheet-archive").hidden = !!t.archived || sheetIsNew;
  $("#sheet-restore").hidden = !t.archived;
  $("#sheet-duplicate").hidden = sheetIsNew;
  $("#sheet-print").hidden = sheetIsNew;
  $("#sheet-validate").textContent = sheetIsNew ? "Créer la tâche" : "Valider";
  $("#sheet-backdrop").hidden = false;
  document.body.style.overflow = "hidden";
  body.scrollTop = 0;

  /* Sur une nouvelle tâche, le curseur se pose directement dans le sujet */
  if (sheetIsNew) {
    const f = $("#f-sujet");
    if (f) f.focus();
  }
}

/* Champ texte, date ou long de la fiche */
function sheetField(t, c, half) {
  const wrap = el("div", { class:"form-field" + (half ? " half" : "") + (c.key === "rex" ? " is-rex" : "") });
  wrap.appendChild(el("label", { for:"f-" + c.key }, c.label));
  let f;
  if (c.type === "date") f = el("input", { type:"date", id:"f-" + c.key });
  else if (c.type === "long") f = el("textarea", { id:"f-" + c.key, rows: c.key === "objectif" ? "2" : "3" });
  else f = el("input", { type:"text", id:"f-" + c.key });
  f.value = t[c.key] || "";
  if (c.key === "rex") f.placeholder = "Ce qui a marché, ce qu'on refait, ce qu'on évite la prochaine fois.";

  let badge = null;
  const off = el("p", { class:"off-note", role:"status", hidden:"" });
  const majOff = () => {
    const o = !t.archived && f.value >= todayISO() && jourOff(f.value);
    off.hidden = !o; off.textContent = "";
    if (!o) return;
    const [mot, iso] = autreJour(f.value);
    off.append((o.k === "ferie" ? "Jour férié : " + o.nom : o.nom === "Congés" ? "Pendant vos congés" : "Congés : " + o.nom) + ". ");
    if (!iso) return;
    const b = el("button", { type:"button", class:"link-btn" }, `${mot} au ${dateLongue(iso).replace(/ \d{4}$/, "")}`);
    b.addEventListener("click", () => { f.value = iso; f.dispatchEvent(new Event("input")); f.dispatchEvent(new Event("change")); f.focus(); });
    off.appendChild(b);
  };
  if (c.key === "echeance") {
    const line = el("div", { class:"field-inline" });
    badge = el("span");
    line.append(f, badge);
    wrap.append(line, off);
  } else wrap.appendChild(f);

  /* Même nom écrit autrement : on le signale, sans corriger d'office */
  let majVariante = null;
  if (c.key === "collaboration") {
    wrap.appendChild(proposerCollaborations(f, t.id));
    const connues = collaborationsConnues(t.id);
    const v = el("button", { type:"button", class:"link-btn variante", hidden:"" });
    v.addEventListener("click", () => { f.value = v.dataset.nom; f.dispatchEvent(new Event("input")); f.focus(); });
    majVariante = () => {
      const saisi = f.value.trim();
      const x = saisi && connues.find(k => k.cle === sansAccent(saisi) && k.nom !== saisi);
      v.hidden = !x;
      if (x) { v.dataset.nom = x.nom; v.textContent = "Déjà écrit « " + x.nom + " » ailleurs : utiliser ce nom"; }
    };
    majVariante();
    wrap.appendChild(v);
  }

  const majBadge = () => {
    if (!badge) return;
    const r = relOf(f.value);
    badge.className = r ? r.cls : "";
    badge.textContent = r ? r.label : "";
    majOff();
  };
  majBadge();
  f.addEventListener("input", () => {
    t[c.key] = f.value;
    touch(t); save(); queueSync();
    if (c.key === "sujet") $("#sheet-title").textContent = f.value || "Nouvelle tâche";
    if (majVariante) majVariante();
    if (majSimilaires && (c.key === "sujet" || c.key === "collaboration")) majSimilaires();
    majBadge();
  });
  return wrap;
}

/* REX qui resservent : les archives ayant la même collaboration ou un tag en commun.
   Un mot du sujet partagé ne suffit pas, mais il fait remonter le REX. */
let majSimilaires = null;
function rexSimilaires(t) {
  const noms = v => String(v || "").split(/[,;/&+]|\bet\b/).map(x => sansAccent(x).trim()).filter(Boolean);
  const mots = v => new Set(sansAccent(v).split(/[^a-z0-9]+/).filter(m => m.length > 3));
  const mesNoms = noms(t.collaboration), mesTags = (t.tags || []).map(sansAccent), mesMots = mots(t.sujet);
  if (!mesNoms.length && !mesTags.length) return [];
  return archived().filter(a => a.id !== t.id && (a.rex || "").trim()).map(a => {
    const communs = (a.tags || []).filter(tg => mesTags.includes(sansAccent(tg)));
    const collab = noms(a.collaboration).some(n => mesNoms.includes(n));
    const proches = [...mots(a.sujet)].filter(m => mesMots.has(m)).length;
    return { a, communs, collab, pts: communs.length * 3 + (collab ? 2 : 0) + ((communs.length || collab) ? proches : 0) };
  }).filter(x => x.pts > 0)
    .sort((x, y) => y.pts - x.pts || String(y.a.archivedAt || "").localeCompare(String(x.a.archivedAt || "")));
}
function sheetSimilaires(t) {
  const box = el("section", { class:"sim", "aria-label":"REX passés utiles" });
  majSimilaires = () => {
    const tous = rexSimilaires(t), liste = tous.slice(0, 3);
    const ouverts = $$("details[open]", box).map(d => d.dataset.id);
    box.hidden = !liste.length;
    box.innerHTML = "";
    if (!liste.length) return;
    box.appendChild(el("p", { class:"sim-t" }, "Déjà vécu · " + tous.length + " REX" + (tous.length > liste.length ? ", les " + liste.length + " plus proches" : "")));
    liste.forEach(({ a, communs, collab }) => {
      const d = el("details", { class:"sim-i", "data-id":a.id });
      if (ouverts.includes(a.id)) d.open = true;
      const s = el("summary");
      const txt = el("span", { class:"sim-s" });
      txt.append(el("b", {}, a.sujet || "Sans sujet"),
                 el("small", {}, [collab ? a.collaboration : "", ...communs.map(x => "tag " + x), "clos le " + frDate(jourClos(a))].filter(Boolean).join(" · ")),
                 el("span", { class:"sim-x" }, a.rex.trim()));
      s.appendChild(txt);
      d.append(s, el("p", { class:"sim-rex" }, a.rex.trim()));
      box.appendChild(d);
    });
  };
  majSimilaires();
  return box;
}

/* Étapes à cocher : Entrée ajoute, plusieurs lignes collées donnent plusieurs étapes */
let etapeEnAttente = null;     // ajoute une étape tapée mais restée sans Entrée
function sheetEtapes(t) {
  const wrap = el("div", { class:"form-field etp-field" });
  const lab = el("label", { for:"e-titre" });
  const jauge = el("div", { class:"etp-jauge", "aria-hidden":"true" });
  const ul = el("ul", { class:"etp-list" });
  const change = () => { touch(t); save(); queueSync(); entete(); };
  const entete = () => {
    const a = avancement(t);
    lab.textContent = "Étapes" + (a ? ` · ${a.n} sur ${a.sur}` : "");
    jauge.hidden = !a;
    jauge.style.setProperty("--p", a ? Math.round(a.n / a.sur * 100) + "%" : "0%");
    const n = etapesRestantes(t).length;
    dec.hidden = sheetIsNew || !!t.archived || n < 2;
    dec.textContent = `Découper en ${n} tâches`;
  };
  const dec = el("button", { type:"button", class:"link-btn etp-decouper", title:"Chaque étape restante devient une tâche liée à celle-ci" });
  dec.addEventListener("click", () => { closeSheet(); decouperTache(t.id); });
  const rendre = () => {
    ul.innerHTML = "";
    (t.etapes || []).forEach(e => {
      const li = el("li", { class:"etp-item" + (e.fait ? " is-fait" : "") });
      const ck = el("input", { type:"checkbox", "aria-label":`Étape « ${e.titre} » faite` });
      ck.checked = !!e.fait;
      ck.addEventListener("change", () => { e.fait = ck.checked; li.classList.toggle("is-fait", e.fait); change(); });
      const ti = el("input", { type:"text", "aria-label":"Intitulé de l'étape", maxlength:"160" });
      ti.value = e.titre;
      ti.addEventListener("input", () => { if (ti.value.trim()) { e.titre = ti.value.trim(); change(); } });
      ti.addEventListener("blur", () => { ti.value = e.titre; });
      ti.addEventListener("keydown", ev => { if (ev.key === "Enter") { ev.preventDefault(); nt.focus(); } });
      const rm = el("button", { type:"button", class:"note-x", title:"Retirer l'étape", "aria-label":`Retirer l'étape « ${e.titre} »` }, "✕");
      rm.addEventListener("click", () => { t.etapes = (t.etapes || []).filter(x => x.id !== e.id); change(); rendre(); nt.focus(); });
      li.append(ck, ti, rm);
      ul.appendChild(li);
    });
    entete();
  };
  const nt = el("input", { type:"text", id:"e-titre", placeholder:"Ajouter une étape, puis Entrée", autocomplete:"off", maxlength:"160" });
  const ajouter = texte => {
    const l = String(texte).split(/\r?\n/).map(x => x.replace(/^\s*[-•*☐]\s+/, "").trim().slice(0, 160)).filter(Boolean);
    if (!l.length) return;
    t.etapes = [...(t.etapes || []), ...l.map(titre => ({ id:uid(), titre, fait:false }))];
    nt.value = "";
    change(); rendre();
  };
  nt.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); ajouter(nt.value); } });
  nt.addEventListener("paste", e => {
    const txt = (e.clipboardData || window.clipboardData).getData("text");
    if (/\n/.test(txt.trim())) { e.preventDefault(); ajouter(nt.value + txt); }
  });
  etapeEnAttente = () => ajouter(nt.value);
  rendre();
  wrap.append(lab, jauge, ul, nt, dec);
  return wrap;
}

/* Jalons : dates clés de la tâche (comité, livraison…), posées en losanges sur la frise */
let jalonEnAttente = null;     // valide une saisie complète restée sans clic sur « Ajouter »
function buildSheetJalons(t, body) {
  body.appendChild(el("div", { class:"sheet-divider" }, "Jalons"));
  const wrap = el("div", { class:"form-field jal-field" });
  const ul = el("ul", { class:"jal-list" });
  const change = () => { touch(t); save(); queueSync(); };

  const rendre = () => {
    ul.innerHTML = "";
    const liste = jalonsDe(t);
    liste.forEach(j => {
      const li = el("li", { class:"jal-item" + (j.fait ? " is-fait" : "") });
      const ck = el("input", { type:"checkbox", "aria-label":`Jalon « ${j.titre} » atteint`, title:"Jalon atteint" });
      ck.checked = !!j.fait;
      const ti = el("input", { type:"text", "aria-label":"Intitulé du jalon", maxlength:"80" });
      ti.value = j.titre;
      const da = el("input", { type:"date", "aria-label":`Date du jalon « ${j.titre} »` });
      da.value = j.date;
      const rel = el("span");
      const maj = () => {
        const r = j.fait ? null : relOf(j.date);
        rel.className = r ? r.cls : "jal-ok";
        const o = r && r.k !== "late" && jourOff(j.date);
        rel.textContent = r ? (r.k === "late" ? "date passée" : r.label + (o ? (o.k === "ferie" ? " · férié" : " · congés") : "")) : "atteint";
        rel.title = o ? o.nom : "";
      };
      maj();
      ck.addEventListener("change", () => { j.fait = ck.checked; li.classList.toggle("is-fait", j.fait); change(); maj(); });
      ti.addEventListener("input", () => { j.titre = ti.value.trim() || "Jalon"; change(); });
      da.addEventListener("change", () => { if (!da.value) { da.value = j.date; return; } j.date = da.value; j.notifiedFor = undefined; change(); maj(); });
      const rm = el("button", { type:"button", class:"note-x", title:"Retirer le jalon", "aria-label":`Retirer le jalon « ${j.titre} »` }, "✕");
      rm.addEventListener("click", () => { t.jalons = (t.jalons || []).filter(x => x.id !== j.id); change(); rendre(); nt.focus(); });
      li.append(ck, ti, da, rel, rm);
      ul.appendChild(li);
    });
    if (!liste.length) ul.appendChild(el("li", { class:"cfg-note" }, "Aucun jalon. Ajoutez les dates clés : elles apparaissent en losanges sur la frise et dans le calendrier."));
  };

  const add = el("div", { class:"jal-add" });
  const nt = el("input", { type:"text", id:"j-titre", placeholder:"Comité, livraison, recette…", "aria-label":"Intitulé du nouveau jalon", maxlength:"80", list:"jalons-connus", autocomplete:"off" });
  const nd = el("input", { type:"date", id:"j-date", "aria-label":"Date du nouveau jalon" });
  const dl = el("datalist", { id:"jalons-connus" });
  [...new Set(["Comité", "Livraison", "Recette", "Réunion", ...live().flatMap(x => (x.jalons || []).map(j => j.titre))])]
    .forEach(v => dl.appendChild(el("option", { value:v })));
  const bt = el("button", { type:"button", class:"ghost-btn jal-btn" }, "Ajouter");
  const ajouter = () => {
    if (!nd.value) { nd.focus(); return; }
    t.jalons = [...(t.jalons || []), { id:uid(), titre:nt.value.trim() || "Jalon", date:nd.value, fait:false }];
    nt.value = ""; nd.value = "";
    change(); rendre(); nt.focus();
  };
  bt.addEventListener("click", ajouter);
  [nt, nd].forEach(i => i.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); ajouter(); } }));
  jalonEnAttente = () => { if (nt.value.trim() && nd.value) ajouter(); };
  add.append(nt, nd, bt, dl);
  rendre();
  wrap.append(ul, add);
  body.appendChild(wrap);
}

/* Statut en boutons, comme dans le filtre de la liste */
function sheetStatut(t, c) {
  const wrap = el("div", { class:"form-field" });
  wrap.appendChild(el("span", { class:"lbl", id:"lbl-statut" }, c.label));
  const grp = el("div", { class:"seg-group", role:"group", "aria-labelledby":"lbl-statut" });
  STATUT_ORDER.forEach(k => {
    const b = el("button", { type:"button", class:"seg", "aria-pressed": String((t.statut || "en-cours") === k) }, STATUTS[k].label);
    b.addEventListener("click", () => {
      t.statut = k; touch(t); save(); queueSync();
      $$(".seg", grp).forEach(x => x.setAttribute("aria-pressed", String(x === b)));
      renderView();
    });
    grp.appendChild(b);
  });
  wrap.appendChild(grp);
  return wrap;
}

/* Difficulté : cinq étoiles */
function sheetScore(t, c, half) {
  const wrap = el("div", { class:"form-field" + (half ? " half" : "") });
  wrap.appendChild(el("span", { class:"lbl" }, c.label));
  const row = el("div", { class:"score-row" });
  const note = el("span", { class:"score-note" }, t.score ? t.score + " / 5" : "Non noté");
  for (let i = 1; i <= 5; i++) {
    const b = el("button", { type:"button", class:"star-btn" + (i <= (t.score || 0) ? " is-on" : ""), "aria-label":"Note " + i + " sur 5" }, "★");
    b.addEventListener("click", () => {
      t.score = t.score === i ? null : i;
      touch(t); save(); queueSync();
      $$(".star-btn", row).forEach((x, j) => x.classList.toggle("is-on", j < (t.score || 0)));
      note.textContent = t.score ? t.score + " / 5" : "Non noté";
    });
    row.appendChild(b);
  }
  row.appendChild(note);
  wrap.appendChild(row);
  return wrap;
}

/* Tags en étiquettes : Entrée ou virgule pour ajouter, croix pour retirer */
function sheetTags(t) {
  const wrap = el("div", { class:"form-field" });
  wrap.appendChild(el("label", { for:"s-tags" }, "Tags"));
  const row = el("div", { class:"tag-edit" });
  const input = el("input", { type:"text", id:"s-tags", class:"tag-add", placeholder:"+ Ajouter", list:"tags-connus", autocomplete:"off" });
  const dl = el("datalist", { id:"tags-connus" });
  [...new Set(live().flatMap(x => x.tags || []))].sort((a, b) => a.localeCompare(b, "fr"))
    .forEach(tg => dl.appendChild(el("option", { value:tg })));
  const changed = () => { touch(t); save(); queueSync(); refreshTagSelects(); if (majSimilaires) majSimilaires(); };
  const render = () => {
    $$(".tag-chip", row).forEach(n => n.remove());
    (t.tags || []).forEach(tg => {
      const chip = el("span", { class:tagCls(tg) }, tg);
      const x = el("button", { type:"button", class:"tag-x", "aria-label":"Retirer le tag " + tg });
      x.innerHTML = ICO.x;
      x.addEventListener("click", () => { t.tags = (t.tags || []).filter(v => v !== tg); changed(); render(); input.focus(); });
      chip.appendChild(x);
      row.insertBefore(chip, input);
    });
  };
  const ajouter = () => {
    const vals = input.value.split(",").map(v => v.trim()).filter(Boolean);
    if (!vals.length) return;
    t.tags = [...new Set([...(t.tags || []), ...vals])];
    input.value = "";
    changed(); render();
  };
  input.addEventListener("keydown", e => {
    if (e.key === "Enter" || e.key === ",") { e.preventDefault(); ajouter(); }
    else if (e.key === "Backspace" && !input.value && (t.tags || []).length) {
      t.tags = t.tags.slice(0, -1); changed(); render();
    }
  });
  input.addEventListener("blur", ajouter);
  row.append(input, dl);
  render();
  wrap.appendChild(row);
  return wrap;
}

/* Validation : une nouvelle tâche restée entièrement vide est abandonnée */
function validateSheet() {
  if (jalonEnAttente) jalonEnAttente();
  if (etapeEnAttente) etapeEnAttente();
  const t = data.tasks.find(x => x.id === sheetId);
  if (t && sheetIsNew) {
    const keys = ["sujet","collaboration","objectif","echeance","action","commentaire","rex"];
    if (keys.every(k => !String(t[k] || "").trim()) && !aDuContenu(t)) {
      t.deleted = true; t.deletedAt = new Date().toISOString(); touch(t);
      save(); queueSync();
      closeSheet();
      toast("Tâche vide abandonnée.", "warn");
      return;
    }
    toast(`« ${t.sujet || "Tâche"} » créée.`, "ok");
  }
  closeSheet();
}
function closeSheet() {
  if (jalonEnAttente) { jalonEnAttente(); jalonEnAttente = null; }
  if (etapeEnAttente) { etapeEnAttente(); etapeEnAttente = null; }
  majSimilaires = null;
  demonterPJ();
  cloreEcheance();
  $("#sheet-backdrop").hidden = true;
  document.body.style.overflow = "";
  sheetId = null;
  sheetIsNew = false;
  renderTable(); renderArchives(); renderBoard();
}

/* ============================================================
   Archives / REX
   ============================================================ */
function renderArchives() {
  const list = filteredArchives();
  const box = $("#rex-list");
  box.innerHTML = "";
  $("#empty-archives").hidden = list.length > 0;
  renderRexSeg();

  list.forEach((t, i) => {
    const card = el("article", { class:"rex-card", "data-id":t.id });
    card.style.animationDelay = Math.min(i * 30, 400) + "ms";

    /* Colonne de gauche : le contexte */
    const side = el("div", { class:"rex-side" });
    if ((t.tags || []).length) {
      const tr = el("div", { class:"tag-row" });
      t.tags.forEach(tg => tr.appendChild(el("span", { class:tagCls(tg) }, tg)));
      side.appendChild(tr);
    }
    const info = (label, valeur) => {
      const d = el("div");
      d.append(el("span", { class:"ml" }, label));
      if (valeur instanceof Node) d.appendChild(valeur); else d.append(valeur);
      side.appendChild(d);
    };
    info(labelOf("collaboration"), t.collaboration || "—");
    const lt = leadTime(t);
    const fin = jourClos(t);
    const duree = el("span");
    if (lt !== null) duree.appendChild(el("strong", {}, lt + (lt > 1 ? " jours" : " jour")));
    duree.append((lt !== null ? " · " : "") + "du " + frDate(t.date) + " au " + frDate(fin));
    info("Durée", duree);
    let ech = "sans échéance";
    if (t.echeance && fin) {
      const ecart = Math.round((new Date(fin + "T00:00:00") - new Date(t.echeance + "T00:00:00")) / 864e5);
      ech = ecart <= 0 ? "tenue (" + frDate(t.echeance) + ")" : "dépassée de " + ecart + " j";
    }
    info("Échéance", ech);
    if (t.score) info("Difficulté", "★".repeat(t.score) + "☆".repeat(5 - t.score));
    card.appendChild(side);

    /* Colonne principale : le REX */
    const main = el("div", { class:"rex-main" });
    const top = el("div", { class:"rex-top" });
    if (selection) {
      const ck = el("input", { type:"checkbox", class:"sel-box", "aria-label":"Sélectionner « " + (t.sujet || "cette tâche") + " »" });
      ck.checked = selection.has(t.id);
      card.classList.toggle("is-sel", ck.checked);
      top.appendChild(ck);
    }
    const h = el("h3", { class:"rex-sujet" });
    h.appendChild(el("button", { type:"button", "data-act":"open" }, t.sujet || "Sans sujet"));
    const links = el("div", { class:"rex-links" });
    links.append(el("button", { type:"button", class:"link-btn", "data-act":"open" }, "Modifier"),
                 el("button", { type:"button", class:"link-btn", "data-act":"restore" }, "Réactiver"));
    top.append(h, links);
    main.appendChild(top);

    if (t.objectif) {
      const o = el("p", { class:"rex-obj" });
      o.append(el("strong", {}, labelOf("objectif") + " · "), t.objectif);
      main.appendChild(o);
    }
    const ou = trouveDans(t, filters.qArch, [t.sujet, t.collaboration, t.objectif, t.rex, ...(t.tags || [])].join(" "));
    if (ou) main.appendChild(ou);
    const aDesCaptures = PJ() && (t.captures || []).length;
    if ((t.rex || "").trim()) {
      main.appendChild(el("div", { class:"rex-text" }, t.rex));
    } else {
      const todo = el("div", { class:"rex-todo" });
      const txt = el("span");
      txt.append(el("strong", {}, "REX à rédiger."), el("span", { class:"muted" }, " Deux lignes suffisent, tant que c'est encore frais."));
      todo.append(txt, el("button", { type:"button", class:"dark-btn", "data-act":"open" }, "Écrire le REX"));
      if (aDesCaptures && !PJ().rexCaptures.aDesCapturesRex(t)) {
        todo.appendChild(el("button", { type:"button", class:"ghost-btn", "data-act":"open" }, "Choisir avant / après"));
      }
      main.appendChild(todo);
    }
    if (PJ() && PJ().rexCaptures.aDesCapturesRex(t)) {
      const slot = el("div", { class:"rex-captures" });
      main.appendChild(slot);
      PJ().rexCaptures.affichage(t).then(b => slot.appendChild(b));
    }
    card.appendChild(main);
    box.appendChild(card);
  });
  const sans = list.filter(t => !(t.rex || "").trim()).length;
  $("#btn-suite").hidden = !sans;
  $("#btn-suite").textContent = sans > 1 ? `Écrire les ${sans} REX` : "Écrire le REX";
  if (view === "archives") renderBarreSelection();
}
function leadTime(t) {
  if (!t.date || !t.archivedAt) return null;
  const a = new Date(t.date + "T00:00:00"), b = new Date(t.archivedAt);
  const d = Math.round((b - a) / 864e5);
  return d >= 0 ? d : null;
}

/* ============================================================
   Tableau de bord
   ============================================================ */
function renderBoard() {
  const a = actives(), ar = archived(), all = live();
  const late = a.filter(t => { const d = daysUntil(t.echeance); return d !== null && d < 0; });
  const soon = a.filter(t => { const d = daysUntil(t.echeance); return d !== null && d >= 0 && d <= 7; });
  const blocked = a.filter(t => t.statut === "bloquee");
  const rate = all.length ? Math.round((ar.length / all.length) * 100) : 0;

  const bd = $("#bord-date");
  if (bd) bd.textContent = "Situation au " + new Date().toLocaleDateString("fr-FR", { day:"numeric", month:"long", year:"numeric" });

  /* Chiffres clés */
  const kpis = [
    { n:a.length, l:"Tâches actives" },
    { n:late.length, l:"En retard", c:"is-late" },
    { n:soon.length, l:"Échéance sous 7 jours" },
    { n:blocked.length, l:"Bloquées", c:"is-blocked" },
    { n:ar.length, l:"Archivées en REX" },
    { n:rate + "%", l:`Taux de réalisation · ${ar.length} sur ${all.length}`, c:"is-rate" }
  ];
  const row = $("#kpi-row");
  row.innerHTML = "";
  kpis.forEach(k => {
    const box = el("div", { class:"kpi" + (k.c ? " " + k.c : "") });
    const num = el("span", { class:"kv" }, "0");
    box.append(num, el("span", { class:"kl" }, k.l));
    row.appendChild(box);
    countUp(num, k.n);
  });

  /* Tâches actives par mois de création, sur six mois */
  const months = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    /* Clé en heure locale : toISOString() recule d'un mois quand le fuseau est en avance sur UTC. */
    const key = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
    months.push({ key, name:MONTHS[d.getMonth()], n:0 });
  }
  let anciennes = 0;
  a.forEach(t => {
    const m = months.find(x => x.key === String(t.date || t.createdAt || "").slice(0, 7));
    if (m) m.n++; else anciennes++;
  });
  const mMax = Math.max(1, ...months.map(m => m.n));
  const cm = $("#chart-months");
  cm.innerHTML = "";
  const chart = el("div", { class:"vchart", role:"img",
    "aria-label": months.map(m => m.name + " : " + m.n).join(", ") });
  const labels = el("div", { class:"vlabels", "aria-hidden":"true" });
  months.forEach(m => {
    const c = el("div", { class:"vcol", title:`${m.name} : ${m.n} tâche${m.n > 1 ? "s" : ""} active${m.n > 1 ? "s" : ""} créée${m.n > 1 ? "s" : ""}` });
    const bar = el("div", { class:"vbar" });
    c.append(el("span", { class:"vnum" }, String(m.n)), bar);
    chart.appendChild(c);
    labels.appendChild(el("span", {}, m.name));
    requestAnimationFrame(() => { bar.style.height = Math.max(m.n ? 4 : 0, (m.n / mMax) * 150) + "px"; });
  });
  cm.append(chart, labels);
  if (anciennes) cm.appendChild(el("p", { class:"cfg-note" }, `+ ${anciennes} tâche${anciennes > 1 ? "s" : ""} active${anciennes > 1 ? "s" : ""} créée${anciennes > 1 ? "s" : ""} avant cette période.`));

  /* Horizon des échéances */
  const between = (lo, hi) => a.filter(t => { const d = daysUntil(t.echeance); return d !== null && d >= lo && d <= hi; }).length;
  const horizon = [];
  if (late.length) horizon.push({ l:"En retard", n:late.length, late:true });
  horizon.push({ l:"Sous 7 jours", n:soon.length },
               { l:"8 à 30 jours", n:between(8, 30) },
               { l:"Plus de 30 jours", n:a.filter(t => { const d = daysUntil(t.echeance); return d !== null && d > 30; }).length },
               { l:"Sans date", n:a.filter(t => !t.echeance).length });
  const hMax = Math.max(1, ...horizon.map(h => h.n));
  const ce = $("#chart-echeance");
  ce.innerHTML = "";
  horizon.forEach(h => {
    const r = el("div", { class:"hrow", title:`${h.l} : ${h.n}` });
    const track = el("div", { class:"htrack" });
    const bar = el("span", { class:"hbar" + (h.late ? " is-late" : "") });
    track.appendChild(bar);
    r.append(el("span", { class:"hname" }, h.l), track, el("span", { class:"hnum" }, String(h.n)));
    ce.appendChild(r);
    requestAnimationFrame(() => { bar.style.width = (h.n / hMax) * 100 + "%"; });
  });

  /* Top des collaborations : toutes les tâches, en cours et archivées */
  const topEl = $("#chart-top");
  topEl.innerHTML = "";
  const tally = {};
  all.forEach(t => {
    const name = (t.collaboration || "").trim();
    if (!name) return;
    tally[name] = tally[name] || { total:0, ouvertes:0, closes:0, notes:[] };
    tally[name].total++;
    t.archived ? tally[name].closes++ : tally[name].ouvertes++;
    if (t.score) tally[name].notes.push(t.score);
  });
  const rank = Object.entries(tally).sort((x, y) => y[1].total - x[1].total || x[0].localeCompare(y[0], "fr"));
  const sub = $("#top-sub");
  if (sub) sub.textContent = "Toutes les tâches, en cours et archivées" + (rank.length > 8 ? ` · ${rank.length - 8} autre${rank.length - 8 > 1 ? "s" : ""}` : "");
  if (!rank.length) {
    topEl.appendChild(el("p", { class:"cfg-note" }, "Le classement apparaîtra dès qu'une tâche portera une collaboration."));
  } else {
    const maxT = rank[0][1].total;
    rank.slice(0, 8).forEach(([name, v]) => {
      const dif = v.notes.length ? ` · difficulté ${(v.notes.reduce((s2, n) => s2 + n, 0) / v.notes.length).toFixed(1)}/5` : "";
      const r = el("div", { class:"hrow", title:`${name} : ${v.total} tâche${v.total > 1 ? "s" : ""} · ${v.ouvertes} en cours · ${v.closes} archivée${v.closes > 1 ? "s" : ""}${dif}` });
      const track = el("div", { class:"htrack" });
      const fo = el("span", { class:"hbar" }), fd = el("span", { class:"hbar is-done" });
      track.append(fo, fd);
      r.append(el("span", { class:"hname" }, name), track, el("span", { class:"hnum" }, String(v.total)));
      topEl.appendChild(r);
      requestAnimationFrame(() => {
        fo.style.width = (v.ouvertes / maxT) * 100 + "%";
        fd.style.width = (v.closes / maxT) * 100 + "%";
      });
    });
  }

  /* Prochaines échéances */
  const next = a.filter(t => t.echeance).sort((x, y) => x.echeance.localeCompare(y.echeance)).slice(0, 6);
  const enl = enlisees(), pe = $("#panel-enlisees"), le = $("#enlisees-list");
  pe.hidden = !enl.length;
  le.innerHTML = "";
  enl.slice(0, 6).forEach(t => {
    const li = el("li"), b = el("button", { type:"button", class:"next-row", title:"Ouvrir la fiche" });
    b.append(el("span", { class:"next-date" }, t.reports + " fois"), el("span", { class:"next-sujet" }, t.sujet || "Sans sujet"), el("span", { class:"next-collab" }, t.collaboration || ""));
    b.addEventListener("click", () => openSheet(t.id));
    const n = etapesRestantes(t).length;
    const dc = el("button", { type:"button", class:"link-btn", title:n > 1 ? `${n} étapes restantes : une tâche liée pour chacune` : "Listez d'abord les étapes dans la fiche" }, "Découper");
    dc.addEventListener("click", () => {
      if (n > 1) { decouperTache(t.id); return; }
      openSheet(t.id);
      toast("Ajoutez au moins deux étapes, puis « Découper ».", "ok");
      const nt = $("#e-titre");
      if (nt) { nt.scrollIntoView({ block:"center" }); nt.focus(); }
    });
    li.append(b, dc); le.appendChild(li);
  });
  if (enl.length > 6) le.appendChild(el("li", { class:"cfg-note" }, `et ${enl.length - 6} de plus`));

  const nl = $("#next-list");
  nl.innerHTML = "";
  if (!next.length) nl.appendChild(el("li", { class:"cfg-note", style:"border:0;padding:6px 0" }, "Aucune échéance posée pour l'instant."));
  next.forEach(t => {
    const d = daysUntil(t.echeance);
    const li = el("li");
    const b = el("button", { type:"button", class:"next-row", title: d < 0 ? (-d) + " j de retard" : d === 0 ? "Aujourd'hui" : "Dans " + d + " j" });
    b.append(el("span", { class:"next-date" + (d < 0 ? " is-late" : "") }, frDate(t.echeance).slice(0, 5)),
             el("span", { class:"next-sujet" }, (t.sujet || "Sans sujet") + (t.statut === "bloquee" ? " (bloquée)" : "")),
             el("span", { class:"next-collab" }, t.collaboration || ""));
    b.addEventListener("click", () => openSheet(t.id));
    li.appendChild(b);
    nl.appendChild(li);
  });
}
function countUp(node, target) {
  const isPct = typeof target === "string";
  const end = isPct ? parseInt(target, 10) : target;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || end === 0) {
    node.textContent = isPct ? end + "%" : end; return;
  }
  const dur = 650, t0 = performance.now();
  (function step(t) {
    const p = Math.min(1, (t - t0) / dur);
    const v = Math.round(end * (1 - Math.pow(1 - p, 3)));
    node.textContent = isPct ? v + "%" : v;
    if (p < 1) requestAnimationFrame(step);
  })(t0);
}

/* ============================================================
   Impression — documents aux couleurs choisies
   Chaque document : en-tête (carré TAF, titre, « by Majin »), filet
   orange, contenu, pied de page. Les couleurs et les fonds sont
   imprimés (print-color-adjust), quel que soit le réglage du navigateur.
   ============================================================ */
const PCOUL = { "en-cours":"#FF7900", "en-attente":"#FFD200", "bloquee":"#492191", "deleguee":"#085EBD", "archivee":"#50BE87", marque:"#FF7900", retard:"#FF7900", signal:"#FFD200" };
/* Jeu de couleurs : les valeurs vivent dans styles.css, les documents les relisent ici */
const COULEURS = { orange:"Orange et noir", jaune:"Jaune et noir", rouge:"Rouge et noir", vert:"Vert et noir" };
const iconeApp = () => COULEURS[data.settings.couleurs] && data.settings.couleurs !== "orange" ? `icones/${data.settings.couleurs}-192.png` : "icon-192.png";
function lireCouleurs() {
  const st = getComputedStyle(document.documentElement), v = k => st.getPropertyValue(k).trim();
  if (!v("--brand")) return;
  PCOUL.marque = PCOUL["en-cours"] = v("--brand");
  PCOUL.signal = PCOUL["en-attente"] = v("--signal");
  PCOUL.retard = v("--late");
  PCOUL.archivee = v("--arch");
}
const P = {
  head(titre, sous) {
    return `<header class="pd-head">
      <div class="pd-logo">TAF</div>
      <div class="pd-titles"><div class="pd-kicker">Travail à Faire</div><h1>${esc(titre)}</h1>${sous ? `<p>${sous}</p>` : ""}</div>
      <div class="pd-right"><b class="pd-majin">by Majin</b><span>Édité le ${esc(frDate(todayISO()))}</span></div>
    </header>`;
  },
  foot(gauche) {
    return `<footer class="pd-foot"><span>${esc(gauche)}</span><span>TAF — Travail à Faire · by Majin</span></footer>`;
  },
  statut(t) {
    const k = t.archived ? "archivee" : (t.statut || "en-cours");
    return `<span class="pd-badge pd-b-${k}">${esc(t.archived ? "Archivée" : STATUTS[k].label)}</span>`;
  },
  rel(iso) {
    const r = relOf(iso);
    return r ? `<span class="pd-rel pd-rel-${r.k}">${esc(r.label)}</span>` : "";
  },
  tags(t) {
    return (t.tags || []).map(g => `<span class="pd-tag ${tagCls(g).split(" ")[1]}">${esc(g)}</span>`).join("");
  },
  etoiles(n) {
    return n ? `<span class="pd-stars">${"★".repeat(n)}<i>${"★".repeat(5 - n)}</i></span>` : "";
  },
  lignes(n) { return '<div class="pd-line"></div>'.repeat(n); },
  s(n, mot) { return n + " " + (n > 1 ? mot.split(" ").map(w => w + "s").join(" ") : mot); }
};
/* Résumé lisible des filtres actifs de la liste */
function filtresTexte(x) {
  const f = [], filters = x || filtresEnCours();
  if (filters.q) f.push("recherche « " + filters.q + " »");
  if (filters.statut) f.push(STATUTS[filters.statut].pluriel.toLowerCase());
  if (filters.collab) f.push(filters.collab);
  if (filters.tag) f.push("tag " + filters.tag);
  if (filters.ech) f.push({ late:"en retard", today:"aujourd'hui", "7":"sous 7 jours", none:"sans échéance" }[filters.ech]);
  return f;
}

function buildPrint(mode, opts) {
  const o = opts || {};
  const area = $("#print-area");
  if (mode === "synthese") return buildPrintSynth(area, o);
  if (mode === "bord") return buildPrintBoard(o);
  if (mode === "fiche") return buildPrintFiche(o.tache, o);
  if (mode === "jour") return buildPrintJour(o);
  if (mode === "semaine") return buildPrintSemaine(o);
  if (mode === "annee") return buildPrintAnnee(o);
  if (mode === "calendrier") return buildPrintCalendrier(o);
  if (mode === "frise") return buildPrintFrise(o);
  return buildPrintListe(area, mode, o);
}

/* ── Liste des tâches (A4 paysage) ── */
function buildPrintListe(area, mode, opts) {
  const o = { filtres:true, grouper:true, notes:true, blancs:true, unePage:true, ...(opts || {}) };
  const arch = mode === "archives";
  const list = arch ? filteredArchives() : (o.filtres ? filteredActives() : sortList(actives()));
  const pc = visCols();
  const W = { sujet:24, collaboration:13, objectif:17, echeance:11, action:21, commentaire:18, rex:18, date:8, statut:9, score:8 };
  const tot = pc.reduce((n, c) => n + (W[c.key] || 12), 0);
  const ths = `<th class="pd-ck"></th>` + pc.map(c => `<th style="width:${((W[c.key] || 12) / tot * 96).toFixed(1)}%">${esc(c.label)}</th>`).join("");

  const cell = (t, c) => {
    if (c.key === "sujet") return `<td class="pd-sujet"><b>${esc(t.sujet || "Sans sujet")}</b>${(t.tags || []).length ? `<div class="pd-tags">${P.tags(t)}</div>` : ""}${avancement(t) ? `<div class="pd-date">Étapes : ${avancement(t).n} sur ${avancement(t).sur}</div>` : ""}</td>`;
    if (c.key === "echeance") return `<td>${t.echeance ? (arch ? "" : P.rel(t.echeance)) + `<div class="pd-date">${esc(frDate(t.echeance))}</div>` : `<span class="pd-muted">Sans date</span>`}</td>`;
    if (c.type === "statut") return `<td>${P.statut(t)}</td>`;
    if (c.type === "score") return `<td>${P.etoiles(t.score)}</td>`;
    return `<td class="${c.type === "long" || c.key === "objectif" ? "pd-long" : ""}">${esc(cellValue(t, c))}</td>`;
  };
  const rail = t => arch ? PCOUL.archivee : ({ late:PCOUL.retard, today:PCOUL.signal, soon:"#4BB4E6" }[(relOf(t.echeance) || {}).k] || "transparent");
  const ligne = t => `<tr><td class="pd-ck" style="box-shadow:inset 3pt 0 0 ${rail(t)}"><span class="pd-box${arch ? " is-done" : ""}"></span></td>${pc.map(c => cell(t, c)).join("")}</tr>`;

  let rows;
  if (!arch && o.grouper) {
    rows = STATUT_ORDER.map(st => {
      const g = list.filter(t => (t.statut || "en-cours") === st);
      return g.length ? `<tr class="pd-grp"><td colspan="${pc.length + 1}"><i style="background:${PCOUL[st]}"></i>${esc(STATUTS[st].label)}<em>${g.length}</em></td></tr>` + g.map(ligne).join("") : "";
    }).join("");
  } else rows = list.map(ligne).join("");

  const pending = (arch || !o.notes) ? [] : notes();
  const blanks = o.blancs ? Math.max(0, Math.min(10, 16 - list.length - pending.length)) : 0;
  const blankRows = Array.from({ length:blanks },
    () => `<tr class="pd-blank"><td class="pd-ck"><span class="pd-box"></span></td>${pc.map(() => "<td></td>").join("")}</tr>`).join("");
  const notesBlock = pending.length
    ? `<section class="pd-notes"><h3>Notes en attente<em>${pending.length}</em></h3><ul>${pending.map(n => `<li>${esc(n.texte)}</li>`).join("")}</ul></section>`
    : "";

  const late = arch ? 0 : list.filter(t => (relOf(t.echeance) || {}).k === "late").length;
  const f = (!arch && o.filtres) ? filtresTexte() : [];
  const sous = P.s(list.length, arch ? "tâche archivée" : "tâche active") +
    (late ? ` · <b class="pd-late">${late} en retard</b>` : "") +
    (f.length ? " · filtres : " + esc(f.join(", ")) : "");

  area.innerHTML = `<div class="pd">` +
    P.head(arch ? "Archives et retours d'expérience" : "Tâches en cours", sous) +
    `<table class="pd-table"><thead><tr>${ths}</tr></thead><tbody>${rows}${blankRows}</tbody></table>` +
    notesBlock + P.foot(arch ? "Archives" : "Liste des tâches") + `</div>`;
  fitToPage(area, { fit:o.unePage });
}

/* ── Tableau de bord (A4 paysage) ── */
function buildPrintBoard(opts) {
  const o = { prochaines:true, enlisees:true, points:false, ...(opts || {}) };
  const enl = o.enlisees ? enlisees().slice(0, 6) : [];
  const area = $("#print-area");
  const a = actives(), ar = archived(), all = live();
  const late = a.filter(t => { const d = daysUntil(t.echeance); return d !== null && d < 0; });
  const soon = a.filter(t => { const d = daysUntil(t.echeance); return d !== null && d >= 0 && d <= 7; });
  const blocked = a.filter(t => t.statut === "bloquee");
  const rate = all.length ? Math.round((ar.length / all.length) * 100) : 0;

  const kpis = [
    [a.length, "Tâches actives", ""], [late.length, "En retard", "is-late"], [soon.length, "Échéance sous 7 jours", ""],
    [blocked.length, "Bloquées", "is-blocked"], [ar.length, "Archivées en REX", ""],
    [rate + " %", `Taux de réalisation · ${ar.length} sur ${all.length}`, "is-rate"]
  ];

  /* Tâches actives par mois de création, sur six mois */
  const now = new Date(), months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({ key: d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"), name: MONTHS[d.getMonth()], n:0 });
  }
  a.forEach(t => { const m = months.find(x => x.key === String(t.date || t.createdAt || "").slice(0, 7)); if (m) m.n++; });
  const mMax = Math.max(1, ...months.map(m => m.n));

  /* Horizon des échéances */
  const between = (lo, hi) => a.filter(t => { const d = daysUntil(t.echeance); return d !== null && d >= lo && d <= hi; }).length;
  const horizon = [["En retard", late.length, PCOUL.retard], ["Sous 7 jours", soon.length, PCOUL.marque], ["8 à 30 jours", between(8, 30), PCOUL.marque],
    ["Plus de 30 jours", a.filter(t => { const d = daysUntil(t.echeance); return d !== null && d > 30; }).length, PCOUL.marque],
    ["Sans date", a.filter(t => !t.echeance).length, "#8F8F8F"]];
  const hMax = Math.max(1, ...horizon.map(h => h[1]));

  /* Top des collaborations */
  const tally = {};
  all.forEach(t => {
    const n = (t.collaboration || "").trim();
    if (!n) return;
    tally[n] = tally[n] || { total:0, ouvertes:0, closes:0 };
    tally[n].total++; t.archived ? tally[n].closes++ : tally[n].ouvertes++;
  });
  const top = Object.entries(tally).sort((x, y) => y[1].total - x[1].total || x[0].localeCompare(y[0], "fr")).slice(0, 7);
  const tMax = top.length ? top[0][1].total : 1;

  const hrow = (label, n, parts) => `<div class="pd-hrow"><span>${esc(label)}</span><div class="pd-track">${
    parts.map(([w, c]) => `<i style="width:${w}%;background:${c}"></i>`).join("")}</div><b>${n}</b></div>`;

  const next = a.filter(t => t.echeance).sort((x, y) => x.echeance.localeCompare(y.echeance)).slice(0, 8);

  area.innerHTML = `<div class="pd">` +
    P.head("Tableau de bord", "Situation au " + esc(dateLongue(todayISO()).replace(/^\w+ /, "")) + ` · ${P.s(all.length, "tâche suivie")} · ${P.s(Object.keys(tally).length, "collaboration")}`) +
    `<div class="pd-kpis">${kpis.map(([n, l, c]) => `<div class="pd-kpi ${c}"><b>${esc(String(n))}</b><span>${esc(l)}</span></div>`).join("")}</div>` +
    `<div class="pd-grid3">
       <section class="pd-panel"><h3>Tâches actives par mois de création</h3>
         <div class="pd-vchart">${months.map(m => `<div class="pd-vcol"><b>${m.n}</b><i style="height:${Math.round(m.n / mMax * 100)}%"></i></div>`).join("")}</div>
         <div class="pd-vlab">${months.map(m => `<span>${esc(m.name)}</span>`).join("")}</div></section>
       <section class="pd-panel"><h3>Horizon des échéances</h3>${horizon.map(([l, n, c]) => hrow(l, n, [[n / hMax * 100, c]])).join("")}</section>
       <section class="pd-panel"><h3>Top des collaborations</h3>${
         top.length ? top.map(([n, v]) => hrow(n, v.total, [[v.ouvertes / tMax * 100, PCOUL.marque], [v.closes / tMax * 100, PCOUL.archivee]])).join("") +
           `<div class="pd-legend"><span><i style="background:${PCOUL.marque}"></i>En cours</span><span><i style="background:${PCOUL.archivee}"></i>Archivées</span></div>`
         : `<p class="pd-muted">Aucune collaboration renseignée.</p>`}</section>
     </div>` +
    ((o.prochaines || o.points) ? `<div class="${o.prochaines && o.points ? "pd-grid2" : ""}">` +
      (o.prochaines ? `<section class="pd-panel"><h3>Prochaines échéances</h3>${next.length
        ? `<table class="pd-table pd-compact"><thead><tr><th style="width:13%">Échéance</th><th style="width:15%">Délai</th><th>Sujet</th><th style="width:20%">Collaboration</th><th style="width:13%">Statut</th></tr></thead><tbody>${
          next.map(t => `<tr><td>${esc(frDate(t.echeance))}</td><td>${P.rel(t.echeance)}</td><td class="pd-sujet"><b>${esc(t.sujet || "Sans sujet")}</b></td><td>${esc(t.collaboration || "")}</td><td>${P.statut(t)}</td></tr>`).join("")}</tbody></table>`
        : `<p class="pd-muted">Aucune échéance posée.</p>`}</section>` : "") +
      (o.points ? `<section class="pd-panel pd-points"><h3>Points à remonter</h3>${P.lignes(7)}</section>` : "") +
    `</div>` : "") +
    (enl.length ? `<section class="pd-panel pd-enl"><h3>Tâches qui s'enlisent</h3><table class="pd-table pd-compact"><thead><tr><th style="width:13%">Reports</th><th style="width:15%">Échéance</th><th>Sujet</th><th style="width:20%">Collaboration</th><th style="width:13%">Statut</th></tr></thead><tbody>${
      enl.map(t => `<tr><td>${t.reports} fois</td><td>${esc(frDate(t.echeance))}</td><td class="pd-sujet"><b>${esc(t.sujet || "Sans sujet")}</b></td><td>${esc(t.collaboration || "")}</td><td>${P.statut(t)}</td></tr>`).join("")}</tbody></table></section>` : "") +
    P.foot("Tableau de bord") + `</div>`;
  fitToPage(area);
}

/* ── Synthèse REX (A4 portrait, deux colonnes) ── */
function buildPrintSynth(area, opts) {
  const o = { contexte:true, journal:true, vides:true, captures:true, unePage:true, ...(opts || {}) };
  const d = synthData(o.range || synthRange);
  if (!o.vides) {
    Object.keys(d.groups).forEach(k => {
      d.groups[k] = d.groups[k].filter(t => (t.rex || "").trim());
      if (!d.groups[k].length) delete d.groups[k];
    });
  }
  const champ = (label, valeur) => valeur ? `<div class="pd-f"><span>${esc(label)}</span><p>${esc(valeur)}</p></div>` : "";
  const stats = [[d.stats.closes, "tâches closes"], [d.stats.avec + " / " + d.stats.closes, "REX rédigés"],
                 [d.stats.collabs, "collaborations"], [d.stats.moyen === null ? "—" : d.stats.moyen + " j", "délai moyen"]];

  const groups = Object.entries(d.groups).sort((a, b) => b[1].length - a[1].length).map(([name, items]) =>
    `<section class="pd-group"><h3>${esc(name)}<em>${P.s(items.length, "tâche")}</em></h3>${items.map(t => {
      const journal = (t.comments || []).filter(c => !c.deleted).sort((x, y) => String(x.at).localeCompare(String(y.at)));
      const lt = leadTime(t);
      return `<article class="pd-item">
        <h4>${esc(t.sujet || "Sans sujet")}</h4>
        <p class="pd-meta">Ouverte le ${esc(frDate(t.date))} · close le ${esc(frDate(jourClos(t)))}${lt !== null ? " · " + lt + " j" : ""}${t.score ? " · " + P.etoiles(t.score) : ""}</p>
        ${(t.tags || []).length ? `<div class="pd-tags">${P.tags(t)}</div>` : ""}
        ${o.contexte ? champ(labelOf("objectif"), t.objectif) + champ(labelOf("action"), t.action) + champ(labelOf("commentaire"), t.commentaire) : ""}
        ${o.journal && journal.length ? `<div class="pd-f"><span>Journal de bord</span>${journal.map(c => `<p><b>${esc(frDate(todayISO(c.at)))}</b> ${esc(c.texte)}</p>`).join("")}</div>` : ""}
        ${(t.rex || "").trim() ? `<div class="pd-rexbox"><span>${esc(labelOf("rex"))}</span>${esc(t.rex.trim())}</div>`
          : `<div class="pd-rexvide"><b>REX à rédiger</b>${P.lignes(2)}</div>`}
        ${o.captures && PJ() && PJ().rexCaptures.aDesCapturesRex(t) ? `<div class="pd-f"><span>Avant / après</span><div data-rexcap="${esc(t.id)}"></div></div>` : ""}
      </article>`;
    }).join("")}</section>`).join("");

  area.innerHTML = `<div class="pd">` +
    P.head("Synthèse REX — " + d.bounds.label, "Retours d'expérience des tâches closes sur la période") +
    `<div class="pd-stats">${stats.map(([n, l]) => `<div class="pd-kpi"><b>${esc(String(n))}</b><span>${esc(l)}</span></div>`).join("")}</div>` +
    (groups ? `<div class="pd-cols2">${groups}</div>` : `<p class="pd-muted">Aucune tâche archivée sur cette période.</p>`) +
    `<section class="pd-retenir"><h3>À retenir pour la suite</h3>${P.lignes(3)}</section>` +
    P.foot("Synthèse REX · " + d.bounds.label) + `</div>`;
  fitToPage(area, { portrait:true, fit:o.unePage });

  /* Vignettes avant / après : chargées depuis IndexedDB, puis on recalcule l'échelle. */
  const slots = $$("[data-rexcap]", area);
  if (!slots.length || !PJ()) return Promise.resolve();
  return Promise.all(slots.map(slot => {
    const t = data.tasks.find(x => x.id === slot.dataset.rexcap);
    return t ? PJ().rexCaptures.affichage(t, { impression:true }).then(b => slot.appendChild(b)) : null;
  })).then(() => fitToPage(area, { portrait:true, fit:o.unePage }), () => fitToPage(area, { portrait:true, fit:o.unePage }));
}

/* ── Bilan de la semaine (A4 portrait) ── */
/* recul : 0 = semaine en cours, 1 = semaine dernière… Du lundi au dimanche. */
function bilanSemaine(recul) {
  const today = todayISO();
  const du = ajoutJours(today, -((dateDe(today).getDay() + 6) % 7) - 7 * (recul || 0)), au = ajoutJours(du, 6), fin = ajoutJours(au, 7);
  const dans = d => d && d >= du && d <= au;
  const jal = actives().flatMap(t => jalonsDe(t).map(j => ({ t, j, date:j.date })));
  const closes = archived().filter(t => dans(jourClos(t))).sort((a, b) => String(a.archivedAt).localeCompare(String(b.archivedAt)));
  return {
    du, au, fin, closes,
    rex: closes.filter(t => (t.rex || "").trim()).length,
    creees: live().filter(t => dans(debutTache(t))).length,
    jalons: live().flatMap(t => jalonsDe(t).map(j => ({ t, j, date:j.date }))).filter(x => x.j.fait && dans(x.date)).sort((a, b) => a.date.localeCompare(b.date)),
    retards: actives().filter(t => t.echeance && t.echeance < today).sort((a, b) => a.echeance.localeCompare(b.echeance)),
    suite: actives().filter(t => t.echeance).map(t => ({ t, date:t.echeance })).concat(jal.filter(x => !x.j.fait))
      .filter(x => x.date >= today && x.date <= fin).sort((a, b) => a.date.localeCompare(b.date))
  };
}
const libelleSemaine = b => `Du ${frDate(b.du).slice(0, 5)} au ${frDate(b.au)}`;
function buildPrintSemaine(opts) {
  const o = { recul:0, rex:true, retards:true, suite:true, lignes:true, ...(opts || {}) };
  const b = bilanSemaine(Number(o.recul)), area = $("#print-area");
  const qui = t => (t.collaboration || "").trim() ? ` <small>${esc(t.collaboration)}</small>` : "";
  const nom = t => `<b>${esc(t.sujet || "Sans sujet")}</b>`;
  const ligne = (date, contenu) => `<div class="pd-jour"><span class="pd-date">${esc(frDate(date).slice(0, 5))}</span><div>${contenu}</div></div>`;
  const jalon = x => ligne(x.date, `<b>${esc(x.j.titre)}</b> <small>jalon de ${esc(x.t.sujet || "Sans sujet")}</small>`);
  const sec = (titre, l, fn, vide) => l.length || vide ? `<section class="pd-jsec"><h3>${titre}<em>${l.length}</em></h3>${l.length ? l.map(fn).join("") : `<p class="pd-muted">${vide}</p>`}</section>` : "";
  const kpis = [[b.closes.length, "Tâches terminées", ""], [b.rex + " / " + b.closes.length, "REX écrits", ""], [b.creees, "Tâches créées", ""], [b.retards.length, "En retard à ce jour", "is-late"]];
  area.innerHTML = `<div class="pd">` + P.head("Bilan de la semaine", esc(libelleSemaine(b))) +
    `<div class="pd-kpis pd-k4">${kpis.map(([n, l, c]) => `<div class="pd-kpi ${c}"><b>${n}</b><span>${l}</span></div>`).join("")}</div>` +
    sec("Terminées", b.closes, t => ligne(jourClos(t), nom(t) + qui(t) + (o.rex ? ((t.rex || "").trim() ? `<div class="pd-rexbox"><span>REX</span>${esc(t.rex.trim())}</div>` : `<p class="pd-muted">REX à écrire</p>`) : "")), "Aucune tâche terminée cette semaine-là.") +
    sec("Jalons atteints", b.jalons, jalon) +
    (o.retards ? sec("En retard à ce jour", b.retards, t => ligne(t.echeance, nom(t) + " " + P.statut(t) + " " + P.rel(t.echeance) + qui(t))) : "") +
    (o.suite && b.fin >= todayISO() ? sec(`À venir jusqu'au ${esc(frDate(b.fin).slice(0, 5))}`, b.suite, x => x.j ? jalon(x) : ligne(x.date, nom(x.t) + " " + P.statut(x.t) + qui(x.t)), "Aucune échéance posée.") : "") +
    (o.lignes ? `<section class="pd-jsec"><h3>Points à retenir</h3>${P.lignes(5)}</section>` : "") +
    P.foot("Bilan de la semaine · " + libelleSemaine(b)) + `</div>`;
  fitToPage(area, { portrait:true });
}

/* ── Aujourd'hui (A4 portrait) ── */
/* Bilan d'une année civile, avec l'année d'avant pour comparer */
function bilanAnnee(annee) {
  const a = String(annee), dans = d => String(d || "").slice(0, 4) === a, mois = d => Number(d.slice(5, 7)) - 1;
  const closes = archived().filter(t => dans(jourClos(t))), creees = live().filter(t => dans(debutTache(t)));
  const datees = closes.filter(t => t.echeance), delais = closes.map(leadTime).filter(v => v !== null);
  const parMois = MONTHS.map(() => ({ creees:0, closes:0 }));
  creees.forEach(t => parMois[mois(debutTache(t))].creees++);
  closes.forEach(t => parMois[mois(jourClos(t))].closes++);
  const compter = noms => {
    const m = new Map();
    closes.forEach(t => noms(t).forEach(v => { const k = sansAccent(v), x = m.get(k) || { nom:v, n:0 }; x.n++; m.set(k, x); }));
    return [...m.values()].sort((x, y) => y.n - x.n || x.nom.localeCompare(y.nom, "fr"));
  };
  return {
    annee:Number(a), closes, parMois,
    creees:creees.length,
    rex:closes.filter(t => (t.rex || "").trim()).sort((x, y) => (y.score || 0) - (x.score || 0) || jourClos(x).localeCompare(jourClos(y))),
    datees:datees.length, aLheure:datees.filter(t => jourClos(t) <= t.echeance).length,
    delai:delais.length ? Math.round(delais.reduce((n, v) => n + v, 0) / delais.length) : null,
    jalons:live().flatMap(jalonsDe).filter(j => j.fait && dans(j.date)).length,
    collabs:compter(t => (t.collaboration || "").trim() ? [t.collaboration.trim()] : []),
    tags:compter(t => t.tags || [])
  };
}
/* Années qui ont de la matière, la plus récente d'abord */
function anneesBilan() {
  const ici = Number(todayISO().slice(0, 4)), l = new Set([ici]);
  live().forEach(t => [debutTache(t), jourClos(t)].forEach(d => { const a = Number(String(d).slice(0, 4)); if (a > 2000 && a < ici) l.add(a); }));
  return [...l].sort((a, b) => b - a).slice(0, 6);
}
/* En janvier et février, on dresse plutôt le bilan de l'année qui vient de finir */
function anneeParDefaut() {
  const ici = Number(todayISO().slice(0, 4));
  return String(Number(todayISO().slice(5, 7)) < 3 && bilanAnnee(ici - 1).closes.length ? ici - 1 : ici);
}
const REX_BILAN = 8;
function buildPrintAnnee(opts) {
  const o = { comparer:true, rex:true, lignes:true, ...(opts || {}) };
  const a = Number(o.annee || anneeParDefaut()), b = bilanAnnee(a), av = bilanAnnee(a - 1), area = $("#print-area");
  const enCours = String(a) === todayISO().slice(0, 4), comp = o.comparer && (av.closes.length || av.creees);
  const pc = x => x.datees ? Math.round(x.aLheure / x.datees * 100) + " %" : "—", dl = x => x.delai === null ? "—" : x.delai + " j";
  const kpis = [
    [b.closes.length, "Tâches terminées", av.closes.length], [b.creees, "Tâches créées", av.creees],
    [pc(b), "Terminées à l'heure", pc(av)], [dl(b), "Délai moyen", dl(av)],
    [b.rex.length + " / " + b.closes.length, "REX écrits", av.rex.length + " / " + av.closes.length], [b.jalons, "Jalons atteints", av.jalons],
    [b.collabs.length, "Collaborations", av.collabs.length], [b.tags.length, "Tags utilisés", av.tags.length]
  ];
  const max = Math.max(1, ...b.parMois.flatMap(m => [m.creees, m.closes]));
  const col = (n, c) => `<div class="pd-vcol">${n ? `<b>${n}</b>` : ""}<i style="height:${Math.round(n / max * 85)}%;background:${c}"></i></div>`;
  const classement = (titre, l, vide) => `<section class="pd-panel"><h3>${titre}</h3>${l.length ? l.slice(0, 6).map(x =>
    `<div class="pd-hrow"><span>${esc(x.nom)}</span><div class="pd-track"><i style="width:${x.n / l[0].n * 100}%;background:${PCOUL.marque}"></i></div><b>${x.n}</b></div>`).join("") +
    (l.length > 6 ? `<p class="pd-muted">et ${l.length - 6} de plus</p>` : "") : `<p class="pd-muted">${vide}</p>`}</section>`;
  const reste = b.rex.length - REX_BILAN;
  area.innerHTML = `<div class="pd">` + P.head("Bilan de l'année " + a, enCours ? "Du 1er janvier au " + esc(frDate(todayISO())) : "De janvier à décembre") +
    `<div class="pd-kpis pd-k4">${kpis.map(([n, l, p]) => `<div class="pd-kpi"><b>${n}</b><span>${l}</span>${comp ? `<span class="pd-avant">${a - 1} : ${p}</span>` : ""}</div>`).join("")}</div>` +
    `<section class="pd-panel pd-mois"><h3>Mois par mois</h3>
       <div class="pd-vchart">${b.parMois.map(m => `<div class="pd-vduo">${col(m.creees, "#000000")}${col(m.closes, PCOUL.marque)}</div>`).join("")}</div>
       <div class="pd-vlab">${MONTHS.map(m => `<span>${m}</span>`).join("")}</div>
       <div class="pd-legend"><span><i style="background:#000000"></i>Créées</span><span><i style="background:${PCOUL.marque}"></i>Terminées</span></div></section>` +
    `<div class="pd-grid2 pd-moitie">${classement("Avec qui", b.collabs, "Aucune collaboration renseignée.")}${classement("Sur quoi", b.tags, "Aucun tag sur les tâches terminées.")}</div>` +
    (o.rex && b.rex.length ? `<section class="pd-jsec"><h3>Retours d'expérience<em>${reste > 0 ? `${REX_BILAN} sur ${b.rex.length}` : b.rex.length}</em></h3>${b.rex.slice(0, REX_BILAN).map(t =>
      `<div class="pd-jour"><span class="pd-date">${esc(frDate(jourClos(t)).slice(0, 5))}</span><div><b>${esc(t.sujet || "Sans sujet")}</b> ${P.etoiles(t.score)}${(t.collaboration || "").trim() ? ` <small>${esc(t.collaboration)}</small>` : ""}<div class="pd-rexbox"><span>REX</span>${esc(t.rex.trim())}</div></div></div>`).join("")}${
      reste > 0 ? `<p class="pd-muted">Les ${b.rex.length} REX sont dans la « Synthèse REX » de l'année.</p>` : ""}</section>` : "") +
    (o.lignes ? `<section class="pd-jsec"><h3>${enCours ? "À retenir pour la suite" : "À retenir pour " + (a + 1)}</h3>${P.lignes(5)}</section>` : "") +
    P.foot("Bilan de l'année " + a) + `</div>`;
  fitToPage(area, { portrait:true });
}
function buildPrintJour(opts) {
  const o = { filtres:true, lignes:true, ...(opts || {}) };
  const area = $("#print-area");
  const j = duJour(o.filtres ? filteredActives() : sortList(actives()));
  const f = o.filtres ? filtresTexte() : [];
  const tache = t => {
    const e = prochaineEtape(t), a = avancement(t);
    return `<div class="pd-jour"><span class="pd-box"></span><div><b>${esc(t.sujet || "Sans sujet")}</b> ${P.statut(t)} ${P.rel(t.echeance)}${t.collaboration ? ` <small>${esc(t.collaboration)}</small>` : ""}${
      e ? `<p><span class="pd-box"></span>${esc(e.titre)} <small>étape ${t.etapes.indexOf(e) + 1} sur ${a.sur}</small></p>` : (t.action || "").trim() ? `<p>${esc(t.action)}</p>` : ""}</div></div>`;
  };
  const jalon = ({ t, j }) => `<div class="pd-jour"><span class="pd-box${j.fait ? " is-done" : ""}"></span><div><b>${esc(j.titre)}</b> <small>${esc(t.sujet || "Sans sujet")}${t.collaboration ? " · " + esc(t.collaboration) : ""}</small></div></div>`;
  const sec = (titre, l, fn) => l.length ? `<section class="pd-jsec"><h3>${titre}<em>${l.length}</em></h3>${l.map(fn).join("")}</section>` : "";
  const rien = !j.retards.length && !j.auj.length && !j.jalons.length;
  area.innerHTML = `<div class="pd">` +
    P.head(dateLongue(todayISO()).replace(/^./, c => c.toUpperCase()),
      [P.s(j.auj.length, "échéance"), P.s(j.jalons.length, "jalon"), j.retards.length ? `<b class="pd-late">${j.retards.length} en retard</b>` : "", f.length ? "filtres : " + esc(f.join(", ")) : ""].filter(Boolean).join(" · ")) +
    sec("En retard", j.retards, tache) + sec("À rendre aujourd'hui", j.auj, tache) + sec("Jalons du jour", j.jalons, jalon) +
    (rien ? `<p class="pd-muted">Rien de prévu aujourd'hui.</p>` + sec("Ensuite", j.suite, x => x.j ? `<div class="pd-jour"><span class="pd-date">${esc(frDate(x.date))}</span><div><b>${esc(x.j.titre)}</b> <small>jalon de ${esc(x.t.sujet || "Sans sujet")}</small></div></div>`
      : `<div class="pd-jour"><span class="pd-date">${esc(frDate(x.date))}</span><div><b>${esc(x.t.sujet || "Sans sujet")}</b></div></div>`) : "") +
    (o.lignes ? `<section class="pd-jsec"><h3>Notes</h3>${P.lignes(8)}</section>` : "") +
    P.foot("Aujourd'hui · " + frDate(todayISO())) + `</div>`;
  fitToPage(area, { portrait:true });
}

/* ── Calendrier du mois (A4 paysage) ── */
function buildPrintCalendrier(opts) {
  const o = { filtres:true, archives:false, sansDate:true, jalons:true, ...(opts || {}) };
  const area = $("#print-area");
  const today = todayISO();
  const mois = o.mois || calMois || today.slice(0, 7);
  const [y, m] = mois.split("-").map(Number);
  const decalage = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const nbJours = new Date(y, m, 0).getDate();
  const semaines = Math.ceil((decalage + nbJours) / 7);
  const debut = isoLocal(new Date(y, m - 1, 1 - decalage));

  const liste = o.filtres ? filteredActives() : sortList(actives());
  const parJour = {};
  const ajout = (iso, it) => (parJour[iso] = parJour[iso] || []).push(it);
  liste.filter(t => t.echeance).forEach(t => ajout(t.echeance, { t, arch:false }));
  if (o.archives) (o.filtres ? archivesFiltrees() : archived()).forEach(t => ajout(jourClos(t), { t, arch:true }));
  if (o.jalons) liste.forEach(t => jalonsDe(t).forEach(j => ajout(j.date, { t, j })));
  const rang = it => it.j ? -1 : it.arch ? 9 : STATUT_ORDER.indexOf(it.t.statut || "en-cours");
  Object.values(parJour).forEach(l => l.sort((a, b) => rang(a) - rang(b)));
  const duMois = Object.keys(parJour).filter(k => k.slice(0, 7) === mois);
  const nb = duMois.reduce((n, k) => n + parJour[k].filter(i => !i.arch && !i.j).length, 0);
  const nbJal = duMois.reduce((n, k) => n + parJour[k].filter(i => i.j).length, 0);
  const nbLate = duMois.reduce((n, k) => n + parJour[k].filter(i => !i.arch && !i.j && k < today).length, 0);
  const sansDate = liste.filter(t => !t.echeance);

  const H = semaines > 5 ? 70 : 84;
  let corps = "";
  for (let w = 0; w < semaines; w++) {
    corps += "<tr>";
    for (let i = 0; i < 7; i++) {
      const iso = ajoutJours(debut, w * 7 + i);
      const items = parJour[iso] || [];
      const off = jourOff(iso), cls = [iso.slice(0, 7) !== mois ? "is-other" : "", i > 4 ? "is-we" : "", iso === today ? "is-today" : "", off ? "is-off" : ""].filter(Boolean).join(" ");
      const MAX = off ? 4 : 5;
      corps += `<td class="${cls}" style="height:${H}px"><span class="pd-dnum">${dateDe(iso).getDate()}</span>${off ? `<span class="pd-off">${esc(off.nom)}</span>` : ""}${
        items.slice(0, MAX).map(it => it.j
          ? `<div class="pd-ev is-jalon${it.j.fait ? " is-fait" : ""}"><i></i>${esc(it.j.titre)} · ${esc(it.t.sujet || "Sans sujet")}</div>`
          : `<div class="pd-ev${it.arch ? " is-arch" : ""}${!it.arch && iso < today ? " is-late" : ""}" style="--c:${it.arch ? PCOUL.archivee : PCOUL[it.t.statut || "en-cours"]}">${esc(it.t.sujet || "Sans sujet")}</div>`).join("")}${
        items.length > MAX ? `<div class="pd-more">+ ${items.length - MAX} autre${items.length - MAX > 1 ? "s" : ""}</div>` : ""}</td>`;
    }
    corps += "</tr>";
  }
  const f = o.filtres ? filtresTexte() : [];
  const titre = MOIS[m - 1].replace(/^./, c => c.toUpperCase()) + " " + y;

  area.innerHTML = `<div class="pd">` +
    P.head("Calendrier — " + titre, P.s(nb, "échéance") + (nbJal ? " et " + P.s(nbJal, "jalon") : "") + " ce mois-ci" + (nbLate ? ` · <b class="pd-late">${nbLate} en retard</b>` : "") +
      (f.length ? " · filtres : " + esc(f.join(", ")) : "")) +
    `<table class="pd-cal"><thead><tr>${JOURS.map((j, i) => `<th class="${i > 4 ? "is-we" : ""}">${esc(j.replace(".", ""))}</th>`).join("")}</tr></thead><tbody>${corps}</tbody></table>` +
    `<div class="pd-cal-foot">` +
      (o.sansDate && sansDate.length ? `<section class="pd-nodate"><h3>Sans échéance<em>${sansDate.length}</em></h3><ul>${
        sansDate.map(t => `<li><i style="background:${PCOUL[t.statut || "en-cours"]}"></i>${esc(t.sujet || "Sans sujet")}${t.collaboration ? ` <span>· ${esc(t.collaboration)}</span>` : ""}</li>`).join("")}</ul></section>` : `<div style="flex:1"></div>`) +
      `<div class="pd-leg pf-leg">${STATUT_ORDER.map(k => `<span><i style="background:${PCOUL[k]}"></i>${esc(STATUTS[k].label)}</span>`).join("")}${
        o.archives ? `<span><i style="background:${PCOUL.archivee}"></i>Archivée</span>` : ""}<span><i class="is-late"></i>En retard</span>${nbJal ? `<span><i class="pf-k-jal"></i>Jalon</span><span><i class="pf-k-jal is-fait"></i>Jalon atteint</span>` : ""}</div>` +
    `</div>` + P.foot("Calendrier · " + titre) + `</div>`;
  fitToPage(area);
}

/* ── Frise chronologique (A4 paysage) ──
   Une ligne par tâche, de la création à l'échéance, groupée par statut.
   Période : « auto » = la même que l'écran, sinon 4, 6 ou 12 mois à partir du mois dernier. */
function buildPrintFrise(opts) {
  const o = { periode:"auto", filtres:true, grouper:true, archives:false, jalons:true, charge:true, ...(opts || {}) };
  const area = $("#print-area");
  const today = todayISO();
  const court = iso => iso.slice(8, 10) + "/" + iso.slice(5, 7);

  const barre = (t, arch) => {
    let deb = debutTache(t);
    const fin = arch ? jourClos(t) : (t.echeance || today);
    if (fin < deb) deb = fin;
    return { t, arch, deb, fin, ech: arch ? null : (t.echeance || null),
             retard: !arch && t.echeance && t.echeance < today, sansDate: !arch && !t.echeance };
  };
  const liste = o.filtres ? filteredActives() : sortList(actives());
  let groupes = STATUT_ORDER.map(st => ({
    k:st, label:STATUTS[st].pluriel, c:PCOUL[st],
    items: liste.filter(t => (t.statut || "en-cours") === st).map(t => barre(t, false))
  }));
  if (o.archives) groupes.push({ k:"archivee", label:"Archivées", c:PCOUL.archivee,
    items:(o.filtres ? archivesFiltrees() : archived()).map(t => barre(t, true)) });
  groupes = groupes.filter(g => g.items.length);
  groupes.forEach(g => g.items.sort((a, b) => (a.ech || a.fin || "9999").localeCompare(b.ech || b.fin || "9999") || a.deb.localeCompare(b.deb)));
  if (!o.grouper) {
    const tout = groupes.flatMap(g => g.items);
    tout.sort((a, b) => (a.ech || a.fin).localeCompare(b.ech || b.fin) || a.deb.localeCompare(b.deb));
    groupes = tout.length ? [{ k:"", label:"", items:tout }] : [];
  }

  /* Période */
  const d = dateDe(today);
  let min, max;
  if (o.periode === "auto") {
    min = ajoutJours(today, -14); max = ajoutJours(today, 45);
    groupes.forEach(g => g.items.forEach(b => {
      const fin = b.retard ? today : b.fin;
      if (b.deb < min) min = b.deb;
      if (fin > max) max = fin;
      if (o.jalons) jalonsDe(b.t).forEach(j => { if (j.date < min) min = j.date; if (j.date > max) max = j.date; });
    }));
    if (ecartJours(min, today) > 400) min = ajoutJours(today, -400);
    if (ecartJours(today, max) > 400) max = ajoutJours(today, 400);
    const a = dateDe(min), z = dateDe(max);
    min = isoLocal(new Date(a.getFullYear(), a.getMonth(), 1));
    max = isoLocal(new Date(z.getFullYear(), z.getMonth() + 1, 0));
  } else {
    const n = { "4m":4, "6m":6, "12m":12 }[o.periode] || 6;
    min = isoLocal(new Date(d.getFullYear(), d.getMonth() - 1, 1));
    max = isoLocal(new Date(d.getFullYear(), d.getMonth() - 1 + n, 0));
  }
  /* On écarte ce qui tombe entièrement hors période */
  let horsPeriode = 0;
  groupes.forEach(g => {
    const avant = g.items.length;
    g.items = g.items.filter(b => !((b.retard ? today : b.fin) < min || b.deb > max));
    horsPeriode += avant - g.items.length;
  });
  groupes = groupes.filter(g => g.items.length);
  const nbT = groupes.reduce((n, g) => n + g.items.length, 0);

  const LAB = 200, W = 1054 - LAB - 6;
  const nbJ = ecartJours(min, max) + 1;
  const PX = W / nbJ;
  const x = iso => Math.max(0, Math.min(nbJ, ecartJours(min, iso))) * PX;
  const px = v => v.toFixed(1) + "px";

  /* Échelle : les mois, puis les semaines si la place le permet */
  let mois = "", grille = "";
  for (let m = dateDe(min); isoLocal(m) <= max; m = new Date(m.getFullYear(), m.getMonth() + 1, 1)) {
    const a = isoLocal(m), b = isoLocal(new Date(m.getFullYear(), m.getMonth() + 1, 0));
    const l = x(a), w = x(b) + PX - l;
    const nom = (w > 88 ? MOIS[m.getMonth()] + " " + m.getFullYear() : MONTHS[m.getMonth()] + (m.getMonth() === 0 || w > 45 ? " " + String(m.getFullYear()).slice(2) : ""))
      .replace(/^./, c => c.toUpperCase());
    mois += `<span class="pf-mois${m.getMonth() % 2 ? " is-alt" : ""}" style="left:${px(l)};width:${px(w)}">${esc(nom)}</span>`;
    if (l > 0) grille += `<i class="pf-l-mois" style="left:${px(l)}"></i>`;
  }
  let semaines = "";
  if (PX * 7 >= 18) {
    for (let i = 0; i < nbJ; i++) {
      const iso = ajoutJours(min, i);
      if (dateDe(iso).getDay() !== 1) continue;
      const l = x(iso);
      if (iso.slice(8) !== "01") grille += `<i class="pf-l-sem" style="left:${px(l)}"></i>`;
      if (PX * 7 >= 22) semaines += `<span class="pf-sem" style="left:${px(l)}">${dateDe(iso).getDate()}</span>`;
    }
  }
  const offs = plagesOff(min, max);
  offs.forEach(p => { grille += `<b class="pf-off" style="left:${px(x(p.du))};width:${px(x(p.au) + PX - x(p.du))}"></b>`; });
  const tx = today >= min && today <= max ? x(today) + PX / 2 : null;
  if (tx != null) grille += `<i class="pf-l-auj" style="left:${px(tx)}"></i>`;

  /* Lignes */
  let lignes = "";
  groupes.forEach(g => {
    if (g.label) lignes += `<div class="pf-grp"><span class="pf-lab"><i style="background:${g.c}"></i>${esc(g.label)}<em>${g.items.length}</em></span></div>`;
    g.items.forEach(b => {
      const t = b.t;
      const c = b.arch ? PCOUL.archivee : PCOUL[t.statut || "en-cours"];
      const fonce = !b.arch && (t.statut === "bloquee" || t.statut === "deleguee");
      const l = x(b.deb), fin = x(b.fin) + PX;
      const coupeG = b.deb < min, coupeD = b.fin > max;
      const sous = [t.collaboration, b.arch ? "clôturée le " + court(b.fin) : b.ech ? "échéance " + frDate(b.ech) : "sans échéance", avancement(t) ? `étapes ${avancement(t).n}/${avancement(t).sur}` : ""].filter(Boolean).join(" · ");
      let piste = `<span class="pf-bar${b.sansDate ? " is-sansdate" : ""}${coupeG ? " is-cut-l" : ""}${coupeD ? " is-cut-r" : ""}" style="left:${px(l)};width:${px(Math.max(PX, fin - l, 3))};--c:${c}"></span>`;
      const av = avancement(t), lb = Math.min(fin, W) - Math.max(l, 0);
      if (av && lb > 20) piste += `<span class="pf-prog" style="left:${px(Math.max(l, 0) + 2)};width:${px(lb - 4)};--p:${Math.round(av.n / av.sur * 100)}%"></span>`;
      if (b.retard) piste += `<span class="pf-retard" style="left:${px(fin)};width:${px(Math.max(2, (tx != null ? tx + PX / 2 : W) - fin))}"></span>`;
      if (b.ech && b.ech <= max) piste += `<span class="pf-ech${b.retard ? " is-late" : ""}" style="left:${px(x(b.ech) + PX / 2)}"></span>`;
      const fx = b.retard && tx != null ? tx + PX / 2 : fin;
      const dt = b.ech ? court(b.ech) : b.arch ? court(b.fin) : "";
      if (dt && !coupeD) piste += fx > W - 34 ? `<span class="pf-dt is-in" style="right:${px(W - l + 3)}">${dt}</span>` : `<span class="pf-dt" style="left:${px(fx + 5)}">${dt}</span>`;
      /* Jalons : losange sur la barre, date et intitulé dessous, sur autant de niveaux qu'il en faut */
      const niveaux = [];
      if (o.jalons) jalonsDe(t).filter(j => j.date >= min && j.date <= max).forEach(j => {
        const jx = x(j.date) + PX / 2;
        const nom = court(j.date) + " " + (j.titre.length > 32 ? j.titre.slice(0, 31) + "…" : j.titre);
        const lg = nom.length * 4.6 + 4;
        const de = jx + lg > W ? Math.max(0, W - lg) : Math.max(0, jx - 4);
        let n = niveaux.findIndex(v => v.every(([p, q]) => de >= q + 4 || de + lg <= p - 4));
        if (n < 0) n = niveaux.push([]) - 1;
        niveaux[n].push([de, de + lg]);
        piste += `<span class="pf-jalon${j.fait ? " is-fait" : ""}" style="left:${px(jx)}"></span><span class="pf-jl" style="left:${px(de)};top:${16 + n * 10}px">${esc(nom)}</span>`;
      });
      const haut = niveaux.length ? ` style="height:${18 + niveaux.length * 10}px"` : "";
      lignes += `<div class="pf-row${b.arch ? " is-arch" : ""}"><span class="pf-lab"><b>${esc(t.sujet || "Sans sujet")}</b><small>${esc(sous)}</small></span><span class="pf-track"${haut}>${piste}</span></div>`;
    });
  });

  const sem = o.charge && nbT ? chargeHebdo(groupes.flatMap(g => g.items), min, max, today) : null;
  const charge = sem ? `<div class="pf-row pf-charge"><span class="pf-lab"><b>Charge</b><small>Tâches ouvertes par semaine</small>${picTexte(sem) ? `<small class="pf-pic">${esc(picTexte(sem))}</small>` : ""}</span><span class="pf-plot">${svgCharge(sem, min, PX, W, 52, today)}</span></div>` : "";
  const aJalons = o.jalons && groupes.some(g => g.items.some(b => jalonsDe(b.t).some(j => j.date >= min && j.date <= max)));

  const f = o.filtres ? filtresTexte() : [];
  const nbLate = groupes.reduce((n, g) => n + g.items.filter(b => b.retard).length, 0);
  const per = MOIS[dateDe(min).getMonth()] + " " + dateDe(min).getFullYear() + " → " + MOIS[dateDe(max).getMonth()] + " " + dateDe(max).getFullYear();

  area.innerHTML = `<div class="pd">` +
    P.head("Frise chronologique", esc(per) + " · " + P.s(nbT, "tâche") +
      (nbLate ? ` · <b class="pd-late">${nbLate} en retard</b>` : "") +
      (horsPeriode ? ` · ${horsPeriode} hors période` : "") +
      (f.length ? " · filtres : " + esc(f.join(", ")) : "")) +
    (nbT ? `<div class="pf" style="--lab:${LAB}px;--w:${W}px">
      <div class="pf-head"><span class="pf-lab pf-corner">Tâche</span><span class="pf-axis"><span class="pf-r-mois">${mois}</span>${
        semaines || tx != null ? `<span class="pf-r-sem">${semaines}${tx != null ? `<b class="pf-auj" style="left:${px(tx)}">Aujourd'hui</b>` : ""}</span>` : ""}</span></div>
      <div class="pf-body"><div class="pf-grille">${grille}</div>${lignes}</div>${charge}
    </div>` : `<p class="pd-muted">Aucune tâche sur cette période.</p>`) +
    `<div class="pd-leg pf-leg">${(o.grouper ? [] : STATUT_ORDER).map(k => `<span><i style="background:${PCOUL[k]}"></i>${esc(STATUTS[k].label)}</span>`).join("")}${
      !o.grouper && o.archives ? `<span><i style="background:${PCOUL.archivee}"></i>Archivée</span>` : ""}` +
      `<span><i class="pf-k-bar"></i>De la création à l'échéance</span><span><i class="pf-k-ech"></i>Échéance</span>` +
      (aJalons ? `<span><i class="pf-k-jal"></i>Jalon</span><span><i class="pf-k-jal is-fait"></i>Jalon atteint</span>` : "") +
      `<span><i class="pf-k-retard"></i>Retard</span><span><i class="pf-k-sans"></i>Sans échéance (jusqu'à aujourd'hui)</span>` +
      (offs.length ? `<span><i class="pf-k-off"></i>Férié ou congés</span>` : "") +
      `<span><i class="pf-k-auj"></i>Aujourd'hui</span></div>` +
    P.foot("Frise chronologique · " + per) + `</div>`;
  fitToPage(area);
}

function fitToPage(area, opts) {
  const o = opts || {};
  const portrait = !!o.portrait;
  /* Orientation de la page : une règle @page ajoutée en dernier l'emporte. */
  let st = document.getElementById("print-page");
  if (!st) { st = document.createElement("style"); st.id = "print-page"; document.head.appendChild(st); }
  st.textContent = portrait ? "@page{size:A4 portrait;margin:10mm}" : "@page{size:A4 landscape;margin:9mm}";
  if (o.fit === false) { document.documentElement.style.setProperty("--print-scale", "1"); return; }
  const PAGE_W = portrait ? 718 : 1054, PAGE_H = portrait ? 1046 : 726;   // A4 moins les marges, en px @96dpi
  area.style.cssText = "display:block;position:absolute;left:-99999px;top:0;width:" + PAGE_W + "px";
  const h = area.scrollHeight;
  area.style.cssText = "";
  const scale = Math.max(0.45, Math.min(1, (PAGE_H * 0.97) / (h || 1)));   // petite marge de sécurité
  document.documentElement.style.setProperty("--print-scale", scale.toFixed(3));
}

/* ── Fiche d'une tâche, pour un point ou une réunion (A4 portrait) ── */
function buildPrintFiche(t, opts) {
  const o = { reunion:true, journal:true, pj:true, ...(opts || {}) };
  const area = $("#print-area");
  if (!t) { area.innerHTML = ""; return; }
  const sec = (titre, contenu, cls) => contenu ? `<section class="pd-sec ${cls || ""}"><h3>${esc(titre)}</h3>${contenu}</section>` : "";
  const para = v => (v || "").trim() ? `<p>${esc(v)}</p>` : "";
  const journal = (t.comments || []).filter(c => !c.deleted).sort((x, y) => String(x.at).localeCompare(String(y.at)));
  const liens = t.liens || [], caps = t.captures || [];

  let html = `<div class="pd">` +
    P.head(t.sujet || "Sans sujet", "Fiche tâche" + (t.archived ? " · archivée le " + esc(frDate(jourClos(t))) : "")) +
    `<div class="pd-meta6">
      <div><span>${esc(labelOf("statut"))}</span><b>${P.statut(t)}</b></div>
      <div><span>${esc(labelOf("collaboration"))}</span><b>${esc(t.collaboration || "—")}</b></div>
      <div><span>Créée le</span><b>${esc(frDate(t.date) || "—")}</b></div>
      <div><span>${esc(labelOf("echeance"))}</span><b>${t.echeance ? esc(frDate(t.echeance)) + " " + (t.archived ? "" : P.rel(t.echeance)) : "—"}</b></div>
      <div><span>${esc(labelOf("score"))}</span><b>${P.etoiles(t.score) || "—"}</b></div>
      <div><span>Tags</span><b>${P.tags(t) || "—"}</b></div>
    </div>`;
  html += sec(labelOf("objectif"), para(t.objectif));
  html += sec(labelOf("action"), para(t.action));
  const av = avancement(t);
  if (av) html += sec(`Étapes · ${av.n} sur ${av.sur}`, `<div class="pd-etapes">${t.etapes.map(e => `<p><span class="pd-box${e.fait ? " is-done" : ""}"></span>${esc(e.titre)}</p>`).join("")}</div>`);
  const iss = tachesIssues(t);
  if (iss.length) html += sec("Tâches liées", `<p>${esc(texteIssues(avancementIssues(t)))}</p>`);
  html += sec(labelOf("commentaire"), para(t.commentaire));
  const jal = jalonsDe(t);
  html += sec("Jalons", jal.map(j => `<p class="pd-jl"><b>${esc(frDate(j.date))}</b> ${esc(j.titre)}${j.fait ? " · atteint" : ""}</p>`).join(""));
  if (o.journal) html += sec("Journal de bord", journal.length
    ? journal.map(c => `<p class="pd-jl"><b>${esc(frDate(todayISO(c.at)))}</b> ${esc(c.texte)}</p>`).join("")
    : `<p class="pd-muted">Aucune entrée pour l'instant.</p>`);
  if (t.archived || (t.rex || "").trim()) {
    html += sec(labelOf("rex"), (t.rex || "").trim() ? `<div class="pd-rexbox">${esc(t.rex.trim())}</div>` : `<div class="pd-rexvide"><b>REX à rédiger</b>${P.lignes(3)}</div>`);
  }
  if (o.pj && (liens.length || caps.length)) {
    html += `<div class="pd-two">` +
      (liens.length ? sec(`Liens · ${liens.length}`, liens.map(l => `<div class="pd-lien"><b>${esc(l.titre)}</b><span>${esc(l.url)}</span></div>`).join("")) : "<div></div>") +
      (caps.length ? sec(`Captures d'écran · ${caps.length}`, `<div class="pd-shots">${caps.slice(0, 4).map(c =>
        `<figure><img data-cap="${esc(c.id)}" alt="${esc(c.nom)}"><figcaption>${esc(c.nom)}</figcaption></figure>`).join("")}</div>` +
        (caps.length > 4 ? `<p class="pd-muted">+ ${caps.length - 4} autre(s) dans l'application</p>` : "")) : "") +
      `</div>`;
  }
  if (o.reunion) {
    html += `<section class="pd-meeting">
      <h3>Point du ____ / ____ / ________ <span>avec : ______________________________</span></h3>
      <div>
        <div class="pd-l">Décisions</div>${P.lignes(3)}
        <div class="pd-l">Suite à donner</div>
        <table class="pd-table pd-todo"><thead><tr><th style="width:18pt"></th><th>Quoi</th><th style="width:120pt">Qui</th><th style="width:80pt">Pour quand</th></tr></thead>
        <tbody>${'<tr><td class="pd-ck"><span class="pd-box"></span></td><td></td><td></td><td></td></tr>'.repeat(3)}</tbody></table>
        <div class="pd-l">Nouveau statut</div>
        <div class="pd-st">${STATUT_ORDER.map(k => `<span><span class="pd-box"></span><i style="background:${PCOUL[k]}"></i>${esc(STATUTS[k].label)}</span>`).join("")}<span><span class="pd-box"></span><i style="background:${PCOUL.archivee}"></i>Terminée → REX</span></div>
      </div>
    </section>`;
  }
  html += P.foot("Fiche tâche · " + (t.sujet || "")) + `</div>`;
  area.innerHTML = html;
  fitToPage(area, { portrait:true });

  /* Vignettes des captures : lues dans IndexedDB (ou sur R2), puis nouvelle mise à l'échelle */
  const imgs = $$("img[data-cap]", area);
  if (!imgs.length || !PJ()) return Promise.resolve();
  return Promise.all(imgs.map(img => {
    const meta = caps.find(c => c.id === img.dataset.cap);
    return PJ().piecesJointes.obtenirCapture(meta, t.id).then(enr => {
      if (!enr) { img.replaceWith(el("p", { class:"pd-muted" }, "Image absente de cet appareil")); return; }
      return new Promise(ok => { img.onload = img.onerror = ok; img.src = URL.createObjectURL(enr.vignette || enr.blob); });
    }).catch(() => {});
  })).then(() => fitToPage(area, { portrait:true }));
}

function doPrint(mode, opts) {
  /* buildPrint peut rendre une promesse (images à charger) : on l'attend. */
  Promise.resolve(buildPrint(mode, opts)).catch(() => {}).then(() => setTimeout(() => window.print(), 60));
}

/* ============================================================
   Rappels
   ============================================================ */
function checkReminders() {
  rappelBilan();
  rappelSauvegarde();
  if (!data.settings.reminders) return;
  const lead = Number(data.settings.lead);
  const today = todayISO();
  const due = actives().filter(t => {
    const d = daysUntil(t.echeance);
    return d !== null && d <= lead && t.notifiedFor !== today;
  });
  /* Jalons à venir dans le même délai ; une fois la date passée, ils ne sont plus rappelés. */
  const jal = actives().flatMap(t => jalonsDe(t).map(j => ({ t, j }))).filter(({ j }) => {
    const d = daysUntil(j.date);
    return !j.fait && d >= 0 && d <= lead && j.notifiedFor !== today;
  }).sort((a, b) => a.j.date.localeCompare(b.j.date));
  if (!due.length && !jal.length) return;

  due.forEach(t => { t.notifiedFor = today; });
  jal.forEach(({ j }) => { j.notifiedFor = today; });
  save();

  const systeme = (titre, body, tag) => {
    if (!("Notification" in window) || Notification.permission !== "granted" || data.sync.pushEndpoint) return;
    try { new Notification(titre, { body, icon:iconeApp(), tag }); } catch (e) { /* iOS hors PWA */ }
  };
  if (jal.length) {
    const { t, j } = jal[0];
    const dj = daysUntil(j.date);
    const quand = dj === 0 ? "aujourd'hui" : dj === 1 ? "demain" : `dans ${dj} j`;
    const msg = `Jalon « ${j.titre} » ${quand} (${t.sujet || "Sans sujet"})` + (jal.length > 1 ? `, et ${jal.length - 1} autre${jal.length > 2 ? "s" : ""} à suivre.` : ".");
    toast(msg, "warn", "Voir", () => {
      if (jal.length === 1) { openSheet(t.id); return; }
      calJour = j.date; calMois = j.date.slice(0, 7); setView("taches"); setVue("calendrier");
    });
    systeme("TAF — jalon", msg, "taf-jalon");
  }
  if (!due.length) return;

  const first = due[0];
  const d = daysUntil(first.echeance);
  const when = d < 0 ? `en retard de ${-d} j` : d === 0 ? "à échéance aujourd'hui" : `à échéance dans ${d} j`;
  const msg = due.length === 1
    ? `« ${first.sujet || "Tâche"} » est ${when}.`
    : `${due.length} tâches arrivent à échéance, dont « ${first.sujet || "Tâche"} ».`;

  toast(msg, "warn", "Voir", () => { setView("taches"); $("#filtre-echeance").value = "7"; filters.ech = "7"; renderView(); refreshCounters(); });

  systeme("TAF — rappel d'échéance", msg, "taf-rappel");
}

/* ============================================================
   Toasts
   ============================================================ */
const MAX_TOASTS = 2;
/* seconde : [libellé, action], placée avant l'annulation */
function toast(msg, kind, actionLabel, action, seconde) {
  const t = el("div", { class:"toast" + (kind ? " is-" + kind : "") });
  let parti = false;
  t.appendChild(el("p", {}, msg));
  [seconde, actionLabel && [actionLabel, action]].filter(Boolean).forEach(([nom, faire]) => {
    const b = el("button", {}, nom);
    b.addEventListener("click", () => { if (faire) { if (nom === "Annuler") silencieux(faire); else faire(); } dismiss(); });
    t.appendChild(b);
  });
  if (seconde) t.classList.add("is-double");
  t.fermer = dismiss;
  $("#toasts").appendChild(t);
  /* Deux messages au plus : les simples confirmations cèdent la place avant ceux qui proposent une action */
  const visibles = $$("#toasts > .toast:not(.is-out)");
  while (visibles.length > MAX_TOASTS) {
    const i = Math.max(0, visibles.slice(0, -1).findIndex(x => !$("button", x)));
    visibles.splice(i, 1)[0].fermer();
  }
  const timer = setTimeout(dismiss, seconde ? 10000 : actionLabel ? 7000 : 3800);
  function dismiss() {
    if (parti) return;
    parti = true;
    clearTimeout(timer);
    t.classList.add("is-out");
    setTimeout(() => t.remove(), 300);
  }
}

/* ============================================================
   Réglages
   ============================================================ */
/* Un mot d'état par section, lisible sans l'ouvrir */
function majEtatsCfg() {
  const s = data.settings, n = chercherDoublons(DOUBLONS.collab).length + chercherDoublons(DOUBLONS.tags).length;
  const etats = {
    apparence: COULEURS[s.couleurs] || COULEURS.orange,
    colonnes: `${visCols().length} sur ${cols().length}`,
    rappels: s.reminders ? "Activés" : "Coupés",
    conges: [s.feries !== false ? "Fériés" : "", (s.conges || []).length ? P.s(s.conges.length, "période") : ""].filter(Boolean).join(" · ") || "Masqués",
    synchro: data.sync.enabled ? "Activée" : "Sur cet appareil",
    modeles: String(modeles().length || ""),
    partage: data.sync.shareToken ? "Lien actif" : "",
    doublons: n ? n + " à réunir" : "Aucun",
    corbeille: String(corbeille().length || "Vide"),
    donnees: P.s(live().length, "tâche")
  };
  $$(".cfg-block").forEach(b => { $(".cfg-etat", b).textContent = etats[b.dataset.cfg] || ""; });
}
function openCfg(section) {
  const ouverte = typeof section === "string" ? section : data.settings.cfgSection;
  $$(".cfg-block").forEach(b => { b.open = b.dataset.cfg === ouverte; });
  const ul = $("#col-list");
  ul.innerHTML = "";
  cols().forEach(c => {
    const li = el("li", { class:"col-item" });
    const chk = el("input", { type:"checkbox" });
    chk.checked = c.visible;
    chk.addEventListener("change", () => { c.visible = chk.checked; touchMeta(); save(); queueSync(); renderTable(); });
    const txt = el("input", { type:"text", value:c.label, "aria-label":"Intitulé de la colonne" });
    txt.addEventListener("input", () => { c.label = txt.value || c.key; touchMeta(); save(); queueSync(); renderTable(); renderArchives(); });
    li.append(chk, txt, el("span", { class:"grip", title:"Colonne " + c.key }, "▤"));
    ul.appendChild(li);
  });
  renderSyncBlock();
  majEtatCaptures();
  majInfoExportImages();
  updatePushState();
  $("#cfg-intro").checked = data.settings.intro !== false;
  $("#cfg-introson").checked = data.settings.introSon !== false;
  $("#cfg-reminders").checked = data.settings.reminders;
  $("#cfg-lead").value = String(data.settings.lead);
  $("#cfg-sound").checked = data.settings.sound;
  $("#cfg-rex").checked = data.settings.rexRapide !== false;
  $("#cfg-dense").checked = data.settings.dense;
  $("#cfg-theme").value = data.settings.theme || "auto";
  $("#cfg-matin").checked = data.settings.matin !== false;
  $("#cfg-bilan").checked = data.settings.bilanVendredi !== false;
  $("#cfg-sauv").checked = data.settings.rappelSauv !== false;
  majEtatSauvegarde();
  corbeilleEntiere = false;
  renderDoublons();
  renderModeles();
  renderCorbeille();
  renderConges();
  majEtatsCfg();
  updateNotifState();
  const bytes = new Blob([JSON.stringify(data)]).size;
  $("#storage-state").textContent = `${live().length} tâche(s) · ${(bytes / 1024).toFixed(1)} Ko dans ce navigateur.`;
  $("#cfg-backdrop").hidden = false;
  document.body.style.overflow = "hidden";
}
/* ---------- Réglages : jours fériés et congés ---------- */
function changerConges(modifier) {
  modifier(data.settings);
  data.settings.congesLe = new Date().toISOString();
  touchMeta(); save(); queueSync(); renderView(); renderConges(); majEtatsCfg();
}
function renderConges() {
  const s = data.settings, ul = $("#conges-liste"), today = todayISO();
  $("#cfg-feries").checked = s.feries !== false;
  $("#cfg-alsace").checked = !!s.alsace;
  $("#cfg-alsace").disabled = s.feries === false;
  ul.textContent = "";
  (s.conges || []).forEach(c => {
    const li = el("li", { class:"corb-l" + (c.au < today ? " is-passe" : "") }), d = el("div");
    const quand = c.du === c.au ? "Le " + frDate(c.du) : `Du ${frDate(c.du)} au ${frDate(c.au)}`;
    d.append(el("b", {}, c.nom || "Congés"), el("small", {}, quand));
    const x = el("button", { type:"button", class:"note-x", title:"Retirer", "aria-label":`Retirer « ${c.nom || "Congés"} », ${quand}` }, "✕");
    x.addEventListener("click", () => {
      changerConges(s => { s.conges = s.conges.filter(y => y.id !== c.id); });
      $("#conge-du").focus();
      toast("Congés retirés.", "ok", "Annuler", () => changerConges(s => { s.conges = congesValides([...s.conges.filter(y => y.id !== c.id), c]); }));
    });
    li.append(d, x);
    ul.appendChild(li);
  });
  /* Ce qui tombe un jour non travaillé, à partir d'aujourd'hui */
  const l = actives().flatMap(t => [t.echeance, ...jalonsDe(t).filter(j => !j.fait).map(j => j.date)]).filter(d => d >= today && jourOff(d)).sort();
  const p = $("#conges-effet");
  p.hidden = !l.length; p.textContent = "";
  if (!l.length) return;
  p.append(`${P.s(l.length, "date")} ${l.length > 1 ? "tombent" : "tombe"} un jour férié ou pendant vos congés, échéances et jalons compris. `);
  const v = el("button", { type:"button", class:"link-btn" }, "Voir au calendrier");
  v.addEventListener("click", () => { closeCfg(); calMois = l[0].slice(0, 7); calJour = l[0]; setView("taches"); setVue("calendrier"); });
  p.appendChild(v);
}
function ajouterConges() {
  const du = $("#conge-du").value, au = $("#conge-au").value || du, err = $("#conge-err");
  err.hidden = true;
  if (!du) { $("#conge-du").focus(); return; }
  if (au < du) { err.textContent = "La fin est avant le début."; err.hidden = false; $("#conge-au").focus(); return; }
  const nom = $("#conge-nom").value.trim();
  changerConges(s => { s.conges = congesValides([...(s.conges || []), { id:uid(), du, au, nom }]); });
  ["#conge-du", "#conge-au", "#conge-nom"].forEach(x => { $(x).value = ""; });
  $("#conge-au").removeAttribute("min");
  $("#conge-du").focus();
}
function wireConges() {
  $("#cfg-feries").addEventListener("change", e => changerConges(s => { s.feries = e.target.checked; }));
  $("#cfg-alsace").addEventListener("change", e => changerConges(s => { s.alsace = e.target.checked; }));
  $("#conge-du").addEventListener("change", e => { $("#conge-au").min = e.target.value; });
  $("#conge-ok").addEventListener("click", ajouterConges);
  ["#conge-du", "#conge-au", "#conge-nom"].forEach(x => $(x).addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); ajouterConges(); } }));
}
function renderSyncBlock() {
  const on = data.sync.enabled;
  $("#sync-form").hidden = on;
  $("#sync-active").hidden = !on;
  majEtatsCfg();
  $("#sync-fingerprint").textContent = on ? data.sync.space.slice(0, 8) : "";
  setSyncState(on ? (data.sync.lastAt ? "ok" : "pending") : "off");
}

function closeCfg() {
  $("#cfg-backdrop").hidden = true;
  document.body.style.overflow = "";
}
function updateNotifState() {
  const s = $("#notif-state"), btn = $("#cfg-notif-ask");
  if (!("Notification" in window)) {
    s.textContent = "Ce navigateur ne gère pas les notifications système. Les rappels restent affichés dans l'application.";
    btn.hidden = true; return;
  }
  if (Notification.permission === "granted") { s.textContent = "Notifications système autorisées."; btn.hidden = true; }
  else if (Notification.permission === "denied") { s.textContent = "Notifications refusées dans les réglages du navigateur. Les rappels s'affichent dans l'application."; btn.hidden = true; }
  else { s.textContent = "Les notifications système demandent votre autorisation."; btn.hidden = false; }
}

/* Sauvegarde : propre à l'appareil, comme les données qu'elle protège */
function noterSauvegarde() { data.settings.sauvegardeLe = new Date().toISOString(); save(); majEtatSauvegarde(); }
function majEtatSauvegarde() {
  const le = data.settings.sauvegardeLe;
  $("#sauv-etat").textContent = le ? `Dernière sauvegarde complète : le ${frDate(todayISO(le))}.` : "Aucune sauvegarde complète connue sur cet appareil.";
}
/* Une fois par semaine au plus, tant que rien n'est exporté ; jamais avec la synchronisation, ni si rien n'a changé depuis */
function rappelSauvegarde() {
  const s = data.settings, today = todayISO();
  if (s.rappelSauv === false || data.sync.enabled || document.hidden || !live().length) return;
  const jours = live().map(t => debutTache(t)).sort();
  const age = ecartJours(s.sauvegardeLe ? todayISO(s.sauvegardeLe) : jours[0], today);
  if (age <= 30 || (s.sauvRappelLe && ecartJours(s.sauvRappelLe, today) < 7)) return;
  if (s.sauvegardeLe && !data.tasks.some(t => String(t.updatedAt || "") > s.sauvegardeLe)) return;
  s.sauvRappelLe = today; save();
  toast((s.sauvegardeLe ? `Dernière sauvegarde il y a ${age} jours` : "Aucune sauvegarde connue") + " : vos tâches ne sont que sur cet appareil.", "warn", "Exporter", exportJSON);
}

/* Export / import */
function exportJSON() {
  const avecImages = PJ() && $("#cfg-export-images") && $("#cfg-export-images").checked;
  if (!avecImages) {
    download(`pic-majin-${todayISO()}.json`, JSON.stringify(data, null, 2), "application/json");
    noterSauvegarde();
    toast("Sauvegarde exportée.", "ok");
    return;
  }
  /* Même format qu'avant, avec un champ « images » en plus : les anciennes
     versions de TAF l'ignorent, la nouvelle restaure les captures. */
  toast("Préparation de la sauvegarde avec les images…", "ok");
  PJ().sauvegarde.collecterImages(data.tasks.filter(t => !t.deleted)).then(r => {
    download(`pic-majin-${todayISO()}.json`, JSON.stringify({ ...data, images:r.images }), "application/json");
    noterSauvegarde();
    toast(`Sauvegarde exportée avec ${r.nombre} image(s)` +
      (r.manquantes ? ` · ${r.manquantes} introuvable(s) sur cet appareil` : "") + ".", r.manquantes ? "warn" : "ok");
  }, () => toast("Lecture des images impossible : sauvegarde annulée.", "warn"));
}
function majInfoExportImages() {
  const info = $("#export-images-info");
  if (!info || !PJ()) return;
  const e = PJ().sauvegarde.estimer({ taches: live() });
  info.textContent = e.images
    ? `${e.images} capture(s), environ ${PJ().images.formaterPoids(e.octets)} en plus`
    : "aucune capture pour l'instant";
}
function exportCSV(opts) {
  const c = visCols();
  const head = ["Statut", ...c.map(x => x.label)];
  const source = opts && opts.filtres ? filteredActives() : live();
  const rows = source.map(t => [
    t.archived ? "Archivée" : "En cours",
    ...c.map(x => x.type === "date" ? frDate(t[x.key]) : (t[x.key] || ""))
  ]);
  const csv = [head, ...rows]
    .map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(";"))
    .join("\r\n");
  download(`pic-majin-${todayISO()}.csv`, "\uFEFF" + csv, "text/csv");
  toast("Export CSV prêt (séparateur point-virgule, lisible par Excel).", "ok");
}
function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = el("a", { href:url, download:name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function importJSON(file) {
  const r = new FileReader();
  r.onload = () => {
    let parsed;
    try {
      parsed = JSON.parse(r.result);
    } catch (e) {
      toast("Fichier illisible : ce n'est pas du JSON valide.", "warn");
      return;
    }
    if (!parsed || !Array.isArray(parsed.tasks)) {
      toast("Format inattendu : ce fichier n'est pas un export TAF.", "warn");
      return;
    }

    /* Fusion identique à la synchronisation : la version modifiée
       le plus récemment l'emporte, tâche par tâche. */
    const byId = new Map(data.tasks.map(t => [t.id, t]));
    let added = 0, updated = 0, ignored = 0, tombs = 0;

    parsed.tasks.forEach(t => {
      if (!t || typeof t.id !== "string") return;
      if (t.deleted) tombs++;
      const local = byId.get(t.id);
      if (!local) {
        data.tasks.push({ ...taskDefaults(), ...t });
        byId.set(t.id, t);
        if (!t.deleted) added++;      // une trace de suppression n'est pas un ajout
        return;
      }
      if (String(t.updatedAt || "") > String(local.updatedAt || "")) {
        Object.assign(local, t);
        if (!t.deleted) updated++;
      } else if (!t.deleted) {
        ignored++;
      }
    });

    if (Array.isArray(parsed.columns) && parsed.columns.length) {
      data.columns = DEFAULT_COLUMNS.map(def => {
        const f = parsed.columns.find(c => c.key === def.key);
        return f ? { ...def, label:f.label || def.label, visible:f.visible !== false } : { ...def };
      });
      touchMeta();
    }

    migrateTasks();
    save(); oublierHistorique(); queueSync(); renderAll();

    /* Captures contenues dans la sauvegarde : on complète celles qui manquent ici. */
    if (parsed.images && PJ()) {
      PJ().sauvegarde.restaurerImages(parsed.images, data.tasks.filter(t => !t.deleted)).then(n => {
        if (n) { toast(`${n} capture(s) restaurée(s).`, "ok"); renderAll(); }
      });
    }

    /* Compte rendu honnête : on distingue ce qui a été repris de ce
       qui n'était qu'une trace de suppression. */
    const vivantes = (parsed.tasks || []).filter(t => t && !t.deleted).length;
    const parts = [];
    if (added)   parts.push(`${added} ajoutée(s)`);
    if (updated) parts.push(`${updated} mise(s) à jour`);
    if (ignored) parts.push(`${ignored} déjà à jour`);

    if (!vivantes && tombs) {
      toast(`Fichier lu, mais il ne contient aucune tâche vivante : ${tombs} trace(s) de suppression uniquement.`, "warn");
    } else if (!parts.length) {
      toast("Rien à importer : votre version est déjà la plus récente.", "warn");
    } else {
      toast("Import terminé — " + parts.join(", ") + ".", "ok");
    }
  };
  r.onerror = () => toast("Lecture du fichier impossible.", "warn");
  r.readAsText(file);
}


/* ============================================================
   Import CSV — modèle à compléter dans un tableur
   Séparateur point-virgule ou virgule, détecté automatiquement.
   ============================================================ */

/* Découpage respectant les guillemets et les retours à la ligne internes */
function parseCSV(text) {
  text = text.replace(/^\uFEFF/, "");                 // BOM Excel
  const firstLine = text.slice(0, text.indexOf("\n") > -1 ? text.indexOf("\n") : text.length);
  const sep = (firstLine.split(";").length > firstLine.split(",").length) ? ";" : ",";

  const rows = [];
  let row = [], champ = "", dansGuillemets = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i], suivant = text[i + 1];
    if (dansGuillemets) {
      if (c === '"' && suivant === '"') { champ += '"'; i++; }
      else if (c === '"') dansGuillemets = false;
      else champ += c;
    } else if (c === '"') {
      dansGuillemets = true;
    } else if (c === sep) {
      row.push(champ); champ = "";
    } else if (c === "\n") {
      row.push(champ); champ = "";
      if (row.some(x => x.trim())) rows.push(row);
      row = [];
    } else if (c !== "\r") {
      champ += c;
    }
  }
  row.push(champ);
  if (row.some(x => x.trim())) rows.push(row);
  return rows;
}

/* Les intitulés sont reconnus sans tenir compte des accents ni de la casse */
const sansAccents = s => String(s || "")
  .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .toLowerCase().trim();

const ENTETES = {
  date:["date","date de creation","creation"],
  sujet:["sujet","titre","tache","tâche"],
  collaboration:["collaboration","collaborateur","avec","qui"],
  objectif:["objectif","but"],
  echeance:["date d'echeance","echeance","date echeance","deadline","pour le"],
  statut:["statut","etat"],
  action:["action","actions","a faire"],
  commentaire:["commentaire","commentaires","note"],
  score:["difficulte","difficulté","score","etoiles"],
  rex:["rex","retour d'experience","retour"],
  tags:["tags","tag","mots cles","etiquettes"]
};

function cleDepuisEntete(h) {
  const n = sansAccents(h);
  for (const [cle, variantes] of Object.entries(ENTETES)) {
    if (variantes.some(v => sansAccents(v) === n)) return cle;
  }
  return null;
}

/* Accepte 25/08/2026, 25-08-2026 et 2026-08-25 */
function dateDepuisTexte(v) {
  const s = String(v || "").trim();
  if (!s) return "";
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return s;
  m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return "";
}

function statutDepuisTexte(v) {
  const n = sansAccents(v).replace(/[\s_]+/g, "-");
  if (!n) return "en-cours";
  if (n.startsWith("en-attente") || n === "attente") return "en-attente";
  if (n.startsWith("bloqu")) return "bloquee";
  if (n.startsWith("delegu")) return "deleguee";
  return "en-cours";
}

function scoreDepuisTexte(v) {
  const s = String(v || "").trim();
  if (!s) return null;
  const etoiles = (s.match(/★/g) || []).length;
  if (etoiles) return Math.min(5, etoiles);
  const n = parseInt(s, 10);
  return (n >= 1 && n <= 5) ? n : null;
}

function importCSV(file) {
  const r = new FileReader();
  r.onload = () => {
    const rows = parseCSV(String(r.result));
    if (rows.length < 2) {
      toast("Fichier vide : il faut une ligne d'intitulés puis au moins une tâche.", "warn");
      return;
    }

    const entetes = rows[0].map(cleDepuisEntete);
    if (!entetes.includes("sujet")) {
      toast("Colonne « Sujet » introuvable. Repartez du modèle fourni.", "warn");
      return;
    }

    const now = new Date().toISOString();
    let ajoutees = 0, ignorees = 0;

    rows.slice(1).forEach(cells => {
      const brut = {};
      entetes.forEach((cle, i) => { if (cle) brut[cle] = (cells[i] || "").trim(); });

      if (!brut.sujet) { ignorees++; return; }        // une tâche sans sujet n'a pas de sens

      data.tasks.unshift({
        ...taskDefaults(),
        id: uid(),
        date: dateDepuisTexte(brut.date) || todayISO(),
        sujet: brut.sujet,
        collaboration: brut.collaboration || "",
        objectif: brut.objectif || "",
        echeance: dateDepuisTexte(brut.echeance),
        statut: statutDepuisTexte(brut.statut),
        action: brut.action || "",
        commentaire: brut.commentaire || "",
        score: scoreDepuisTexte(brut.score),
        rex: brut.rex || "",
        tags: (brut.tags || "").split(/[,;|]/).map(s => s.trim()).filter(Boolean),
        archived: false,
        createdAt: now,
        updatedAt: now
      });
      ajoutees++;
    });

    if (!ajoutees) {
      toast("Aucune ligne exploitable : la colonne Sujet est vide partout.", "warn");
      return;
    }
    save(); queueSync(); renderAll();
    toast(`${ajoutees} tâche(s) importée(s)` +
          (ignorees ? `, ${ignorees} ligne(s) sans sujet ignorée(s).` : "."), "ok");
  };
  r.onerror = () => toast("Lecture du fichier impossible.", "warn");
  r.readAsText(file, "UTF-8");
}

/* Modèle généré à partir de vos intitulés de colonnes du moment */
function telechargerModele() {
  const entetes = ["Date", labelOf("sujet"), labelOf("collaboration"), labelOf("objectif"),
                   "Date d'échéance", "Statut", labelOf("action"), labelOf("commentaire"),
                   "Difficulté", "Tags", labelOf("rex")];

  const exemples = [
    [frDate(todayISO()), "Préparer la réunion de lancement", "Laurence", "Cadrer le périmètre",
     frDate(todayISO(Date.now() + 7 * 864e5)), "En cours", "Rédiger l'ordre du jour",
     "Support à diffuser 48 h avant", "3", "cadrage,réunion", ""],
    [frDate(todayISO()), "Récupérer la capsule", "Yohan", "Déployer sur la plateforme",
     frDate(todayISO(Date.now() + 14 * 864e5)), "En attente", "Relancer le fournisseur",
     "", "", "déploiement", ""]
  ];

  const ligne = arr => arr.map(v => `"${String(v).replace(/"/g, '""')}"`).join(";");
  const csv = [ligne(entetes), ...exemples.map(ligne)].join("\r\n");

  download(`modele-taches-TAF.csv`, "\uFEFF" + csv, "text/csv;charset=utf-8");
  toast("Modèle téléchargé. Remplissez-le, puis réimportez-le avec « Importer… ».", "ok");
}

/* ============================================================
   Notes en attente
   Ce qui n'est pas encore une tâche : une idée, une relance,
   un point à creuser. Une note se transforme en tâche d'un clic.
   ============================================================ */
function addNote(text) {
  const v = String(text || "").trim();
  if (!v) return false;
  const now = new Date().toISOString();
  data.tasks.unshift({ id:"n" + uid(), kind:"note", texte:v, createdAt:now, updatedAt:now });
  save(); queueSync(); renderNotes();
  return true;
}

function deleteNote(id) {
  const n = data.tasks.find(t => t.id === id);
  if (!n) return;
  n.deleted = true;
  n.deletedAt = new Date().toISOString();
  touch(n);
  save(); queueSync(); renderNotes();
  lastUndo = { type:"delete", id };
  toast("Note supprimée.", "warn", "Annuler", () => {
    const t = data.tasks.find(x => x.id === id);
    if (t) { retablir(t); save(); queueSync(); renderNotes(); }
  });
}

/* La note devient une tâche : son texte passe en sujet, la date du jour
   est posée, et le curseur atterrit sur la collaboration à renseigner. */
function noteToTask(id) {
  const n = data.tasks.find(t => t.id === id);
  if (!n) return;
  const now = new Date().toISOString();
  const t = {
    id:uid(), date:todayISO(), sujet:n.texte, collaboration:"", objectif:"",
    echeance:"", action:"", commentaire:"", rex:"",
    archived:false, createdAt:now, updatedAt:now
  };
  data.tasks.unshift(t);
  n.deleted = n.sansRetour = true;
  n.deletedAt = now;
  touch(n);
  save(); queueSync();

  setView("taches");
  renderTable(); renderNotes(); renderBoard();
  const tr = $(`tr[data-id="${t.id}"]`);
  if (tr) tr.scrollIntoView({ block:"center", behavior:"smooth" });
  openEditorFor(t.id, "collaboration");
  toast(`« ${t.sujet} » est devenue une tâche. Complétez la collaboration et l'échéance.`, "ok");
}

function renderNotes() {
  const list = notes();
  const box = $("#notes-list");
  if (!box) return;
  box.innerHTML = "";
  $("#notes-count").textContent = list.length;
  $("#notes-empty").hidden = list.length > 0;

  list.forEach((n, i) => {
    const li = el("li", { class:"note", "data-id":n.id });
    li.style.animationDelay = Math.min(i * 25, 300) + "ms";
    li.appendChild(el("span", { class:"note-tick" }));
    li.appendChild(el("span", {
      class:"note-text", "data-act":"edit", tabindex:"0", role:"button",
      title:"Cliquez pour modifier"
    }, n.texte));
    const acts = el("span", { class:"note-acts" });
    acts.appendChild(el("button", { class:"mini-btn", "data-act":"convert" }, "En faire une tâche"));
    acts.appendChild(el("button", { class:"note-x", "data-act":"del", title:"Supprimer la note", "aria-label":"Supprimer la note" }, "✕"));
    li.appendChild(acts);
    box.appendChild(li);
  });
}

function editNote(id) {
  const n = data.tasks.find(t => t.id === id);
  const li = $(`.note[data-id="${id}"]`);
  if (!n || !li) return;
  const span = $(".note-text", li);
  const input = el("input", { type:"text", class:"note-editor" });
  input.value = n.texte;
  span.replaceWith(input);
  input.focus(); input.select();

  let closed = false;
  const commit = () => {
    if (closed) return;
    closed = true;
    const v = input.value.trim();
    if (!v) { deleteNote(id); return; }
    if (v !== n.texte) { n.texte = v; touch(n); save(); queueSync(); }
    renderNotes();
  };
  input.addEventListener("blur", commit);
  input.addEventListener("keydown", e => {
    if (e.key === "Enter") { e.preventDefault(); commit(); }
    else if (e.key === "Escape") { e.preventDefault(); closed = true; renderNotes(); }
  });
}


/* ── Panneau détail v2 : statut, tags, score, récurrence, liens, fil ── */
function buildSheetExtra(t, body) {
  // Récurrence
  const recWrap = el("div", { class:"form-field" });
  recWrap.appendChild(el("label", {}, "Récurrence après archivage"));
  const recSel = el("select", { id:"f-rec" });
  [["","Aucune"],["semaine","Chaque semaine"],["mois","Chaque mois"],["trimestre","Chaque trimestre"]]
    .forEach(([v, l]) => {
      const o = el("option", { value:v }, l);
      if ((t.recurrence && t.recurrence.freq) === v || (!t.recurrence && v === "")) o.selected = true;
      recSel.appendChild(o);
    });
  recSel.addEventListener("change", () => {
    t.recurrence = recSel.value ? { freq:recSel.value, count:(t.recurrence||{}).count||0 } : null;
    touch(t); save(); queueSync();
  });
  recWrap.appendChild(recSel); body.appendChild(recWrap);

  // Liens vers d'autres tâches
  const lkWrap = el("div", { class:"form-field" });
  lkWrap.appendChild(el("label", {}, "Lié à d'autres tâches"));
  const lkList = el("ul", { class:"link-list" });
  renderLinks(t, lkList);
  lkWrap.appendChild(lkList);
  const lkAdd = el("select", { class:"link-add-sel", "aria-label":"Ajouter un lien" });
  lkAdd.appendChild(el("option", { value:"" }, "Relier à…"));
  actives().filter(x => x.id !== t.id && !(t.linkedTo||[]).includes(x.id)).forEach(x => {
    lkAdd.appendChild(el("option", { value:x.id }, x.sujet || x.id));
  });
  lkAdd.addEventListener("change", () => {
    if (!lkAdd.value) return;
    t.linkedTo = [...new Set([...(t.linkedTo||[]), lkAdd.value])];
    touch(t); save(); queueSync(); renderLinks(t, lkList);
    lkAdd.querySelector("option[value='']").selected = true;
    lkAdd.querySelector(`option[value="${lkAdd.value}"]`)?.remove();
  });
  lkWrap.appendChild(lkAdd); body.appendChild(lkWrap);

  // Fil de commentaires
  const cmWrap = el("div", { class:"form-field" });
  cmWrap.appendChild(el("label", {}, "Journal de bord"));
  const cmFil = el("div", { class:"comment-fil" });
  renderComments(t, cmFil);
  cmWrap.appendChild(cmFil);
  const cmAdd = el("div", { class:"comment-add" });
  const cmIn = el("textarea", { placeholder:"Ajouter une note horodatée…", rows:"2" });
  const cmBtn = el("button", { class:"primary-btn", style:"align-self:flex-end" }, "Ajouter");
  cmBtn.addEventListener("click", () => {
    const v = cmIn.value.trim(); if (!v) return;
    const now = new Date().toISOString();
    const cmt = { id:uid(), texte:v, at:now, updatedAt:now };
    t.comments = [...(t.comments||[]), cmt];
    touch(t); save(); queueSync();
    cmIn.value = ""; renderComments(t, cmFil);
  });
  cmIn.addEventListener("keydown", e => {
    if ((e.ctrlKey||e.metaKey) && e.key==="Enter") { e.preventDefault(); cmBtn.click(); }
  });
  cmAdd.append(cmIn, cmBtn); cmWrap.append(cmAdd); body.appendChild(cmWrap);

  // Modèle
  const mdWrap = el("div", { class:"form-field" });
  const mdBtn = el("button", { type:"button", class:"ghost-btn bt-modele", id:"sheet-modele" }, "Enregistrer comme modèle");
  mdBtn.addEventListener("click", () => enregistrerModele(t));
  mdWrap.append(el("span", { class:"lbl" }, "Modèle"), mdBtn,
    el("p", { class:"cfg-note" }, "Garde le sujet, les étapes, les jalons et les délais pour les prochaines tâches du même type."));
  body.appendChild(mdWrap);
}

function renderLinks(t, ul) {
  ul.innerHTML = "";
  const issues = pastilleIssues(t);
  if (issues) { const li = el("li"); li.appendChild(issues); ul.appendChild(li); }
  (t.linkedTo||[]).forEach(id => {
    const linked = data.tasks.find(x => x.id === id && !x.deleted);
    if (!linked) return;
    const li = el("li", { class:"link-item" + (linked.archived ? " is-fait" : "") });
    if (sheetIsNew) li.appendChild(el("span", {}, linked.sujet || id));
    else {
      const o = el("button", { type:"button", class:"link-nom", title:"Ouvrir la fiche" }, linked.sujet || "Sans sujet");
      o.addEventListener("click", () => { closeSheet(); openSheet(id); });
      li.appendChild(o);
    }
    if (linked.archived) li.appendChild(el("small", {}, "terminée"));
    const rm = el("button", { class:"note-x", title:"Retirer le lien" }, "✕");
    rm.addEventListener("click", () => {
      t.linkedTo = (t.linkedTo||[]).filter(x => x !== id);
      touch(t); save(); queueSync(); renderLinks(t, ul);
    });
    li.appendChild(rm); ul.appendChild(li);
  });
  if (!ul.children.length) {
    ul.appendChild(el("li", { class:"cfg-note" }, "Aucun lien."));
  }
}

function renderComments(t, fil) {
  fil.innerHTML = "";
  const list = (t.comments||[]).filter(c => !c.deleted)
    .sort((a, b) => String(a.at).localeCompare(String(b.at)));
  list.forEach(c => {
    const div = el("div", { class:"comment" });
    div.appendChild(el("span", { class:"comment-when" }, frDate(todayISO(c.at)) + " " + heureLocale(c.at)));
    div.appendChild(el("p", { class:"comment-text" }, c.texte));
    const rm = el("button", { class:"note-x", title:"Supprimer" }, "✕");
    rm.addEventListener("click", () => {
      c.deleted = true; touch(t); save(); queueSync(); renderComments(t, fil);
    });
    div.appendChild(rm); fil.appendChild(div);
  });
  if (!list.length) fil.appendChild(el("p", { class:"cfg-note" }, "Aucune note pour l'instant."));
}

function refreshTagSelects() {
  const allTags = [...new Set(live().flatMap(t => t.tags||[]))].sort();
  ["f-tag","f-tag-arch"].forEach(id => {
    const sel = $("#"+id);
    if (!sel) return;
    const cur = sel.value;
    sel.innerHTML = "";
    sel.appendChild(el("option", { value:"" }, "Tag"));
    allTags.forEach(tg => {
      const o = el("option", { value:tg }, tg);
      if (tg === cur) o.selected = true;
      sel.appendChild(o);
    });
  });
}





/* ============================================================
   Partage en lecture seule
   ============================================================ */
const SHARE_KEY = "taf-share-token";

function openSharePanel() {
  const pnl = $("#share-panel");
  if (!pnl) return;
  const existing = data.sync.shareToken;
  pnl.innerHTML = "";
  if (!data.sync.enabled) {
    pnl.appendChild(el("p", { class:"cfg-note" }, "Activez d'abord la synchronisation : le lien montre les tâches rangées sur votre espace."));
    return;
  }

  /* La révocation passe par le serveur : tant qu'il n'a pas répondu, rien n'est annoncé. */
  const boutonRevoquer = libelle => {
    const rm = el("button", { type:"button", class:"danger-btn" }, libelle);
    rm.addEventListener("click", async () => {
      rm.disabled = true;
      try {
        const r = await fetch(API + "/share/revoke", { method:"POST", headers:{ "Content-Type":"application/json" },
          body: JSON.stringify({ space:data.sync.space }) });
        const d = await r.json().catch(() => ({}));
        if (!r.ok || !d.ok) throw new Error(d.error || ("HTTP " + r.status));
        data.sync.shareToken = null; save(); openSharePanel();
        toast(d.revoques ? "Liens révoqués : les adresses déjà envoyées ne fonctionnent plus." : "Aucun lien n'était actif.", "ok");
      } catch (e) {
        rm.disabled = false;
        toast("Révocation impossible, le lien reste actif : " + (e.message || e), "warn");
      }
    });
    return rm;
  };

  if (existing) {
    const url = location.origin + "/?share=" + existing;
    pnl.appendChild(el("p", { class:"cfg-note" },
      "Partagez ce lien en lecture seule. Tous ceux qui l'ont peuvent voir vos tâches en cours, sans pouvoir les modifier."));
    const row = el("div", { class:"sound-pick" });
    const inp = el("input", { type:"text", value:url, readonly:"true", "aria-label":"Lien de partage" });
    const cp = el("button", { type:"button", class:"ghost-btn" }, "Copier");
    cp.addEventListener("click", () => {
      navigator.clipboard.writeText(url).catch(() => {});
      cp.textContent = "Copié"; setTimeout(() => cp.textContent = "Copier", 1400);
    });
    row.append(inp, cp);
    const act = el("div", { class:"cfg-actions", style:"margin-top:10px" });
    act.appendChild(boutonRevoquer("Révoquer le lien"));
    pnl.append(row, act, el("p", { class:"cfg-note" }, "La révocation coupe tous les liens de votre espace, y compris ceux créés sur un autre appareil."));
    /* Révoqué depuis un autre appareil ? On ne montre pas un lien mort. */
    fetch(API + "/share/" + existing).then(r => {
      if (r.status === 404 && data.sync.shareToken === existing) { data.sync.shareToken = null; save(); openSharePanel(); }
    }).catch(() => {});
  } else {
    pnl.appendChild(el("p", { class:"cfg-note" },
      "Créez un lien public en lecture seule pour permettre à un collègue de suivre vos tâches sans accéder aux réglages."));
    const act = el("div", { class:"cfg-actions" });
    const btn = el("button", { type:"button", class:"primary-btn" }, "Créer un lien de partage");
    btn.addEventListener("click", async () => {
      btn.disabled = true;
      const token = uid() + uid();
      try {
        const r = await fetch(API + "/sync", {
          method:"POST", headers:{ "Content-Type":"application/json" },
          body: JSON.stringify({ space:data.sync.space, tasks:data.tasks,
            meta:{ columns:data.columns, settings:settingsForSync(), updatedAt:data.metaUpdatedAt },
            shareToken:token })
        });
        if (!r.ok) throw new Error("HTTP " + r.status);
        data.sync.shareToken = token; save(); openSharePanel();
      } catch (e) {
        btn.disabled = false;
        toast("Lien non créé : " + (navigator.onLine ? (e.message || e) : "vous êtes hors ligne") + ".", "warn");
      }
    });
    act.append(btn, boutonRevoquer("Couper les anciens liens"));
    pnl.append(act, el("p", { class:"cfg-note" }, "Avant janvier 2027, un lien révoqué restait en fait actif. « Couper les anciens liens » les désactive tous."));
  }
}

/* Lecture seule : on vérifie si on est en mode partage */
function checkShareMode() {
  const url = new URL(location.href);
  const token = url.searchParams.get("share");
  if (!token) return false;
  document.body.classList.add("is-share");
  document.title = "TAF — Vue partagée";
  loadSharedView(token);
  return true;
}

async function loadSharedView(token) {
  const msg = el("div", { class:"share-loading" }, "Chargement de la vue partagée…");
  document.body.innerHTML = ""; document.body.appendChild(msg);
  try {
    const r = await fetch("/api/share/" + token);
    if (!r.ok) throw new Error("Lien invalide ou expiré.");
    const d = await r.json();
    renderReadOnly(d.tasks || [], d.columns || []);
  } catch(e) {
    msg.textContent = "Lien invalide ou expiré. Demandez un nouveau lien au propriétaire.";
  }
}

function renderReadOnly(tasks, cols) {
  document.body.innerHTML = `
    <header class="app-head"><div class="app-head-in">
      <div class="logo-square"><span>TAF</span></div>
      <div class="head-titles">
        <h1>Travail à Faire</h1>
        <p class="head-sub" style="color:var(--signal)">Vue en lecture seule</p>
      </div>
      <div class="majin-block">by Majin</div>
    </div></header>
    <main class="app-main" id="share-main"></main>`;
  const main = document.getElementById("share-main");
  const actives = tasks.filter(t => !t.deleted && !t.archived);
  if (!actives.length) { main.innerHTML = "<p style='padding:40px;color:var(--o-grey-2)'>Aucune tâche en cours à afficher.</p>"; return; }
  const wrap = el("div", { class:"table-scroll", style:"border:2px solid var(--o-black)" });
  const table = el("table", { class:"pic-table" });
  const thead = el("thead"); const tr = el("tr");
  tr.appendChild(el("th", {}, "Statut"));
  (cols.length ? cols : []).filter(c => c.visible).forEach(c => tr.appendChild(el("th",{},c.label)));
  thead.appendChild(tr); table.appendChild(thead);
  const tbody = el("tbody");
  actives.forEach(t => {
    const row = el("tr");
    const st = STATUTS[t.statut||"en-cours"]||STATUTS["en-cours"];
    const td0 = el("td", {}); td0.appendChild(el("span",{class:"statut-badge badge-" + (t.statut||"en-cours")},st.label));
    row.appendChild(td0);
    (cols.length ? cols : []).filter(c => c.visible).forEach(c => {
      const v = c.type==="date" ? frDate(t[c.key]) : (t[c.key]||"—");
      row.appendChild(el("td",{},v));
    });
    tbody.appendChild(row);
  });
  table.appendChild(tbody); wrap.appendChild(table); main.appendChild(wrap);
}

/* ============================================================
   Synchronisation multi-appareils (Cloudflare D1)
   Le code d'espace ne quitte jamais l'appareil : seul son
   empreinte SHA-256 est envoyée au serveur.
   ============================================================ */
let syncTimer = null, syncing = false;

async function spaceHash(passphrase) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("pic:" + passphrase));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}

function setSyncState(state, detail) {
  const dot = $("#sync-dot");
  if (!dot) return;
  const labels = {
    off:"Synchronisation désactivée",
    ok:"Synchronisé",
    running:"Synchronisation en cours…",
    pending:"Modifications en attente",
    offline:"Hors ligne — sauvegarde locale",
    error:"Échec de la synchronisation"
  };
  dot.className = "sync-status is-" + state;
  const court = { off:"Sur cet appareil", ok:"Synchronisé", running:"Synchronisation…",
                  pending:"En attente", offline:"Hors ligne", error:"Échec de synchro" };
  const txt = $("#sync-txt");
  if (txt) txt.textContent = court[state] || state;
  const when = data.sync.lastAt ? " · dernier échange à " + new Date(data.sync.lastAt).toLocaleTimeString("fr-FR", { hour:"2-digit", minute:"2-digit" }) : "";
  dot.title = (labels[state] || state) + (detail ? " — " + detail : "") + when +
              (data.sync.enabled ? " · cliquer pour synchroniser" : " · cliquer pour l'activer");
  const line = $("#sync-state");
  if (line) line.textContent = (labels[state] || state) + (detail ? " — " + detail : "") + when;
}

function queueSync() {
  if (!data.sync.enabled) return;
  setSyncState("pending");
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => syncNow(true), 1500);
}

function settingsForSync() {
  const s = { reminders:data.settings.reminders, lead:data.settings.lead };
  if (data.settings.couleursLe) { s.couleurs = data.settings.couleurs; s.couleursLe = data.settings.couleursLe; }
  if (data.settings.favorisLe) { s.favoris = data.settings.favoris; s.favorisLe = data.settings.favorisLe; }
  if (data.settings.congesLe) ["feries", "alsace", "conges", "congesLe"].forEach(k => { s[k] = data.settings[k]; });
  return s;
}

async function syncNow(silent) {
  if (!data.sync.enabled || !data.sync.space) return;
  if (syncing) return;
  if (!navigator.onLine) { setSyncState("offline"); return; }
  syncing = true;
  setSyncState("running");
  try {
    const res = await fetch(API + "/sync", {
      method:"POST",
      headers:{ "Content-Type":"application/json" },
      body: JSON.stringify({
        space: data.sync.space,
        tasks: data.tasks,
        meta: { columns:data.columns, settings:settingsForSync(), updatedAt:data.metaUpdatedAt }
      })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || ("HTTP " + res.status));
    }
    const payload = await res.json();
    const changed = mergeRemote(payload);
    data.sync.lastAt = payload.serverTime || new Date().toISOString();
    silencieux(save);                    // ce qui vient d'un autre appareil ne s'annule pas ici
    setSyncState("ok");
    if (changed) { renderAll(); if (!silent) toast("Données à jour sur cet appareil.", "ok"); }
    else if (!silent) toast("Tout est déjà synchronisé.", "ok");
  } catch (e) {
    setSyncState(navigator.onLine ? "error" : "offline", String(e.message || e));
    if (!silent) toast("Synchronisation impossible : " + (e.message || e), "warn");
  } finally {
    syncing = false;
  }
}

/* La couleur a sa propre date : un appareil neuf, encore en orange par défaut,
   ne doit pas effacer le choix fait ailleurs. Le choix le plus récent gagne. */
function fusionnerCouleur(m) {
  const d = data.settings, r = (m && m.settings) || {}, ici = d.couleursLe || "", labas = String(r.couleursLe || "");
  if (COULEURS[r.couleurs] && labas > ici) {
    const change = d.couleurs !== r.couleurs;
    d.couleurs = r.couleurs; d.couleursLe = labas;
    applyTheme();
    return change;
  }
  if (ici > labas) {             // l'espace ne connaît pas encore ce choix : on le renvoie
    data.metaUpdatedAt = new Date(Math.max(Date.now(), new Date(data.metaUpdatedAt).getTime() + 1)).toISOString();
    setTimeout(queueSync, 0);
  }
  return false;
}
/* Filtres favoris : même règle que la couleur, la liste la plus récente gagne */
const congesValides = l => (Array.isArray(l) ? l : []).filter(c => c && /^\d{4}-\d\d-\d\d$/.test(c.du) && /^\d{4}-\d\d-\d\d$/.test(c.au) && c.du <= c.au)
  .map(c => ({ id:String(c.id || uid()), du:c.du, au:c.au, nom:String(c.nom || "").slice(0, 40) })).sort((a, b) => a.du.localeCompare(b.du));
function fusionnerConges(m) {
  const d = data.settings, r = (m && m.settings) || {}, ici = d.congesLe || "", labas = String(r.congesLe || "");
  if (labas > ici) {
    d.conges = congesValides(r.conges); d.feries = r.feries !== false; d.alsace = r.alsace === true; d.congesLe = labas;
    return true;
  }
  if (ici > labas) {
    data.metaUpdatedAt = new Date(Math.max(Date.now(), new Date(data.metaUpdatedAt).getTime() + 1)).toISOString();
    setTimeout(queueSync, 0);
  }
  return false;
}
function fusionnerFavoris(m) {
  const d = data.settings, r = (m && m.settings) || {}, ici = d.favorisLe || "", labas = String(r.favorisLe || "");
  if (Array.isArray(r.favoris) && labas > ici) {
    d.favoris = r.favoris.filter(f => f && typeof f === "object").map(f => Object.fromEntries(CLES_FILTRE.map(k => [k, String(f[k] || "")])))
      .filter(f => (!f.statut || STATUTS[f.statut]) && CLES_FILTRE.some(k => f[k]));
    d.favorisLe = labas;
    return true;
  }
  if (ici > labas) {
    data.metaUpdatedAt = new Date(Math.max(Date.now(), new Date(data.metaUpdatedAt).getTime() + 1)).toISOString();
    setTimeout(queueSync, 0);
  }
  return false;
}
/* Fusion : la version la plus récemment modifiée gagne, tâche par tâche. */
function mergeRemote(payload) {
  let changed = false;
  const byId = new Map(data.tasks.map(t => [t.id, t]));

  (payload.tasks || []).forEach(r => {
    if (!r || !r.id) return;
    const local = byId.get(r.id);
    if (!local) { data.tasks.push(r); changed = true; return; }
    const a = String(r.updatedAt || ""), b = String(local.updatedAt || "");
    if (a > b) { Object.assign(local, r); changed = true; }
  });

  const m = payload.meta;
  if (m && m.updatedAt && String(m.updatedAt) > String(data.metaUpdatedAt)) {
    if (Array.isArray(m.columns) && m.columns.length) {
      data.columns = DEFAULT_COLUMNS.map(def => {
        const f = m.columns.find(c => c.key === def.key);
        return f ? { ...def, label:f.label || def.label, visible:f.visible !== false } : { ...def };
      });
    }
    if (m.settings) {
      if (typeof m.settings.lead === "number") data.settings.lead = m.settings.lead;
      if (typeof m.settings.reminders === "boolean") data.settings.reminders = m.settings.reminders;
    }
    data.metaUpdatedAt = m.updatedAt;
    changed = true;
  }
  if (fusionnerCouleur(m)) changed = true;
  if (fusionnerFavoris(m)) changed = true;
  if (fusionnerConges(m)) changed = true;
  return changed;
}

/* Les captures utilisent le même code d'espace que la synchro D1.
   Elles ne partent vers R2 que si le projet a la liaison TAF_CAPTURES
   (vérifié via /api/ping) ; sinon elles restent sur l'appareil. */
async function configurerCaptures() {
  if (!PJ() || !PJ().capturesSync) return;
  const s = PJ().capturesSync;
  if (!data.sync.enabled || !data.sync.space) {
    s.configurer({ espace:"" });
    majEtatCaptures();
    return;
  }
  let r2 = data.sync.r2 === true;          // hors ligne : dernier état connu
  try {
    const r = await fetch(API + "/ping", { cache:"no-store" });
    if (r.ok) { r2 = !!(await r.json()).r2; }
  } catch (e) { /* hors ligne */ }
  if (data.sync.r2 !== r2) { data.sync.r2 = r2; save(); }
  s.configurer({ url: API + "/captures", espace: r2 ? data.sync.space : "" });
  majEtatCaptures();
  if (r2) s.toutSynchroniser(live(), t => { touch(t); save(); queueSync(); }).then(majEtatCaptures);
}
function majEtatCaptures() {
  const line = $("#captures-state");
  if (!line || !PJ() || !PJ().capturesSync) return;
  const s = PJ().capturesSync;
  if (!data.sync.enabled) { line.textContent = ""; return; }
  if (!s.estActif()) {
    line.textContent = "Captures d'écran : sur cet appareil uniquement (aucun bucket R2 relié au projet, voir docs/CLOUDFLARE-R2.md).";
    return;
  }
  const attente = s.enAttente(live());
  line.textContent = attente
    ? `Captures d'écran : ${attente} en attente d'envoi vers R2.`
    : "Captures d'écran : disponibles sur tous vos appareils (Cloudflare R2).";
}

async function enableSync(passphrase) {
  const code = String(passphrase || "").trim();
  if (code.length < 8) { toast("Le code d'espace doit faire au moins 8 caractères.", "warn"); return false; }
  data.sync.space = await spaceHash(code);
  data.sync.enabled = true;
  touchMeta();
  save();
  await writeSpaceForWorker();
  await syncNow(false);
  configurerCaptures();
  return true;
}

function disableSync() {
  data.sync.enabled = false;
  data.sync.space = "";
  data.sync.lastAt = null;
  save();
  configurerCaptures();
  setSyncState("off");
  toast("Synchronisation désactivée. Les données restent sur cet appareil.", "ok");
}

/* Le service worker a besoin de l'espace pour composer la notification. */
async function writeSpaceForWorker() {
  if (!("caches" in window)) return;
  try {
    const c = await caches.open("pic-meta");
    await c.put("/__pic/space", new Response(data.sync.space || ""));
  } catch (e) { /* sans importance */ }
}

/* ============================================================
   Rappels poussés (Web Push)
   ============================================================ */
function b64ToBytes(base64) {
  const pad = "=".repeat((4 - base64.length % 4) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}

async function enablePush() {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    toast("Ce navigateur ne gère pas les rappels poussés. Sur iPhone, ajoutez d'abord TAF à l'écran d'accueil.", "warn");
    return;
  }
  if (!data.sync.enabled) { toast("Activez d'abord la synchronisation : les rappels s'appuient dessus.", "warn"); return; }

  const perm = await Notification.requestPermission();
  if (perm !== "granted") { toast("Autorisation refusée. Les rappels resteront dans l'application.", "warn"); updatePushState(); return; }

  try {
    const reg = await navigator.serviceWorker.ready;
    const { publicKey } = await (await fetch(API + "/push/vapid")).json();
    if (!publicKey) throw new Error("clé serveur absente");

    const sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: b64ToBytes(publicKey)
    });
    const res = await fetch(API + "/push/subscribe", {
      method:"POST", headers:{ "Content-Type":"application/json" },
      body: JSON.stringify({ space:data.sync.space, subscription:sub.toJSON() })
    });
    if (!res.ok) throw new Error("enregistrement refusé");

    data.sync.pushEndpoint = sub.endpoint;
    save();
    await writeSpaceForWorker();
    toast("Rappels activés. Vous serez prévenu chaque matin, application fermée.", "ok");
  } catch (e) {
    toast("Activation impossible : " + (e.message || e), "warn");
  }
  updatePushState();
}

async function disablePush() {
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      await fetch(API + "/push/unsubscribe", {
        method:"POST", headers:{ "Content-Type":"application/json" },
        body: JSON.stringify({ endpoint: sub.endpoint })
      }).catch(() => {});
      await sub.unsubscribe();
    }
  } catch (e) { /* déjà parti */ }
  data.sync.pushEndpoint = null;
  save();
  updatePushState();
  toast("Rappels poussés désactivés.", "ok");
}

async function updatePushState() {
  const line = $("#push-state"), on = $("#btn-push-on"), off = $("#btn-push-off");
  if (!line) return;
  if (!("PushManager" in window)) {
    line.textContent = "Rappels poussés indisponibles ici. Sur iPhone, ajoutez TAF à l'écran d'accueil puis rouvrez ce réglage.";
    if (on) on.hidden = true; if (off) off.hidden = true;
    return;
  }
  let active = false;
  try {
    const reg = await navigator.serviceWorker.ready;
    active = !!(await reg.pushManager.getSubscription());
  } catch (e) { active = false; }
  line.textContent = active
    ? "Rappels actifs : une notification chaque matin si une échéance approche, même application fermée."
    : "Inactifs. Les rappels ne s'affichent que si TAF est ouvert.";
  if (on) on.hidden = active;
  if (off) off.hidden = !active;
}

/* ============================================================
   Synthèse REX par période
   ============================================================ */
function periodBounds(range) {
  const now = new Date();
  const y = now.getFullYear(), q = Math.floor(now.getMonth() / 3);
  const mk = (yy, mm, dd) => new Date(Date.UTC(yy, mm, dd)).toISOString().slice(0, 10);

  if (range === "q-current") return { from:mk(y, q * 3, 1), to:mk(y, q * 3 + 3, 0), label:`T${q + 1} ${y}` };
  if (range === "q-prev") {
    const pq = q === 0 ? 3 : q - 1, py = q === 0 ? y - 1 : y;
    return { from:mk(py, pq * 3, 1), to:mk(py, pq * 3 + 3, 0), label:`T${pq + 1} ${py}` };
  }
  if (range === "year") return { from:mk(y, 0, 1), to:mk(y, 12, 0), label:`Année ${y}` };
  if (range === "year-prev") return { from:mk(y - 1, 0, 1), to:mk(y - 1, 12, 0), label:`Année ${y - 1}` };
  return { from:"0000-01-01", to:"9999-12-31", label:"Depuis le début" };
}

function synthData(range) {
  const b = periodBounds(range);
  const list = archived().filter(t => {
    const d = jourClos(t);
    return d && d >= b.from && d <= b.to;
  }).sort((x, y) => String(x.archivedAt).localeCompare(String(y.archivedAt)));

  const delays = list.map(leadTime).filter(v => v !== null);
  const groups = {};
  list.forEach(t => {
    const k = (t.collaboration || "").trim() || "Sans collaboration";
    (groups[k] = groups[k] || []).push(t);
  });

  return {
    bounds:b, list, groups,
    stats:{
      closes:list.length,
      avec:list.filter(t => (t.rex || "").trim()).length,
      collabs:Object.keys(groups).length,
      moyen:delays.length ? Math.round(delays.reduce((s, v) => s + v, 0) / delays.length) : null
    }
  };
}

let synthRange = "q-current";

/* ---------- REX à la suite ----------
   Une fiche après l'autre ; le texte est gardé au fil de la frappe, comme dans la fiche. */
let suite = null;        // { ids, i, session }
const tacheSuite = () => suite && data.tasks.find(t => t.id === suite.ids[suite.i] && !t.deleted);
function ouvrirSuite(liste) {
  const ids = liste.filter(t => !t.deleted && t.archived && !(t.rex || "").trim()).map(t => t.id);
  if (!ids.length) { toast("Tous les REX sont déjà écrits.", "ok"); return; }
  if (rexOuvert) fermerRex();
  suite = { ids, i:0, session:Date.now() };
  $("#suite").showModal();
  renderSuite();
}
function allerSuite(pas) {
  let i = suite.i + pas;
  while (suite.ids[i] && !data.tasks.some(t => t.id === suite.ids[i] && !t.deleted)) i += pas;      // supprimée entre-temps
  if (i >= suite.ids.length) { $("#suite").close(); return; }
  if (i >= 0) { suite.i = i; renderSuite(); }
}
function finirSuite() {
  if (!suite) return;
  const l = suite.ids.map(id => data.tasks.find(t => t.id === id)).filter(t => t && !t.deleted);
  const n = l.filter(t => (t.rex || "").trim()).length, reste = l.length - n;
  suite = null;
  renderView(); renderArchives(); renderBoard();
  if (n) toast(`${n} REX ${n > 1 ? "écrits" : "écrit"}${reste ? `, ${reste} à écrire plus tard` : ""}.`, "ok");
}
function renderSuite() {
  const t = tacheSuite(), box = $("#suite-corps"), n = suite.ids.length, der = suite.i === n - 1;
  if (!t) { allerSuite(1); return; }
  $("#suite-rang").textContent = `${suite.i + 1} sur ${n}`;
  $("#suite-barre").style.width = (suite.i + 1) / n * 100 + "%";
  $("#suite-avant").disabled = suite.i === 0;
  box.textContent = "";
  box.append(el("h3", {}, t.sujet || "Sans sujet"),
    el("p", { class:"psub" }, [(t.collaboration || "").trim(), `du ${frDate(debutTache(t))} au ${frDate(jourClos(t))}`].filter(Boolean).join(" · ")));
  /* De quoi se souvenir de la tâche avant d'écrire */
  const journal = (t.comments || []).filter(c => !c.deleted).sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 3);
  const notes = ["objectif", "action", "commentaire"].filter(k => (t[k] || "").trim()).map(k => [labelOf(k), t[k].trim()])
    .concat(journal.map(c => ["Journal, " + frDate(todayISO(c.at)), c.texte]));
  if (notes.length) {
    const dl = el("dl", { class:"suite-rappel" });
    notes.forEach(([k, v]) => dl.append(el("dt", {}, k), el("dd", {}, v)));
    box.appendChild(dl);
  }
  const champ = el("div", { class:"form-field is-rex" });
  const ta = el("textarea", { id:"suite-texte", rows:"5", placeholder:"Ce qui a marché, ce que je referais autrement." });
  ta.value = t.rex || "";
  const dire = () => { const ecrit = !!ta.value.trim(); $("#suite-ok").textContent = der ? "Terminer" : ecrit ? "Suivant" : "Passer"; $("#suite-ok").className = ecrit || der ? "primary-btn" : "ghost-btn"; };
  ta.addEventListener("input", () => { t.rex = ta.value; touch(t); save(); queueSync(); dire(); });
  champ.append(el("label", { for:"suite-texte" }, labelOf("rex")), ta);
  box.appendChild(champ);
  const c = cols().find(x => x.key === "score");
  if (c) box.appendChild(sheetScore(t, c, false));
  dire();
  box.scrollTop = 0;
  ta.focus({ preventScroll:true });
}
function wireSuite() {
  const d = $("#suite");
  $("#btn-suite").addEventListener("click", () => ouvrirSuite(filteredArchives()));
  $("#suite-ok").addEventListener("click", () => allerSuite(1));
  $("#suite-avant").addEventListener("click", () => allerSuite(-1));
  $("#suite-fermer").addEventListener("click", () => d.close());
  d.addEventListener("close", finirSuite);
  d.addEventListener("keydown", e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); allerSuite(1); } });
}
function openSynth() {
  $("#synth-range").value = synthRange;
  renderSynth();
  $("#synth-backdrop").hidden = false;
  document.body.style.overflow = "hidden";
}
function closeSynth() {
  $("#synth-backdrop").hidden = true;
  document.body.style.overflow = "";
}

function renderSynth() {
  const d = synthData(synthRange);
  $("#synth-title").textContent = "Synthèse REX — " + d.bounds.label;
  const box = $("#synth-body");
  box.innerHTML = "";

  if (!d.list.length) {
    box.appendChild(el("p", { class:"synth-empty" },
      "Aucune tâche archivée sur cette période. Choisissez une période plus large."));
    $("#synth-print").disabled = true;
    return;
  }
  $("#synth-print").disabled = false;

  const stats = el("div", { class:"synth-stats" });
  [
    [d.stats.closes, "tâches closes"],
    [d.stats.avec + " / " + d.stats.closes, "REX rédigés"],
    [d.stats.collabs, "collaborations"],
    [d.stats.moyen === null ? "—" : d.stats.moyen + " j", "délai moyen"]
  ].forEach(([n, l]) => {
    const s = el("div", { class:"synth-stat" });
    s.appendChild(el("strong", {}, String(n)));
    s.appendChild(el("span", {}, l));
    stats.appendChild(s);
  });
  box.appendChild(stats);

  Object.entries(d.groups)
    .sort((a, b2) => b2[1].length - a[1].length)
    .forEach(([name, items]) => {
      const sec = el("section", { class:"synth-group" });
      const h = el("h3", { class:"synth-group-title" });
      h.append(name, el("span", { class:"synth-group-n" }, items.length + " tâche" + (items.length > 1 ? "s" : "")));
      sec.appendChild(h);
      items.forEach(t => {
        const it = el("article", { class:"synth-item" + ((t.rex || "").trim() ? "" : " is-void") });
        const head = el("div", { class:"synth-item-head" });
        head.appendChild(el("strong", {}, t.sujet || "Sans sujet"));
        head.appendChild(el("span", { class:"synth-when" },
          frDate(jourClos(t)) + (leadTime(t) !== null ? " · " + leadTime(t) + " j" : "")));
        it.appendChild(head);
        if (t.objectif) it.appendChild(el("p", { class:"synth-obj" }, labelOf("objectif") + " : " + t.objectif));
        it.appendChild(el("p", { class:"synth-rex" },
          (t.rex || "").trim() || "REX non rédigé."));
        if (PJ() && PJ().rexCaptures.aDesCapturesRex(t)) {
          const slot = el("div", { class:"rex-captures" });
          it.appendChild(slot);
          PJ().rexCaptures.affichage(t).then(b => slot.appendChild(b));
        }
        sec.appendChild(it);
      });
      box.appendChild(sec);
    });
}

/* ============================================================
   Navigation & événements
   ============================================================ */
/* ============================================================
   Exporter et imprimer — une seule fenêtre pour tous les documents
   ============================================================ */
const EXPORT_DOCS = [
  { k:"liste", title:"Liste des tâches", desc:"Le tableau, groupé par statut", fmts:["pdf", "csv"], land:true,
    ico:'<rect x="3" y="4" width="18" height="16"/><path d="M3 9h18M7 13h10M7 16.5h7"/>' },
  { k:"jour",  title:"Aujourd'hui", desc:"Retards, échéances et jalons du jour", fmts:["pdf"], land:false,
    ico:'<rect x="5" y="3" width="14" height="18"/><path d="M8 8l1.5 1.5L12 7M14 8.5h2.5M8 14l1.5 1.5L12 13M14 14.5h2.5"/>' },
  { k:"semaine", title:"Bilan de la semaine", desc:"Tâches terminées, REX et échéances à venir", fmts:["pdf"], land:false,
    ico:'<rect x="5" y="3" width="14" height="18"/><path d="M8 8l1.5 1.5L12 7M14 8.5h2.5M8 13h8M8 16.5h5"/>' },
  { k:"annee", title:"Bilan de l'année", desc:"Chiffres, mois par mois, REX marquants", fmts:["pdf"], land:false,
    ico:'<rect x="5" y="3" width="14" height="18"/><path d="M8.5 17v-4M12 17V8M15.5 17v-6"/>' },
  { k:"cal",   title:"Calendrier du mois", desc:"Les échéances d'un mois, à afficher ou à emporter", fmts:["pdf"], land:true,
    ico:'<rect x="3" y="5" width="18" height="16"/><path d="M3 10h18M8 3v4M16 3v4M7 14h3M14 14h3M7 17.5h3"/>' },
  { k:"agenda", title:"Vers mon agenda", desc:"Échéances et jalons, pour Outlook ou Google Agenda", fmts:["ics"], land:false,
    ico:'<rect x="3" y="5" width="18" height="16"/><path d="M3 10h18M8 3v4M16 3v4M12 12.5v6M9 15.5h6"/>' },
  { k:"frise", title:"Frise chronologique", desc:"Le planning des tâches, de la création à l'échéance", fmts:["pdf"], land:true,
    ico:'<path d="M3 4v16"/><rect x="5" y="6" width="9" height="3"/><rect x="9" y="11" width="11" height="3"/><rect x="6" y="16" width="7" height="3"/>' },
  { k:"bord",  title:"Tableau de bord", desc:"Chiffres clés, graphiques, échéances", fmts:["pdf"], land:true,
    ico:'<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>' },
  { k:"synth", title:"Synthèse REX", desc:"Les retours d'expérience d'une période", fmts:["pdf"], land:false,
    ico:'<path d="M5 3h10l4 4v14H5z"/><path d="M15 3v4h4M8 12h8M8 15.5h8M8 19h5"/>' },
  { k:"fiche", title:"Fiche tâche", desc:"Une tâche, pour un point ou une réunion", fmts:["pdf"], land:false,
    ico:'<rect x="5" y="3" width="14" height="18"/><path d="M8 7h8M8 10.5h8M8 14h4"/><rect x="8" y="16.5" width="2.5" height="2.5"/>' },
  { k:"sauv",  title:"Sauvegarde complète", desc:"Tout TAF dans un seul fichier, images comprises", fmts:["json"], land:false,
    ico:'<path d="M12 3v12M7 10l5 5 5-5M4 17v4h16v-4"/>' }
];
const exp = {
  doc:"liste", fmt:"pdf", tache:null,
  liste:{ filtres:true, grouper:true, notes:true, blancs:true, unePage:true },
  jour:{ filtres:true, lignes:true },
  semaine:{ recul:"0", rex:true, retards:true, suite:true, lignes:true },
  annee:{ annee:null, comparer:true, rex:true, lignes:true },
  cal:{ mois:null, filtres:true, jalons:true, archives:false, sansDate:true },
  agenda:{ filtres:true, echeances:true, jalons:true, rappel:false },
  frise:{ periode:"auto", filtres:true, grouper:true, jalons:true, charge:true, archives:false },
  bord:{ prochaines:true, enlisees:true, points:false },
  synth:{ contexte:true, journal:true, vides:true, captures:true, unePage:true },
  fiche:{ reunion:true, journal:true, pj:true },
  sauv:{ actives:true, archives:true, images:true }
};

function openExport(doc, tacheId) {
  if (doc) exp.doc = doc;
  if (tacheId) exp.tache = tacheId;
  if (!exp.annee.annee) exp.annee.annee = anneeParDefaut();
  if (doc === "cal") exp.cal.mois = calMois || todayISO().slice(0, 7);
  renderExport();
  $("#export-backdrop").hidden = false;
  document.body.style.overflow = "hidden";
  const on = $("#export-docs .doc.is-on");
  if (on) on.focus();
}
function closeExport() {
  $("#export-backdrop").hidden = true;
  if ($("#sheet-backdrop").hidden && $("#cfg-backdrop").hidden && $("#synth-backdrop").hidden) document.body.style.overflow = "";
}
/* Document proposé selon l'endroit où l'on se trouve */
function docParDefaut() {
  if (!$("#sheet-backdrop").hidden && sheetId) return "fiche";
  if (view === "bord") return "bord";
  if (view === "archives") return "synth";
  const v = data.settings.vue || "liste";
  return v === "jour" ? "jour" : v === "calendrier" ? "cal" : v === "frise" ? "frise" : "liste";
}

function renderExport() {
  const cur = EXPORT_DOCS.find(d => d.k === exp.doc) || EXPORT_DOCS[0];
  if (!cur.fmts.includes(exp.fmt)) exp.fmt = cur.fmts[0];
  const svg = path => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;

  /* Liste des documents */
  const docs = $("#export-docs");
  docs.innerHTML = "";
  EXPORT_DOCS.forEach(d => {
    const b = el("button", { type:"button", class:"doc" + (d.k === cur.k ? " is-on" : ""), "aria-pressed": String(d.k === cur.k) });
    const ic = el("span", { class:"doc-ico" });
    ic.innerHTML = svg(d.ico);
    const t = el("span", { class:"doc-txt" });
    t.append(el("span", { class:"dt" }, d.title), el("span", { class:"dd" }, d.desc));
    b.append(ic, t);
    b.addEventListener("click", () => {
      exp.doc = d.k;
      if (d.k === "cal" && !exp.cal.mois) exp.cal.mois = calMois || todayISO().slice(0, 7);
      renderExport(); $("#export-docs .doc.is-on").focus();
    });
    docs.appendChild(b);
  });

  /* Format */
  const box = $("#export-opts");
  box.innerHTML = "";
  const fmtWrap = el("div");
  fmtWrap.appendChild(el("span", { class:"lbl" }, "Format"));
  const FL = { pdf:"PDF", csv:"CSV (Excel)", json:"JSON", ics:"ICS (agenda)" };
  const formatPage = cur.land ? "A4 paysage" : "A4 portrait";
  if (cur.fmts.length > 1) {
    const grp = el("div", { class:"seg-group", role:"group", "aria-label":"Format" });
    cur.fmts.forEach(f => {
      const b = el("button", { type:"button", class:"seg", "aria-pressed": String(f === exp.fmt) }, FL[f] + (f === "pdf" ? " · " + formatPage : ""));
      b.addEventListener("click", () => { exp.fmt = f; renderExport(); });
      grp.appendChild(b);
    });
    fmtWrap.appendChild(grp);
  } else {
    fmtWrap.appendChild(el("span", { class:"fmt-chip" }, FL[exp.fmt] + (exp.fmt === "pdf" ? " · " + formatPage : "")));
  }
  const NOTES = {
    pdf:"Les couleurs choisies dans les réglages sont imprimées telles quelles. Pour un fichier, choisissez « Enregistrer au format PDF » dans la fenêtre d'impression.",
    csv:"Point-virgule, accents conservés : s'ouvre directement dans Excel.",
    json:"Pour sauvegarder, changer d'appareil ou repartir de zéro sans rien perdre.",
    ics:"S'ouvre ou s'importe dans Outlook, Google Agenda et Apple Calendrier. Le fichier est une photo du moment : ce qui change ensuite dans TAF n'y est pas reporté."
  };
  fmtWrap.appendChild(el("p", { class:"export-note" }, NOTES[exp.fmt]));
  box.appendChild(fmtWrap);

  /* Options */
  const opts = el("div", { class:"export-optlist" });
  const o = exp[cur.k];
  const titre = t => opts.appendChild(el("span", { class:"lbl", style:"margin:0" }, t));
  const chk = (key, label, small) => {
    const l = el("label", { class:"opt" });
    const c = el("input", { type:"checkbox" });
    c.checked = !!o[key];
    c.addEventListener("change", () => { o[key] = c.checked; majApercu(); });
    const t = el("span", {}, label);
    if (small) t.appendChild(el("small", {}, small));
    l.append(c, t);
    opts.appendChild(l);
    return c;
  };
  const choix = (label, options, val, onChange) => {
    const l = el("label", { class:"opt-sel" });
    l.appendChild(el("span", { class:"lbl" }, label));
    const sel = el("select", { class:"sel" });
    options.forEach(op => { if (op.groupe) sel.appendChild(op.groupe); else { const e = el("option", { value:op[0] }, op[1]); if (op[0] === val) e.selected = true; sel.appendChild(e); } });
    sel.addEventListener("change", () => { onChange(sel.value); majApercu(); });
    l.appendChild(sel);
    opts.appendChild(l);
    return sel;
  };
  const f = filtresTexte();
  const filtreInfo = n => `${n} · ${f.length ? f.join(", ") : "aucun filtre en cours"}`;

  if (cur.k === "liste") {
    titre("Contenu");
    chk("filtres", "Appliquer les filtres actifs", filtreInfo(P.s(filteredActives().length, "ligne")));
    if (exp.fmt === "pdf") {
      chk("grouper", "Grouper par statut");
      chk("notes", "Inclure les notes en attente");
      chk("blancs", "Lignes vides pour compléter à la main", "Autant que la page le permet");
      chk("unePage", "Tenir sur une seule page", "Le texte est réduit si besoin");
    }
  } else if (cur.k === "jour") {
    titre("Contenu");
    chk("filtres", "Appliquer les filtres actifs", f.length ? f.join(", ") : "Aucun filtre en cours");
    chk("lignes", "Zone de notes", "Des lignes à remplir à la main en bas de page");
  } else if (cur.k === "semaine") {
    choix("Semaine", [0, 1, 2, 3, 4].map(n => [String(n), (n === 0 ? "En cours · " : n === 1 ? "Dernière · " : "") + libelleSemaine(bilanSemaine(n)).toLowerCase()]), o.recul, v => { o.recul = v; });
    titre("Contenu");
    chk("rex", "Texte des REX", "Et un rappel quand le REX reste à écrire");
    chk("retards", "Tâches en retard", "À la date d'impression");
    chk("suite", "Échéances et jalons à venir", "Jusqu'à la fin de la semaine suivante");
    chk("lignes", "Points à retenir", "Des lignes à remplir à la main en bas de page");
  } else if (cur.k === "annee") {
    choix("Année", anneesBilan().map(a => [String(a), a + (String(a) === todayISO().slice(0, 4) ? " · en cours" : "")]), o.annee, v => { o.annee = v; });
    titre("Contenu");
    chk("comparer", "Comparer à l'année d'avant", "Quand elle contient des tâches");
    chk("rex", "Retours d'expérience", `Les ${REX_BILAN} premiers, des tâches les plus difficiles aux plus simples`);
    chk("lignes", "À retenir", "Des lignes à remplir à la main en bas de page");
  } else if (cur.k === "cal") {
    const base = new Date();
    const moisOpts = [];
    for (let i = -3; i <= 9; i++) {
      const d = new Date(base.getFullYear(), base.getMonth() + i, 1);
      moisOpts.push([isoLocal(d).slice(0, 7), MOIS[d.getMonth()].replace(/^./, c => c.toUpperCase()) + " " + d.getFullYear()]);
    }
    if (!moisOpts.some(m => m[0] === o.mois)) {
      const [yy, mm] = o.mois.split("-").map(Number);
      moisOpts.unshift([o.mois, MOIS[mm - 1].replace(/^./, c => c.toUpperCase()) + " " + yy]);
    }
    choix("Mois", moisOpts, o.mois, v => { o.mois = v; });
    titre("Contenu");
    chk("filtres", "Appliquer les filtres actifs", f.length ? f.join(", ") : "Aucun filtre en cours");
    chk("jalons", "Afficher les jalons", "Un losange et l'intitulé, au jour prévu");
    chk("sansDate", "Lister les tâches sans échéance", "Sous le calendrier, pour les planifier à la main");
    chk("archives", "Inclure les tâches archivées", "Au jour de leur clôture, barrées");
  } else if (cur.k === "agenda") {
    titre("Contenu");
    chk("filtres", "Appliquer les filtres actifs", f.length ? f.join(", ") : "Aucun filtre en cours");
    chk("echeances", "Échéances", "À partir d'aujourd'hui, sur la journée entière");
    chk("jalons", "Jalons pas encore atteints");
    chk("rappel", "Rappel la veille à 9 h", "Certains agendas appliquent leurs propres rappels");
  } else if (cur.k === "frise") {
    choix("Période", [["auto", "Toutes les tâches"], ["4m", "4 mois autour d'aujourd'hui"], ["6m", "6 mois à partir du mois dernier"], ["12m", "12 mois à partir du mois dernier"]],
      o.periode, v => { o.periode = v; });
    titre("Contenu");
    chk("filtres", "Appliquer les filtres actifs", f.length ? f.join(", ") : "Aucun filtre en cours");
    chk("grouper", "Grouper par statut");
    chk("jalons", "Afficher les jalons", "Date et intitulé sous chaque barre");
    chk("charge", "Ajouter la ligne de charge", "Tâches ouvertes par semaine, sous la frise");
    chk("archives", "Inclure les tâches archivées", "De la création à la clôture, en vert");
  } else if (cur.k === "bord") {
    titre("Contenu");
    chk("prochaines", "Liste des prochaines échéances");
    if (enlisees().length) chk("enlisees", "Tâches qui s'enlisent", "Reportées au moins trois fois");
    chk("points", "Ajouter un encart « Points à remonter »", "Lignes vides pour un entretien ou une réunion");
  } else if (cur.k === "synth") {
    choix("Période", [["q-current", "Trimestre en cours"], ["q-prev", "Trimestre précédent"], ["year", "Année en cours"], ["year-prev", "Année précédente"], ["all", "Depuis le début"]],
      synthRange, v => { synthRange = v; });
    titre("Contenu");
    chk("contexte", "Rappeler la tâche entière", "Objectif, action et commentaire au-dessus du REX");
    chk("journal", "Inclure le journal de bord");
    chk("vides", "Signaler les REX non rédigés", "Avec des lignes pour les compléter");
    if (PJ()) chk("captures", "Captures avant / après");
    chk("unePage", "Tenir sur une seule page", "Décochez pour une synthèse longue, sur plusieurs pages");
  } else if (cur.k === "fiche") {
    const liste = actives().concat(archived());
    if (!exp.tache || !liste.some(t => t.id === exp.tache)) exp.tache = liste.length ? liste[0].id : null;
    const grpA = el("optgroup", { label:"En cours" }), grpR = el("optgroup", { label:"Archivées" });
    liste.forEach(t => {
      const op = el("option", { value:t.id }, t.sujet || "Sans sujet");
      if (t.id === exp.tache) op.selected = true;
      (t.archived ? grpR : grpA).appendChild(op);
    });
    choix("Tâche", [grpA.children.length ? { groupe:grpA } : null, grpR.children.length ? { groupe:grpR } : null].filter(Boolean), exp.tache, v => { exp.tache = v; });
    titre("Contenu");
    chk("reunion", "Zone de notes de réunion", "Décisions et suite à donner, à remplir à la main");
    chk("journal", "Inclure le journal de bord");
    if (PJ()) chk("pj", "Liens et captures d'écran", "Adresses complètes et vignettes");
  } else if (cur.k === "sauv") {
    titre("Contenu");
    chk("actives", "Tâches actives et notes en attente");
    chk("archives", "Archives et REX");
    if (PJ()) {
      const e = PJ().sauvegarde.estimer({ taches: live() });
      chk("images", "Inclure les images", e.images ? `Captures d'écran · ${e.images} image(s), environ ${PJ().images.formaterPoids(e.octets)}` : "Aucune capture pour l'instant");
    }
    const rb = el("div", { class:"restore-box" });
    rb.append(el("strong", {}, "Restaurer une sauvegarde"),
      el("span", {}, "Les tâches déjà présentes sont conservées : seules les plus récentes ou les manquantes sont reprises."));
    const btn = el("button", { type:"button", class:"ghost-btn", style:"height:40px;margin-top:6px;font-size:14px" }, "Choisir un fichier…");
    btn.addEventListener("click", () => $("#file-import").click());
    rb.appendChild(btn);
    opts.appendChild(rb);
  }
  box.appendChild(opts);
  majApercu();

  function majApercu() {
    const pv = $("#export-pv");
    pv.className = "pv-page " + (cur.k === "sauv" || cur.k === "agenda" ? "pv-file" : cur.land ? "pv-land" : "pv-port");
    pv.innerHTML = apercuDoc(cur.k);
    let info = "";
    if (cur.k === "liste") {
      const n = exp.liste.filtres ? filteredActives().length : actives().length;
      info = exp.fmt === "csv" ? `Fichier .csv · ${P.s(exp.liste.filtres ? n : live().length, "ligne")}` : `A4 paysage · ${P.s(n, "ligne")}` + (exp.liste.unePage ? " · 1 page" : "");
    } else if (cur.k === "jour") {
      info = "A4 portrait · " + dateLongue(todayISO()) + " · 1 page";
    } else if (cur.k === "semaine") {
      const b = bilanSemaine(Number(exp.semaine.recul));
      info = `A4 portrait · ${P.s(b.closes.length, "tâche terminée")} · 1 page`;
    } else if (cur.k === "annee") {
      info = `A4 portrait · ${P.s(bilanAnnee(exp.annee.annee).closes.length, "tâche terminée")}`;
    } else if (cur.k === "cal") {
      const [yy, mm] = exp.cal.mois.split("-").map(Number);
      info = "A4 paysage · " + MOIS[mm - 1] + " " + yy + " · 1 page";
    } else if (cur.k === "frise") {
      const n = (exp.frise.filtres ? filteredActives() : actives()).length + (exp.frise.archives ? archived().length : 0);
      info = `A4 paysage · ${P.s(n, "tâche")} · 1 page`;
    } else if (cur.k === "agenda") {
      const n = evenementsAgenda(exp.agenda).length;
      info = n ? `Fichier .ics · ${P.s(n, "événement")}` : "Rien à venir avec ces choix";
    } else if (cur.k === "bord") info = "A4 paysage · 1 page";
    else if (cur.k === "synth") info = `A4 portrait · ${P.s(synthData(synthRange).list.length, "tâche close")}` + (exp.synth.unePage ? " · 1 page" : "");
    else if (cur.k === "fiche") info = exp.tache ? "A4 portrait · 1 page" : "Aucune tâche à imprimer";
    else info = "Fichier .json · à garder en lieu sûr";
    $("#export-info").textContent = info;
    const go = $("#export-go");
    go.textContent = exp.fmt === "csv" ? "Télécharger le CSV" : exp.fmt === "json" ? "Télécharger la sauvegarde" : exp.fmt === "ics" ? "Télécharger le fichier" : "Imprimer / PDF";
    go.disabled = (cur.k === "fiche" && !exp.tache) || (cur.k === "agenda" && !evenementsAgenda(exp.agenda).length);
  }
}

/* Aperçu miniature, fidèle à la mise en page de chaque document */
function apercuDoc(k) {
  if (k === "sauv") return `<div class="pv-json"><b>{ }</b><span>JSON</span></div>`;
  if (k === "agenda") return `<div class="pv-json"><b>${new Date().getDate()}</b><span>ICS</span></div>`;
  const tete = `<div class="pv-head"><i class="pv-logo"></i><span class="pv-tt"><b></b><em></em></span><i class="pv-majin"></i></div>`;
  const ligne = (w, c) => `<div class="pv-row">${c ? `<i class="pv-ck"></i>` : ""}<span style="width:${w}%"></span></div>`;
  let corps = "";
  if (k === "liste") {
    const o = exp.liste;
    const list = o.filtres ? filteredActives() : actives();
    const grp = STATUT_ORDER.map(st => ({ st, n: list.filter(t => (t.statut || "en-cours") === st).length })).filter(g => g.n);
    let rows = 0;
    const MAX = 11;
    if (o.grouper) grp.forEach(g => {
      if (rows >= MAX) return;
      corps += `<div class="pv-grp"><i style="background:${PCOUL[g.st]}"></i><span></span></div>`;
      for (let i = 0; i < Math.min(g.n, 4) && rows < MAX; i++, rows++) corps += ligne(55 + (i * 17) % 40, true);
    });
    else for (let i = 0; i < Math.min(list.length, MAX); i++, rows++) corps += ligne(55 + (i * 17) % 40, true);
    if (o.blancs) for (let i = rows; i < MAX; i++) corps += `<div class="pv-row pv-blank"><i class="pv-ck"></i></div>`;
    if (o.notes && notes().length) corps += `<div class="pv-notes"></div>`;
  } else if (k === "jour") {
    const j = duJour(exp.jour.filtres ? filteredActives() : actives());
    [[PCOUL.retard, j.retards.length], [PCOUL.signal, j.auj.length], ["#000000", j.jalons.length]].forEach(([c, n]) => {
      if (!n) return;
      corps += `<div class="pv-grp"><i style="background:${c}"></i><span></span></div>`;
      for (let i = 0; i < Math.min(n, 4); i++) corps += ligne(55 + (i * 17) % 40, true);
    });
    if (exp.jour.lignes) for (let i = 0; i < 4; i++) corps += `<div class="pv-row pv-blank"></div>`;
  } else if (k === "semaine") {
    const o = exp.semaine, b = bilanSemaine(Number(o.recul));
    corps = `<div class="pv-kpis pv-k4">${"<i></i>".repeat(4)}</div>`;
    [[PCOUL.archivee, b.closes.length], [PCOUL.retard, o.retards ? b.retards.length : 0], ["#000000", o.suite ? b.suite.length : 0]].forEach(([c, n]) => {
      if (!n) return;
      corps += `<div class="pv-grp"><i style="background:${c}"></i><span></span></div>`;
      for (let i = 0; i < Math.min(n, 4); i++) corps += ligne(55 + (i * 17) % 40);
    });
    if (o.lignes) for (let i = 0; i < 3; i++) corps += `<div class="pv-row pv-blank"></div>`;
  } else if (k === "annee") {
    const o = exp.annee, b = bilanAnnee(o.annee), max = Math.max(1, ...b.parMois.map(m => m.closes));
    corps = `<div class="pv-kpis pv-k4">${"<i></i>".repeat(8)}</div><div class="pv-mois">${b.parMois.map(m => `<i style="height:${m.closes / max * 100}%"></i>`).join("")}</div>`;
    if (o.rex) for (let i = 0; i < Math.min(b.rex.length, 4); i++) corps += ligne(55 + (i * 17) % 40);
    if (o.lignes) for (let i = 0; i < 3; i++) corps += `<div class="pv-row pv-blank"></div>`;
  } else if (k === "cal") {
    const [y, m] = exp.cal.mois.split("-").map(Number);
    const dec = (new Date(y, m - 1, 1).getDay() + 6) % 7;
    const nbJ = new Date(y, m, 0).getDate();
    const sem = Math.ceil((dec + nbJ) / 7);
    const deb = isoLocal(new Date(y, m - 1, 1 - dec));
    const src = exp.cal.filtres ? filteredActives() : actives();
    const parJour = {};
    src.filter(t => t.echeance).forEach(t => (parJour[t.echeance] = parJour[t.echeance] || []).push(PCOUL[t.statut || "en-cours"]));
    if (exp.cal.jalons) src.forEach(t => jalonsDe(t).forEach(j => (parJour[j.date] = parJour[j.date] || []).unshift(j.fait ? PCOUL.archivee : "#000000")));
    if (exp.cal.archives) archived().forEach(t => (parJour[jourClos(t)] = parJour[jourClos(t)] || []).push(PCOUL.archivee));
    let g = `<div class="pv-cal">`;
    for (let i = 0; i < sem * 7; i++) {
      const iso = ajoutJours(deb, i);
      const c = parJour[iso] || [];
      g += `<span class="${i % 7 > 4 ? "is-we" : ""}${iso.slice(0, 7) !== exp.cal.mois ? " is-other" : ""}${iso === todayISO() ? " is-today" : ""}">${
        c.slice(0, 3).map(col => `<i style="background:${col}"></i>`).join("")}</span>`;
    }
    corps = g + `</div>` + (exp.cal.sansDate ? `<div class="pv-row" style="margin-top:3px"><span style="width:60%"></span></div>` : "");
  } else if (k === "frise") {
    const src = (exp.frise.filtres ? filteredActives() : actives()).slice(0, 12);
    if (exp.frise.grouper) src.sort((a, b) => STATUT_ORDER.indexOf(a.statut || "en-cours") - STATUT_ORDER.indexOf(b.statut || "en-cours"));
    let r = `<div class="pv-frise"><i class="pv-now"></i>`;
    let groupe = "";
    src.forEach((t, i) => {
      const st = t.statut || "en-cours";
      if (exp.frise.grouper && st !== groupe) { groupe = st; r += `<div class="pv-fgrp"><i style="background:${PCOUL[st]}"></i><span></span></div>`; }
      const l = 4 + (i * 13) % 30, w = 18 + (i * 23) % 45;
      r += `<div class="pv-frow"><span class="pv-flab"></span><span class="pv-ftrack"><i style="left:${l}%;width:${w}%;background:${t.echeance ? PCOUL[st] : "transparent"};${t.echeance ? "" : "box-shadow:inset 0 0 0 1px " + PCOUL[st]}"></i>${exp.frise.jalons && jalonsDe(t).length ? `<b style="left:${l + w / 2}%"></b>` : ""}</span></div>`;
    });
    if (exp.frise.archives) r += `<div class="pv-frow"><span class="pv-flab"></span><span class="pv-ftrack"><i style="left:2%;width:30%;background:${PCOUL.archivee}"></i></span></div>`;
    corps = r + `</div>` + (exp.frise.charge && src.length ? `<div class="pv-charge">${[30, 45, 60, 85, 100, 70, 40, 25].map(h => `<i${h === 100 ? ' class="is-pic"' : ""} style="height:${h}%"></i>`).join("")}</div>` : "");
  } else if (k === "bord") {
    corps = `<div class="pv-kpis">${["", "is-late", "", "is-blocked", "", "is-rate"].map(c => `<i class="${c}"></i>`).join("")}</div>
      <div class="pv-g3">
        <div class="pv-panel"><div class="pv-vbars">${[30, 55, 40, 80, 70, 95].map(h => `<i style="height:${h}%"></i>`).join("")}</div></div>
        <div class="pv-panel">${[70, 40, 90, 55].map(w => `<div class="pv-hbar"><i style="width:${w}%"></i></div>`).join("")}</div>
        <div class="pv-panel">${[[60, 30], [45, 20], [30, 25], [25, 10]].map(([a, b]) => `<div class="pv-hbar"><i style="width:${a}%"></i><i class="is-done" style="width:${b}%"></i></div>`).join("")}</div>
      </div>` +
      (exp.bord.prochaines || exp.bord.points ? `<div class="pv-g2">${exp.bord.prochaines ? `<div class="pv-panel">${[70, 85, 60, 75].map(w => ligne(w, false)).join("")}</div>` : ""}${exp.bord.points ? `<div class="pv-panel pv-dots"></div>` : ""}</div>` : "");
  } else if (k === "synth") {
    const col = () => `<div class="pv-col"><div class="pv-ghead"></div>${ligne(80)}<div class="pv-rex"></div>${ligne(70)}<div class="pv-rex"></div>${exp.synth.vides ? `<div class="pv-rexvide"></div>` : ""}</div>`;
    corps = `<div class="pv-kpis pv-k4">${"<i></i>".repeat(4)}</div><div class="pv-cols">${col()}${col()}</div>`;
  } else if (k === "fiche") {
    corps = `<div class="pv-meta">${"<i></i>".repeat(6)}</div>${[["90", true], ["75"], ["85"]].map(([w]) => `<div class="pv-sec"></div>${ligne(w)}`).join("")}` +
      (exp.fiche.journal ? `<div class="pv-sec"></div>${ligne(60)}` : "") +
      (exp.fiche.pj ? `<div class="pv-two"><span></span><span class="pv-img"></span></div>` : "") +
      (exp.fiche.reunion ? `<div class="pv-meeting"><b></b><i></i><i></i><i></i></div>` : "");
  }
  return tete + `<div class="pv-body">${corps}</div><div class="pv-foot"></div>`;
}

function runExport() {
  const d = exp.doc;
  if (d === "liste" && exp.fmt === "csv") { exportCSV({ filtres:exp.liste.filtres }); closeExport(); return; }
  if (d === "agenda") { exportAgenda(exp.agenda); closeExport(); return; }
  if (d === "sauv") { exportSauvegarde(exp.sauv); closeExport(); return; }
  closeExport();
  if (d === "liste") doPrint("taches", exp.liste);
  else if (d === "jour") doPrint("jour", exp.jour);
  else if (d === "semaine") doPrint("semaine", exp.semaine);
  else if (d === "annee") doPrint("annee", exp.annee);
  else if (d === "cal") doPrint("calendrier", { ...exp.cal });
  else if (d === "frise") doPrint("frise", { ...exp.frise });
  else if (d === "bord") doPrint("bord", exp.bord);
  else if (d === "synth") doPrint("synthese", { ...exp.synth, range:synthRange });
  else if (d === "fiche") doPrint("fiche", { ...exp.fiche, tache: data.tasks.find(t => t.id === exp.tache) });
}

/* ---------- Export vers l'agenda (.ics, RFC 5545) ---------- */
function evenementsAgenda(o) {
  const today = todayISO(), ev = [];
  (o.filtres ? filteredActives() : actives()).forEach(t => {
    if (o.echeances && t.echeance >= today) ev.push({ uid:t.id, date:t.echeance, titre:t.sujet || "Sans sujet", t });
    if (o.jalons) jalonsDe(t).filter(j => !j.fait && j.date >= today)
      .forEach(j => ev.push({ uid:t.id + "-" + j.id, date:j.date, titre:`Jalon : ${j.titre} · ${t.sujet || "Sans sujet"}`, t }));
  });
  return ev.sort((a, b) => a.date.localeCompare(b.date));
}
function contenuICS(ev, rappel) {
  const txt = v => String(v).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
  const jour = iso => iso.replace(/-/g, ""), instant = d => d.toISOString().replace(/[-:]|\.\d+/g, "");
  /* 75 octets par ligne au plus, sans couper un caractère accentué */
  const plier = l => {
    const enc = new TextEncoder(), out = [];
    let cur = "", n = 0;
    for (const c of l) {
      const p = enc.encode(c).length;
      if (n + p > 75) { out.push(cur); cur = " "; n = 1; }
      cur += c; n += p;
    }
    return out.concat(cur).join("\r\n");
  };
  const lignes = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//TAF//Travail a Faire//FR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:TAF"];
  ev.forEach(({ uid, date, titre, t }) => {
    const maj = new Date(t.updatedAt || t.createdAt || Date.now());
    const desc = [t.collaboration ? "Collaboration : " + t.collaboration : "", "Statut : " + STATUTS[t.statut || "en-cours"].label,
      t.objectif ? "Objectif : " + t.objectif : "", t.action ? "Action : " + t.action : ""].filter(Boolean).join("\n");
    lignes.push("BEGIN:VEVENT", `UID:${uid}@taf`, "DTSTAMP:" + instant(new Date()), "SEQUENCE:" + Math.max(0, Math.floor(maj.getTime() / 1000)),
      "DTSTART;VALUE=DATE:" + jour(date), "DTEND;VALUE=DATE:" + jour(ajoutJours(date, 1)), "SUMMARY:" + txt(titre), "DESCRIPTION:" + txt(desc), "TRANSP:TRANSPARENT");
    if ((t.tags || []).length) lignes.push("CATEGORIES:" + t.tags.map(txt).join(","));
    if (rappel) lignes.push("BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + txt(titre), "TRIGGER:-PT15H", "END:VALARM");
    lignes.push("END:VEVENT");
  });
  return lignes.concat("END:VCALENDAR").map(plier).join("\r\n") + "\r\n";
}
function exportAgenda(o) {
  const ev = evenementsAgenda(o);
  if (!ev.length) return;
  download(`taf-agenda-${todayISO()}.ics`, contenuICS(ev, o.rappel), "text/calendar;charset=utf-8");
  toast(`${P.s(ev.length, "événement")} ${ev.length > 1 ? "prêts" : "prêt"} pour votre agenda.`, "ok");
}

/* Sauvegarde JSON au format habituel, avec les images si demandé */
function exportSauvegarde(o) {
  const garde = t => t.deleted || (t.kind ? o.actives : t.archived ? o.archives : o.actives);
  const copie = { ...data, tasks: data.tasks.filter(garde) };
  const nom = `pic-majin-${todayISO()}.json`;
  if (!(o.images && PJ())) {
    download(nom, JSON.stringify(copie, null, 2), "application/json");
    if (o.actives && o.archives) noterSauvegarde();
    toast("Sauvegarde exportée.", "ok");
    return;
  }
  toast("Préparation de la sauvegarde avec les images…", "ok");
  PJ().sauvegarde.collecterImages(copie.tasks.filter(t => !t.deleted)).then(r => {
    download(nom, JSON.stringify({ ...copie, images:r.images }), "application/json");
    if (o.actives && o.archives) noterSauvegarde();
    toast(`Sauvegarde exportée avec ${r.nombre} image(s)` + (r.manquantes ? ` · ${r.manquantes} introuvable(s) sur cet appareil` : "") + ".",
      r.manquantes ? "warn" : "ok");
  }, () => toast("Lecture des images impossible : sauvegarde annulée.", "warn"));
}

/* ============================================================
   Thème clair / sombre
   ============================================================ */
const mqSombre = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
function themeEffectif() {
  const s = data.settings.theme || "auto";
  return (s === "sombre" || (s === "auto" && mqSombre && mqSombre.matches)) ? "dark" : "light";
}
function applyTheme() {
  const th = themeEffectif();
  const c = COULEURS[data.settings.couleurs] ? data.settings.couleurs : "orange";
  document.documentElement.setAttribute("data-theme", th);
  document.documentElement.setAttribute("data-couleurs", c);
  lireCouleurs();
  $$("#cfg-couleurs input").forEach(i => { i.checked = i.value === c; });
  /* Icône proposée à l'installation */
  const mf = $('link[rel="manifest"]'), ap = $('link[rel="apple-touch-icon"]'), fm = c === "orange" ? "manifest.webmanifest" : `manifest-${c}.webmanifest`;
  if (mf && mf.getAttribute("href") !== fm) mf.setAttribute("href", fm);
  if (ap) ap.setAttribute("href", iconeApp());
  const ico = $('link[rel="icon"]');
  if (ico) ico.href = c === "orange" ? "favicon.svg" : "data:image/svg+xml," + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M0 0h64v64H0z"/><path fill="${PCOUL.marque}" d="M8 8h22v22H8zM34 34h22v22H34z"/><path fill="#fff" d="M34 8h22v22H34zM8 34h22v22H8z"/></svg>`);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", th === "dark" ? "#000000" : PCOUL.marque);
  const b = $("#btn-theme");
  if (b) {
    const lib = th === "dark" ? "Passer en mode clair" : "Passer en mode sombre";
    b.innerHTML = th === "dark" ? ICO.sun : ICO.moon;
    b.title = lib; b.setAttribute("aria-label", lib);
  }
  const sel = $("#cfg-theme");
  if (sel) sel.value = data.settings.theme || "auto";
}
if (mqSombre && mqSombre.addEventListener) {
  mqSombre.addEventListener("change", () => { if ((data.settings.theme || "auto") === "auto") applyTheme(); });
}

/* Liste / calendrier / frise */
/* ============================================================
   Utilitaires de dates (heure locale, jamais toISOString)
   ============================================================ */
const isoLocal = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const dateDe = iso => { const p = String(iso).split("-").map(Number); return new Date(p[0], p[1] - 1, p[2]); };
const ajoutJours = (iso, n) => { const d = dateDe(iso); d.setDate(d.getDate() + n); return isoLocal(d); };
const ecartJours = (a, b) => Math.round((dateDe(b) - dateDe(a)) / 864e5);
const debutTache = t => t.date || String(t.createdAt || "").slice(0, 10) || todayISO();
function dateLongue(iso) {
  const d = dateDe(iso);
  const j = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"][d.getDay()];
  return j + " " + d.getDate() + " " + MOIS[d.getMonth()] + " " + d.getFullYear();
}
/* Archives soumises aux mêmes filtres que la liste (sauf statut et échéance) */
function archivesFiltrees() {
  return archived().filter(t => matches(t, filters.q) &&
    (!filters.collab || (t.collaboration || "") === filters.collab) &&
    (!filters.tag || (t.tags || []).includes(filters.tag)));
}
/* Un report : une échéance déjà posée, repoussée plus tard. Le compteur suit la tâche. */
function compterReport(t, avant) {
  if (avant && t.echeance && t.echeance > avant) t.reports = (t.reports || 0) + 1;
}
/* Jalons qui suivent : quand une échéance bouge, on propose de décaler d'autant ceux qui restent à atteindre.
   liste : [{id, de, vers}]. Rien n'est proposé si une avance ferait tomber un jalon à venir dans le passé. */
function suiteJalons(liste) {
  const today = todayISO();
  const aDecaler = liste.map(({ id, de, vers }) => {
    const t = de && vers && de !== vers && data.tasks.find(x => x.id === id);
    if (!t || t.archived || t.deleted) return null;
    const jours = ecartJours(de, vers), reste = jalonsDe(t).filter(j => !j.fait);
    if (jours < 0 && reste.some(j => j.date >= today && ajoutJours(j.date, jours) < today)) return null;
    return reste.length ? { id, jours, ids:reste.map(j => j.id) } : null;
  }).filter(Boolean);
  const n = aDecaler.reduce((a, x) => a + x.ids.length, 0);
  if (!n) return undefined;
  const poser = sens => {
    aDecaler.forEach(x => {
      const t = data.tasks.find(y => y.id === x.id);
      if (!t || t.archived || t.deleted) return;
      t.jalons = (t.jalons || []).map(j => x.ids.includes(j.id) && !j.fait ? { ...j, date:ajoutJours(j.date, sens * x.jours), notifiedFor:undefined } : j);
      touch(t);
    });
    save(); queueSync(); renderView(); renderBoard();
    if (sheetId && aDecaler.some(x => x.id === sheetId)) openSheet(sheetId);
  };
  return [`Décaler ${P.s(n, "jalon")}`, () => {
    poser(1);
    const j = aDecaler[0].jours, meme = aDecaler.every(x => x.jours === j);
    toast(`${P.s(n, "jalon")} ${n > 1 ? "décalés" : "décalé"}${meme ? ` de ${j > 0 ? "+" : "−"}${Math.abs(j)} j` : " avec les échéances"}.`, "ok", "Annuler", () => poser(-1));
  }];
}
function mentionReports(t) {
  const n = t.reports || 0;
  return n ? el("span", { class:"reports" + (n > 2 ? " is-fort" : ""), title:"Nombre de fois où l'échéance a été repoussée" }, `reportée ${n} fois`) : null;
}
/* Tâches actives repoussées au moins trois fois, les plus reportées d'abord */
const enlisees = () => actives().filter(t => (t.reports || 0) >= 3).sort((a, b) => b.reports - a.reports || String(a.echeance || "9").localeCompare(String(b.echeance || "9")));
/* Tous les retards affichés d'un coup, avec une seule annulation */
function reporterTout(liste, iso) {
  const avant = liste.map(t => ({ id:t.id, echeance:t.echeance, reports:t.reports }));
  liste.forEach(t => { const a = t.echeance; t.echeance = iso; t.notifiedFor = undefined; compterReport(t, a); touch(t); });
  const suite = () => { save(); queueSync(); renderView(); renderBoard(); };
  suite();
  toast(`${P.s(liste.length, "tâche")} ${liste.length > 1 ? "reportées" : "reportée"} au ${frDate(iso)}${mentionOff(iso)}.`, "ok", "Annuler", () => {
    avant.forEach(a => {
      const t = data.tasks.find(x => x.id === a.id);
      if (t && !t.archived && t.echeance === iso) { t.echeance = a.echeance; t.reports = a.reports; touch(t); }
    });
    suite();
  }, suiteJalons(avant.map(a => ({ id:a.id, de:a.echeance, vers:iso }))));
}
/* Échéance changée à la saisie, dans la liste ou dans la fiche : un message seulement s'il y a des jalons à décaler */
function proposerJalons(id, de) {
  const t = data.tasks.find(x => x.id === id), suite = t && suiteJalons([{ id, de, vers:t.echeance }]);
  if (suite) toast(`« ${t.sujet || "Tâche"} » : échéance le ${frDate(t.echeance)}${mentionOff(t.echeance)}.`, "ok", suite[0], suite[1]);
  return !!suite;
}
/* Changement d'échéance par glisser-déposer, avec annulation */
function deplacerEcheance(id, iso) {
  const t = data.tasks.find(x => x.id === id);
  if (!t || t.archived || t.echeance === iso) return;
  const avant = t.echeance || "", reports = t.reports;
  t.echeance = iso; t.notifiedFor = undefined; compterReport(t, avant);
  touch(t); save(); queueSync(); renderView(); renderBoard();
  toast(`« ${t.sujet || "Tâche"} » : échéance le ${frDate(iso)}${mentionOff(iso)}.`, "ok", "Annuler", () => {
    t.echeance = avant; t.reports = reports; touch(t); save(); queueSync(); renderView(); renderBoard();
  }, suiteJalons([{ id, de:avant, vers:iso }]));
}

/* Changement de statut en déposant une barre de la frise dans un autre groupe */
function changerStatut(id, st) {
  const t = data.tasks.find(x => x.id === id);
  if (!t || t.archived || !STATUTS[st]) return;
  const avant = t.statut || "en-cours";
  if (avant === st) return;
  const poser = v => { t.statut = v; touch(t); save(); queueSync(); renderView(); renderBoard(); };
  poser(st);
  toast(`« ${t.sujet || "Tâche"} » : ${STATUTS[avant].label} → ${STATUTS[st].label}.`, "ok", "Annuler", () => poser(avant));
}
function deplacerJalon(id, jid, iso) {
  const t = data.tasks.find(x => x.id === id);
  const j = t && (t.jalons || []).find(x => x.id === jid);
  if (!j || j.date === iso) return;
  const avant = j.date;
  const poser = v => {
    /* On relit le jalon : une synchro a pu remplacer l'objet entre-temps. */
    const c = (t.jalons || []).find(x => x.id === jid);
    if (!c) return;
    c.date = v; c.notifiedFor = undefined; touch(t); save(); queueSync(); renderView();
  };
  poser(iso);
  toast(`Jalon « ${j.titre} » : ${frDate(iso)}.`, "ok", "Annuler", () => poser(avant));
}

/* ---------- Ligne de charge : tâches ouvertes par semaine ----------
   On compte les barres affichées qui touchent la semaine (lundi à dimanche),
   retard compris. Le pic ne se cherche qu'à partir de la semaine en cours. */
function chargeHebdo(barres, min, max, today) {
  const sem = [];
  for (let l = ajoutJours(min, -((dateDe(min).getDay() + 6) % 7)); l <= max; l = ajoutJours(l, 7)) {
    const d = ajoutJours(l, 6);
    sem.push({ lundi:l, dim:d, n: barres.filter(b => b.deb <= d && (b.retard ? today : b.fin) >= l).length, pic:false });
  }
  const aVenir = sem.filter(s => s.dim >= today);
  const m = Math.max(0, ...aVenir.map(s => s.n));
  if (aVenir.some(s => s.n < m)) aVenir.forEach(s => { s.pic = s.n === m; });
  return sem;
}
function picTexte(sem) {
  const p = sem.filter(s => s.pic);
  if (!p.length) return "";
  let k = 1;
  while (k < p.length && p[k].lundi === ajoutJours(p[k - 1].lundi, 7)) k++;   // semaines consécutives
  const court = iso => iso.slice(8, 10) + "/" + iso.slice(5, 7);
  return `Pic : ${p[0].n} · ` + (k > 1 ? `du ${court(p[0].lundi)} au ${court(p[k - 1].dim)}` : `sem. du ${court(p[0].lundi)}`);
}
function svgCharge(sem, min, PX, W, H, today) {
  const top = 15, base = H - 1;
  const maxN = Math.max(1, ...sem.map(s => s.n));
  const y = n => (base - n / maxN * (base - top)).toFixed(1);
  const bx = iso => Math.max(0, Math.min(W, ecartJours(min, iso) * PX));
  let aires = "", pics = "", txt = "", hits = "", ligne = "", prec = null;
  sem.forEach((s, i) => {
    const a = bx(s.lundi), b = bx(ajoutJours(s.lundi, 7)), w = b - a;
    if (w <= 0) return;
    const rect = c => `<rect class="${c}" x="${a.toFixed(1)}" y="${y(s.n)}" width="${w.toFixed(1)}" height="${(base - y(s.n)).toFixed(1)}"/>`;
    if (s.pic) pics += rect("ch-pic"); else aires += rect("ch-aire");
    ligne += (ligne ? "L" : "M") + a.toFixed(1) + " " + y(s.n) + "L" + b.toFixed(1) + " " + y(s.n);
    /* Une valeur seulement quand le niveau change, et si elle tient */
    if (s.n !== prec && w >= 12) { txt += `<text x="${((a + b) / 2).toFixed(1)}" y="${(y(s.n) - 4).toFixed(1)}">${s.n}</text>`; prec = s.n; }
    hits += `<rect class="ch-hit" x="${a.toFixed(1)}" y="0" width="${w.toFixed(1)}" height="${H}"><title>Semaine du ${frDate(s.lundi)} : ${P.s(s.n, "tâche")} ouverte${s.n > 1 ? "s" : ""}${s.pic ? " (pic)" : ""}</title></rect>`;
  });
  const tx = ecartJours(min, today) * PX + PX / 2;
  const auj = tx >= 0 && tx <= W ? `<line class="ch-auj" x1="${tx.toFixed(1)}" x2="${tx.toFixed(1)}" y1="0" y2="${H}"/>` : "";
  return `<svg class="ch-svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Tâches ouvertes par semaine. ${esc(picTexte(sem))}">${aires}${pics}<path class="ch-ligne" d="${ligne}"/>${auj}${txt}${hits}</svg>`;
}

/* Décaler une tâche entière : la création et l'échéance bougent ensemble, la durée reste la même.
   Les jalons pas encore atteints suivent ; ceux déjà atteints gardent leur date. */
function decalerTache(id, jours) {
  const t = data.tasks.find(x => x.id === id);
  if (!t || t.archived || !t.echeance || !jours) return;
  const avant = { date:t.date, echeance:t.echeance, jalons:t.jalons, reports:t.reports };
  t.date = ajoutJours(debutTache(t), jours);
  t.echeance = ajoutJours(t.echeance, jours); compterReport(t, avant.echeance);
  t.jalons = (t.jalons || []).map(j => j.fait || !j.date ? j : { ...j, date: ajoutJours(j.date, jours) });
  t.notifiedFor = undefined;
  touch(t); save(); queueSync(); renderView(); renderBoard();
  toast(`« ${t.sujet || "Tâche"} » décalée de ${jours > 0 ? "+" : ""}${jours} j : du ${frDate(t.date)} au ${frDate(t.echeance)}${mentionOff(t.echeance)}.`, "ok", "Annuler", () => {
    t.date = avant.date; t.echeance = avant.echeance; t.jalons = avant.jalons; t.reports = avant.reports; touch(t); save(); queueSync(); renderView(); renderBoard();
  });
}

/* ============================================================
   Vue calendrier — les tâches posées sur leur échéance
   ============================================================ */
let calMois = null;     // "AAAA-MM" affiché
let calJour = null;     // jour sélectionné "AAAA-MM-JJ"

function renderCalendrier() {
  const box = $("#cal-board");
  if (!box) return;
  const today = todayISO();
  if (!calMois) calMois = today.slice(0, 7);
  if (!calJour) calJour = today;
  $("#empty-taches").hidden = true;

  const [y, m] = calMois.split("-").map(Number);
  const premier = new Date(y, m - 1, 1);
  const decalage = (premier.getDay() + 6) % 7;            // lundi en premier
  const nbJours = new Date(y, m, 0).getDate();
  const semaines = Math.ceil((decalage + nbJours) / 7);
  const debut = isoLocal(new Date(y, m - 1, 1 - decalage));

  const actives = filteredActives();
  const parJour = {};
  const ajout = (iso, item) => (parJour[iso] = parJour[iso] || []).push(item);
  actives.filter(t => t.echeance).forEach(t => ajout(t.echeance, { t, arch:false }));
  if (data.settings.calArchives) archivesFiltrees().forEach(t => ajout(jourClos(t), { t, arch:true }));
  actives.forEach(t => jalonsDe(t).forEach(j => ajout(j.date, { t, j })));
  const rang = it => it.j ? -1 : it.arch ? 9 : STATUT_ORDER.indexOf(it.t.statut || "en-cours");
  Object.values(parJour).forEach(l => l.sort((a, b) => rang(a) - rang(b) || String(a.t.sujet).localeCompare(String(b.t.sujet), "fr")));
  const sansDate = actives.filter(t => !t.echeance);
  const compter = f => Object.keys(parJour).filter(k => k.slice(0, 7) === calMois).reduce((n, k) => n + parJour[k].filter(f).length, 0);
  const dansLeMois = compter(i => !i.arch && !i.j), jalMois = compter(i => i.j);
  const decompte = l => {
    const nj = l.filter(i => i.j).length, nt = l.length - nj;
    return [nt ? nt + " tâche" + (nt > 1 ? "s" : "") : "", nj ? nj + " jalon" + (nj > 1 ? "s" : "") : ""].filter(Boolean).join(" · ");
  };

  box.innerHTML = "";

  /* Barre de navigation */
  const bar = el("div", { class:"cal-bar" });
  const prev = el("button", { type:"button", class:"ibtn", "data-cal":"prev", "aria-label":"Mois précédent", title:"Mois précédent" }, "‹");
  const next = el("button", { type:"button", class:"ibtn", "data-cal":"next", "aria-label":"Mois suivant", title:"Mois suivant" }, "›");
  const titre = el("h2", { class:"cal-titre", "aria-live":"polite" }, MOIS[m - 1].replace(/^./, c => c.toUpperCase()) + " " + y);
  const auj = el("button", { type:"button", class:"ghost-btn cal-auj", "data-cal":"today" }, "Aujourd'hui");
  const nb = el("span", { class:"cal-nb" }, dansLeMois + (dansLeMois > 1 ? " échéances" : " échéance") +
    (jalMois ? " et " + jalMois + (jalMois > 1 ? " jalons" : " jalon") : "") + " ce mois-ci");
  const arch = el("label", { class:"opt cal-opt" });
  const ck = el("input", { type:"checkbox", "data-cal":"arch" });
  ck.checked = !!data.settings.calArchives;
  arch.append(ck, el("span", {}, "Afficher les tâches archivées"));
  bar.append(prev, titre, next, auj, nb, el("span", { class:"spacer" }), arch);
  box.appendChild(bar);

  /* Grille du mois */
  const grille = el("div", { class:"cal-grid", role:"grid", "aria-label":"Calendrier des échéances" });
  const tete = el("div", { class:"cal-row cal-head", role:"row" });
  JOURS.forEach((j, i) => tete.appendChild(el("div", { class:"cal-dow" + (i > 4 ? " is-we" : ""), role:"columnheader" }, j)));
  grille.appendChild(tete);

  for (let w = 0; w < semaines; w++) {
    const row = el("div", { class:"cal-row", role:"row" });
    for (let i = 0; i < 7; i++) {
      const iso = ajoutJours(debut, w * 7 + i);
      const items = parJour[iso] || [];
      const autreMois = iso.slice(0, 7) !== calMois, off = jourOff(iso);
      const cell = el("div", {
        class:"cal-day" + (autreMois ? " is-other" : "") + (i > 4 ? " is-we" : "") + (off ? " is-off" : "") +
              (iso === today ? " is-today" : "") + (iso === calJour ? " is-sel" : "") + (iso < today ? " is-past" : ""),
        role:"gridcell", "data-day":iso, "aria-selected": String(iso === calJour)
      });
      const num = el("button", { type:"button", class:"cal-num", "data-sel":iso,
        "aria-label":dateLongue(iso) + (off ? " · " + off.nom : "") + (items.length ? " · " + decompte(items) : ""),
        title:"Double-clic : nouvelle tâche pour ce jour" }, String(dateDe(iso).getDate()));
      cell.appendChild(num);
      if (off) cell.appendChild(el("span", { class:"cal-off", title:off.nom, "aria-hidden":"true" }, off.nom));
      const MAX = 3;
      items.slice(0, MAX).forEach(it => cell.appendChild(puceCalendrier(it, today)));
      if (items.length > MAX) {
        cell.appendChild(el("button", { type:"button", class:"cal-more", "data-sel":iso }, "+ " + (items.length - MAX) + " autre" + (items.length - MAX > 1 ? "s" : "")));
      }
      /* Sur téléphone : des carrés de couleur à la place des intitulés */
      if (items.length) {
        const dots = el("span", { class:"cal-dots", "aria-hidden":"true" });
        items.slice(0, 4).forEach(it => {
          const d = el("i");
          if (it.j) d.className = "is-jalon" + (it.j.fait ? " is-fait" : "");
          else d.style.background = it.arch ? "var(--arch)" : STATUTS[it.t.statut || "en-cours"].color;
          dots.appendChild(d);
        });
        cell.appendChild(dots);
      }
      row.appendChild(cell);
    }
    grille.appendChild(row);
  }
  box.appendChild(grille);

  /* Sous la grille : le jour choisi et les tâches sans échéance */
  const bas = el("div", { class:"cal-bottom" });

  const jour = el("section", { class:"panel cal-panel", "aria-labelledby":"cal-jour-t" });
  const hj = el("div", { class:"cal-panel-head" });
  const hjt = el("div");
  const itemsJour = parJour[calJour] || [];
  hjt.append(el("h3", { class:"ptitle", id:"cal-jour-t" }, dateLongue(calJour).replace(/^./, c => c.toUpperCase())),
             el("p", { class:"psub" }, [(jourOff(calJour) || {}).nom, itemsJour.length ? decompte(itemsJour) : "Aucune tâche ce jour-là"].filter(Boolean).join(" · ")));
  hj.append(hjt, el("button", { type:"button", class:"ghost-btn", "data-cal":"new" }, "+ Tâche pour ce jour"));
  jour.appendChild(hj);
  const ul = el("ul", { class:"cal-list" });
  itemsJour.forEach(it => ul.appendChild(it.j ? ligneJalon(it.t, it.j, today) : ligneCalendrier(it.t, it.arch, today)));
  jour.appendChild(ul);
  bas.appendChild(jour);

  const sd = el("section", { class:"panel cal-panel cal-nodate", "data-nodate":"1", "aria-labelledby":"cal-sd-t" });
  const hs = el("div");
  hs.append(el("h3", { class:"ptitle", id:"cal-sd-t" }, "Sans échéance · " + sansDate.length),
            el("p", { class:"psub" }, "Glissez une tâche sur un jour pour lui donner une échéance"));
  sd.appendChild(hs);
  const ul2 = el("ul", { class:"cal-list" });
  sansDate.forEach(t => ul2.appendChild(ligneCalendrier(t, false, today, true)));
  if (!sansDate.length) ul2.appendChild(el("li", { class:"cfg-note", style:"border:0" }, "Toutes les tâches filtrées ont une échéance."));
  sd.appendChild(ul2);
  bas.appendChild(sd);
  box.appendChild(bas);
}

/* Jalon dans le calendrier : un losange, l'intitulé, et la tâche concernée */
const losange = j => el("span", { class:"cal-los" + (j.fait ? " is-fait" : ""), "aria-hidden":"true" });
const etatJalon = (j, today) => j.fait ? "atteint" : j.date < today ? "date passée" : "";
function puceJalon(t, j, today) {
  const etat = etatJalon(j, today);
  const b = el("button", { type:"button", class:"cal-chip is-jalon", "data-open":t.id, "data-jalon":j.id, draggable:"true",
    title:`Jalon « ${j.titre} » · ${t.sujet || "Sans sujet"}` + (etat ? " · " + etat : "") });
  b.append(losange(j), el("span", { class:"cal-chip-t" }, j.titre), el("span", { class:"sr-only" }, " (jalon de " + (t.sujet || "Sans sujet") + ")"));
  return b;
}
function ligneJalon(t, j, today) {
  const li = el("li");
  const b = el("button", { type:"button", class:"cal-line", "data-open":t.id });
  const txt = el("span", { class:"cal-line-t" });
  txt.append(el("span", { class:"cal-line-s" }, j.titre),
             el("span", { class:"cal-line-c" }, ["Jalon de « " + (t.sujet || "Sans sujet") + " »", etatJalon(j, today)].filter(Boolean).join(" · ")));
  b.append(losange(j), txt);
  li.appendChild(b);
  return li;
}

function puceCalendrier(it, today) {
  if (it.j) return puceJalon(it.t, it.j, today);
  const t = it.t;
  const st = t.statut || "en-cours";
  const late = !it.arch && t.echeance < today;
  const b = el("button", {
    type:"button", class:"cal-chip" + (it.arch ? " is-arch" : "") + (late ? " is-late" : ""),
    "data-open":t.id, draggable: it.arch ? "false" : "true",
    title:(t.sujet || "Sans sujet") + (t.collaboration ? " · " + t.collaboration : "") +
          (it.arch ? " · archivée" : " · " + STATUTS[st].label + (late ? " · en retard" : ""))
  });
  b.style.setProperty("--chip", it.arch ? "var(--arch)" : STATUTS[st].color);
  b.appendChild(el("span", { class:"cal-chip-t" }, t.sujet || "Sans sujet"));
  return b;
}

function ligneCalendrier(t, arch, today, glissable) {
  const li = el("li");
  const b = el("button", { type:"button", class:"cal-line", "data-open":t.id, draggable: glissable ? "true" : "false" });
  const sq = el("span", { class:"grp-sq", "aria-hidden":"true" });
  sq.style.background = arch ? "var(--arch)" : STATUTS[t.statut || "en-cours"].color;
  const txt = el("span", { class:"cal-line-t" });
  txt.append(el("span", { class:"cal-line-s" }, t.sujet || "Sans sujet"),
             el("span", { class:"cal-line-c" }, [t.collaboration, arch ? "archivée" : STATUTS[t.statut || "en-cours"].label].filter(Boolean).join(" · ")));
  b.append(sq, txt);
  if (!arch && t.echeance && t.echeance < today) b.appendChild(el("span", { class:"rel rel-late" }, ecartJours(t.echeance, today) + " j de retard"));
  const etp = pastilleEtapes(t);
  if (etp) b.appendChild(etp);
  if (PJ() && aDesPJ(t)) b.appendChild(PJ().piecesJointes.indicateurs(t));
  li.appendChild(b);
  return li;
}

function wireCalendrier() {
  const box = $("#cal-board");
  box.addEventListener("click", e => {
    const c = e.target.closest("[data-cal]");
    if (c && c.dataset.cal !== "arch") {
      const [y, m] = calMois.split("-").map(Number);
      if (c.dataset.cal === "prev") calMois = isoLocal(new Date(y, m - 2, 1)).slice(0, 7);
      else if (c.dataset.cal === "next") calMois = isoLocal(new Date(y, m, 1)).slice(0, 7);
      else if (c.dataset.cal === "today") { calJour = todayISO(); calMois = calJour.slice(0, 7); }
      else if (c.dataset.cal === "new") { newTask({ echeance: calJour }); return; }
      renderCalendrier();
      return;
    }
    const o = e.target.closest("[data-open]");
    if (o) { openSheet(o.dataset.open); return; }
    const sel = e.target.closest("[data-sel]") || e.target.closest(".cal-day");
    if (sel) {
      const iso = sel.dataset.sel || sel.dataset.day;
      calJour = iso;
      if (iso.slice(0, 7) !== calMois) calMois = iso.slice(0, 7);
      renderCalendrier();
      const f = $(`.cal-num[data-sel="${iso}"]`);
      if (f) f.focus();
    }
  });
  box.addEventListener("dblclick", e => {
    const d = e.target.closest(".cal-day");
    if (d && !e.target.closest("[data-open]")) newTask({ echeance: d.dataset.day });
  });
  box.addEventListener("change", e => {
    if (e.target.dataset.cal === "arch") { data.settings.calArchives = e.target.checked; save(); renderCalendrier(); }
  });
  /* Clavier : flèches pour changer de jour */
  box.addEventListener("keydown", e => {
    const n = e.target.closest(".cal-num");
    if (!n) return;
    const pas = { ArrowLeft:-1, ArrowRight:1, ArrowUp:-7, ArrowDown:7 }[e.key];
    if (!pas) return;
    e.preventDefault();
    calJour = ajoutJours(n.dataset.sel, pas);
    calMois = calJour.slice(0, 7);
    renderCalendrier();
    const f = $(`.cal-num[data-sel="${calJour}"]`);
    if (f) f.focus();
  });
  /* Glisser une tâche sur un autre jour change son échéance */
  box.addEventListener("dragstart", e => {
    const o = e.target.closest("[data-open]");
    if (!o || o.getAttribute("draggable") !== "true") return;
    e.dataTransfer.setData("text/plain", o.dataset.jalon ? "jalon:" + o.dataset.open + ":" + o.dataset.jalon : o.dataset.open);
    e.dataTransfer.effectAllowed = "move";
    o.classList.add("is-dragging");
  });
  box.addEventListener("dragend", e => {
    const o = e.target.closest("[data-open]");
    if (o) o.classList.remove("is-dragging");
    $$(".cal-day.is-over", box).forEach(d => d.classList.remove("is-over"));
  });
  box.addEventListener("dragover", e => {
    const d = e.target.closest(".cal-day");
    if (!d) return;
    e.preventDefault();
    $$(".cal-day.is-over", box).forEach(x => { if (x !== d) x.classList.remove("is-over"); });
    d.classList.add("is-over");
  });
  box.addEventListener("drop", e => {
    const d = e.target.closest(".cal-day");
    if (!d) return;
    e.preventDefault();
    d.classList.remove("is-over");
    const id = e.dataTransfer.getData("text/plain");
    if (id.startsWith("jalon:")) { const p = id.split(":"); deplacerJalon(p[1], p[2], d.dataset.day); }
    else if (id) deplacerEcheance(id, d.dataset.day);
  });
}

/* ============================================================
   Vue frise chronologique — de la création à l'échéance
   ============================================================ */
let friseCentree = "";   // zoom pour lequel la frise a déjà été centrée sur aujourd'hui
let friseGeo = { min:"", PX:10, nbJ:0 };   // géométrie de la frise affichée (pour l'étirement des barres)

function renderFrise() {
  const box = $("#frise-board");
  if (!box) return;
  $("#empty-taches").hidden = true;
  const today = todayISO();
  const zoom = data.settings.friseZoom || "mois";
  const PX = { semaine:30, mois:10, trimestre:3.5 }[zoom] || 10;
  const LABEL = window.matchMedia && matchMedia("(max-width:720px)").matches ? 150 : 280;

  /* Les barres */
  const barre = (t, arch) => {
    let deb = debutTache(t);
    let fin = arch ? jourClos(t) : (t.echeance || today);
    if (fin < deb) deb = fin;
    return { t, arch, deb, fin, ech: arch ? null : (t.echeance || null),
             retard: !arch && t.echeance && t.echeance < today, sansDate: !arch && !t.echeance };
  };
  const actives = filteredActives();
  const groupes = STATUT_ORDER.map(st => ({
    k:st, label:STATUTS[st].label, color:STATUTS[st].color,
    items: actives.filter(t => (t.statut || "en-cours") === st).map(t => barre(t, false))
  })).filter(g => g.items.length || !filters.statut);   // un groupe vide reste une zone de dépôt
  if (data.settings.friseArchives) {
    const ar = archivesFiltrees().map(t => barre(t, true));
    if (ar.length) groupes.push({ k:"archives", label:"Archivées", color:"var(--arch)", items:ar });
  }
  /* Dans chaque groupe : par échéance, les « sans date » à la fin */
  groupes.forEach(g => g.items.sort((a, b) => (a.ech || a.fin || "9999").localeCompare(b.ech || b.fin || "9999") || a.deb.localeCompare(b.deb)));
  const toutes = groupes.flatMap(g => g.items);

  /* Période affichée : du plus ancien début au plus lointain terme, bornée à deux ans */
  let min = ajoutJours(today, -14), max = ajoutJours(today, 45);
  toutes.forEach(b => {
    const fin = b.retard ? today : b.fin;
    if (b.deb < min) min = b.deb;
    if (fin > max) max = fin;
    jalonsDe(b.t).forEach(j => { if (j.date < min) min = j.date; if (j.date > max) max = j.date; });
  });
  if (ecartJours(min, today) > 400) min = ajoutJours(today, -400);
  if (ecartJours(today, max) > 400) max = ajoutJours(today, 400);
  const d0 = dateDe(min);
  min = isoLocal(new Date(d0.getFullYear(), d0.getMonth(), 1));          // début de mois
  const d1 = dateDe(max);
  max = isoLocal(new Date(d1.getFullYear(), d1.getMonth() + 1, 0));      // fin de mois
  const nbJ = ecartJours(min, max) + 1;
  const W = Math.round(nbJ * PX);
  const x = iso => Math.round(Math.max(0, Math.min(nbJ, ecartJours(min, iso))) * PX);
  friseGeo = { min, PX, nbJ };

  box.innerHTML = "";

  /* Commandes */
  const bar = el("div", { class:"cal-bar" });
  const zg = el("div", { class:"seg-group", role:"group", "aria-label":"Échelle" });
  [["semaine", "Semaines"], ["mois", "Mois"], ["trimestre", "Trimestres"]].forEach(([k, l]) => {
    zg.appendChild(el("button", { type:"button", class:"seg" + (k === zoom ? " is-on" : ""), "data-zoom":k, "aria-pressed": String(k === zoom) }, l));
  });
  const arch = el("label", { class:"opt cal-opt" });
  const ck = el("input", { type:"checkbox", "data-frise":"arch" });
  ck.checked = !!data.settings.friseArchives;
  arch.append(ck, el("span", {}, "Afficher les tâches archivées"));
  const chg = el("label", { class:"opt cal-opt" });
  const ckc = el("input", { type:"checkbox", "data-frise":"charge" });
  ckc.checked = data.settings.friseCharge !== false;
  chg.append(ckc, el("span", {}, "Ligne de charge"));
  const leg = el("div", { class:"fr-legend", "aria-hidden":"true" });
  leg.innerHTML = '<span><i class="fr-k"></i>De la création à l\'échéance</span>' +
                  '<span><i class="fr-k is-retard"></i>Retard</span>' +
                  '<span><i class="fr-k is-sansdate"></i>Sans échéance</span>' +
                  '<span><i class="fr-k is-ech"></i>Échéance</span>' +
                  '<span><i class="fr-k is-jal"></i>Jalon</span>' +
                  '<span><i class="fr-k is-jal is-fait"></i>Jalon atteint</span>' +
                  (data.settings.feries !== false || (data.settings.conges || []).length ? '<span><i class="fr-k is-off"></i>Férié ou congés</span>' : "");
  bar.append(zg, el("button", { type:"button", class:"ghost-btn cal-auj", "data-frise":"today" }, "Aujourd'hui"),
             el("span", { class:"spacer" }), leg);
  box.appendChild(bar);
  const opt = el("div", { class:"cal-bar fr-opts" });
  opt.append(el("p", { class:"fr-astuce" }, "Glissez une barre sur le côté pour décaler la tâche, ou vers un autre groupe pour changer son statut · son extrémité droite change l'échéance · un losange clair est un jalon, à glisser aussi · cliquez pour ouvrir la fiche."), chg, arch);
  box.appendChild(opt);

  if (!toutes.length) {
    box.appendChild(el("div", { class:"empty" }, "Aucune tâche ne correspond à ces filtres."));
    return;
  }

  const sc = el("div", { class:"fr-scroll", tabindex:"0", role:"region", "aria-label":"Frise chronologique des tâches" });
  const inner = el("div", { class:"fr-inner" });
  inner.style.width = (LABEL + W) + "px";
  inner.style.setProperty("--lab", LABEL + "px");

  /* Repères verticaux : début de semaine (zoom semaine et mois) ou de mois */
  const lundi0 = (7 - ((dateDe(min).getDay() + 6) % 7)) % 7;
  const fond = zoom === "trimestre"
    ? "none"
    : `repeating-linear-gradient(to right, transparent 0, transparent ${7 * PX - 1}px, var(--line) ${7 * PX - 1}px, var(--line) ${7 * PX}px)`;
  inner.style.setProperty("--grille", fond);
  inner.style.setProperty("--grille-x", (lundi0 * PX) + "px");

  /* En-tête : mois, puis semaines ou jours */
  const head = el("div", { class:"fr-head" });
  const hl = el("div", { class:"fr-label fr-corner" }, toutes.length + " tâche" + (toutes.length > 1 ? "s" : ""));
  const ht = el("div", { class:"fr-scale" });
  ht.style.width = W + "px";
  const rMois = el("div", { class:"fr-scale-row fr-months" });
  for (let d = dateDe(min); isoLocal(d) <= max; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
    const a = isoLocal(d), b = isoLocal(new Date(d.getFullYear(), d.getMonth() + 1, 0));
    const c = el("span", { class:"fr-month" }, (zoom === "trimestre" ? MONTHS[d.getMonth()] : MOIS[d.getMonth()]) + (d.getMonth() === 0 || zoom !== "trimestre" ? " " + d.getFullYear() : ""));
    c.style.left = x(a) + "px"; c.style.width = (x(b) + PX - x(a)) + "px";
    rMois.appendChild(c);
  }
  ht.appendChild(rMois);
  if (zoom !== "trimestre") {
    const rSub = el("div", { class:"fr-scale-row fr-sub" });
    if (zoom === "semaine") {
      for (let i = 0; i < nbJ; i++) {
        const iso = ajoutJours(min, i), dd = dateDe(iso);
        const c = el("span", { class:"fr-tick" + (dd.getDay() === 0 || dd.getDay() === 6 ? " is-we" : "") + (iso === today ? " is-today" : "") }, String(dd.getDate()));
        const o = jourOff(iso);
        if (o) { c.classList.add("is-off"); c.title = o.nom; }
        c.style.left = (i * PX) + "px"; c.style.width = PX + "px";
        rSub.appendChild(c);
      }
    } else {
      for (let i = lundi0; i < nbJ; i += 7) {
        const iso = ajoutJours(min, i);
        const c = el("span", { class:"fr-tick" }, String(dateDe(iso).getDate()));
        c.style.left = (i * PX) + "px"; c.style.width = (7 * PX) + "px";
        rSub.appendChild(c);
      }
    }
    ht.appendChild(rSub);
  }
  const tag = el("span", { class:"fr-today-tag", "aria-hidden":"true" }, "Aujourd'hui");
  tag.style.left = (x(today) + PX / 2) + "px";
  if (zoom !== "semaine") ht.appendChild(tag);   // en semaines, le jour est déjà surligné
  head.append(hl, ht);
  inner.appendChild(head);

  /* Lignes */
  groupes.forEach(g => {
    const zone = el("div", { class:"fr-zone" + (g.items.length ? "" : " is-vide"), "data-zone": g.k === "archives" ? null : g.k });
    inner.appendChild(zone);
    const gr = el("div", { class:"fr-row fr-grp" });
    const gl = el("div", { class:"fr-label" });
    const sq = el("span", { class:"grp-sq", "aria-hidden":"true" });
    sq.style.background = g.color;
    gl.append(sq, el("span", { class:"grp-label" }, g.label), el("span", { class:"grp-n" }, String(g.items.length)));
    gr.append(gl, el("div", { class:"fr-track" }));
    zone.appendChild(gr);

    g.items.forEach(b => {
      const t = b.t;
      const row = el("div", { class:"fr-row" });
      const lab = el("button", { type:"button", class:"fr-label fr-name", "data-open":t.id, title:"Ouvrir la fiche" });
      lab.append(el("span", { class:"fr-s" }, t.sujet || "Sans sujet"),
                 el("span", { class:"fr-c" }, [t.collaboration, b.arch ? "close le " + frDate(b.fin) : b.ech ? "échéance " + frDate(b.ech) : "sans échéance"].filter(Boolean).join(" · ")));
      const av = avancement(t);
      const track = el("div", { class:"fr-track" });

      const dureeTxt = ecartJours(b.deb, b.fin) + 1;
      const tip = `${t.sujet || "Sans sujet"} · du ${frDate(b.deb)} au ${frDate(b.fin)} (${dureeTxt} j)` +
                  (b.retard ? ` · ${ecartJours(b.ech, today)} j de retard` : "") + (b.sansDate ? " · sans échéance" : "") +
                  (av ? ` · étapes : ${av.n} sur ${av.sur}` : "");
      const mobile = !b.arch;   // décaler (si la tâche a une échéance) ou changer de statut
      const geste = b.ech ? "glisser pour décaler la tâche ou changer son statut" : "glisser vers un autre groupe pour changer le statut";
      const bx = el("button", { type:"button", class:"fr-bar" + (b.arch ? " is-arch" : "") + (b.sansDate ? " is-sansdate" : "") + (mobile ? " is-movable" : ""),
        "data-open":t.id, "data-move": mobile ? t.id : null,
        title: tip + (mobile ? " · " + geste : ""),
        "aria-label": tip + (mobile ? ". " + (b.ech ? "Alt et flèches gauche ou droite pour décaler la tâche, " : "") + "Alt et flèches haut ou bas pour changer le statut, Entrée pour valider." : "") });
      bx.style.left = x(b.deb) + "px";
      bx.style.width = Math.max(PX, x(b.fin) + PX - x(b.deb)) + "px";
      bx.style.setProperty("--bar", b.arch ? "var(--arch)" : g.color);
      if (av && parseFloat(bx.style.width) >= 24) {
        const pr = el("span", { class:"fr-prog", "aria-hidden":"true" });
        pr.style.setProperty("--p", Math.round(av.n / av.sur * 100) + "%");
        bx.appendChild(pr);
      }
      track.appendChild(bx);
      if (b.retard) {
        const r = el("span", { class:"fr-retard", "aria-hidden":"true" });
        r.style.left = (x(b.ech) + PX) + "px";
        r.style.width = Math.max(2, x(today) - x(b.ech)) + "px";
        track.appendChild(r);
      }
      if (b.ech) {
        const m = el("span", { class:"fr-ech" + (b.retard ? " is-late" : ""), "aria-hidden":"true" });
        m.style.left = (x(b.ech) + PX / 2) + "px";
        track.appendChild(m);
      }
      /* Jalons : losanges clairs, l'intitulé dessous tant que la place le permet */
      const jal = jalonsDe(t).filter(j => j.date >= min && j.date <= max);
      jal.forEach((j, i) => {
        const jx = x(j.date) + PX / 2;
        const libre = (i + 1 < jal.length ? x(jal[i + 1].date) + PX / 2 : W) - jx - 4;
        const passe = !j.fait && !b.arch && j.date < today;
        const info = `Jalon « ${j.titre} » : ${frDate(j.date)}` + (j.fait ? " · atteint" : passe ? " · date passée" : "");
        const m = el("button", { type:"button", class:"fr-jalon" + (j.fait ? " is-fait" : ""), "data-open":t.id,
          "data-jalon": b.arch ? null : j.id, "data-tache":t.id, "data-date":j.date,
          title: info + (b.arch ? "" : " · glisser pour changer la date"),
          "aria-label": info + (b.arch ? "" : ". Flèches gauche et droite pour le déplacer, Maj pour une semaine, Entrée pour valider, Échap pour annuler.") });
        m.style.left = jx + "px";
        if (libre >= 28) {
          const lb = el("span", { class:"fr-jl", "aria-hidden":"true" }, j.titre);
          lb.style.maxWidth = Math.min(180, libre) + "px";
          m.appendChild(lb);
        }
        track.appendChild(m);
      });
      /* Extrémité étirable : glisser pour changer l'échéance */
      if (!b.arch) {
        const grip = el("button", { type:"button", class:"fr-grip", "data-grip":t.id,
          title: b.ech ? "Glisser pour changer l'échéance" : "Glisser pour poser une échéance",
          "aria-label": `Échéance de « ${t.sujet || "Sans sujet"} » : ${b.ech ? frDate(b.ech) : "aucune"}. Flèches gauche et droite pour la déplacer, Maj pour une semaine, Entrée pour valider, Échap pour annuler.` });
        grip.style.left = (x(b.fin) + PX) + "px";
        track.appendChild(grip);
      }
      row.append(lab, track);
      zone.appendChild(row);
    });
  });

  plagesOff(min, max).forEach(p => {
    const b = el("div", { class:"fr-off", "aria-hidden":"true" });
    b.style.left = (LABEL + x(p.du)) + "px"; b.style.width = (x(p.au) + PX - x(p.du)) + "px";
    inner.appendChild(b);
  });

  /* Ligne d'aujourd'hui */
  const now = el("div", { class:"fr-today", "aria-hidden":"true" });
  now.style.left = (LABEL + x(today) + PX / 2) + "px";
  inner.appendChild(now);

  /* Ligne de charge, collée en bas de la frise et calée sur la même échelle */
  if (data.settings.friseCharge !== false) {
    const sem = chargeHebdo(toutes, min, max, today);
    const row = el("div", { class:"fr-charge" });
    const lab = el("div", { class:"fr-label" });
    lab.append(el("span", { class:"fr-s" }, "Charge"), el("span", { class:"fr-c" }, picTexte(sem) || "Tâches ouvertes par semaine"));
    lab.title = "Nombre de tâches affichées ouvertes chaque semaine" + (picTexte(sem) ? " · " + picTexte(sem) : "");
    const tr = el("div", { class:"fr-track" });
    tr.innerHTML = svgCharge(sem, min, PX, W, 60, today);
    row.append(lab, tr);
    inner.appendChild(row);
  }

  sc.appendChild(inner);
  box.appendChild(sc);

  /* À la première ouverture (et à chaque changement d'échelle) : aujourd'hui en vue */
  if (friseCentree !== zoom) {
    friseCentree = zoom;
    requestAnimationFrame(() => { sc.scrollLeft = Math.max(0, x(today) - (sc.clientWidth - LABEL) * 0.3); });
  } else if (box.dataset.scroll) {
    sc.scrollLeft = Number(box.dataset.scroll);
  }
  sc.addEventListener("scroll", () => { box.dataset.scroll = String(sc.scrollLeft); }, { passive:true });
}

function wireFrise() {
  const box = $("#frise-board");
  let suppressClick = false;
  box.addEventListener("click", e => {
    if (suppressClick || e.target.closest(".fr-grip")) { suppressClick = false; e.preventDefault(); return; }
    const z = e.target.closest("[data-zoom]");
    if (z) { data.settings.friseZoom = z.dataset.zoom; save(); renderFrise(); return; }
    const td = e.target.closest('[data-frise="today"]');
    if (td) { friseCentree = ""; renderFrise(); return; }
    const o = e.target.closest("[data-open]");
    if (o) openSheet(o.dataset.open);
  });
  box.addEventListener("change", e => {
    if (e.target.dataset.frise === "arch") { data.settings.friseArchives = e.target.checked; save(); renderFrise(); }
    if (e.target.dataset.frise === "charge") { data.settings.friseCharge = e.target.checked; save(); renderFrise(); }
  });

  /* ── Trois gestes ──
     « fin »   : la poignée à droite change l'échéance ;
     « bloc »  : la barre entière se décale dans le temps, ou change de statut si on
                 la dépose dans un autre groupe (jamais les deux à la fois) ;
     « jalon » : le losange change la date du jalon.
     À la souris, au doigt ou au clavier (poignée et jalon : flèches ; barre : Alt + flèches ;
     Maj = une semaine ; Entrée valide ; Échap annule). */
  let drag = null;
  const SEUIL = 4;   // px avant de considérer qu'on glisse (en dessous, c'est un clic)
  const xg = iso => Math.round(Math.max(0, Math.min(friseGeo.nbJ, ecartJours(friseGeo.min, iso))) * friseGeo.PX);
  const JS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
  const jourCourt = iso => JS[dateDe(iso).getDay()] + " " + frDate(iso);

  function demarrer(cible, mode, clientX, clientY) {
    const id = mode === "fin" ? cible.dataset.grip : mode === "jalon" ? cible.dataset.tache : cible.dataset.move;
    const t = data.tasks.find(x => x.id === id);
    if (!t || t.archived) return null;
    const row = cible.closest(".fr-row");
    const jal = mode === "jalon" ? (t.jalons || []).find(j => j.id === cible.dataset.jalon) : null;
    if (mode === "jalon" && !jal) return null;
    const ech = jal ? jal.date : (t.echeance || todayISO());
    const st0 = t.statut || "en-cours";
    return {
      t, mode, cible, row, jal, st0, st:st0, x0:clientX, y0:clientY, px:clientX, py:clientY, moved:false, jours:0,
      jalons: $$(".fr-jalon:not(.is-fait)", row),
      deb0:debutTache(t), ech0:ech, cur:ech, deb:debutTache(t),
      bar: row.querySelector(".fr-bar"), grip: row.querySelector(".fr-grip"),
      ech: row.querySelector(".fr-ech"), retard: row.querySelector(".fr-retard"), tip:null
    };
  }
  /* Groupe de statut visible sous le pointeur */
  function zoneSous(y) {
    const s = $(".fr-scroll", box).getBoundingClientRect();
    if (y < s.top || y > s.bottom) return null;
    const z = $$(".fr-zone[data-zone]", box).find(n => { const r = n.getBoundingClientRect(); return y >= r.top && y < r.bottom; });
    return z ? z.dataset.zone : null;
  }
  /* Aperçu du changement de statut : la barre suit le pointeur, le groupe visé s'éclaire */
  function apercuStatut(d) {
    const change = d.st !== d.st0;
    d.row.classList.toggle("is-statut", change);
    $$(".fr-zone", box).forEach(z => z.classList.toggle("is-cible", change && z.dataset.zone === d.st));
    d.bar.style.setProperty("--bar", STATUTS[d.st].color);
    if (!change) { d.bar.style.transform = d.tip.style.transform = ""; return false; }
    const r = d.row.getBoundingClientRect();
    const z = $(`.fr-zone[data-zone="${d.st}"]`, box).getBoundingClientRect();
    const dy = (d.clavier ? z.top + 20 : d.py) - (r.top + r.height / 2);
    d.bar.style.transform = `translateY(${dy}px)`;
    d.tip.style.transform = `translate(-50%, ${dy}px)`;
    d.tip.textContent = STATUTS[d.st0].label + " → " + STATUTS[d.st].label;
    if (d.clavier) d.tip.style.left = (xg(d.cur) + friseGeo.PX) + "px";
    else d.tip.style.left = (d.px - d.row.querySelector(".fr-track").getBoundingClientRect().left) + "px";
    return true;
  }
  function apercu(d) {
    const PX = friseGeo.PX, today = todayISO();
    if (!d.tip) {
      d.tip = el("span", { class:"fr-tip", role:"status" });
      d.row.querySelector(".fr-track").appendChild(d.tip);
      d.row.classList.add("is-dragging", d.mode === "bloc" ? "is-moving" : d.mode === "jalon" ? "is-jalon" : "is-stretching");
    }
    if (d.mode === "jalon") {
      const c = xg(d.cur) + PX / 2;
      d.cible.style.left = d.tip.style.left = c + "px";
      d.tip.textContent = d.jal.titre + " · " + jourCourt(d.cur) + (d.jours ? ` (${d.jours > 0 ? "+" : ""}${d.jours} j)` : "");
      return;
    }
    if (d.mode === "bloc") {
      d.jalons.forEach(n => { n.style.left = (xg(ajoutJours(n.dataset.date, d.jours)) + PX / 2) + "px"; });
      if (!d.t.echeance) {                     // sans échéance : seul le statut peut changer
        if (!apercuStatut(d)) { d.tip.textContent = "Déposez dans un autre groupe pour changer le statut"; d.tip.style.left = (xg(d.cur) + PX) + "px"; }
        return;
      }
    }
    const left = xg(d.deb), fin = xg(d.cur) + PX;
    d.bar.style.left = left + "px";
    d.bar.style.width = Math.max(PX, fin - left) + "px";
    d.bar.classList.remove("is-sansdate");
    if (d.grip) d.grip.style.left = fin + "px";
    const late = d.cur < today;
    if (d.retard) {
      d.retard.style.display = late ? "" : "none";
      if (late) { d.retard.style.left = fin + "px"; d.retard.style.width = Math.max(2, xg(today) - xg(d.cur)) + "px"; }
    }
    if (!d.ech) { d.ech = el("span", { class:"fr-ech", "aria-hidden":"true" }); d.row.querySelector(".fr-track").appendChild(d.ech); }
    d.ech.style.left = (xg(d.cur) + PX / 2) + "px";
    d.ech.classList.toggle("is-late", late);
    if (d.mode === "bloc") {
      d.tip.textContent = `${frDate(d.deb)} → ${frDate(d.cur)}` + (d.jours ? ` (${d.jours > 0 ? "+" : ""}${d.jours} j)` : "");
      d.tip.style.left = fin + "px";
      apercuStatut(d);
    } else {
      const ecart = d.t.echeance ? ecartJours(d.t.echeance, d.cur) : null;
      d.tip.textContent = jourCourt(d.cur) + (ecart ? ` (${ecart > 0 ? "+" : ""}${ecart} j)` : d.t.echeance ? "" : " · nouvelle échéance");
      d.tip.style.left = fin + "px";
    }
  }
  function regler(d, jours) {
    if (d.mode === "bloc") {
      if (d.st !== d.st0 || !d.t.echeance) jours = 0;   // un geste, un seul changement
      d.jours = jours;
      d.deb = ajoutJours(d.deb0, jours);
      d.cur = ajoutJours(d.ech0, jours);
    } else {
      let iso = ajoutJours(d.ech0, jours);
      const plancher = d.ech0 < d.deb0 ? d.ech0 : d.deb0;
      if (iso < plancher) iso = plancher;        // jamais avant la création
      d.jours = ecartJours(d.ech0, iso);
      d.cur = iso;
    }
  }
  function terminer(d, valider) {
    d.row.classList.remove("is-dragging", "is-moving", "is-stretching", "is-jalon", "is-statut");
    const id = d.t.id;
    if (valider && d.mode === "bloc" && d.st !== d.st0) changerStatut(id, d.st);
    else if (valider && d.mode === "jalon" && d.cur !== d.jal.date) deplacerJalon(id, d.jal.id, d.cur);
    else if (valider && d.mode === "bloc" && d.jours) decalerTache(id, d.jours);
    else if (valider && d.mode === "fin" && d.cur !== (d.t.echeance || "") && (d.moved || d.t.echeance)) deplacerEcheance(id, d.cur);
    else renderFrise();
    if (d.clavier) {
      const g = d.mode === "fin" ? $(`.fr-grip[data-grip="${id}"]`) : d.mode === "jalon" ? $(`.fr-jalon[data-jalon="${d.jal.id}"]`) : $(`.fr-bar[data-move="${id}"]`);
      if (g) g.focus();
    }
  }

  /* Cible d'un geste : poignée, jalon ou barre */
  const cibleDe = e => {
    const n = e.target.closest(".fr-grip, .fr-jalon[data-jalon], .fr-bar[data-move]");
    return n && { n, mode: n.classList.contains("fr-grip") ? "fin" : n.classList.contains("fr-jalon") ? "jalon" : "bloc" };
  };
  /* Près du bord haut ou bas, la frise défile pour atteindre un groupe hors écran */
  function defiler() {
    const d = drag;
    if (!d || d.clavier || d.mode !== "bloc") return;
    requestAnimationFrame(defiler);
    if (!d.moved || Math.abs(d.py - d.y0) < 24) return;
    const sc = $(".fr-scroll", box), r = sc.getBoundingClientRect();
    const haut = Math.max(r.top + $(".fr-head", sc).offsetHeight, 0) + 24;
    const ch = $(".fr-charge", sc);
    const bas = Math.min(r.bottom - (ch ? ch.offsetHeight : 0), innerHeight) - 24;
    const pas = d.py < haut ? -8 : d.py > bas ? 8 : 0;
    if (!pas) return;
    const avant = sc.scrollTop;
    sc.scrollTop += pas;
    if (sc.scrollTop === avant && (pas > 0 ? r.bottom > innerHeight : r.top < 0)) window.scrollBy(0, pas);
    suivre(d);
  }
  function suivre(d) {
    const avant = d.st;
    if (d.mode === "bloc") d.st = zoneSous(d.py) || d.st0;
    const jours = Math.round((d.px - d.x0) / friseGeo.PX);
    if (jours !== d.jours || d.st !== avant || d.st !== d.st0 || !d.tip) { regler(d, jours); apercu(d); }
  }

  box.addEventListener("pointerdown", e => {
    if (e.button > 0 || drag) return;
    const c = cibleDe(e);
    if (!c) return;
    if (c.mode === "fin") e.preventDefault();
    drag = demarrer(c.n, c.mode, e.clientX, e.clientY);
    if (drag) { c.n.setPointerCapture(e.pointerId); if (c.mode === "bloc") requestAnimationFrame(defiler); }
  });
  box.addEventListener("pointermove", e => {
    if (!drag || drag.clavier) return;
    drag.px = e.clientX; drag.py = e.clientY;
    const ecart = Math.max(Math.abs(drag.px - drag.x0), drag.mode === "bloc" ? Math.abs(drag.py - drag.y0) : 0);
    if (!drag.moved && ecart < SEUIL) return;
    drag.moved = true;
    suivre(drag);
  });
  const relache = e => {
    if (!drag || drag.clavier) return;
    const d = drag; drag = null;
    if (!d.moved) return;                      // simple clic : la fiche s'ouvre normalement
    suppressClick = true; setTimeout(() => { suppressClick = false; }, 0);
    terminer(d, e.type === "pointerup");
  };
  box.addEventListener("pointerup", relache);
  box.addEventListener("pointercancel", relache);

  box.addEventListener("keydown", e => {
    const c = cibleDe(e);
    if (!c) return;
    const pas = { ArrowLeft:-1, ArrowRight:1 }[e.key];
    const saut = c.mode === "bloc" && e.altKey ? { ArrowUp:-1, ArrowDown:1 }[e.key] : 0;
    if ((pas && (c.mode !== "bloc" || e.altKey)) || saut) {
      e.preventDefault();
      if (!drag) { drag = demarrer(c.n, c.mode, 0, 0); if (!drag) return; drag.clavier = true; }
      if (!drag.clavier) return;
      drag.moved = true;
      if (saut) {
        const zones = $$(".fr-zone[data-zone]", box).map(z => z.dataset.zone);
        drag.st = zones[Math.max(0, Math.min(zones.length - 1, zones.indexOf(drag.st) + saut))];
        regler(drag, 0);
      } else {
        drag.st = drag.st0;
        regler(drag, drag.jours + pas * (e.shiftKey ? 7 : 1));
      }
      apercu(drag);
    } else if (e.key === "Enter" && drag && drag.clavier) {
      e.preventDefault();
      const d = drag; drag = null; terminer(d, true);
    } else if (e.key === "Escape" && drag && drag.clavier) {
      e.preventDefault(); e.stopPropagation();
      const d = drag; drag = null; terminer(d, false);
    }
  });
  box.addEventListener("focusout", e => {
    if (drag && drag.clavier && e.target === drag.cible) { const d = drag; drag = null; terminer(d, false); }
  });
}

/* ============================================================
   Vue « Aujourd'hui » — retards, échéances et jalons du jour
   ============================================================ */
const prochaineEtape = t => (t.etapes || []).find(e => !e.fait) || null;
function duJour(liste) {
  const today = todayISO();
  const parDate = (a, b) => a.echeance.localeCompare(b.echeance);
  const jalons = liste.flatMap(t => jalonsDe(t).map(j => ({ t, j, date:j.date })));
  return {
    retards: liste.filter(t => t.echeance && t.echeance < today).sort(parDate),
    auj: liste.filter(t => t.echeance === today),
    jalons: jalons.filter(x => x.date === today),
    /* Ce qui vient ensuite, quand la journée est libre */
    suite: liste.filter(t => t.echeance > today).map(t => ({ t, date:t.echeance }))
      .concat(jalons.filter(x => x.date > today && !x.j.fait))
      .sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4)
  };
}
function renderJour() {
  const box = $("#jour-board");
  const j = duJour(filteredActives());
  $("#empty-taches").hidden = true;
  box.innerHTML = "";
  const tete = el("div");
  tete.append(el("h2", { class:"jour-titre" }, dateLongue(todayISO()).replace(/^./, c => c.toUpperCase())),
    el("p", { class:"psub" }, [(jourOff(todayISO()) || {}).nom, P.s(j.auj.length, "échéance"), P.s(j.jalons.length, "jalon"), j.retards.length + " en retard"].filter(Boolean).join(" · ")));
  box.appendChild(tete);
  const bilan = bilanAProposer();
  if (bilan) box.appendChild(carteSemaine(bilan));
  const annee = anneeAProposer();
  if (annee) box.appendChild(carteAnnee(annee));

  const section = (titre, liste, ligne, cls) => {
    if (!liste.length) return;
    const s = el("section", { class:"panel jour-sec " + cls });
    const h = el("h3", { class:"ptitle" }, titre + " ");
    h.appendChild(el("span", { class:"jour-n" }, String(liste.length)));
    const ul = el("ul", { class:"jour-list" });
    liste.forEach(x => ul.appendChild(ligne(x)));
    if (cls === "is-late" && liste.length > 1) {
      const tete = el("div", { class:"jour-tete" }), rp = el("div", { class:"jour-rep", role:"group", "aria-label":"Reporter tous les retards affichés" });
      rp.appendChild(el("span", {}, "Tout reporter :"));
      reports().forEach(([iso, nom]) => {
        const b = el("button", { type:"button", "data-tout":iso, title:`${liste.length} échéances au ${dateLongue(iso)}` }, nom.toLowerCase());
        b.addEventListener("click", () => reporterTout(liste, iso));
        rp.appendChild(b);
      });
      tete.append(h, rp); s.append(tete, ul);
    } else s.append(h, ul);
    box.appendChild(s);
  };
  section("En retard", j.retards, t => ligneJour(t, true), "is-late");
  section("À rendre aujourd'hui", j.auj, ligneJour, "is-today");
  section("Jalons du jour", j.jalons, ({ t, j }) => {
    const li = el("li", { class:"jour-l" + (j.fait ? " is-fait" : ""), "data-id":t.id });
    const ck = el("input", { type:"checkbox", "aria-label":`Jalon « ${j.titre} » atteint`, title:"Jalon atteint" });
    ck.checked = !!j.fait;
    ck.addEventListener("change", () => {
      const x = (t.jalons || []).find(y => y.id === j.id);
      if (x) { x.fait = ck.checked; touch(t); save(); queueSync(); }
      renderJour();
    });
    const c = el("div", { class:"jour-c" });
    c.append(el("button", { type:"button", class:"jour-s", "data-open":t.id }, j.titre),
             el("span", { class:"jour-m" }, [t.sujet || "Sans sujet", t.collaboration].filter(Boolean).join(" · ")));
    li.append(ck, c);
    return li;
  }, "is-jalons");

  if (!j.retards.length && !j.auj.length && !j.jalons.length) {
    box.appendChild(el("p", { class:"jour-vide" }, filtresTexte().length ? "Rien pour aujourd'hui avec ces filtres." : "Rien pour aujourd'hui. La journée est à vous."));
    section("Ensuite", j.suite, x => {
      const li = el("li", { class:"jour-l" });
      const c = el("div", { class:"jour-c" });
      c.append(el("button", { type:"button", class:"jour-s", "data-open":x.t.id }, x.j ? x.j.titre : x.t.sujet || "Sans sujet"),
               el("span", { class:"jour-m" }, [x.j ? "Jalon de « " + (x.t.sujet || "Sans sujet") + " »" : x.t.collaboration, frDate(x.date)].filter(Boolean).join(" · ")));
      li.append(c, el("span", { class:relOf(x.date).cls }, relOf(x.date).label));
      return li;
    }, "");
  }
}
/* Reports proposés : demain et lundi ; du vendredi au dimanche, lundi seulement */
function reports() {
  const today = todayISO(), j = dateDe(today).getDay(), demain = ajoutJours(today, 1), lundi = ajoutJours(today, (8 - j) % 7 || 7);
  const nom = iso => iso === demain ? "Demain" : ecartJours(today, iso) <= 7 ? dateLongue(iso).split(" ")[0].replace(/^./, c => c.toUpperCase()) : "Le " + frDate(iso).slice(0, 5);
  /* Un jour férié ou de congé laisse la place au jour travaillé suivant */
  const l = (j === 0 || j >= 5 ? [lundi] : [demain, lundi]).map(d => jourTravaille(d, 1) || d);
  return [...new Set(l)].map(iso => [iso, j === 0 && iso === lundi ? "Lundi" : nom(iso)]);
}
function ligneJour(t, retard) {
  const li = el("li", { class:"jour-l", "data-id":t.id });
  const ck = el("button", { type:"button", class:"check-box", "data-fin":t.id, title:"Archiver la tâche", "aria-label":"Archiver « " + (t.sujet || "cette tâche") + " »" });
  const c = el("div", { class:"jour-c" });
  const m = el("div", { class:"jour-m" });
  m.append(el("span", { class:"statut-badge badge-" + (t.statut || "en-cours") }, STATUTS[t.statut || "en-cours"].label));
  if (t.collaboration) m.append(el("span", {}, t.collaboration));
  (t.tags || []).forEach(tg => m.appendChild(el("span", { class:tagCls(tg) }, tg)));
  const etp = pastilleEtapes(t), iss = pastilleIssues(t), rep = mentionReports(t);
  if (etp) m.appendChild(etp);
  if (iss) m.appendChild(iss);
  if (rep) m.appendChild(rep);
  c.append(el("button", { type:"button", class:"jour-s", "data-open":t.id }, t.sujet || "Sans sujet"), m);
  const e = prochaineEtape(t);
  if (e) {
    const p = el("div", { class:"jour-etape" });
    p.append(el("span", { class:"ml" }, "Prochaine étape"), caseEtape(t, e, () => {
      renderJour();
      const s = $(`.jour-l[data-id="${t.id}"] .jour-etape input`);
      if (s) s.focus();
    }));
    c.appendChild(p);
  } else if ((t.action || "").trim()) c.appendChild(el("p", { class:"jour-a" }, t.action));
  if (retard) {
    const rp = el("div", { class:"jour-rep", role:"group", "aria-label":"Reporter « " + (t.sujet || "cette tâche") + " »" });
    rp.appendChild(el("span", {}, "Reporter :"));
    reports().forEach(([iso, nom]) => rp.appendChild(el("button", { type:"button", "data-report":t.id, "data-date":iso, title:"Échéance au " + dateLongue(iso) }, nom.toLowerCase())));
    c.appendChild(rp);
  }
  li.append(ck, c, el("span", { class:relOf(t.echeance).cls }, relOf(t.echeance).label));
  return li;
}
/* N : du vendredi au dimanche, le bilan de la semaine et les REX qui restent à écrire */
function bilanAProposer() {
  const s = data.settings, j = new Date().getDay();
  if (s.bilanVendredi === false || (j > 0 && j < 5)) return null;
  const b = bilanSemaine(0);
  return b.closes.length && s.bilanMasque !== b.du ? b : null;
}
/* En janvier, le bilan de l'année qui vient de finir */
function anneeAProposer() {
  const s = data.settings, auj = todayISO();
  if (s.bilanVendredi === false || auj.slice(5, 7) !== "01") return null;
  const b = bilanAnnee(Number(auj.slice(0, 4)) - 1);
  return b.closes.length && s.anneeMasquee !== String(b.annee) ? b : null;
}
const REX_CARTE = 6;
function carteBilan(id, titre, closes, imprimer, masquer, direMasquer, annee) {
  const s = el("section", { class:"panel jour-sec is-bilan", "aria-labelledby":id });
  const sans = closes.filter(t => !(t.rex || "").trim());
  s.append(el("h3", { class:"ptitle", id }, titre),
    el("p", { class:"psub" }, `${P.s(closes.length, "tâche terminée")} · ${sans.length ? sans.length + " REX à écrire" : closes.length > 1 ? "tous les REX sont écrits" : "REX écrit"}`));
  if (sans.length) {
    const ul = el("ul", { class:"bilan-rex" });
    /* Une de plus tient à la place du lien « Voir les… » */
    sans.slice(0, sans.length > REX_CARTE + 1 ? REX_CARTE : sans.length).forEach(t => {
      const li = el("li");
      li.appendChild(el("button", { type:"button", class:"link-btn", "data-open":t.id, title:"Écrire le REX" }, t.sujet || "Sans sujet"));
      ul.appendChild(li);
    });
    s.appendChild(ul);
  }
  const act = el("div", { class:"bilan-act" });
  const imp = el("button", { type:"button", class:"ghost-btn" }, "Imprimer le bilan");
  imp.addEventListener("click", imprimer);
  if (sans.length > 1) {
    const ecrire = el("button", { type:"button", class:"dark-btn" }, "Écrire les REX à la suite");
    ecrire.addEventListener("click", () => ouvrirSuite(sans));
    act.appendChild(ecrire);
  }
  act.appendChild(imp);
  if (sans.length > REX_CARTE + 1) {
    const tous = el("button", { type:"button", class:"link-btn" }, "Voir tous les REX à écrire");
    tous.addEventListener("click", () => {
      Object.assign(filters, { qArch:"", collabArch:"", tagArch:"", anneeArch:annee || "", rexTodo:true });
      $("#q-arch").value = ""; refreshCounters(); setView("archives");
    });
    act.appendChild(tous);
  }
  const mas = el("button", { type:"button", class:"link-btn" }, direMasquer);
  mas.addEventListener("click", () => { masquer(); save(); renderJour(); });
  act.appendChild(mas);
  s.appendChild(act);
  return s;
}
const carteSemaine = b => carteBilan("bilan-titre", "Bilan de la semaine", b.closes,
  () => { exp.semaine.recul = "0"; openExport("semaine"); }, () => { data.settings.bilanMasque = b.du; }, "Masquer cette semaine");
const carteAnnee = b => carteBilan("annee-titre", "Bilan de l'année " + b.annee, b.closes.slice().sort((x, y) => String(y.archivedAt).localeCompare(String(x.archivedAt))),
  () => { exp.annee.annee = String(b.annee); openExport("annee"); }, () => { data.settings.anneeMasquee = String(b.annee); }, "Masquer", String(b.annee));
/* Hors de la vue « Aujourd'hui », un seul message par semaine, et un seul par an */
function rappelBilan() {
  /* Une fiche ou une fenêtre ouverte : le message couvrirait ses boutons, il attend la minute suivante */
  if (["#sheet-backdrop", "#cfg-backdrop", "#export-backdrop", "#synth-backdrop"].some(x => !$(x).hidden) || $("dialog[open]")) return;
  const an = anneeAProposer();
  if (an && data.settings.anneeRappelee !== String(an.annee)) {
    data.settings.anneeRappelee = String(an.annee); save();
    if (view === "taches" && data.settings.vue === "jour") { if (!$("#annee-titre")) renderJour(); return; }
    const n = an.closes.length - an.rex.length;
    toast(`Bilan de l'année ${an.annee} : ${P.s(an.closes.length, "tâche terminée")}${n ? `, ${n} REX à écrire` : ""}.`, "ok", "Voir", () => { setView("taches"); setVue("jour"); });
    return;
  }
  const b = bilanAProposer();
  if (!b || data.settings.bilanRappele === b.du) return;
  data.settings.bilanRappele = b.du; save();
  if (view === "taches" && data.settings.vue === "jour") { if (!$("#bilan-titre")) renderJour(); return; }
  const n = b.closes.length - b.rex;
  toast(`Bilan de la semaine : ${P.s(b.closes.length, "tâche terminée")}${n ? `, ${n} REX à écrire` : ""}.`, "ok", "Voir", () => { setView("taches"); setVue("jour"); });
}
/* ============================================================
   Contenu reçu du menu « Partager » d'Android
   sw.js range l'envoi dans le cache « taf-partage », puis ouvre l'application avec ?partage=1.
   ============================================================ */
const MAX_CAPTURES_TACHE = 20;
async function lirePartage() {
  if (!("caches" in window)) return null;
  const c = await caches.open("taf-partage"), m = await c.match("/__partage/meta");
  if (!m) return null;
  const d = await m.json(), images = [];
  for (let i = 0; i < d.images.length; i++) {
    const r = await c.match("/__partage/image-" + i);
    if (r) images.push(new File([await r.blob()], d.images[i].nom || "image.png", { type:d.images[i].type }));
  }
  await caches.delete("taf-partage");
  const urls = PJ().liens.extraire([d.url, d.text, d.title].join("\n"));
  const sansUrl = v => String(v || "").replace(/\bhttps?:\/\/[^\s<>"')]+/gi, " ").replace(/[ \t]+/g, " ").trim();
  const texte = sansUrl(d.text), titre = sansUrl(d.title) || texte.split("\n")[0].slice(0, 120);
  const liens = urls.map(u => PJ().liens.creer(u, urls.length === 1 ? titre : "")).filter(Boolean);
  return liens.length || images.length || titre ? { titre, texte:texte === titre ? "" : texte, liens, images } : null;
}
async function recevoirPartage() {
  let p = null;
  try { p = await lirePartage(); } catch (e) { /* message ci-dessous */ }
  if (!p) { toast("Rien n'a pu être lu dans ce partage.", "warn"); return; }
  const dlg = $("#partage"), sel = $("#partage-tache"), ok = $("#partage-ok"), ul = $("#partage-contenu");
  ul.textContent = "";
  if (p.titre && !p.liens.some(l => l.titre === p.titre)) ul.appendChild(el("li", {}, p.titre));
  p.liens.forEach(l => { const li = el("li", {}, l.titre); li.appendChild(el("small", {}, PJ().liens.domaine(l.url))); ul.appendChild(li); });
  if (p.images.length) ul.appendChild(el("li", {}, P.s(p.images.length, "image")));
  sel.textContent = "";
  sel.appendChild(el("option", { value:"" }, "Nouvelle tâche"));
  const grp = el("optgroup", { label:"Ajouter à une tâche" });
  actives().slice().sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""))).forEach(t => grp.appendChild(el("option", { value:t.id }, t.sujet || "Sans sujet")));
  if (grp.children.length) sel.appendChild(grp);
  ok.disabled = false;
  ok.onclick = async () => {
    ok.disabled = true;
    try { await rangerPartage(p, sel.value); } catch (e) { toast("Partage non enregistré : " + (e.message || e), "warn"); ok.disabled = false; return; }
    dlg.close();
  };
  dlg.showModal();
  sel.focus();
}
async function rangerPartage(p, id) {
  const existante = id && data.tasks.find(t => t.id === id && !t.deleted && !t.archived), cible = existante ? id : uid();
  const place = MAX_CAPTURES_TACHE - (existante ? (existante.captures || []).length : 0), captures = [];
  let perdues = Math.max(0, p.images.length - place);
  for (const f of p.images.slice(0, Math.max(0, place))) {
    try {
      const i = await PJ().images.preparerCapture(f);
      const meta = { id:PJ().liens.nouvelId(), nom:f.name.replace(/\.[^.]+$/, "") + (i.type === "image/webp" ? ".webp" : i.type === "image/jpeg" ? ".jpg" : ".png"),
        largeur:i.largeur, hauteur:i.hauteur, taille:i.taille, type:i.type, ajouteLe:new Date().toISOString() };
      await PJ().capturesDb.ajouter({ tacheId:cible, blob:i.blob, vignette:i.vignette, ...meta });
      captures.push(meta);
    } catch (e) { perdues++; }
  }
  setView("taches");
  if (existante) {
    const t = existante, now = new Date().toISOString(), note = [p.titre, p.texte].filter(x => x && !p.liens.some(l => l.titre === x)).join("\n");
    t.liens = [...(t.liens || []), ...p.liens.filter(l => !PJ().liens.existeDeja(t.liens, l.url))];
    t.captures = [...(t.captures || []), ...captures];
    if (note) t.comments = [...(t.comments || []), { id:uid(), texte:note, at:now, updatedAt:now }];
    touch(t); save(); queueSync(); renderView();
    openSheet(id);
    toast(`Ajouté à « ${t.sujet || "Sans sujet"} ».`, "ok");
  } else newTask({ id:cible, sujet:p.titre || (p.liens[0] && p.liens[0].titre) || "Capture partagée", commentaire:p.texte, liens:p.liens, captures });
  if (perdues) toast(`${P.s(perdues, "image")} non ${perdues > 1 ? "ajoutées" : "ajoutée"}.`, "warn");
}
/* Aide des raccourcis clavier */
const RACCOURCIS = [
  ["Partout", [["?", "Afficher cette aide"], ["/", "Rechercher"], ["N", "Nouvelle tâche, depuis l'onglet Tâches"], ["Ctrl + Z", "Annuler la dernière action"], ["Ctrl + Y", "Rétablir ce qui vient d'être annulé"], ["Ctrl + P", "Exporter et imprimer"], ["Échap", "Fermer la fenêtre ouverte"]]],
  ["Liste", [["Entrée", "Ouvrir la fiche ou modifier la cellule"], ["Tab", "Enregistrer et passer à la cellule suivante"], ["Ctrl + Entrée", "Enregistrer un texte long"], ["Maj + clic", "En mode sélection, cocher une série de lignes"]]],
  ["Fiche", [["Entrée", "Ajouter l'étape, le jalon ou le tag saisi"], ["Ctrl + Entrée", "Ajouter la note au journal"], ["Ctrl + V", "Coller une capture d'écran"]]],
  ["Calendrier", [["← → ↑ ↓", "Changer de jour"]]],
  ["Frise", [["← →", "Déplacer l'échéance ou le jalon sélectionné"], ["Maj + ← →", "Par semaine"], ["Alt + ← →", "Décaler toute la tâche"], ["Alt + ↑ ↓", "Changer de statut"], ["Entrée", "Valider le déplacement"]]]
];
function ouvrirAide() {
  const box = $("#aide-liste");
  box.textContent = "";
  RACCOURCIS.forEach(([titre, l]) => {
    const s = el("section"), dl = el("dl");
    l.forEach(([k, t]) => {
      const dt = el("dt");
      k.split(" + ").forEach((x, i) => { if (i) dt.append(" + "); dt.appendChild(el("kbd", {}, x)); });
      dl.append(dt, el("dd", {}, t));
    });
    s.append(el("h3", {}, titre), dl); box.appendChild(s);
  });
  $("#aide").showModal();
}
function wireJour() {
  $("#jour-board").addEventListener("click", e => {
    const r = e.target.closest("[data-report]");
    if (r) {
      deplacerEcheance(r.dataset.report, r.dataset.date);
      const s = $("#jour-board [data-report]");
      if (s) s.focus();
      return;
    }
    const f = e.target.closest("[data-fin]"), o = e.target.closest("[data-open]");
    if (f) archiveTask(f.dataset.fin, f);
    else if (o) openSheet(o.dataset.open);
  });
}

function setVue(v) {
  if (v !== "liste") selection = null;
  if (!["jour", "liste", "calendrier", "frise"].includes(v)) v = "liste";
  data.settings.vue = v; data.settings.vueAvant = null; save();
  majBoutonsVue();
  renderView();
}
/* Première ouverture du jour : « Aujourd'hui ». Ensuite, TAF retrouve la dernière vue choisie. */
function vueDuMatin() {
  const s = data.settings, today = todayISO();
  if (s.matinVu !== today) {
    s.matinVu = today;
    if (s.matin && actives().length) {
      if (s.vue !== "jour") s.vueAvant = s.vue;
      s.vue = "jour";
    }
  } else if (s.vueAvant) { s.vue = s.vueAvant; s.vueAvant = null; }
  else return;
  save();
}
/* Application restée ouverte depuis la veille : même règle, sans interrompre une saisie */
function matinAuRetour() {
  if (data.settings.matinVu === todayISO()) return false;
  const occupe = view !== "taches" || editing || rexOuvert || /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || "") ||
    ["#sheet-backdrop", "#cfg-backdrop", "#synth-backdrop", "#export-backdrop"].some(x => !$(x).hidden);
  if (occupe) return false;
  if (data.settings.vueAvant) { data.settings.vue = data.settings.vueAvant; data.settings.vueAvant = null; }
  vueDuMatin();
  majBoutonsVue(); renderView();
  return true;
}
function majBoutonsVue() {
  const v = data.settings.vue || "liste";
  document.body.dataset.vue = v;
  $$("[data-vue]").forEach(b => {
    if (b.tagName !== "BUTTON") return;
    b.classList.toggle("is-on", b.dataset.vue === v);
    b.setAttribute("aria-pressed", String(b.dataset.vue === v));
  });
}

function setView(v) {
  const quitte = selection && v !== view;
  view = v;
  if (quitte) { selection = null; renderTable(); }
  $$(".tab").forEach(t => {
    const on = t.dataset.view === v;
    t.classList.toggle("is-active", on);
    t.setAttribute("aria-selected", on ? "true" : "false");
  });
  $$(".view").forEach(s => s.classList.toggle("is-active", s.id === "view-" + v));
  if (v === "bord") renderBoard();
  if (v === "archives") renderArchives();
  window.scrollTo({ top:0, behavior:"smooth" });
}

/* Rend la vue des tâches : liste, calendrier ou frise selon le mode actif. */
function renderView() {
  const v = data.settings.vue || "liste";
  if (v === "jour") { renderJour(); refreshCounters(); }
  else if (v === "calendrier") { renderCalendrier(); refreshCounters(); }
  else if (v === "frise") { renderFrise(); refreshCounters(); }
  else renderTable();
}

function renderAll() {
  renderView();
  renderNotes(); renderArchives(); renderBoard();
}

function wire() {
  $$(".tab").forEach(t => t.addEventListener("click", () => setView(t.dataset.view)));

  $("#btn-new").addEventListener("click", newTask);
  $("#empty-taches").addEventListener("click", e => {
    if (e.target.dataset.act === "new-from-empty") newTask();
  });
  $("#btn-print").addEventListener("click", () => openExport(docParDefaut()));
  $("#btn-columns").addEventListener("click", () => openCfg("colonnes"));
  $("#btn-settings").addEventListener("click", () => openCfg());

  /* Filtres */
  let qTimer;
  $("#q").addEventListener("input", e => {
    clearTimeout(qTimer);
    qTimer = setTimeout(() => { filters.q = e.target.value; renderView(); }, 130);
  });
  $("#f-collab").addEventListener("change", e => { filters.collab = e.target.value; renderView(); });
  $("#f-collab-arch").addEventListener("change", () => refreshCounters());
  $("#filtre-echeance").addEventListener("change", e => { filters.ech = e.target.value; renderView(); });
  $("#f-tag").addEventListener("change", e => { filters.tag = e.target.value; renderView(); });
  $("#seg-statut").addEventListener("click", e => {
    const b = e.target.closest("[data-statut]");
    if (!b) return;
    filters.statut = b.dataset.statut; renderView();
  });
  $("#seg-rex").addEventListener("click", e => {
    const b = e.target.closest("[data-todo]");
    if (!b) return;
    filters.rexTodo = b.dataset.todo === "1"; renderArchives();
  });
  $("#f-tag-arch").addEventListener("change", e => { filters.tagArch = e.target.value; renderArchives(); refreshCounters(); });
  /* Liste / calendrier / frise */
  ["jour", "liste", "calendrier", "frise"].forEach(v => $("#view-" + v).addEventListener("click", () => setVue(v)));
  wireCalendrier();
  wireJour();
  wireFrise();
  $("#q-arch").addEventListener("input", e => { filters.qArch = e.target.value; renderArchives(); });
  $("#f-annee-arch").addEventListener("change", e => { filters.anneeArch = e.target.value; renderArchives(); refreshCounters(); });
  $("#f-collab-arch").addEventListener("change", e => { filters.collabArch = e.target.value; renderArchives(); });

  /* Tri */
  $("#head-row").addEventListener("click", e => {
    const th = e.target.closest("th[data-sort]");
    if (!th) return;
    const k = th.dataset.sort;
    if (data.settings.sortKey === k) data.settings.sortDir = data.settings.sortDir === "asc" ? "desc" : "asc";
    else { data.settings.sortKey = k; data.settings.sortDir = "asc"; }
    save(); renderTable();
  });
  $("#head-row").addEventListener("keydown", e => {
    if ((e.key === "Enter" || e.key === " ") && e.target.dataset.sort) { e.preventDefault(); e.target.click(); }
  });

  wireSelection();
  /* Actions dans le tableau */
  $("#body-taches").addEventListener("click", e => {
    const g = e.target.closest("[data-grp]");
    if (g) {
      const st = g.dataset.grp;
      data.settings.closedGroups = { ...(data.settings.closedGroups || {}), [st]: !(data.settings.closedGroups || {})[st] };
      save(); renderTable();
      const again = $(`[data-grp="${st}"]`);
      if (again) again.focus();
      return;
    }
    const tr = e.target.closest("tr");
    if (!tr) return;
    if (selection) {
      if (e.target.closest(".etp-zone")) return;
      cocherLigne(tr.dataset.id, e.shiftKey);
      return;
    }
    const act = e.target.closest("[data-act]");
    if (!act) return;
    const id = tr.dataset.id;
    if (act.dataset.act === "sujet") openSheet(id);
    else if (act.dataset.act === "archive") archiveTask(id, act);
    else if (act.dataset.act === "open") openSheet(id);
    else if (act.dataset.act === "edit") openEditorFor(id, act.dataset.key);
  });
  $("#body-taches").addEventListener("keydown", e => {
    const c = e.target.closest(".cell");
    if (c && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      if (selection) { cocherLigne(c.closest("tr").dataset.id, e.shiftKey); return; }
      if (c.dataset.key === "sujet") openSheet(c.closest("tr").dataset.id);
      else openEditorFor(c.closest("tr").dataset.id, c.dataset.key);
    }
  });

  /* Archives */
  $("#rex-list").addEventListener("click", e => {
    const card = e.target.closest(".rex-card");
    const act = e.target.closest("[data-act]");
    if (card && selection) { cocherLigne(card.dataset.id, e.shiftKey); return; }
    if (!card || !act) return;
    if (act.dataset.act === "open") openSheet(card.dataset.id);
    else if (act.dataset.act === "restore") restoreTask(card.dataset.id);
  });

  /* Panneau détail */
  $("#sheet-close").addEventListener("click", closeSheet);
  $("#sheet-print").addEventListener("click", () => { const id = sheetId; openExport("fiche", id); });
  $("#sheet-backdrop").addEventListener("click", e => { if (e.target.id === "sheet-backdrop") closeSheet(); });
  $("#sheet-validate").addEventListener("click", validateSheet);
  $("#sheet-duplicate").addEventListener("click", () => {
    const id = sheetId; closeSheet(); duplicateTask(id);
  });
  $("#sheet-archive").addEventListener("click", e => {
    const id = sheetId, depuis = e.currentTarget.getBoundingClientRect();
    closeSheet(); archiveTask(id, null, depuis);
  });
  $("#sheet-restore").addEventListener("click", () => { const id = sheetId; closeSheet(); restoreTask(id); });
  $("#sheet-delete").addEventListener("click", () => {
    const id = sheetId;
    const t = data.tasks.find(x => x.id === id);
    if (!t) return;
    if (confirm(`Supprimer « ${t.sujet || "cette tâche"} » ? Une tâche archivée garde son REX ; une suppression l'efface partout, sur tous vos appareils.`)) {
      closeSheet(); deleteTask(id);
    }
  });

  /* Réglages */
  $("#cfg-close").addEventListener("click", closeCfg);
  $("#cfg-done").addEventListener("click", closeCfg);
  $("#cfg-backdrop").addEventListener("click", e => { if (e.target.id === "cfg-backdrop") closeCfg(); });
  $("#cfg-reminders").addEventListener("change", e => {
    data.settings.reminders = e.target.checked; touchMeta(); save(); queueSync();
  });
  $("#cfg-lead").addEventListener("change", e => {
    data.settings.lead = Number(e.target.value); touchMeta(); save(); queueSync();
  });
  $("#cfg-sound").addEventListener("change", e => { data.settings.sound = e.target.checked; save(); if (e.target.checked) ding(); });
  $("#cfg-rex").addEventListener("change", e => { data.settings.rexRapide = e.target.checked; save(); });
  $("#cfg-dense").addEventListener("change", e => {
    data.settings.dense = e.target.checked; save();
    document.body.classList.toggle("is-dense", data.settings.dense);
  });
  $("#cfg-notif-ask").addEventListener("click", () => {
    if (!("Notification" in window)) return;
    Notification.requestPermission().then(() => {
      updateNotifState();
      if (Notification.permission === "granted") toast("Rappels système activés.", "ok");
    });
  });
  /* Logo → retour aux tâches */
  const logoBtn = $("#logo-btn");
  if (logoBtn) {
    logoBtn.addEventListener("click", () => {
      logoBtn.classList.remove("is-clicked");
      void logoBtn.offsetWidth;            // force reflow pour relancer l'animation
      logoBtn.classList.add("is-clicked");
      setTimeout(() => logoBtn.classList.remove("is-clicked"), 450);
      setView("taches");
    });
  }

  /* Notes en attente */
  $("#note-add").addEventListener("click", () => {
    if (addNote($("#note-input").value)) $("#note-input").value = "";
    $("#note-input").focus();
  });
  $("#note-input").addEventListener("keydown", e => {
    if (e.key === "Enter") { e.preventDefault(); $("#note-add").click(); }
  });
  $("#notes-list").addEventListener("click", e => {
    const li = e.target.closest(".note");
    const act = e.target.closest("[data-act]");
    if (!li || !act) return;
    if (act.dataset.act === "convert") noteToTask(li.dataset.id);
    else if (act.dataset.act === "del") deleteNote(li.dataset.id);
    else if (act.dataset.act === "edit") editNote(li.dataset.id);
  });
  $("#notes-list").addEventListener("keydown", e => {
    const t = e.target.closest(".note-text");
    if (t && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      editNote(t.closest(".note").dataset.id);
    }
  });

  /* Synchronisation */
  $("#btn-sync-on").addEventListener("click", async () => {
    const code = $("#cfg-space").value;
    if (await enableSync(code)) { $("#cfg-space").value = ""; renderSyncBlock(); }
  });
  $("#btn-sync-off").addEventListener("click", () => { disableSync(); renderSyncBlock(); });
  $("#btn-sync-now").addEventListener("click", () => syncNow(false));
  $("#sync-dot").addEventListener("click", () => { data.sync.enabled ? syncNow(false) : openCfg("synchro"); });
  $("#cfg-space").addEventListener("keydown", e => { if (e.key === "Enter") $("#btn-sync-on").click(); });

  /* Rappels poussés */
  $("#btn-push-on").addEventListener("click", enablePush);
  $("#btn-push-off").addEventListener("click", disablePush);

  /* Synthèse REX */
  wireSuite();
  wireConges();
  $("#btn-synth").addEventListener("click", openSynth);
  $("#btn-bilan").addEventListener("click", () => openExport("semaine"));
  $("#btn-annee").addEventListener("click", () => openExport("annee"));
  $("#btn-print-bord").addEventListener("click", () => openExport("bord"));

  /* Exporter et imprimer */
  $("#export-close").addEventListener("click", closeExport);
  $("#export-cancel").addEventListener("click", closeExport);
  $("#export-go").addEventListener("click", runExport);
  $("#export-backdrop").addEventListener("click", e => { if (e.target.id === "export-backdrop") closeExport(); });
  $("#cfg-export-open").addEventListener("click", () => { closeCfg(); openExport("sauv"); });

  /* Thème */
  $("#btn-theme").addEventListener("click", () => {
    data.settings.theme = themeEffectif() === "dark" ? "clair" : "sombre";
    save(); applyTheme();
  });
  $("#cfg-theme").addEventListener("change", e => { data.settings.theme = e.target.value; save(); applyTheme(); });
  $("#cfg-couleurs").addEventListener("change", e => { data.settings.couleurs = e.target.value; data.settings.couleursLe = new Date().toISOString(); touchMeta(); save(); applyTheme(); queueSync(); });
  $$(".cfg-block").forEach(b => b.addEventListener("toggle", () => {
    if (!b.open || $("#cfg-backdrop").hidden) return;
    $$(".cfg-block").forEach(x => { if (x !== b) x.open = false; });      // navigateurs sans <details name>
    if (data.settings.cfgSection !== b.dataset.cfg) { data.settings.cfgSection = b.dataset.cfg; save(); }
  }));
  $("#cfg").addEventListener("change", () => majEtatsCfg());
  $("#corbeille-vider").addEventListener("click", viderCorbeille);
  $("#cfg-sauv").addEventListener("change", e => { data.settings.rappelSauv = e.target.checked; save(); });
  $("#cfg-bilan").addEventListener("change", e => { data.settings.bilanVendredi = e.target.checked; save(); if (data.settings.vue === "jour") renderJour(); });
  $("#cfg-matin").addEventListener("change", e => { data.settings.matin = e.target.checked; save(); });
  $("#synth-close").addEventListener("click", closeSynth);
  $("#synth-print").addEventListener("click", () => doPrint("synthese"));
  $("#synth-range").addEventListener("change", e => { synthRange = e.target.value; renderSynth(); });
  $("#synth-backdrop").addEventListener("click", e => { if (e.target.id === "synth-backdrop") closeSynth(); });

  /* Partage lecture seule */
  $("#btn-share-open").addEventListener("click", openSharePanel);

  /* Ouverture animée */
  $("#cfg-intro").addEventListener("change", e => { data.settings.intro = e.target.checked; save(); });
  $("#cfg-introson").addEventListener("change", e => {
    data.settings.introSon = e.target.checked; save();
  });
  $("#btn-intro-replay").addEventListener("click", () => {
    closeCfg();
    setTimeout(() => window.PICIntro && window.PICIntro.play({ sound: data.settings.introSon !== false }), 250);
  });

  $("#cfg-export").addEventListener("click", exportJSON);
  $("#cfg-csv").addEventListener("click", exportCSV);
  $("#cfg-import").addEventListener("click", () => $("#file-import").click());
  $("#file-import").addEventListener("change", e => {
    const f = e.target.files[0];
    if (f) {
      const nom = f.name.toLowerCase();
      if (nom.endsWith(".csv") || nom.endsWith(".txt")) importCSV(f);
      else importJSON(f);
    }
    e.target.value = "";
  });
  $("#cfg-modele").addEventListener("click", telechargerModele);
  $("#cfg-reset").addEventListener("click", async () => {
    const n = live().length + notes().length;
    const synced = data.sync.enabled;
    const msg = synced
      ? `Effacer ${n} élément(s) ? La suppression sera propagée à tous vos appareils synchronisés. Exportez d'abord si vous voulez les garder.`
      : `Effacer ${n} élément(s) de ce navigateur ? Exportez d'abord si vous voulez les garder.`;
    if (!confirm(msg)) return;

    /* On ne vide pas la liste : on marque tout comme supprimé, sinon la
       synchronisation suivante redescendrait les tâches depuis le serveur. */
    $$("#toasts > .toast").forEach(x => x.fermer());
    data.tasks.forEach(t => {
      if (!t.sansRetour) effacerContenu(t);
    });
    lastUndo = null;
    save(); oublierHistorique();
    closeCfg();
    renderAll();

    if (synced) {
      toast("Effacement en cours de propagation…", "warn");
      await syncNow(true);
      toast("Données effacées ici et sur vos autres appareils.", "ok");
    } else {
      toast("Données effacées.", "warn");
    }
  });

  /* Raccourcis */
  $("#cfg-aide").addEventListener("click", ouvrirAide);
  $("#partage-non").addEventListener("click", () => $("#partage").close());
  $("#aide-close").addEventListener("click", () => $("#aide").close());
  $("#aide").addEventListener("click", e => { if (e.target.id === "aide") e.target.close(); });
  document.addEventListener("keydown", e => {
    if ($("#aide").open || $("#partage").open || $("#suite").open) return;             // l'aide se ferme seule avec Échap
    if (e.key === "?" && !e.ctrlKey && !e.metaKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) {
      e.preventDefault(); ouvrirAide(); return;
    }
    if ((e.ctrlKey || e.metaKey) && !e.altKey && /^[zy]$/i.test(e.key)) {
      /* Dans un champ de texte, le navigateur annule la frappe ; une fenêtre ouverte garde la main */
      const a = document.activeElement, champ = a.matches("textarea, input:not([type=checkbox]):not([type=radio])") && !(a.id === "rv-texte" && !a.value);
      if (champ || document.querySelector("dialog[open]") || !["#sheet-backdrop", "#cfg-backdrop", "#synth-backdrop", "#export-backdrop"].every(x => $(x).hidden)) return;
      e.preventDefault();
      annulerAction(e.shiftKey || e.key.toLowerCase() === "y");
      return;
    }
    if (e.key === "Escape") {
      if (document.querySelector("dialog.pj-visionneuse[open]")) return;   // la visionneuse se ferme d'abord
      if (!$("#export-backdrop").hidden) closeExport();
      else if (!$("#sheet-backdrop").hidden) closeSheet();
      else if (!$("#synth-backdrop").hidden) closeSynth();
      else if (!$("#cfg-backdrop").hidden) closeCfg();
      else if (selection && !$("#sel-barre").hidden) modeSelection(false);
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "p") {
      e.preventDefault();
      openExport(docParDefaut(), !$("#sheet-backdrop").hidden ? sheetId : null);
    }
    if (e.key === "/" && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) &&
        $("#sheet-backdrop").hidden && $("#export-backdrop").hidden && $("#cfg-backdrop").hidden) {
      e.preventDefault();
      if (view === "bord") setView("taches");
      (view === "archives" ? $("#q-arch") : $("#q")).focus();
    }
    if (e.key === "n" && !e.ctrlKey && !e.metaKey && !e.altKey &&
        !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) && view === "taches" &&
        ["#sheet-backdrop", "#cfg-backdrop", "#synth-backdrop", "#export-backdrop"].every(x => $(x).hidden)) {
      e.preventDefault(); newTask();
    }
  });
  window.addEventListener("beforeprint", () => { if (!$("#print-area").innerHTML) buildPrint(view === "archives" ? "archives" : "taches"); });
}

/* Installation PWA */
let deferredPrompt = null;
window.addEventListener("beforeinstallprompt", e => {
  e.preventDefault(); deferredPrompt = e;
  const b = $("#btn-install"); b.hidden = false;
  b.onclick = async () => {
    b.hidden = true;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
  };
});

/* ---------- Démarrage ---------- */
function boot() {
  if (checkShareMode()) return;
  if (migrated) save();
  purgeTombstones();
  migrateTasks();
  pruneEmptyTasks();
  document.body.classList.toggle("is-dense", data.settings.dense);
  /* Le Kanban n'existe plus : on revient à la liste. */
  if ("kanban" in data.settings) { delete data.settings.kanban; save(); }
  if (!["jour", "liste", "calendrier", "frise"].includes(data.settings.vue)) data.settings.vue = "liste";
  /* Couleur choisie avant la v29, quand elle restait sur l'appareil */
  if (data.settings.couleurs !== "orange" && !data.settings.couleursLe) { data.settings.couleursLe = new Date().toISOString(); save(); }
  applyTheme();
  /* Refonte 2026 : la liste ne garde que l'essentiel, une seule fois.
     Le statut est porté par les groupes, la date de création s'affiche sous le sujet ;
     tout reste réaffichable depuis « Colonnes ». */
  if (!data.settings.design2026) {
    ["date", "statut", "commentaire", "score", "rex"].forEach(k => {
      const c = data.columns.find(x => x.key === k);
      if (c) c.visible = false;
    });
    data.settings.design2026 = true;
    touchMeta(); save();
  }
  /* Rechargement automatique après une mise à jour : on garde la vue en cours */
  let recharge = false;
  try { recharge = sessionStorage.getItem("taf-recharge") === "1"; sessionStorage.removeItem("taf-recharge"); } catch (e) {}
  if (!recharge) vueDuMatin();
  oublierHistorique();
  wire();
  majBoutonsVue();
  renderAll();
  setSyncState(data.sync.enabled ? "pending" : "off");

  if ("serviceWorker" in navigator) {
    /* Un service worker déjà en place signifie que l'application tournait
       sur une version antérieure : quand la nouvelle prend la main, on
       recharge une fois pour que l'écran corresponde au code servi. */
    const avaitUnControleur = !!navigator.serviceWorker.controller;
    let dejaRecharge = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (avaitUnControleur && !dejaRecharge) {
        dejaRecharge = true;
        try { sessionStorage.setItem("taf-recharge", "1"); } catch (e) {}
        location.reload();
      }
    });
    navigator.serviceWorker.register("sw.js")
      .then(reg => {
        reg.update();                                  // au démarrage
        setInterval(() => reg.update(), 15 * 60000);   // puis toutes les 15 min
      })
      .catch(() => {});
  }

  const partage = new URLSearchParams(location.search).has("partage");
  if (partage) history.replaceState(null, "", location.pathname);
  const started = (!partage && data.settings.intro !== false && window.PICIntro)
    ? window.PICIntro.play({ sound: data.settings.introSon !== false })
    : Promise.resolve();

  started.then(() => {
    if (data.sync.enabled) { writeSpaceForWorker(); syncNow(true); }
    configurerCaptures();
    if (partage) recevoirPartage(); else checkReminders();
    /* Éclats 3D préparés pendant un temps mort, pour que la première tâche terminée n'attende pas */
    if (window.TAFIntro3D && !matchMedia("(prefers-reduced-motion: reduce)").matches)
      (window.requestIdleCallback || (f => setTimeout(f, 800)))(() => window.TAFIntro3D.prepare());
  });

  setInterval(checkReminders, 60000);
  setInterval(() => { if (data.sync.enabled && !document.hidden) syncNow(true); }, 300000);

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) { refreshCounters(); if (!matinAuRetour() && data.settings.vue === "jour") renderJour(); checkReminders(); if (data.sync.enabled) syncNow(true); }
  });
  window.addEventListener("online",  () => { if (data.sync.enabled) { syncNow(true); configurerCaptures(); } });
  window.addEventListener("offline", () => setSyncState("offline"));
}
boot();

})();
