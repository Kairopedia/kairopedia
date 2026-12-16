import type { CatalogGroupView, CatalogRowView } from '@/components/catalog-table'

import assert from 'node:assert/strict'

import { it } from 'vitest'

import { catalogRelations } from '@/lib/catalog-relations.ts'

function group(type: string, rows: CatalogRowView[]): CatalogGroupView {
	return { categoryLabel: '', comboPath: '', rows, sources: [], stats: [], type, typeLabel: type }
}

const tree = { id: 'tree', name: '传说之树', source: 'test', stats: {}, unlock: '完成教师的研究', verified: false }

it('resolves a sightseeing proposal by its client, not just its name', () => {
	const discovery = { ...tree, name: '玛美利卡 100% · 网球场', stats: { proposal: '网球场（建筑师）' } }
	const tours = group('activity', [discovery])
	tours.stats = [{ key: 'proposal', label: '旅游发现的投资', suffix: '' }]
	const court = { ...tree, id: 'court', name: '网球场', stats: { client: '建筑师' } }
	const player = { ...court, id: 'player', stats: { client: '拉拉队长' } }
	const links = catalogRelations([tours, group('research', [player, court])])
	assert.deepEqual(links.get(discovery)?.map(link => link.row), [court])
	assert.deepEqual(links.get(court)?.map(link => link.row), [discovery])
	assert.equal(links.has(player), false)
})

it('keeps coordinate commas inside stone pillar links and distinguishes reversed axes', () => {
	const plain = { ...tree, name: '草原', stats: { stones: '草原区块（0，3）、草原区块（3，1）' } }
	const terrain = group('theme', [plain])
	terrain.stats = [{ key: 'stones', label: '神秘石柱区块', suffix: '' }]
	const pillars = ['草原区块（3，0）', '草原区块（0，3）', '草原区块（3，1）'].map(name => ({ ...tree, id: name, name }))
	const links = catalogRelations([terrain, group('quest', pillars)])
	assert.deepEqual(links.get(plain)?.map(link => link.row), pillars.slice(1))
	assert.deepEqual(links.get(pillars[1])?.map(link => link.row), [plain])
})

it('keeps positive and negative fair preferences distinct when looking up a traveler', () => {
	const elder = { ...tree, name: '散步老人' }
	const festival = { ...tree, name: '传统大祭', stats: { bonus: '投机者、散步老人' } }
	const internet = { ...tree, name: '高速网络试用会', stats: { penalty: '散步老人' } }
	const fairs = group('activity', [festival, internet])
	fairs.stats = [
		{ key: 'bonus', label: '旅客偏好 +1（推测）', suffix: '' },
		{ key: 'penalty', label: '旅客偏好 −1（推测）', suffix: '' },
	]
	const links = catalogRelations([fairs, group('customer', [elder])])
	assert.deepEqual(links.get(elder)?.map(link => [link.label, link.row.name]), [
		['偏好 +1 的展览会（推测）', '传统大祭'],
		['偏好 −1 的展览会（推测）', '高速网络试用会'],
	])
})

it('separates the investment a regular gives from the furnishing it unlocks', () => {
	const regular = { ...tree, name: '上班族', stats: { plans: '整理公园、长椅' } }
	const customers = group('customer', [regular])
	customers.stats = [{ key: 'plans', label: '赠送投资', suffix: '' }]
	const park = { ...tree, name: '整理公园' }
	const project = { ...tree, id: 'project', name: '长椅' }
	const bench = { ...tree, id: 'bench', name: '长椅', stats: { project: '长椅' } }
	const furnishings = group('furniture', [bench])
	furnishings.stats = [{ key: 'project', label: '物件投资', suffix: '' }]
	const links = catalogRelations([customers, group('research', [park, project]), furnishings])
	assert.deepEqual(links.get(regular)?.map(link => link.row), [park, project])
	assert.deepEqual(links.get(bench)?.map(link => link.row), [project])
	assert.deepEqual(links.get(project)?.map(link => link.row), [regular, bench])
})

it('keeps panda cubs distinct from adult red pandas in animal features', () => {
	const cub = { ...tree, id: 'cub', name: '熊猫幼崽', stats: { parent: '熊猫' } }
	const panda = { ...tree, id: 'panda', name: '熊猫' }
	const red = { ...tree, id: 'red', name: '小熊猫' }
	const young = group('character', [cub])
	young.stats = [{ key: 'parent', label: '亲本物种', suffix: '' }]
	const feature = { ...tree, name: '幼崽特辑', stats: { animals: '熊猫幼崽' } }
	const features = group('theme', [feature])
	features.stats = [{ key: 'animals', label: '符合的动物', suffix: '' }]
	const links = catalogRelations([features, young, group('monster', [panda, red])])
	assert.deepEqual(links.get(feature)?.map(link => link.row), [cub])
	assert.deepEqual(links.get(panda)?.map(link => link.row), [cub])
	assert.equal(links.has(red), false)
})

it('links every visitor gift giver without including other percentage lists', () => {
	const people = ['学生', '自由职业者', '白领'].map(name => ({ ...tree, name }))
	const book = { ...tree, name: '血统研究书', unlock: '游客礼物：学生 (100%) 自由职业者 (100%)；其他：学生 (30%) 白领 (60%)' }
	const links = catalogRelations([group('item', [book]), group('customer', people)])
	assert.deepEqual(links.get(book)?.map(link => link.row), people.slice(0, 2))
	assert.equal(links.get(people[1])?.[0].row, book)
	assert.equal(links.has(people[2]), false)
})

it('keeps investment purchase counts separate from the prerequisite project', () => {
	const plum = { ...tree, name: '种植梅树', unlock: '购买竹林×8、购买灯笼×8、植物园的引入已完成' }
	const garden = { ...tree, name: '植物园的引入' }
	const bamboo = { ...tree, name: '竹林' }
	const lamp = { ...tree, name: '灯笼' }
	const links = catalogRelations([group('quest', [plum, garden]), group('item', [bamboo, lamp]), group('facility', [{ ...lamp }])])
	assert.deepEqual(links.get(plum)?.map(link => link.row), [bamboo, lamp, garden])
	assert.equal(links.get(lamp)?.[0].quantity, '8')
	assert.equal(links.get(garden)?.[0].quantity, undefined)
})

it('links targets across effect groups without confusing ingredients and facilities', () => {
	const ingredients = ['鸡蛋', '草莓', '黄瓜'].map(name => ({ ...tree, name }))
	const shop = { ...tree, name: '草莓' }
	const item = { ...tree, stats: { food: '香味+2、色彩+5：鸡蛋、草莓；香味+5、色彩+2：黄瓜' } }
	const items = group('item', [item])
	items.stats = [{ key: 'food', label: '食材效果', suffix: '' }]
	const links = catalogRelations([items, group('ingredient', ingredients), group('facility', [shop])])
	assert.deepEqual(links.get(item)?.map(link => link.row), ingredients)
	assert.equal(links.get(ingredients[2])?.[0].row, item)
	assert.equal(links.has(shop), false)
})

it('keeps required and excluded occupations distinct for the same development', () => {
	const store = { ...tree, name: '家电城' }
	const programmer = { ...tree, name: '程序员', stats: { requiredBy: '游戏公司（r107）1人、家电城（r31）1人' } }
	const engineer = { ...tree, name: '工程师', stats: { excludedBy: '家电城（r31）' } }
	const jobs = group('job', [programmer, engineer])
	jobs.stats = [
		{ key: 'requiredBy', label: '开发需在职（人数下限）', suffix: '' },
		{ key: 'excludedBy', label: '开发需无人任职', suffix: '' },
	]
	const links = catalogRelations([jobs, group('research', [store]), group('facility', [{ ...store }])])
	assert.deepEqual(links.get(store)?.map(link => [link.row, link.label]), [[programmer, '需有人任职'], [engineer, '需无人任职']])
	assert.equal(links.get(programmer)?.[0].inline?.start, programmer.stats.requiredBy.indexOf(store.name))
	assert.equal(links.get(engineer)?.[0].row, store)
})

it('links the coach in a graded event reward without including the bonus coin', () => {
	const event = { ...tree, name: '教练讲习会', stats: { levelS: '主教练候选：阿希凯鲁诺·费特尔；1金币' } }
	const coach = { ...tree, name: '阿希凯鲁诺·费特尔', stats: { unlock: '教练讲习会达到S级' } }
	const staff = group('staff', [coach])
	staff.stats = [{ key: 'unlock', label: '候选开放条件', suffix: '' }]
	const events = group('region', [event])
	events.stats = [{ key: 'levelS', label: 'S级奖励', suffix: '' }]
	const links = catalogRelations([events, staff])
	assert.deepEqual(links.get(event)?.map(link => link.row), [coach])
	assert.deepEqual(links.get(coach)?.map(link => link.row), [event])
})

it('links each progress target to its full trophy group rather than the reward alone', () => {
	const cups = ['奖杯组 16：石川半藏门', '奖杯组 26：开罗君'].map(name => ({ ...tree, name }))
	const targets = '100万 → 奖杯组 16：石川半藏门；5000万 → 奖杯组 26：开罗君'
	const progress = { ...tree, name: '最高下载量', stats: { targets } }
	const quests = group('quest', [progress])
	quests.stats = [{ key: 'targets', label: '目标 → 奖杯组（选列）', suffix: '' }]
	const links = catalogRelations([quests, group('award', cups), group('staff', [{ ...tree, name: '开罗君' }])])
	assert.deepEqual(links.get(progress)?.map(link => link.row), cups)
	assert.deepEqual(links.get(progress)?.map(link => link.inline?.start), cups.map(cup => targets.indexOf(cup.name)))
	for (const cup of cups) assert.deepEqual(links.get(cup)?.map(link => link.row), [progress])
})

it('separates ranked genres, qualifying contests and the genre unlocked by a trophy group', () => {
	const [ranked, eligible, reward] = ['卡牌', '角色扮演', '新感觉动作'].map(name => ({ ...tree, name }))
	const contest = { ...tree, name: '角色扮演大奖', stats: { genre: eligible.name } }
	const contests = group('competition', [contest])
	contests.stats = [{ key: 'genre', label: '大奖评审类型', suffix: '' }]
	const cup = { ...tree, stats: { conditions: '卡牌历史排名第一；员工平均等级达20；赢得角色扮演大奖', genre: reward.name } }
	const cups = group('award', [cup])
	cups.stats = [{ key: 'conditions', label: '全部奖杯条件', suffix: '' }, { key: 'genre', label: '奖励游戏类型', suffix: '' }]
	const links = catalogRelations([cups, contests, group('genre', [ranked, eligible, reward])])
	assert.deepEqual(links.get(cup)?.map(link => link.row), [contest, ranked, reward])
	assert.deepEqual(links.get(eligible)?.map(link => link.row), [contest])
	assert.equal(links.get(ranked)?.[0].label, '要求历史排名第一的奖杯组')
})

it('keeps both negotiation levels when a company requires the same employee twice', () => {
	const employee = { ...tree, name: '犬冢波妮子' }
	const company = { ...tree, name: '埼玉软件', stats: { three: employee.name, two: employee.name } }
	const companies = group('customer', [company])
	companies.stats = [{ key: 'two', label: '二心所需员工', suffix: '' }, { key: 'three', label: '三心所需员工', suffix: '' }]
	const links = catalogRelations([companies, group('staff', [employee])])
	assert.deepEqual(links.get(employee)?.map(link => link.label), ['二心协商需要该员工的企业', '三心协商需要该员工的企业'])
})

it('links a hiring clue to the exact contest level without promising a reward', () => {
	const contests = ['西东京蛋糕会 Lv1', '西东京蛋糕会 Lv2'].map(name => ({ ...tree, name }))
	const hire = { ...tree, name: '蜂蜜奈美代', stats: { hire: '比赛表：西东京蛋糕会 Lv1 夺冠（待确认）' } }
	const staff = group('staff', [hire])
	staff.stats = [{ key: 'hire', label: '招聘线索', suffix: '' }]
	const links = catalogRelations([staff, group('competition', contests)])
	assert.deepEqual(links.get(hire)?.map(link => link.row), [contests[0]])
	assert.equal(links.get(contests[0])?.[0].label, '相关店员')
})

it('keeps the same customer in different districts tied to the local housing level', () => {
	const customers = ['女孩（香川县）', '女孩（北海道西北）', '诗人（北海道西北）'].map(name => ({ ...tree, name }))
	const district = { ...tree, name: '北海道西北', stats: { lv2: customers[2].name, regular: customers[1].name } }
	const regions = group('region', [district])
	regions.stats = [{ key: 'regular', label: '无需住宅投资的顾客', suffix: '' }, { key: 'lv2', label: '住宅区 Lv2 新增顾客', suffix: '' }]
	const links = catalogRelations([regions, group('customer', customers)])
	assert.deepEqual(links.get(district)?.map(link => link.row), customers.slice(1))
	assert.deepEqual(customers.map(row => links.get(row)?.[0].label), [undefined, '营业地区（无需住宅投资）', '营业地区（住宅区 Lv2）'])
})

it('distinguishes earning a trophy from using it for the first purchase', () => {
	const cup = { ...tree, name: '铜奖杯' }
	const book = { ...tree, name: '城镇建设指南', stats: { crowns: 9, cups: '铜奖杯×4' } }
	const goal = { ...tree, name: '发现技能数量', stats: { reward: '铜奖杯' } }
	const items = group('item', [book, cup])
	items.stats = [{ key: 'cups', label: '所需奖杯', suffix: '' }, { key: 'crowns', label: '所需王冠', suffix: '' }]
	const awards = group('award', [goal])
	awards.stats = [{ key: 'reward', label: '奖励道具', suffix: '' }]
	const links = catalogRelations([items, awards])
	assert.equal(links.get(cup)?.find(link => link.row === book)?.quantity, '4')
	assert.deepEqual(links.get(goal)?.map(link => link.row), [cup])
	assert.deepEqual(links.get(book)?.map(link => link.row), [cup])
})

it('links a survival tool to the identically named research without labeling it as bait', () => {
	const study = { ...tree, id: 'research-17', name: '野兽白书' }
	const book = { ...tree, id: 'survival-16', name: study.name, stats: { development: study.name } }
	const items = group('item', [book])
	items.stats = [{ key: 'development', label: '生存工具研究', suffix: '' }]
	const links = catalogRelations([items, group('research', [study])])
	assert.deepEqual(links.get(book)?.map(link => link.row), [study])
	assert.deepEqual(links.get(study)?.map(link => link.label), ['可获得的生存工具'])
})

it('keeps full exploration and completion rewards separate for the same island', () => {
	const island = { ...tree, name: '汽车岛' }
	const awards = group('award', ['汽车岛全部开拓', '汽车岛达成度100%'].map(name => ({ ...tree, name, stats: { island: island.name } })))
	awards.stats = [{ key: 'island', label: '奖杯对应岛屿', suffix: '' }]
	const rewards = group('equipment', awards.rows.map(row => ({ ...tree, name: `奖励：${row.name}`, stats: { reward: row.name } })))
	rewards.stats = [{ key: 'reward', label: '奖励条件', suffix: '' }]
	const links = catalogRelations([group('mechanic', [island]), awards, rewards])
	assert.deepEqual(links.get(island)?.map(link => link.row), awards.rows)
	for (const [i, reward] of rewards.rows.entries()) {
		assert.deepEqual(links.get(reward)?.map(link => link.row), [awards.rows[i]])
	}
})

it('connects hobby milestones to jobs without treating them as hiring requirements', () => {
	const jobs = ['职业玩家', '程序员', '制作人'].map(name => ({ ...tree, name }))
	const hobby = { ...tree, name: '游戏', stats: { route: '250：职业玩家；550：程序员；990：制作人' } }
	const hobbies = group('activity', [hobby])
	hobbies.stats = [{ key: 'route', label: '兴趣档位与对应职业', suffix: '' }]
	const links = catalogRelations([hobbies, group('job', jobs)])
	assert.deepEqual(links.get(hobby)?.map(link => link.row), jobs)
	assert.equal(links.get(jobs[1])?.[0].label, '相关住户兴趣')
	assert.equal(links.get(jobs[1])?.[0].quantity, undefined)
})

it('links equipment to its listed job without inferring one for unassigned gear', () => {
	const jobs = ['战士', '魔法师'].map(name => ({ ...tree, name }))
	const gear = group('equipment', [
		{ ...tree, name: '普通剑', stats: { job: '战士' } },
		{ ...tree, name: '普通法杖', stats: { job: '魔法师' } },
		{ ...tree, name: '战士护甲' },
	])
	gear.stats = [{ key: 'job', label: '对应职业', suffix: '' }]
	const links = catalogRelations([group('job', jobs), gear])
	for (const [i, job] of jobs.entries()) {
		assert.deepEqual(links.get(job)?.map(link => link.row), [gear.rows[i]])
		assert.deepEqual(links.get(gear.rows[i])?.map(link => link.row), [job])
	}
})

it('distinguishes card drops from visitor gift requirements and discovery locations', () => {
	const sites = ['树丛', '森林', '棕榈树', '湖泊'].map(name => ({ ...tree, name }))
	const card = { ...tree, unlock: '树丛、森林或棕榈树可能赠送 1 张；有 Lv1 以上湖泊且粉丝至少 30 人时，该群体升级可触发赠礼' }
	const towns = ['平凡镇', '时尚街'].map(name => ({ ...tree, name }))
	const goods = group('product', [{ ...tree, stats: { get: '平凡镇：时尚街探索度≥20%、本区探索度≥70%' } }])
	goods.stats = [{ key: 'get', label: '发现条件', suffix: '' }]
	const links = catalogRelations([group('item', [card]), group('facility', sites), group('region', towns), goods])
	for (const [i, site] of sites.entries()) {
		assert.deepEqual(links.get(site)?.map(link => link.label), [i === 3 ? '访客赠礼条件' : '可能赠送的卡片'])
	}
	assert.deepEqual(links.get(goods.rows[0])?.map(link => link.row), [towns[0]])
})

it('follows mixed recipes through each ingredient to its trade partner', () => {
	const goods = group('product', [{ ...tree, name: '烟花', stats: { materials: '矿石×1 + 燃料×5' } }])
	goods.stats = [{ key: 'materials', label: '原料', suffix: '' }]
	const countries = ['矿山（暂译）', '干旱地（暂译）'].map(name => ({ ...tree, name }))
	const ingredients = group('ingredient', ['矿石', '燃料'].map((name, i) => ({ ...tree, name, stats: { country: countries[i].name } })))
	ingredients.stats = [{ key: 'country', label: '贸易国', suffix: '' }]
	const links = catalogRelations([goods, ingredients, group('region', countries)])
	assert.deepEqual(links.get(goods.rows[0])?.map(link => [link.row.name, link.quantity]), [['矿石', '1'], ['燃料', '5']])
	for (const [i, country] of countries.entries()) {
		assert.deepEqual(links.get(country)?.map(link => link.row), [ingredients.rows[i]])
	}
})

it('links each local service to just the planets offering it', () => {
	const planets = ['地球周边', '土星', '金星'].map(name => ({ ...tree, name }))
	const services = group('activity', [
		{ ...tree, name: '食物市场', stats: { planets: '地球周边、土星' } },
		{ ...tree, name: '殖民地强化', stats: { planets: '金星' } },
	])
	services.stats = [{ key: 'planets', label: '可用星球', suffix: '' }]
	const links = catalogRelations([services, group('region', planets)])
	assert.deepEqual(links.get(services.rows[0])?.map(link => link.row), planets.slice(0, 2))
	assert.deepEqual(links.get(planets[2])?.map(link => link.row), [services.rows[1]])
})

it('distinguishes labels from venues and links both back to the required office', () => {
	const facilities = ['开罗唱片', '东京都巨蛋', '东京葡萄会馆'].map(name => ({ ...tree, name }))
	const offices = group('office', [{ ...tree, name: '大型事务所', stats: { labels: '开罗唱片', venues: '东京都巨蛋、东京葡萄会馆' } }])
	offices.stats = [{ key: 'labels', label: '唱片公司', suffix: '' }, { key: 'venues', label: '演唱会场地', suffix: '' }]
	const links = catalogRelations([offices, group('facility', facilities)])
	assert.deepEqual(links.get(offices.rows[0])?.map(link => link.label), ['唱片公司', '演唱会场地', '演唱会场地'])
	for (const facility of facilities) {
		assert.deepEqual(links.get(facility)?.map(link => link.row), offices.rows)
	}
})

it('links each recruitment channel to its own office and keeps the artist on both lists', () => {
	const artist = { ...tree, name: '秋山治虫', unlock: '地方物色、电视试镜' }
	const offices = ['中型事务所', '大型事务所'].map(name => ({ ...tree, name }))
	const channels = ['地方物色', '电视试镜'].map((name, i) => ({ ...tree, name, unlock: offices[i].name }))
	const links = catalogRelations([group('character', [artist]), group('activity', channels), group('office', offices)])
	assert.deepEqual(links.get(artist)?.map(link => link.row), channels)
	for (const [i, channel] of channels.entries()) {
		assert.deepEqual(links.get(channel)?.filter(link => link.inline).map(link => link.row), [offices[i]])
		assert.deepEqual(links.get(channel)?.filter(link => link.direction === 'reverse').map(link => link.row), [artist])
	}
})

it('follows a tour through its souvenir to each possible source without treating levels as quantities', () => {
	const tour = { ...tree, name: '赏花之旅', unlock: '完成研究「举办旅行团」，作为名产使用向日葵至少1次' }
	const research = { ...tree, name: '举办旅行团' }
	const gift = { ...tree, name: '向日葵', unlock: '访客 Secretary 赠送；草原 Lv4, 5 可能赠送；花田 Lv4, 6 可能赠送' }
	const places = ['草原', '花田'].map(name => ({ ...tree, name }))
	const links = catalogRelations([group('product', [tour]), group('research', [research]), group('item', [gift]), group('facility', places)])
	assert.deepEqual(links.get(tour)?.map(link => link.row), [research, gift])
	assert.deepEqual(links.get(gift)?.filter(link => link.inline).map(link => link.row), places)
	for (const place of places) {
		assert.deepEqual(links.get(place)?.map(link => [link.row, link.quantity]), [[gift, undefined]])
	}
})

it('only links the base product sold by the stated store', () => {
	const pies = ['面包店', '汉堡店'].map(category => ({ ...tree, category, name: '苹果派' }))
	const recipes = group('research', ['汉堡店', '甜品店'].map(store => ({ ...tree, stats: { base: `苹果派（${store}）` } })))
	recipes.stats = [{ key: 'base', label: '研究对象', suffix: '' }]
	const links = catalogRelations([recipes, group('product', pies)])
	assert.deepEqual(links.get(recipes.rows[0])?.map(item => item.row), [pies[1]])
	assert.equal(links.has(recipes.rows[1]), false)
	assert.equal(links.get(pies[1])?.[0].quantity, undefined)
})

it('keeps fairway textures distinct without guessing an unqualified part', () => {
	const parts = ['横向', '竖向'].map(texture => ({ ...tree, name: '球道', stats: { play: `草坪（图标纹路：${texture}）` } }))
	const theme = { ...tree, stats: { points: '球道（竖向） 1–3、球道 1–3、球道（横向） 1–3' } }
	const themes = group('theme', [theme])
	themes.stats = [{ key: 'points', label: '每格特征点数（1级至满级）', suffix: '' }]
	const links = catalogRelations([themes, group('equipment', parts)])
	assert.deepEqual(links.get(theme)?.map(item => item.row), [parts[1], parts[0]])
	assert.deepEqual(links.get(theme)?.map(({ inline }) => theme.stats.points.slice(inline!.start, inline!.end)), ['球道（竖向）', '球道（横向）'])
	assert.equal(links.get(parts[0])?.[0].quantity, undefined)
})

it('links the investment cost explanation without repeating the passenger on the project', () => {
	const project = { ...tree, name: '投资公园' }
	const passenger = { ...tree, stats: { research: '投资公园' }, unlock: '在研究中花1,010枚硬币完成“投资公园”，预计需20小时。' }
	const customers = group('customer', [passenger])
	customers.stats = [{ key: 'research', label: '解锁投资', suffix: '' }]
	const links = catalogRelations([customers, group('research', [project])])
	assert.deepEqual(links.get(passenger)?.filter(link => link.inline).map(link => link.row), [project])
	assert.deepEqual(links.get(project)?.map(link => link.row), [passenger])
})

it('distinguishes same-name outfit pieces by recipe without treating the recipe as a quantity', () => {
	const outfit = { ...tree, stats: { parts: '棉裤：裤子 + 中线压褶 + 腰带；针织帽：通过模特检查后购买' } }
	const outfits = group('equipment', [outfit])
	outfits.stats = [{ key: 'parts', label: '单品制作与购买', suffix: '' }]
	const plain = { ...tree, name: '棉裤', stats: { recipe: '裤子 + 中线压褶' } }
	const belted = { ...plain, stats: { recipe: '裤子 + 中线压褶 + 腰带' } }
	const hat = { ...tree, name: '针织帽' }
	const links = catalogRelations([outfits, group('product', [plain, belted, hat])])
	assert.deepEqual(links.get(outfit)?.map(link => link.row), [belted, hat])
	assert.equal(links.has(plain), false)
	assert.deepEqual(links.get(belted)?.map(link => link.quantity), [undefined])
})

it('keeps the regular customer link when a reward includes a shop task', () => {
	const guest = { ...tree, name: '中岛信二' }
	const shop = { ...tree, name: '花店' }
	const reward = { ...tree, name: '鱼店', stats: { get: '中岛信二的常客奖励（常客任务：花店升至 2 级）' } }
	const stores = group('facility', [shop, reward])
	stores.stats = [{ key: 'get', label: '获得方法', suffix: '' }]
	const links = catalogRelations([stores, group('customer', [guest])])
	assert.deepEqual(links.get(reward)?.map(link => link.row), [guest, shop])
	assert.equal(links.get(guest)?.[0].row, reward)
	assert.equal(links.get(shop)?.[0].row, reward)
})

it('resolves quest names inside the stated island and preserves reward quantities', () => {
	const quests = group('quest', ['甲岛', '乙岛'].map(region => ({ ...tree, name: '夺回堡垒', stats: { region, reward: region === '乙岛' ? '蔷薇长枪 ×2' : '' } })))
	quests.stats = [{ key: 'reward', label: '装备奖励', suffix: '' }]
	const boss = { ...tree, stats: { region: '甲岛' }, unlock: '完成本岛以下委托：「夺回堡垒」、「未收录」' }
	quests.rows.push(boss)
	const weapon = { ...tree, name: '蔷薇长枪', unlock: '商店；乙岛「夺回堡垒」通关奖励 ×2（消耗55体力）' }
	const links = catalogRelations([group('equipment', [weapon]), quests])
	assert.deepEqual(links.get(boss)?.map(link => link.row), [quests.rows[0]])
	assert.equal(links.get(quests.rows[0])?.[0].row, boss)
	assert.deepEqual(links.get(weapon)?.filter(link => link.inline).map(link => link.row), [quests.rows[1]])
	assert.deepEqual(links.get(quests.rows[1])?.map(link => link.quantity), ['2'])
})

it('links shop and event requirements only on the matching island', () => {
	const quests = group('quest', ['甲岛', '乙岛'].map(region => ({ ...tree, name: '寻宝', stats: { region } })))
	const shop = { ...tree, name: '地板', unlock: '完成乙岛「寻宝」后公会商店上架' }
	const prize = { ...tree, name: '石头', unlock: '甲岛「寻宝」随机事件可能获得 ×1；丙岛「寻宝」固定事件 ×3' }
	const links = catalogRelations([quests, group('facility', [shop]), group('item', [prize])])
	assert.deepEqual(links.get(prize)?.map(link => link.row), [quests.rows[0]])
	assert.deepEqual(links.get(shop)?.map(link => link.row), [quests.rows[1]])
	assert.deepEqual(links.get(quests.rows[1])?.map(link => link.row), [shop])
})

it('uses the exact facility reward for two duels on the same island', () => {
	const quests = group('quest', ['树 ×4', '研究室 ×1'].map(clearFacilities => ({ ...tree, name: '决斗', stats: { clearFacilities, region: '甲岛' } })))
	const lab = { ...tree, name: '研究室', unlock: '甲岛「决斗」通关奖励 ×1' }
	const unknown = { ...tree, name: '树', unlock: '甲岛「决斗」通关奖励 ×2' }
	const links = catalogRelations([group('facility', [lab, unknown]), quests])
	assert.deepEqual(links.get(lab)?.map(link => link.row), [quests.rows[1]])
	assert.equal(links.has(unknown), false)
})

it('disambiguates airport introductions by the guest they unlock', () => {
	const quests = group('quest', ['开罗犬', '开罗姬'].map(name => ({ ...tree, name: '介绍朋友', stats: { reward: `新的顾客群体：${name}` } })))
	quests.stats = [{ key: 'reward', label: '奖励与成功效果', suffix: '' }]
	const sponsor = { ...tree, name: '歪罗君（No.151）' }
	const guest = { ...tree, name: '开罗姬', stats: { need: '完成委托介绍朋友（歪罗君（No.151）的粉丝达到30人以上时出现该委托）' } }
	const guests = group('customer', [guest, sponsor, { ...tree, name: '歪罗君' }])
	guests.stats = [{ key: 'need', label: '出现时机', suffix: '' }]
	const links = catalogRelations([quests, guests])
	assert.deepEqual(links.get(guest)?.filter(link => link.inline).map(link => link.row), [quests.rows[1], sponsor])
	assert.equal(links.get(sponsor)?.[0].row, guest)
	assert.equal(links.get(quests.rows[1])?.[0].row, guest)
})

it('links both fan requirements without treating either as sufficient', () => {
	const pair = { ...tree, name: '老夫妇', stats: { need: '完成委托玫瑰花束（散步老人的粉丝达到60人以上 且园艺家的粉丝达到60人以上时出现该委托）' } }
	const guests = group('customer', [pair, { ...tree, name: '散步老人' }, { ...tree, name: '园艺家' }])
	guests.stats = [{ key: 'need', label: '出现时机', suffix: '' }]
	const links = catalogRelations([guests])
	assert.deepEqual(links.get(pair)?.map(item => item.row), guests.rows.slice(1))
	for (const guest of guests.rows.slice(1)) {
		assert.equal(links.get(guest)?.[0].row, pair)
	}
})

it('keeps repeated dream products in each group but gives the product one backlink', () => {
	const customer = { ...tree, stats: { products: '刨冰、未收录；刨冰' } }
	const customers = group('customer', [customer])
	customers.stats = [{ key: 'products', label: '梦想对应商品（按梦想顺序）', suffix: '' }]
	const ice = { ...tree, name: '刨冰' }
	const links = catalogRelations([customers, group('product', [ice])])
	assert.deepEqual(links.get(customer)?.map(link => link.inline?.start), [0, 7])
	assert.equal(links.get(ice)?.length, 1)
})

it('links a numbered research prerequisite without matching a facility or a shorter name', () => {
	const island = { ...tree, name: '购买无人岛（编号 3）' }
	const airport = { ...tree, name: '引入机场', unlock: '已完成「购买无人岛（编号 3）」' }
	const links = catalogRelations([
		group('commission', [airport]),
		group('research', [island, { ...tree, name: '购买无人岛' }]),
		group('facility', [{ ...island }]),
	])
	assert.deepEqual(links.get(airport)?.map(link => [link.group.type, link.row.name, link.inline?.start]), [['research', island.name, 4]])
	assert.equal(links.get(island)?.[0].row, airport)
})

it('keeps each scouting threshold outside its link and skips ambiguous stops', () => {
	const route = { ...tree, stats: { route: '百货商店 80% → 住宅区 100% → 学校 100%' } }
	const themes = group('theme', [route])
	themes.stats = [{ key: 'route', label: '前置外景视察路线', suffix: '' }]
	const regions = group('region', ['百货商店', '住宅区', '住宅区', '学校'].map(name => ({ ...tree, name })))
	const links = catalogRelations([themes, regions])
	assert.deepEqual(links.get(route)?.map(link => [link.row.name, link.inline?.start]), [['百货商店', 0], ['学校', route.stats.route.indexOf('学校')]])
})

it('keeps starting levels outside character links and distinguishes training facilities', () => {
	const owners = group('character', ['开罗君', '森野熊'].map(name => ({ ...tree, name })))
	const skill = { ...tree, name: '读书', stats: { owners: '开罗君 Lv10、森野熊 Lv4' } }
	const skills = group('skill', [skill])
	skills.stats = [{ key: 'owners', label: '初始拥有者', suffix: '' }]
	const facilities = group('facility', [{ ...tree, name: '图书馆', stats: { exp: '读书 +1、漫画 +1' } }])
	facilities.stats = [{ key: 'exp', label: '技能经验', suffix: '' }]
	const links = catalogRelations([owners, skills, facilities])
	assert.deepEqual(links.get(skill)?.map(link => [link.row.name, link.inline?.start]), [['开罗君', 0], ['森野熊', 9], ['图书馆', undefined]])
	assert.equal(links.get(owners.rows[1])?.[0].label, '初始技能')
})

it('keeps all required shops and separates signing from friendship rewards', () => {
	const shops = ['纪念品小摊', '礼品店', '大礼品店'].map(name => ({ ...tree, name }))
	const statue = { ...tree, unlock: '完成纪念品小摊、礼品店、大礼品店的全部商品开发（共22种）。' }
	const sponsor = { ...tree, name: '三叶牧场' }
	const research = group('research', ['与三叶牧场签约', '与三叶牧场的友好度达到50'].map(unlock => ({ ...tree, stats: { unlock } })))
	research.stats = [{ key: 'unlock', label: '构思获取方法', suffix: '' }]
	const links = catalogRelations([group('facility', [...shops, statue]), group('activity', [sponsor]), research])
	assert.deepEqual(links.get(statue)?.map(link => link.row), shops)
	assert.deepEqual(links.get(sponsor)?.map(link => link.label), ['签约解锁研究', '友好度解锁研究'])
})

it('follows an available listing to its prerequisite without recommending unreachable research', () => {
	const product = { ...tree, name: '木乃伊型睡袋' }
	const prior = { ...tree, name: '信封型睡袋' }
	const listing = { ...product, stats: { points: '娱乐 30', result: '将 木乃伊型睡袋 上架销售' }, unlock: '开店且信封型睡袋正在销售且信封型睡袋达到等级5以上' }
	const blocked = { ...prior, stats: { result: '将 信封型睡袋 上架销售' }, unlock: '该研究永远不会出现在研究列表中（其条件永远无法满足）。' }
	const research = group('research', [listing, blocked])
	research.stats = [{ key: 'points', label: '所需点数（推测）', suffix: '' }]
	const links = catalogRelations([research, group('product', [product, prior]), group('facility', [{ ...product }])])
	assert.equal(links.get(product)?.[0].row, listing)
	assert.equal(links.get(product)?.[0].hint, '所需点数（推测） 娱乐 30')
	assert.deepEqual(links.get(listing)?.map(link => link.row), [prior, product])
	assert.deepEqual(links.get(prior)?.map(link => link.row), [listing])
	assert.equal(links.has(blocked), false)
})

it('links a job change reward even when the triggering facility is unknown', () => {
	const job = { ...tree, name: '纨绔' }
	const quest = { ...tree, stats: { effect: '居民转职: 纨绔' }, unlock: '原表未列条件' }
	const quests = group('quest', [quest])
	quests.stats = [{ key: 'effect', label: '后续变化', suffix: '' }]
	const links = catalogRelations([quests, group('job', [job])])
	assert.deepEqual(links.get(quest)?.map(link => link.row), [job])
	assert.equal(links.get(job)?.[0].label, '转职委托')
})

it('keeps ambiguous development requirements as text across crops and animals', () => {
	const requirement = { ...tree, stats: { condition: '需要 兔子 · 需要 苹果' } }
	const items = group('item', [requirement])
	items.stats = [{ key: 'condition', label: '开发条件', suffix: '' }]
	const apple = { ...tree, name: '苹果' }
	const rabbit = { ...tree, name: '兔子' }
	const links = catalogRelations([items, group('product', [apple, { ...rabbit }]), group('monster', [rabbit])])
	assert.deepEqual(links.get(requirement)?.map(link => link.row), [apple])
})

it('keeps fixed rewards and random candidates distinct even when names coincide', () => {
	const item = { ...tree, id: 'item' }
	const facility = { ...tree, id: 'facility' }
	const quest = { ...tree, name: '探索', stats: { fixed: '传说之树 ×3', random: '传说之树 ×1' } }
	const quests = group('quest', [quest])
	quests.stats = [{ key: 'fixed', label: '固定事件道具', suffix: '' }, { key: 'random', label: '随机事件设施候选', suffix: '' }]
	const links = catalogRelations([quests, group('facility', [facility]), group('item', [item])])
	assert.deepEqual(links.get(quest)?.map(link => [link.row.id, link.quantity]), [['item', '3'], ['facility', '1']])
	assert.equal(links.get(item)?.[0].label, '固定事件道具来源')
	assert.equal(links.get(facility)?.[0].label, '随机事件可能获得（设施）')
})

it('keeps repeated fusion ingredients in separate slots and links the matching result', () => {
	const recipe = { ...tree, name: '南国香蕉子', stats: { first: '成串香蕉怪', second: '成串香蕉怪、其他怪物' } }
	const ingredient = { ...tree, name: '成串香蕉怪' }
	const result = { ...tree, name: recipe.name, stats: { recipe: recipe.name } }
	const recipes = group('character', [recipe, { ...tree, name: ingredient.name }])
	recipes.stats = [{ key: 'first', label: '素材一', suffix: '' }, { key: 'second', label: '素材二（任选一只）', suffix: '' }]
	const monsters = group('monster', [ingredient, result])
	monsters.stats = [{ key: 'recipe', label: '合体配方示例', suffix: '' }]
	const links = catalogRelations([recipes, monsters])
	assert.deepEqual(links.get(recipe)?.filter(link => link.row === ingredient).map(link => link.label), ['素材一', '素材二（任选一只）'])
	assert.equal(links.get(result)?.[0].row, recipe)
})

it('keeps bath recipe counts on the right facility and follows the quest, not a same-name item', () => {
	const bath = { ...tree, name: '花之池', unlock: '温泉附近需有花道教室、鲜花店×2、樱花树。' }
	const shop = { ...tree, name: '鲜花店', unlock: '完成委托「开设鲜花店」' }
	const cherry = { ...tree, name: '樱花树' }
	const quest = { ...tree, name: '开设鲜花店' }
	const links = catalogRelations([group('theme', [bath]), group('facility', [shop, cherry]), group('item', [{ ...shop, unlock: '' }]), group('quest', [quest])])
	assert.deepEqual(links.get(bath)?.map(link => link.row), [shop, cherry])
	assert.equal(links.get(shop)?.find(link => link.row === bath)?.quantity, '2')
	assert.equal(links.get(cherry)?.[0].quantity, undefined)
	assert.equal(links.get(quest)?.[0].row, shop)
})

it('links each eligible shop without implying that holding shares guarantees a plan', () => {
	const plan = { ...tree, unlock: '持有演出场馆至少15股，1月第3周可能触发；或持有便利店至少15股，4月第3周可能触发。' }
	const shops = ['演出场馆', '便利店'].map(name => ({ ...tree, name }))
	const links = catalogRelations([group('activity', [plan]), group('facility', shops)])
	assert.deepEqual(links.get(plan)?.map(link => link.inline?.start), shops.map(shop => plan.unlock.indexOf(shop.name)))
	assert.equal(links.get(shops[1])?.[0].label, '持股可能触发的计划')
})

it('distinguishes entering a league from winning it and only links fixed rewards', () => {
	const [league, cup, prize] = ['地区联赛', '鹿儿岛超级赛', '天赋转换·竹'].map(name => ({ ...tree, id: name, name }))
	const match = { ...tree, stats: { bonus: '获胜：随机道具；累计进30球：天赋转换·竹', entry: '开放地区联赛；赢得鹿儿岛超级赛' } }
	const games = group('competition', [league, cup, match])
	games.stats = [{ key: 'entry', label: '参赛条件', suffix: '' }, { key: 'bonus', label: '地图挑战奖励', suffix: '' }]
	const links = catalogRelations([games, group('item', [prize])])
	assert.equal(links.get(league)?.[0].label, '开放后可参加')
	assert.equal(links.get(cup)?.[0].label, '后续赛事')
	assert.equal(links.get(prize)?.[0].row, match)
	assert.equal(links.get(match)?.find(link => link.row === prize)?.inline?.start, match.stats.bonus.indexOf(prize.name))
})

it('follows sponsorship and fan requirements without confusing names across catalogs', () => {
	const sponsor = { ...tree, name: '眼镜公司', stats: { unlock: '冈山超级赛：净胜至少4球' } }
	const fanEvent = { ...tree, name: '观赛旅行' }
	const qualifier = { ...tree, name: '冈山超级赛' }
	const final = { ...tree, name: '决赛', stats: { entry: '赢得冈山超级赛；签约眼镜公司；观赛旅行达到S级' } }
	const matches = group('competition', [qualifier, final, { ...tree, name: sponsor.name }])
	matches.stats = [{ key: 'entry', label: '参赛条件', suffix: '' }]
	const sponsors = group('activity', [sponsor])
	sponsors.stats = [{ key: 'unlock', label: '谈判开放条件', suffix: '' }]
	const links = catalogRelations([matches, sponsors, group('region', [fanEvent])])
	const requirements = links.get(final)?.toSorted((a, b) => a.inline!.start - b.inline!.start)
	assert.deepEqual(requirements?.map(link => link.row), [qualifier, sponsor, fanEvent])
	assert.equal(links.get(sponsor)?.find(link => link.inline)?.row, qualifier)
	assert.equal(links.get(fanEvent)?.[0].row, final)
})

it('keeps upgrade levels attached to the exact championship including higher tiers', () => {
	const [masters, extreme] = ['大师大奖赛', '极·大师大奖赛'].map(name => ({ ...tree, id: name, name }))
	const office = { ...tree, stats: { gates: '7级：太平洋拉力赛；13级：大师大奖赛' } }
	const statue = { ...tree, name: '软子公主像', unlock: '获得极·大师大奖赛总冠军' }
	const buildings = group('facility', [office, statue])
	buildings.stats = [{ key: 'gates', label: '升级所需总冠军', suffix: '' }]
	const links = catalogRelations([buildings, group('competition', [masters, extreme])])
	assert.deepEqual(links.get(masters)?.map(link => link.row), [office])
	assert.equal(links.get(office)?.[0].inline?.start, office.stats.gates.indexOf(masters.name))
	assert.deepEqual(links.get(extreme)?.map(link => link.row), [statue])
})

it('keeps analysis levels separate from exchange costs and shop quantities', () => {
	const [juice, fruit, herb] = ['葡萄汁', '甜浆果', '新鲜野草'].map(name => ({ ...tree, id: name, name }))
	const barrel = { ...tree, name: '结实的木桶' }
	const potion = { ...tree, name: '回复药', stats: { obtain: '解析：木箱 Lv.1、结实的木桶 Lv.1–3/5–6；交易所兑换：葡萄汁×3、甜浆果×12；商店：新鲜野草×5' } }
	const items = group('item', [juice, fruit, herb, potion])
	items.stats = [{ key: 'obtain', label: '取得途径', suffix: '' }]
	const links = catalogRelations([items, group('ingredient', [barrel])])
	assert.deepEqual(links.get(potion)?.map(link => link.row), [barrel, juice, fruit])
	assert.equal(links.get(barrel)?.[0].row, potion)
	assert.equal(links.get(potion)?.[2].inline?.start, potion.stats.obtain.indexOf('甜浆果'))
	assert.equal(links.get(fruit)?.[0].row, potion)
	assert.equal(links.get(fruit)?.[0].quantity, undefined)
	assert.equal(links.has(herb), false)
})

it('links monsters in each star bracket without treating a level as a quantity', () => {
	const [first, second] = ['小蟹', '小鳄'].map(name => ({ ...tree, id: name, name }))
	const skill = { ...tree, name: '连环拳', stats: { learn: '★1～3 Lv.5：小蟹、其他；★4 Lv.12：小鳄、小蟹' } }
	const skills = group('skill', [skill])
	skills.stats = [{ key: 'learn', label: '习得怪物（星级与等级）', suffix: '' }]
	const links = catalogRelations([skills, group('monster', [first, second])])
	assert.deepEqual(links.get(skill)?.map(link => link.row), [first, second, first])
	assert.deepEqual(links.get(first)?.map(link => link.row), [skill])
	assert.equal(links.get(second)?.[0].quantity, undefined)
})

it('keeps festival reward candidates separate from the equipment needed to serve them', () => {
	const kitchen = { ...tree, name: '烹饪器具' }
	const food = { ...tree, name: '北海道炸鸡', stats: { needs: kitchen.name } }
	const potato = { ...tree, name: '炸土豆', stats: { needs: kitchen.name } }
	const festival = { ...tree, name: '北海道庆典·中级', stats: { sides: '炸土豆、北海道炸鸡' } }
	const dishes = group('dish', [food, potato])
	dishes.stats = [{ key: 'needs', label: '生效所需设备', suffix: '' }]
	const activities = group('activity', [festival])
	activities.stats = [{ key: 'sides', label: '庆典小菜候选', suffix: '' }]
	const links = catalogRelations([activities, dishes, group('facility', [kitchen]), group('product', [{ ...tree, name: food.name }])])
	assert.deepEqual(links.get(festival)?.map(link => link.row), [potato, food])
	assert.deepEqual(links.get(food)?.map(link => link.label), ['可获得此菜的庆典', '生效所需设备'])
	assert.deepEqual(links.get(kitchen)?.map(link => link.row), [food, potato])
})

it('keeps ingredient rewards and joint competition prerequisites tied to the right level', () => {
	const [second, third, other] = ['点心魔人杯 Lv2', '点心魔人杯 Lv3', '同类相食杯 Lv3'].map(name => ({ ...tree, id: name, name }))
	const next = { ...tree, name: '跨文化交流会 Lv1', unlock: '同类相食杯 Lv3、点心魔人杯 Lv3 均夺冠' }
	const candy = { ...tree, name: '琥珀糖', unlock: '在点心魔人杯 Lv2 夺冠' }
	const links = catalogRelations([group('competition', [second, third, other, next]), group('ingredient', [candy])])
	assert.deepEqual(links.get(next)?.map(link => link.row), [other, third])
	assert.deepEqual(links.get(second)?.map(link => link.row), [candy])
	assert.deepEqual(links.get(third)?.map(link => link.row), [next])
})

it('links each required technology to the part without including its level in the name', () => {
	const tech = ['电子科技', '增压科技', '空气动力科技'].map(name => ({ ...tree, id: name, name }))
	const part = { ...tree, name: '机械增压器', unlock: '电子科技1级、增压科技1级、空气动力科技1级' }
	const links = catalogRelations([group('equipment', [part]), group('research', tech)])
	assert.deepEqual(links.get(part)?.map(link => link.row.name), tech.map(row => row.name))
	for (const row of tech) {
		assert.equal(links.get(row)?.[0].row, part)
	}
})

it('distinguishes timed encounters, chest events and rock encounters in the same area', () => {
	const beach = { ...tree, name: '初始沙滩' }
	const cave = { ...tree, name: '潮湿洞窟' }
	const monster = { ...tree, stats: { events: '开宝箱（占该处宝箱的5.3%）：初始沙滩；敲碎岩石（13.4%）：潮湿洞窟', night: '初始沙滩、潮湿洞窟' } }
	const monsters = group('monster', [monster])
	monsters.stats = [{ key: 'night', label: 'DX 遭遇地点（夜晚）', suffix: '' }, { key: 'events', label: 'DX 特殊遭遇', suffix: '' }]
	const links = catalogRelations([monsters, group('region', [beach, cave])])
	assert.deepEqual(links.get(monster)?.map(link => link.row), [beach, cave, beach, cave])
	assert.deepEqual(links.get(beach)?.map(link => link.label), ['DX 夜晚可遇到', 'DX 开宝箱时可能出现'])
	assert.deepEqual(links.get(cave)?.map(link => link.label), ['DX 夜晚可遇到', 'DX 敲碎岩石时可能出现'])
})

it('same-ID facility and research keep distinct costs, proposer, reward and downstream links', () => {
	const lab = { ...tree, id: 'lab', name: '铁工研究室', stats: { reward3: '解锁角色：老师' } }
	const person = { ...tree, id: 'teacher', name: '老师', unlock: undefined }
	const project = { ...tree, stats: { cost: 150000, science: 25 }, unlock: '提出者：老师' }
	const tea = { ...tree, id: 'tea', name: '茶道社', unlock: '提出者：另一人；先建传说之树' }
	const research = group('research', [project, tea])
	research.stats = [{ key: 'cost', label: '研究费用', suffix: ' G' }, { key: 'science', label: '理科', suffix: '' }]
	const links = catalogRelations([group('facility', [lab, tree]), group('staff', [person]), research])
	assert.equal(links.get(tree)?.find(item => item.row === project)?.hint, '基础值：150,000 G · 理科25')
	assert.equal(links.get(project)?.find(item => item.row === person)?.hint, '铁工研究室升至 3 级')
	assert.equal(links.get(person)?.find(item => item.row === lab)?.hint, '升至 3 级')
	assert.equal(links.get(tree)?.find(item => item.row === tea)?.label, '后续研究')
})

it('only an explicit outcome with a unique match links across catalogs', () => {
	const sameName = { ...tree, unlock: undefined }
	const project = { ...sameName, id: 'project', stats: { effect: '解锁传说之树' } }
	const groups = [group('facility', [tree]), group('research', [sameName, project])]
	const links = catalogRelations(groups)
	assert.equal(links.has(sameName), false)
	assert.equal(links.get(tree)?.[0].row, project)
	assert.equal(catalogRelations([...groups, group('product', [{ ...tree }])]).size, 0)
})

it('distinguishes researched parts from same-name technology levels', () => {
	const wing = { ...tree, id: 'wing', name: '尾翼' }
	const tech = { ...wing, id: 'tech' }
	const project = { ...wing, category: '部件', id: 'project', stats: { result: wing.name } }
	const links = catalogRelations([group('research', [project]), group('skill', [tech]), group('item', [wing])])
	assert.equal(links.get(project)?.[0].row, wing)
	assert.equal(links.get(wing)?.[0].row, project)
	assert.equal(links.has(tech), false)
})

it('links vehicle research to the vehicle rather than its same-name performance sheet', () => {
	const car = { ...tree, id: 'car', name: '蒸汽机车' }
	const sheet = { ...car, id: 'performance' }
	const project = { ...car, category: '车型', id: 'project', stats: { result: car.name } }
	const links = catalogRelations([group('research', [project]), group('mechanic', [sheet]), group('equipment', [car])])
	assert.equal(links.get(project)?.[0].row, car)
	assert.equal(links.get(car)?.[0].row, project)
	assert.equal(links.has(sheet), false)
})

it('links complete ingredient names in order and keeps amounts on the recipe only', () => {
	const milk = { ...tree, id: 'milk', name: '牛奶' }
	const beans = { ...tree, id: 'beans', name: '咖啡豆' }
	const latte = { ...tree, name: '拿铁', stats: { ingredients: '咖啡豆×2 + 牛奶、牛奶糖' } }
	const dishes = group('dish', [latte, { ...milk }])
	dishes.stats = [{ key: 'ingredients', label: '添加材料', suffix: '' }]
	const links = catalogRelations([dishes, group('ingredient', [milk, beans])])
	assert.deepEqual(links.get(latte)?.map(item => [item.row, item.quantity]), [[beans, '2'], [milk, undefined]])
	assert.equal(links.get(beans)?.[0].row, latte)
	assert.equal(links.get(beans)?.[0].quantity, undefined)
	assert.equal(links.has(dishes.rows[1]), false)
})

it('distinguishes job prerequisites from successors and skips ambiguous, self and unrelated references', () => {
	const knight = { ...tree, id: 'knight', name: '骑士' }
	const mage = { ...tree, id: 'mage', name: '法师' }
	const hero = { ...tree, name: '勇者', stats: { from: '骑士、法师、勇者', note: '骑士' } }
	const jobs = group('job', [knight, mage, { ...mage, id: 'mage2' }, hero])
	jobs.stats = [{ key: 'from', label: '前置职业', suffix: '' }, { key: 'note', label: '说明', suffix: '' }]
	const links = catalogRelations([jobs])
	assert.deepEqual(links.get(hero)?.map(item => item.row), [knight])
	assert.equal(links.get(knight)?.[0].label, '后续职业')
	assert.equal(links.get(knight)?.[0].row, hero)
})

it('keeps the shop, previous product and price distinct from the same-named research', () => {
	const shop = { ...tree, name: '小摊' }
	const juice = { ...tree, name: '果汁' }
	const crepe = { ...tree, name: '可丽饼' }
	const need = '已解锁小摊 且 已获得果汁 且 小摊 等级2(经验+50%) 且 搭便车的旅行者已来访'
	const project = { ...crepe, stats: { effect: '新商品：可丽饼', need, price: '15 研究点数' } }
	const research = group('research', [project, { ...juice }])
	research.stats = [{ key: 'need', label: '出现条件', suffix: '' }]
	const links = catalogRelations([research, group('facility', [shop]), group('product', [juice, crepe])])
	assert.deepEqual(links.get(project)?.filter(item => item.inline).map(item => [item.row, item.inline?.start]), [[shop, 3], [juice, 11]])
	assert.equal(links.get(crepe)?.[0].hint, `${need} · 15 研究点数`)
	assert.equal(links.get(juice)?.[0].row, project)
})

it('keeps repeated level rewards clickable without guessing partial names or duplicating the reverse link', () => {
	const seed = { ...tree, name: '种子', unlock: '茶室 Lv.3；大茶室 Lv.6；茶室 Lv.9' }
	const tea = { ...tree, name: '茶室' }
	const links = catalogRelations([group('item', [seed]), group('facility', [tea])])
	assert.deepEqual(links.get(seed)?.map(item => item.inline?.start), [0, 17])
	assert.equal(links.get(tea)?.length, 1)
})

it('distinguishes dismantling yields from drops and construction costs', () => {
	const wood = { ...tree, name: '木材' }
	const bench = { ...tree, name: '长椅', stats: { drops: '掉落物 沙子 (1) · 移除时留下 木材 ×3' }, unlock: '解锁条件：100 G和木材 x 8' }
	const facilities = group('facility', [bench])
	facilities.stats = [{ key: 'drops', label: '掉落与拆除回收', suffix: '' }]
	const links = catalogRelations([facilities, group('item', [wood, { ...tree, name: '沙子' }])])
	assert.deepEqual(links.get(wood)?.map(item => [item.label, item.quantity]), [['拆除可得', '3'], ['用于解锁设施', undefined]])
	assert.equal(links.get(bench)?.length, 2)
})

it('requires an explicit recipe source before linking a same-named product to its research', () => {
	const soda = { ...tree, name: '碳酸饮料', stats: { get: '研究配方' } }
	const recipe = { ...tree, name: soda.name, stats: { base: '运动饮料', items: '清爽香甜料×2' } }
	const project = group('research', [recipe])
	const links = catalogRelations([project, group('product', [soda])])
	assert.equal(links.get(soda)?.[0].hint, '运动饮料 + 清爽香甜料×2')
	assert.equal(links.get(recipe)?.[0].row, soda)
	const detailed = { ...soda, stats: { ...soda.stats, ...recipe.stats } }
	const link = catalogRelations([project, group('product', [detailed])]).get(detailed)?.[0]
	assert.equal(link?.row, recipe)
	assert.equal(link?.hint, undefined)
	assert.equal(catalogRelations([project, group('product', [{ ...soda, stats: { get: '最初即有' } }])]).size, 0)
})

it('keeps stamp numbers and reward text outside the exact linked names', () => {
	const pool = { ...tree, name: '游泳池', stats: { need: '休闲印章册1 #3；商店：游泳池' } }
	const book = { ...tree, name: '休闲印章册1', stats: { step2: '年轻人满意等级3以上 → 研究点数+30' } }
	const level = { ...tree, name: '年轻人满意等级3' }
	const facilities = group('facility', [pool])
	facilities.stats = [{ key: 'need', label: '解锁条件', suffix: '' }]
	const quests = group('quest', [book, { ...book, name: '休闲印章册', stats: {} }])
	quests.stats = [{ key: 'step2', label: '#2', suffix: '' }]
	const links = catalogRelations([facilities, quests, group('award', [level])])
	assert.deepEqual(links.get(pool)?.map(link => link.row), [book])
	assert.equal(links.get(book)?.find(link => link.inline)?.row, level)
	assert.equal(links.get(level)?.[0].row, book)
})

it('keeps each guidebook vote with its own guest and separates prize counts', () => {
	const guest = { ...tree, name: '年轻情侣', stats: { votes: '优泉 50 · 未收录 30 · 《悠闲百人旅》 120' } }
	const guests = group('customer', [guest])
	guests.stats = [{ key: 'votes', label: '指南书得票（%，仅列原表有值项）', suffix: '' }]
	const first = { ...tree, name: '优泉', stats: { reward: '优泉的种子 ×1' } }
	const last = { ...tree, name: '《悠闲百人旅》' }
	const guides = group('competition', [first, last])
	guides.stats = [{ key: 'reward', label: '奖品道具', suffix: '' }]
	const seed = { ...tree, name: '优泉的种子' }
	const links = catalogRelations([guests, guides, group('item', [seed])])
	assert.deepEqual(links.get(guest)?.map(item => item.row), [first, last])
	assert.equal(links.get(last)?.[0].quantity, '120')
	assert.equal(links.get(first)?.find(item => item.row === guest)?.quantity, '50')
	assert.equal(links.get(first)?.find(item => item.row === seed)?.quantity, '1')
})

it('keeps raw inn weights separate from guidebook percentages and facility bonuses', () => {
	const guest = { ...tree, name: '大学生', stats: { shops: '美容室 -1、未知 30', votes: '优泉 5、世界高级旅馆大全 0' } }
	const guests = group('customer', [guest])
	guests.stats = [{ key: 'shops', label: '店铺与设备偏好值（原表）', suffix: '' }, { key: 'votes', label: '指南投票权重（非百分比）', suffix: '' }]
	const salon = { ...tree, name: '美容室', stats: { compat: '年轻男性 2' } }
	const shops = group('facility', [salon])
	shops.stats = [{ key: 'compat', label: '基础契合度', suffix: '' }]
	const youth = { ...tree, name: '年轻男性' }
	const guide = { ...tree, name: '优泉' }
	const world = { ...tree, name: '世界高级旅馆大全' }
	const links = catalogRelations([guests, shops, group('theme', [youth]), group('award', [guide, world]), group('competition', [{ ...guide }])])
	assert.deepEqual(links.get(guest)?.map(link => link.row), [salon, guide, world])
	assert.deepEqual([salon, guide, world, youth].map(row => links.get(row)?.find(link => link.direction === 'reverse')?.quantity), ['-1', '5', '0', '2'])
})

it('links both wishes without treating their levels as quantities or matching partial names', () => {
	const teacher = { ...tree, name: '教导主任' }
	const girl = { ...tree, name: '活泼小女孩' }
	const dish = { ...tree, unlock: '其他获得：教导主任 的愿望2、小女孩的愿望1、活泼小女孩的愿望3' }
	const gift = { ...tree, unlock: '商店：级别3起；教导主任 的愿望1（Lv5：吃香蕉汁，获得3份） · 活泼小女孩 的愿望2（Lv12：吃香蕉汁）' }
	const juice = { ...tree, name: '香蕉汁' }
	const links = catalogRelations([group('dish', [dish, juice]), group('customer', [teacher, girl]), group('item', [gift])])
	assert.deepEqual(links.get(dish)?.map(item => item.inline?.start), [5, dish.unlock.indexOf(girl.name)])
	assert.equal(links.get(girl)?.[0].row, dish)
	assert.equal(links.get(teacher)?.[0].quantity, undefined)
	assert.deepEqual(links.get(gift)?.map(item => item.row), [teacher, girl, juice, juice])
	assert.deepEqual(links.get(juice)?.map(item => item.row), [gift])
})

it('links the numbered island and previous bridge rather than the unnumbered facility', () => {
	const island = { ...tree, name: '购买无人岛（编号 3）' }
	const bridge = { ...tree, name: '桥（编号 7）' }
	const next = { ...tree, name: '桥（编号 8）', stats: { need: '已完成「购买无人岛（编号 3）」 且 已购入「桥（编号 7）」×4' } }
	const research = group('research', [island, bridge, next])
	research.stats = [{ key: 'need', label: '出现条件', suffix: '' }]
	const links = catalogRelations([research, group('facility', [{ ...tree, name: '桥' }])])
	assert.deepEqual(links.get(next)?.map(item => item.row), [island, bridge])
	assert.equal(links.get(bridge)?.[0].row, next)
})

it('keeps each ingredient and result on its own recipe branch even when their names overlap', () => {
	const shrimp = { ...tree, name: '炸虾' }
	const patty = { ...tree, name: '汉堡肉' }
	const rice = { ...tree, name: '方便米饭', stats: { next: '炸虾 → 炸虾天妇罗饭团；汉堡肉 → 汉堡肉套餐' } }
	const onigiri = { ...tree, name: '炸虾天妇罗饭团' }
	const meal = { ...tree, name: '汉堡肉套餐' }
	const products = group('product', [rice, onigiri, meal, { ...patty }])
	products.stats = [{ key: 'next', label: '添加食材 → 下一步', suffix: '' }]
	const links = catalogRelations([products, group('ingredient', [shrimp, patty])])
	const steps = links.get(rice)?.toSorted((a, b) => a.inline!.start - b.inline!.start)
	assert.deepEqual(steps?.map(step => step.row), [shrimp, onigiri, patty, meal])
	assert.equal(links.get(patty)?.[0].row, rice)
	assert.equal(links.get(meal)?.[0].label, '上一步')
})

it('keeps success and great success rewards separate from neighboring lists', () => {
	const artist = { ...tree, name: '搞笑艺人' }
	const chef = { ...tree, name: '厨师' }
	const pilot = { ...tree, name: '飞行员' }
	const get = '奖杯：厨师、飞行员；搭配委托成功：西点师傅、厨师；搭配委托大成功：搞笑艺人；其他：厨师、飞行员'
	const item = { ...tree, stats: { get } }
	const items = group('item', [item])
	items.stats = [{ key: 'get', label: '获得方式', suffix: '' }]
	const links = catalogRelations([items, group('commission', [artist, chef, pilot])])
	assert.deepEqual(links.get(item)?.map(link => link.inline?.start), [get.indexOf('厨师；'), get.indexOf('搞笑艺人')])
	assert.equal(links.get(chef)?.[0].label, '搭配成功可能获得')
	assert.equal(links.get(artist)?.[0].label, '搭配大成功可能获得')
	assert.equal(links.has(pilot), false)
})

it('keeps research and construction prerequisites distinct even with identical names', () => {
	const research = { ...tree, name: '合影台' }
	const facility = { ...research }
	const guest = { ...tree, unlock: '已研究 合影台；已建造 合影台' }
	const links = catalogRelations([group('customer', [guest]), group('facility', [facility]), group('research', [research])])
	assert.equal(links.get(guest)?.find(link => link.row === research)?.inline?.start, guest.unlock.indexOf('合影台'))
	assert.equal(links.get(guest)?.find(link => link.row === facility)?.inline?.start, guest.unlock.lastIndexOf('合影台'))
	assert.equal(links.get(research)?.[0].row, guest)
})

it('keeps boss-only drops separate from normal drops and never treats a probability as a count', () => {
	const key = { ...tree, name: '钥匙' }
	const gold = { ...tree, name: '金钥匙' }
	const treasure = { ...tree, name: '宝物 25' }
	const drops = '钥匙 14%；金钥匙 100%（首领战斗）；1–5,000 金钱 100%；宝物 25 15%'
	const enemy = { ...tree, stats: { drops } }
	const monsters = group('monster', [enemy])
	monsters.stats = [{ key: 'drops', label: '掉落物', suffix: '' }]
	const links = catalogRelations([monsters, group('item', [key, gold]), group('award', [treasure])])
	const matches = links.get(enemy)?.toSorted((a, b) => a.inline!.start - b.inline!.start)
	assert.deepEqual(matches?.map(link => link.row), [key, gold, treasure])
	assert.equal(links.get(gold)?.[0].label, '首领战必掉金钥匙')
	assert.equal(links.get(key)?.[0].quantity, undefined)
	assert.equal(links.get(treasure)?.[0].quantity, undefined)
})

it('distinguishes an island drop candidate from a quest chest and preserves the stated rate', () => {
	const gear = { ...tree, name: '标枪' }
	const island = { ...tree, stats: { equipment: '标枪、船员服' } }
	const quest = { ...tree, stats: { chest: '船员服、标枪（各10%）' } }
	const other = { ...tree, stats: { chest: '标枪、船员服（各5%）' } }
	const regions = group('region', [island])
	regions.stats = [{ key: 'equipment', label: '装备掉落候选（表内各10%）', suffix: '' }]
	const quests = group('quest', [quest, other])
	quests.stats = [{ key: 'chest', label: '通关宝箱', suffix: '' }]
	const links = catalogRelations([regions, quests, group('equipment', [gear])])
	assert.deepEqual(links.get(gear)?.map(link => link.label), ['魔物掉落候选区域', '任务通关宝箱（10%）'])
	assert.equal(links.get(quest)?.[0].inline?.start, quest.stats.chest.indexOf('标枪'))
	assert.equal(links.has(other), false)
})

it('keeps each research minimum on its own material and ignores the cost column', () => {
	const items = ['武器样本', '贤者之书', '木材'].map(name => ({ ...tree, name }))
	const gear = { ...tree, stats: { cost: '木材×40', required: '武器样本×15、贤者之书×17' } }
	const equipment = group('equipment', [gear])
	equipment.stats = [
		{ key: 'required', label: '研究所需最低持有量', suffix: '' },
		{ key: 'cost', label: '研究用料', suffix: '' },
	]
	const links = catalogRelations([equipment, group('item', items)])
	assert.deepEqual(items.map(item => links.get(item)?.[0].quantity), ['15', '17', undefined])
	assert.deepEqual(links.get(gear)?.map(link => link.row.name), ['武器样本', '贤者之书'])
})

it('links each technology for a model without turning levels into quantities', () => {
	const tech = ['攻击机', '电子'].map(name => ({ ...tree, name }))
	const model = { ...tree, stats: { tech: '攻击机 Lv.6、电子 Lv.4' } }
	const models = group('product', [model])
	models.stats = [{ key: 'tech', label: '关联机体科技', suffix: '' }]
	const links = catalogRelations([models, group('research', tech)])
	assert.deepEqual(links.get(model)?.map(link => link.row), tech)
	for (const row of tech) {
		assert.equal(links.get(row)?.[0].label, '关联机体')
		assert.equal(links.get(row)?.[0].quantity, undefined)
	}
})

it('keeps possible drops, medal bonuses and job skills distinct in reverse lookup', () => {
	const item = { ...tree, name: '风之石' }
	const job = { ...tree, name: '水手' }
	const monsters = group('monster', [{ ...tree, stats: { drop: '鸟羽、风之石' } }])
	const awards = group('award', [{ ...tree, stats: { bonus: '风之石' } }])
	const skills = group('skill', [{ ...tree, stats: { job: '水手' } }])
	monsters.stats = [{ key: 'drop', label: '原表掉落候选（基础道具）', suffix: '' }]
	awards.stats = [{ key: 'bonus', label: '勋章副奖', suffix: '' }]
	skills.stats = [{ key: 'job', label: '对应职业', suffix: '' }]
	const links = catalogRelations([monsters, awards, skills, group('item', [item]), group('job', [job])])
	assert.deepEqual(links.get(item)?.map(link => link.label).sort(), ['副奖来源勋章', '可能掉落该道具的怪物'])
	assert.equal(links.get(job)?.[0].label, '职业技能')
})

it('links all pilot capsule candidates without assigning the chest quantity to each one', () => {
	const items = ['操控提升胶囊', '领导力提升胶囊', '灵巧提升胶囊'].map(name => ({ ...tree, name }))
	const chest = '10% 的几率获得随机材料；随机飞行员胶囊（ 操控提升胶囊 / 领导力提升胶囊 / 灵巧提升胶囊 ）×1'
	const quest = { ...tree, stats: { chest } }
	const quests = group('quest', [quest])
	quests.stats = [{ key: 'chest', label: '任务中的宝箱', suffix: '' }]
	const links = catalogRelations([quests, group('item', items)])
	assert.deepEqual(links.get(quest)?.map(link => link.inline?.start), items.map(item => chest.indexOf(item.name)))
	for (const item of items) {
		assert.equal(links.get(item)?.[0].label, '任务宝箱随机候选')
		assert.equal(links.get(item)?.[0].quantity, undefined)
	}
})

it('distinguishes where an exhibit is obtained from where visitors see it', () => {
	const studio = { ...tree, name: '画室' }
	const museum = { ...tree, name: '博物馆' }
	const statue = { ...tree, name: '天使雕像', stats: { hall: museum.name, place: studio.name } }
	const products = group('product', [statue])
	products.stats = [{ key: 'place', label: '收集所需设施', suffix: '' }, { key: 'hall', label: '展出场馆', suffix: '' }]
	const links = catalogRelations([products, group('facility', [studio, museum])])
	assert.deepEqual(links.get(statue)?.map(link => link.row), [studio, museum])
	assert.equal(links.get(studio)?.[0].label, '可获得的收藏品')
	assert.equal(links.get(museum)?.[0].label, '可展出的收藏品')
})

it('links numbered evolutions without treating the catalog number as a quantity', () => {
	const start = { ...tree, name: '梅塔波克', stats: { evolution: '#11 电跳蛙' } }
	const end = { ...tree, name: '电跳蛙', stats: { evolution: '无后续进化' } }
	const monsters = group('monster', [start, end])
	monsters.stats = [{ key: 'evolution', label: '进化去向（图鉴编号）', suffix: '' }]
	const links = catalogRelations([monsters])
	assert.equal(links.get(start)?.[0].inline?.start, 4)
	assert.deepEqual(links.get(end)?.map(link => [link.row, link.label, link.quantity]), [[start, '进化前魔物', undefined]])
})
