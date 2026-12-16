# 6주차 실습 보고서: PBR 재질과 VULCAN 화산 행성

[실습 1 실행 · PBR 재질 비교](https://tyzwgd.github.io/chen147258/week6/task1.html) · [실습 2 실행 · VULCAN 화산 행성](https://tyzwgd.github.io/chen147258/week6/task2.html)

## 1. 실습 1: 단계별 재질 만들기

녹슨 금속을 적용한 큐브에서 색상 맵, ARM 맵, 노멀 맵과 필터링 방식의 차이를 비교했다. `task1.js`는 색상 텍스처를 sRGB에서 선형 공간으로 바꿔 조명에 사용한다. 직접광은 GGX 기반 PBR로 계산하고, ARM의 R/G/B는 각각 AO·거칠기·금속도를 나타낸다. 노멀 맵은 UV와 월드 위치의 미분으로 구한 접선 공간에서 적용한다. 환경 반사는 거칠기에 따라 다른 밉 레벨을 읽는 근사 방식이다.

비교 시 화면에서 확인되는 주요 값은 거칠기 배율 1, 금속도 배율 1, 노멀 강도 5, 직접광 4, ambient 0.15, 환경맵 반사 1.5이다. 꺼진 맵의 수치는 화면에 남더라도 해당 맵에는 적용되지 않는다.

| 비교 항목 | 조건 A / B | 관찰 및 해석 | A 원본 | B 원본 |
|---|---|---|---|---|
| Color Map | ON / OFF | ON에서는 녹슨 갈색과 얼룩이 드러난다. OFF에서는 회색 기본색을 사용하므로 색 차이가 줄어든다. | ![t1-color-on](./images/t1-color-on.webp) | ![t1-color-off](./images/t1-color-off.webp) |
| ARM Map | ON / OFF | 하이라이트와 표면의 밝기 분포가 달라진다. OFF일 때 AO는 1이고 roughness와 metallic에는 슬라이더 값만 사용한다. | ![t1-arm-on](./images/t1-arm-on.webp) | ![t1-arm-off](./images/t1-arm-off.webp) |
| Normal Map | ON / OFF | ON에서 녹슨 표면의 미세한 요철과 명암이 더 두드러진다. 큐브의 실제 윤곽은 바뀌지 않는다. | ![t1-normal-on](./images/t1-normal-on.webp) | ![t1-normal-off](./images/t1-normal-off.webp) |
| 텍스처 필터링 | Nearest / Trilinear Mipmap | 최근접은 한 텍셀을 선택하고, 삼선형 밉맵은 인접 밉 레벨을 보간한다. 두 원본은 시점이 조금 달라 필터 방식만의 차이라고 단정하기 어렵다. | ![t1-nearest](./images/t1-nearest.webp) | ![t1-trilinear](./images/t1-trilinear.webp) |

## 2. 실습 2: VULCAN 화산 행성

UV 구형 모델에 암석 재질을 적용했다. 태양 접근도가 높을수록 행성이 가까워지고 용암이 퍼진다. 화산 활동이 강해질수록 화산재가 별도의 불규칙한 무늬로 쌓인다. 표시된 AU는 실제 천문 단위로 재현한 거리가 아니라 데모의 교육용 상대 거리다.

| 규칙 | 조건 및 코드 위치 | 재질에 적용되는 변화 |
|---|---|---|
| 1. 용암 | `task2.js`의 `heatMask`: 위치 노이즈를 두 스케일로 섞고 적도 주변에 가중치를 준다. 접근도에 따라 마스크 임계값을 낮춘다. | 색을 주황색 쪽으로 섞고 거칠기를 0.24 쪽으로 낮춘다. 재가 덮지 않은 곳에는 용암 발광이 더해진다. |
| 2. 화산재 | `task2.js`의 `ashMask`: 별도 노이즈 패턴을 사용하며 화산 활동 값에 따라 마스크가 넓어진다. | 색이 회청색 쪽으로 바뀌고 거칠기를 0.94 쪽으로 높인다. 겹친 영역에서는 화산재가 용암 발광을 약하게 한다. |

### 조건별 결과

| 태양 접근도 | 화산 활동 | 표시 거리 | 관찰 | 원본 |
|---|---|---|---|---|
| 0% | 0% | 6.50 AU | 회색 암석 표면이 보이며 용암과 재 마스크가 적용되지 않는다. | ![t2-00-00](./images/t2-00-00.webp) |
| 50% | 0% | 4.70 AU | 암석 표면 일부에 주황색 용암 영역이 나타난다. | ![t2-50-00](./images/t2-50-00.webp) |
| 100% | 0% | 2.90 AU | 주황색이 넓게 나타나고 일부 어두운 암석 부분이 남는다. | ![t2-100-00](./images/t2-100-00.webp) |
| 100% | 50% | 2.90 AU | 접근도를 유지한 채 화산 활동을 높이자 주황색 표면에 회색 영역이 나타난다. | ![t2-100-50](./images/t2-100-50.webp) |
| 100% | 100% | 2.90 AU | 화산재가 더 넓게 덮이며 보이는 용암 영역이 줄어든다. | ![t2-100-100](./images/t2-100-100.webp) |

### 마스크와 기본/변화 표면

| 보기 모드 | 표시 거리 | 확인 내용 | 원본 |
|---|---|---|---|
| 마스크 1 · 용암 | 4.63 AU | 흰색은 용암 변화가 강한 영역이고 검은색은 변화가 작거나 없는 영역이다. | ![t2-lava-mask](./images/t2-lava-mask.webp) |
| 마스크 2 · 화산재 | 4.63 AU | 흰색은 화산재 영향이 큰 영역이다. 용암 마스크와 다른 공간 분포가 보인다. | ![t2-ash-mask](./images/t2-ash-mask.webp) |
| Base | 4.63 AU | 표면 마스크를 끈 기본 재질이다. 태양 위치 및 조명까지 고정하는 모드는 아니다. | ![t2-base](./images/t2-base.webp) |
| Changed | 4.70 AU | 사용자가 선택한 마지막 원본이다. Base와 거리가 다르고, 화면에서 모든 슬라이더 수치를 읽을 수 없어 동일 조건으로 단정하지 않는다. | ![t2-changed](./images/t2-changed.webp) |

## 3. 결론

실습 1에서는 같은 큐브라도 색상, 재질 파라미터, 표면 법선이 서로 다른 방식으로 최종 모습에 영향을 준다는 점을 확인했다. 실습 2에서는 태양 접근도와 화산 활동을 독립적으로 바꿔 용암과 화산재의 영향을 구분했다. 단, 접근도는 용암 마스크와 광원 거리에도 함께 영향을 주므로 접근도만 바꾼 두 이미지의 밝기 차이를 마스크만의 효과로 볼 수 없다. Base와 Changed 원본도 동일 설정 비교로 제시하지 않았다.

## 4. AI 활용 및 자료 출처

- AI는 코드 정리와 보고서 초안 작성에 보조적으로 활용했다. 비교 화면은 학생이 직접 실행해 촬영한 자료이며, 원본 17장을 크롭하거나 다시 저장하지 않고 사용했다.
- [Poly Haven CC0 라이선스](https://polyhaven.com/license): [Wood Planks](https://polyhaven.com/a/wood_planks), [Rusty Metal 04](https://polyhaven.com/a/rusty_metal_04), [Rock Boulder Dry](https://polyhaven.com/a/rock_boulder_dry), [Studio Small 09](https://polyhaven.com/a/studio_small_09). 파일별 출처와 가공 정보는 [sources.json](./assets/week06/sources.json)에 기록했다. 공용 헬퍼는 강의 실습 자료를 바탕으로 했다.

## 5. 실행

- [실습 1: 재질 비교](https://tyzwgd.github.io/chen147258/week6/task1.html)
- [실습 2: VULCAN 화산 행성](https://tyzwgd.github.io/chen147258/week6/task2.html)

WebGL2를 지원하는 브라우저가 필요하다. ZIP을 풀고 `week6` 디렉터리에서 VS Code Live Server 또는 `python -m http.server 8000`을 실행하면 위 두 HTML을 열 수 있다. 보고서는 GitHub에서 이 Markdown 파일을 열면 상대 경로로 원본 이미지를 불러온다.
