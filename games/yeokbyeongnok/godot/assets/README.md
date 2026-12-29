# Yeokbyeongnok Act 1 — Placeholder Sprite Replacement Guide (`Sprite2D`)

이 폴더는 `main_act1.gd`의 프로시저럴 시안 도형(폴백 렌더)을 실제 `Sprite2D` 텍스처로 즉시 교체할 수 있도록 분리된 에셋 루트입니다.

## 폴더 구조 및 권장 파일명

- `assets/characters/`
  - `player_uigeumbu_officer.png` (의금부 무관, 초기 직업)
  - `player_taoist_exorcist.png` (도사)
  - `player_royal_apothecary.png` (약재상)
- `assets/bosses/`
  - `boss_black_tiger.png` (거대 창귀 흑호)
- `assets/props/`
  - `prop_cauldron.png` (단서 `act1_cauldron_clue_tiger_seal` 약재 가마솥)
  - `prop_market_gate.png` (해금 포털: 귀신 황소 장터)
- `assets/fx/`
  - `fx_slash_arc.png` (베기 잔상)

## 교체 방법

1. 위 경로에 PNG 파일을 배치하면 `main_act1.gd`의 `ResourceLoader.exists(path)` 검사가 자동으로 파일을 로드해 `Sprite2D`로 전환합니다.
2. 다른 경로/파일명을 사용하려면 `godot/main_act1.gd` 상단의 `@export` 경로 변수(`player_sprite_paths`, `boss_sprite_path`, `cauldron_sprite_path`, `market_gate_sprite_path`, `slash_fx_sprite_path`) 또는 `data/act1_mvp.json`의 `assets` 항목을 수정하세요.
3. PNG 파일이 없어도 게임은 프로시저럴 도형 폴백으로 정상 동작합니다.
