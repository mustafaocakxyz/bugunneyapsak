import { complete, dayKey, deeds, drawDeed, recitations, today } from "./daily.js";

export function dailyList({ visitJar }) {
  const $ = id => document.getElementById(id);
  const dialog = $("todayDialog");
  const storageKey = "cicek-koyu-today";
  let state;
  let storage = true;
  let atJar = false;
  const recitationInputs = new Map(recitations.map(({ id, name }) => {
    const label = document.createElement("label");
    const input = document.createElement("input");
    input.type = "checkbox";
    input.addEventListener("change", () => change(id, input.checked));
    label.append(input, document.createTextNode(name));
    $("recitationList").append(label);
    return [id, input];
  }));

  function read() {
    if (storage) {
      try {
        state = JSON.parse(localStorage.getItem(storageKey)) ?? state;
      } catch {
        storage = false;
      }
    }
    state = today(state, dayKey());
  }

  function save() {
    if (storage) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(state));
      } catch {
        storage = false;
      }
    }
    render();
  }

  function render() {
    const deed = deeds.find(paper => paper.id === state.deedId);
    const count = Number(state.deedDone) + [...recitationInputs.keys()].filter(id => state.read[id]).length;
    for (const [id, input] of recitationInputs) input.checked = state.read[id];
    $("todayPreview").textContent = deed?.text ?? "Fanustan bir kâğıt çek";
    $("todayCount").textContent = `${count}/${deed ? 3 : 2}`;
    $("deedDone").checked = state.deedDone;
    $("deedText").textContent = deed?.text ?? "";
    $("deedPicker").hidden = !!deed;
    $("drawDeed").hidden = !!deed;
    $("drawDeed").textContent = atJar ? "Bir kâğıt çek" : "Fanusa git";
    $("deedResult").hidden = !deed;
  }

  function refresh() {
    read();
    render();
  }

  function change(id, checked) {
    const day = state.day;
    read();
    // A resumed window may still show yesterday's checkboxes until it repaints.
    if (day === state.day) {
      state = complete(state, id, checked);
      save();
    } else {
      render();
    }
  }

  function open(fromJar = false) {
    atJar = fromJar;
    if (atJar) $("nightChecklist").before($("deedChecklist"));
    else $("deedChecklist").before($("nightChecklist"));
    $("todayTitle").textContent = atJar ? "Salih Ameller Fanusu" : "Bugünün listesi";
    $("dailyAnnouncement").textContent = "";
    refresh();
    if (!dialog.open) dialog.showModal();
  }

  $("todayClose").onclick = () => dialog.close();
  $("nightSettings").onclick = () => {
    dialog.close();
    $("appSettings").click();
  };
  $("deedDone").onchange = event => change("deed", event.target.checked);
  $("drawDeed").onclick = () => {
    if (!atJar) {
      dialog.close();
      visitJar();
      return;
    }
    read();
    if (state.deedId) return render();
    state = drawDeed(state);
    save();
    const text = $("deedText").textContent;
    $("dailyAnnouncement").textContent = `Bugünün iyiliği: ${text}`;
    $("deedResult").animate([
      { transform: "translateY(12px) rotate(-3deg)", opacity: .4 },
      { transform: "translateY(0)", opacity: 1 },
    ], { duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 280 });
    $("deedDone").focus();
  };
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
  window.addEventListener("pageshow", refresh);
  window.addEventListener("storage", event => { if (event.key === storageKey || event.key === null) refresh(); });
  setInterval(() => { if (!document.hidden && state?.day !== dayKey()) refresh(); }, 15000);
  refresh();
  return { dialog, open, refresh };
}
