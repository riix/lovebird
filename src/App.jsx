import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Navigate, Routes, Route } from 'react-router-dom';
import Dashboard from './pages/Dashboard/Dashboard.jsx';

// 첫 화면(대시보드) 밖의 화면은 따로 받아요. 첫 화면이 뜬 뒤 쉬는 틈에 미리 받아 두어 이동할 때 기다리지 않아요.
const pageLoaders = {
  expenses: () => import('./pages/Expenses/Expenses.jsx'),
  settings: () => import('./pages/Settings/Settings.jsx'),
  tools: () => import('./pages/Tools/Tools.jsx'),
  calculator: () => import('./pages/Tools/Calculator.jsx'),
  ladder: () => import('./pages/Tools/Ladder.jsx'),
  split: () => import('./pages/Tools/Split.jsx'),
  gifts: () => import('./pages/Tools/Gifts.jsx'),
};
// 새로 배포되면 예전 화면 코드 파일이 사라져 열어 둔 앱에서 받기가 실패할 수 있어요. 그럴 땐 한 번만 새로고침해요.
const RELOAD_KEY = 'inko.chunkReload';
const lazyPage = (load) => lazy(() => load().then((module) => {
  try { window.sessionStorage.removeItem(RELOAD_KEY); } catch { /* 무시 */ }
  return module;
}).catch((error) => {
  let reloaded = false;
  try { reloaded = window.sessionStorage.getItem(RELOAD_KEY) === '1'; window.sessionStorage.setItem(RELOAD_KEY, '1'); } catch { /* 무시 */ }
  if (!reloaded) { window.location.reload(); return new Promise(() => {}); }
  throw error;
}));
const Expenses = lazyPage(pageLoaders.expenses);
const Settings = lazyPage(pageLoaders.settings);
const Tools = lazyPage(pageLoaders.tools);
const Calculator = lazyPage(pageLoaders.calculator);
const Ladder = lazyPage(pageLoaders.ladder);
const Split = lazyPage(pageLoaders.split);
const Gifts = lazyPage(pageLoaders.gifts);
const prefetchPages = () => Object.values(pageLoaders).forEach((load) => load().catch(() => {}));
import Auth from './pages/Auth/Auth.jsx';
import HouseholdSetup from './pages/Onboarding/HouseholdSetup.jsx';
import LoadError from './pages/Onboarding/LoadError.jsx';
import PageErrorBoundary from './components/common/PageErrorBoundary.jsx';
import ExpenseDialog from './components/expense/ExpenseDialog.jsx';
import Toast from './components/common/Toast.jsx';
import TooltipLayer from './components/common/TooltipLayer.jsx';
import useToasts from './hooks/useToasts.js';
import { isSupabaseConfigured } from './lib/supabase.js';
import { deleteMyAccount, getSession, onAuthStateChange, signOut } from './services/auth.js';
import { getMyHouseholdContext, listUnseenDepartures, markDeparturesSeen } from './services/household.js';
import NoticeDialog from './components/common/NoticeDialog.jsx';
import {
  createExpense,
  deleteExpense as removeExpense,
  fetchExpenseRows,
  listExpenses,
  listRecurringRules,
  runDueRecurring,
  startRecurring,
  stopRecurring,
  updateRecurring,
  subscribeToHouseholdChanges,
  toExpenses,
  updateExpense,
} from './services/expense.js';
import { listBudgets, setMyBudget, subscribeToBudgetChanges } from './services/budget.js';
import { listAnniversaries, createAnniversary, updateAnniversary, deleteAnniversary } from './services/anniversary.js';
import { readShowHolidays, writeShowHolidays } from './utils/anniversary.js';
import BrandMark from './components/common/BrandMark.jsx';
import BrandText from './components/common/BrandText.jsx';
import ScrollToTop from './components/common/ScrollToTop.jsx';
import Splash from './components/common/Splash.jsx';
import { getCategory } from './constants/categories.js';
import { GIFT_CATEGORY } from './constants/subcategories.js';
import { getPlannedExpenses } from './utils/recurring.js';
import { getVisitCounts } from './utils/expenseStats.js';
import { getCurrentMonth, getNextMonth, localToday } from './utils/month.js';
import { formatWon } from './utils/currency.js';
import { friendlyMessage } from './utils/errors.js';

const App = () => {
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [householdContext, setHouseholdContext] = useState(null);
  const [contextError, setContextError] = useState('');
  const [expenseRows, setExpenses] = useState([]);
  // 방금 기록한 지출: 목록이 그 자리로 스크롤하고 잠깐 빛나게(ExpenseDayList highlightId). 3초 뒤 잊어요.
  const [freshExpenseId, setFreshExpenseId] = useState(null);
  const freshTimer = useRef(0);
  const highlightExpense = (id) => {
    window.clearTimeout(freshTimer.current);
    setFreshExpenseId(id);
    freshTimer.current = window.setTimeout(() => setFreshExpenseId(null), 3000);
  };
  const [recurringRules, setRecurringRules] = useState([]);
  const [anniversaries, setAnniversaries] = useState([]);
  // 지출 예산(DESIGN.md 3.25)
  const [budgets, setBudgets] = useState([]);
  const [showHolidays, setShowHolidaysState] = useState(readShowHolidays);
  const setShowHolidays = useCallback((value) => { writeShowHolidays(value); setShowHolidaysState(value); }, []);
  const [dialogExpense, setDialogExpense] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogDate, setDialogDate] = useState(null);
  const { toasts, notify, dismissToast } = useToasts();
  const [splashVisible, setSplashVisible] = useState(true);
  // 상대방이 탈퇴했다는 알림(아직 안 본 것). 한 번 보면 서버에 '봤어요'를 남겨요.
  const [departures, setDepartures] = useState([]);

  // 로그인해서 가계부가 열리면, 쉬는 틈에 다른 화면 코드를 미리 받아 둬요.
  useEffect(() => {
    if (!householdContext?.household) return undefined;
    const idle = window.requestIdleCallback || ((fn) => window.setTimeout(fn, 1500));
    const cancel = window.cancelIdleCallback || window.clearTimeout;
    const id = idle(prefetchPages);
    return () => cancel(id);
  }, [householdContext?.household?.id]);

  useEffect(() => {
    let mounted = true;
    if (!isSupabaseConfigured) {
      setAuthLoading(false);
      return undefined;
    }

    getSession()
      .then((initialSession) => {
        if (mounted) setSession(initialSession);
      })
      .catch((err) => {
        if (mounted) notify(friendlyMessage(err.message));
      })
      .finally(() => {
        if (mounted) setAuthLoading(false);
      });

    const unsubscribe = onAuthStateChange((_event, nextSession) => {
      if (mounted) setSession(nextSession);
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [notify]);

  const userId = session?.user?.id || null;
  // 스플래시: 로그인 확인 → (로그인했으면) 가계부 불러오기가 끝날 때까지.
  // contextLoading만 보면 두 단계 사이에 잠깐 false가 되므로 결과(householdContext)로 판단해요.
  const booting = authLoading || Boolean(userId && !householdContext && !contextError);
  // 스플래시 동안 문서 바탕과 휴대폰 위쪽 막대를 초록으로(index.html은 처음부터 초록). 끝나면 앱 바탕색으로 돌려요.
  const showsSplash = isSupabaseConfigured && (booting || splashVisible);
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('is-splash', showsSplash);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(root).getPropertyValue(showsSplash ? '--color-primary' : '--color-bg').trim());
  }, [showsSplash]);
  const handleSplashFinished = useCallback(() => setSplashVisible(false), []);

  useEffect(() => {
    if (booting) setSplashVisible(true);
  }, [booting]);

  const loadWorkspace = useCallback(async () => {
    if (!userId) {
      setHouseholdContext(null);
      setExpenses([]);
      setContextError('');
      return;
    }
    setContextError('');
    try {
      // 가계부를 찾자마자 지출·고정 지출·기념일도 함께 받기 시작해요(가족 정보와 동시에, 서버 왕복을 줄여요).
      // 밀린 고정 지출을 먼저 따라잡아요(매일 작업이 빠졌을 때 대비). 실패해도 화면은 열어요.
      let dataPromise = null;
      const nextContext = await getMyHouseholdContext(userId, {
        onHousehold: (id) => {
          // 기념일은 고정 지출 따라잡기와 상관없어 바로 받아요.
          dataPromise = Promise.all([
            runDueRecurring(id).catch(() => 0).then(() => Promise.all([
              fetchExpenseRows(id),
              listRecurringRules(id).catch(() => []),
            ])),
            listAnniversaries(id).catch(() => []),
            // 지출 예산은 못 받아도 앱은 열려요.
            listBudgets(id).catch(() => []),
          ]).then(([[rows, rules], days, budgetRows]) => [rows, rules, days, budgetRows]);
          // 가족 정보가 먼저 실패해도 '처리 안 된 거절' 경고가 나지 않게 해 둬요(아래에서 다시 기다려요).
          dataPromise.catch(() => {});
        },
      });
      // Load expenses before showing the household, so the dashboard first renders
      // with its final layout (charts start their in-view animation in place).
      const [rawRows, rules, days, budgetRows] = dataPromise ? await dataPromise : [[], [], [], []];
      const rows = toExpenses(rawRows, userId, nextContext.profilesById);
      setExpenses(rows);
      setRecurringRules(rules);
      setAnniversaries(days);
      setBudgets(budgetRows);
      setHouseholdContext(nextContext);
      if (nextContext.household) {
        listUnseenDepartures(nextContext.household.id, nextContext.myJoinedAt).then(setDepartures).catch(() => {});
      }
    } catch (err) {
      setContextError(friendlyMessage(err.message));
    }
  }, [userId]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const householdId = householdContext?.household?.id || null;

  const handleHouseholdUpdated = useCallback((updated) => {
    setHouseholdContext((current) => {
      if (!current?.household || current.household.id !== updated.id) return current;
      return { ...current, household: { ...current.household, name: updated.name } };
    });
  }, []);
  const profilesById = householdContext?.profilesById;

  useEffect(() => {
    if (!householdId || !userId) return undefined;
    // 가져오기처럼 기록이 한꺼번에 많이 들어오면 알림이 건마다 와요. 알림이 잠깐 멈춘 뒤 한 번만 다시 받아요.
    let expenseTimer = 0;
    const unsubscribe = subscribeToHouseholdChanges(householdId, {
      onExpenseChange: () => {
        window.clearTimeout(expenseTimer);
        expenseTimer = window.setTimeout(async () => {
          try {
            const rows = await listExpenses(householdId, userId, profilesById);
            setExpenses(rows);
          } catch {
            // Ignore transient realtime refresh errors
          }
        }, 400);
      },
      onRecurringChange: async () => {
        try {
          setRecurringRules(await listRecurringRules(householdId));
        } catch {
          // Ignore transient realtime refresh errors
        }
      },
      onAnniversaryChange: async () => {
        try {
          setAnniversaries(await listAnniversaries(householdId));
        } catch {
          // Ignore transient realtime refresh errors
        }
      },
      onMemberChange: () => {
        loadWorkspace();
      },
      onHouseholdChange: (next) => {
        if (next?.name) handleHouseholdUpdated(next);
      },
    });
    return () => { window.clearTimeout(expenseTimer); unsubscribe(); };
  }, [householdId, userId, profilesById, loadWorkspace, handleHouseholdUpdated]);

  // 지출 예산은 따로 듣는 채널(지출 채널과 나눠요).
  useEffect(() => {
    if (!householdId) return undefined;
    return subscribeToBudgetChanges(householdId, async () => {
      try {
        setBudgets(await listBudgets(householdId));
      } catch {
        // Ignore transient realtime refresh errors
      }
    });
  }, [householdId]);

  // amounts: { userId: 금액 } — 두 사람 칸의 합이 지출 예산이에요.
  const saveBudget = async (month, amount) => {
    await setMyBudget(householdId, month, amount);
    setBudgets(await listBudgets(householdId));
  };

  // 지출마다 켜진 반복 규칙을 붙여요. isLatest: 그 반복의 가장 최근 항목(고치면 다음 달 값도 바뀜).
  // visit: 그 달 같은 곳에서 몇 번째인지(두 번째부터). 거르거나 정렬해도 그대로이게 전체 기록에서 세어 둬요.
  const expenses = useMemo(() => {
    const rulesById = Object.fromEntries(recurringRules.map((rule) => [rule.id, rule]));
    const latestByRule = {};
    expenseRows.forEach((expense) => {
      if (!expense.recurringId || latestByRule[expense.recurringId]) return;
      latestByRule[expense.recurringId] = expense.id; // 목록은 최신순
    });
    const visits = getVisitCounts(expenseRows);
    return expenseRows.map((row) => {
      const expense = visits[row.id] ? { ...row, visit: visits[row.id] } : row;
      const rule = expense.recurringId ? rulesById[expense.recurringId] : null;
      return rule ? { ...expense, recurring: { ...rule, isLatest: latestByRule[rule.id] === expense.id } } : expense;
    });
  }, [expenseRows, recurringRules]);

  // 나갈 예정 고정 지출(DB 변경 없음): 이번 달에 아직 반복일이 오지 않은 것(오늘 뒤) + 다음 달 미리 보기.
  // 반복일이 되면 자동 기록되어 실제 지출로 바뀌고, 예정 목록에서는 빠져요.
  const plannedExpenses = useMemo(() => {
    const options = { currentUserId: userId, profilesById: householdContext?.profilesById };
    return [
      ...getPlannedExpenses(recurringRules, getCurrentMonth(), { ...options, after: localToday() }),
      ...getPlannedExpenses(recurringRules, getNextMonth(), options),
    ];
  }, [recurringRules, userId, householdContext?.profilesById]);

  const refreshExpenses = async () => {
    const [rows, rules] = await Promise.all([
      listExpenses(householdContext.household.id, userId, householdContext.profilesById),
      listRecurringRules(householdContext.household.id),
    ]);
    setExpenses(rows);
    setRecurringRules(rules);
  };

  const dropRule = (ruleId) => setRecurringRules((current) => current.filter((rule) => rule.id !== ruleId));

  // date(YYYY-MM-DD)를 주면 그 날짜로 새 지출 창을 열어요. 버튼 클릭 이벤트가 넘어와도 무시해요.
  const [dialogPrefill, setDialogPrefill] = useState(null);
  // 미니앱에서 열면 금액(계산기)이나 메모(사다리타기)·금액과 메모(회비 계산기), 카테고리(미니 경조사 장부)를 미리 채워요.
  // onSaved: 그 창에서 새 지출을 기록하면 불러요(대시보드 빠른 입력 칸 비우기).
  const openNewExpense = (date, amount = null, memo = null, category = null, onSaved = null) => { setDialogExpense(null); setDialogDate(typeof date === 'string' ? date : null); setDialogPrefill({ amount, memo, category, onSaved }); setDialogOpen(true); };
  const openEditExpense = (expense) => { setDialogExpense(expense); setDialogOpen(true); };

  // 붙여넣어 찾은 지출 여러 건: 하나씩 저장해서, 중간에 실패해도 저장된 것은 남고 나머지만 다시 저장할 수 있어요.
  const savePastedExpenses = async (items, onSaved) => {
    if (!householdContext?.household || !userId) return;
    for (const { id, amount, category, memo, date } of items) {
      const created = await createExpense({ householdId: householdContext.household.id, userId, amount, category, memo, date }, householdContext.profilesById);
      setExpenses((current) => [created, ...current]);
      onSaved(id);
    }
    notify(`지출 ${items.length}건을 기록했어요.`);
    setDialogOpen(false);
  };

  const saveExpense = async ({ repeat, ...values }) => {
    if (!householdContext?.household || !userId) return;
    const wasRecurring = Boolean(dialogExpense?.recurring);
    let caughtUp = 0;
    // 다음 달 '나갈 예정' 항목: 규칙만 고치거나(반복일 = 고른 날짜의 일), 스위치를 끄면 반복을 꺼요.
    if (dialogExpense?.planned) {
      const ruleId = dialogExpense.recurring.id;
      if (!repeat) {
        await stopRecurring(ruleId);
        dropRule(ruleId);
        notify('다음 기록부터 자동 기록하지 않아요.');
      } else {
        caughtUp = await updateRecurring(ruleId, {
          ...values,
          // 날짜를 안 바꿨으면 원래 반복일 유지(31일 반복이 2월 28일로 보여도 31일 그대로)
          day: values.date === dialogExpense.date ? dialogExpense.recurring.day : Number(values.date.slice(8)),
        });
        notify(caughtUp ? `고정 지출을 고치고, 지난 반복일 ${caughtUp}건도 기록했어요.` : '고정 지출을 고쳤어요. 다음 기록부터 적용돼요.');
      }
      await refreshExpenses().catch(() => {});
      setDialogOpen(false);
      return;
    }
    if (dialogExpense) {
      const updated = await updateExpense(dialogExpense.id, values, userId, householdContext.profilesById);
      setExpenses((current) => current.map((expense) => (expense.id === dialogExpense.id ? updated : expense)));
      if (repeat && !wasRecurring) caughtUp = await startRecurring(dialogExpense.id);
      if (!repeat && wasRecurring) await stopRecurring(dialogExpense.recurring.id);
      notify(caughtUp ? `지출을 고치고, 지난 반복일 ${caughtUp}건도 기록했어요.` : '지출을 고쳤어요.');
    } else {
      const created = await createExpense(
        { householdId: householdContext.household.id, userId, ...values },
        householdContext.profilesById,
      );
      setExpenses((current) => [created, ...current]);
      highlightExpense(created.id);
      dialogPrefill?.onSaved?.();
      if (repeat) caughtUp = await startRecurring(created.id);
      notify(caughtUp ? `지출을 기록하고, 지난 반복일 ${caughtUp}건도 기록했어요.` : '지출을 기록했어요.');
    }
    if (repeat || wasRecurring) await refreshExpenses().catch(() => {});
    setDialogOpen(false);
  };

  // 대시보드 빠른 입력(DESIGN.md 3.37): 창 없이 오늘 날짜로. 이어서 적을 수 있게 목록으로 스크롤하지 않아요. 실패하면 카드에서 오류를 보여줘요.
  const saveQuickExpense = async ({ amount, category }) => {
    const created = await createExpense({ householdId: householdContext.household.id, userId, amount, category, date: localToday() }, householdContext.profilesById);
    setExpenses((current) => [created, ...current]);
    notify(`오늘 ${getCategory(category).label} ${formatWon(amount)}을 기록했어요.`);
  };

  // 반복 끄기: 부부 둘 다 지출 목록의 ↻ 말풍선에서 할 수 있어요.
  const stopRecurringRule = async (ruleId) => {
    try {
      await stopRecurring(ruleId);
      dropRule(ruleId);
      notify('다음 달부터 자동 기록하지 않아요.');
    } catch (err) {
      notify(friendlyMessage(err.message));
    }
  };

  // 가족 기념일 등록·수정·지우기(부부 둘 다). 실패하면 창에서 오류를 보여줘요.
  const sortAnniversaries = (list) => [...list].sort((a, b) => a.month - b.month || a.day - b.day);
  const saveAnniversary = async (id, values) => {
    const saved = id ? await updateAnniversary(id, values) : await createAnniversary(householdContext.household.id, values);
    setAnniversaries((current) => sortAnniversaries([...current.filter((item) => item.id !== saved.id), saved]));
    notify(id ? '기념일을 고쳤어요.' : '기념일을 등록했어요.');
  };
  const removeAnniversary = async (id) => {
    try {
      await deleteAnniversary(id);
      setAnniversaries((current) => current.filter((item) => item.id !== id));
      notify('기념일을 지웠어요.');
    } catch (err) {
      notify(friendlyMessage(err.message));
    }
  };

  // alsoStopRecurring: 반복 항목을 지울 때 '반복도 끄기'를 골랐으면 반복도 꺼요.
  // beforeRemove: 목록에서 빼기 직전에 지운 줄이 사라지는 효과를 기다려요(ExpenseDayList).
  const deleteExpense = async (id, { alsoStopRecurring, beforeRemove } = {}) => {
    try {
      const target = expenses.find((expense) => expense.id === id);
      if (alsoStopRecurring && target?.recurring) {
        await stopRecurring(target.recurring.id);
        dropRule(target.recurring.id);
      }
      await removeExpense(id);
      await beforeRemove?.();
      setExpenses((current) => current.filter((expense) => expense.id !== id));
      notify('지출을 지웠어요.');
    } catch (err) {
      notify(friendlyMessage(err.message));
    }
  };

  const handleProfileUpdated = (updatedProfile) => {
    setHouseholdContext((current) => {
      if (!current) return current;
      return {
        ...current,
        me: updatedProfile,
        profilesById: {
          ...current.profilesById,
          [updatedProfile.id]: updatedProfile,
        },
      };
    });
    setExpenses((current) => current.map((expense) => (
      expense.userId === updatedProfile.id ? { ...expense, name: updatedProfile.nickname } : expense
    )));
  };

  // 엑셀 기록 가져오기가 끝나면(중간에 멈췄어도 넣은 만큼) 목록을 다시 받아요.
  const handleImported = (count, { partial = false } = {}) => {
    refreshExpenses().catch(() => {});
    if (!partial) notify(`${count.toLocaleString('ko-KR')}건을 가져왔어요.`);
  };

  const handleSignOut = async () => {
    try {
      await signOut();
      setDialogOpen(false);
      notify('로그아웃했어요.');
    } catch (err) {
      notify(friendlyMessage(err.message));
    }
  };

  // 회원 탈퇴: 성공하면 로그인 화면으로 돌아가요(세션이 지워져 onAuthStateChange가 알려 줘요).
  const handleDeleteAccount = async ({ keepRecords }) => {
    try {
      await deleteMyAccount(keepRecords);
    } catch (err) {
      throw new Error(friendlyMessage(err.message));
    }
    setDialogOpen(false);
    setSession(null);
    notify('탈퇴했어요. 그동안 함께해 주셔서 고마워요.');
  };

  const dismissDepartures = () => {
    const ids = departures.map((item) => item.id);
    setDepartures([]);
    markDeparturesSeen(ids).catch(() => {});
  };

  if (!isSupabaseConfigured) {
    return (
      <div className="entry-shell">
        <main className="entry-card">
          <div className="entry-brand"><BrandMark /><BrandText /></div>
          <div className="entry-header">
            <h1>Supabase 설정이 필요해요</h1>
            <p>프로젝트 루트의 <code>.env</code> 파일에 <code>VITE_SUPABASE_URL</code>과 <code>VITE_SUPABASE_PUBLISHABLE_KEY</code>를 입력해 주세요.</p>
          </div>
        </main>
      </div>
    );
  }

  if (showsSplash) {
    return (
      <div className="entry-shell is-splash">
        <Splash stage={authLoading ? 0 : 1} done={!booting} onFinished={handleSplashFinished} />
        <Toast toasts={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  if (!session) {
    return (
      <>
        <Auth />
        <Toast toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  // 처음 불러오기가 실패했으면(네트워크 등) 연결 화면 대신 '다시 시도'를 보여줘요.
  if (!householdContext && contextError) {
    return (
      <>
        <LoadError message={contextError} onRetry={loadWorkspace} />
        <Toast toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  if (!householdContext?.household) {
    return (
      <>
        <HouseholdSetup
          profile={householdContext?.me}
          initialError={contextError}
          onConnected={loadWorkspace}
          onNotify={notify}
        />
        <Toast toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const { household, me, partner } = householdContext;
  // 대시보드와 지출 내역이 함께 받는 값
  const listPageProps = {
    expenses, plannedExpenses, anniversaries, showHolidays, household, me, partner,
    onAddExpense: openNewExpense, onEditExpense: openEditExpense, onDeleteExpense: deleteExpense,
    highlightId: freshExpenseId, onStopRecurring: stopRecurringRule,
  };

  // 대시보드에만 있는 지출 예산(DESIGN.md 3.25)
  const quickProps = { onQuickSave: saveQuickExpense, onQuickDetail: (amount, category, onSaved) => openNewExpense(null, amount, null, category, onSaved) };
  const budgetProps = { budgets, userId, onSaveBudget: saveBudget, notify };

  return (
    <>
      <ScrollToTop />
      <PageErrorBoundary>
      <Suspense fallback={null}>
      <Routes>
        <Route
          path="/"
          element={(
            <Dashboard {...listPageProps} {...budgetProps} {...quickProps} />
          )}
        />
        <Route
          path="/expenses"
          element={(
            <Expenses {...listPageProps} onNotify={notify} />
          )}
        />
        {/* 예전 지출 예산 페이지 주소: 대시보드에 합쳤어요(12/23) */}
        <Route path="/report" element={<Navigate to="/" replace />} />
        <Route path="/tools" element={<Tools household={household} me={me} partner={partner} />} />
        <Route path="/tools/calculator" element={<Calculator household={household} me={me} partner={partner} onRecordAmount={(amount) => openNewExpense(null, amount)} />} />
        <Route path="/tools/split" element={<Split household={household} me={me} partner={partner} onRecordAmount={(amount, memo) => openNewExpense(null, amount, memo)} />} />
        <Route path="/tools/ladder" element={<Ladder household={household} me={me} partner={partner} onNotify={notify} onRecordResult={(memo) => openNewExpense(null, null, memo)} />} />
        <Route path="/tools/gifts" element={<Gifts household={household} me={me} partner={partner} expenses={expenses} onAddGift={() => openNewExpense(null, null, null, GIFT_CATEGORY)} onEditExpense={openEditExpense} />} />
        <Route
          path="/settings"
          element={(
            <Settings
              userEmail={session.user?.email}
              household={household}
              me={me}
              partner={partner}
              profilesById={householdContext.profilesById}
              onProfileUpdated={handleProfileUpdated}
              onHouseholdUpdated={handleHouseholdUpdated}
              anniversaries={anniversaries}
              onSaveAnniversary={saveAnniversary}
              onDeleteAnniversary={removeAnniversary}
              showHolidays={showHolidays}
              onShowHolidaysChange={setShowHolidays}
              onSignOut={handleSignOut}
              onDeleteAccount={handleDeleteAccount}
              onNotify={notify}
              expenses={expenseRows}
              onImported={handleImported}
            />
          )}
        />
        <Route
          path="*"
          element={(
            <Dashboard {...listPageProps} {...budgetProps} {...quickProps} />
          )}
        />
      </Routes>
      </Suspense>
      </PageErrorBoundary>
      <ExpenseDialog
        open={dialogOpen}
        expense={dialogExpense}
        defaultDate={dialogDate}
        defaultAmount={dialogPrefill?.amount}
        defaultMemo={dialogPrefill?.memo}
        defaultCategory={dialogPrefill?.category}
        history={expenses}
        currentUserId={userId}
        onClose={() => setDialogOpen(false)}
        onSave={saveExpense}
        onSaveMany={savePastedExpenses}
      />
      {departures.length > 0 && (
        <NoticeDialog
          title={`${departures[0].nickname}님이 가계부를 나갔어요`}
          message={departures[0].kept_records
            ? '남긴 기록은 \'탈퇴한 사람\'으로 보여요. 설정에서 새로 초대할 수 있어요.'
            : '그분이 쓴 기록은 지워졌어요. 설정에서 새로 초대할 수 있어요.'}
          onClose={dismissDepartures}
        />
      )}
      <Toast toasts={toasts} onDismiss={dismissToast} />
      <TooltipLayer />
    </>
  );
};

export default App;
