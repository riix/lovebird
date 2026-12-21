import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Routes, Route } from 'react-router-dom';
import Dashboard from './pages/Dashboard/Dashboard.jsx';

// 첫 화면(대시보드) 밖의 화면은 따로 받아요. 첫 화면이 뜬 뒤 쉬는 틈에 미리 받아 두어 이동할 때 기다리지 않아요.
const pageLoaders = {
  expenses: () => import('./pages/Expenses/Expenses.jsx'),
  settings: () => import('./pages/Settings/Settings.jsx'),
  tools: () => import('./pages/Tools/Tools.jsx'),
  calculator: () => import('./pages/Tools/Calculator.jsx'),
  ladder: () => import('./pages/Tools/Ladder.jsx'),
  split: () => import('./pages/Tools/Split.jsx'),
  report: () => import('./pages/Report/Report.jsx'),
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
const Report = lazyPage(pageLoaders.report);
const prefetchPages = () => Object.values(pageLoaders).forEach((load) => load().catch(() => {}));
import Auth from './pages/Auth/Auth.jsx';
import HouseholdSetup from './pages/Onboarding/HouseholdSetup.jsx';
import LoadError from './pages/Onboarding/LoadError.jsx';
import PageErrorBoundary from './components/common/PageErrorBoundary.jsx';
import ExpenseDialog from './components/expense/ExpenseDialog.jsx';
import Toast from './components/common/Toast.jsx';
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
import { toIncomes, fetchIncomeRows, createIncome, updateIncome, deleteIncome, listBudgets, setBudget, subscribeToIncomeChanges, listRecurringIncomes, startRecurringIncome, stopRecurringIncome, runDueRecurringIncomes, getPlannedIncomes } from './services/income.js';
import { listAnniversaries, createAnniversary, updateAnniversary, deleteAnniversary } from './services/anniversary.js';
import { readShowHolidays, writeShowHolidays } from './utils/anniversary.js';
import BrandMark from './components/common/BrandMark.jsx';
import BrandText from './components/common/BrandText.jsx';
import ScrollToTop from './components/common/ScrollToTop.jsx';
import Splash from './components/common/Splash.jsx';
import { getPlannedExpenses } from './utils/recurring.js';
import { getCurrentMonth, getNextMonth, localToday } from './utils/month.js';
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
  // 수입/지출 결산(DESIGN.md 3.25): 수입 기록과 한 달 예산
  const [incomes, setIncomes] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [incomeRules, setIncomeRules] = useState([]); // 고정 수입(주수입 매달 반복)
  const [showHolidays, setShowHolidaysState] = useState(readShowHolidays);
  const setShowHolidays = useCallback((value) => { writeShowHolidays(value); setShowHolidaysState(value); }, []);
  const [dialogExpense, setDialogExpense] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogDate, setDialogDate] = useState(null);
  const [toast, setToast] = useState('');
  const [splashVisible, setSplashVisible] = useState(true);
  // 상대방이 탈퇴했다는 알림(아직 안 본 것). 한 번 보면 서버에 '봤어요'를 남겨요.
  const [departures, setDepartures] = useState([]);
  const toastTimerRef = useRef(null);

  const notify = useCallback((message) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(''), 2800);
  }, []);

  useEffect(() => () => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
  }, []);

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
            // 수입·예산은 없어도(테이블이 아직 없어도) 앱은 열려요.
            // 밀린 고정 수입을 따라잡은 뒤 받아요.
            runDueRecurringIncomes(id).catch(() => 0).then(() => Promise.all([
              fetchIncomeRows(id).catch(() => []),
              listRecurringIncomes(id).catch(() => []),
            ])),
            listBudgets(id).catch(() => []),
          ]).then(([[rows, rules], days, [incomeRows, incomeRuleRows], budgetRows]) => [rows, rules, days, incomeRows, budgetRows, incomeRuleRows]);
          // 가족 정보가 먼저 실패해도 '처리 안 된 거절' 경고가 나지 않게 해 둬요(아래에서 다시 기다려요).
          dataPromise.catch(() => {});
        },
      });
      // Load expenses before showing the household, so the dashboard first renders
      // with its final layout (charts start their in-view animation in place).
      const [rawRows, rules, days, incomeRows, budgetRows, incomeRuleRows] = dataPromise ? await dataPromise : [[], [], [], [], [], []];
      const rows = toExpenses(rawRows, userId, nextContext.profilesById);
      setExpenses(rows);
      setRecurringRules(rules);
      setAnniversaries(days);
      setIncomes(toIncomes(incomeRows, userId, nextContext.profilesById));
      setBudgets(budgetRows);
      setIncomeRules(incomeRuleRows);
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

  // 수입·예산은 따로 듣는 채널(결산 화면에서만 쓰는 값이라 지출 채널과 나눠요).
  useEffect(() => {
    if (!householdId || !userId) return undefined;
    return subscribeToIncomeChanges(householdId, {
      onIncomeChange: async () => {
        try {
          setIncomes(toIncomes(await fetchIncomeRows(householdId), userId, profilesById));
        } catch {
          // Ignore transient realtime refresh errors
        }
      },
      onRecurringChange: async () => {
        try {
          setIncomeRules(await listRecurringIncomes(householdId));
        } catch {
          // Ignore transient realtime refresh errors
        }
      },
      onBudgetChange: async () => {
        try {
          setBudgets(await listBudgets(householdId));
        } catch {
          // Ignore transient realtime refresh errors
        }
      },
    });
  }, [householdId, userId, profilesById]);

  const refreshIncomes = async () => {
    const [rows, rules] = await Promise.all([fetchIncomeRows(householdId), listRecurringIncomes(householdId)]);
    setIncomes(toIncomes(rows, userId, profilesById));
    setIncomeRules(rules);
  };
  // 수입 저장. repeat: 고정 수입(주수입만). 켜면 그 기록이 반복 규칙이 되고, 끄면 다음 달부터 기록하지 않아요.
  // 돌려주는 값: 지난 반복일을 따라잡아 더 기록한 건수.
  const saveIncome = async ({ repeat, ...values }, existing) => {
    const wantsRepeat = repeat && values.kind === 'main';
    let saved;
    if (existing) {
      saved = await updateIncome(existing.id, values, userId, profilesById);
      setIncomes((current) => current.map((income) => (income.id === existing.id ? saved : income)));
    } else {
      saved = await createIncome({ ...values, householdId, userId }, profilesById);
      setIncomes((current) => [saved, ...current]);
    }
    const rule = existing?.recurring;
    let caughtUp = 0;
    if (rule && !wantsRepeat) await stopRecurringIncome(rule.id);
    else if (!rule && wantsRepeat) caughtUp = await startRecurringIncome(saved.id);
    if (rule || wantsRepeat) await refreshIncomes();
    return caughtUp;
  };
  const stopIncomeRule = async (ruleId) => {
    await stopRecurringIncome(ruleId);
    setIncomeRules((current) => current.filter((rule) => rule.id !== ruleId));
  };
  // 수입마다 켜진 고정 수입 규칙을 붙여요(isLatest: 그 반복의 가장 최근 기록).
  const incomesWithRules = useMemo(() => {
    const rulesById = Object.fromEntries(incomeRules.map((rule) => [rule.id, rule]));
    const latestByRule = {};
    incomes.forEach((income) => {
      if (income.recurringId && !latestByRule[income.recurringId]) latestByRule[income.recurringId] = income.id;
    });
    return incomes.map((income) => {
      const rule = income.recurringId ? rulesById[income.recurringId] : null;
      return rule ? { ...income, recurring: { ...rule, isLatest: latestByRule[rule.id] === income.id } } : income;
    });
  }, [incomes, incomeRules]);
  const plannedIncomes = useMemo(
    () => getPlannedIncomes(incomeRules, getCurrentMonth(), { currentUserId: userId, profilesById, after: localToday() }),
    [incomeRules, userId, profilesById],
  );
  const removeIncome = async (id) => {
    await deleteIncome(id);
    setIncomes((current) => current.filter((income) => income.id !== id));
  };
  const saveBudget = async (month, amount) => {
    await setBudget(householdId, month, amount);
    setBudgets(await listBudgets(householdId));
  };

  // 지출마다 켜진 반복 규칙을 붙여요. isLatest: 그 반복의 가장 최근 항목(고치면 다음 달 값도 바뀜).
  const expenses = useMemo(() => {
    const rulesById = Object.fromEntries(recurringRules.map((rule) => [rule.id, rule]));
    const latestByRule = {};
    expenseRows.forEach((expense) => {
      if (!expense.recurringId || latestByRule[expense.recurringId]) return;
      latestByRule[expense.recurringId] = expense.id; // 목록은 최신순
    });
    return expenseRows.map((expense) => {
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
  // 미니앱에서 열면 금액(계산기)이나 메모(사다리타기)·금액과 메모(회비 계산기)를 미리 채워요.
  const openNewExpense = (date, amount = null, memo = null) => { setDialogExpense(null); setDialogDate(typeof date === 'string' ? date : null); setDialogPrefill({ amount, memo }); setDialogOpen(true); };
  const openEditExpense = (expense) => { setDialogExpense(expense); setDialogOpen(true); };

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
      if (repeat) caughtUp = await startRecurring(created.id);
      notify(caughtUp ? `지출을 기록하고, 지난 반복일 ${caughtUp}건도 기록했어요.` : '지출을 기록했어요.');
    }
    if (repeat || wasRecurring) await refreshExpenses().catch(() => {});
    setDialogOpen(false);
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

  // 가족 기념일 등록·수정·삭제(부부 둘 다). 실패하면 창에서 오류를 보여줘요.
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
      // 연결된 지출은 서버에서 연결만 풀려요.
      setExpenses((current) => current.map((expense) => (expense.anniversaryId === id ? { ...expense, anniversaryId: null } : expense)));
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
      notify('지출을 삭제했어요.');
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

  if (booting || splashVisible) {
    return (
      <div className="entry-shell">
        <Splash stage={authLoading ? 0 : 1} done={!booting} onFinished={handleSplashFinished} />
        <Toast message={toast} />
      </div>
    );
  }

  if (!session) {
    return (
      <>
        <Auth />
        <Toast message={toast} />
      </>
    );
  }

  // 처음 불러오기가 실패했으면(네트워크 등) 연결 화면 대신 '다시 시도'를 보여줘요.
  if (!householdContext && contextError) {
    return (
      <>
        <LoadError message={contextError} onRetry={loadWorkspace} />
        <Toast message={toast} />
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
        <Toast message={toast} />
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

  return (
    <>
      <ScrollToTop />
      <PageErrorBoundary>
      <Suspense fallback={null}>
      <Routes>
        <Route
          path="/"
          element={(
            <Dashboard {...listPageProps} />
          )}
        />
        <Route
          path="/expenses"
          element={(
            <Expenses {...listPageProps} />
          )}
        />
        <Route
          path="/report"
          element={(
            <Report
              expenses={expenses}
              plannedExpenses={plannedExpenses}
              incomes={incomesWithRules}
              plannedIncomes={plannedIncomes}
              budgets={budgets}
              household={household}
              me={me}
              partner={partner}
              profilesById={householdContext.profilesById}
              userId={userId}
              onAddExpense={openNewExpense}
              onSaveIncome={saveIncome}
              onDeleteIncome={removeIncome}
              onStopIncomeRule={stopIncomeRule}
              onSaveBudget={saveBudget}
              notify={notify}
            />
          )}
        />
        <Route path="/tools" element={<Tools household={household} me={me} partner={partner} />} />
        <Route path="/tools/calculator" element={<Calculator household={household} me={me} partner={partner} onRecordAmount={(amount) => openNewExpense(null, amount)} />} />
        <Route path="/tools/split" element={<Split household={household} me={me} partner={partner} onRecordAmount={(amount, memo) => openNewExpense(null, amount, memo)} />} />
        <Route path="/tools/ladder" element={<Ladder household={household} me={me} partner={partner} onRecordResult={(memo) => openNewExpense(null, null, memo)} />} />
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
            <Dashboard {...listPageProps} />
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
        history={expenses}
        anniversaries={anniversaries}
        showHolidays={showHolidays}
        currentUserId={userId}
        onClose={() => setDialogOpen(false)}
        onSave={saveExpense}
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
      <Toast message={toast} />
    </>
  );
};

export default App;
