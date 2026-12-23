// 해설 문장(utils/report.js getCommentary·getTrendCommentary의 [{ text, strong }] 조각). 금액만 굵게.
const Commentary = ({ parts, className = '' }) => (
  <p className={`report-commentary ${className}`.trim()}>
    {parts.map((part, index) => (part.strong ? <b key={index}>{part.text}</b> : <span key={index}>{part.text}</span>))}
  </p>
);

export default Commentary;
