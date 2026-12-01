import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore, collection, doc, getDoc, setDoc, addDoc, updateDoc, deleteDoc,
  query, where, orderBy, limit, getDocs, getCountFromServer, Timestamp, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const flash = (id, msg) => { $(id).textContent = msg; setTimeout(() => ($(id).textContent = ""), 3000); };
const fmtDate = (t) => t?.toDate ? t.toDate().toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "-";

onAuthStateChanged(auth, (user) => {
  $("login").hidden = !!user;
  $("app").hidden = !user;
  if (user) start();
  else stop();
});

async function doLogin() {
  $("lerr").textContent = "";
  try {
    await signInWithEmailAndPassword(auth, $("em").value.trim(), $("pw").value);
  } catch (e) {
    $("lerr").textContent = "Wrong email or password.";
  }
}
$("go").onclick = doLogin;
$("pw").onkeydown = (e) => e.key === "Enter" && doLogin();
$("out").onclick = () => signOut(auth);

document.querySelectorAll(".nav").forEach(b => b.onclick = () => {
  document.querySelectorAll(".nav").forEach(x => x.classList.toggle("on", x === b));
  document.querySelectorAll(".panel").forEach(p => p.classList.toggle("on", p.id === "p-" + b.dataset.p));
});

let timer;
function start() {
  refreshStats(); loadAnnouncements(); loadUpdate(); loadLinks(); loadUsers();
  timer = setInterval(() => { refreshStats(); loadUsers(); }, 30000);
}
function stop() { clearInterval(timer); }

const count = async (q) => (await getCountFromServer(q)).data().count;

async function refreshStats() {
  const users = collection(db, "users");
  const midnight = new Date(); midnight.setHours(0, 0, 0, 0);
  const today = Timestamp.fromDate(midnight);
  const now = Timestamp.fromMillis(Date.now() - 6 * 60 * 1000);
  try {
    const [total, newToday, activeToday, activeNow] = await Promise.all([
      count(users),
      count(query(users, where("createdAt", ">=", today))),
      count(query(users, where("lastActive", ">=", today))),
      count(query(users, where("lastActive", ">=", now)))
    ]);
    $("s-total").textContent = total;
    $("s-new").textContent = newToday;
    $("s-today").textContent = activeToday;
    $("s-now").textContent = activeNow;
  } catch (e) { console.error(e); }
}

async function loadUsers() {
  try {
    const snap = await getDocs(query(collection(db, "users"), orderBy("createdAt", "desc"), limit(25)));
    $("u-list").innerHTML = snap.docs.map(d => {
      const u = d.data();
      return `<tr><td>${esc(u.name) || "-"}</td><td>${esc(u.email)}</td><td class="m">${fmtDate(u.createdAt)}</td><td class="m">${fmtDate(u.lastActive)}</td></tr>`;
    }).join("") || `<tr><td colspan="4" class="hint">No users yet.</td></tr>`;
  } catch (e) { console.error(e); }
}

$("n-send").onclick = async () => {
  const title = $("n-title").value.trim(), body = $("n-body").value.trim();
  if (!title || !body) return flash("n-ok", "Add a title and message.");
  await addDoc(collection(db, "announcements"), {
    title, body,
    buttonLabel: $("n-bl").value.trim(),
    buttonUrl: $("n-bu").value.trim(),
    active: true,
    createdAt: serverTimestamp()
  });
  ["n-title", "n-body", "n-bl", "n-bu"].forEach(i => ($(i).value = ""));
  flash("n-ok", "Sent.");
  loadAnnouncements();
};

async function loadAnnouncements() {
  const snap = await getDocs(query(collection(db, "announcements"), orderBy("createdAt", "desc"), limit(10)));
  $("n-list").innerHTML = snap.docs.map(d => {
    const a = d.data();
    return `<tr>
      <td><strong>${esc(a.title)}</strong><br><span class="hint">${esc(a.body)}</span></td>
      <td class="m">${fmtDate(a.createdAt)}</td>
      <td><span class="pill ${a.active ? "live" : ""}">${a.active ? "live" : "off"}</span></td>
      <td style="white-space:nowrap">
        <button class="btn sm line" data-t="${d.id}" data-on="${a.active}">${a.active ? "Turn off" : "Turn on"}</button>
        <button class="btn sm red" data-x="${d.id}">Delete</button></td></tr>`;
  }).join("") || `<tr><td class="hint">Nothing sent yet.</td></tr>`;
}
$("n-list").onclick = async (e) => {
  const t = e.target.closest("button"); if (!t) return;
  if (t.dataset.t) await updateDoc(doc(db, "announcements", t.dataset.t), { active: t.dataset.on !== "true" });
  if (t.dataset.x && confirm("Delete this announcement?")) await deleteDoc(doc(db, "announcements", t.dataset.x));
  loadAnnouncements();
};

async function loadUpdate() {
  const a = (await getDoc(doc(db, "config/app"))).data();
  if (!a) return;
  $("u-name").value = a.versionName || "";
  $("u-code").value = a.versionCode || "";
  $("u-url").value = a.apkUrl || "";
  $("u-log").value = a.changelog || "";
  $("u-force").checked = !!a.force;
}
$("u-save").onclick = async () => {
  const code = parseInt($("u-code").value, 10), url = $("u-url").value.trim(), name = $("u-name").value.trim();
  if (!name || !code || !url.startsWith("https://")) return flash("u-ok", "Need name, code and an https link.");
  await setDoc(doc(db, "config/app"), {
    versionName: name, versionCode: code, apkUrl: url,
    changelog: $("u-log").value.trim(), force: $("u-force").checked,
    updatedAt: serverTimestamp()
  }, { merge: true });
  flash("u-ok", "Published. Users get it on next app open.");
};

async function loadLinks() {
  const s = (await getDoc(doc(db, "config/site"))).data();
  $("l-dl").value = s?.downloadUrl || "";
}
$("l-save").onclick = async () => {
  const url = $("l-dl").value.trim();
  if (url && !url.startsWith("https://")) return flash("l-ok", "Link must start with https://");
  await setDoc(doc(db, "config/site"), { downloadUrl: url, updatedAt: serverTimestamp() }, { merge: true });
  flash("l-ok", "Saved.");
};
