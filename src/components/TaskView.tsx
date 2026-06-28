import { useState, DragEvent, useEffect } from "react";
import { UploadCloud, Loader2, Trash2, FileText, AlertTriangle, Download, Edit } from "lucide-react";
import mammoth from "mammoth";
import { Task, Evaluation } from "../types";
import { evaluateBulkAnswers, ProcessedFile } from "../services/gemini";

interface TaskViewProps {
  task: Task;
  evaluations: Evaluation[];
  onAddEvaluations: (evaluations: Evaluation[]) => void;
  onDeleteTask: (id: string) => void;
  onEditTask: () => void;
  onClearEvaluations: () => void;
  incrementApiCall: () => void;
}

const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(',')[1];
      resolve(base64);
    };
    reader.onerror = error => reject(error);
  });
};

export function TaskView({ task, evaluations, onAddEvaluations, onDeleteTask, onEditTask, onClearEvaluations, incrementApiCall }: TaskViewProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [evalStage, setEvalStage] = useState<string>("");
  const [estimatedTime, setEstimatedTime] = useState<number>(0);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  useEffect(() => {
    let timer: number;
    if (isEvaluating && estimatedTime > 0) {
      timer = window.setInterval(() => {
        setEstimatedTime(prev => Math.max(0, prev - 1));
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [isEvaluating, estimatedTime]);

  const totalMaxScore = task.rubric.reduce((sum, item) => sum + item.maxScore, 0);

  const handleDragOver = (e: DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = async (e: DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    const files = Array.from(e.dataTransfer.files) as File[];
    if (files.length === 0) return;

    if (files.length > 30) {
      setError("한 번에 최대 30개의 파일만 업로드할 수 있습니다.");
      return;
    }

    const estimatedSecs = files.length * 3 + 15;
    setEstimatedTime(estimatedSecs);
    setIsEvaluating(true);
    setError(null);

    try {
      setEvalStage("학생 활동지 텍스트 추출 중...");
      const processedFiles: ProcessedFile[] = await Promise.all(
        files.map(async (file) => {
          const name = file.name.toLowerCase();
          if (name.endsWith('.pdf')) {
            const base64 = await fileToBase64(file);
            return { name: file.name, type: 'pdf', data: base64 };
          } else if (name.endsWith('.docx')) {
            const arrayBuffer = await file.arrayBuffer();
            const result = await mammoth.extractRawText({ arrayBuffer });
            return { name: file.name, type: 'text', data: result.value };
          } else {
            const text = await file.text();
            return { name: file.name, type: 'text', data: text };
          }
        })
      );

      setEvalStage("Gemini 모델 호출 및 채점 중...");
      incrementApiCall(); // API 호출 카운트를 즉각 업데이트하여 사이드바에 반영
      const results = await evaluateBulkAnswers(task, processedFiles);

      setEvalStage("모델 결과 정리 중...");
      const newEvals = results.map(r => ({
        ...r,
        id: crypto.randomUUID(),
        taskId: task.id,
        createdAt: Date.now()
      }));
      onAddEvaluations(newEvals);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "파일을 처리하거나 채점하는 중 오류가 발생했습니다.");
    } finally {
      setIsEvaluating(false);
      setEvalStage("");
    }
  };

  const exportToCSV = () => {
    const headers = ['학번', '학생 이름', '총점', ...task.rubric.map(r => r.name), '표절율(%)', '피드백', '감점사유'];
    const rows = sortedEvaluations.map(e => {
      const rubricScores = task.rubric.map(r => {
        const scoreObj = e.scores.find(s => s.rubricItemId === r.id);
        return scoreObj ? scoreObj.score : 0;
      });
      const deductionReasons = e.scores
        .filter(s => s.deductionReason)
        .map(s => {
          const rubricName = task.rubric.find(r => r.id === s.rubricItemId)?.name || '';
          return `[${rubricName}] ${s.deductionReason}`;
        })
        .join('\n');
      return [
        e.studentId || '',
        e.studentName,
        e.totalScore,
        ...rubricScores,
        e.plagiarismRate,
        `"${e.feedback.replace(/"/g, '""')}"`,
        `"${deductionReasons.replace(/"/g, '""')}"`
      ].join(',');
    });
    
    const csvContent = [headers.join(','), ...rows].join('\n');
    // \uFEFF is the BOM (Byte Order Mark) to ensure Excel/Google Sheets reads UTF-8 correctly
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${task.name}_채점결과.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const sortedEvaluations = [...evaluations].sort((a, b) => {
    if (a.studentId && b.studentId) {
      return a.studentId.localeCompare(b.studentId);
    }
    if (a.studentId) return -1;
    if (b.studentId) return 1;
    return a.studentName.localeCompare(b.studentName);
  });

  return (
    <div className="flex-1 flex flex-col h-screen overflow-hidden bg-white">
      <header className="px-8 py-6 border-b border-zinc-200 bg-white sticky top-0 z-10 flex justify-between items-start">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900 tracking-tight">{task.name}</h1>
          <p className="text-sm text-zinc-500 mt-1 max-w-2xl">{task.description}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onEditTask}
            className="p-2 text-purple-600 hover:text-purple-700 hover:bg-purple-50 rounded-lg transition-colors"
            title="과제 수정"
          >
            <Edit className="w-10 h-10" />
          </button>
          {showDeleteConfirm ? (
            <div className="flex items-center gap-2 bg-red-50 px-3 py-1.5 rounded-lg border border-red-100">
              <span className="text-sm text-red-600 font-medium">과제를 삭제할까요?</span>
              <button
                onClick={() => onDeleteTask(task.id)}
                className="px-2 py-1 bg-red-600 text-white hover:bg-red-700 rounded-md text-xs font-medium transition-colors"
              >
                확인
              </button>
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="px-2 py-1 bg-white text-zinc-700 hover:bg-zinc-50 border border-zinc-200 rounded-md text-xs font-medium transition-colors"
              >
                취소
              </button>
            </div>
          ) : (
            <button
              onClick={() => setShowDeleteConfirm(true)}
              className="p-2 text-zinc-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
              title="과제 삭제"
            >
              <Trash2 className="w-5 h-5" />
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 overflow-y-auto p-8 bg-zinc-50/50">
        <div className="max-w-6xl mx-auto space-y-8">
          
          {/* Dropzone */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`relative border-2 border-dashed rounded-2xl p-12 text-center transition-colors ${
              isDragging 
                ? "border-indigo-500 bg-indigo-50" 
                : "border-zinc-300 bg-white hover:border-indigo-400 hover:bg-zinc-50"
            }`}
          >
            {isEvaluating ? (
              <div className="flex flex-col items-center justify-center space-y-4">
                <Loader2 className="w-12 h-12 text-indigo-600 animate-spin" />
                <div className="text-lg font-medium text-zinc-800">AI가 학생들의 답안을 분석하고 채점 중입니다...</div>
                
                <div className="flex flex-col items-center gap-3 mt-6 bg-indigo-50/80 px-8 py-5 rounded-2xl border border-indigo-100 min-w-[320px]">
                  <div className="flex items-center gap-2 text-indigo-700 font-semibold">
                    <span className="relative flex h-3 w-3">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-3 w-3 bg-indigo-500"></span>
                    </span>
                    현재 작업 단계: {evalStage}
                  </div>
                  <div className="text-sm font-medium text-indigo-600/80 bg-white px-4 py-1.5 rounded-full shadow-sm border border-indigo-50">
                    예상 소요시간: {Math.floor(estimatedTime / 60) > 0 ? `${Math.floor(estimatedTime / 60)}분 ` : ''}{estimatedTime % 60}초
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center space-y-4 pointer-events-none">
                <div className="w-16 h-16 bg-indigo-100 text-indigo-600 rounded-full flex items-center justify-center mb-2">
                  <UploadCloud className="w-8 h-8" />
                </div>
                <h3 className="text-xl font-semibold text-zinc-800">학생 답안 파일 드래그 앤 드롭</h3>
                <p className="text-zinc-500 max-w-md mx-auto">
                  학생들의 답안 파일(.pdf, .docx, .txt 등)을 이곳에 끌어다 놓으세요. 여러 파일을 한 번에 업로드할 수 있습니다 (최대 30개). AI가 자동으로 학생을 분류하고 채점과 표절 검사를 진행합니다.
                </p>
              </div>
            )}
          </div>

          {error && (
            <div className="p-4 bg-red-50 text-red-700 rounded-xl border border-red-100 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
              <div>
                <h4 className="font-medium">오류 발생</h4>
                <p className="text-sm mt-1 opacity-90">{error}</p>
              </div>
            </div>
          )}

          {/* Results Table */}
          {evaluations.length > 0 && (
            <div className="bg-white rounded-xl border border-zinc-200 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-zinc-200 bg-zinc-50 flex justify-between items-center">
                <h3 className="font-semibold text-zinc-800 flex items-center gap-2">
                  <FileText className="w-5 h-5 text-indigo-600" />
                  채점 결과 ({evaluations.length}명)
                </h3>
                <div className="flex items-center gap-2">
                  {showClearConfirm ? (
                    <div className="flex items-center gap-2 bg-red-50 px-3 py-1.5 rounded-lg border border-red-100">
                      <span className="text-sm text-red-600 font-medium">정말 일괄 삭제할까요?</span>
                      <button
                        onClick={() => {
                          onClearEvaluations();
                          setShowClearConfirm(false);
                        }}
                        className="px-3 py-1.5 bg-red-600 text-white hover:bg-red-700 rounded-md text-xs font-medium transition-colors"
                      >
                        확인
                      </button>
                      <button
                        onClick={() => setShowClearConfirm(false)}
                        className="px-3 py-1.5 bg-white text-zinc-700 hover:bg-zinc-50 border border-zinc-200 rounded-md text-xs font-medium transition-colors"
                      >
                        취소
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setShowClearConfirm(true)}
                      className="flex items-center gap-2 px-4 py-2 bg-red-50 text-red-700 hover:bg-red-100 border border-red-200 rounded-lg text-sm font-medium transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                      결과 일괄 삭제
                    </button>
                  )}
                  <button
                    onClick={exportToCSV}
                    className="flex items-center gap-2 px-4 py-2 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 rounded-lg text-sm font-medium transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    구글 시트로 내보내기 (CSV)
                  </button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-500">
                    <tr>
                      <th className="px-6 py-3 font-medium whitespace-nowrap">학번</th>
                      <th className="px-6 py-3 font-medium whitespace-nowrap">학생 이름</th>
                      <th className="px-6 py-3 font-medium whitespace-nowrap">총점</th>
                      {task.rubric.map((r) => (
                        <th key={r.id} className="px-6 py-3 font-medium whitespace-nowrap">
                          {r.name} <span className="text-xs font-normal text-zinc-400">({r.maxScore}점)</span>
                        </th>
                      ))}
                      <th className="px-6 py-3 font-medium whitespace-nowrap">표절율</th>
                      <th className="px-6 py-3 font-medium min-w-[250px]">피드백</th>
                      <th className="px-6 py-3 font-medium min-w-[250px]">감점사유</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {sortedEvaluations.map((evalItem) => (
                      <tr key={evalItem.id} className="hover:bg-zinc-50/50">
                        <td className="px-6 py-4 text-zinc-500 whitespace-nowrap">
                          {evalItem.studentId || '-'}
                        </td>
                        <td className="px-6 py-4 font-medium text-zinc-900 whitespace-nowrap">
                          {evalItem.studentName}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className="font-semibold text-indigo-600">{evalItem.totalScore}</span>
                          <span className="text-zinc-400"> / {totalMaxScore}</span>
                        </td>
                        {task.rubric.map((r) => {
                          const scoreObj = evalItem.scores.find(s => s.rubricItemId === r.id);
                          return (
                            <td key={r.id} className="px-6 py-4 whitespace-nowrap text-zinc-700">
                              <span className="font-medium">{scoreObj?.score || 0}</span>
                              <span className="text-zinc-400 text-xs ml-1">/ {r.maxScore}</span>
                            </td>
                          );
                        })}
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-medium ${
                            evalItem.plagiarismRate >= 50 ? 'bg-red-100 text-red-700' :
                            evalItem.plagiarismRate >= 30 ? 'bg-amber-100 text-amber-700' :
                            'bg-emerald-100 text-emerald-700'
                          }`}>
                            {evalItem.plagiarismRate}%
                          </span>
                        </td>
                        <td className="px-6 py-4 text-zinc-600 min-w-[300px]">
                          {evalItem.feedback}
                        </td>
                        <td className="px-6 py-4 text-zinc-600 min-w-[300px]">
                          {evalItem.scores.filter(s => s.deductionReason).map(s => {
                            const rubricName = task.rubric.find(r => r.id === s.rubricItemId)?.name;
                            return (
                              <div key={s.rubricItemId} className="mb-1 text-sm">
                                <span className="font-semibold text-rose-600">[{rubricName}]</span> {s.deductionReason}
                              </div>
                            );
                          })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
