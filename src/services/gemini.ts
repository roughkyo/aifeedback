import { GoogleGenAI, Type } from "@google/genai";
import { Task, Evaluation, RubricItem } from "../types";

export interface ProcessedFile {
  name: string;
  type: 'pdf' | 'text';
  data: string; // base64 for pdf, raw text for text
}

export async function generateRubric(description: string): Promise<Omit<RubricItem, 'id'>[]> {
  const customKey = localStorage.getItem("CUSTOM_GEMINI_API_KEY");
  const apiKey = customKey || process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("API Key is missing");
  
  const ai = new GoogleGenAI({ apiKey });
  const systemInstruction = "당신은 교육 평가 전문가입니다. 주어진 과제 설명을 바탕으로 평가 루브릭(채점 기준표)을 3~5개 항목으로 생성하세요. 각 항목의 만점(maxScore)의 합은 100점이 되도록 하거나 적절히 배분하세요.";
  
  const response = await ai.models.generateContent({
    model: "gemini-3.5-flash",
    contents: `[과제 설명]:\n${description}`,
    config: {
      systemInstruction,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING, description: "평가 항목 이름 (예: 창의성, 논리성)" },
            description: { type: Type.STRING, description: "평가 항목에 대한 상세 설명 및 채점 기준" },
            maxScore: { type: Type.NUMBER, description: "이 항목의 만점" }
          },
          required: ["name", "description", "maxScore"]
        }
      }
    }
  });

  const text = response.text;
  if (!text) throw new Error("No response from Gemini API");

  return JSON.parse(text);
}

async function extractAnswersFromFiles(ai: GoogleGenAI, files: ProcessedFile[]): Promise<any[]> {
  const parts: any[] = [{ text: "아래 제공된 파일들에서 각 학생의 학번(있는 경우), 이름, 서술형 답안 원문을 추출하세요." }];
  
  for (const file of files) {
    parts.push({ text: `\n--- 파일 시작: ${file.name} ---\n` });
    if (file.type === 'pdf') {
      parts.push({
        inlineData: {
          mimeType: 'application/pdf',
          data: file.data
        }
      });
    } else {
      parts.push({ text: file.data });
    }
    parts.push({ text: `\n--- 파일 끝: ${file.name} ---\n` });
  }

  const response = await ai.models.generateContent({
    model: "gemini-3.1-flash-lite",
    contents: { parts },
    config: {
      systemInstruction: "당신은 문서 추출기입니다. 학생들의 제출 파일에서 학번, 이름, 그리고 답안 원문을 누락 없이 정확하게 추출하세요.",
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        description: "추출된 학생 답안 목록",
        items: {
          type: Type.OBJECT,
          properties: {
            studentId: { type: Type.STRING, description: "학생의 학번 (찾을 수 없는 경우 빈 문자열)" },
            studentName: { type: Type.STRING, description: "학생 이름" },
            answer: { type: Type.STRING, description: "추출된 학생의 답안 원문 전체" }
          },
          required: ["studentName", "answer"]
        }
      }
    }
  });

  const text = response.text;
  if (!text) throw new Error("No response from Gemini API during text extraction");

  return JSON.parse(text);
}

export async function evaluateBulkAnswers(
  task: Task,
  files: ProcessedFile[]
): Promise<Omit<Evaluation, 'id' | 'taskId' | 'createdAt'>[]> {
  const customKey = localStorage.getItem("CUSTOM_GEMINI_API_KEY");
  const apiKey = customKey || process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("API Key is missing");

  const ai = new GoogleGenAI({ apiKey });

  // 1단계: Gemini 3.1 Flash-Lite를 사용하여 파일에서 학생 답안 추출
  const extractedAnswers = await extractAnswersFromFiles(ai, files);

  // 2단계: Gemini 3.5 Flash를 사용하여 채점 및 피드백 작성
  const rubricText = task.rubric
    .map((r) => `- [ID: ${r.id}] ${r.name} (Max Score: ${r.maxScore}): ${r.description}`)
    .join("\n");

  const systemInstruction = `
[역할]: 당신은 엄격하고 공정한 전문 교사입니다.
[작업]:
1. 제공된 학생들의 텍스트 답안을 채점 기준표(Rubric)에 따라 채점하세요.
2. 모든 학생들의 답안을 서로 비교하여 표절율(0~100%)을 계산하세요. (다른 학생의 답안과 문장 구조나 내용이 매우 유사할수록 높은 표절율 부여)
3. 각 학생별로 채점 결과, 표절율, 그리고 피드백을 JSON 배열로 반환하세요.
4. 만점이 아닌 경우 반드시 감점 사유(deductionReason)를 포함하세요. 어떤 영역에서 감점되었고 그 이유가 무엇인지 객관적으로 채점자와 학습자 모두 이해될 수 있도록 직관적이고 핵심적인 단어로 표시하세요. (예: "독창적인 아이디어 부족") 만점일 경우 빈 문자열을 반환하세요.
`;

  let promptText = `
[문제 설명]:
${task.description}

[채점 기준표]:
${rubricText}
`;

  const samples = task.perfectSamples || ((task as any).perfectSample ? [(task as any).perfectSample] : []);

  if (samples.length > 0) {
    promptText += `
[만점 샘플 (참고용)]:
아래는 이 과제의 만점에 가까운 예시 답안들입니다. 채점 시 이 샘플들의 수준과 방향성을 기준으로 삼아 채점의 정확도와 신뢰도를 높이세요.
`;
    samples.forEach((sample, index) => {
      promptText += `\n--- 만점 샘플 ${index + 1} 시작: ${sample.name} ---\n${sample.data}\n--- 만점 샘플 ${index + 1} 끝 ---\n`;
    });
  }

  promptText += `
[추출된 학생들의 답안]:
${JSON.stringify(extractedAnswers, null, 2)}
`;

  const response = await ai.models.generateContent({
    model: "gemini-3.5-flash",
    contents: promptText,
    config: {
      systemInstruction,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        description: "학생별 채점 결과 목록",
        items: {
          type: Type.OBJECT,
          properties: {
            studentId: { type: Type.STRING, description: "학생의 학번 (찾을 수 없는 경우 빈 문자열)" },
            studentName: { type: Type.STRING, description: "학생 이름" },
            answer: { type: Type.STRING, description: "학생의 답안 원문 요약 또는 전체" },
            scores: {
              type: Type.ARRAY,
              description: "각 채점 기준 항목별 점수 및 이유",
              items: {
                type: Type.OBJECT,
                properties: {
                  rubricItemId: { type: Type.STRING, description: "채점 기준 항목의 ID" },
                  score: { type: Type.NUMBER, description: "부여된 점수" },
                  reasoning: { type: Type.STRING, description: "점수 부여 이유" },
                  deductionReason: { type: Type.STRING, description: "감점 사유 (만점일 경우 빈 문자열)" },
                },
                required: ["rubricItemId", "score", "reasoning"],
              },
            },
            totalScore: { type: Type.NUMBER, description: "총합 점수" },
            plagiarismRate: { type: Type.NUMBER, description: "표절율 (0~100)" },
            feedback: { type: Type.STRING, description: "종합 개선점 및 피드백" },
          },
          required: ["studentName", "answer", "scores", "totalScore", "plagiarismRate", "feedback"],
        },
      },
    },
  });

  const text = response.text;
  if (!text) throw new Error("No response from Gemini API");

  return JSON.parse(text);
}
