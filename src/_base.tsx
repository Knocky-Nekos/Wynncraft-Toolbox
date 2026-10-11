export const WEP_CLASS_MAP: Record<string, string> = {
	bow: "Archer",
	dagger: "Assassin",
	relik: "Shaman",
	spear: "Warrior",
	wand: "Mage",
};

// Not used as far I know...
export const CLASS_WEP_MAP: Record<string, string> = {
	archer: "Bow",
	assasin: "Dagger",
	mage: "Wand",
	shaman: "Relik",
	warrior: "Spear",
};

export const getRarityColor = (rarity: string) => {
	switch (String(rarity || "normal").toLowerCase()) {
		case "unique": return "#ffff55"
		case "rare": return "#ff55ff"
		case "legendary": return "#55ffff"
		case "fabled": return "#ff5555"
		case "mythic": return "#aa00aa"
		case "set": return "#55ff55"
		case "crafted": return "#00aaaa"
		default: return "#aaaaaa"
	};
}