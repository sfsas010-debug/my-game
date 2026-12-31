# 역병록: 삼경의 봉인 — 게임 디자인 문서 (GDD)

- **문서 상태**: v1.2 (2단계 문서·12종 에셋 매핑 동기화)
- **엔진/플랫폼**: Godot 4.x (2D 탑다운 액션 RPG)
- **작업 경로**: `games/yeokbyeongnok/`
- **외부 노트북 대조 메모**: 본 환경에서는 외부 노트북(원본 통합 기획서)에 직접 접근할 수 없어, 저장소 내 `design-gdd.md`·`acts_2_5.json`·`systems_catalog.json` 간 누락 메타데이터만 동기화했습니다. 추가 항목이 있다면 원문을 공유해 주세요.

---

## 1. 게임 개요 및 핵심 콘셉트

- **제목**: 역병록: 삼경의 봉인
- **배경**: 조선 후기 역병과 원혼이 창궐하는 밤(삼경). 주인공은 초기 **평민** 신분의 **의금부 무관**으로 조사에 투입되어 봉인된 재앙의 단서를 추적한다.
- **코어 루프**:
  1. 지역 탐색 및 전투 (`WASD`/방향키 이동, `Space` 베기 + 쿨다운/잔상)
  2. 연단 (`C` 연단: 체력 회복 및 일시 공격력 버프)
  3. 직업 순환 (`Tab` 직업 전환, 초기 `의금부 무관` / 신분 `평민`)
  4. 막(Act) 보스 제압 → **연단 가마솥** 단서 획득 → 다음 지역/히든 맵 해금

---

## 2. 5막 여정 및 보스 5종

| 막 | 무대 | 보스 | 주요 특징 / 시스템 키 | 선행 단서 / 비고 |
| --- | --- | --- | --- | --- |
| **1막** | **대나무숲 주막과 산촌 나루터** | **거대 창귀 흑호** | `pounce_charge`(창귀 돌진), `roar_shockwave`(삼경의 포효), 연단 가마솥 | 클리어 시 `act1_cauldron_clue_tiger_seal` → **귀신 황소 장터** 해금 |
| **2막** | **황사 부는 서해 포구와 지하 왕릉** | **제1 원귀 두역신** | `samgyeong_market_seal_1`, `wave_defense_enabled: true` | `act1_cauldron_clue_tiger_seal` 연계 |
| **3막** | **폐허가 된 한양 저잣거리와 종묘** | **제2 원귀 화마 불가사리** | `talisman_runeword_tier2`, `wave_defense_enabled: true` | `act2_tbd_clue` |
| **4막** | **임진의 산성과 갈라진 경복궁 지하 사직단** | **타락한 왕세자 적월대군** | `mercenary_tier_royal`, `wave_defense_enabled: true` | `act3_tbd_clue` |
| **5막** | **눈보라 치는 백두산 설원 산성과 저승의 끝** | **태초의 빙룡** | `samgyeong_endless_abyss`, `wave_defense_enabled: true` | `act4_tbd_clue` |

- **히든 맵**: **`귀신 황소 장터`** (`hidden_ghost_ox_market`) — 1막 **거대 창귀 흑호** 제압 후 **연단 가마솥**에서 단서 **`act1_cauldron_clue_tiger_seal`** 획득 시 해금.

---

## 3. 7직업(Class) 스펙

초기 기본 직업은 **의금부 무관**(초기 신분 `평민`)이며, **기본 5종 + 확장 2종** 총 7직업 체제로 구성한다. (`mvp_unlocked` 플래그로 1막 시작 직업 제어)

| # | ID | 직업명 | 구분 | 역할 |
| --- | --- | --- | --- | --- |
| 1 | `uigeumbu_officer` | **의금부 무관** | 기본 | 균형형 근접 (MVP 초기 직업) |
| 2 | `taoist_exorcist` | **도사** | 기본 | 술법/광역 부적 |
| 3 | `shaman_mudang` | **무당** | 기본 | 주술/원혼 약화 |
| 4 | `tiger_hunter_gunner` | **착호갑사·포수** | 기본 | 괴수 특화/원거리 화승 |
| 5 | `warrior_monk` | **승병** | 기본 | 호신/봉술 강타 |
| 6 | `blacksmith_butcher` | **야장·백정** | 확장 | 방어 파쇄/장비 단련 |
| 7 | `peddler_merchant` | **보부상** | 확장 | 연단·장터 교역 특화 |

---

## 4. 장비 5등급(Grade) 체계

| 순서 | ID | 등급명 | 희귀도 표기 | 권장 색상(Hex) | 접사 수 |
| --- | --- | --- | --- | --- | --- |
| 1 | `grade_common_pyeongmin` | **평민** | 일반 | `#9ea3a8` | 0 |
| 2 | `grade_magic_sadaebu` | **사대부** | 마법 | `#4c8ed9` | 1 |
| 3 | `grade_rare_myeongjang` | **명장** | 희귀 | `#d9b343` | 2 |
| 4 | `grade_legendary_eosa` | **어사** | 전설 | `#e6853c` | 3 |
| 5 | `grade_mythic_gukbo` | **국보** | 신화 | `#d94f5c` | 4 |

---

## 5. 핵심·확장 시스템

- **연단 가마솥 (`화·수·뇌·귀`)**: 4속성(`화·수·뇌·귀`) 재료를 가마솥에서 합성해 회복·피해 버프 연단을 조제하고, 1막에서는 흑호 인장(`act1_cauldron_clue_tiger_seal`) 해독 거점으로 기능한다.
- **천자문 부적 조합 (`sys_talisman_runeword`)**: 천자문 글자 부적을 조합해 룬워드 효과를 발동하는 장비/술법 강화 시스템(2~5막 확장).
- **삼경 저승 장터 (`sys_samgyeong_market`)**: 삼경(자정 전후)에만 열리는 교역·암거래 시스템(2~3막 중심).
- **산성 웨이브 방어전 (`sys_fortress_wave_defense`)**: 2~5막 산성·거점에서 몰려오는 원귀 웨이브를 방어하는 전투 모드(`wave_defense_enabled: true`).
- **주막·왕실 의병 (`sys_inn_mercenaries`)**: 4~5막 확장 용병 고용·진급 시스템(`mercenary_tier_royal`).
- **히든 맵 `'귀신 황소 장터'` (`hidden_ghost_ox_market`)**: 1막 단서 `act1_cauldron_clue_tiger_seal`로 개방되는 비밀 조사·교역 지역.

---

## 6. 12종 시안 에셋 매핑표 (7직업 + 5보스)

- **공통 규격**: 1:1 정사각형(권장 `512x512` 또는 `1024x1024`), **배경 제거 투명 PNG**, 다크 판타지(조선 괴담·먹색 톤) 시안.
- **폴백 정책**: PNG 파일이 없으면 `main_act1.gd`의 프로시저럴 시안 도형으로 자동 폴백된다.

### 캐릭터 7종 (`res://assets/characters/`)

| # | 클래스 ID | 표시명 | 리소스 경로 | `act1_mvp.json` / `main_act1.gd` 상태 |
| --- | --- | --- | --- | --- |
| 1 | `uigeumbu_officer` | 의금부 무관 | `res://assets/characters/player_uigeumbu_officer.png` | 일치 (충돌 없음) |
| 2 | `taoist_exorcist` | 도사 | `res://assets/characters/player_taoist_exorcist.png` | 일치 (충돌 없음) |
| 3 | `shaman_mudang` | 무당 | `res://assets/characters/player_shaman_mudang.png` | 일치 (충돌 없음) |
| 4 | `tiger_hunter_gunner` | 착호갑사·포수 | `res://assets/characters/player_tiger_hunter_gunner.png` | 일치 (충돌 없음) |
| 5 | `warrior_monk` | 승병 | `res://assets/characters/player_warrior_monk.png` | 일치 (충돌 없음) |
| 6 | `blacksmith_butcher` | 야장·백정 | `res://assets/characters/player_blacksmith_butcher.png` | 일치 (충돌 없음) |
| 7 | `peddler_merchant` | 보부상 | `res://assets/characters/player_peddler_merchant.png` | 일치 (충돌 없음) |

### 보스 5종 (`res://assets/bosses/`)

| # | 막 | 보스명 | 리소스 경로 | `act1_mvp.json` / `main_act1.gd` 상태 |
| --- | --- | --- | --- | --- |
| 1 | 1막 | 거대 창귀 흑호 | `res://assets/bosses/boss_black_tiger.png` | 일치 (충돌 없음) |
| 2 | 2막 | 제1 원귀 두역신 | `res://assets/bosses/boss_duyeoksin.png` | 2막 확장 예정 (충돌 없음) |
| 3 | 3막 | 제2 원귀 화마 불가사리 | `res://assets/bosses/boss_hwama_bulgasari.png` | 3막 확장 예정 (충돌 없음) |
| 4 | 4막 | 타락한 왕세자 적월대군 | `res://assets/bosses/boss_jeokwol_prince.png` | 4막 확장 예정 (충돌 없음) |
| 5 | 5막 | 태초의 빙룡 | `res://assets/bosses/boss_primordial_ice_dragon.png` | 5막 확장 예정 (충돌 없음) |

### 기타 1막 프롭·FX 참고 (`act1_mvp.json` / `main_act1.gd` 일치)
- 연단 가마솥: `res://assets/props/prop_cauldron.png`
- 귀신 황소 장터 결계문: `res://assets/props/prop_market_gate.png`
- 베기 잔상 FX: `res://assets/fx/fx_slash_arc.png`
