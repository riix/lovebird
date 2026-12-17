import { useCallback, useEffect, useRef, useState } from 'react';
import { Routes, Route } from 'react-router-dom';
import Dashboard from './pages/Dashboard/Dashboard.jsx';
import Expenses from './pages/Expenses/Expenses.jsx';
import Settings from './pages/Settings/Settings.jsx';
import Auth from './pages/Auth/Auth.jsx';
import HouseholdSetup from './pages/Onboarding/HouseholdSetup.jsx';
import ExpenseDialog from './components/expense/ExpenseDialog.jsx';
import Toast from './components/common/Toast.jsx';
import { isSupabaseConfigured } from './lib/supabase.js';
import { getSession, onAuthStateChange, signOut } from './services/auth.js';
import { getMyHouseholdContext } from './services/household.js';
import {
  createExpense,
  deleteExpense as removeExpense,
  listExpenses,
  subscribeToHouseholdChanges,
  updateExpense,
} from './services/expense.js';
import BrandMark from './components/common/BrandMark.jsx';
import ScrollToTop from './components/common/ScrollToTop.jsx';
import Splash from './components/common/Splash.jsx';

const App = () => {
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [householdContext, setHouseholdContext] = useState(null);
  const [contextError, setContextError] = useState('');
  const [expenses, setExpenses] = useState([]);
  const [dialogExpense, setDialogExpense] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogDate, setDialogDate] = useState(null);
  const [toast, setToast] = useState('');
  const [splashVisible, setSplashVisible] = useState(true);
  const toastTimerRef = useRef(null);

  const notify = useCallback((message) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(''), 2800);
  }, []);

  useEffect(() => () => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
  }, []);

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
        if (mounted) notify(err.message);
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
      const nextContext = await getMyHouseholdContext(userId);
      // Load expenses before showing the household, so the dashboard first renders
      // with its final layout (charts start their in-view animation in place).
      const rows = nextContext.household
        ? await listExpenses(nextContext.household.id, userId, nextContext.profilesById)
        : [];
      setExpenses(rows);
      setHouseholdContext(nextContext);
    } catch (err) {
      setContextError(err.message);
      notify(err.message);
    }
  }, [userId, notify]);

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
    return subscribeToHouseholdChanges(householdId, {
      onExpenseChange: async () => {
        try {
          const rows = await listExpenses(householdId, userId, profilesById);
          setExpenses(rows);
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
  }, [householdId, userId, profilesById, loadWorkspace, handleHouseholdUpdated]);

  // date(YYYY-MM-DD)를 주면 그 날짜로 새 지출 창을 열어요. 버튼 클릭 이벤트가 넘어와도 무시해요.
  const openNewExpense = (date) => { setDialogExpense(null); setDialogDate(typeof date === 'string' ? date : null); setDialogOpen(true); };
  const openEditExpense = (expense) => { setDialogExpense(expense); setDialogOpen(true); };

  const saveExpense = async (values) => {
    if (!householdContext?.household || !userId) return;
    if (dialogExpense) {
      const updated = await updateExpense(dialogExpense.id, values, userId, householdContext.profilesById);
      setExpenses((current) => current.map((expense) => (expense.id === dialogExpense.id ? updated : expense)));
      notify('지출 내역을 수정했어요.');
    } else {
      const created = await createExpense(
        { householdId: householdContext.household.id, userId, ...values },
        householdContext.profilesById,
      );
      setExpenses((current) => [created, ...current]);
      notify('지출을 기록했어요.');
    }
    setDialogOpen(false);
  };

  const deleteExpense = async (id) => {
    try {
      await removeExpense(id);
      setExpenses((current) => current.filter((expense) => expense.id !== id));
      notify('지출 내역을 삭제했어요.');
    } catch (err) {
      notify(err.message);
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

  const handleSignOut = async () => {
    try {
      await signOut();
      setDialogOpen(false);
      notify('로그아웃했어요.');
    } catch (err) {
      notify(err.message);
    }
  };

  if (!isSupabaseConfigured) {
    return (
      <div className="entry-shell">
        <main className="entry-card">
          <div className="entry-brand"><BrandMark /><span>커플 가계부 잉꼬</span></div>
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

  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route
          path="/"
          element={(
            <Dashboard
              expenses={expenses}
              household={household}
              me={me}
              partner={partner}
              onAddExpense={openNewExpense}
              onEditExpense={openEditExpense}
              onDeleteExpense={deleteExpense}
            />
          )}
        />
        <Route
          path="/expenses"
          element={(
            <Expenses
              expenses={expenses}
              household={household}
              me={me}
              partner={partner}
              onAddExpense={openNewExpense}
              onEditExpense={openEditExpense}
              onDeleteExpense={deleteExpense}
            />
          )}
        />
        <Route
          path="/settings"
          element={(
            <Settings
              userEmail={session.user?.email}
              household={household}
              me={me}
              partner={partner}
              onProfileUpdated={handleProfileUpdated}
              onHouseholdUpdated={handleHouseholdUpdated}
              onSignOut={handleSignOut}
              onNotify={notify}
            />
          )}
        />
        <Route
          path="*"
          element={(
            <Dashboard
              expenses={expenses}
              household={household}
              me={me}
              partner={partner}
              onAddExpense={openNewExpense}
              onEditExpense={openEditExpense}
              onDeleteExpense={deleteExpense}
            />
          )}
        />
      </Routes>
      <ExpenseDialog
        open={dialogOpen}
        expense={dialogExpense}
        defaultDate={dialogDate}
        history={expenses}
        currentUserId={userId}
        onClose={() => setDialogOpen(false)}
        onSave={saveExpense}
      />
      <Toast message={toast} />
    </>
  );
};

export default App;
