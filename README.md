# 3D 마트 시뮬레이터

진열대를 채우고 계산대를 지키며 우리 동네 마트를 7일 동안 운영하는 3D 시뮬레이터입니다.

- 웹 체험: https://32132132133.github.io/3d-mart-simulator/
- Android: Google Play `com.pjk.jangbogi` (내부 테스트 2.7.0)
- 개발자: 박준규 · dltnch@gmail.com

## 조작
- WASD / 방향키: 이동, Shift: 달리기
- E / Space: 상자 집기 · 진열대 채우기 · 계산(누르고 있기)
- 마우스 드래그: 카메라 회전, 휠: 거리
- 모바일: 왼쪽 조이스틱, 오른쪽 E 버튼

## 게임 흐름
1. 창고(뒤쪽 왼편)에서 상품 상자를 집습니다. (상자 6개 가격은 원가 × 6)
2. 같은 상품 진열대에 가서 E로 채웁니다.
3. 손님이 계산대에 오면 계산대 뒤에서 E를 누르고 있어 물건을 계산합니다.
4. 7일 동안 임대료를 내고 마트를 운영합니다. 평판이 0이 되거나 자금이 부족하면 실패합니다.
5. 하루가 끝나면 업그레이드를 구매할 수 있습니다.

## 빌드
```bash
npm install
npm run build        # dist/
```
Android AAB/APK (Windows, JDK + Android SDK 필요):
```powershell
powershell -File android/build.ps1
```

## 에셋 라이선스 (모두 상업적 사용 가능)
- 캐릭터: Quaternius **Universal Base Characters** — CC0 1.0 (public domain)
- 모션: Quaternius **Universal Animation Library (UAL1)** — CC0 1.0
- 폰트: 시스템 폰트(Pretendard 등) 사용, 앱에 폰트 파일을 번들하지 않음
- 사운드: Web Audio API로 실시간 합성 (별도 음원 없음)
- 3D 매장·상품: 코드로 절차 생성

CC0는 저작권 표시 의무가 없지만, 원작자에게 감사 표시를 남깁니다.
원본: https://quaternius.com — 자세한 내용은 [LICENSES.md](LICENSES.md)

## 개인정보
[개인정보처리방침](https://32132132133.github.io/3d-mart-simulator/privacy.html)
