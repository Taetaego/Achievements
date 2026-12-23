# 인생 업적 도감

여행 유튜버 태태고가 직접 해 본 일 100가지를 게임의 도전 과제처럼 모은 페이지입니다.
지나온 길을 따라 지구의 안개가 걷히고, 방문자는 "나는 몇 개나 해 봤나"를 세어 결과 카드로 나눌 수 있습니다.

- 주소: https://taetaego.github.io/Achievements/
- 영상: https://www.youtube.com/@taetaego

## 언어

한국어, English, Español (Latinoamérica), Português (Brasil), Polski, 日本語로 볼 수 있습니다.
맨 위 주소로 들어오면 휴대폰이나 브라우저의 언어 설정을 보고 맞는 언어를 엽니다. 그 밖의 언어는 영어로 엽니다. 위치는 묻지 않습니다.
오른쪽 위 언어 단추로 바꾸면 그 언어를 기억합니다. 한 언어로 바로 열려면 `/ko/` `/en/` `/es/` `/pt/` `/pl/` `/ja/`를 씁니다.
영상은 모두 한국어이고, 자막이 있는 영상은 자막을 켠 채 틉니다.

## 어떻게 돌아가나

서버도 계정도 없는 정적 페이지입니다. 방문자가 고른 답은 그 사람 브라우저에만 남고 어디로도 보내지 않습니다.
링크를 나누면 고른 답이 주소 끝(`#r=`)에 담겨 친구에게 전해집니다.

| 파일 | 하는 일 |
|---|---|
| `index.html` | 처음 들어오는 문. 폰 언어를 보고 맞는 언어로 보냅니다. 자바스크립트가 꺼져 있으면 한국어로 읽힙니다 |
| `ko/` `en/` `es/` `pt/` `pl/` `ja/` | 언어마다 한 쪽. 글과 배지 100개가 들어 있어 자바스크립트가 꺼져 있어도 읽힙니다 |
| `js/lang.js` | 어느 언어로 열지 고르고, 고른 언어를 기억합니다 |
| `css/style.css` | 모양. 색, 글자 크기, 간격은 맨 위 `:root` 한 곳에 있습니다 |
| `js/globe.js` | 안개 낀 지구본(WebGL2). WebGL이 안 되면 `img/still.webp`를 보여 줍니다 |
| `js/app.js` | 세기, 결과 카드, 도감, 영상 |
| `js/data-ko.js` 등 여섯 개 | 업적 100개와 여행 여섯 번의 길. 언어마다 하나 |

내 컴퓨터에서 보려면 이 폴더에서 `python3 -m http.server`를 실행하고 `http://localhost:8000`을 엽니다.

## 가져다 쓴 것

| 무엇 | 어디서 | 조건 |
|---|---|---|
| 지구 위성 사진 | NASA Blue Marble Next Generation, 2004년 7월 (Reto Stöckli, NASA Earth Observatory) | 출처 표기 |
| 땅 모양 | [Natural Earth](https://www.naturalearthdata.com/) | 퍼블릭 도메인 |
| 제목 글꼴 | [Cafe24 Ohsquare](https://fonts.cafe24.com/) | SIL OFL 1.1, `licenses/Cafe24Ohsquare-OFL.txt` |
| 본문 글꼴 | [Pretendard](https://github.com/orioncactus/pretendard) | SIL OFL 1.1, `licenses/Pretendard-OFL.txt` |
| 제목 글꼴(영어, 스페인어, 포르투갈어, 폴란드어) | [Rubik](https://github.com/googlefonts/rubik) | SIL OFL 1.1, `licenses/Rubik-OFL.txt` |
| 제목 글꼴(일본어) | [M PLUS Rounded 1c](https://github.com/google/fonts/tree/main/ofl/mplusrounded1c) | SIL OFL 1.1, `licenses/MPLUSRounded1c-OFL.txt` |
| 본문 글꼴(일본어) | [Pretendard JP](https://github.com/orioncactus/pretendard) | SIL OFL 1.1, `licenses/Pretendard-OFL.txt` |
| 아이콘 | [Material Symbols](https://github.com/google/material-design-icons) | Apache 2.0, `licenses/MaterialSymbols-Apache-2.0.txt` |

글꼴은 이 페이지에 나오는 글자만 남기고 줄인 것이라 파일 안의 이름을 Dogam으로 시작하는 이름으로 바꿨습니다.
구름, 상어 지느러미, 펭귄 그림은 이 페이지를 위해 코드로 그렸습니다.

업적의 글, 영상, 태태고 이름의 권리는 태태고에게 있습니다.
