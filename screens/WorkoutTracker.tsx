
import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiService } from '../services/apiService';
import { dbService } from '../services/dbService';
import { Session, Exercise, SetRecord } from '../types';
import { CheckCircle2, ChevronDown, Timer, ArrowLeft, Save, AlertCircle, RefreshCw } from 'lucide-react';

const WorkoutTracker: React.FC = () => {
  const [session, setSession] = useState<any | null>(null);
  const [expandedExercise, setExpandedExercise] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [completing, setCompleting] = useState(false);
  const [syncingServer, setSyncingServer] = useState(false);
  const [recordingId, setRecordingId] = useState<string | null>(null);
  const [recordedSets, setRecordedSets] = useState<Record<string, Record<number, boolean>>>({});
  const [localSetValues, setLocalSetValues] = useState<Record<string, Record<number, Partial<SetRecord>>>>({});
  const [rehydrated, setRehydrated] = useState(false);
  
  const navigate = useNavigate();
  const autoSaveTimer = useRef<number | null>(null);

  useEffect(() => {
    const initTracker = async () => {
      const saved = localStorage.getItem('activeSession');
      if (!saved) {
        navigate('/', { replace: true });
        return;
      }

      try {
        const parsed = JSON.parse(saved);
        setSession(parsed);
        setExpandedExercise(parsed.exercises[0]?.exerciseId || null);

        // 1. Try to recover from IndexedDB (fastest for current device)
        const recovered = await dbService.getProgress(parsed.id);
        
        // 2. Fetch from Server (Crucial for Private Windows/Cross-device)
        setSyncingServer(true);
        try {
          const serverData = await apiService.getWorkoutSession(parsed.id);
          if (serverData.success && serverData.session.setRecords) {
            const serverRecorded: any = {};
            const serverValues: any = {};
            
            // Map server set_records to UI state
            serverData.session.setRecords.forEach((record: any) => {
              if (!serverRecorded[record.exercise_id]) serverRecorded[record.exercise_id] = {};
              if (!serverValues[record.exercise_id]) serverValues[record.exercise_id] = {};
              
              serverRecorded[record.exercise_id][record.set_number] = true;
              serverValues[record.exercise_id][record.set_number] = {
                weightUsed: record.weight_used,
                repsCompleted: record.reps_completed,
                rpe: record.rpe
              };
            });

            // Merge server data with local defaults or local recovered
            setRecordedSets(serverRecorded);
            setNotes(serverData.session.notes || '');
            
            // Initialize empty values for sets not yet recorded
            const mergedValues = { ...(recovered?.localSetValues || {}) };
            parsed.exercises.forEach((ex: Exercise) => {
              if (!mergedValues[ex.exerciseId]) mergedValues[ex.exerciseId] = {};
              for (let i = 1; i <= ex.sets; i++) {
                if (serverValues[ex.exerciseId]?.[i]) {
                  mergedValues[ex.exerciseId][i] = serverValues[ex.exerciseId][i];
                } else if (!mergedValues[ex.exerciseId][i]) {
                  mergedValues[ex.exerciseId][i] = {
                    weightUsed: 0,
                    repsCompleted: ex.repRangeMin,
                    rpe: 8
                  };
                }
              }
            });
            setLocalSetValues(mergedValues);
          } else if (recovered) {
            setLocalSetValues(recovered.localSetValues);
            setRecordedSets(recovered.recordedSets);
            setNotes(recovered.notes);
          }
        } catch (serverErr) {
          console.warn("Server sync failed, falling back to local storage:", serverErr);
          if (recovered) {
            setLocalSetValues(recovered.localSetValues);
            setRecordedSets(recovered.recordedSets);
          }
        } finally {
          setSyncingServer(false);
        }
        
        setRehydrated(true);
      } catch (err) {
        console.error("Rehydration error:", err);
        navigate('/');
      }
    };

    initTracker();
  }, [navigate]);

  useEffect(() => {
    if (!session || !rehydrated) return;
    if (autoSaveTimer.current) window.clearTimeout(autoSaveTimer.current);
    autoSaveTimer.current = window.setTimeout(async () => {
      await dbService.saveProgress({
        sessionId: session.id,
        localSetValues,
        recordedSets,
        notes,
        lastUpdated: Date.now()
      });
    }, 1000);
    return () => { if (autoSaveTimer.current) window.clearTimeout(autoSaveTimer.current); };
  }, [localSetValues, recordedSets, notes, session, rehydrated]);

  const handleRecordSet = async (exerciseId: string, setNumber: number) => {
    if (!session) return;
    const values = localSetValues[exerciseId]?.[setNumber];
    if (!values) return;
    const recordKey = `${exerciseId}-${setNumber}`;
    setRecordingId(recordKey);
    try {
      await apiService.recordSet(session.id, {
        exerciseId,
        setNumber,
        repsCompleted: values.repsCompleted ?? 0,
        weightUsed: values.weightUsed ?? 0,
        rpe: values.rpe ?? 8
      });
      setRecordedSets(prev => ({
        ...prev,
        [exerciseId]: { ...(prev[exerciseId] || {}), [setNumber]: true }
      }));
    } catch (err) {
      alert('Issue syncing with server. Progress is saved locally.');
    } finally {
      setRecordingId(null);
    }
  };

  const handleValueChange = (exerciseId: string, setNumber: number, field: keyof SetRecord, value: number) => {
    setLocalSetValues(prev => ({
      ...prev,
      [exerciseId]: {
        ...prev[exerciseId],
        [setNumber]: { ...prev[exerciseId][setNumber], [field]: value }
      }
    }));
  };

  const handleFinish = async () => {
    if (!session) return;
    if (!confirm("Are you sure you want to finish and log this workout?")) return;
    setCompleting(true);
    try {
      await apiService.completeSession(session.id, notes);
      const completedStr = localStorage.getItem('completed_today');
      const completed = completedStr ? JSON.parse(completedStr) : [];
      if (!completed.includes(session.workoutId)) {
        completed.push(session.workoutId);
        localStorage.setItem('completed_today', JSON.stringify(completed));
      }
      localStorage.removeItem('activeSession');
      await dbService.clearProgress(session.id);
      navigate('/', { replace: true });
    } catch (err) {
      alert('Could not sync completion. Your local progress is still safe.');
    } finally {
      setCompleting(false);
    }
  };

  if (!rehydrated || !session) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#F2F2F7]">
        <div className="w-8 h-8 border-2 border-slate-200 border-t-[#1C1C1E] rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F2F2F7] pb-40">
      <div className="bg-white/90 backdrop-blur-xl sticky top-0 z-30 px-6 py-4 border-b border-gray-100 flex items-center justify-between">
        <button onClick={() => navigate('/')} className="p-2 -ml-2 text-slate-400 active:bg-slate-50 rounded-full transition-colors">
          <ArrowLeft className="w-6 h-6" />
        </button>
        <div className="text-center">
          <h1 className="font-extrabold text-[17px] text-[#1C1C1E]">{session.workoutName}</h1>
          <div className="flex items-center justify-center space-x-1">
             <p className="text-[11px] text-blue-600 font-bold uppercase tracking-widest">In Progress</p>
             {syncingServer && <RefreshCw className="w-2.5 h-2.5 text-blue-400 animate-spin" />}
          </div>
        </div>
        <div className="w-10 h-10 flex items-center justify-center bg-slate-50 rounded-full">
          <Timer className="w-5 h-5 text-slate-400" />
        </div>
      </div>

      <div className="px-4 py-6 space-y-4">
        {session.exercises.map((exercise: Exercise) => {
          const isExpanded = expandedExercise === exercise.exerciseId;
          const exerciseRecords = recordedSets[exercise.exerciseId] || {};
          const completedCount = Object.keys(exerciseRecords).length;

          return (
            <div key={exercise.exerciseId} className="bg-white rounded-[24px] shadow-sm overflow-hidden transition-all duration-300">
              <button 
                onClick={() => setExpandedExercise(isExpanded ? null : exercise.exerciseId)}
                className="w-full px-6 py-5 flex items-center justify-between text-left"
              >
                <div className="flex-1">
                  <h3 className="font-bold text-[18px] text-[#1C1C1E] leading-tight mb-1">{exercise.exerciseName}</h3>
                  <div className="flex items-center space-x-3">
                    <span className="text-slate-400 text-[13px] font-bold uppercase tracking-tight">
                      {exercise.sets} Sets • {exercise.repRangeMin}-{exercise.repRangeMax} Reps
                    </span>
                    {completedCount > 0 && (
                      <span className="bg-green-100 text-green-700 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold">
                        {completedCount}/{exercise.sets} DONE
                      </span>
                    )}
                  </div>
                </div>
                <div className={`text-slate-300 transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`}>
                  <ChevronDown className="w-6 h-6" />
                </div>
              </button>

              {isExpanded && (
                <div className="px-6 pb-6 border-t border-gray-50 pt-4">
                  <div className="grid grid-cols-5 gap-3 mb-3 px-2 text-center">
                    <div className="text-[11px] font-extrabold text-slate-400 uppercase">Set</div>
                    <div className="text-[11px] font-extrabold text-slate-400 uppercase">KG</div>
                    <div className="text-[11px] font-extrabold text-slate-400 uppercase">Reps</div>
                    <div className="text-[11px] font-extrabold text-slate-400 uppercase">RPE</div>
                    <div className="text-[11px] font-extrabold text-slate-400 uppercase">Log</div>
                  </div>

                  <div className="space-y-3">
                    {Array.from({ length: exercise.sets }).map((_, i) => {
                      const setNum = i + 1;
                      const isRecorded = exerciseRecords[setNum];
                      const currentVals = localSetValues[exercise.exerciseId]?.[setNum] || {};
                      const isLogging = recordingId === `${exercise.exerciseId}-${setNum}`;

                      return (
                        <div key={setNum} className={`grid grid-cols-5 gap-3 items-center p-1.5 rounded-2xl transition-all ${isRecorded ? 'bg-green-50' : 'bg-slate-50'}`}>
                          <div className="text-center font-extrabold text-slate-400 text-[15px]">{setNum}</div>
                          <input
                            type="number"
                            inputMode="decimal"
                            disabled={isRecorded}
                            value={currentVals.weightUsed ?? ''}
                            onChange={(e) => handleValueChange(exercise.exerciseId, setNum, 'weightUsed', parseFloat(e.target.value) || 0)}
                            className="bg-white border-0 rounded-xl py-2.5 text-center font-bold text-[15px] shadow-sm focus:ring-2 focus:ring-[#1C1C1E] disabled:opacity-50 disabled:bg-transparent"
                            placeholder="0"
                          />
                          <input
                            type="number"
                            inputMode="numeric"
                            disabled={isRecorded}
                            value={currentVals.repsCompleted ?? ''}
                            onChange={(e) => handleValueChange(exercise.exerciseId, setNum, 'repsCompleted', parseInt(e.target.value) || 0)}
                            className="bg-white border-0 rounded-xl py-2.5 text-center font-bold text-[15px] shadow-sm focus:ring-2 focus:ring-[#1C1C1E] disabled:opacity-50 disabled:bg-transparent"
                            placeholder="0"
                          />
                          <input
                            type="number"
                            inputMode="numeric"
                            disabled={isRecorded}
                            value={currentVals.rpe ?? ''}
                            onChange={(e) => handleValueChange(exercise.exerciseId, setNum, 'rpe', parseInt(e.target.value) || 0)}
                            className="bg-white border-0 rounded-xl py-2.5 text-center font-bold text-[15px] shadow-sm focus:ring-2 focus:ring-[#1C1C1E] disabled:opacity-50 disabled:bg-transparent"
                            placeholder="8"
                          />
                          <button
                            onClick={() => handleRecordSet(exercise.exerciseId, setNum)}
                            disabled={isRecorded || isLogging}
                            className={`flex items-center justify-center p-2 rounded-xl transition-all ${isRecorded ? 'text-green-600 bg-white shadow-sm scale-110' : 'text-slate-300 bg-white shadow-sm active:scale-90'}`}
                          >
                            {isLogging ? (
                              <div className="w-5 h-5 border-2 border-slate-200 border-t-[#1C1C1E] rounded-full animate-spin"></div>
                            ) : (
                              <CheckCircle2 className={`w-6 h-6 ${isRecorded ? 'fill-green-600 text-white border-none' : ''}`} />
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}

        <div className="bg-white rounded-[24px] shadow-sm p-6 mb-10">
          <div className="flex items-center space-x-2 mb-3">
            <AlertCircle className="w-4 h-4 text-slate-400" />
            <h4 className="font-bold text-[16px] text-[#1C1C1E]">Session Notes</h4>
          </div>
          <textarea
            placeholder="Add notes about form or personal records..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full bg-slate-50 border-0 rounded-2xl p-4 text-[15px] font-medium focus:ring-2 focus:ring-[#1C1C1E] min-h-[120px]"
          />
        </div>
      </div>

      <div className="fixed bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-[#F2F2F7] via-[#F2F2F7] to-transparent z-40">
        <button
          onClick={handleFinish}
          disabled={completing}
          className="w-full max-w-lg mx-auto bg-[#1C1C1E] text-white rounded-[24px] py-4 font-extrabold text-[17px] shadow-xl flex items-center justify-center space-x-3 active:scale-[0.98] transition-all disabled:opacity-50"
        >
          {completing ? (
            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
          ) : (
            <>
              <Save className="w-5 h-5" />
              <span>Complete Session</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};

export default WorkoutTracker;
