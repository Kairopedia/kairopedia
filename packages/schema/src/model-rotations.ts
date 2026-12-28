function models(prefix: string, ids: number[]) {
	return ids.map(id => `${prefix}${id}`)
}

// First state uses the catalog footprint. Digits are up/right/down/left;
// uppercase alternates axes without a known facing, lowercase only cycles frames.
export const modelRotations: Record<string, Record<string, string[]>> = {
	// chips.txt[36] rotateRefId takes precedence over the direction mask [34].
	// Start each replacement cycle at the catalog model's own direction.
	'8-bit-farm': {
		'03': models('facility:facility-f', [9, 10, 24, 46, 72, 109, 129, 147, 148, 172, 176, 177, 178, 179, 180, 181, 182, 183, 187, 188, 191, 213, 217]),
		'30': models('facility:facility-f', [130, 160, 207, 208]),
		'0123': models('facility:facility-f', [21, 25, 39, 47, 49, 78, 79, 110, 111, 113, 114, 115, 124, 126, 127, 128, 131, 140, 141, 161, 163, 166, 167, 169, 170, 171, 173, 175, 186, 189, 235]),
		'1230': models('facility:facility-f', [118, 267, 269, 271]),
		'2301': models('facility:facility-f', [119, 268, 270, 272]),
		'3012': models('facility:facility-f', [48, 50, 117, 174]),
		'AB': models('facility:facility-f', [58, 59, 61, 62, 99, 102, 103, 106]),
	},
	// tenantData.txt: final flag & 8. Get_defaultDispDirect for squares;
	// anchor wide footprints at 1 or 3, even when the build preview starts tall.
	'basketball-club-story': {
		1230: models('facility:facility-f', [11, 13, 16, 17, 18, 19, 21, 22, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79]),
	},
	'demon-castle-story': {
		2301: models('facility:facility-', [32, 33, 34, 35, 36, 37, 38, 42, 43, 44, 45, 46, 47, 49, 50, 52, 53, 54, 63, 65, 66, 67, 71, 72, 73, 74, 75]),
	},
	// DX chips.txt[54] and GetSpecialRotate: 120–136 also have vertical models.
	// Wall-mounted chips (negative flags in column 52) follow the wall instead.
	'dream-house-days': {
		'02': models('facility:chip-', [91, 114, 222]),
		'03': models('facility:chip-', [4, 17, 115, 140, 142, 144, 145, 146, 147, 148, 149, 160, 161, 162, 163, 164, 165, 200, 203, 204, 221, 251, 252, 253, 257]),
		'0123': models('facility:chip-', [70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 92, 93, 95, 96, 97, 98, 99, 100, 101, 102, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 116, 117, 118, 119, 120, 121, 122, 123, 124, 125, 126, 127, 128, 129, 130, 131, 132, 133, 134, 135, 136, 150, 151, 152, 153, 154, 155, 220, 223, 224, 225, 226, 227, 228, 229, 240, 241]),
		'AB': models('facility:chip-', [201, 202, 205]),
		'ABCD': models('facility:chip-', [258, 259, 260, 261, 262, 263]),
	},
	'forest-golf-planner': {
		1230: models('furniture:furniture-t', [112, 113, 114, 116, 122]),
		2301: models('furniture:furniture-t', [107, 108, 117, 118, 119, 120, 123, 124, 125, 126, 127, 128, 129, 130, 131, 133, 134, 137, 138, 139, 140, 141, 142]),
		// Update_state_build steps backwards for flag & 16.
		3210: models('furniture:furniture-t', [109, 110, 111, 115, 135, 136, 143, 144, 145]),
	},
	// chips.txt[44]: only the bridge has multiple bits set.
	'pocket-harvest': {
		'01': models('facility:facility-f', [16]),
	},
	'pool-slide-story': {
		1230: models('facility:facility-f', [50, 51, 80, 81, 82, 83]),
		2301: models('facility:facility-f', [13, 14, 15, 16, 17, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 116, 117, 118]),
	},
	'pro-wrestler-story': {
		'0123': [...models('facility:facility-', [3, 4, 8]), ...models('facility:facility-t', [12, 13, 14, 15, 16, 24, 25, 31, 39, 40, 41, 42, 43, 49, 51, 52, 53, 63, 67, 69, 70, 71, 74, 76])],
		'1230': models('facility:facility-t', [26, 30, 50]),
		'2301': [...models('facility:facility-', [1, 2, 5, 6, 7]), ...models('facility:facility-t', [17, 18, 19, 20, 21, 22, 23, 27, 29, 32, 33, 34, 35, 36, 37, 38, 44, 45, 46, 47, 48, 54, 55, 56, 57, 58, 59, 60, 61, 62, 64, 66, 68, 72, 73, 75, 77, 78, 79])],
	},
	// mapchip.txt: right, turn, left, up SEBs. exRotate = 0 cycles frames instead.
	'shiny-ski-resort': {
		12: models('facility:facility-m', [201, 202, 203, 205, 207, 208, 209, 210, 211, 212, 213, 214, 215, 216, 217, 218, 219, 220, 221, 222, 223, 224, 232, 233, 234, 235, 236, 237, 240, 241, 244, 258, 259, 260, 261, 309, 310, 311, 313, 314, 315, 316, 317, 318, 319, 320, 321, 322, 327, 328, 329, 331, 332, 333, 334, 339, 341, 343, 344, 345, 348, 349, 351, 352, 353, 354, 355, 356, 357, 358, 359, 360, 361, 362, 363, 364, 365, 366, 367, 368, 369, 370, 371, 372, 373, 500, 501, 502, 503, 504, 505, 506, 507, 508]),
		13: models('facility:facility-m', [200]),
		123: models('facility:facility-m', [225, 302, 303, 306, 326]),
		1230: models('facility:facility-m', [227, 228, 229, 230, 231, 307, 308, 323, 600]),
		ab: ['facility:facility-m239', ...models('facility:facility-l', [0, 1, 2, 3])],
		abcd: models('facility:facility-m', [342]),
		abcde: models('facility:facility-m', [337]),
		abcdef: models('facility:facility-m', [247, 248, 249, 252, 263, 264, 324]),
		abcdefg: models('facility:facility-m', [250, 253]),
	},
	// RotateBuildModel walks chips.txt[8] in order, starting at the marked direction.
	'the-sushi-spinnery': {
		12: [...models('facility:facility-', [1, 2, 16, 17]), ...models('facility:facility-f', [18, 44, 45, 46, 47, 48])],
		1230: models('facility:facility-f', [17, 58]),
		2301: models('facility:facility-f', [13, 14]),
		3012: models('facility:facility-f', [22, 24, 25, 26]),
	},
	'zoo-park-story': {
		'0123': models('facility:facility-', [1]),
		'1230': models('facility:facility-f', [6, 7, 8, 10, 11, 13]),
		'2301': [...models('facility:facility-', [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18]), ...models('facility:facility-f', [28, 33, 44, 56, 66, 67, 68, 70, 71, 72, 73, 74, 76])],
	},
}
