// now = 그 날짜로 쓴다(신년 편지는 해가 바뀐 뒤에 사도 2027년 이야기가 나오게). 없으면 결제한 날.
// 파는 편지. kind = src/quick.js letter()의 종류. 이름·가격은 여기서만 바꾼다(화면은 /api/config로 받아 쓴다).
export const ITEMS = [
  { id: "year",  kind: "new",   now: "2026-12-31T12:00:00+09:00", name: "2027 신년 편지",   price: 800, icon: "menu_newyear",   desc: "열두 달 흐름과 달마다 할 일, 참을 일" },
  { id: "love",  kind: "c5",    name: "연애운 편지",      price: 800, icon: "topic_love",     desc: "끌리는 사람, 반복되는 패턴, 인연이 들어오는 때" },
  { id: "marry", kind: "c6",    name: "결혼운 편지",      price: 800, icon: "topic_marriage", desc: "배우자 자리와 진지해지는 해" },
  { id: "self",  kind: "c1",    name: "내 사주 원국 편지", price: 800, icon: "topic_me",       desc: "타고난 성격과 강점, 나만의 별" },
  { id: "money", kind: "money", name: "돈 편지",          price: 800, icon: "topic_money",    desc: "돈이 들어오는 길과 새는 구멍" },
];
export const itemOf = (id) => ITEMS.find((x) => x.id === id) || null;
