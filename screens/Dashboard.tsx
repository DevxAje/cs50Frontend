
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiService } from '../services/apiService';
import { WorkoutPlan, User, Workout, Session } from '../types';
import { Play, LogOut, Flame, Info, Activity, TrendingUp, Timer, CheckCircle2, RefreshCw } from 'lucide-react';

interface DashboardProps {
  user: User | null;
  onLogout: () => void;
}

const Dashboard: React.FC<DashboardProps> = ({ user, onLogout }) => {
  const [plan, setPlan] = useState<WorkoutPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [activeSession, setActiveSession] = useState<any | null>(null);
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const navigate = useNavigate();

  const syncData = async () => {
    setSyncing(true);
    try {
      // 1. Fetch Plan
      const planRes = await apiService.getPlan();
      if (planRes.success) setPlan(planRes.plan);

      // 2. Fetch Active Session from Server (Multi-device support)
      const sessionRes = await apiService.getActiveSession();
      if (sessionRes.success && sessionRes.session) {
        // Map backend session data to frontend structure if necessary
        const serverSession = sessionRes.session;
        // Ensure it has a workoutId to match with the plan list
        const mappedSession = {
          ...serverSession,
          workoutId: serverSession.user_workout_split_id || serverSession.workoutId
        };
        setActiveSession(mappedSession);
        localStorage.setItem('activeSession', JSON.stringify(mappedSession));
      } else {
        // Fallback to local if server has none
        const local = localStorage.getItem('activeSession');
        if (local) setActiveSession(JSON.parse(local));
        else setActiveSession(null);
      }

      // 3. Fetch Completion History from Server
      const historyRes = await apiService.getCompletionHistory();
      if (historyRes.success) {
        setCompletedIds(historyRes.completedIds);
        localStorage.setItem('completed_today', JSON.stringify(historyRes.completedIds));
      } else {
        const localComp = localStorage.getItem('completed_today');
        if (localComp) setCompletedIds(JSON.parse(localComp));
      }
    } catch (err) {
      console.error('Sync failed:', err);
    } finally {
      setLoading(false);
      setSyncing(false);
    }
  };

  useEffect(() => {
    syncData();
  }, []);

  const handleStartWorkout = async (workout: Workout) => {
    // DUPLICATION GUARDS
    if (completedIds.includes(workout.id)) {
      alert("You already completed this workout today!");
      return;
    }
    
    // Check if THIS workout is already active
    if (activeSession && (activeSession.workoutId === workout.id || activeSession.user_workout_split_id === workout.id)) {
      navigate('/workout');
      return;
    }

    // Check if ANOTHER workout is already active
    if (activeSession) {
      alert("Please finish your current active session first.");
      return;
    }

    try {
      const res = await apiService.startSession(workout.id);
      if (res.success) {
        const sessionWithId = { ...res.session, workoutId: workout.id };
        localStorage.setItem('activeSession', JSON.stringify(sessionWithId));
        setActiveSession(sessionWithId);
        navigate('/workout');
      }
    } catch (err) {
      alert('Error starting session. Please try again.');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="w-8 h-8 border-2 border-slate-200 border-t-[#1C1C1E] rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-6 pt-12 pb-24">
      <div className="flex justify-between items-start mb-8">
        <div>
          <h1 className="text-[34px] font-extrabold tracking-tight text-[#1C1C1E]">Activity</h1>
          <div className="flex items-center space-x-2">
            <p className="text-slate-500 font-medium">Phase {plan?.currentPhase}, Week {plan?.currentWeek}</p>
            {syncing && <RefreshCw className="w-3 h-3 text-slate-300 animate-spin" />}
          </div>
        </div>
        <button onClick={onLogout} className="p-3 bg-white rounded-full shadow-sm text-slate-400 active:scale-95 transition-all">
          <LogOut className="w-5 h-5" />
        </button>
      </div>

      {activeSession && (
        <div 
          onClick={() => navigate('/workout')}
          className="mb-8 p-5 bg-[#1C1C1E] rounded-[28px] text-white flex items-center justify-between shadow-lg cursor-pointer ring-4 ring-[#1C1C1E]/10 active:scale-[0.98] transition-all"
        >
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 bg-white/10 rounded-2xl flex items-center justify-center">
              <Timer className="w-6 h-6 text-white animate-pulse" />
            </div>
            <div>
              <p className="text-[11px] font-extrabold text-white/40 uppercase tracking-widest mb-0.5">Active Session</p>
              <h3 className="text-[17px] font-bold">{activeSession.workoutName}</h3>
            </div>
          </div>
          <Play className="w-5 h-5 fill-white" />
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 mb-10">
        <div className="bg-white p-6 rounded-[28px] shadow-sm h-40 flex flex-col justify-between">
          <Flame className="w-5 h-5 text-orange-500" />
          <div>
            <p className="text-[13px] font-bold text-slate-400 uppercase">Phase</p>
            <p className="text-3xl font-extrabold">{plan?.currentPhase}</p>
          </div>
        </div>
        <div className="bg-white p-6 rounded-[28px] shadow-sm h-40 flex flex-col justify-between">
          <TrendingUp className="w-5 h-5 text-blue-500" />
          <div>
            <p className="text-[13px] font-bold text-slate-400 uppercase">Week</p>
            <p className="text-3xl font-extrabold">{plan?.currentWeek}/8</p>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        {plan?.workouts.map((workout) => {
          const isActive = activeSession?.workoutId === workout.id || activeSession?.user_workout_split_id === workout.id;
          const isCompleted = completedIds.includes(workout.id);
          
          return (
            <button 
              key={workout.id}
              disabled={isCompleted}
              className={`w-full text-left p-5 rounded-[28px] transition-all border-2 flex flex-col ${
                isActive ? 'bg-blue-50/50 border-blue-100' : isCompleted ? 'bg-slate-50 border-transparent opacity-60 grayscale' : 'bg-white border-transparent shadow-sm hover:shadow-md'
              }`}
              onClick={() => handleStartWorkout(workout)}
            >
              <div className="flex items-center justify-between w-full">
                <div className="flex items-center space-x-4">
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${isActive ? 'bg-blue-500 text-white' : isCompleted ? 'bg-green-100 text-green-600' : 'bg-slate-50 text-slate-400'}`}>
                    {isCompleted ? <CheckCircle2 className="w-6 h-6" /> : <Activity className="w-6 h-6" />}
                  </div>
                  <div>
                    <h3 className="font-bold text-[18px] text-[#1C1C1E]">{workout.workoutName}</h3>
                    <p className="text-slate-400 text-[14px] font-medium">
                      {isActive ? 'Currently Active' : isCompleted ? 'Done for today' : `${workout.exercises.length} Exercises`}
                    </p>
                  </div>
                </div>
                {!isCompleted && (
                  <div className={`p-3 rounded-full ${isActive ? 'bg-blue-100 text-blue-500' : 'bg-slate-50 text-slate-300'}`}>
                    <Play className={`w-4 h-4 ${isActive ? 'fill-current' : ''}`} />
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default Dashboard;
