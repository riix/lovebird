# PDF 내보내기(DESIGN.md 3.29)용 글꼴 만들기. 글꼴이나 담을 글자를 바꿀 때만 다시 돌려요.
#   pip install fonttools brotli && npm ci && python3 scripts/make-pdf-fonts.py
#
# PDF에 글꼴을 심으려면 TTF가 필요한데 pretendard 패키지의 TTF는 한 벌이 2.7MB라,
# 웹용 subset(자주 쓰는 한글·영문·기호 3,700여 자)과 같은 글자만 남기고 숫자는 고정 폭으로 바꿔요.
# Pretendard 이름은 OFL의 예약 이름이라 고친 글꼴은 InkoPdf라는 이름을 써요.
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'node_modules/pretendard/dist'
OUT = ROOT / 'src/assets/pdf'
KEPT_NAMES = [0, 1, 2, 3, 4, 5, 6, 13, 14]


def tabular_digits(font):
    """tnum 기능이 바꿔 주는 글리프를 숫자 글자에 바로 이어요."""
    gsub = font['GSUB'].table
    lookups = {i for record in gsub.FeatureList.FeatureRecord if record.FeatureTag == 'tnum' for i in record.Feature.LookupListIndex}
    swaps = {}
    for index in lookups:
        for table in gsub.LookupList.Lookup[index].SubTable:
            swaps.update(getattr(getattr(table, 'ExtSubTable', table), 'mapping', {}))
    for table in font['cmap'].tables:
        if table.isUnicode():
            for code in range(ord('0'), ord('9') + 1):
                if code in table.cmap:
                    table.cmap[code] = swaps.get(table.cmap[code], table.cmap[code])


OUT.mkdir(parents=True, exist_ok=True)
for weight in ('Regular', 'SemiBold'):
    codes = set(TTFont(SOURCE / f'web/static/woff2-subset/Pretendard-{weight}.subset.woff2').getBestCmap())
    font = TTFont(SOURCE / f'public/static/alternative/Pretendard-{weight}.ttf')
    tabular_digits(font)
    options = subset.Options(layout_features=[], hinting=False, notdef_outline=True, name_IDs=KEPT_NAMES)
    options.drop_tables += ['GSUB', 'GPOS', 'GDEF']
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=codes)
    subsetter.subset(font)
    renamed = {1: 'InkoPdf', 3: f'InkoPdf-{weight}', 4: f'InkoPdf {weight}', 6: f'InkoPdf-{weight}'}
    for record in font['name'].names:
        if record.nameID in renamed:
            record.string = renamed[record.nameID]
    target = OUT / f'InkoPdf-{weight}.ttf'
    font.save(target)
    print(target.name, target.stat().st_size, [font['hmtx'][font.getBestCmap()[ord(d)]][0] for d in '0123456789'])
