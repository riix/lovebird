import { useMemo, useRef, useState } from 'react';
import BottomSheet from '../common/BottomSheet.jsx';
import SortTabs from '../common/SortTabs.jsx';
import Icon from '../layout/Icon.jsx';
import { categories, getCategory } from '../../constants/categories.js';
import { formatCurrency } from '../../utils/currency.js';
import { formatDay, getCurrentMonth, lastDayOf } from '../../utils/month.js';
import { friendlyMessage } from '../../utils/errors.js';
import { IMPORT_BATCH_SIZE, IMPORT_MAX_FILE_BYTES, markDuplicates, parseImportRows } from '../../utils/expenseImport.js';
import { importExpenses } from '../../services/expense.js';

const SHOW_LIMIT = 100; // 미리보기 목록은 앞 100줄만 그려요(건수·합계는 전부 셈)

const readFirstSheet = async (file) => {
  // 엑셀 읽기 코드는 파일을 고를 때만 받아요.
  const { default: readExcelFile } = await import('read-excel-file/browser');
  const sheets = await readExcelFile(file);
  return sheets?.[0]?.data || [];
};

const PreviewRow = ({ item }) => {
  const category = getCategory(item.category);
  return (
    <li className={`import-row${item.problem ? ' is-problem' : ''}${item.duplicate ? ' is-duplicate' : ''}`}>
      <span className="import-row-main">
        <b>{item.memo || category.label}</b>
        <span>
          {item.problem ? `${item.line}줄 · ${item.problem}` : `${item.date.slice(0, 4)}. ${formatDay(item.date)} · ${category.label}`}
        </span>
      </span>
      {!item.problem && <b className="import-row-amount">{formatCurrency(item.amount)}<small>원</small></b>}
    </li>
  );
};

// 파일에서 기록 가져오기(DESIGN.md 3.23): 파일 고르기 → 미리보기(건수·중복·오류·카테고리 맞추기) → 가져오기.
// 파일은 기기 안에서만 읽어요. '가져오기'를 눌러야 저장돼요.
const ImportSheet = ({ householdId, existingExpenses, onImported, onClose }) => {
  const inputRef = useRef(null);
  const closeRef = useRef(null);
  const [fileName, setFileName] = useState('');
  const [reading, setReading] = useState(false);
  const [error, setError] = useState('');
  const [parsed, setParsed] = useState(null); // { items, unknownCategories }
  const [mapping, setMapping] = useState({}); // 모르는 카테고리 이름 → 카테고리 키
  const [includeDuplicates, setIncludeDuplicates] = useState(false);
  const [tab, setTab] = useState('new');
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState(0);

  const items = useMemo(() => {
    if (!parsed) return [];
    const mapped = parsed.items.map((item) => (item.sourceCategory ? { ...item, category: mapping[item.sourceCategory] || 'other' } : item));
    return markDuplicates(mapped, existingExpenses);
  }, [parsed, mapping, existingExpenses]);

  const groups = useMemo(() => ({
    new: items.filter((item) => !item.problem && !item.duplicate),
    duplicate: items.filter((item) => item.duplicate),
    problem: items.filter((item) => item.problem),
  }), [items]);
  const toImport = includeDuplicates ? [...groups.new, ...groups.duplicate] : groups.new;
  const total = toImport.reduce((sum, item) => sum + item.amount, 0);

  const pickFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = ''; // 같은 파일을 다시 골라도 읽히게
    if (!file) return;
    setError('');
    setParsed(null);
    setFileName(file.name);
    if (!/\.xlsx$/i.test(file.name)) { setError('엑셀(.xlsx) 파일만 가져올 수 있어요.'); return; }
    if (file.size > IMPORT_MAX_FILE_BYTES) { setError('파일이 너무 커요. 5MB까지 가져올 수 있어요.'); return; }
    setReading(true);
    try {
      const rows = await readFirstSheet(file);
      const result = parseImportRows(rows, { maxDate: lastDayOf(getCurrentMonth()) });
      if (result.error) { setError(result.error); return; }
      setParsed(result);
      setMapping({});
      setIncludeDuplicates(false);
      setTab('new');
    } catch {
      setError('파일을 읽지 못했어요. 엑셀에서 .xlsx로 다시 저장해 올려 주세요.');
    } finally {
      setReading(false);
    }
  };

  const startImport = async () => {
    if (importing || !toImport.length) return; // 가져오는 중에는 다시 누를 수 없어요
    setImporting(true);
    setError('');
    setProgress(0);
    try {
      const count = await importExpenses(householdId, toImport, { batchSize: IMPORT_BATCH_SIZE, onProgress: setProgress });
      onImported?.(count);
      closeRef.current?.();
    } catch (err) {
      const message = friendlyMessage(err?.message);
      setError(err?.imported ? `${formatCurrency(err.imported)}건까지 가져왔어요. ${message}` : message);
      if (err?.imported) onImported?.(err.imported, { partial: true });
      setImporting(false);
    }
  };

  const listed = groups[tab];
  const tabs = [
    { value: 'new', label: `새 기록 ${formatCurrency(groups.new.length)}` },
    { value: 'duplicate', label: `이미 있음 ${formatCurrency(groups.duplicate.length)}` },
    { value: 'problem', label: `오류 ${formatCurrency(groups.problem.length)}` },
  ];

  return (
    <BottomSheet className="import-sheet" labelledBy="import-sheet-title" dismissible={!importing} closeRef={closeRef} onClose={onClose}>
      {(close) => (
        <>
          <div className="sheet-heading">
            <h2 id="import-sheet-title">파일에서 기록 가져오기</h2>
            {!importing && <button type="button" className="sheet-close" onClick={() => close()} aria-label="닫기"><Icon name="close" size={18} strokeWidth={2.2} /></button>}
          </div>
          <div className="month-sheet-body">
            <input ref={inputRef} type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden onChange={pickFile} />
            <button type="button" className="import-file" onClick={() => inputRef.current?.click()} disabled={reading || importing}>
              <span>
                <b>{fileName || '파일 고르기'}</b>
                <small>{reading ? '읽는 중…' : fileName ? '다른 파일 고르기' : '잉꼬에서 내보낸 .xlsx 파일'}</small>
              </span>
              <Icon name="chevronRight" size={16} strokeWidth={2.2} />
            </button>

            {error && <p className="import-error" role="alert">{error}</p>}

            {parsed && (
              <>
                <div className="fixed-sheet-total import-total">
                  <span>가져올 기록 · {formatCurrency(toImport.length)}건</span>
                  <b>{formatCurrency(total)}<small>원</small></b>
                </div>
                <p className="import-note">모두 내 기록으로 들어가요.</p>

                {groups.duplicate.length > 0 && (
                  <div className="repeat-field import-option">
                    <label className="repeat-toggle" htmlFor="import-duplicates">
                      <span>이미 있는 기록 {formatCurrency(groups.duplicate.length)}건도 가져오기</span>
                      <input id="import-duplicates" type="checkbox" role="switch" checked={includeDuplicates} disabled={importing} onChange={(event) => setIncludeDuplicates(event.target.checked)} />
                      <i aria-hidden="true" />
                    </label>
                  </div>
                )}

                {parsed.unknownCategories.length > 0 && (
                  <section className="import-categories">
                    <h3>카테고리 맞추기</h3>
                    {parsed.unknownCategories.map(({ name, count }) => (
                      <label key={name} className="import-category">
                        <span>{name} <small>{formatCurrency(count)}건</small></span>
                        <select className="text-input" value={mapping[name] || 'other'} disabled={importing} onChange={(event) => setMapping((current) => ({ ...current, [name]: event.target.value }))}>
                          {categories.map((category) => <option key={category.id} value={category.id}>{category.label}</option>)}
                        </select>
                      </label>
                    ))}
                  </section>
                )}

                <div className="import-tabs"><SortTabs options={tabs} value={tab} onChange={setTab} label="미리보기" /></div>
                {listed.length ? (
                  <ul className="import-list">
                    {listed.slice(0, SHOW_LIMIT).map((item) => <PreviewRow key={item.line} item={item} />)}
                  </ul>
                ) : <p className="import-empty">없어요.</p>}
                {listed.length > SHOW_LIMIT && <p className="import-empty">외 {formatCurrency(listed.length - SHOW_LIMIT)}건</p>}
              </>
            )}
          </div>
          {parsed && (
            <div className="import-actions">
              <button type="button" className="button-primary" onClick={startImport} disabled={importing || !toImport.length}>
                {importing ? `가져오는 중… ${formatCurrency(progress)} / ${formatCurrency(toImport.length)}` : `${formatCurrency(toImport.length)}건 가져오기`}
              </button>
            </div>
          )}
        </>
      )}
    </BottomSheet>
  );
};

export default ImportSheet;
