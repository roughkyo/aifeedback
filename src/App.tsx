import { useState, useEffect } from "react";
import { Sidebar } from "./components/Sidebar";
import { TaskForm } from "./components/TaskForm";
import { TaskView } from "./components/TaskView";
import { useStore } from "./store";
import { Task } from "./types";

export default function App() {
  const { tasks, evaluations, apiCallCount, addTask, updateTask, deleteTask, addEvaluations, clearEvaluationsForTask, incrementApiCall } = useStore();
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [hasKey, setHasKey] = useState(false);
  const [customApiKey, setCustomApiKey] = useState("");

  useEffect(() => {
    const storedKey = localStorage.getItem("CUSTOM_GEMINI_API_KEY");
    if (storedKey) {
      setHasKey(true);
    }
  }, []);

  const handleSaveKey = () => {
    if (customApiKey.trim().length > 0) {
      localStorage.setItem("CUSTOM_GEMINI_API_KEY", customApiKey.trim());
      setHasKey(true);
    }
  };

  const handleDuplicateTask = (taskId: string) => {
    const taskToCopy = tasks.find(t => t.id === taskId);
    if (taskToCopy) {
      const newTask: Task = {
        ...taskToCopy,
        id: crypto.randomUUID(),
        name: `${taskToCopy.name} (복사본)`,
        createdAt: Date.now()
      };
      addTask(newTask);
      setActiveTaskId(newTask.id);
      setIsCreating(false);
      setEditingTask(null);
    }
  };

  const handleSaveTask = (task: Task) => {
    if (editingTask) {
      updateTask(task);
      setEditingTask(null);
    } else {
      addTask(task);
      setActiveTaskId(task.id);
    }
    setIsCreating(false);
  };

  if (!hasKey) {
    return (
      <div className="flex h-screen items-center justify-center bg-zinc-100">
        <div className="bg-white p-8 rounded-xl shadow-sm border border-zinc-200 text-center max-w-md">
          <h2 className="text-2xl font-bold text-zinc-800 mb-4">API키 설정필요</h2>
          <div className="text-zinc-600 mb-6 text-sm text-left space-y-2 bg-zinc-50 p-4 rounded-lg">
            <p>- "AI활용 수행평가 채점 도움받기"어플에 오신걸 활용합니다.</p>
            <p>- AI기능을 활성화 하기 위해 Google Cloud 프로젝트의 API 키를 선택해야 합니다.</p>
            <p>- 유료결제를 하지 않더라도 무료 API키설정을 통해 충분히 AI활용 수행평가 채점 기능을 사용할 수 있습니다.</p>
            <p className="text-xs text-zinc-400 text-right mt-4 pt-2 border-t border-zinc-200">- made by yangphago</p>
          </div>
          
          <div className="space-y-3 mb-6">
            <input
              type="password"
              placeholder="API 키를 입력하세요 (AIzaSy...)"
              value={customApiKey}
              onChange={(e) => setCustomApiKey(e.target.value)}
              className="w-full px-4 py-3 rounded-lg border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            />
            <button
              onClick={handleSaveKey}
              disabled={!customApiKey.trim()}
              className="w-full bg-indigo-600 text-white px-6 py-3 rounded-lg font-medium hover:bg-indigo-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              API 키 저장하고 시작하기
            </button>
          </div>

          <p className="text-xs text-zinc-400 mt-4">
            <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer" className="underline hover:text-indigo-500">
              무료 API 키 발급받기 (Google AI Studio)
            </a>
          </p>
        </div>
      </div>
    );
  }

  const activeTask = tasks.find((t) => t.id === activeTaskId);
  const activeEvaluations = evaluations.filter((e) => e.taskId === activeTaskId);

  return (
    <div className="flex h-screen bg-zinc-100 font-sans text-zinc-900">
      <Sidebar
        tasks={tasks}
        activeTaskId={activeTaskId}
        apiCallCount={apiCallCount}
        onSelectTask={(id) => {
          setActiveTaskId(id);
          setIsCreating(false);
          setEditingTask(null);
        }}
        onCreateTask={() => {
          setIsCreating(true);
          setEditingTask(null);
          setActiveTaskId(null);
        }}
        onDuplicateTask={handleDuplicateTask}
      />
      
      <main className="flex-1 overflow-hidden flex flex-col">
        {isCreating || editingTask ? (
          <div className="flex-1 overflow-y-auto p-8">
            <TaskForm
              initialTask={editingTask || undefined}
              onSave={handleSaveTask}
              onCancel={() => {
                setIsCreating(false);
                setEditingTask(null);
                if (tasks.length > 0 && !activeTaskId) setActiveTaskId(tasks[0].id);
              }}
            />
          </div>
        ) : activeTask ? (
          <TaskView
            task={activeTask}
            evaluations={activeEvaluations}
            onAddEvaluations={addEvaluations}
            onDeleteTask={(id) => {
              deleteTask(id);
              setActiveTaskId(null);
            }}
            onEditTask={() => setEditingTask(activeTask)}
            onClearEvaluations={() => clearEvaluationsForTask(activeTask.id)}
            incrementApiCall={incrementApiCall}
          />
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-zinc-500">
            <div className="w-16 h-16 bg-zinc-200 rounded-full flex items-center justify-center mb-4">
              <svg className="w-8 h-8 text-zinc-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
            </div>
            <p className="text-lg font-medium text-zinc-600">선택된 과제가 없습니다.</p>
            <p className="text-sm mt-1">좌측 메뉴에서 과제를 선택하거나 새 과제를 만들어보세요.</p>
          </div>
        )}
      </main>
    </div>
  );
}
