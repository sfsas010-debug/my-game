# 아침 보고 — 역병록: 삼경의 봉인 (1막 MVP)

- **작성일시**: 2026-12-30 (KST) / 2026-12-29 16:45 (UTC)
- **대상 저장소**: `sfsas010-debug/my-game`
- **작업 브랜치**: `feat/yeokbyeongnok-act1-mvp` (기준: `main` @ `5d14d5e`)
- **격리 준수 여부**: 준수 (`games/yeokbyeongnok/` 하위만 생성·수정, `games/shadow-bastion/` 및 루트 `README.md` 미변경)
- **상태**: 1막 MVP 스캐폴드 및 검증기 완성 (Godot 엔진 미설치로 실기 실행 검증은 다음 세션 대기)

---

## 1. 기준 환경 확인 및 주의사항

- 저장소 확인 결과, 작업 시작 시점에 `games/yeokbyeongnok/` 하위에는 빈 파일 `docs/morning-report.md`만 존재했으며 아래 파일들은 **저장소에 없었습니다**:
  - `games/yeokbyeongnok/docs/handoff-summary.md`
  - `games/yeokbyeongnok/docs/design-gdd.md`
  - `games/yeokbyeongnok/godot/main_act1.gd`
  - `games/yeokbyeongnok/tools/validate_data.py`
  - `games/yeokbyeongnok/data/*.json`
- 따라서 본 세션에서는 지시서 명세를 기준으로 1막 MVP 데이터·검증기·Godot 4 스크립트/씬·에셋 교체 구조를 `games/yeokbyeongnok/` 하위에 신규 구축했습니다.
- Google Drive 검색을 시도했으나 API 분당 쿼터 초과(`403 RATE_LIMIT_EXCEEDED`)로 조회하지 못했습니다.
- 현재 VM에 `godot` / `godot4` 바이너리가 설치되어 있지 않아 `--headless --check-only` 및 실기 플레이 검증은 수행하지 못했습니다.

---

## 2. 변경 파일 목록

| 파일 | 역할 |
| --- | --- |
| `games/yeokbyeongnok/data/act1_mvp.json` | 1막 MVP 기준 데이터(조작, 플레이어, 직업 3종, 거대 창귀 흑호 및 패턴 2종, 단서 `act1_cauldron_clue_tiger_seal`, 해금 대상 `귀신 황소 장터`, 에셋 경로) |
| `games/yeokbyeongnok/data/systems_catalog.json` | 1막 구현 시스템 카탈로그(이동, 베기, 연단, 직업 순환, 보스 패턴, 단서/해금, 재시작, Sprite2D 교체) |
| `games/yeokbyeongnok/data/acts_2_5.json` | 2~5막 최소 아웃라인(지시서 중단/격리 기준에 따라 확장 구현 보류, 1막→2막 교차 검증용) |
| `games/yeokbyeongnok/tools/validate_data.py` | 3종 JSON 필수 키, 타입/양수 범위, 중복 ID, `res://assets/` 접두어, `act1_cauldron_clue_tiger_seal` ↔ 2막 `귀신 황소 장터` 교차 무결성 검증기 |
| `games/yeokbyeongnok/godot/project.godot` | Godot 4.x 최소 프로젝트 설정 (`run/main_scene="res://main_act1.tscn"`) |
| `games/yeokbyeongnok/godot/main_act1.tscn` | `main_act1.gd`를 연결한 1막 메인 씬 |
| `games/yeokbyeongnok/godot/main_act1.gd` | 1막 MVP 본체(WASD/방향키, Space 베기+쿨다운+잔상, C 연단, Tab 직업 순환, 초기 `의금부 무관`/`평민` HUD, 거대 창귀 흑호 체력바·패턴 2종, 피격 플래시/화면 흔들림, 플레이어 HP/R 재시작, 단서 획득 및 `'귀신 황소 장터'` 해금 연출, `Sprite2D` `@export` 경로 분리 및 폴백 렌더) |
| `games/yeokbyeongnok/godot/assets/README.md` | 시안 스프라이트(`Sprite2D`) 교체 가이드 |
| `games/yeokbyeongnok/godot/assets/{characters,bosses,props,fx}/.gitkeep` | 에셋 교체용 하위 디렉터리 구조 |
| `games/yeokbyeongnok/docs/morning-report.md` | 본 아침 보고서 |

---

## 3. 검증 결과 및 에러 로그

### 통과한 검증
1. `python3 games/yeokbyeongnok/tools/validate_data.py`
   - 출력: `[validate_data] PASS (0 errors, 0 warnings)`
2. `python3 games/yeokbyeongnok/tools/validate_data.py --json`
   - 출력: `{"ok": true, "errors": [], "warnings": []}`
3. `python3 -m py_compile games/yeokbyeongnok/tools/validate_data.py`
   - 출력: `py_compile OK`
4. `main_act1.gd` 정적 점검 (Python 스크립트)
   - 핵심 심볼/키워드 존재 및 괄호(`()`, `[]`, `{}`) 균형 통과 (877 lines)

### 발생한 에러 / 미검증 항목
- **Google Drive API**: `403 rateLimitExceeded` (기준 문서 원본 탐색 시 1회 발생, 추가 재시도 중단)
- **Godot 실행 검증**: VM에 `godot`/`godot4` 미설치로 GDScript 런타임/씬 로딩 미검증

---

## 4. 남은 TODO 및 주의사항

- [ ] 기존 로컬/드라이브에 원본 `handoff-summary.md`, `design-gdd.md`가 있다면 본 세션의 `act1_mvp.json` 수치·문구와 대조 반영
- [ ] Godot 4.2+ 환경에서 `games/yeokbyeongnok/godot/project.godot`를 열어 실제 플레이/피격 판정/UI 배치 확인
- [ ] Export(웹/실행 파일) 시 `res://../data/act1_mvp.json` 상대 경로는 패키징에서 누락될 수 있으므로 `godot/data/`로 복사하거나 내장 데이터 로더로 정리
- [ ] 시안 PNG 스프라이트를 `godot/assets/{characters,bosses,props,fx}/`에 투입해 `Sprite2D` 실기 표시 확인
- [ ] 2~5막(`data/acts_2_5.json`) 상세 구현은 1막 플레이 검증 완료 후 진행

---

## 5. 커밋 요약

- 브랜치: `feat/yeokbyeongnok-act1-mvp`
- 커밋 내용: 본 보고서 작성 직후 `games/yeokbyeongnok/` 변경분 일괄 커밋 (상세 해시는 git log 기준)

---

## 6. 다음 세션 추천 1순위

**Godot 4.2+에서 `games/yeokbyeongnok/godot/` 프로젝트를 열어 1막 플레이 루프·보스 패턴 2종(`pounce_charge`, `roar_shockwave`)·한글 폰트 렌더링·`act1_cauldron_clue_tiger_seal` → `'귀신 황소 장터'` 해금 연출을 실기 검증하고, 아래 7장의 `design-gdd.md` 누락/불일치 항목을 데이터와 검증기에 반영할 것.**

---

## 7. `design-gdd.md` 대조 결과 (누락 키 · 불일치 항목)

추가된 `docs/design-gdd.md` 명세를 기존 `data/act1_mvp.json`, `data/systems_catalog.json`, `tools/validate_data.py`와 대조한 결과입니다. (기존 파일은 수정하지 않고 불일치·누락 항목만 기록)

### `data/act1_mvp.json`
- **`region_name` 불일치**: 현재 `"삼경 마을 어귀 — 약재 가마터"` ↔ GDD `"대나무숲 주막 · 산촌 나루터"` (하위 구역 `zones`/`sub_regions` 키 누락)
- **`classes` 수 불일치(4직업 누락)**: 현재 3직업(`의금부 무관`, `도사`, `약재상`) ↔ GDD 7직업(`착호갑사`, `무당`, `대장장이`, `순라군` 누락)
- **장비 5등급 키 누락**: `equipment_grades`(`일반` / `고급` / `희귀` / `영웅` / `전설`) 정의 없음
- **상호작용 오브젝트 구조 키 누락**: `assets.prop_cauldron`은 있으나 `cauldron`/`interactables` 데이터 키 없음

### `data/systems_catalog.json`
- **누락 시스템**: `sys_equipment_grades`(장비 5등급), `sys_region_zones`(1막 `대나무숲 주막`·`산촌 나루터` 구역 전환) 미등록
- **메타 누락**: `sys_class_cycle`에 7직업 기준 제약/설명 없음

### `tools/validate_data.py`
- **직업 수 검증 누락**: `classes`가 비어 있지 않은지만 확인(GDD 7직업 수 미검증)
- **장비 5등급 검증 누락**: `equipment_grades` 키 및 5등급(`일반`~`전설`) 검증 규칙 없음
- **1막 지역명/서브 구역 검증 누락**: `region_name` 및 `zones`/`sub_regions` 검증 없음
- **교차 검증 확장 여지**: `systems_catalog.json` 시스템 ID와 `act1_mvp.json` 항목 간 매핑 검증 없음

