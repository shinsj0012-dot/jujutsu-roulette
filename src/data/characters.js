export const GROUPS = [
  { id: "clan", label: "3대 가문", detail: "고죠 · 젠인 · 카모" },
  { id: "cursed-spirit", label: "주령 가문", detail: "저주받은 존재들" },
  { id: "curse-user", label: "주저사 가문", detail: "주술사와 저주사" },
  { id: "sorcerer", label: "주술사", detail: "도쿄 · 교토 · 기타" },
];

export const SUBGROUPS = {
  clan: [
    { id: "gojo", label: "고죠 가문" },
    { id: "zenin", label: "젠인 가문" },
    { id: "kamo", label: "카모 가문" },
  ],
  sorcerer: [
    { id: "tokyo", label: "도쿄 주술고" },
    { id: "kyoto", label: "교토 주술고" },
    { id: "other", label: "기타 주술사" },
  ],
};

export const CHARACTERS = [
  { name: "고죠 사토루", technique: "무하한 주술", group: "clan", subgroup: "gojo" },
  { name: "옷코츠 유타", technique: "복사", group: "clan", subgroup: "gojo" },
  { name: "후시구로 메구미", technique: "십종영법술", group: "clan", subgroup: "zenin" },
  { name: "젠인 나오야", technique: "투사주법", group: "clan", subgroup: "zenin" },
  { name: "카모 노리토시", technique: "적혈조술", group: "clan", subgroup: "kamo" },
  { name: "쵸소", technique: "적혈조술", group: "clan", subgroup: "kamo" },

  { name: "마히토", technique: "무위전변", group: "cursed-spirit" },
  { name: "죠고", technique: "화염 계열 술식", group: "cursed-spirit" },
  { name: "하나미", technique: "식물 계열 술식", group: "cursed-spirit" },
  { name: "다곤", technique: "물 계열 술식", group: "cursed-spirit" },
  { name: "쿠로우루시", technique: "바퀴벌레 관련 술식", group: "cursed-spirit" },
  { name: "포창 할멈", technique: "술식 정보 확인 필요", group: "cursed-spirit" },

  { name: "게토 스구루", technique: "주령조술", group: "curse-user" },
  { name: "켄자쿠", technique: "육체 전이 술식", group: "curse-user" },
  { name: "료멘 스쿠나", technique: "어주자", group: "curse-user" },
  { name: "우라우메", technique: "얼음 술식", group: "curse-user" },
  { name: "카시모 하지메", technique: "환수호박", group: "curse-user" },
  { name: "우로 타카코", technique: "공간 조작", group: "curse-user" },
  { name: "이시고리 류", technique: "주력 방출", group: "curse-user" },
  { name: "요로즈", technique: "구축술식", group: "curse-user" },
  { name: "레지 스타", technique: "계약 재현", group: "curse-user" },
  { name: "하제노키 이오리", technique: "폭발 술식", group: "curse-user" },
  { name: "드루브 락다왈라", technique: "식신 술식", group: "curse-user" },

  { name: "이타도리 유지", technique: "주력 및 후천적으로 획득한 술식", group: "sorcerer", subgroup: "tokyo" },
  { name: "쿠기사키 노바라", technique: "추령주법", group: "sorcerer", subgroup: "tokyo" },
  { name: "이누마키 토게", technique: "주언", group: "sorcerer", subgroup: "tokyo" },
  { name: "판다", technique: "주해", group: "sorcerer", subgroup: "tokyo" },
  { name: "나나미 켄토", technique: "십획주법", group: "sorcerer", subgroup: "tokyo" },
  { name: "하카리 킨지", technique: "사행유애열차 관련 술식", group: "sorcerer", subgroup: "tokyo" },
  { name: "야가 마사미치", technique: "주해 제작", group: "sorcerer", subgroup: "tokyo" },
  { name: "이노 타쿠마", technique: "길상수 소환", group: "sorcerer", subgroup: "tokyo" },
  { name: "메이메이", technique: "흑조 조작", group: "sorcerer", subgroup: "tokyo" },
  { name: "츠쿠모 유키", technique: "성성여주", group: "sorcerer", subgroup: "tokyo" },
  { name: "토도 아오이", technique: "불의 유희", group: "sorcerer", subgroup: "kyoto" },
  { name: "히구루마 히로미", technique: "사멸회유 재판 술식", group: "sorcerer", subgroup: "other" },
  { name: "타카바 후미히코", technique: "코미디언", group: "sorcerer", subgroup: "other" },
  { name: "천사 / 하나 쿠루스", technique: "술식 소멸", group: "sorcerer", subgroup: "other" },
];

export const TOJI = {
  name: "후시구로 토우지",
  technique: "천여주박",
};

export function groupLabel(groupId) {
  return GROUPS.find((group) => group.id === groupId)?.label ?? groupId ?? "";
}

export function subgroupLabel(subgroupId) {
  return Object.values(SUBGROUPS)
    .flat()
    .find((subgroup) => subgroup.id === subgroupId)?.label ?? subgroupId ?? "";
}
