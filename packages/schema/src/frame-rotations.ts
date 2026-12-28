function facilities(ids: string[]) {
	return ids.map(id => `facility:${id}`)
}

function chips(prefix: string, ids: number[]) {
	return facilities(ids.map(id => `facility-${prefix}${id}`))
}

// Switch chips.txt → ChipRotation.UnPack: four signed frame IDs (−1 means absent), then Priority.
// Start at ModelCore.GetRotationBase and cycle clockwise through available directions only.
/* eslint-disable antfu/consistent-list-newline -- Keep the grouped chip IDs in compact rows. */
export const frameRotations: Record<string, Record<string, string[]>> = {
	'cafe-master-story': {
		12: chips('x', [6]),
		21: chips('x', [
			50, 100, 101, 105, 108, 109, 110, 111, 112, 114, 115, 116, 117, 118, 119, 120,
			121, 122, 123, 124, 125, 126, 127, 131, 132, 136, 220, 221, 222, 240, 241, 242,
		]),
		23: chips('x', [148]),
		2301: chips('x', [103, 104, 106, 133, 134, 137, 138, 139, 140, 141, 142, 143, 144, 146, 147, 200, 201, 202]),
		3012: chips('x', [107, 128, 129]),
	},
	'doraemon-dorayaki-shop-story': {
		12: chips('c', [5, 10, 209, 210, 212, 213, 214, 215, 216, 217, 218, 219, 220, 221]),
		21: chips('c', [
			6, 7, 8, 11, 25, 26, 27, 30, 32, 33, 34, 44, 45, 47, 48, 54, 58, 59, 60, 61, 62, 78, 79, 80,
			83, 84, 85, 89, 90, 93, 94, 99, 102, 103, 104, 105, 106, 107, 108, 109, 112, 113, 114, 116,
			120, 125, 126, 127, 128, 129, 130, 131, 137, 155, 157, 158, 166, 167, 168, 169, 170, 171,
			173, 174, 175, 176, 177, 178, 179, 180, 181, 182, 183, 184, 185, 186, 187, 188, 189, 190,
			191, 192, 193, 195, 196, 197, 198, 199, 200, 205, 206, 207, 227, 228, 229, 230, 231, 232,
			233, 234, 235, 236, 237, 238, 239, 240, 241, 242, 243, 244, 245, 246, 247, 248, 249, 250,
			251, 252, 253, 254, 255, 256, 257, 263, 264, 300, 301, 302, 303, 304, 305, 306, 307, 308,
			309, 310, 311, 312, 313, 314, 315, 316, 317, 318, 319, 320,
		]),
		1230: chips('c', [51]),
	},
	'forest-camp-story': {
		'03': chips('c', [
			12, 18, 19, 23, 25, 33, 35, 37, 48, 52, 53, 54, 55, 56, 57, 66, 67, 68, 70, 71, 72, 75, 78,
			84, 87, 88, 91, 95, 96, 97, 108, 109, 110, 111, 112, 116, 117, 119, 120, 121, 122, 147,
			150, 151, 158, 159, 165, 167, 171, 173, 174, 176, 177, 178, 179, 180, 181, 182, 184, 185,
			186, 187, 188, 275, 276, 326, 327, 333, 334, 335, 336, 338, 354, 355, 366, 376, 377, 378,
			379, 381, 382, 387, 388, 389, 390, 391, 392, 393, 394, 396, 397, 398, 399, 400, 401, 402,
			403, 404, 405, 406, 407, 408, 410, 411,
		]),
		'30': chips('c', [20, 152, 277]),
	},
	'heian-city-story': {
		12: chips('b', [95]),
		21: chips('b', [
			6, 7, 8, 10, 11, 13, 14, 15, 16, 17, 20, 21, 22, 23, 25, 26, 30, 31, 32, 34, 35, 36, 38, 39, 40,
			41, 42, 43, 44, 45, 46, 47, 48, 49, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67,
			68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 96, 97, 98, 99,
		]),
	},
	'hot-springs-story-2': {
		12: facilities([
			'atm', 'bakery', 'boutique', 'cafe', 'capsule', 'computer', 'flowers', 'gallery', 'lounge', 'ramen',
			'stage', 'sushi', 'sweets', 'theater', 'traditional-restaurant', 'western-restaurant',
		]),
		21: facilities([
			'amazake', 'arcade', 'archery', 'bar', 'bed', 'bench', 'bowling', 'cherry-tree', 'chestnut', 'cold', 'drum',
			'fir-tree', 'florist', 'food-machine', 'fortune', 'gym', 'hydrangea', 'jizo', 'karaoke', 'linen', 'magician',
			'massage-chair', 'massage-parlor', 'pachinko', 'pinball', 'pot', 'pottery', 'reading', 'rest', 'restaurant',
			'restroom', 'rockery', 'salon', 'sauna', 'seat', 'shooting', 'shop', 'table-tennis', 'takoyaki', 'tatami',
			'tea', 'vending-machine', 'waterfall-bath', 'western', 'yoga',
		]),
	},
	'jumbo-airport-story': {
		'03': chips('c', [12, 14, 15, 33, 67]),
		'12': chips('c', [
			21, 23, 24, 26, 27, 29, 31, 35, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47,
			48, 49, 50, 51, 56, 57, 58, 59, 60, 61, 62, 63, 65, 74, 75, 77,
		]),
		'20': chips('c', [32]),
		'21': chips('c', [16, 28, 34, 36, 55, 66, 113, 114, 115, 116, 117, 118, 119, 122, 123, 124, 125, 128, 129, 130, 135, 136]),
		'30': chips('c', [76]),
		'0123': chips('c', [110, 111, 112, 131, 132, 133, 134]),
		'2301': chips('c', [13, 25, 30]),
	},
	'pocket-academy-3': {
		'21': facilities([
			'1st-yr-classroom', '2nd-yr-classroom', '3rd-yr-classroom', 'arcade', 'archery-range', 'art-clubroom',
			'art-rm', 'av-room', 'azalea', 'b-ball-ct', 'bamboo', 'band-clubroom', 'baseball-clubroom', 'baseball-field',
			'basketball-clubroom', 'bell-of-hope', 'bench', 'bicycle-parking-area', 'big-rock', 'bronze-st', 'bulletin-bd',
			'cafeteria', 'cai-rm', 'canola-flowers', 'cherry-tree', 'chess-clubroom', 'chicken-rm', 'clock', 'club', 'comp-rm',
			'council-rm', 'cow-rm', 'crocodile-rm', 'daffodil', 'dojo', 'famous-scholar-statue', 'fencing', 'flowers',
			'food-tech-rm', 'fountain', 'fragrant-olive', 'gold-robot', 'gold-st', 'gym', 'gym-equipment-cupboard',
			'handwriting-rm', 'hm-ec-rm', 'horse-rm', 'hydrangeas', 'incinerator', 'inst-shelt', 'ironworks-lab',
			'kendo-clubroom', 'lab', 'library', 'lilac', 'locker-rm', 'lounge', 'lunchroom', 'math-prep-rm', 'mini-art-museum',
			'misc-room', 'music-prep-rm', 'music-rm', 'mythic-tree', 'nurse-s-rm', 'pa-rm', 'palm-tree', 'pansy',
			'persimmon-tree', 'photo-studio', 'pig-rm', 'pine', 'ping-pong-clubroom', 'ping-pong-tbl', 'planetarium',
			'pool', 'poplar', 'prncpl-rm', 'rest-rm', 'rocket', 'science-prep-rm', 'second-gymnasium', 'security-rm',
			'sink', 'small-tree', 'snack-store', 'soccer-clubroom', 'soccer-field', 'social-studies-prep-rm',
			'social-studies-rm', 'stone-robot', 'stu-counseling-rm', 'sunflowers', 'tea-ceremony-clubroom', 'teacher-rm',
			'tech-rm', 'tennis-clubroom', 'tennis-ct', 'tiny-mart', 'totem-pole', 'track', 'training-rm', 'trampoline',
			'tulips', 'vending-rm', 'water-pump', 'woods',
		]),
		'0123': facilities(['gate']),
	},
	'skating-rink-story': {
		21: chips('i', [
			14, 101, 102, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114, 115, 117, 118, 201, 203, 205,
			206, 208, 209, 210, 211, 212, 213, 215, 216, 217, 218, 219, 220, 221, 222, 223, 224, 225, 226, 227,
			228, 229, 231, 232, 233, 234, 235, 236, 237, 239, 240, 241, 242, 244, 245,
		]),
		2301: chips('i', [13, 100, 103, 116, 200, 204, 230, 243]),
	},
}
