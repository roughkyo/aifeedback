import { useState, FormEvent, ChangeEvent } from "react";
import { Plus, Trash2, Save, X, Wand2, Loader2, UploadCloud, FileCheck } from "lucide-react";
import mammoth from "mammoth";
import { Task, RubricItem, PerfectSample } from "../types";
import { generateRubric } from "../services/gemini";

interface TaskFormProps {
  initialTask?: Task;
  onSave: (task: Task) => void;
  onCancel: () => void;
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

export function TaskForm({ initialTask, onSave, onCancel }: TaskFormProps) {
  const [name, setName] = useState(initialTask?.name || "");
  const [description, setDescription] = useState(initialTask?.description || "");
  const [rubric, setRubric] = useState<RubricItem[]>(
    initialTask?.rubric || [{ id: crypto.randomUUID(), name: "", description: "", maxScore: 10 }]
  );
  const [perfectSamples, setPerfectSamples] = useState<PerfectSample[]>(
    initialTask?.perfectSamples || ((initialTask as any)?.perfectSample ? [(initialTask as any).perfectSample] : [])
  );
  const [isGeneratingRubric, setIsGeneratingRubric] = useState(false);
  const [isUploadingSample, setIsUploadingSample] = useState(false);

  const handleGenerateRubric = async () => {
    if (!description.trim()) {
      alert("먼저 문제 설명을 입력해주세요. 문제 설명을 바탕으로 루브릭을 추천해 드립니다.");
      return;
    }
    setIsGeneratingRubric(true);
    try {
      const generated = await generateRubric(description);
      const newRubric = generated.map(item => ({
        ...item,
        id: crypto.randomUUID()
      }));
      setRubric(newRubric);
    } catch (error) {
      console.error(error);
      alert("루브릭 생성 중 오류가 발생했습니다.");
    } finally {
      setIsGeneratingRubric(false);
    }
  };

  const handleSampleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    if (perfectSamples.length >= 3) {
      alert("만점 샘플은 최대 3개까지만 업로드할 수 있습니다.");
      return;
    }

    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingSample(true);
    try {
      const name = file.name.toLowerCase();
      let newSample: PerfectSample;
      if (name.endsWith('.pdf')) {
        const base64 = await fileToBase64(file);
        newSample = { name: file.name, type: 'pdf', data: base64 };
      } else if (name.endsWith('.docx')) {
        const arrayBuffer = await file.arrayBuffer();
        const result = await mammoth.extractRawText({ arrayBuffer });
        newSample = { name: file.name, type: 'text', data: result.value };
      } else {
        const text = await file.text();
        newSample = { name: file.name, type: 'text', data: text };
      }
      setPerfectSamples(prev => [...prev, newSample]);
    } catch (error) {
      console.error(error);
      alert("샘플 파일을 처리하는 중 오류가 발생했습니다.");
    } finally {
      setIsUploadingSample(false);
    }
  };

  const handleAddRubricItem = () => {
    setRubric([...rubric, { id: crypto.randomUUID(), name: "", description: "", maxScore: 10 }]);
  };

  const handleRemoveRubricItem = (id: string) => {
    setRubric(rubric.filter((item) => item.id !== id));
  };

  const handleUpdateRubricItem = (id: string, field: keyof RubricItem, value: string | number) => {
    setRubric(
      rubric.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return alert("과제명을 입력해주세요.");
    if (rubric.length === 0) return alert("최소 1개의 채점 기준이 필요합니다.");
    if (rubric.some((r) => !r.name.trim() || !r.description.trim())) {
      return alert("채점 기준의 이름과 설명을 모두 입력해주세요.");
    }

    onSave({
      id: initialTask?.id || crypto.randomUUID(),
      name,
      description,
      rubric,
      perfectSamples,
      createdAt: initialTask?.createdAt || Date.now(),
    });
  };

  return (
    <div className="max-w-3xl mx-auto p-6 bg-white rounded-xl shadow-sm border border-zinc-200">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-semibold text-zinc-800">
          {initialTask ? "과제 수정하기" : "새 과제 만들기"}
        </h2>
        <button onClick={onCancel} className="text-zinc-400 hover:text-zinc-600">
          <X className="w-5 h-5" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-zinc-700 mb-1">
              과제명
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="예: 조선 후기 실학의 의의"
              className="w-full px-3 py-2 border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-zinc-700 mb-1">
              문제 설명
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="학생들에게 제시된 문제나 지시사항을 입력하세요."
              rows={3}
              className="w-full px-3 py-2 border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-3">
            <label className="block text-sm font-medium text-zinc-700">
              채점 기준 (Rubric)
            </label>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={handleGenerateRubric}
                disabled={isGeneratingRubric || !name.trim() || !description.trim()}
                title={(!name.trim() || !description.trim()) ? "AI 루브릭 추천을 받기 위해서는 과제명과 문제 설명이 작성되어야 합니다." : "AI가 문제 설명을 바탕으로 채점 기준표를 추천합니다."}
                className="flex items-center gap-1 text-sm text-amber-600 hover:text-amber-700 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isGeneratingRubric ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
                AI 루브릭 추천받기
              </button>
              <button
                type="button"
                onClick={handleAddRubricItem}
                className="flex items-center gap-1 text-sm text-indigo-600 hover:text-indigo-700 font-medium"
              >
                <Plus className="w-4 h-4" />
                항목 추가
              </button>
            </div>
          </div>
          
          <div className="space-y-3">
            {rubric.map((item, index) => (
              <div key={item.id} className="p-4 bg-zinc-50 rounded-lg border border-zinc-200 flex gap-4">
                <div className="flex-1 space-y-3">
                  <div className="flex gap-3">
                    <div className="flex-1">
                      <input
                        type="text"
                        value={item.name}
                        onChange={(e) => handleUpdateRubricItem(item.id, "name", e.target.value)}
                        placeholder="평가 항목 (예: 논리성)"
                        className="w-full px-3 py-1.5 text-sm border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div className="w-24">
                      <input
                        type="number"
                        value={item.maxScore}
                        onChange={(e) => handleUpdateRubricItem(item.id, "maxScore", Number(e.target.value))}
                        min="1"
                        placeholder="배점"
                        className="w-full px-3 py-1.5 text-sm border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>
                  <textarea
                    value={item.description}
                    onChange={(e) => handleUpdateRubricItem(item.id, "description", e.target.value)}
                    placeholder="해당 항목의 만점 기준을 상세히 적어주세요."
                    rows={2}
                    className="w-full px-3 py-1.5 text-sm border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                {rubric.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveRubricItem(item.id)}
                    className="text-zinc-400 hover:text-red-500 mt-1"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="pt-4 border-t border-zinc-100">
          <label className="block text-sm font-medium text-zinc-700 mb-1">
            만점 샘플 업로드 <span className="text-zinc-400 font-normal">(최대 3개, 선택사항)</span>
          </label>
          <p className="text-xs text-zinc-500 mb-3">
            만점에 가까운 예시 답안을 최대 3개까지 업로드할 수 있습니다. AI가 이를 참고하여 채점의 정확도와 신뢰도를 크게 높일 수 있습니다. (.pdf, .docx, .txt)
          </p>
          
          <div className="flex flex-col gap-3">
            {perfectSamples.length < 3 && (
              <label className="flex items-center justify-center gap-2 px-4 py-2 bg-zinc-50 border border-zinc-300 rounded-lg cursor-pointer hover:bg-zinc-100 transition-colors text-sm font-medium text-zinc-700 w-fit">
                {isUploadingSample ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <UploadCloud className="w-4 h-4" />
                )}
                샘플 파일 선택 ({perfectSamples.length}/3)
                <input type="file" className="hidden" accept=".pdf,.docx,.txt,.csv" onChange={handleSampleUpload} disabled={isUploadingSample} />
              </label>
            )}
            
            {perfectSamples.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-1">
                {perfectSamples.map((sample, idx) => (
                  <div key={idx} className="flex items-center gap-2 text-sm text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-md border border-emerald-100">
                    <FileCheck className="w-4 h-4" />
                    <span className="font-medium truncate max-w-[200px]">{sample.name}</span>
                    <button
                      type="button"
                      onClick={() => setPerfectSamples(prev => prev.filter((_, i) => i !== idx))}
                      className="ml-1 text-emerald-400 hover:text-emerald-600"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="pt-4 flex justify-end gap-3 border-t border-zinc-100">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 rounded-lg transition-colors"
          >
            취소
          </button>
          <button
            type="submit"
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors"
          >
            <Save className="w-4 h-4" />
            저장하기
          </button>
        </div>
      </form>
    </div>
  );
}
