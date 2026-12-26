# やすらぎ農園

ブラウザで遊べる、のんびり3D農業経営ゲームです。ビルドは不要な静的サイトで、`index.html` を開くだけで動きます。

## 特徴
- 作物・釣り・採集・工房(加工品)・毎日のしごと・図鑑
- 釣りの難しさは「やさしい / ふつう / むずかしい」から選べます(初期値は「ふつう」)
- 離れていた間の農園の進み(最大2日ぶん)
- **オフライン対応**: 一度開けば、電波がなくても遊べます(Service Worker)
- ホーム画面に追加してアプリのように使えます(manifest.json)

## 構成

```
index.html        入口(タイトル画面・HUD)
manifest.json     ホーム画面に追加するための設定
icon.svg          アイコン
sw.js             オフライン対応(Service Worker)
css/style.css     見た目
js/data.js        作物・魚・採集物・加工品・実績などのデータ
js/game.js        経営ロジック(時間・経済・釣り・工房・ミッション・セーブ)
js/util.js        数学・ノイズ・ジオメトリ補助
js/models.js      作物・道具・飾りの3Dモデル
js/models2.js     建物・動物・人物の3Dモデル
js/world.js       地形・空・池・植生・天気
js/fx.js          パーティクル
js/field.js       畑のタイルと作物の表示
js/actors.js      農夫・お手伝いさん・犬・鳥などの動き
js/activities.js  釣りと採集
js/audio.js       効果音・環境音(Web Audio で生成)
js/ui.js          HUD・パネル・図鑑
js/input.js       カメラ操作・マウス/タッチ/キーボード
js/main.js        起動・ゲームループ
tests/test_logic.js  経営ロジックの動作テスト(Node で実行)
```

3D描画には three.js r128 を cdnjs から読み込みます。初回に一度だけインターネットへ接続すると、以降はオフラインでも読み込めます。

## ローカルで動かす

```bash
npx serve .      # または VS Code の Live Server などで index.html を開く
```

WebGL が必要です。`file://` で直接開くと動かない場合があるので、簡易サーバーで開いてください。
Service Worker は `https://` か `localhost` でのみ有効です。

## オフライン対応について

- 初回の読み込みでゲームのファイルを保存します。2回目以降は保存したものを使い、裏で最新版を取りにいきます。
- 更新したときは `sw.js` の `VERSION` の数字を変えてください(例: `v1.1.0` → `v1.2.0`)。古いキャッシュは自動で消えます。
- セーブデータはその端末のブラウザに保存されます。別の端末へ移すときは、設定画面の「セーブコード」を使ってください。

## テスト

```bash
node tests/test_logic.js
```

## GitHub に置く

```bash
git init -b main
git add .
git commit -m "やすらぎ農園 初版"
gh repo create yasuragi-noen --public --source=. --push
```

## Vercel で公開する

1. https://vercel.com で GitHub アカウントを連携し、「Add New → Project」を選びます。
2. 上の `yasuragi-noen` リポジトリを Import します。
3. Framework Preset は「Other」のまま、Build Command と Output Directory は空欄で Deploy します。
4. 以降は `main` へ push するたびに自動で再デプロイされます。

Vercel の CLI を使う場合は `npx vercel --prod` を実行してください。
