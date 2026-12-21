# 花言葉クイズ

花の写真と名前を見て、4つの選択肢から **その花の花言葉をすべて** 選ぶクイズ。正解は1〜4個（花言葉の数まで）でランダム。

公開: https://al00000000.github.io/flower-quiz/

## データ
- 花言葉: [花言葉-由来「花言葉一覧」](https://hananokotoba.com/hanakotoba-ichiran/) の「全般」を正解に使用。色・種類別は解説にのみ表示。
- 不正解の選択肢は他の花の花言葉から選ぶ。同じ花の色別花言葉や、包含関係にある似た言葉（「純潔」と「純潔な愛」など）は除外。
- 写真: 日本語版ウィキペディア各記事の代表画像（Wikimedia Commons）。植物画・果実・同名の別物（競走馬・鳥）になっていたものは `tools/image_overrides.json` で差し替え。

## 作り直し手順
```
python tools/parse_list.py          # tools/cache/list.html（一覧ページを保存したもの）→ flowers_raw.json
python tools/fetch_images_meta.py   # Wikipedia代表画像とライセンス（title_overrides / image_overrides を反映）
python tools/download_images.py     # images/ に保存（500pxサムネイル。720px等の非標準サイズは429で詰まる）
python tools/build_data.py          # flowers.json
python tools/deploy_pages.py        # gh-pages ブランチへ公開
```
「よく見る花」の範囲は `tools/famous.txt` を編集。写真の確認は `python tools/contact_sheet.py famous <出力先>`。

## 開いたままのページの自動更新

`update.js` が3分おき（とタブに戻ったとき）に公開中のファイルを確かめ、中身が変わっていたら、ホームにいるときだけ自動で読み込み直す。版の番号などを手で上げる必要はなく、ふだんどおり公開すれば届く。
読み込み直してよい画面は `window.canReload()` で決めている。`update.js` は shikiho-quiz・easy-hayaoshi-quiz・melody-quiz・flower-quiz で同じファイルなので、直すときは4つとも直す。
