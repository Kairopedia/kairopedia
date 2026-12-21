import type { Game } from '@kairopedia/schema'

import type { Difficulty, Gameplay, Layout, Preference } from '@/lib/play-filters'

// Reviewed against each game's in-game help, catalogs and 玩法问答. These are
// positive recommendations, not an exhaustive inventory of every mechanic.
// The optional number is the row in the official zh-Hans text table that
// confirms continuing the same save. New Game+ alone does not qualify.
type Review = [modes: Gameplay[], layout: Layout, difficulty: Difficulty, reason: string, evidence: string, ending?: 'endless' | number]

// Layout concerns normal progression, difficulty the opening, not completion.
// Conflicting player reports ('mixed') never qualify for a specific rating.
export const reviews: Record<string, Review> = {
	'8-bit-farm': [['build'], 'plan', 'mixed', '把花田和设施搭成景区，吸引游客来牧场拍照。', '花田和路要一起排。有人很快学会，也有人觉得教程太长、菜单难找，赚钱慢又是另一个问题。', 1455],
	'anime-studio-story': [['create'], 'minimal', 'easy', '招人、接单，再为动画挑舞台和内容。', '主要选舞台、内容和员工。经营容易入手，但有人嫌引导少，隐藏内容可能要查表。', 221],
	'basketball-club-story': [['train'], 'mixed', 'mixed', '练好攻防阵容，把场边设施连成专区。', '有人照图搭设施，有人只练球员。有人很快学会，也有新手卡在开局训练资源少、比赛打不顺。', 1434],
	'beastie-bay': [['build', 'battle'], 'plan', 'mixed', '建设荒岛据点，捕捉怪物。解锁托管后，除头目战外都可以自动战斗。', '战斗好懂，但有玩家刚开几个区域就打不过。地形和前期木材不足还会限制拆建。', 1136], // #1133
	'biz-builder-delux': [['shop'], 'plan', 'hard', '自己排货架、留通道，把小店做成全国第一。', '每家店要排货架和通道，还得兼顾地区发展。玩家提到教学不足，初次同时管店和扩张容易顾此失彼。', 'endless'], // 关于结局 #603
	'bonbon-cakery': [['shop', 'cook'], 'minimal', 'hard', '往蛋糕上叠奶油和水果，试出不同甜点。', '开店要先管住成本。有玩家一开始难盈利，也有人低等级就陷入负债。赚到钱以后，比赛评分和配方仍可能卡住。'],
	'boxing-gym-story': [['train'], 'minimal', 'mixed', '为拳手制定训练计划，逐级挑战金腰带。', '重心在练拳手，也能摆器材。有人觉得操作简单，也有人第一轮吃力，练到上限再查选手资料。', 1595],
	'burger-bistro-story': [['shop', 'cook'], 'minimal', 'hard', '从肉排到酱料，一层层搭出招牌汉堡。', '店内位置固定，主要做汉堡。开局食材和点数少，熬过前期后自由度高。', 3728],
	'cafe-master-story': [['shop', 'cook'], 'light', 'easy', '调饮品、研究餐点，再搭成咖啡店套餐。', '不必专门留路，普通经营较轻松。想收齐饮品比日常开店更需要查表。', 833],
	'cafeteria-nipponica': [['shop', 'cook'], 'minimal', 'hard', '外出找食材，用已有菜品开发新菜单。', '餐桌和装饰按固定位置放，主要开发菜谱。前期别急着开分店，现金流比摆桌更要紧。', 549],
	'cavern-adventurers': [['build', 'battle'], 'mixed', 'mixed', '向下挖洞、架桥，派冒险者讨伐魔物。', '多层洞窟难找设施，有人觉得主要在等。引导和资源系统让不同玩家感受到的难度差异大。', 1013],
	'convenience-stories': [['shop'], 'light', 'hard', '调整货架上的商品组合，凑出特色专柜。', '货架搭配有加成，但开局更容易栽在库存和现金流。能自己摸索，不代表不会亏钱。', 6596],
	'demon-castle-story': [['build', 'battle'], 'mixed', 'mixed', '布置陷阱和房间，魔物会自动迎敌，危急时魔王也要亲自出战。', '陷阱、房间和魔物培养都能影响防守。有人觉得简单，也有人开局就卡，不能只看阵型。', 958], // #1025
	'doraemon-dorayaki-shop-story': [['shop', 'cook'], 'light', 'easy', '寻找甜品配方，扩建自己的和果子店。', '剧情和甜品制作容易入门，家具分区有帮助，追全成就更值得查解锁条件。', 1086],
	'dream-house-days': [['build'], 'plan', 'mixed', '用家具组合打造专用房间，提高租金和舒适度。', '普通版玩家会按户型安排家具、权衡舒适度和租金，挪家具也有人嫌麻烦。DX 的专用房间组合不能直接套到普通版。'],
	'dream-park-story': [['build'], 'plan', 'mixed', '从过山车到花车巡游，规划自己的主题乐园。', '操作简单不代表收支好管。有人觉得难度适中，有人因赤字重开。大型设施需要预留空间和路线。', 1249],
	'dream-town-island': [['build'], 'light', 'easy', '从空地开始造城，为店铺寻找设施搭档。', '造城是核心乐趣，但不照图也有玩家顺利推进。后期居民多了，操作会变密。', 1346],
	'dream-town-story': [['build'], 'plan', 'mixed', '规划居民区，组合店铺建出专卖街。', '建筑入口要朝路，免费版有玩家反馈移位次数受限。有人少开店就能悠闲玩，也有人卡在教程和收入。'],
	'dungeon-village': [['build', 'battle'], 'light', 'easy', '建镇吸引冒险者，送装备、转职，再派他们打怪。', '多位玩家不追求布局也能推进。先控建造开支，有新手因为月末赤字去查攻略；照图摆村并不能解决收支问题。', 325],
	'dungeon-village-2': [['build', 'battle'], 'light', 'easy', '带冒险者和驯服的怪物，辗转多张地图建村。', '队伍练起来后不靠相性排布也能过图。装饰和分区能提高收益，追求效率时仍有规划空间。', 1961],
	'epic-astro-story': [['build', 'battle'], 'plan', 'hard', '一边建设外星基地，一边派探险队打怪开拓。', '地形和固定设施限制扩张，开局要省研究点。战斗难度跳升也会卡进度。', 493],
	'fashion-mall-story': [['shop'], 'light', 'mixed', '规划服装专柜、美妆沙龙和走秀场地。', '按同类归区就能玩，换位免费，但有人觉得操作别扭。有人推荐新手，也有人前期缺钱、缺强化素材。'],
	'final-frontier-story': [['build', 'battle'], 'plan', 'mixed', '把相邻设施搭成景点，派出战机后由飞行员自动迎战。', '小地图上设施挤，位置影响收益。玩家对战斗难度曲线评价相反。', 672], // #965
	'forest-camp-story': [['shop', 'build'], 'mixed', 'easy', '在山林间安排帐篷、篝火和户外用品店。', '赚钱普遍不难，但高地、营火和景观评价让部分人反复重摆。适合怕亏钱的人，不保证免布局。', 1339],
	'forest-golf-planner': [['build'], 'plan', 'mixed', '亲手设计球道、沙坑和果岭，再办锦标赛。', '球道、空间和景观要一起设计。有玩家推荐新人尝试，另有人觉得初期筹钱尤其难。', 509],
	'game-dev-story': [['create'], 'minimal', 'easy', '先接委托养团队，再试出畅销的游戏类型和内容组合。', '选题、招人、做游戏，开局先做小项目。可以自己试题材，不必先背相性表。', 301],
	'grand-prix-story': [['train'], 'minimal', 'easy', '训练车手、改装赛车，直接报名跑大奖赛。', '多位玩家觉得改车和带队容易学。核心是调车和比赛，不需要先研究建筑布局。', 418],
	'grand-prix-story-2': [['train'], 'plan', 'easy', '培养车手，按素材相性强化赛车。', '二代多种设施要贴路，并沿路接到场外主干道，先留路再扩建。养成易懂，后期跑比赛和等燃料更耗时间。'],
	'heian-city-story': [['build', 'battle'], 'plan', 'easy', '搭出小巷提高地价，召唤式神抵御入侵。', '有玩家没查资料就能上手。开局别把钱花光，小巷需要搭配，但改建成本低，可以边玩边试。', 706],
	'high-sea-saga': [['battle'], 'mixed', 'mixed', '布置船舱、培养船员，带队登岛打迷宫。', '有人把船舱排布当重点，也有人认为不必精摆。手机版有人觉得简单，也有人没看懂教学。DX 和免费版的养成成本分开看。', 'endless'], // 关于本作特色 #1383, #4965
	'home-run-high': [['build', 'train'], 'plan', 'hard', '在校园里建训练设施，带棒球队冲击甲子园。', '校园空间紧，建筑会挡路。新手还要同时摸索比赛和训练，开局有资金压力。', 621],
	'hot-springs-story': [['shop', 'build'], 'plan', 'hard', '调整客房与浴池的位置，搭出不同温泉功效。', '动线、人气和浴池搭配都要考虑，改建不便。新手可先看设施相性和道路示例。', 484],
	'hot-springs-story-2': [['shop', 'build'], 'plan', 'hard', '按设施相性排客房，再用花木和建筑搭配浴池。', '格子更细、布置灵活，机制仍多。房间和景观是常见查图点，不能简单说二代更容易。', 1367],
	'jumbo-airport-story': [['build'], 'plan', 'mixed', '规划跑道、停机坪和航站楼里的购物动线。', '要规划航站楼、景色和设施。有玩家首周目缺资源，也有人不看攻略就拿全成就。', 722],
	'kairobotica': [['build', 'battle'], 'mixed', 'mixed', '建设太空基地，量产开罗君组成巡逻队出战。', '有人觉得没有相性可研究，也有人为收益规划据点。有人开局任务顺利，另有人因扩建贵、兵力不足难以推进。', 293],
	'kingdom-adventurers': [['build', 'battle'], 'plan', 'mixed', '在迷雾中扩建王国，派居民讨伐洞窟。', '扩张要给新建筑腾位置，换职业也可能牵涉重建。有人偏放置，也有人觉得难上手。'],
	'legends-of-heropolis': [['build', 'battle'], 'plan', 'mixed', '重建城镇，组建英雄战队对抗邪恶组织。', '有玩家前期推进很快，也有人很早就放弃。后期还要为有限土地和建筑加成安排位置。', 1970],
	'magazine-mogul': [['create'], 'minimal', 'easy', '派记者取材，搭配主题和切入点做杂志特辑。', '选题、取材和培养员工是主线。有人直接推荐给新手，多位玩家认为比同类简单；仍有村庄建设。', 556],
	'magicians-saga': [['battle'], 'minimal', 'easy', '强化魔法、结识伙伴，反复挑战关卡。', '救出居民会开放建造点。先花水晶开哪家店、强化哪种属性更关键，有玩家没开黄金商店和法杖商店也能通关。战斗易懂，后面会反复刷关。'],
	'march-to-a-million': [['create'], 'minimal', 'hard', '从选拔和培训歌手开始，出专辑、办演唱会。', '不用规划街区，但签唱片公司、艺人属性和提示不足会卡进度。追成就更值得查表。', 309],
	'mega-mall-story': [['shop'], 'mixed', 'easy', '把合适的店铺放在同一层，组成专卖楼层。', '平面楼层容易理解。有人轻松上手，也有人到后期才查隐藏组合和对称布局。', 440],
	'mega-mall-story-2': [['shop'], 'light', 'easy', '照着楼层词典搭专柜楼层，再打通周边交通。', '日常经营较宽松，少量邮件任务会指定位置。追求全收集再看专柜和解锁表。', 1694],
	'ninja-village': [['build', 'battle'], 'light', 'mixed', '规划村庄生产赚军费，再编排兵种打会战。', '村庄规划能增收，但不太靠凑相性。兵种与阵容才是让部分玩家卡住的地方。', 724],
	'oh-edo-towns': [['build'], 'plan', 'mixed', '把契合的店铺建在一起，连成江户小巷。', '有人一开始弄不懂教程，也有人觉得赚钱容易。小巷组合常有人查表，提前分区能省下改建费用。', 529],
	'one-piece-grand-gourmet': [['shop', 'cook'], 'mixed', 'easy', '出海搜集食谱和食材，回到餐厅研发料理。', '日常通关和追求漂亮高效的餐厅是两种目标。有人嫌摆设复杂，也有人觉得不必挤在一起。', 3479],
	'pocket-academy-2': [['build'], 'plan', 'hard', '围绕人气景点布置校园，陪学生升学就业。', '相性、用地和现金同时受限。前期别过度建设，想解锁特殊内容再查条件。', 856],
	'pocket-academy-3': [['build'], 'plan', 'easy', '组合三座设施发现人气景点，还能办文化节。', '多位玩家觉得好上手，开局留好工资和地皮预算。人气景点值得规划，有人看攻略后反而只顾凑组合。', 1097],
	'pocket-academy-zero': [['build'], 'plan', 'easy', '把契合的校园设施建在一起，发现人气景点。', '景点要凑建筑组合，有玩家反馈建筑不能直接移动，先留位置能少拆几次。能上手不代表必须照图。', 659],
	'pocket-arcade-story': [['shop'], 'plan', 'mixed', '把街机排成专区，格斗赛会自动进行，也能按键助攻。', '经营目标好理解，但有玩家觉得前期冷清难熬。分区之外，交友解锁机台是容易忽略的门槛。', 348], // #845
	'pocket-clothier': [['shop'], 'light', 'easy', '按商品相性摆货架，搭出当季穿搭。', '定好楼层分区就能开始，部分搭配不用精确相邻。有人很快拿到第一，后续换楼层比较麻烦。', 1330],
	'pocket-harvest': [['build'], 'plan', 'easy', '规划田地，把合适的设施搭成人气景点。', '种植和改良容易学。想补齐图鉴时，地块、附属建筑和作物条件才会挤在一起，可以自己试或查表。', 1557],
	'pocket-league-story': [['train'], 'minimal', 'easy', '招募球员、安排特训，比赛时球员自动踢，你可以下达进攻指令。', '建筑摆放占比低，主要招人练球和换阵型。引导和早期比赛相对友好。', 243],
	'pocket-league-story-2': [['train'], 'minimal', 'easy', '练出自己的球队，还要应对雨雪天气。', '训练场周围有固定空位，点空位选设施，球员自行使用。球员阵型会影响比赛，但不需要为建筑设计动线。入门较快，部分规则讲得不细。'],
	'pocket-stables': [['train'], 'plan', 'mixed', '挑血统、育赛马，训练骑手冲击三冠。', '玩家反馈牧场道路和距离会影响客流，建筑转向也有限制。有人觉得养马好懂，也有人前期新马赛打得吃力。', 713],
	'pool-slide-story': [['build'], 'mixed', 'easy', '用周边设施改变泳池气味，再规划水上滑梯。', '经营目标容易理解，池边摆设和造景自由。有人随手摆，也有人觉得整个园区规划复杂。', 1147],
	'pro-wrestler-story': [['train'], 'light', 'mixed', '训练摔跤手、安排擂台赛，经营自己的团体。', '玩家反馈器材和房间按需摆即可，不必凑景点。开局盈利和培养分配才有分歧，收藏品条件另可查表。', 2242],
	'quest-town-saga': [['battle'], 'plan', 'mixed', '按敌人属性挑选伙伴，进地图后还能切换攻击目标。', '普通任务靠近敌人就会自动普攻，技能要自己放。有人觉得战斗好懂，也有人嫌移动、视野和建造操作别扭。道路影响使用率，迁建要花钱。联机匹配难不计入单人难度。'],
	'shiny-ski-resort': [['build'], 'light', 'mixed', '开辟雪道、架设缆车，再按相性布置旅馆。', '室内调整较自由，雪道仍要设计。玩家更常提到木板、素材解锁和现金压力。', 1309],
	'silver-screen-story': [['create'], 'minimal', 'mixed', '搭摄影棚、建工坊，挑契合的电影类型和内容。', '摄影棚不以自由摆放为主，核心是选题拍片。有人嫌简单，也有人频繁缺钱。', 3247],
	'skating-rink-story': [['train'], 'light', 'easy', '布置冰场，培养花滑选手，也能为顾客开发餐点。', '大厅和冰场可分开设计，摆放相对宽松，扩建和铺地板要留预算。', 1033],
	'skyforce-unite': [['battle'], 'minimal', 'mixed', '培养飞行员，在空战中用卡牌打出连击。', '租赁基地主要是在有限房间里分配机库、仓库和工房。拆房退材料、不退钱，取舍在容量和成本。卡牌空战有人很快上手，也有人觉得操作不直观。'],
	'skyship-quest-story': [['battle'], 'plan', 'hard', '改装船舱，在浮空群岛间跑商、讨伐魔物。', '船舱空间有限，要围绕卧室安排设施。战斗与招募资源也是常见卡点。'],
	'social-dev-story': [['create'], 'light', 'mixed', '给手游挑类型和内容，上线后接着运营活动。', '家具选对楼层和职业就能吃到相应加成，不用逐格凑相邻。比如盆栽给同层企划类员工加 4 点发想力。改装整层会撤下家具。有人很快入门，也有人开局缺币。'],
	'station-manager': [['build'], 'plan', 'mixed', '连通月台和出入口，按契合度安排周边设备。', '月台要接通出入口。有人觉得摆站简单，也有人卡在每日任务和操作上。'],
	'tennis-club-story': [['train'], 'minimal', 'easy', '搭配三人特训组合，比赛交给选手，关键时刻再指挥进攻。', '球场位置固定。有人觉得前期顺、整体难度低；到了后半段，招募和重复打比赛会更磨耐心。', 1860], // #757
	'the-manga-works': [['create'], 'minimal', 'mixed', '房间里能摆器材，主要精力花在选题、画稿和连载上。', '房间能放器材，但主要选题连载。有人易上手，也有人因资金、体力重开，查组合更省时。', 448],
	'the-pyraplex': [['shop', 'build'], 'plan', 'easy', '在金字塔里布置商铺，组合出强化区域。', '三角空间挤，凑强化区域需要取舍。日常经营相对轻松，追全成就可查搭配。', 188],
	'the-ramen-sensei': [['shop', 'cook'], 'light', 'hard', '熬汤、制面，试出同一碗里能连携的配料。', '店内摆放压力小，但有人一开始嫌操作复杂，汤、面和配料也需要试。熟悉流程后会轻松些。', 1897],
	'the-ramen-sensei-2': [['shop', 'cook'], 'plan', 'mixed', '研究地方拉面，既要搭配料也要考虑设施相性。', '开局先学做面，不必急着精摆。客流上来后要给厨房设备留空间，馆内店铺与装饰的排布也影响人气。部分升段可用总人气替代相性种数。操作和初期目标是否好懂，玩家评价不一。'],
	'the-sushi-spinnery': [['shop', 'cook'], 'plan', 'hard', '铺回转轨道，再按契合度搭配寿司料和配料。', '既要排回转轨道，又要试寿司配料。开局金币紧，想过比赛可先查食材组合。', 627],
	'tropical-resort-story': [['build'], 'plan', 'mixed', '把特定设施相邻摆放，发现海岛景点。', '填海、朝向和游客动线牵一发动全身。多条评价认为难，也有玩家说简单，怕重摆要慎选。', 630],
	'tv-studio-story': [['create'], 'minimal', 'mixed', '组合节目类型与主题，邀请艺人录制综艺。', '节目内容和类型更重要，仍有零星摆设。有人只查相性就能玩，也有人开局没爆款就亏钱。', 747],
	'venture-towns': [['build'], 'plan', 'mixed', '搭配住宅和商铺，建成专业街提高地价。', '专业街和环境是核心。有人玩得轻松，也有人前期难攒钱，照图仍要看预算。', 595],
	'wild-park-manager': [['build'], 'mixed', 'mixed', '在园区内集齐特定设施，触发景点效果。', '需要先划区域，有人乱摆也通关。初期资源和引导是另一回事。', 2271],
	'world-cruise-story': [['build'], 'plan', 'easy', '按设施相性在甲板上安排客舱、泳池和餐厅。', '玩家认为规则易懂，新手也能玩。船扩建后再调整舱室比较费事，先分区比一开始追求满分更实用。', 653],
	'zoo-park-story': [['build'], 'mixed', 'mixed', '让饲养圈相邻合并，规划动物园特别区域。', '只求通关可以不追求环境值；重修道路、调整放养区时可能拖垮经济。', 638],
}

export function getEndingNote(id: string) {
	const ending = reviews[id]?.[5]
	if (ending === 'endless')
		return '没有固定结局，可以一直玩下去。'
	if (ending !== undefined)
		return '结算后可以用原存档继续玩，不必重新开始。'
}

export function getPlayProfile(game: Pick<Game, 'appStore' | 'id'>) {
	const review = reviews[game.id]
	if (!review)
		return undefined
	const [modes, layout, difficulty, reason, evidence] = review
	const styles: Preference[] = [...modes]
	if (layout !== 'mixed')
		styles.push(layout)
	if (layout === 'minimal')
		styles.push('light')
	if (difficulty !== 'mixed')
		styles.push(difficulty)
	const listings = game.appStore.filter(item => item.edition === 'standard' && item.languages.includes('zh-Hans'))
	if (listings.length && listings.every(item => item.pricing === 'free'))
		styles.push('free')
	if (listings.length && listings.every(item => item.pricing === 'paid' && !item.inAppPurchases))
		styles.push('paid')
	return { difficulty, evidence, layout, modes, reason, styles }
}
