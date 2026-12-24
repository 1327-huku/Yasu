# やすらぎ農園

ブラウザで遊べる、のんびり3D農業経営ゲームです。ビルドは不要な静的サイトで、`index.html` を開くだけで動きます。

## 構成

```
index.html        入口(タイトル画面・HUD)
css/style.css     見た目
js/data.js        作物・魚・採集物・実績などのデータ
js/game.js        経営ロジック(時間・経済・収穫・釣り・図鑑・セーブ)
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

3D描画には three.js r128 を cdnjs から読み込みます。外部ファイルの取り込みは不要です。

## ローカルで動かす

```bash
npx serve .      # または VS Code の Live Server などで index.html を開く
```

WebGL が必要です。`file://` で直接開くと動かない場合があるので、簡易サーバーで開いてください。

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
