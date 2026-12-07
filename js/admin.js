import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth, setPersistence, browserSessionPersistence,
  signInWithEmailAndPassword, signOut, onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore, collection, doc, getDoc, setDoc, addDoc, updateDoc, deleteDoc,
  query, where, orderBy, limit, getDocs, getCountFromServer, Timestamp, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const isHttps = (value) => {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
};
const fmtDate = (t) => (t && t.toDate ? t.toDate().toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "-");
const say = (id, text, ok = false) => {
  const el = $(id);
  el.textContent = text;
  el.className = "msg " + (ok ? "ok" : "err");
  if (ok) setTimeout(() => { el.textContent = ""; }, 3500);
};

const IDLE_LIMIT_MS = 20 * 60 * 1000;
let idleTimer;
let refreshTimer;

const show = (name) => {
  ["checking", "login", "app"].forEach((id) => { $(id).hidden = id !== name; });
};

async function isAdmin() {
  try {
    await getCountFromServer(collection(db, "users"));
    await getDoc(doc(db, "config/app"));
    return true;
  } catch {
    return false;
  }
}

function resetIdle() {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => signOut(auth), IDLE_LIMIT_MS);
}

function startSession() {
  show("app");
  ["click", "keydown", "mousemove", "touchstart"].forEach((e) => window.addEventListener(e, resetIdle, { passive: true }));
  resetIdle();
  refreshStats();
  loadUsers();
  loadAnnouncements();
  loadUpdate();
  loadLinks();
  refreshTimer = setInterval(() => { refreshStats(); loadUsers(); }, 30000);
}

function endSession() {
  clearInterval(refreshTimer);
  clearTimeout(idleTimer);
  ["click", "keydown", "mousemove", "touchstart"].forEach((e) => window.removeEventListener(e, resetIdle));
}

await setPersistence(auth, browserSessionPersistence);

onAuthStateChanged(auth, async (user) => {
  endSession();
  if (!user) {
    show("login");
    return;
  }
  show("checking");
  if (await isAdmin()) {
    startSession();
  } else {
    await signOut(auth);
    $("lerr").textContent = "This account does not have admin access.";
    show("login");
  }
});

$("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = $("go");
  $("lerr").textContent = "";
  btn.disabled = true;
  try {
    await signInWithEmailAndPassword(auth, $("em").value.trim(), $("pw").value);
    $("pw").value = "";
  } catch {
    $("lerr").textContent = "Wrong email or password.";
    setTimeout(() => { btn.disabled = false; }, 2000);
    return;
  }
  btn.disabled = false;
});

$("out").addEventListener("click", () => signOut(auth));

document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("on", t === tab));
    document.querySelectorAll(".panel").forEach((p) => p.classList.toggle("on", p.id === "p-" + tab.dataset.p));
  });
});

const count = async (q) => (await getCountFromServer(q)).data().count;

async function refreshStats() {
  const users = collection(db, "users");
  const midnight = new Date();
  midnight.setHours(0, 0, 0, 0);
  const today = Timestamp.fromDate(midnight);
  const recent = Timestamp.fromMillis(Date.now() - 6 * 60 * 1000);
  try {
    const [total, newToday, activeToday, activeNow] = await Promise.all([
      count(users),
      count(query(users, where("createdAt", ">=", today))),
      count(query(users, where("lastActive", ">=", today))),
      count(query(users, where("lastActive", ">=", recent)))
    ]);
    $("s-total").textContent = total;
    $("s-new").textContent = newToday;
    $("s-today").textContent = activeToday;
    $("s-now").textContent = activeNow;
  } catch { }
}

async function loadUsers() {
  try {
    const snap = await getDocs(query(collection(db, "users"), orderBy("createdAt", "desc"), limit(25)));
    $("u-list").innerHTML = snap.docs.map((d) => {
      const u = d.data();
      return `<tr><td>${esc(u.name) || "-"}</td><td>${esc(u.email)}</td><td class="m">${fmtDate(u.createdAt)}</td><td class="m">${fmtDate(u.lastActive)}</td></tr>`;
    }).join("") || `<tr><td colspan="4" class="hint">No users yet.</td></tr>`;
  } catch { }
}

$("n-send").addEventListener("click", async () => {
  const title = $("n-title").value.trim();
  const body = $("n-body").value.trim();
  const buttonLabel = $("n-bl").value.trim();
  const buttonUrl = $("n-bu").value.trim();
  if (!title || !body) return say("n-msg", "Add a title and a message.");
  if (buttonUrl && !isHttps(buttonUrl)) return say("n-msg", "The button link must start with https://");
  if (buttonUrl && !buttonLabel) return say("n-msg", "Add a label for the button.");
  try {
    await addDoc(collection(db, "announcements"), {
      title, body, buttonLabel, buttonUrl, active: true, createdAt: serverTimestamp()
    });
    ["n-title", "n-body", "n-bl", "n-bu"].forEach((id) => { $(id).value = ""; });
    say("n-msg", "Sent.", true);
    loadAnnouncements();
  } catch {
    say("n-msg", "Could not send. Check your connection.");
  }
});

async function loadAnnouncements() {
  try {
    const snap = await getDocs(query(collection(db, "announcements"), orderBy("createdAt", "desc"), limit(10)));
    $("n-list").innerHTML = snap.docs.map((d) => {
      const a = d.data();
      return `<tr>
        <td><strong>${esc(a.title)}</strong><br><span class="hint">${esc(a.body)}</span></td>
        <td class="m">${fmtDate(a.createdAt)}</td>
        <td><span class="pill ${a.active ? "live" : ""}">${a.active ? "live" : "off"}</span></td>
        <td class="row-actions">
          <button class="btn btn-sm btn-line" type="button" data-toggle="${esc(d.id)}" data-on="${a.active ? "1" : "0"}">${a.active ? "Turn off" : "Turn on"}</button>
          <button class="btn btn-sm btn-danger" type="button" data-remove="${esc(d.id)}">Delete</button>
        </td></tr>`;
    }).join("") || `<tr><td class="hint">Nothing sent yet.</td></tr>`;
  } catch { }
}

$("n-list").addEventListener("click", async (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  try {
    if (btn.dataset.toggle) {
      await updateDoc(doc(db, "announcements", btn.dataset.toggle), { active: btn.dataset.on !== "1" });
    } else if (btn.dataset.remove && confirm("Delete this announcement?")) {
      await deleteDoc(doc(db, "announcements", btn.dataset.remove));
    }
  } catch { }
  loadAnnouncements();
});

async function loadUpdate() {
  try {
    const a = (await getDoc(doc(db, "config/app"))).data();
    if (!a) return;
    $("u-name").value = a.versionName || "";
    $("u-code").value = a.versionCode || "";
    $("u-url").value = a.apkUrl || "";
    $("u-log").value = a.changelog || "";
    $("u-force").checked = !!a.force;
  } catch { }
}

$("u-save").addEventListener("click", async () => {
  const versionName = $("u-name").value.trim();
  const versionCode = parseInt($("u-code").value, 10);
  const apkUrl = $("u-url").value.trim();
  if (!versionName || !(versionCode > 0)) return say("u-msg", "Add a version name and a version code.");
  if (!isHttps(apkUrl)) return say("u-msg", "The APK link must start with https://");
  try {
    await setDoc(doc(db, "config/app"), {
      versionName, versionCode, apkUrl,
      changelog: $("u-log").value.trim(),
      force: $("u-force").checked,
      updatedAt: serverTimestamp()
    }, { merge: true });
    say("u-msg", "Published. Users get it the next time they open the app.", true);
  } catch {
    say("u-msg", "Could not publish. Check your connection.");
  }
});

async function loadLinks() {
  try {
    const s = (await getDoc(doc(db, "config/site"))).data();
    $("l-dl").value = (s && s.downloadUrl) || "";
    $("l-site").value = (s && s.websiteUrl) || "";
  } catch { }
}

$("l-save").addEventListener("click", async () => {
  const downloadUrl = $("l-dl").value.trim();
  const websiteUrl = $("l-site").value.trim();
  if ((downloadUrl && !isHttps(downloadUrl)) || (websiteUrl && !isHttps(websiteUrl))) return say("l-msg", "Links must start with https://");
  try {
    await setDoc(doc(db, "config/site"), { downloadUrl, websiteUrl, updatedAt: serverTimestamp() }, { merge: true });
    say("l-msg", "Saved.", true);
  } catch {
    say("l-msg", "Could not save. Check your connection.");
  }
});
