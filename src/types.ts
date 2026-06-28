export interface RubricItem {
  id: string;
  name: string;
  description: string;
  maxScore: number;
}

export interface PerfectSample {
  name: string;
  type: 'pdf' | 'text';
  data: string;
}

export interface Task {
  id: string;
  name: string;
  description: string;
  rubric: RubricItem[];
  perfectSamples?: PerfectSample[];
  createdAt: number;
}

export interface EvaluationScore {
  rubricItemId: string;
  score: number;
  reasoning: string;
  deductionReason?: string;
}

export interface Evaluation {
  id: string;
  taskId: string;
  studentId?: string;
  studentName: string;
  answer: string;
  scores: EvaluationScore[];
  totalScore: number;
  plagiarismRate: number;
  feedback: string;
  createdAt: number;
}

declare global {
  interface Window {
    aistudio?: {
      hasSelectedApiKey: () => Promise<boolean>;
      openSelectKey: () => Promise<void>;
    };
  }
}
