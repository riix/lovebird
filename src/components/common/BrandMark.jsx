// 잉꼬 심볼(투명 배경). 옆에 BrandText(두 줄 앱 이름)와 함께 씁니다.
export default function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <img src="/brand/symbol.webp" alt="" width="132" height="96" decoding="async" />
    </span>
  );
}
