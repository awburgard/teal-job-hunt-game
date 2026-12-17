// 4-World 16-Bit Mario Career Quest Level Definitions
// Every jump & gap is tuned to be 100% clearable in both Easy Mode (Wing Boost) and Hard Mode (single jump).
window.LevelBuilder = (() => {
  const WORLDS = [
    {
      index: 0,
      code: "W1-1",
      title: "APPLICATION RUN",
      shortName: "1-1 APPLY",
      desc: "Resume to Offer · ATS Bots & Ghosted Chasm",
      theme: "emerald",
    },
    {
      index: 1,
      code: "W1-2",
      title: "INTERVIEW GAUNTLET",
      shortName: "1-2 INTERVIEW",
      desc: "Rooftops · Waitlist Blocks, Lasers & Take-Homes",
      theme: "rooftop",
    },
    {
      index: 2,
      code: "W1-3",
      title: "CORPORATE CLIMB",
      shortName: "1-3 SKY CLIMB",
      desc: "Sunset Bridges · Conveyors, Lifts & Scope Creep",
      theme: "sunset",
    },
    {
      index: 3,
      code: "W1-4",
      title: "THE OFFER ROOM",
      shortName: "1-4 OFFER BOSS",
      desc: "Boardroom Castle · Defeat THE LOWBALL OFFER!",
      theme: "castle",
    },
  ];

  function coinArc(startX, endX, baseY, peakHeight, count) {
    const coins = [];
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const x = Math.round(startX + (endX - startX) * t);
      const parabola = 4 * t * (1 - t);
      const y = Math.round(baseY - parabola * peakHeight);
      coins.push({ x, y, collected: false });
    }
    return coins;
  }

  function coinRow(startX, y, count, spacing = 34) {
    return Array.from({ length: count }, (_, i) => ({
      x: startX + i * spacing,
      y,
      collected: false,
    }));
  }

  // =========================================================================
  // WORLD 1-1: APPLICATION RUN (Emerald Twilight — Iconic Banner World)
  // =========================================================================
  function buildWorld1(mode) {
    const hardMult = mode === "hard" ? 1.32 : 1.0;

    return {
      ...WORLDS[0],
      width: 4680,
      height: 540,
      platforms: [
        { x: 0,    y: 420, w: 430, h: 160, seed: 1 },
        { x: 545,  y: 390, w: 360, h: 190, seed: 2 },
        { x: 1020, y: 365, w: 410, h: 215, seed: 3 },
        { x: 1565, y: 395, w: 280, h: 185, seed: 4 },
        { x: 2180, y: 380, w: 360, h: 200, seed: 5 },
        { x: 2665, y: 400, w: 360, h: 180, seed: 6 },
        { x: 3150, y: 370, w: 310, h: 210, seed: 7 },
        { x: 3580, y: 395, w: 375, h: 185, seed: 8 },
        { x: 4100, y: 345, w: 580, h: 235, seed: 9 },
      ],
      movingPlatforms: [
        { x: 1900, y: 365, w: 112, h: 22, minX: 1875, maxX: 2045, vx: 78 * hardMult, vy: 0 },
        { x: 3320, y: 255, w: 96,  h: 22, minX: 3240, maxX: 3460, vx: 72 * hardMult, vy: 0 },
      ],
      crumbles: [],
      conveyors: [],
      lasers: [],
      blocks: [
        { x: 260,  y: 310, size: 34, kind: "brick", bump: 0 },
        { x: 294,  y: 310, size: 34, kind: "question", reward: "shield", label: "TEAL RESUME AI!", used: false, bump: 0 },
        { x: 328,  y: 310, size: 34, kind: "brick", bump: 0 },

        { x: 660,  y: 280, size: 34, kind: "brick", bump: 0 },
        { x: 694,  y: 280, size: 34, kind: "question", reward: "coins", label: "KEYWORDS +5!", used: false, bump: 0 },
        { x: 728,  y: 280, size: 34, kind: "brick", bump: 0 },
        { x: 762,  y: 280, size: 34, kind: "question", reward: "coins", label: "ATS SCORE 98%!", used: false, bump: 0 },

        { x: 1210, y: 255, size: 34, kind: "brick", bump: 0 },
        { x: 1244, y: 255, size: 34, kind: "question", reward: "coins", label: "PORTFOLIO BONUS!", used: false, bump: 0 },
        { x: 1278, y: 255, size: 34, kind: "brick", bump: 0 },

        { x: 1650, y: 285, size: 34, kind: "question", reward: "heart", label: "COFFEE BREAK +1 ♥", used: false, bump: 0 },

        { x: 2300, y: 268, size: 34, kind: "brick", bump: 0 },
        { x: 2334, y: 268, size: 34, kind: "question", reward: "star", label: "WARM REFERRAL!", used: false, bump: 0 },
        { x: 2368, y: 268, size: 34, kind: "brick", bump: 0 },

        { x: 2830, y: 290, size: 34, kind: "question", reward: "coins", label: "MOCK INTERVIEW!", used: false, bump: 0 },
        { x: 2864, y: 290, size: 34, kind: "brick", bump: 0 },
        { x: 2898, y: 290, size: 34, kind: "question", reward: "shield", label: "TEAL PREP SHIELD!", used: false, bump: 0 },

        { x: 3710, y: 285, size: 34, kind: "brick", bump: 0 },
        { x: 3744, y: 285, size: 34, kind: "question", reward: "coins", label: "SALARY BENCHMARK!", used: false, bump: 0 },
        { x: 3778, y: 285, size: 34, kind: "brick", bump: 0 },
      ],
      springs: [
        { x: 1355, y: 345, w: 38, h: 20, power: -700, compress: 0 },
        { x: 3890, y: 375, w: 42, h: 20, power: -680, compress: 0 },
      ],
      signposts: [
        { x: 150,  y: 420, label: "RESUME",    style: "mint",  reached: false, achievement: null,                respawnX: 90,   respawnY: 360 },
        { x: 1110, y: 365, label: "INTRO",     style: "mint",  reached: false, achievement: "RECRUITER REPLIED", respawnX: 1080, respawnY: 310 },
        { x: 2740, y: 400, label: "INTERVIEW", style: "cream", reached: false, achievement: "FINAL ROUND",       respawnX: 2710, respawnY: 345 },
        { x: 4225, y: 345, label: "OFFER",     style: "gold",  reached: false, achievement: null,                respawnX: 4160, respawnY: 290 },
      ],
      flagpole: { x: 4385, topY: 165, baseY: 345, flagY: 174, triggered: false },
      coins: [
        ...coinArc(435, 540, 345, 58, 5),
        ...coinArc(900, 1020, 325, 62, 5),
        ...coinArc(1425, 1565, 310, 75, 5),
        ...coinArc(1885, 2145, 295, 45, 5),
        ...coinArc(2545, 2665, 330, 62, 5),
        ...coinArc(3025, 3150, 325, 62, 5),
        ...coinArc(3250, 3480, 200, 30, 5),
        ...coinArc(3465, 3580, 325, 58, 4),
        ...coinArc(3950, 4110, 275, 80, 6),
      ],
      enemies: [
        { type: "bot",   x: 710,  y: 358, w: 32, h: 32, vx: -62 * hardMult, minX: 560,  maxX: 880,  alive: true, squashed: 0, phase: 0.4 },
        { type: "ghost", x: 1478, y: 365, w: 30, h: 34, vx: 0,              minX: 1455, maxX: 1525, alive: true, squashed: 0, phase: 1.1 },
        { type: "bot",   x: 1710, y: 363, w: 32, h: 32, vx: -68 * hardMult, minX: 1580, maxX: 1820, alive: true, squashed: 0, phase: 2.0 },
        { type: "bot",   x: 2380, y: 348, w: 32, h: 32, vx: -74 * hardMult, minX: 2200, maxX: 2515, alive: true, squashed: 0, phase: 0.8 },
        { type: "ghost", x: 2585, y: 345, w: 30, h: 34, vx: 38 * hardMult,  minX: 2545, maxX: 2635, alive: true, squashed: 0, phase: 2.6 },
        { type: "bot",   x: 2910, y: 368, w: 32, h: 32, vx: -76 * hardMult, minX: 2770, maxX: 3000, alive: true, squashed: 0, phase: 1.7 },
        { type: "ghost", x: 3280, y: 308, w: 30, h: 34, vx: 58 * hardMult,  minX: 3175, maxX: 3425, alive: true, squashed: 0, phase: 3.1 },
        { type: "bot",   x: 3740, y: 363, w: 32, h: 32, vx: -82 * hardMult, minX: 3600, maxX: 3865, alive: true, squashed: 0, phase: 0.2 },
        { type: "ghost", x: 4005, y: 358, w: 30, h: 34, vx: 26 * hardMult,  minX: 3972, maxX: 4050, alive: true, squashed: 0, phase: 0.0 },
      ],
      boss: null,
      arenaLockX: null,
    };
  }

  // =========================================================================
  // WORLD 1-2: THE INTERVIEW GAUNTLET (Midnight Office Rooftops)
  // Introduces: Crumbling WAITLIST blocks, 5-YRS-EXP Lasers, Flying TAKE-HOMES
  // =========================================================================
  function buildWorld2(mode) {
    const hardMult = mode === "hard" ? 1.28 : 1.0;

    return {
      ...WORLDS[1],
      width: 4720,
      height: 540,
      platforms: [
        { x: 0,    y: 420, w: 420, h: 160, seed: 11 },
        // Crumbling WAITLIST bridge from x=480..850
        { x: 870,  y: 385, w: 430, h: 195, seed: 12 },
        { x: 1410, y: 360, w: 460, h: 220, seed: 13 }, // Laser gate + Case Study checkpoint
        // Crumbling + flying take-home gauntlet x=1940..2420
        { x: 2450, y: 390, w: 410, h: 190, seed: 14 }, // Panel Round checkpoint
        { x: 2980, y: 355, w: 460, h: 225, seed: 15 }, // Twin laser corridor!
        { x: 3560, y: 390, w: 340, h: 190, seed: 16 },
        { x: 4120, y: 335, w: 600, h: 245, seed: 17 }, // FINALIST rooftop
      ],
      movingPlatforms: [
        { x: 3945, y: 370, w: 105, h: 22, minX: 3915, maxX: 4010, vx: 55 * hardMult, vy: 0 },
      ],
      crumbles: [
        // Waitlist bridge #1
        { x: 500,  y: 405, w: 96, h: 22, state: "solid", timer: 0 },
        { x: 685,  y: 395, w: 96, h: 22, state: "solid", timer: 0 },
        // Waitlist stepping bridge #2
        { x: 1965, y: 370, w: 96, h: 22, state: "solid", timer: 0 },
        { x: 2145, y: 355, w: 96, h: 22, state: "solid", timer: 0 },
        { x: 2310, y: 375, w: 96, h: 22, state: "solid", timer: 0 },
      ],
      conveyors: [],
      lasers: [
        // Rhythmic "5 YRS EXP" & "UNPAID TRIAL" laser gates with generous safe OFF windows
        { x: 1085, y: 270, h: 115, period: 3.0, onDuration: 1.35, phase: 0.2, label: "5 YRS EXP", active: false, warning: false },
        { x: 1705, y: 245, h: 115, period: 2.9, onDuration: 1.3,  phase: 1.4, label: "WHITEBOARD", active: false, warning: false },
        { x: 3130, y: 240, h: 115, period: 3.1, onDuration: 1.35, phase: 0.0, label: "6 ROUNDS", active: false, warning: false },
        { x: 3310, y: 240, h: 115, period: 3.1, onDuration: 1.35, phase: 1.5, label: "LIVE CODE", active: false, warning: false },
      ],
      blocks: [
        { x: 240,  y: 310, size: 34, kind: "brick", bump: 0 },
        { x: 274,  y: 310, size: 34, kind: "question", reward: "shield", label: "STAR METHOD!", used: false, bump: 0 },
        { x: 308,  y: 310, size: 34, kind: "brick", bump: 0 },

        { x: 960,  y: 270, size: 34, kind: "question", reward: "coins", label: "GREAT QUESTION!", used: false, bump: 0 },
        { x: 1560, y: 248, size: 34, kind: "brick", bump: 0 },
        { x: 1594, y: 248, size: 34, kind: "question", reward: "heart", label: "ESPRESSO +1 ♥", used: false, bump: 0 },
        { x: 1628, y: 248, size: 34, kind: "brick", bump: 0 },

        { x: 2640, y: 278, size: 34, kind: "brick", bump: 0 },
        { x: 2674, y: 278, size: 34, kind: "question", reward: "star", label: "PORTFOLIO WOW!", used: false, bump: 0 },
        { x: 2708, y: 278, size: 34, kind: "brick", bump: 0 },

        { x: 3685, y: 278, size: 34, kind: "question", reward: "shield", label: "THANK-YOU NOTE!", used: false, bump: 0 },
      ],
      springs: [
        { x: 1805, y: 340, w: 38, h: 20, power: -660, compress: 0 },
        { x: 3835, y: 370, w: 42, h: 20, power: -680, compress: 0 },
      ],
      signposts: [
        { x: 135,  y: 420, label: "SCREENING",   style: "mint",  reached: false, achievement: null,                respawnX: 80,   respawnY: 360 },
        { x: 1475, y: 360, label: "CASE STUDY",  style: "mint",  reached: false, achievement: "PASSED THE SCREEN", respawnX: 1445, respawnY: 305 },
        { x: 2530, y: 390, label: "PANEL ROUND", style: "cream", reached: false, achievement: "SURVIVED PANEL",    respawnX: 2495, respawnY: 335 },
        { x: 4240, y: 335, label: "FINALIST",    style: "gold",  reached: false, achievement: null,                respawnX: 4170, respawnY: 280 },
      ],
      flagpole: { x: 4410, topY: 155, baseY: 335, flagY: 164, triggered: false },
      coins: [
        ...coinArc(480, 820, 345, 45, 5),
        ...coinArc(1290, 1410, 310, 62, 4),
        ...coinArc(1960, 2390, 295, 55, 6),
        ...coinArc(2860, 2980, 305, 60, 4),
        ...coinRow(3165, 290, 4, 34),
        ...coinArc(3440, 3560, 315, 55, 4),
        ...coinArc(3910, 4120, 265, 70, 5),
      ],
      enemies: [
        { type: "takehome", x: 640,  y: 295, baseY: 295, w: 30, h: 32, vx: -86 * hardMult, minX: 490,  maxX: 840,  alive: true, squashed: 0, phase: 0.3 },
        { type: "bot",      x: 1180, y: 353, w: 32, h: 32, vx: -72 * hardMult, minX: 1110, maxX: 1280, alive: true, squashed: 0, phase: 1.0, tag: "NO REPLY" },
        { type: "takehome", x: 2150, y: 258, baseY: 258, w: 30, h: 32, vx: -92 * hardMult, minX: 1960, maxX: 2400, alive: true, squashed: 0, phase: 1.8 },
        { type: "bot",      x: 2740, y: 358, w: 32, h: 32, vx: -78 * hardMult, minX: 2590, maxX: 2830, alive: true, squashed: 0, phase: 0.6, tag: "TRICK Q" },
        { type: "takehome", x: 3220, y: 235, baseY: 235, w: 30, h: 32, vx: 88 * hardMult,  minX: 3020, maxX: 3420, alive: true, squashed: 0, phase: 2.4 },
        { type: "ghost",    x: 3495, y: 335, w: 30, h: 34, vx: 32 * hardMult,  minX: 3455, maxX: 3535, alive: true, squashed: 0, phase: 0.9 },
        { type: "bot",      x: 3720, y: 358, w: 32, h: 32, vx: -82 * hardMult, minX: 3585, maxX: 3810, alive: true, squashed: 0, phase: 1.5, tag: "FREEZE" },
      ],
      boss: null,
      arenaLockX: null,
    };
  }

  // =========================================================================
  // WORLD 1-3: CORPORATE CLIMB (Sunset Athletic Sky Bridges)
  // Introduces: LINKEDIN FEED Conveyors, Promotion Elevators, Hopping SCOPE CREEP
  // =========================================================================
  function buildWorld3(mode) {
    const hardMult = mode === "hard" ? 1.28 : 1.0;

    return {
      ...WORLDS[2],
      width: 4780,
      height: 540,
      platforms: [
        { x: 0,    y: 425, w: 390, h: 155, seed: 21 },
        { x: 890,  y: 375, w: 320, h: 205, seed: 22 },
        { x: 1470, y: 335, w: 420, h: 245, seed: 23 }, // EXEC CHAT checkpoint
        { x: 2460, y: 380, w: 360, h: 200, seed: 24 }, // REFERENCES checkpoint
        { x: 3430, y: 365, w: 420, h: 215, seed: 25 },
        { x: 4160, y: 325, w: 620, h: 255, seed: 26 }, // VERBAL OFFER sky terrace
      ],
      movingPlatforms: [
        // Vertical Promotion Elevator #1
        { x: 1280, y: 330, w: 112, h: 22, minX: 1280, maxX: 1280, minY: 255, maxY: 395, vx: 0, vy: 82 * hardMult },
        // Horizontal Sky Shuttle
        { x: 2110, y: 320, w: 112, h: 22, minX: 2055, maxX: 2285, vx: 88 * hardMult, vy: 0 },
        // Vertical Promotion Elevator #2
        { x: 3945, y: 325, w: 116, h: 22, minX: 3945, maxX: 3945, minY: 265, maxY: 395, vx: 0, vy: -86 * hardMult },
      ],
      crumbles: [
        { x: 1935, y: 330, w: 92, h: 22, state: "solid", timer: 0 },
        { x: 2905, y: 360, w: 94, h: 22, state: "solid", timer: 0 },
        { x: 3285, y: 350, w: 94, h: 22, state: "solid", timer: 0 },
      ],
      conveyors: [
        // LINKEDIN FEED boost treadmill (helps you sprint-jump!)
        { x: 480,  y: 400, w: 310, h: 24, pushSpeed: 105 },
        // Doomscroll reverse treadmill (run against it!)
        { x: 3035, y: 355, w: 220, h: 24, pushSpeed: -88 * hardMult },
      ],
      lasers: [
        { x: 3630, y: 250, h: 115, period: 2.9, onDuration: 1.25, phase: 0.4, label: "BACKCHANNEL", active: false, warning: false },
      ],
      blocks: [
        { x: 220,  y: 315, size: 34, kind: "question", reward: "shield", label: "NETWORK SHIELD!", used: false, bump: 0 },
        { x: 600,  y: 288, size: 34, kind: "brick", bump: 0 },
        { x: 634,  y: 288, size: 34, kind: "question", reward: "coins", label: "VIRAL POST +5!", used: false, bump: 0 },
        { x: 668,  y: 288, size: 34, kind: "brick", bump: 0 },

        { x: 1650, y: 225, size: 34, kind: "question", reward: "heart", label: "MENTOR ADVICE ♥", used: false, bump: 0 },
        { x: 2610, y: 268, size: 34, kind: "brick", bump: 0 },
        { x: 2644, y: 268, size: 34, kind: "question", reward: "star", label: "EXEC SPONSOR!", used: false, bump: 0 },
        { x: 2678, y: 268, size: 34, kind: "brick", bump: 0 },
      ],
      springs: [
        { x: 1140, y: 355, w: 38, h: 20, power: -680, compress: 0 },
        { x: 3780, y: 345, w: 42, h: 20, power: -690, compress: 0 },
      ],
      signposts: [
        { x: 135,  y: 425, label: "NETWORKING",   style: "mint",  reached: false, achievement: null,              respawnX: 75,   respawnY: 365 },
        { x: 1545, y: 335, label: "EXEC CHAT",    style: "mint",  reached: false, achievement: "NETWORKING PRO",  respawnX: 1510, respawnY: 280 },
        { x: 2535, y: 380, label: "REFERENCES",   style: "cream", reached: false, achievement: "GLOWING REFS",    respawnX: 2500, respawnY: 325 },
        { x: 4275, y: 325, label: "VERBAL OFFER", style: "gold",  reached: false, achievement: null,              respawnX: 4200, respawnY: 270 },
      ],
      flagpole: { x: 4460, topY: 145, baseY: 325, flagY: 154, triggered: false },
      coins: [
        ...coinRow(520, 345, 5, 42),
        ...coinArc(790, 895, 330, 58, 4),
        ...coinRow(1290, 215, 3, 34),
        ...coinArc(1900, 2440, 260, 58, 6),
        ...coinArc(2820, 3400, 290, 62, 6),
        ...coinArc(3870, 4160, 240, 72, 5),
      ],
      enemies: [
        // Hopping SCOPE CREEP enemies!
        { type: "scope",    x: 990,  y: 343, groundY: 343, w: 32, h: 32, vx: -50 * hardMult, vy: 0, hopTimer: 0.7, minX: 910,  maxX: 1120, alive: true, squashed: 0, phase: 0.2 },
        { type: "scope",    x: 1730, y: 303, groundY: 303, w: 32, h: 32, vx: -58 * hardMult, vy: 0, hopTimer: 1.1, minX: 1600, maxX: 1860, alive: true, squashed: 0, phase: 1.4 },
        { type: "takehome", x: 2220, y: 228, baseY: 228,   w: 30, h: 32, vx: -95 * hardMult, minX: 2010, maxX: 2420, alive: true, squashed: 0, phase: 0.5 },
        { type: "scope",    x: 2700, y: 348, groundY: 348, w: 32, h: 32, vx: -62 * hardMult, vy: 0, hopTimer: 0.5, minX: 2590, maxX: 2800, alive: true, squashed: 0, phase: 2.0 },
        { type: "bot",      x: 3140, y: 323, w: 32, h: 32, vx: -60 * hardMult, minX: 3045, maxX: 3225, alive: true, squashed: 0, phase: 0.3, tag: "SYNERGY" },
        { type: "scope",    x: 3520, y: 333, groundY: 333, w: 32, h: 32, vx: 60 * hardMult,  vy: 0, hopTimer: 0.9, minX: 3455, maxX: 3610, alive: true, squashed: 0, phase: 2.7 },
        { type: "takehome", x: 3730, y: 245, baseY: 245,   w: 30, h: 32, vx: -88 * hardMult, minX: 3560, maxX: 3860, alive: true, squashed: 0, phase: 1.1 },
      ],
      boss: null,
      arenaLockX: null,
    };
  }

  // =========================================================================
  // WORLD 1-4: THE OFFER ROOM (Castle Gauntlet + SALARY NEGOTIATION BOSS!)
  // =========================================================================
  function buildWorld4(mode) {
    const hardMult = mode === "hard" ? 1.25 : 1.0;

    return {
      ...WORLDS[3],
      width: 3920,
      height: 540,
      platforms: [
        // Castle entrance bridge
        { x: 0,    y: 420, w: 420, h: 160, seed: 31 },
        { x: 545,  y: 395, w: 370, h: 185, seed: 32 },
        { x: 1295, y: 375, w: 420, h: 205, seed: 33 }, // NEGOTIATION checkpoint before boss!
        { x: 1835, y: 395, w: 380, h: 185, seed: 34 },
        // GRAND BOSS ARENA + VICTORY HALL (x=2320..3920)
        { x: 2320, y: 425, w: 1600, h: 155, seed: 35 },
      ],
      movingPlatforms: [
        { x: 1015, y: 385, w: 112, h: 22, minX: 965, maxX: 1145, vx: 80 * hardMult, vy: 0 },
      ],
      crumbles: [
        // Helper aerial platforms inside Boss Arena for easy head-stomp positioning!
        { x: 2480, y: 315, w: 110, h: 20, state: "solid", timer: 0 },
        { x: 2990, y: 315, w: 110, h: 20, state: "solid", timer: 0 },
      ],
      conveyors: [
        { x: 1920, y: 375, w: 210, h: 20, pushSpeed: 95 },
      ],
      lasers: [
        { x: 740,  y: 280, h: 115, period: 2.9, onDuration: 1.3, phase: 0.3, label: "LOW BAND", active: false, warning: false },
        { x: 1550, y: 260, h: 115, period: 2.8, onDuration: 1.25, phase: 1.2, label: "NO EQUITY", active: false, warning: false },
      ],
      blocks: [
        { x: 230,  y: 310, size: 34, kind: "question", reward: "shield", label: "MARKET DATA!", used: false, bump: 0 },
        { x: 1385, y: 265, size: 34, kind: "brick", bump: 0 },
        { x: 1419, y: 265, size: 34, kind: "question", reward: "heart", label: "CONFIDENCE +1 ♥", used: false, bump: 0 },
        { x: 1453, y: 265, size: 34, kind: "brick", bump: 0 },

        // Boss Arena center-high supply block!
        { x: 2775, y: 265, size: 34, kind: "question", reward: "shield", label: "TEAL COMP DATA!", used: false, bump: 0 },
      ],
      springs: [
        { x: 2150, y: 375, w: 40, h: 20, power: -640, compress: 0 },
        // Side arena launch pads to help stomp THE LOWBALL OFFER!
        { x: 2375, y: 405, w: 38, h: 20, power: -640, compress: 0 },
        { x: 3175, y: 405, w: 38, h: 20, power: -640, compress: 0 },
      ],
      signposts: [
        { x: 140,  y: 420, label: "COMP REVIEW",  style: "mint",  reached: false, achievement: null,              respawnX: 80,   respawnY: 360 },
        { x: 1365, y: 375, label: "NEGOTIATION",  style: "cream", reached: false, achievement: "AT THE TABLE",    respawnX: 1335, respawnY: 320 },
        { x: 3470, y: 425, label: "SIGNED OFFER", style: "gold",  reached: false, achievement: null,              respawnX: 3360, respawnY: 365 },
      ],
      flagpole: { x: 3645, topY: 235, baseY: 425, flagY: 244, triggered: false },
      coins: [
        ...coinArc(425, 540, 345, 58, 4),
        ...coinArc(940, 1275, 315, 55, 5),
        ...coinArc(1720, 1835, 330, 58, 4),
        ...coinRow(2670, 215, 6, 36),
        ...coinRow(3310, 345, 5, 34),
      ],
      enemies: [
        { type: "bot",      x: 640,  y: 363, w: 32, h: 32, vx: -72 * hardMult, minX: 560,  maxX: 715,  alive: true, squashed: 0, phase: 0.4, tag: "LOWBALL" },
        { type: "ghost",    x: 1210, y: 345, w: 30, h: 34, vx: 32 * hardMult,  minX: 1165, maxX: 1265, alive: true, squashed: 0, phase: 1.5 },
        { type: "scope",    x: 1640, y: 343, groundY: 343, w: 32, h: 32, vx: -58 * hardMult, vy: 0, hopTimer: 0.8, minX: 1580, maxX: 1695, alive: true, squashed: 0, phase: 0.9 },
        { type: "takehome", x: 1960, y: 280, baseY: 280,   w: 30, h: 32, vx: -86 * hardMult, minX: 1845, maxX: 2180, alive: true, squashed: 0, phase: 2.1 },
      ],
      // BOSS: THE LOWBALL OFFER (Arena spans x=2320..3240; defeating it unlocks x>3240 to SIGNED OFFER!)
      boss: {
        x: 2940,
        y: 353,
        w: 84,
        h: 72,
        vx: -105 * hardMult,
        vy: 0,
        facing: -1,
        hp: mode === "easy" ? 4 : 5,
        maxHp: mode === "easy" ? 4 : 5,
        onGround: true,
        active: false,
        defeated: false,
        hurtTimer: 0,
        state: "patrol", // "patrol" | "windup" | "jump"
        stateTimer: 1.4,
        throwTimer: 2.0,
        minX: 2430,
        maxX: 3130,
        triggerX: 2380,
        arenaLeft: 2320,
        arenaRight: 3240,
      },
      arenaLockX: 2320,
    };
  }

  function buildWorld(worldIndex = 0, mode = "easy") {
    if (worldIndex === 1) return buildWorld2(mode);
    if (worldIndex === 2) return buildWorld3(mode);
    if (worldIndex === 3) return buildWorld4(mode);
    return buildWorld1(mode);
  }

  return { WORLDS, buildWorld, buildWorld1 };
})();
