// 글자로 된 숫자(예: '1,234.5', '-80')를 대시보드 총액 오도미터처럼 굴려 보여 줘요(DESIGN.md 3.19).
// 일의 자리부터 왼쪽으로 0.14초 간격, 자리마다 9에서 위로 굴러 자기 숫자까지. 숫자가 아닌 글자(쉼표·점·−)는 함께 나타나기만 해요.
// 바뀔 때마다 다시 굴리려면 부모가 key를 바꿔요. 다 굴러간 시간(초)은 rollDuration으로 구해요.
export const ROLL_STAGGER = 0.14;
export const ROLL_SECONDS = 1.1;
export const rollDuration = (text) => (Math.max(1, (String(text).match(/\d/g) || []).length) - 1) * ROLL_STAGGER + ROLL_SECONDS;

const RollingNumber = ({ text, className = '' }) => {
  const chars = Array.from(String(text));
  let place = 0;
  const cells = [];
  for (let i = chars.length - 1; i >= 0; i -= 1) {
    const char = chars[i];
    const delay = `${place * ROLL_STAGGER}s`;
    if (/\d/.test(char)) {
      cells.unshift(
        <span className="odometer-digit-window" key={i} style={{ animationDelay: delay }}>
          <span className="odometer-digit-strip" style={{ transform: `translateY(-${(Number(char) + 1) * 1.1}em)`, animationDelay: delay }}>
            {'90123456789'.split('').map((label, index) => <span key={index}>{label}</span>)}
          </span>
        </span>,
      );
      place += 1;
    } else {
      cells.unshift(<span className={`odometer-separator${char === ',' || char === '.' ? '' : ' is-wide'}`} key={i} style={{ animationDelay: delay }}>{char}</span>);
    }
  }
  return (
    <span className={`odometer rolling-number ${className}`}>
      <span className="sr-only">{text}</span>
      <span className="odometer-visual" aria-hidden="true">{cells}</span>
    </span>
  );
};

export default RollingNumber;
