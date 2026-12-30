/* The design plan of levels 126-150, read by tools/portal_levels.js. One line per level:
   tiles: how many tiles, split into islands that touch nowhere; closed: how many portal ends stand between two tiles (and close that edge) instead of
   on the rim; effort: how hard the board should be for a person, measured by tools/effort.js; idea: the main thing to work out; harder: what is new against the level before.
   How many linked pairs and portals a level has is written in Engine (PLAN), because the game's own check needs it too. */
module.exports = {
  126: { tiles: [6, 6], closed: 0, effort: 14, clues: [3, 4], idea: 'Two islands and one portal. The portal is the only way across.', harder: 'First portal. A small board, so that only the portal is new.' },
  127: { tiles: [9, 6], closed: 0, effort: 32, clues: [3, 4], idea: 'Which fruit has to stand at the gate, so that nothing is left behind on the first island?', harder: 'More tiles before the crossing, and the islands differ in size.' },
  128: { tiles: [10, 8], closed: 0, effort: 80, clues: [3, 4], idea: 'A linked pair on top of the crossing.', harder: 'First time a portal and a linked pair meet.' },
  129: { tiles: [19], closed: 0, effort: 130, clues: [3, 4], idea: 'One board: the portal is a jump between two rims, not a bridge.', harder: 'Nothing shows any more on which side of the portal a fruit belongs.' },
  130: { tiles: [12, 8], closed: 0, effort: 200, clues: [3, 4], idea: 'The pair decides how the larger island is walked.', harder: 'A longer walk before the crossing.' },
  131: { tiles: [21], closed: 0, effort: 300, clues: [2, 4], idea: 'When to jump: too early strands a corner, too late blocks the pair.', harder: 'One board again, with more ways round.' },
  132: { tiles: [22], closed: 0, effort: 420, clues: [2, 4], idea: 'The jump and the pair pull the path to different sides.', harder: 'Longer stretches without a clue.' },
  133: { tiles: [23], closed: 1, effort: 600, clues: [2, 4], idea: 'One end stands between two tiles. There the path cannot cross, only jump.', harder: 'First portal that closes an edge, so its direction matters.' },
  134: { tiles: [14, 10], closed: 1, effort: 800, clues: [2, 4], idea: 'The exit opens in the middle of the second island and points one way.', harder: 'The closed edge splits the island that has to be filled.' },
  135: { tiles: [24], closed: 2, effort: 1050, clues: [2, 4], idea: 'Both ends stand between tiles.', harder: 'Two closed edges instead of one.' },
  136: { tiles: [25], closed: 2, effort: 1350, clues: [2, 3], idea: 'Closed edges cut the short ways round.', harder: 'Fewer clues around the closed edges.' },
  137: { tiles: [14, 11], closed: 1, effort: 1700, clues: [2, 4], idea: 'Two pairs share one crossing.', harder: 'Second linked pair.' },
  138: { tiles: [26], closed: 2, effort: 2200, clues: [2, 4], idea: 'Two pairs and two closed edges on one board.', harder: 'The whole alphabet, and no islands to help.' },
  139: { tiles: [8, 7, 7], closed: 0, effort: 2600, clues: [2, 4], idea: 'Three islands in a chain, a portal between each two.', harder: 'First second portal, orange.' },
  140: { tiles: [15, 10], closed: 0, effort: 3200, clues: [2, 4], idea: 'There and back: the first island is walked in two parts.', harder: 'What is left out on the first visit has to fit the second.' },
  141: { tiles: [26], closed: 2, effort: 4000, clues: [2, 3], idea: 'One portal, two pairs: the pairs lock the way to it.', harder: 'More searching between clues than any board before.' },
  142: { tiles: [26], closed: 1, effort: 5000, clues: [2, 3], idea: 'Two jumps on one board.', harder: 'No islands: the order of the two portals is not given.' },
  143: { tiles: [15, 11], closed: 1, effort: 6000, clues: [2, 4], idea: 'There and back, with a pair on each trip.', harder: 'First board with two pairs and two portals.' },
  144: { tiles: [10, 8, 7], closed: 1, effort: 6200, clues: [2, 3], idea: 'Three islands, two pairs. The pairs decide where each island is left.', harder: 'Three regions to coordinate instead of two.' },
  145: { tiles: [26], closed: 3, effort: 7500, clues: [2, 3], idea: 'Three closed edges turn the board into a maze.', harder: 'No islands: exit directions decide nearly every turn.' },
  146: { tiles: [16, 10], closed: 2, effort: 11500, clues: [2, 3], idea: 'There and back through ends that stand inside the islands.', harder: 'Closed edges on both islands.' },
  147: { tiles: [26], closed: 2, effort: 14000, clues: [2, 3], idea: 'Two jumps and two pairs on one board.', harder: 'No islands, so both portals and both pairs have to be planned together.' },
  148: { tiles: [15, 11], closed: 3, effort: 15200, clues: [2, 3], idea: 'There and back, and three of the four gates stand inside the islands.', harder: 'Closed edges split both islands, so every visit has to be planned.' },
  149: { tiles: [26], closed: 4, effort: 16700, clues: [2, 3], idea: 'All four ends stand between tiles.', harder: 'No end on the rim to start from.' },
  150: { tiles: [11, 9, 6], closed: 2, effort: 22000, clues: [2, 3], idea: 'Three islands, three portals: the round trip ends where it began.', harder: 'Third portal, blue. Everything of this world on one board.' },
};
