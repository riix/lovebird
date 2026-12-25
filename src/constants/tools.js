// 미니앱 묶음(DESIGN.md 3.19): 화면에 위에서부터 이 순서로 보여요.
export const toolGroups = [
  { key: 'extra', name: '추가 기능' },
  { key: 'tool', name: '도구' },
];

// 미니앱 목록. 새 미니앱은 묶음(group)을 정해 여기에 더해요. to가 없으면 '준비 중'.
export const tools = [
  { key: 'calculator', group: 'tool', icon: 'calculator', name: '계산기', to: '/tools/calculator' },
  { key: 'split', group: 'tool', icon: 'split', name: '회비 계산기', to: '/tools/split' },
  { key: 'ladder', group: 'tool', icon: 'ladder', name: '사다리타기', to: '/tools/ladder' },
  { key: 'gifts', group: 'extra', icon: 'envelope', name: '미니 경조사 장부', to: '/tools/gifts' },
];
