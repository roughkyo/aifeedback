import { Plus, BookOpen, Activity, Copy } from "lucide-react";
import { Task } from "../types";
import { cn } from "../utils";

interface SidebarProps {
  tasks: Task[];
  activeTaskId: string | null;
  apiCallCount: number;
  onSelectTask: (id: string) => void;
  onCreateTask: () => void;
  onDuplicateTask: (id: string) => void;
}

export function Sidebar({ tasks, activeTaskId, apiCallCount, onSelectTask, onCreateTask, onDuplicateTask }: SidebarProps) {
  // Gemini 3.0 Flash Preview Free Tier limit is 5,000 requests per month (based on grounding limits)
  const MAX_FREE_CALLS = 5000;
  const remainingCalls = Math.max(0, MAX_FREE_CALLS - apiCallCount);
  const usagePercentage = Math.min(100, (apiCallCount / MAX_FREE_CALLS) * 100);

  return (
    <div className="w-64 bg-zinc-50 border-r border-zinc-200 h-screen flex flex-col">
      <div className="p-4 border-b border-zinc-200 flex items-center justify-between">
        <h1 className="font-semibold text-zinc-800 flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-indigo-600" />
          AI-Feedbacker
        </h1>
      </div>
      
      <div className="p-4">
        <button
          onClick={onCreateTask}
          className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
        >
          <Plus className="w-4 h-4" />
          새 과제 만들기
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        <div className="px-2 pb-2 text-xs font-semibold text-zinc-500 uppercase tracking-wider">
          과제 목록
        </div>
        {tasks.length === 0 ? (
          <div className="px-2 py-4 text-sm text-zinc-500 text-center">
            등록된 과제가 없습니다.
          </div>
        ) : (
          tasks.map((task) => (
            <div key={task.id} className="group flex items-center relative">
              <button
                onClick={() => onSelectTask(task.id)}
                className={cn(
                  "w-full text-left px-3 py-2 rounded-md text-sm transition-colors truncate pr-8",
                  activeTaskId === task.id
                    ? "bg-indigo-50 text-indigo-700 font-medium"
                    : "text-zinc-600 hover:bg-zinc-100"
                )}
              >
                {task.name}
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); onDuplicateTask(task.id); }}
                className="absolute right-2 p-1 text-zinc-400 hover:text-indigo-600 opacity-0 group-hover:opacity-100 transition-opacity"
                title="과제 복사"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            </div>
          ))
        )}
      </div>

      {/* API Usage Section */}
      <div className="p-4 border-t border-zinc-200 bg-white">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">
          <Activity className="w-4 h-4" />
          이번 달 API 사용량
        </div>
        <div className="space-y-3">
          <div className="flex justify-between items-center text-sm">
            <span className="text-zinc-600">호출 횟수</span>
            <span className="font-medium text-zinc-900">{apiCallCount}회</span>
          </div>
          <div className="flex justify-between items-center text-sm">
            <span className="text-zinc-600">남은 무료 호출</span>
            <span className="font-medium text-indigo-600">{remainingCalls}회</span>
          </div>
          <div className="w-full bg-zinc-100 rounded-full h-2 overflow-hidden">
            <div 
              className={cn(
                "h-full rounded-full transition-all duration-500",
                usagePercentage > 90 ? "bg-red-500" : usagePercentage > 75 ? "bg-amber-500" : "bg-indigo-500"
              )} 
              style={{ width: `${usagePercentage}%` }}
            />
          </div>
          <p className="text-[10px] text-zinc-400 leading-tight">
            * Gemini 3.0 Flash 프리뷰 무료 티어(월 5,000회) 기준 로컬 추정치이며, 실제 과금 기준과 다를 수 있습니다.
          </p>
        </div>
      </div>
    </div>
  );
}
