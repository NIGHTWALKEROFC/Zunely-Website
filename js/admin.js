import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore, collection, query, where, orderBy, limit, getDocs, getCountFromServer,
  doc, getDoc, setDoc, Timestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const $ = (id) => document.getElementById(id);
const users = collection(db, "users");
const cfgRef = doc(db, "config", "app");
const relRef = doc(db, "config", "releases");

function say(id, text, ok) {
  const e = $(id);
  e.textContent = text;
  e.className = "msg " + (ok ? "ok" : "bad");
}

async function count(q) {
  return (await getCountFromServer(q)).data().count;
}

function bars(id, rows) {
  const box = $(id);
  box.innerHTML = "";
  const max = rows.length ? Math.max(...rows.map((r) => r[1])) : 1;
  rows.forEach(([k, v]) => {
    const d = document.createElement("div");
    d.innerHTML = "<span></span><i></i><b></b>";
    d.children[0].textContent = k;
    d.children[1].style.width = Math.max(3, (v / max) * 100) + "%";
    d.children[2].textContent = v;
    box.appendChild(d);
  });
}

const at = (ms) => Timestamp.fromMillis(ms);

async function loadStats() {
  const now = Date.now();
  const mid = new Date();
  mid.setHours(0, 0, 0, 0);
  const active = (since) => count(query(users, where("lastActive", ">", at(since))));
  const [live, today, week, month, fresh, total] = await Promise.all([
    active(now - 12 * 60e3),
    active(mid.getTime()),
    active(now - 7 * 86400e3),
    active(now - 30 * 86400e3),
    count(query(users, where("createdAt", ">", at(mid.getTime())))),
    count(users)
  ]);
  $("s-live").textContent = live;
  $("s-today").textContent = today;
  $("s-week").textContent = week;
  $("s-month").textContent = month;
  $("s-new").textContent = fresh;
  $("s-total").textContent = total;
}

function parseKey(key) {
  const cut = key.lastIndexOf("_");
  return { name: key.slice(0, cut).replace(/_/g, "."), build: parseInt(key.slice(cut + 1), 10) || 0 };
}

async function loadVersions(publishedCode) {
  const snap = await getDoc(doc(db, "stats", "versions"));
  const counts = (snap.exists() ? snap.data().counts : null) || {};
  const rows = Object.entries(counts)
    .filter(([, n]) => n > 0)
    .map(([k, n]) => ({ ...parseKey(k), n }))
    .sort((a, b) => b.build - a.build);
  bars("b-ver", rows.slice(0, 10).map((r) => [r.name + " (" + r.build + ")", r.n]));
  const sum = rows.reduce((t, r) => t + r.n, 0);
  const behind = publishedCode ? rows.filter((r) => r.build < publishedCode).reduce((t, r) => t + r.n, 0) : 0;
  $("v-note").textContent = publishedCode
    ? behind + " of " + sum + " users are on a build older than the published update."
    : sum + " users counted.";
}

async function loadConfig() {
  const c = await getDoc(cfgRef);
  const d = c.exists() ? c.data() : {};
  $("m-on").checked = !!d.maintenanceOn;
  $("m-title").value = d.maintenanceTitle || "";
  $("m-msg").value = d.maintenanceMessage || "";
  $("u-current").textContent = d.updCode
    ? "Published: version " + (d.updName || d.updCode) + " (code " + d.updCode + ")" + (d.updForce ? " - FORCED" : "") + "."
    : "No update is published.";
  if (d.updCode && !$("u-name").value) {
    $("u-name").value = d.updName || "";
    $("u-code").value = d.updCode;
    $("u-notes").value = d.updNotes || "";
    $("u-url").value = d.updUrl || "";
    $("u-sha").value = d.updSha || "";
    $("u-size").value = d.updSizeMb || "";
    $("u-force").checked = !!d.updForce;
  }
  $("a-current").textContent = d.annId ? 'Current message: "' + (d.annTitle || "") + '"' : "No message is active.";
  return d;
}

async function load() {
  const [, d] = await Promise.all([loadStats(), loadConfig()]);
  await loadVersions(d.updCode || 0);
}

async function saveConfig(patch) {
  await setDoc(cfgRef, patch, { merge: true });
}

const httpsOk = (v) => !v || v.startsWith("https://");
const shaOk = (v) => /^[0-9a-f]{64}$/.test(v);

$("signin").onclick = async () => {
  try {
    await signInWithEmailAndPassword(auth, $("email").value.trim(), $("password").value);
  } catch (e) {
    $("login-msg").textContent = "Could not sign in: " + (e.code || e.message);
  }
};
$("signout").onclick = () => signOut(auth);
$("refresh").onclick = () => load().catch((e) => alert("Could not load: " + (e.code || e.message)));

$("r-load").onclick = async () => {
  try {
    const snap = await getDocs(query(collection(db, "referrals"), orderBy("count", "desc"), limit(10)));
    const rows = snap.docs.map((x) => [x.id, x.data().count || 0]).filter((r) => r[1] > 0);
    bars("b-ref", rows);
    if (!rows.length) $("b-ref").textContent = "Nobody has joined through a link yet.";
  } catch (e) {
    $("b-ref").textContent = "Could not load: " + (e.code || e.message);
  }
};

$("m-save").onclick = async () => {
  try {
    await saveConfig({ maintenanceOn: $("m-on").checked, maintenanceTitle: $("m-title").value.trim(), maintenanceMessage: $("m-msg").value.trim() });
    say("m-out", $("m-on").checked ? "Maintenance mode is ON." : "Maintenance mode is off.", true);
  } catch (e) {
    say("m-out", "Could not save: " + (e.code || e.message), false);
  }
};

$("a-send").onclick = async () => {
  const title = $("a-title").value.trim();
  const msg = $("a-msg").value.trim();
  if (!msg) return say("a-out", "Write a message first.", false);
  const url = $("a-url").value.trim();
  if (!httpsOk(url)) return say("a-out", "The link must start with https://", false);
  const hours = parseInt($("a-exp").value || "0", 10);
  try {
    await saveConfig({
      annId: String(Date.now()),
      annTitle: title,
      annMessage: msg,
      annButtonText: $("a-btn").value.trim(),
      annButtonUrl: url,
      annDismissible: $("a-dismiss").checked,
      annExpiresAt: hours > 0 ? at(Date.now() + hours * 3600e3) : at(0),
      annMinVersion: parseInt($("a-min").value || "0", 10),
      annMaxVersion: parseInt($("a-max").value || "0", 10)
    });
    say("a-out", "Sent. Users get it the next time they open the app.", true);
    $("a-current").textContent = 'Current message: "' + title + '"';
  } catch (e) {
    say("a-out", "Could not send: " + (e.code || e.message), false);
  }
};

$("a-clear").onclick = async () => {
  try {
    await saveConfig({ annId: "" });
    say("a-out", "Message removed.", true);
    $("a-current").textContent = "No message is active.";
  } catch (e) {
    say("a-out", "Could not remove: " + (e.code || e.message), false);
  }
};

function readUpdate() {
  const name = $("u-name").value.trim();
  const code = parseInt($("u-code").value || "0", 10);
  const url = $("u-url").value.trim();
  const sha = $("u-sha").value.trim().toLowerCase();
  return { name, code, url, sha, notes: $("u-notes").value.trim() };
}

function checkLink(u) {
  if (!u.url) return "Add the download link.";
  if (!httpsOk(u.url)) return "The link must start with https://";
  if (!shaOk(u.sha)) return "The SHA-256 must be exactly 64 letters and numbers.";
  return "";
}

$("u-publish").onclick = async () => {
  const u = readUpdate();
  if (!u.name || !u.code) return say("u-out", "Add the version name and code.", false);
  const bad = checkLink(u);
  if (bad) return say("u-out", bad, false);
  try {
    await saveConfig({
      updName: u.name, updCode: u.code, updNotes: u.notes, updForce: $("u-force").checked,
      updUrl: u.url, updSha: u.sha, updSizeMb: parseFloat($("u-size").value || "0") || 0, updAt: Timestamp.now()
    });
    const cur = await getDoc(relRef);
    const items = ((cur.exists() ? cur.data().items : null) || []).filter((i) => i.code !== u.code);
    items.unshift({ code: u.code, name: u.name, notes: u.notes, at: Date.now() });
    await setDoc(relRef, { items: items.slice(0, 40) });
    say("u-out", "Update published. Users get it the next time they open the app.", true);
    loadConfig();
  } catch (e) {
    say("u-out", "Could not publish: " + (e.code || e.message), false);
  }
};

$("u-links").onclick = async () => {
  const u = readUpdate();
  const bad = checkLink(u);
  if (bad) return say("u-out", bad, false);
  try {
    await saveConfig({ updUrl: u.url, updSha: u.sha });
    say("u-out", "Link saved. The version, notes and force setting were not changed.", true);
  } catch (e) {
    say("u-out", "Could not save: " + (e.code || e.message), false);
  }
};

async function setForce(on) {
  try {
    await saveConfig({ updForce: on });
    $("u-force").checked = on;
    say("u-out", on ? "Force update is ON for the published version." : "Force update is removed.", true);
    loadConfig();
  } catch (e) {
    say("u-out", "Could not save: " + (e.code || e.message), false);
  }
}
$("u-forceon").onclick = () => setForce(true);
$("u-forceoff").onclick = () => setForce(false);

$("u-remove").onclick = async () => {
  try {
    await saveConfig({ updCode: 0, updName: "", updNotes: "", updForce: false, updUrl: "", updSha: "" });
    ["u-name", "u-code", "u-notes", "u-url", "u-sha", "u-size"].forEach((i) => { $(i).value = ""; });
    $("u-force").checked = false;
    say("u-out", "Update removed.", true);
    loadConfig();
  } catch (e) {
    say("u-out", "Could not remove: " + (e.code || e.message), false);
  }
};

onAuthStateChanged(auth, (user) => {
  const ok = user && !user.isAnonymous;
  $("login").classList.toggle("hidden", !!ok);
  $("app").classList.toggle("hidden", !ok);
  if (ok) {
    $("who").textContent = user.email;
    load().catch((e) => alert("Could not load (is this the admin account?): " + (e.code || e.message)));
  }
});
