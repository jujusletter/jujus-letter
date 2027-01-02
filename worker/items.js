// now = 그 날짜로 쓴다(신년 편지는 해가 바뀐 뒤에 사도 2027년 이야기가 나오게). 없으면 결제한 날.
// 파는 편지. kind = src/quick.js letter()의 종류. 이름·가격은 여기서만 바꾼다(화면은 /api/config로 받아 쓴다).
export const ITEMS = [
  { id: "year",  kind: "new",   now: "2026-12-31T12:00:00+09:00", name: "2027 신년 편지",   price: 800, icon: "menu_newyear",   desc: "열두 달을 한 달씩, 돈·연애·일·사람까지 7,000자 넘게" },
  { id: "love",  kind: "c5",    name: "연애운 편지",      price: 800, icon: "topic_love",     desc: "지나간 세 해, 자꾸 만나는 사람, 인연이 오는 해와 달까지 7,000자 넘게" },
  { id: "marry", kind: "c6",    name: "결혼운 편지",      price: 800, icon: "topic_marriage", desc: "배우자 모습, 결혼 뒤의 생활, 진지해지는 해까지 7,000자 넘게" },
  { id: "self",  kind: "c1",    name: "내 사주 원국 편지", price: 800, icon: "topic_me",       desc: "성격부터 일, 건강, 가족, 10년씩 보는 인생, 앞으로 중요한 해와 고칠 것 셋까지 1만 자 넘게" },
  { id: "money", kind: "money", name: "돈 편지",          price: 800, icon: "topic_money",    desc: "돈이 들어오는 길, 새는 구멍, 열두 달 돈 달력까지 7,000자 넘게" },
];
export const itemOf = (id) => ITEMS.find((x) => x.id === id) || null;
