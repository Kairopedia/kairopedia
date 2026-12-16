# Kairopedia Pixel Art Generator (`packages/pixel`)

用程序复刻开罗像素美术、并生成 Kairopedia 站内插图的工具集。研究方法、实测数据、当前评分和后续路线见 [docs/pixel-art-study.md](../../docs/pixel-art-study.md)。

生成器（`kairopixel/`）：

| 文件 | 作用 |
|---|---|
| `figure.py` | 人物模型，照原作的拼法：`Cell` 是以脚下原点为坐标的一格像素，`Figure` 由一个头和一套服装组成，动作（`CLIPS`）是每拍「画哪一格、头放哪」的表。现有站、走、跑、挥手、欢呼、坐、打字 |
| `parts.py` | 原创的头和服装怎么画：发型、上衣（可选身板 `build` 和姿态 `pose`）、腿和走路的两格、背影、坐姿。按普查归纳的规则绘制，不转写原作。现有 53 个头、9 种发色、12 件上衣、7 种腿；第二批（手册 2.28）和第三批的 14 个发型（手册 2.29）每种特征照原作一个对应的头或服装的画法画，第四、五批的 22 个发型（手册 2.30）是日常发型，在刘海、分缝、长短和扎法上变化，大小和位置不超出原作的头（`python3 -m kairopixel.study.reach`）；`apart` 数两个头不看颜色差几格 |
| `shading.py` | 画格子时给每种材质加上半级的过渡色，并把头发和帽子的外圈换成它们自己颜色的深色（规则和取值依据见文件开头） |
| `reference.py` | 照原作逐格或逐行抄下来的基准件的入口：3 个头、3 件上衣、3 种腿，一把转椅（`props.office_chair`），灌木的轮廓（`plants.Hedge`）。只给评分用，不出现在站内图里。这些是原作素材的拷贝，和其他游戏素材一起放在私有子模块里（`kairosoft-assets/pixel/`），这个文件只负责加载；没有挂载素材时各表为空，站内图不受影响，`benchmark.py` 跳过三个人物和转椅，`study/hedge.py` 不能运行 |
| `cast.py` | 用原创零件配出的候选角色：`FIRST` 24 个只用第一批零件，`SECOND` 24 个每个至少穿一样第二批零件，`MIXED` 952 个按规则批量配（合起来 1000 个，样子两两不同），`STYLED` 144 个用第三到五批的 36 个发型按同一套规则配（每个发型 4 个）（零件轮流取，配法照原作的习惯，不用随机数）；`python3 -m kairopixel.cast` 出两张编号的总览图，每个角色下面是单独的头；`python3 -m kairopixel.cast export` 把每个角色的每个动作、每拍、每个朝向各导出一张 1 倍透明底 PNG 和说明，目录格式同 `study/dataset.py`（都写到缓存，不入库） |
| `character.py` | 入口：`figure(...)` 得到一个 `Figure`，`build_character(...)` 画其中一拍；示例人物表 |
| `props.py` | 家具：按 `(u, v, z)` 坐标用方块搭的 `Assembly`，白色长桌、显示器、键盘；转椅背对镜头时用 `furniture.SwivelChair` 的布局，面朝镜头时用方块搭 |
| `furniture.py` | 照《口袋学院物语3》的画法按「角色」布局的家具，每个角色一个颜色：`Table` 画板、转角、管腿和方腿、铁架、拼接、拼缝和影子，`Chair` 画从背后看的直背椅，`SlatChair` 是它带竖栏杆椅背的一种，`FacingChair` 画从正面看的软垫椅，`SwivelChair` 画从背后看的转椅，`Counter` 画柜子，`Box` 画箱体，`Flat` 画平放在桌上的纸，`Books` 画立着的书（站内工位图的转椅用的是 `SwivelChair`，其余还没有上站）。`tone` 按原作的方式把一个颜色变暗变亮，`colours` 从每种材质一个主色得到一件家具全部部位的颜色 |
| `plants.py` | 校门旁灌木的一比一尝试：`Hedge` 照抄轮廓（轮廓数据在私有子模块里，经 `reference.py` 加载）、按规则分部位上色。亮度档位对上八成，但看图是平涂的色块，不是一比一（手册 2.18），不要用来出图 |
| `scene.py` | `IsoScene`：按地格坐标摆放道具和人物，自动排序，带地板底座；`standing` 给手画的道具加原作式的贴地影子（底边下压暗的一行地板） |
| `pieces.py` | 逐格手画的道具，《口袋学院物语3》的画法：扭蛋机、杂志架、盆栽。开头是画一件新道具之前要过的六条（手册 2.25）。不依赖解包素材 |
| `engine.py` | `PixelCanvas` 与旧的道具原语。贩卖机尚未通过 1:1 评分；旧的扭蛋机、杂志架、盆栽站内已不用，只留给 `study/own.py` 做新旧对照 |
| `island.py` | 首页的小岛：两层的资料馆和它的院子，《口袋学院物语3》的室外画法（平面屋顶、木板墙、近黑轮廓但墙脚不描；树冠和告示牌逐格手放）。手册 2.26 |
| `generate.py` | 生成站内插图 |

测绘原作的工具（`kairopixel/study/`）：

| 文件 | 作用 |
|---|---|
| `native_grid.py` | 取 Steam 商店截图，相位锁定还原 1× 原生网格，抠出精灵，导出坐标放大图 |
| `benchmark.py` | 把程序生成的精灵与原作逐像素比对，输出尺寸 / 形状 / 像素评分和对照图 |
| `survey.py` | 按脸部特征从全部 1× 网格里批量找出人物，统计比例、轮廓、配色和逐格画法，并检查原创人物的头是否落在实测范围内（脖子以下由 `replica.py` 检查） |
| `backview.py` | 找出并测量背影人物，检查原创背影的头 |
| `kairo_assets.py` | 读《口袋学院物语3》的精灵文件（需自备，不入库），看原作怎么拼人、动作和房间 |
| `replica.py` | 一比一基准：让生成器原样重画《口袋学院物语3》的人物，9 拍逐像素比，报告每个人物差几个像素 |
| `paint.py` | 量原作怎么上色（每个部位的颜色数、上衣三档明暗的面积、亮度和饱和度），并用同一读法量原创人物 |
| `furniture.py` | 家具的一比一基准：按每件写明的设定（`Table` 和几种椅子）重画原作的桌子和椅子，逐像素比，报告形状和颜色各差几个像素；`--search` 检查桌子的设定 |
| `tones.py` | 原作怎么配色：各部位相对主面有多亮、`tone` 猜颜色的误差、哪个面更亮、影子和地面的关系 |
| `reach.py` | 原创的头有没有超出原作的尺度：和《口袋学院物语3》的 63 个头按嘴叠起来，数每个头有多少格、多少格落在原作的头几乎不到的地方 |
| `hedge.py` | 灌木的一比一检验：原作自己四份副本之间差多少，`plants.Hedge` 和它们差多少 |
| `edits.py` | 原作怎么把一件改成另一件（换色、换房间、换材质），逐格验证；`--blind` 用这些改法做几件新的，和原作打乱出盲测图（写到缓存，不入库） |
| `own.py` | `pieces.py` 那三件是怎么从原作读出来的：每样画法和颜色借自原作哪一件；各自和站内原来的那件、原作并排画在站内地板色上，报刊角新旧对比；`--versus` 出给评审二选一的图（写到缓存，不入库） |

用法示例：

```python
from kairopixel.character import figure

writer = figure('side-part', 'blazer', 'chinos-sneakers')
frames = writer.frames('walk', view='front', facing='left')   # 每拍一张 PixelCanvas 和原点的像素位置
frames[0][0].to_image(scale=4).save('walk-0.png')
```

命令都在本目录（`packages/pixel`）下运行；Python 包名是 `kairopixel`，`kairopixel/` 是生成器，`kairopixel/study/` 是测绘原作的工具。也可以在仓库任意位置用 `pnpm --filter @kairopedia/pixel run render`（或 `benchmark`、`survey`、`replica`）。

## 1:1 复刻流程

```sh
python3 -m kairopixel.study.native_grid fetch burger-bistro-story forest-camp-story cafe-master-story
python3 -m kairopixel.study.benchmark
```

样本只用于研究，缓存在 `packages/pixel/.ref-cache/`（已忽略，不入库）。当前 3 组人物基准的尺寸与原作一致，像素吻合 97%–99%。

## 重新生成全部插图

需要 Python 3 与 `Pillow`：

```sh
python3 -m kairopixel.generate
```

输出目录：`apps/web/public/pixel/`（4× 最近邻无损 PNG，前端配合 `pixel-art` / `image-rendering: pixelated` 渲染）：

- `kairo-wiki-island.png`（原生 `88×78`）：双层翘檐图书馆主岛 + 侧翼玻璃阅览温室 + 室外木书架 + 锦鲤水池
- `kairo-combo-books.png`（原生 `48×42`）：堆叠精装百科书 + 红丝带书签 + 像素星芒（站内已不再引用）
- `kairo-logo.png`（原生 `16×13`）：站点 Logo，图书管理员的脸
- `kairo-dev-desk.png`（原生 `96×64`）：办公室地板上的工位、转椅、坐姿攻略作者与盆栽
- `kairo-news-stand.png`（原生 `96×64`）：木地板上的扭蛋机、杂志架、盆栽与图书管理员
- `kairo-game-corner.png`（原生 `96×64`）：石板地上的钴蓝自动贩卖机、盆栽与玩家小人
