// 이름 앞 사람 색 점. tone: 'me'(초록) | 'partner'(코랄) | 'both'(두 점을 살짝 겹쳐 한 쌍, '합쳐서'·'함께 쓴 돈', 12/23 사용자)
const PersonDots = ({ tone }) => (
  <span className="person-dots" aria-hidden="true">
    {tone !== 'partner' && <i />}
    {tone !== 'me' && <i className="is-partner" />}
  </span>
);

export default PersonDots;
