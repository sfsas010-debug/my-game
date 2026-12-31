# Yeokbyeongnok — Placeholder Sprite Replacement Guide (`Sprite2D`)

이 폴더는 `main_act1.gd` 및 향후 2~5막 씬에서 프로시저럴 시안 도형(폴백 렌더)을 실제 `Sprite2D` 텍스처로 즉시 교체할 수 있도록 분리된 에셋 루트입니다.

## 시안 이미지 공통 규격
- 비율/배경: **1:1 정사각형**, **배경 제거(투명 PNG)**, **다크 판타지(조선 괴담·먹색 톤)**
- 파일이 없어도 1막 MVP는 프로시저럴 도형 폴백으로 정상 동작합니다.

## 12종 에셋 매핑표 (7직업 + 5보스)

### 7직업 캐릭터 (`res://assets/characters/`)
| # | 클래스 ID | 표시명 | 리소스 경로 | `act1_mvp.json` / `main_act1.gd` 확인 |
| --- | --- | --- | --- | --- |
| 1 | `uigeumbu_officer` | 의금부 무관 | `res://assets/characters/player_uigeumbu_officer.png` | 일치 (충돌 없음) |
| 2 | `taoist_exorcist` | 도사 | `res://assets/characters/player_taoist_exorcist.png` | 일치 (충돌 없음) |
| 3 | `shaman_mudang` | 무당 | `res://assets/characters/player_shaman_mudang.png` | 일치 (충돌 없음) |
| 4 | `tiger_hunter_gunner` | 착호갑사·포수 | `res://assets/characters/player_tiger_hunter_gunner.png` | 일치 (충돌 없음) |
| 5 | `warrior_monk` | 승병 | `res://assets/characters/player_warrior_monk.png` | 일치 (충돌 없음) |
| 6 | `blacksmith_butcher` | 야장·백정 | `res://assets/characters/player_blacksmith_butcher.png` | 일치 (충돌 없음) |
| 7 | `peddler_merchant` | 보부상 | `res://assets/characters/player_peddler_merchant.png` | 일치 (충돌 없음) |

### 5막 보스 (`res://assets/bosses/`)
| # | 막 | 보스명 | 리소스 경로 | `act1_mvp.json` / `main_act1.gd` 확인 |
| --- | --- | --- | --- | --- |
| 1 | 1막 | 거대 창귀 흑호 | `res://assets/bosses/boss_black_tiger.png` | 일치 (충돌 없음) |
| 2 | 2막 | 제1 원귀 두역신 | `res://assets/bosses/boss_duyeoksin.png` | 2막 확장 예정 (충돌 없음) |
| 3 | 3막 | 제2 원귀 화마 불가사리 | `res://assets/bosses/boss_hwama_bulgasari.png` | 3막 확장 예정 (충돌 없음) |
| 4 | 4막 | 타락한 왕세자 적월대군 | `res://assets/bosses/boss_jeokwol_prince.png` | 4막 확장 예정 (충돌 없음) |
| 5 | 5막 | 태초의 빙룡 | `res://assets/bosses/boss_primordial_ice_dragon.png` | 5막 확장 예정 (충돌 없음) |

## 기타 1막 프롭·FX (`res://assets/props/`, `res://assets/fx/`)
- `res://assets/props/prop_cauldron.png` (연단 가마솥 / 단서 `act1_cauldron_clue_tiger_seal`)
- `res://assets/props/prop_market_gate.png` (히든 맵 결계문: 귀신 황소 장터)
- `res://assets/fx/fx_slash_arc.png` (베기 잔상)

## 교체 방법
1. 위 경로에 투명 PNG를 배치하면 `main_act1.gd`의 `ResourceLoader.exists(path)` 검사가 자동으로 파일을 로드해 `Sprite2D`로 전환합니다.
2. 다른 경로/파일명을 사용할 경우 `godot/main_act1.gd` 상단의 `@export` 경로 변수와 `data/act1_mvp.json`(및 동기화 복사본 `godot/data/act1_mvp.json`)의 `assets` 항목을 함께 수정하세요.
