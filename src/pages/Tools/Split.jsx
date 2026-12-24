import { useEffect, useMemo, useRef, useState } from 'react';
import AppShell from '../../components/layout/AppShell.jsx';
import Icon from '../../components/layout/Icon.jsx';
import ToolHeader from './ToolHeader.jsx';
import Collapse from '../../components/tools/Collapse.jsx';
import AmountField from '../../components/common/AmountField.jsx';
import RollingNumber from '../../components/common/RollingNumber.jsx';
import { fadeReset } from '../../utils/motion.js';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import { formatAmountField } from '../../utils/currency.js';
import { evaluateAmount, getAmountError, MAX_AMOUNT } from '../../utils/amountExpression.js';
import copyText from '../../utils/copyText.js';
import { MAX_PEOPLE, MIN_PEOPLE, minTransfers, shareText, summarize } from '../../utils/split.js';
import { onRovingKeyDown, rovingTabIndex } from '../../utils/rovingFocus.js';

const STORAGE_KEY = 'inko.split';
const NAME_MAX = 8;
const PLACE_MAX = 10;
const US = ['me', 'partner']; // 우리 몫 = 나 + 상대방

const won = (value) => `${value.toLocaleString('ko-KR')}원`;

// 화면을 열기만 해도 저장돼서, 고친 적 없는 예전 기본값(2명)은 새 기본값(3명)으로 바꿔요.
// 예전 기본값은 seq가 2예요. 3명에서 한 명을 뺀 2명은 seq가 3이라 그대로 남아요.
const isOldDefault = ({ people, places, seq }, me, partner) => {
  const [place] = places;
  return seq === 2 && places.length === 1 && !place.name && !place.amount && !place.amountText && !place.excluded.length && place.payer === 'me'
    && JSON.stringify(people) === JSON.stringify(defaultSetup(me, partner).people.slice(0, 2));
};

const readSaved = (me, partner) => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!(saved?.people?.length >= MIN_PEOPLE && saved.places?.length)) return null;
    if (isOldDefault(saved, me, partner)) return null;
    // 금액 계산을 넣기 전에 저장한 내용에는 amountText가 없어요.
    return { ...saved, places: saved.places.map((place) => ({ ...place, amountText: place.amountText ?? formatAmountField(place.amount) })) };
  } catch { return null; }
};

// amountText: 금액 칸에 보이는 글자(식일 수 있음), amount: 계산한 금액(계산할 수 없으면 빈 글자)
const newPlace = (id, payer) => ({ id, name: '', amount: '', payer, excluded: [], amountText: '' });

const defaultSetup = (me, partner) => ({
  people: [{ id: 'me', name: me?.nickname || '나' }, partner ? { id: 'partner', name: partner.nickname || '상대방' } : { id: 'p1', name: '' }, { id: 'p2', name: '' }],
  places: [newPlace('s1', 'me')],
  seq: 3,
});

// 고를 수 있는 이름 칩(낸 사람은 하나만, 함께한 사람은 여럿)
const PeopleChips = ({ people, isOn, onPick, labelOf, kind, label }) => (
  <div className={`split-chips is-${kind}`} role={kind === 'payer' ? 'radiogroup' : 'group'} aria-label={label} onKeyDown={kind === 'payer' ? onRovingKeyDown : undefined}>
    {people.map((person) => (
      <button
        type="button"
        key={person.id}
        className={`split-chip${isOn(person.id) ? ' is-on' : ''}`}
        role={kind === 'payer' ? 'radio' : 'checkbox'}
        aria-checked={isOn(person.id)}
        tabIndex={kind === 'payer' ? rovingTabIndex(isOn(person.id)) : undefined}
        onClick={() => onPick(person.id)}
      >
        {kind === 'members' && <Icon name="check" size={14} strokeWidth={2.6} />}
        {labelOf(person.id)}
      </button>
    ))}
  </div>
);

const Split = ({ household, me, partner, onRecordAmount }) => {
  const [setup, setSetup] = useState(() => readSaved(me, partner) || defaultSetup(me, partner));
  const [copied, setCopied] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const copiedTimer = useRef(null);
  const bodyRef = useRef(null);
  // 처음 그린 뒤부터 새 줄은 펼치며 나타나요. 빼는 줄은 접힌 뒤에 목록에서 빠져요.
  const [ready, setReady] = useState(false);
  const [leaving, setLeaving] = useState([]);
  useEffect(() => { setReady(true); }, []);
  const { people, places } = setup;

  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(setup)); }, [setup]);
  useEffect(() => () => window.clearTimeout(copiedTimer.current), []);

  const labelOf = (id) => {
    const index = people.findIndex((person) => person.id === id);
    return people[index]?.name.trim() || `참여자${index + 1}`;
  };
  const placeName = (place, i) => place.name.trim() || `${i + 1}차`;

  // 참여자
  const addPerson = () => setSetup((current) => (current.people.length >= MAX_PEOPLE ? current : {
    ...current, people: [...current.people, { id: `p${current.seq}`, name: '' }], seq: current.seq + 1,
  }));
  const leave = (id) => setLeaving((current) => (current.includes(id) ? current : [...current, id]));
  const left = (id) => setLeaving((current) => current.filter((item) => item !== id));
  const leavingPeople = people.filter((person) => leaving.includes(person.id)).length;
  const leavingPlaces = places.filter((place) => leaving.includes(place.id)).length;
  const removePerson = (id) => setSetup((current) => {
    if (current.people.length <= MIN_PEOPLE) return current;
    const rest = current.people.filter((person) => person.id !== id);
    return {
      ...current,
      people: rest,
      places: current.places.map((place) => {
        const excluded = place.excluded.filter((item) => item !== id);
        // 함께한 사람이 아무도 안 남으면 모두 다시 넣어요.
        return { ...place, payer: place.payer === id ? rest[0].id : place.payer, excluded: rest.every((person) => excluded.includes(person.id)) ? [] : excluded };
      }),
    };
  });
  const renamePerson = (id, value) => setSetup((current) => ({ ...current, people: current.people.map((person) => (person.id === id ? { ...person, name: Array.from(value).slice(0, NAME_MAX).join('') } : person)) }));

  // 지출처
  const editPlace = (id, patch) => setSetup((current) => ({ ...current, places: current.places.map((place) => (place.id === id ? { ...place, ...patch } : place)) }));
  const addPlace = () => setSetup((current) => ({ ...current, places: [...current.places, newPlace(`s${current.seq}`, current.people[0].id)], seq: current.seq + 1 }));
  const removePlace = (id) => setSetup((current) => (current.places.length <= 1 ? current : { ...current, places: current.places.filter((place) => place.id !== id) }));
  const toggleMember = (place, id) => {
    const excluded = place.excluded.includes(id) ? place.excluded.filter((item) => item !== id) : [...place.excluded, id];
    if (people.every((person) => excluded.includes(person.id))) return; // 한 명은 남겨요
    editPlace(place.id, { excluded });
  };
  const setAmount = (place, amountText) => {
    const amount = evaluateAmount(amountText);
    editPlace(place.id, { amountText, amount: getAmountError(amount) ? '' : String(amount) });
  };

  // 결과
  const summary = useMemo(() => summarize(people, places), [people, places]);
  const transfers = useMemo(() => minTransfers(summary), [summary]);
  const total = places.reduce((acc, place) => acc + (Number(place.amount) || 0), 0);
  const ours = summary.filter((row) => US.includes(row.id));
  const ourShare = ours.reduce((acc, row) => acc + row.share, 0);
  const ourLabel = ours.length > 1 ? '우리 몫' : '내 몫';
  const canRecord = ourShare >= 1 && ourShare <= MAX_AMOUNT;
  const named = places.map((place) => place.name.trim()).filter(Boolean);
  const memo = `${named.length ? named.join('·') : '회비'} (회비 계산기)`.slice(0, 200);

  const copy = async () => {
    const text = shareText({ people, places, summary, transfers, nameOf: labelOf, placeName });
    await copyText(text);
    setCopied(true);
    window.clearTimeout(copiedTimer.current);
    copiedTimer.current = window.setTimeout(() => setCopied(false), 2000);
  };

  // 처음 상태와 같으면 초기화할 게 없어요(seq는 빼고 비교).
  const fresh = defaultSetup(me, partner);
  const isDirty = JSON.stringify([people, places.map(({ id, ...rest }) => rest)]) !== JSON.stringify([fresh.people, fresh.places.map(({ id, ...rest }) => rest)]);
  const reset = () => {
    fadeReset(bodyRef.current);
    setLeaving([]);
    localStorage.removeItem(STORAGE_KEY);
    setSetup(defaultSetup(me, partner));
    setConfirmReset(false);
    window.scrollTo({ top: 0 });
  };

  return (
    <AppShell household={household} me={me} partner={partner}>
      <div className="dashboard inner-page split-page">
        <ToolHeader title="회비 계산기" onReset={() => setConfirmReset(true)} canReset={isDirty} />

        <div className="split" ref={bodyRef}>
          <section className="split-section">
            <div className="split-section-head"><h2>함께한 사람</h2><span>{people.length}명</span></div>
            <ul className="split-people">
              {people.map((person, i) => (
                <Collapse as="li" key={person.id} appear={ready} leaving={leaving.includes(person.id)} onLeft={() => { removePerson(person.id); left(person.id); }}>
                  <input className="text-input" value={person.name} placeholder={`참여자${i + 1}`} aria-label={`참여자 ${i + 1} 이름`} onChange={(event) => renamePerson(person.id, event.target.value)} />
                  {US.includes(person.id) && <span className="split-us">우리</span>}
                  <button type="button" className="split-remove" onClick={() => leave(person.id)} disabled={people.length - leavingPeople <= MIN_PEOPLE || leaving.includes(person.id)} aria-label={`${labelOf(person.id)} 빼기`}><Icon name="close" size={16} strokeWidth={2.2} /></button>
                </Collapse>
              ))}
            </ul>
            {people.length < MAX_PEOPLE && <button type="button" className="split-add" onClick={addPerson}><Icon name="plus" size={16} strokeWidth={2.4} />한 명 더</button>}
          </section>

          <section className="split-section">
            <div className="split-section-head"><h2>쓴 곳</h2>{total > 0 && <span>총 {won(total)}</span>}</div>
            {places.map((place, i) => {
              const memberCount = people.filter((person) => !place.excluded.includes(person.id)).length;
              return (
                <Collapse className="split-place" key={place.id} appear={ready} leaving={leaving.includes(place.id)} onLeft={() => { removePlace(place.id); left(place.id); }}>
                  <div className="split-place-head">
                    <input className="text-input split-place-name" value={place.name} placeholder={`${i + 1}차`} aria-label={`${i + 1}번째 쓴 곳 이름`} onChange={(event) => editPlace(place.id, { name: Array.from(event.target.value).slice(0, PLACE_MAX).join('') })} />
                    {places.length - leavingPlaces > 1 && !leaving.includes(place.id) && <button type="button" className="split-remove" onClick={() => leave(place.id)} aria-label={`${placeName(place, i)} 지우기`}><Icon name="close" size={16} strokeWidth={2.2} /></button>}
                  </div>
                  <AmountField className="split-amount" id={`split-amount-${place.id}`} label="금액" inputLabel={`${placeName(place, i)} 금액`} value={place.amountText} onChange={(value) => setAmount(place, value)} />
                  <p className="split-label">낸 사람</p>
                  <PeopleChips kind="payer" label={`${placeName(place, i)} 낸 사람`} people={people} labelOf={labelOf} isOn={(id) => place.payer === id} onPick={(id) => editPlace(place.id, { payer: id })} />
                  <p className="split-label">함께한 사람 <span>{memberCount}명{place.amount ? ` · 1인 약 ${won(Math.round(Number(place.amount) / memberCount / 10) * 10)}` : ''}</span></p>
                  <PeopleChips kind="members" label={`${placeName(place, i)} 함께한 사람`} people={people} labelOf={labelOf} isOn={(id) => !place.excluded.includes(id)} onPick={(id) => toggleMember(place, id)} />
                </Collapse>
              );
            })}
            <button type="button" className="split-add" onClick={addPlace}><Icon name="plus" size={16} strokeWidth={2.4} />쓴 곳 추가</button>
          </section>

          {total > 0 && (
            <section className="split-section split-result">
              <div className="split-section-head"><h2>정산 결과</h2></div>
              <ul className="split-shares">
                {summary.map((row) => (
                  <li key={row.id}>
                    <div>
                      <b>{labelOf(row.id)}</b>
                      <small>{row.paid ? `낸 돈 ${won(row.paid)}` : '낸 돈 없음'}</small>
                    </div>
                    <div className="split-share-amount">
                      <b><RollingNumber key={row.share} text={row.share.toLocaleString('ko-KR')} />원</b>
                      <small className={row.balance > 0 ? 'is-get' : row.balance < 0 ? 'is-give' : ''}>{row.balance > 0 ? `받을 돈 ${won(row.balance)}` : row.balance < 0 ? `보낼 돈 ${won(-row.balance)}` : '정산 끝'}</small>
                    </div>
                  </li>
                ))}
              </ul>
              <p className="split-label">이렇게 보내면 돼요 <span>{transfers.length ? `${transfers.length}번` : ''}</span></p>
              {transfers.length ? (
                <ul className="split-transfers">
                  {transfers.map((item, i) => (
                    <li key={`${item.from}-${item.to}`} className="split-rise" style={{ animationDelay: `${i * 0.07}s` }}>
                      <b>{labelOf(item.from)}</b>
                      <Icon name="arrow" size={14} />
                      <b>{labelOf(item.to)}</b>
                      <span><RollingNumber key={item.amount} text={item.amount.toLocaleString('ko-KR')} />원</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="split-empty">따로 보낼 돈은 없어요</p>}
              <div className="split-actions">
                <button type="button" className="button-secondary" onClick={copy}><Icon name={copied ? 'check' : 'copy'} size={16} strokeWidth={2.2} />{copied ? '복사했어요' : '카톡 문구 복사'}</button>
                <button type="button" className="calc-record" disabled={!canRecord} onClick={() => onRecordAmount(ourShare, memo)}>
                  <Icon name="plus" size={18} strokeWidth={2.2} />
                  {`${ourLabel} ${won(ourShare)} 지출로 기록하기`}
                </button>
              </div>
            </section>
          )}
          <p className="split-note">입력한 내용은 이 기기에만 저장돼요. 1인 몫은 10원 단위로 맞추고, 남는 차이는 낸 사람 몫에 더해요.</p>
        </div>
      </div>
      {confirmReset && <ConfirmDialog title="초기화할까요?" message="입력한 사람과 쓴 곳이 모두 지워지고, 이 기기에 저장된 내용도 함께 지워져요." confirmLabel="초기화" onCancel={() => setConfirmReset(false)} onConfirm={reset} />}
    </AppShell>
  );
};

export default Split;
