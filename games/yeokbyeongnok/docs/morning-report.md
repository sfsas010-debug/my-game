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

## 4. 남은 실기 검증 항목 및 패키징 주의사항

- [ ] Godot 4.2+ 환경에서 `games/yeokbyeongnok/godot/project.godot`를 열어 실제 플레이/피격 판정/UI 배치/한글 폰트 렌더링 확인
- [ ] **`HP: 0` 이후 재시작 흐름 실기 확인**: 사망 오버레이(`player_dead`) 노출 후 `R` 키 및 재시작 버튼(`restart_button`)으로 플레이어/보스/연단/단서/해금 상태가 완전 초기화되는지 검증
- [ ] **승리·해금 연출 상태 실기 확인**: `거대 창귀 흑호` 제압 → 연단 가마솥 단서(`act1_cauldron_clue_tiger_seal`) 회수 → 히든 맵 `'귀신 황소 장터'` 해금 배너·동쪽 결계문 점등·오버레이 전환 확인
- [ ] 시안 PNG 스프라이트를 `godot/assets/{characters,bosses,props,fx}/`에 투입해 7직업 및 보스/프롭 `Sprite2D` 실기 표시 확인
- [ ] **패키징 주의사항**: `main_act1.gd`가 Export 안전성을 위해 `res://data/act1_mvp.json`을 우선 탐색하고 없으면 `res://../data/act1_mvp.json` → 내장 기본값 순으로 폴백하도록 변경했습니다. 현재 `godot/data/act1_mvp.json`에 동기화 복사본을 두었으므로, **`data/act1_mvp.json` 수정 시 반드시 `godot/data/act1_mvp.json`도 함께 동기화**해야 합니다.
- [ ] 2~5막(`data/acts_2_5.json`) 상세 구현은 1막 플레이 검증 완료 후 진행

---

## 5. 커밋 요약

- 브랜치: `feat/yeokbyeongnok-act1-mvp`
- 커밋 내용:
  - `7268aad`: 1막 MVP 스캐폴드, `validate_data.py`, `Sprite2D` 교체 구조, 초기 아침 보고서
  - `e537c7e`: `design-gdd.md` 추가 및 7장 불일치 기록
  - 금번 커밋: 1막 데이터/2~5막 스키마/검증기 정합성 동기화 및 `godot/data/act1_mvp.json` Export 안전 로더 반영

---

## 6. 다음 세션 추천 1순위

**Godot 4.2+에서 `games/yeokbyeongnok/godot/` 프로젝트를 열어 1막 플레이 루프·보스 패턴 2종(`pounce_charge`, `roar_shockwave`)·`HP: 0` 재시작(`R`/버튼)·단서(`act1_cauldron_clue_tiger_seal`) → `'귀신 황소 장터'` 해금 연출을 실기 검증할 것.**

---

## 7. `design-gdd.md` 대조 결과 및 해소 내역

이전 세션에 기록했던 누락 키·불일치 항목을 통합 기획서 기준으로 **전량 해소**하고 검증 통과(`validate_data.py` 0 errors, 0 warnings)했습니다.

### `data/act1_mvp.json` (해소 완료 + `godot/data/act1_mvp.json` 동기화)
- [x] **`region_name` / `zones` / `sub_regions`**: `"대나무숲 주막과 산촌 나루터"`로 교체, `zones` 및 `sub_regions`(`"대나무숲 주막"`, `"산촌 나루터"`) 추가
- [x] **`classes` 7직업 확장**: 초기 `의금부 무관` 외 `도사`, `무당`, `착호갑사·포수`, `승병`, `야장·백정`, `보부상` 반영 및 `active_class_index`, `tier`(`base` 5 + `expansion` 2), `mvp_unlocked` 플래그 분리
- [x] **`equipment_grades` 5등급 추가**: `평민(일반)` → `사대부(마법)` → `명장(희귀)` → `어사(전설)` → `국보(신화)` 순서/색상/접사 수 정의
- [x] **`cauldron` / `interactables` 추가**: 연단 가마솥 합성 규칙(`recipe_healing_dan`, `recipe_tiger_seal_unveil`) 및 `act1_cauldron_clue_tiger_seal` → 히든 맵 `'귀신 황소 장터'` 해금 조건 명시
- [x] **`system_refs` 추가**: `systems_catalog.json` 시스템 ID 10종 연결

### `data/systems_catalog.json` (해소 완료)
- [x] 누락 시스템 추가: `sys_equipment_grades`, `sys_region_zones`
- [x] `sys_class_cycle` 메타 갱신: 7직업(기본 5 + 확장 2) 및 MVP 1직업 시작 규칙 명시
- [x] 2~5막 확장 시스템 초안 추가: `sys_talisman_runeword`, `sys_samgyeong_market`, `sys_fortress_wave_defense`

### `data/acts_2_5.json` (해소 완료)
- [x] 2막: `황사 부는 서해 포구와 지하 왕릉` / 보스 `제1 원귀 두역신` (히든 맵 `귀신 황소 장터` 및 `act1_cauldron_clue_tiger_seal` 교차 참조 유지)
- [x] 3막: `폐허가 된 한양 저잣거리와 종묘` / 보스 `제2 원귀 화마 불가사리`
- [x] 4막: `임진의 산성과 갈라진 경복궁 지하 사직단` / 보스 `타락한 왕세자 적월대군`
- [x] 5막: `눈보라 치는 백두산 설원 산성과 저승의 끝` / 보스 `태초의 빙룡`

### `tools/validate_data.py` (해소 완료)
- [x] `region_name == "대나무숲 주막과 산촌 나루터"` 및 `zones`/`sub_regions` 검증 추가
- [x] `classes` 7직업(기본 5 + 확장 2), 중복 ID, `active_class_index`, `mvp_unlocked` 검증 추가
- [x] `equipment_grades` 5등급(`평민`~`국보`) 순서/키 검증 추가
- [x] `cauldron`/`interactables` 필수 키 및 `res://assets/` 접두어 검증 추가
- [x] `systems_catalog.json` ↔ `act1_mvp.json` (`system_refs`) 및 `hidden_maps` 교차 검증 추가

---

## 8. 2~5막·시스템 JSON 확정 및 교차 검증 반영

- **히든 맵 ID 통일**: `act1_mvp.json`, `godot/data/act1_mvp.json`, `acts_2_5.json`의 히든 맵 ID를 `hidden_ghost_ox_market` (`귀신 황소 장터`, 선행 단서 `act1_cauldron_clue_tiger_seal`)으로 통일했습니다.
- **`data/acts_2_5.json` (v1.2 확정)**:
  - 2막 `황사 부는 서해 포구와 지하 왕릉` / 보스 `제1 원귀 두역신` / `samgyeong_market_seal_1` / `wave_defense_enabled: true`
  - 3막 `폐허가 된 한양 저잣거리와 종묘` / 보스 `제2 원귀 화마 불가사리` / `talisman_runeword_tier2` / `wave_defense_enabled: true`
  - 4막 `임진의 산성과 갈라진 경복궁 지하 사직단` / 보스 `타락한 왕세자 적월대군` / `mercenary_tier_royal` / `wave_defense_enabled: true`
  - 5막 `눈보라 치는 백두산 설원 산성과 저승의 끝` / 보스 `태초의 빙룡` / `samgyeong_endless_abyss` / `wave_defense_enabled: true`
  - 각 막 `system_refs`로 `systems_catalog.json` ID 참조 연결
- **`data/systems_catalog.json` (v1.2 확정)**:
  - 기존 `sys_equipment_grades`, `sys_region_zones`, `sys_class_cycle`(7직업 기준) 유지
  - 확장 시스템 `sys_talisman_runeword`, `sys_samgyeong_market`, `sys_fortress_wave_defense`, `sys_inn_mercenaries` 및 `target_acts` 정합 확인
- **`tools/validate_data.py` 교차 검증 추가**:
  - 2~5막 필수 키(`feature_key`, `wave_defense_enabled`, `system_refs`), 중복 ID(`region_id`, `feature_key`, `hidden_maps`), `wave_defense_enabled == true` 검증
  - `act1_cauldron_clue_tiger_seal` ↔ `hidden_ghost_ox_market`(`귀신 황소 장터`) 교차 검증
  - `systems_catalog.json` 확장 ID와 `acts_2_5.json` `system_refs` / `target_acts` 충돌 검증
  - 기존 `act1_mvp.json` 검증(7직업, 5등급, `대나무숲 주막과 산촌 나루터`, `res://assets/` 접두어) 유지
- **엔진 코드 격리**: `godot/main_act1.gd` 미수정 (데이터 확장 중심)
- **검증 결과**: `python3 games/yeokbyeongnok/tools/validate_data.py` 및 `--json` → `PASS (0 errors, 0 warnings)`

---

## 9. 2단계 문서·12종 에셋 매핑 동기화 및 Export 주의사항

- **`docs/design-gdd.md` (v1.2 동기화)**:
  - 5막 여정 및 보스 5종(`거대 창귀 흑호`, `제1 원귀 두역신`, `제2 원귀 화마 불가사리`, `타락한 왕세자 적월대군`, `태초의 빙룡`) 반영
  - 7직업(기본 5종 + 확장 2종) 및 장비 5등급(`평민`→`사대부`→`명장`→`어사`→`국보`) 통합 기획서 기준 일치
  - 연단 가마솥(`화·수·뇌·귀`), 천자문 부적 조합, 삼경 저승 장터, 산성 웨이브 방어전, 히든 맵 `'귀신 황소 장터'`(`hidden_ghost_ox_market`) 명세 반영
- **12종 에셋 매핑표 반영 (`docs/design-gdd.md`, `godot/assets/README.md`)**:
  - 7직업(`res://assets/characters/player_*.png`) 및 5보스(`res://assets/bosses/boss_*.png`)의 1:1 정사각형 배경 제거 투명 PNG(다크 판타지 시안) 경로 매핑표 기록
  - **경로 충돌 점검 결과**: `data/act1_mvp.json`과 `godot/main_act1.gd`의 7직업 캐릭터 경로, 1막 보스(`boss_black_tiger`), 프롭(`prop_cauldron`, `prop_market_gate`), FX(`fx_slash_arc`) 경로가 **전 항목 일치(충돌 0건)**함을 확인 (2~5막 보스 4종은 확장 예정 경로로 분리)
- **`res://data/` Export 패키징 주의사항**:
  - `godot/main_act1.gd`는 Export 안전성을 위해 `res://data/act1_mvp.json`을 우선 로드하고, 없을 경우 `res://../data/act1_mvp.json` → 내장 기본값 순으로 폴백합니다.
  - 따라서 Godot 내보내기(Export) 시 **반드시 `godot/data/act1_mvp.json`이 원본 `data/act1_mvp.json`과 동일하게 동기화**되어 있어야 하며, Export Preset의 **Include Filters**에 `*.json`이 포함되었는지 확인해야 합니다. (2~5막 데이터를 런타임에 읽게 되면 `acts_2_5.json`, `systems_catalog.json`도 `godot/data/`로 동일 동기화 필요)




