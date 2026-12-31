export const deeds = [
  { id: "sadaka", text: "Bugün bir sadaka ver." },
  { id: "akraba", text: "Bugün bir akrabanı ara ve ona güzel şeyler söyle." },
  { id: "gulumse", text: "Tanımadığın birine gülümse." },
  { id: "el-op", text: "Bugün eşinin elini öp." },
  { id: "tesekkur", text: "Emeği geçen birine içten bir teşekkür et." },
  { id: "kolaylik", text: "Birinin işini kolaylaştıracak küçük bir yardım yap." },
  { id: "dua", text: "Bir sevdiğin için ona haber vermeden dua et." },
  { id: "gonul", text: "Bir süredir konuşmadığın birine hâlini hatırını soran bir mesaj gönder." },
  { id: "paylas", text: "Sevdiğin bir yiyeceği birisiyle paylaş." },
  { id: "selam", text: "Bugün karşılaştığın birine önce sen selam ver." },
  { id: "komsu", text: "Bir komşuna yapabileceğin küçük bir iyilik düşün ve yap." },
  { id: "tatli-soz", text: "Evdekilerden birine onda sevdiğin bir özelliği söyle." },
];

export const nightZone = "Europe/Istanbul";
export const nightTime = "20:45";
export const recitations = [
  { id: "amenerrasulu", name: "Amenerrasûlü" },
  { id: "mulk", name: "Mülk Suresi" },
];
const calendar = new Intl.DateTimeFormat("en-CA", {
  timeZone: nightZone, year: "numeric", month: "2-digit", day: "2-digit",
});

export function dayKey(date = new Date()) {
  const parts = Object.fromEntries(calendar.formatToParts(date).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function today(saved, day) {
  const previous = deeds.find(deed => deed.id === saved?.deedId)?.id ?? null;
  const sameDay = saved?.day === day;
  return {
    day,
    previousDeedId: previous ?? saved?.previousDeedId ?? null,
    deedId: sameDay ? previous : null,
    deedDone: sameDay && !!previous && saved.deedDone === true,
    read: Object.fromEntries(recitations.map(({ id }) => [id, sameDay && saved.read?.[id] === true])),
  };
}

export function drawDeed(state, random = Math.random) {
  if (state.deedId) return state;
  const papers = deeds.filter(deed => deed.id !== state.previousDeedId);
  return { ...state, deedId: papers[Math.floor(random() * papers.length)].id };
}

export function complete(state, id, checked) {
  if (id === "deed" && state.deedId) return { ...state, deedDone: checked };
  if (recitations.some(item => item.id === id)) return { ...state, read: { ...state.read, [id]: checked } };
  return state;
}
