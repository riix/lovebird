import { NEWS_GROUPS } from './newsLines.jsx';

// 뉴스티커에 문구가 나오는 순서(DESIGN.md 3.31): 앱을 열 때 한 번 섞고, 시트에서 문구나 줄 수를 바꾸면 다시 섞어요.
// 모든 문구를 섞어 두고 그달에 나오는 것만 그 순서로 돌려요. 그래서 한 바퀴 안에서는 겹치지 않아요. 저장하지 않아요.
const makeOrder = () => {
  const keys = NEWS_GROUPS.flatMap((group) => group.items.map((item) => item.key));
  for (let index = keys.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1));
    [keys[index], keys[other]] = [keys[other], keys[index]];
  }
  return keys;
};

// 다른 화면에 다녀와도 같은 순서가 이어지게 화면 밖에 둬요.
let order = makeOrder();
export const readNewsOrder = () => order;
export const shuffleNewsOrder = () => { order = makeOrder(); return order; };
export const sortNews = (lines, keys) => [...lines].sort((a, b) => keys.indexOf(a.key) - keys.indexOf(b.key));
