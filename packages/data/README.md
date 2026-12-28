# `@kairopedia/data`

Kairopedia 的结构化开罗游戏数据库，覆盖 101 款开罗游戏的基础档案、多语言名称、发售年表、系列关联、要素图鉴与相性组合数据。

## 许可说明（版权边界）

- **结构化 JSON 数据**：除下述第三方官方素材外，本包内的客观结构化 JSON 数据（`games/*/game.json`、词条目录与 `combos.json`）依据 [CC BY-SA 4.0](./LICENSE) 许可协议开放共享。
- **官方素材**：游戏图标、商店截图、官方简介原文，以及 `games/*/combo-icons/` 目录整体（从游戏中提取的图鉴、相性和角色配图及其清单）归 **© Kairosoft** 及各联名 IP 权利方所有，**不适用 CC BY-SA 4.0 许可**。图标、截图和官方简介存放在私有子模块 `kairosoft-assets/`，不在本包内。

## 目录结构

```text
packages/data/games/<game-id>/
├── game.json             # 作品基础档案（多语言名称、发售年表、App Store、series、tags 等）
├── combo-icons/          # 图鉴配图与 manifest.json（© Kairosoft，仅保存在本机，不进入仓库）
├── facilities.json       # 可选要素目录
└── combos.json           # 可选相性组合表

kairosoft-assets/                 # 私有子模块（© Kairosoft，不适用 CC BY-SA 4.0）
├── icons/<game-id>.<ext>         # 官方应用图标 / 复古精灵图，扩展名与 game.json 的 icon 一致
└── official/<game-id>/
    ├── media.json                # 官网链接、官方简介与截图元数据
    └── *.webp                    # 按平台收录的实机截图，每个平台最多 4 张；手机图语言按简中、繁中、日文取第一套
```

没有子模块访问权限时，`kairosoft-assets/` 为空目录，校验会跳过图标和截图文件是否存在的检查；设置 `KAIROPEDIA_REQUIRE_ASSETS=1` 后缺失即报错。

每作在 `game.json` 的 `catalogTypes` 中声明图鉴分类和顺序。图鉴顶层的 `label` 指定本作的表名，省略时沿用通用分类名。继承费用、结算计分等没有对应分类的规则表使用 `mechanic`。外部资料在每条 `source` 中填写对应的完整 HTTP(S) 链接，页面会合并同一表内的重复链接。

从游戏文件整理的条目用 `sourceVersion` 写明读的是哪个版本，只写平台和版本号。Switch 版写基础包合并的更新版本，例如 `Switch v7`；Android 版写安装包的版本，例如 `Android 1.6.4`。文件、表名和行号写进 `source`。出处引了游戏文件却没有 `sourceVersion`，或格式不符时，`pnpm validate` 会报错。版本、文件名和行号只供维护者核对，不写入公开备注或列名。页面只从出处中提取 WikiWiki 作品链接。直接读取自游戏文件与语言包的条目以游戏数据本身为准，无需额外人工实机复核。

各图鉴可用 `columns` 按显示顺序为 `stats` 字段指定 `label` 和可选的 `suffix`，例如 `school.json` 的 `cost` 表示升级费用，`research.json` 的 `cost` 表示研究费用。未指定的字段沿用通用列定义，两处都没有列名时，构建会报错。玩法问答另存于 `content/guides/basics/<game-id>.json`。游戏版本、数据表和 ID 写进分类或单条问答的 `source`，不要写进标题、问题或答案。

图鉴可用 `highlights` 按顺序指定最多两个摘要字段，例如 `"highlights": ["build", "size"]`。字段必须互不重复且在本组 `stats` 中出现。省略时按列顺序取词条的前两个短属性，填 `[]` 可关闭摘要。其余属性仍显示在详情中。

完整配图默认卡片，部分配图默认表格、可切换卡片，无图使用表格。缺图不影响搜索、筛选和详情。

作品有专用评级名称时，在 `combos.json` 的 `ratingLabels` 中按评级填写多语言名称，未填写的沿用默认名称。例如《动画制作物语》的 `creative` 显示为「绝妙」。`bonus` 只记录额外效果，重复填写评级会让双要素组合失去分组展示。摆放条件写在 `note`。

组合的一个位置能放几种设施、效果又相同时，在 `items` 的那一项用 `id` 写其中一种，用 `or` 列出其余同类型的 ID，并在 `note` 里说明。反查只列一行，搜索、筛选和图鉴的组合计数都算上它们，规划器里放哪一种都能凑成。

## 布局图

在 `game.json` 的 `layoutLinks` 中填写站外参考图的 `title`、`author` 和 HTTPS `url`。这里只链接原文，不转录原图。未核实占地的游戏可用 `layoutMarkerType` 指定一个图鉴类型（如 `facility`），以单格标记表示相对位置，不把示意尺寸写入图鉴或当作游戏预设。

简单预设写在 `game.json` 的 `layoutPresets`，多阶段和分区地图由 `src/maps/` 按游戏 ID 生成，加载时排在手写预设前，一起校验。每项包含 `id`、`label`、`w`、`h`（1 至 88 格）和 `source`，可用 `note` 说明版本和限制。`preset` 引用同尺寸预设，旧分享链接也用这个 ID，不能按尺寸合并或重命名。

坐标从左上角 0 开始。`layer` 区分独立画布；同层切档按 `origin` 的差值平移，游轮 `insert` 记录从哪一行开始累计插入多少行。`blocked` 表示当前档不可用的格，`marks` 只标记地形或初始物件。城镇另用 `heights` 和 `water` 检查普通建筑的平地条件。`areas` 记录可选分区，由矩形并集构成；`requires` 中任一区已开即可，布局的 `open` 保存已开区 ID。自定义尺寸不继承地形和障碍。参见[坐标与障碍](layout-geometry.md)和[游戏内判定](layout-placement.md)，规划器不模拟剧情、费用、施工、住户及实时地形变化。

`marks` 默认只提示。南国度假岛用它记三座岛开局的海面、草丛、道路和港口，字符图在 `src/maps/islands.ts`，没有标记的格是沙滩；规划器据此标出没接上路的设施，并拦下没对齐的道路和不合岸边要求的摆放。`terrainOnly` 按标记名列出允许覆盖的 `type:id`，检查设施所占的每一格。公寓未分组格（含门）按室内检查。农场按原图为 136、135、137 预留三格入口。`obstacle.label` 指向成组清除的标记，`locked` 为真时不可清除。布局的 `obstacles: true` 表示保留这组障碍，旧链接未指定时按已清除处理，锁定档除外。固定的 `blocked` 不受影响。

`terrain` 仅保存相对预设的改动，键为本图 `y * w + x`。都市岛填海、森丘局部清河写 0；两款城镇写 `H + 100 × A`（空地、道路、水域的 A 分别为 0、1、2），不区分道路材质。分享链接将连续同值格压缩为 `[起点, 长度, 值]`。海洋盛宴的地板由 `layoutRules.floorChange` 和当前设施逐格推导，不写入 `terrain`。

`layouts/start.json`（`id: start`）记录游戏开局时的布局，和演示布局分开。`layoutRules.rotate` 是允许旋转的词条列表，`keepLast` 限制预设下单件拆除。长方形用宽高表示方向，正方形另用 `turned: true` 记录转向。海洋盛宴的两份列表与残骸坐标见 `src/maps/baratie.ts`。

车站的 `sections` 按区保存楼面 `F`、上轨 `U` 或下轨 `D`，`left`、`right` 各按四格计次。梯位的 `direction` 从 0 到 3 依次为上、右、下、左。南国度假岛有门的设施也用它，朝左右时宽高互换；旧链接没写的按配图补成朝下，竖放的朝右，港口朝左。车站需先切到上层开通楼面，游轮按船长自动确定邻层。百货通道用 1 表示已铺、0 表示拆除。洞窟地形见 `caveTools`，98、99、100 分别表示向下挑空、上方挑空、上下连通。布局文件只记一层，跨层方案用分享链接保存。

设施占地和地图大小分开记录。`demo` 的宽高只用于摆下示例，不能当成游戏地图尺寸。录入预设前先看[地图边界与扩建依据](layout-bounds.md)。以下列号从 1 开始，按词条来源定位到 Switch 英文表的行，不按图鉴顺序猜编号。

| 作品 | 占地依据与限制 |
| --- | --- |
| 像素牧场、晴空农场 | `chips.txt` 第 14、15 列。牧场中相同设施不同朝向的宽高互换。 |
| 闪耀滑雪场 | `mapchip.txt` 第 11、12 列，与第 13、14 列旋转后相符。`lift.txt` 的缆车长度随线路变化。 |
| 洞窟冒险团 | `Chip.txt` 倒数第 5、4 列。编号 210–213 的招租店名分别标明 1–4 格，可作对照。 |
| 篮球、摔跤、高尔夫、水上乐园 | `tenantData.txt` 的地块列表和形状码分别在第 16/18、13/14、13/14、28/29 列。地块数等于宽高之积。形状码 0、1、2、5、7 分别对应 1×1、2×1、2×2、4×4、3×3。摔跤按来源 ID 对照 Switch 同名行。 |
| 魔王城、游戏厅 | `tenantData.txt` 第 10/11、16/17 列均为单地块、形状码 0。游戏机座位数不是格数。 |
| 探险顽皮动物园 | `tenantData.txt` 第 12、13 列，结合 `Zoo_sc.csv` #00610：合并区域为宽高各不超过 4 的矩形。四格的两个同名项按形状码顺序对应长条和方形。 |
| 游乐园 | `Attraction.txt` 第 4 列为变长列表长度，跳过列表和两个偏移量后读取固定项目的宽高。可变项目用 `Facility.txt` 末尾的两个 `BuildCommand.txt` 编号还原默认朝向的主体及出入口。`plot.body` 和 `plot.gate` 按外接框相对坐标 `y * w + x` 记录，轨道保留轮廓顺序。自定义画布和旧链接中的单点不自动扩展。 |
| 便利店 | `Chips.txt` 的 `sizeWidth/sizeHeight` 均为 1（货柜占地），`shelfType` 指向 `ShelfType.txt` 第 31、32 列的陈列列数与层数。`layoutMarkerType: product` 每格表示一个陈列位。 |
| 宇宙探险 | `Map.Build` 逐格设置模型，23 项均为 1×1。 |
| 大江户、都市大亨 | `NewGamePara` 调用 `AddKentiku` 注册占地码，按文件列×行记。翻向不交换宽高。 |

《ONE PIECE 海洋盛宴》按 Switch v3 的 `Architecture.txt` 前置关系依次解锁 100 至 119。`baratie_1f.map` 每格第 7 个整数标记扩建编号，初始为 -1。只计地板（1）和可改建甲板（14），不计不可覆盖的甲板（52）。`layoutAnchor: "bottom-right"` 保持右下船角 (76, 70) 不变，向上、向左扩建。画布和布局文件仍从左上角计坐标，设施和区域随宽高差平移。其他作品默认固定左上角。设施占地按 `ChipModel.txt` 第 28 列与第 96 列指向的 `chipsettings/structure.txt` 的 `Size` 交叉核对。

有布局玩法的作品可在 `games/<game-id>/layouts/*.json` 放网格布局，页面 `/games/<game-id>/layouts` 把它们列在「从参考布局改」里。作品有 `comboRange` 时，`demo.json` 至少要凑成一组组合，网站测试会检查。

地址栏的 `#plan=` 始终带着当前布局和它的其他楼层。本机存过的布局打开后接着编辑，其他链接先只读，点「改成我的」才另存。每款作品在本机最多保留 12 份。

`#combo=<组合 ID>` 和 `#piece=<图鉴类型>:<词条 ID>` 带着一组组合或一件设施进入，先问放到哪张图，图鉴和反查的「摆到地图上」就是这种链接。哪些能摆由 `apps/web/src/lib/layout-catalog.ts` 统一判断：设施要有占地尺寸，且不在 `layoutSkip` 里；组合的成员都要能摆，且组合不在 `skip` 里。

`game.json` 的 `layoutSkip` 列出游戏文件里有、玩家却建不出来的设施（`type:id`）。规划器不提供它们和用到它们的组合，图鉴照常保留。旧布局里已经摆上的仍显示名字，标红并提示可以删掉。列入前先查建造标志、开局地图和各种解锁途径，再看攻略站的建筑表和组合表里有没有；只是缺配图不能列入。以后找到获得途径，从清单里删掉就会恢复。现有条目都没有进游戏核对，依据如下：

| 作品 | 设施 | 依据 |
| --- | --- | --- |
| 发现动物公园 | 桥、秋千、大佛、16 种基地等 31 件 | 开局地图、研究、投资、访客奖励和告示板都不给。WikiWiki 的建筑表没有它们，用到它们的 11 个组合也都没有收录。 |
| 金字塔☆王国 | 3 种踏板 | 带 `FLAG_NOT_BUILD`。 |
| 晴空农场 | 道路（第15号） | 不能建造，开局地图上也没有。玩家铺的是 `facility-f6`。 |
| 口袋学院3 | 河川 | 不能建造，开局地图上也没有。 |
| 海鲜寿司 | 冷藏库 | 可建的设施里只有它没有解锁脚本，WikiWiki 也没有。 |
| 都市大亨 | 海水浴场、银行 | 五张开局地图都没有，也没找到开放它们的脚本，WikiWiki 的建筑表未收录。 |
| 大江户 | 鸟居、高层批发商店、金山 | 开局地图、研究和排名奖励都不给，程序里没有开放它们的代码。WikiWiki 的建筑表没有前两件，并注明金山还没找到取得方法。 |

布局文件中，`grid` 给出宽高（格），`zones` 是布局中划出的区域（例如《幸福公寓物语》的一套公寓，可用 `floor` 指向地面词条），`tiles` 是放置的设施，`ref` 指向图鉴词条，图鉴没有的部件用 `label`。词条有 `size` 时，格子的宽高须与之相符，允许旋转的作品可交换宽高。

组合能放进网格的作品须在 `game.json` 用 `comboRange` 写明生效范围，否则网站构建失败。`text` 是页面显示的规则，`source` 是出处，优先用游戏内说明或游戏程序，其次用攻略。查不到出处时先不开放布局页，不要按其他作品推测。`kind` 有四种：

| `kind` | 成立条件 |
| --- | --- |
| `square` | 存在一个边长为 `side` 的正方形，碰到每个成员的至少一格。「相距 2 格以内」等同于 `side: 3`。`hub: true` 表示只要有一个成员能分别和其余每个成员凑进这样的正方形，其余成员之间可以更远。`hub: "first"` 限定只能从组合第一项起算，例如游轮的剧院。`stretch: true` 表示正中一格可以换成一座多格建筑：各项都紧挨着它（含斜角）也算，它不必是成员。 |
| `row` | 成员在同一排横向相连，不留空格，顺序不限。高度不同时默认按底边对齐，`align: "top"` 改为顶边对齐。`gaps: true` 表示同一排即可，不必相连。 |
| `touch` | 成员经由共用的边连成一片，斜对角不算。 |
| `zone` | 成员完整落在同一个区域。组合另填 `floor` 时，区域地面须相符。 |

`square` 的两件组合设 `pairs: true` 时按配对计数，同一件可以参与多对，交换顺序不重复计数。温泉物语2 的配对数不等于每座设施的加成次数。

当前规则无法判定的条目把 ID 列入 `skip`。

`credit` 记录布局作者和许可：`permission` 只能是 `own`（本站自己排的）或 `granted`（作者已同意在本站发布）。转录他人发布的布局前须先取得作者同意，署名不等于授权。`demo: true` 表示仅演示功能的示例，页面会注明不是实机通关布局。

## 图鉴素材

图鉴与反查配图只从本作的 Switch 游戏包（NSP）或 Android 游戏包（APK）提取。WikiWiki 可用于核对词条资料，不用网页图片、宣传素材或自行绘制的图片补缺。没有合适的包、无法解析资源或不能确定词条对应关系时留空。

每批只用一个游戏包。顶层 `source` 填写包文件名，`nspSha256` 或 `apkSha256` 填写对应文件的 SHA-256（64 位小写十六进制）。Switch 本体合并了更新补丁时，`source` 仍填本体 NSP，`update` 和 `updateSha256` 填写补丁 NSP 的文件名和 SHA-256。每张图在 `origin` 记录包内资源定位，从图集裁切时记录原图路径和裁切坐标。单图不能另填 `source`。

原始素材、裁切图和 `batch.json` 放在独立的私有目录，与导入生成的 `combo-icons/` 一样不提交到 Git。每款作品使用独立的 `batch.json`，`file` 相对于清单。按游戏、分类、词条 ID 和中文名核对，不能根据行号、译名相似或续作关系猜图。保留实际像素，不预先放大。

Switch 版的批次由私有素材仓库的 `kairosoft-assets/scripts/catalog-images/` 生成，解包后的 Android 版也可以用。导出规则和导入脚本随游戏素材存放，不在本仓库公开。`catalog_images.py` 负责读数据表、解包图集、按动画帧合成和裁边，`catalog_images_games/<game>.py` 记录每款作品用哪一列找图、取哪一帧、怎样拼合图层。运行 `KAIRO_ROMFS=<解包目录> python3 kairosoft-assets/scripts/catalog-images/catalog_images.py <game> --sheets <联系表目录>`，脚本在 `<解包目录>/_wiki/images/<game>/` 写出整作批次，并按分类生成带词条名称的联系表。解包目录按 `<解包目录>/<作品文件夹>/assets/` 存放，只保存在本机。作品文件夹里的 `extract.json` 记录游戏包，Android 版在 `apk` 填 APK 的路径。

写规则时按数据表里的图片列和动画定义取图，不按词条顺序推算编号。人物取原作的自然站姿，有斜侧面站姿时优先用斜侧面，头和身体用同一个朝向，不为了正脸另换头部。设施有多个朝向时取看得到门、柜台或座面的正面，优先用贴图里没有镜像的那一向。多格建筑拼齐全部地块。拼不出完整画面的词条留空。《口袋学院物语3》的规则只画地形和植物，其余配图来自早先的切图清单，规则里的 `KEEP_PUBLISHED` 把它们原样带进批次。

```json
{
	"game": "hot-springs-story-2",
	"source": "hot-springs-story-2-1.5.4.apk",
	"apkSha256": "<替换为 APK 的 64 位小写十六进制摘要>",
	"images": [
		{ "type": "region", "id": "region-1", "name": "油菜花田", "file": "canola.png", "origin": "canola.png" }
	]
}
```

在仓库根目录运行 `uv run --with pillow python kairosoft-assets/scripts/import-catalog-icons.py /path/to/batch.json`。每次导入是整款游戏的完整快照，校验通过后替换 `combo-icons/`，未列出的旧图会移除。首次接入前先移走未托管的旧目录。清单重复、名称不符、空图、动图或转码丢失可见像素都会中止导入。

`pnpm --filter @kairopedia/web dev` 和 `build` 只复制当前图鉴仍收录的游戏包配图及其匹配场景。旧清单中的网页补图（含混合批次）、已删除的分类和词条及其场景会被跳过，不改动本机原图和清单。保留的 WebP 复核 SHA-256 后复制到 `apps/web/src/catalog-preview/`，由图鉴、反查和角色库共用同一张图，默认按原宽高的 2× 显示，图鉴和反查的列表里宽高最多 144px，放不下的缩到能完整显示。更新清单后重新构建或重启开发服务。

云端没有本机的游戏包和导入清单。更新配图时，先运行 `pnpm --filter @kairopedia/web sync:icons`，再用 `apps/web/src/catalog-preview/<game>/` 整目录替换 `kairosoft-assets/catalog/<game>/`，仅提交已核验的网页 WebP。没有本地清单的作品使用这份发布图，仍按当前图鉴分类和词条 ID 过滤。

发布图集中存放在仓库根目录的 [`kairosoft-assets/`](../../kairosoft-assets/README.md)，只用于识别词条和角色，归 © Kairosoft 及相应权利方所有，不适用开放数据或代码许可。店员、角色和顾客分类的配图都进入 `/characters` 角色一览，其中的全身像（高度不小于宽度的 1.6 倍；《电影工坊物语》人物矮，按 1.5 倍）还会在首页刊头走动。构建时另存一份朝左站、去掉脚下阴影的版本，不改图鉴配图；接入人物朝右或脚下带阴影的新作品时，在 `apps/web/scripts/cast-sprites.mjs` 登记朝向和阴影颜色。撤下某款作品的素材时，同时移除该作的本地 `combo-icons/` 和 `kairosoft-assets/catalog/<game>/` 后重新部署。

## 生成补录清单

在仓库根目录运行 `node packages/data/scripts/coverage.ts > coverage.csv`。脚本先校验全部游戏数据，再直接按本仓库的 `packages/data/games/*` 与 `content/guides/basics/*` 汇总各作的收录分区、玩法形态、已有分类及条数、图鉴数、组合数、问答数、来源完整度与官网信息。

无逐条来源的记录仍可能有作品级说明；示例数按来源中明确标有「脚手架」的图鉴和组合统计；报告不检查链接是否可访问。
