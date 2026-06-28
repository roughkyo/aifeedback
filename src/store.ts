import { useState, useEffect } from 'react';
import { Task, Evaluation } from './types';

const TASKS_KEY = 'ai_feedbacker_tasks';
const EVALS_KEY = 'ai_feedbacker_evals';
const API_COUNT_KEY = 'ai_feedbacker_api_count';
const API_DATE_KEY = 'ai_feedbacker_api_date';

export function useStore() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [evaluations, setEvaluations] = useState<Evaluation[]>([]);
  const [apiCallCount, setApiCallCount] = useState(0);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const storedTasks = localStorage.getItem(TASKS_KEY);
    const storedEvals = localStorage.getItem(EVALS_KEY);
    if (storedTasks) setTasks(JSON.parse(storedTasks));
    if (storedEvals) setEvaluations(JSON.parse(storedEvals));

    const currentMonth = new Date().toISOString().slice(0, 7); // YYYY-MM
    const storedDate = localStorage.getItem(API_DATE_KEY);
    if (storedDate === currentMonth) {
      const storedCount = localStorage.getItem(API_COUNT_KEY);
      if (storedCount) setApiCallCount(Number(storedCount));
    } else {
      localStorage.setItem(API_DATE_KEY, currentMonth);
      localStorage.setItem(API_COUNT_KEY, '0');
    }

    setIsLoaded(true);
  }, []);

  useEffect(() => {
    if (isLoaded) {
      localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
      localStorage.setItem(EVALS_KEY, JSON.stringify(evaluations));
      localStorage.setItem(API_COUNT_KEY, apiCallCount.toString());
    }
  }, [tasks, evaluations, apiCallCount, isLoaded]);

  const addTask = (task: Task) => setTasks((prev) => [...prev, task]);
  const updateTask = (task: Task) => setTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)));
  const deleteTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
    setEvaluations((prev) => prev.filter((e) => e.taskId !== id));
  };

  const addEvaluations = (newEvaluations: Evaluation[]) => setEvaluations((prev) => [...prev, ...newEvaluations]);
  const deleteEvaluation = (id: string) => setEvaluations((prev) => prev.filter((e) => e.id !== id));
  const clearEvaluationsForTask = (taskId: string) => setEvaluations((prev) => prev.filter((e) => e.taskId !== taskId));
  
  const incrementApiCall = () => setApiCallCount((prev) => prev + 1);

  return {
    tasks,
    evaluations,
    apiCallCount,
    addTask,
    updateTask,
    deleteTask,
    addEvaluations,
    deleteEvaluation,
    clearEvaluationsForTask,
    incrementApiCall,
  };
}
