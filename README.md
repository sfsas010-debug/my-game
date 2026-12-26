# my-game

여러 미니게임과 웹 게임을 충돌 없이 함께 모아 관리하는 멀티 게임 저장소입니다.

## 게임 목록

| 게임 | 폴더 경로 | 장르 |
| --- | --- | --- |
| **어둠의 성채 (Shadow Bastion)** | [`games/shadow-bastion`](./games/shadow-bastion) | 다크 판타지 웨이브 서바이벌 디펜스 & 로그라이크 방치형 RPG |

## 새 게임 추가 규칙

새 대화에서 다른 게임을 만들 때는 기존 게임과 파일이 겹치지 않도록 반드시 **`games/<새-게임-이름>/`** 폴더 안에 생성하세요.

```text
my-game/
├── games/
│   ├── shadow-bastion/
│   └── <다음-게임-이름>/
└── README.md
```

## 개별 게임 실행 예시

```bash
cd games/shadow-bastion
bun install
bun run build
npm start
```
