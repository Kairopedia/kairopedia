# Kairopedia 原创攻略与资讯

本目录存放 Kairopedia 的玩法速查、原创攻略、新手指南与版本资讯。

## 目录约定

- `basics/<game-id>.json`：作品概览中的玩法速查。`topics` 按该版本的实际玩法分组，每组有 `title` 和若干 `entries`（`question`、`answer`），`sources` 列出核对依据。只收录有资料的机制，不用空分类占位。数值表、可反查的组合仍放在 `packages/data`。
- `guides/<game-id>/<slug>.mdx`：对应某款游戏的原创攻略，frontmatter 中的 `game` 必须与 `packages/data/games/<game-id>/game.json` 的 `id` 一致。
- `news/<slug>.mdx`：新作发布、移植与版本更新资讯。

## 许可证

本目录下所有原创文字与配图采用 [CC BY-NC-SA 4.0](LICENSE) 协议发布。
