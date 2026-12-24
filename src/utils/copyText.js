// 글자를 클립보드에 복사하고 성공했는지 돌려줘요. 누르거나 손을 뗀 바로 그 순간에 불러야 해요(아이폰은 나중에 부르면 막아요).
const copyText = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const copied = document.execCommand('copy');
    area.remove();
    return copied;
  }
};

export default copyText;
