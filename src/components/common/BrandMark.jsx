// 앱 아이콘과 같은 잉꼬 심볼(초록 둥근 네모). 옆에 BrandText(두 줄 앱 이름)와 함께 씁니다.
export default function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <img src="/brand/symbol.webp" alt="" width="144" height="144" decoding="async" />
    </span>
  );
}
