# 像素小人生成器（`packages/pixel`）

给 Kairopedia 的 `/maker` 画开罗风像素小人。Python 包名是 `kairopixel`。

```sh
python3 -m kairopixel.maker
```

需要 Python 3 与 `Pillow`。也可以在仓库任意位置用 `pnpm --filter @kairopedia/pixel run maker`。

它把每个零件画成一张 sprite sheet，写到 `apps/web/public/pixel/maker/`，并把有哪些零件写到 `apps/web/src/lib/figure-parts.json`。页面只把选中的图层叠起来，不在浏览器里重画。写出前会核对：叠起来的图层和这里直接画的小人是同一张图。

| 文件 | 作用 |
|---|---|
| `maker.py` | 画出全部零件并写到站点：头、发色、上衣、下装、鞋、眼镜、帽子、手上的东西 |
| `parts.py` | 这些零件怎么画。按开罗人物的画法归纳，不临摹某一张原作精灵 |
| `figure.py` | 一个小人怎么拼：头和身体两层，原点在脚下，动作是「画哪一格、头放哪」 |
| `shading.py` | 给头发、衣服加明暗过渡 |
| `engine.py` | 画布和颜色解析 |
