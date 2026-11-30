# 프론트 분리 계획

Thymeleaf 화면을 React + TypeScript 단일 페이지 앱으로 옮기고, Spring은 JSON API 서버로만 남긴다. 2026-11-29에 모든 단계를 마쳤다.

## 왜 분리하는가

- 메뉴를 누를 때마다 페이지 전체를 다시 받아서 화면이 깜빡인다. 단일 페이지 앱은 필요한 데이터만 받아 화면을 바꾸므로 깜빡임이 없다.
- 날짜 휠, 부분 저장, 토스트, 스켈레톤처럼 화면 안의 동작이 늘면서 화면마다 따로 짠 JS(약 1,500줄)와 서버 템플릿이 같은 상태를 나눠 들고 있다. 한 화면을 고치려면 템플릿, JS, 컨트롤러 모델을 같이 맞춰야 한다.
- 검증된 오픈소스(라우팅, 서버 상태 캐시, 폼, 접근성 컴포넌트)를 쓰면 직접 짠 코드를 줄일 수 있다.

## 운영 구조

```
브라우저 ── jangbokhuman.app (Cloudflare Pages: React 빌드 결과만)
        └── api.jangbokhuman.app → Cloudflare Tunnel → 로컬 서버(Spring + MySQL)
```

- 프론트는 Cloudflare Pages에 올리고, Spring은 로컬 서버에서 Cloudflare Tunnel로 연다. 둘은 주소가 다르고, 브라우저 안의 React 앱이 API 주소로 바로 요청한다.
  - API 주소는 빌드할 때 정한다(`frontend/.env.production`의 `VITE_API_ORIGIN`). 로컬 개발은 `.env.development`의 `http://localhost:8080`을 쓴다.
  - Spring Security가 CORS로 React 앱 주소(`APP_ALLOWED_ORIGINS`, 운영은 `https://jangbokhuman.app`)에서 쿠키를 실은 요청만 받는다.
  - 두 주소는 같은 사이트(jangbokhuman.app)라서 세션·자동 로그인 쿠키가 그대로 오간다. CSRF 토큰 쿠키(`WORKSHARE-XSRF`)는 React 앱이 읽도록 상위 도메인(`APP_COOKIE_DOMAIN`, 운영은 `jangbokhuman.app`)에 둔다.
- Pages에는 서버 코드가 없다. 화면 주소로 바로 들어오면 Pages가 `index.html`을 돌려주고 React 라우터가 화면을 고른다.

## 백엔드(API) 규칙

- API 서버는 화면을 그리지 않으므로 주소 앞에 `/api`를 붙이지 않는다(예: `GET api.jangbokhuman.app/schedule`). JSON만 주고받는다. URL과 메서드 규칙은 AGENTS.md를 따른다(PUT 저장, DELETE 삭제, POST 생성·상태 전환).
- 업무 규칙 위반(`BusinessException`)은 `ProblemDetail`(`application/problem+json`)로 돌려준다. 본문에 `code`(ErrorCode)와 사용자에게 보여 줄 `detail`(요체)을 담는다. 잘못된 입력은 400, 권한 없음은 403, 로그인 필요는 401이다. 리다이렉트는 쓰지 않는다.
- 저장이 성공했지만 함께 알려야 할 경고(예: 식당지원과 겹치는 휴가)는 응답 본문의 `warnings`에 담는다.
- 로그인은 `POST /session`, 로그아웃은 `DELETE /session`, 현재 사용자는 `GET /session`이다. 세션 쿠키와 자동 로그인 쿠키는 지금 설정을 그대로 쓴다.
- CSRF는 `CookieCsrfTokenRepository`로 바꾼다. 프론트는 `WORKSHARE-XSRF` 쿠키 값을 `X-XSRF-TOKEN` 헤더로 보낸다.
- springdoc-openapi로 API 명세를 만들고, 프론트는 그 명세에서 타입을 생성한다. 서버 응답 모양이 바뀌면 프론트 타입 검사에서 바로 깨진다.
- 서비스와 도메인 계층은 건드리지 않는다. 화면 컨트롤러가 만들던 모델을 응답 DTO(`record`)로 옮기고, 화면 컨트롤러와 템플릿은 그 화면을 옮길 때 지운다.

## 프론트 구성

| 영역 | 선택 | 이유 |
|---|---|---|
| 빌드 | Vite, TypeScript strict, pnpm | 빠른 개발 서버와 빌드 |
| 라우팅 | TanStack Router | 경로와 검색 파라미터(`?date=`)까지 타입으로 검사한다 |
| 서버 상태 | TanStack Query | 캐시, 미리 받기, 저장 후 갱신을 직접 짜지 않는다 |
| API 클라이언트 | openapi-typescript + openapi-fetch | 서버 명세에서 만든 타입으로 호출한다 |
| 폼 | React Hook Form + Zod | 입력 검증과 오류 표시 |
| UI 동작 | Radix UI | 다이얼로그, 메뉴, 스위치, 아코디언의 접근성과 포커스 처리 |
| 스타일 | CSS Modules + CSS 변수 | 지금 디자인을 그대로 옮긴다. 기성 컴포넌트 모양은 쓰지 않는다 |
| 움직임 | Motion | 화면 전환, 시트, 휠 |
| 휠·스와이프 | Embla Carousel | 날짜 휠과 주 단위 스와이프 |
| 날짜 | date-fns (ko) | 한국어 날짜 표기 |
| 토스트 | Sonner | 저장 결과 알림 |
| PWA | vite-plugin-pwa | 홈 화면 설치와 서비스 워커 |
| 품질 | ESLint, Prettier, Vitest, Testing Library, MSW, Playwright | 정적 검사, 컴포넌트 테스트, 주요 흐름 E2E |

폴더는 백엔드 업무 영역을 따른다.

```
frontend/
  src/
    app/                라우터, 공통 프로바이더, 레이아웃과 메뉴
    shared/api/         API 클라이언트, 생성된 타입, 오류 처리
    shared/ui/          버튼, 시트, 휠 같은 공통 UI
    shared/lib/         날짜, 문구 같은 공통 함수
    features/
      session/          로그인
      sharing-shop/     배정, 선호 시간대, 선정 기준
      schedule/         내 일정 캘린더, 휴가 사용 내역, 팀 휴가
      cafeteria/        식당지원, 교환, 일정
      employee/         직원 목록, 프로필, 한마디, 사진
      pay/              급여
      admin/            관리자 화면
```

## 옮기는 순서

화면 단위로 옮기고, 단계마다 배포할 수 있는 상태를 유지한다. 각 단계에서 그 화면의 Thymeleaf 템플릿, JS, 화면 컨트롤러를 지우고, HTML을 확인하던 통합 테스트는 같은 업무 규칙을 JSON으로 확인하는 테스트로 바꾼다.

0. 기반: `frontend/` 프로젝트, Pages Function 프록시, 세션 API, CSRF 쿠키, ProblemDetail 오류 형식, OpenAPI, 공통 레이아웃과 메뉴, CI 프론트 작업 (완료)
1. 로그인 (완료. 기반과 함께 옮겼다. Spring의 `/login` 화면은 운영 도메인이 Pages로 바뀌기 전까지 남겨 둔다)
2. 나눔가게: 배정, 선호 시간대, 선정 기준 (완료)
3. 내 일정: 캘린더, 휴가 사용 내역, 팀 휴가 (완료)
4. 식당지원: 내 식당지원, 교환, 일정 (완료)
5. 직원: 목록, 프로필, 한마디, 사진, 비밀번호, 소집 기간 (완료. 관리자 직원 상세는 7단계)
6. 급여 (완료)
7. 관리자: 직원, 휴가, 휴일, 활동, 식당지원 편성 (완료)
8. 정리: Thymeleaf 의존성, `templates/`, `static/`의 화면 파일 제거. Spring은 API만 남는다 (완료. 홈 화면 설치·서비스 워커도 React 앱으로 옮겼다)

## 배포

- 프론트: Cloudflare Pages가 GitHub 저장소에 연결돼 `main`에 들어온 커밋을 바로 빌드해 올린다(루트 `frontend`, 빌드 `pnpm build`, 결과 `dist`).
- 백엔드: 지금 배포 작업 그대로(로컬 서버의 Docker Compose).
- 프론트는 `main`에 올리는 즉시 배포되므로, API를 바꾸는 변경은 백엔드를 먼저 배포한 뒤 프론트 변경을 올리거나, 둘을 올린 직후 백엔드를 바로 배포한다. 프론트가 아직 안 쓰는 API가 먼저 올라가는 것은 괜찮지만, 반대는 화면이 깨진다.
