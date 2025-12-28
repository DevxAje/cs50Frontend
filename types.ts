
export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  splitType: number;
  currentPhase: number;
  currentWeek: number;
}

export interface Exercise {
  exerciseId: string;
  exerciseName: string;
  sets: number;
  repRangeMin: number;
  repRangeMax: number;
  isWarmup: boolean;
}

export interface Workout {
  id: string;
  dayNumber: number;
  workoutName: string;
  exercises: Exercise[];
}

export interface WorkoutPlan {
  currentPhase: number;
  currentWeek: number;
  splitType: number;
  workouts: Workout[];
}

export interface Session {
  id: string;
  startedAt: string;
  workoutName: string;
  exercises: Exercise[];
}

export interface SetRecord {
  id: string;
  setNumber: number;
  repsCompleted: number;
  weightUsed: number;
  rpe: number;
}
