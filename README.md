# AI-Feedbacker (v2.0)

AI-Feedbacker는 Google Gemini API를 활용하여 사용자의 과제나 문서에 대해 자동으로 피드백을 제공하고 채점을 수행하는 웹 애플리케이션입니다.

## 기능

- **다중 파일 평가 (Bulk Evaluation)**: 여러 개의 파일에 대해 일괄적으로 피드백을 생성합니다.
- **맞춤형 루브릭 (Rubric) 생성**: 요구사항을 바탕으로 평가 기준(루브릭)을 자동으로 생성합니다.
- **Gemini API 연동**: 최신 Gemini 모델들을 활용합니다.
  - 문서 텍스트 추출: Gemini 3.1 Flash-Lite
  - 채점 및 피드백 작성: Gemini 3.5 Flash
- **사용자 커스텀 API 키 지원**: 사용자가 본인의 Gemini API 키를 직접 입력하여 안전하게 사용할 수 있습니다.

## 시작하기

### 필수 조건
- Node.js 설치
- (선택) 로컬 테스트용 Google Gemini API Key

### 설치 및 실행

1. 의존성 설치
```bash
npm install
```

2. 환경 변수 설정
로컬에서 바로 사용하려면 `.env.example` 파일을 복사하여 `.env` 파일을 생성하고 `GEMINI_API_KEY`를 설정하세요. 
(또는 웹 UI 상에서 직접 본인의 API 키를 입력하여 사용할 수 있습니다.)
```bash
cp .env.example .env
```

3. 개발 서버 실행
```bash
npm run dev
```

4. 브라우저에서 `http://localhost:3000` (기본값) 에 접속합니다.

## 보안 및 API 키 관리
이 프로젝트는 보안을 위해 실제 환경변수가 포함된 `.env` 파일을 Git에 커밋하지 않습니다. (이미 `.gitignore`에 등록되어 있습니다.)
또한 웹 애플리케이션 내에서 사용자가 직접 본인의 Gemini API 키를 입력하면, 해당 키는 사용자의 브라우저 `localStorage`에만 저장되어 안전하게 관리됩니다. 서버로 전송되어 별도로 저장되지 않습니다.

## 라이선스
MIT License
