---
title: AI 使用量ウィジェット
date: 2026-12-03
summary: Claude と Gemini の「今週あとどれくらい使えるか」を、iPhone のホーム画面で見られるようにしたウィジェット。
cover: ""
icon: 📊
tags: iPhone, Scriptable, AI活用
order: 3
---

AI を何本も並べて使っていると、「今週あとどれくらい使えるか」がいちばん気になります。毎回アプリを開いて確認するのが面倒だったので、iPhone のホーム画面にウィジェットとして出すようにしました。

## しくみ

- iPhone の **Scriptable** というアプリで、JavaScript を書いて作っています
- Claude と Gemini（Antigravity）の、週ごとの残りの量を並べて表示します
- 残りが少ないときは、重い作業を待つか、別の AI に回すかを決める目安にしています

使い分けの考え方は、記事「[AI を3人チームで回す](../notes/ai-team.html)」に書いています。
