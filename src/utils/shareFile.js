// 앱에서 만든 파일(엑셀·PDF·이미지)을 내보내는 공용 함수(DESIGN.md 3.19, 3.22, 3.29)

// 마우스를 쓰는 PC인지: PC는 공유 시트 없이 바로 내려받아요
export const isPc = () => Boolean(window.matchMedia?.('(hover: hover) and (pointer: fine)').matches);

// 휴대폰 공유 시트로 보낼 수 있는지(아이폰 '파일에 저장'·카톡·메일 등)
export const canShareFile = (file) => {
  try {
    return typeof navigator !== 'undefined' && !!navigator.canShare?.({ files: [file] });
  } catch {
    return false;
  }
};

export const downloadFile = (file) => {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};

// 공유 시트를 열어요. 그냥 닫으면 아무 일도 없고, 공유가 안 되면 내려받아요.
export const shareFile = async (file) => {
  try {
    await navigator.share({ files: [file], title: file.name });
  } catch (err) {
    if (err?.name !== 'AbortError') downloadFile(file);
  }
};
