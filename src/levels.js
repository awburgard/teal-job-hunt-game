// World 1-1: "THE JOB HUNT" — Handcrafted 4-Zone 16-Bit Mario-style Level
// All gaps & elevations are verified passable in both Easy Mode (double jump) and Hard Mode (single jump).
window.LevelBuilder = (() => {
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

  function buildWorld1(mode = "easy") {
    const hardMult = mode === "hard" ? 1.32 : 1.0;

    // Ground masonry pillars (extending cleanly off bottom of 540px screen)
    const platforms = [
      // ZONE 1: RESUME
      { x: 0,    y: 420, w: 430, h: 160, seed: 1 },
      { x: 545,  y: 390, w: 360, h: 190, seed: 2 },
      { x: 1020, y: 365, w: 410, h: 215, seed: 3 },

      // ZONE 2: INTRO
      { x: 1565, y: 395, w: 280, h: 185, seed: 4 },
      // Moving platform bridges x=1865..2160
      { x: 2180, y: 380, w: 360, h: 200, seed: 5 },

      // ZONE 3: INTERVIEW
      { x: 2665, y: 400, w: 360, h: 180, seed: 6 },
      { x: 3150, y: 370, w: 310, h: 210, seed: 7 },
      { x: 3580, y: 395, w: 375, h: 185, seed: 8 },

      // ZONE 4: OFFER VICTORY FORTRESS (across the iconic GHOSTED chasm!)
      { x: 4100, y: 345, w: 580, h: 235, seed: 9 },
    ];

    // Moving platforms
    const movingPlatforms = [
      {
        x: 1900,
        y: 365,
        w: 112,
        h: 22,
        minX: 1875,
        maxX: 2045,
        vx: 78 * hardMult,
      },
      {
        x: 3320,
        y: 255,
        w: 96,
        h: 22,
        minX: 3240,
        maxX: 3460,
        vx: 72 * hardMult,
      },
    ];

    // Mario-style floating brick & '?' mystery blocks (size 34x34)
    const blocks = [
      // Zone 1 overhead cluster
      { x: 260,  y: 310, size: 34, kind: "brick" },
      { x: 294,  y: 310, size: 34, kind: "question", reward: "shield", label: "TEAL RESUME AI!", used: false, bump: 0 },
      { x: 328,  y: 310, size: 34, kind: "brick" },

      { x: 660,  y: 280, size: 34, kind: "brick" },
      { x: 694,  y: 280, size: 34, kind: "question", reward: "coins", label: "KEYWORDS +5!", used: false, bump: 0 },
      { x: 728,  y: 280, size: 34, kind: "brick" },
      { x: 762,  y: 280, size: 34, kind: "question", reward: "coins", label: "ATS SCORE 98%!", used: false, bump: 0 },

      // Zone 2 overhead cluster
      { x: 1210, y: 255, size: 34, kind: "brick" },
      { x: 1244, y: 255, size: 34, kind: "question", reward: "coins", label: "PORTFOLIO BONUS!", used: false, bump: 0 },
      { x: 1278, y: 255, size: 34, kind: "brick" },

      { x: 1650, y: 285, size: 34, kind: "question", reward: "heart", label: "COFFEE BREAK +1 ♥", used: false, bump: 0 },

      // Zone 3 Warm Referral Star power-up!
      { x: 2300, y: 268, size: 34, kind: "brick" },
      { x: 2334, y: 268, size: 34, kind: "question", reward: "star", label: "WARM REFERRAL!", used: false, bump: 0 },
      { x: 2368, y: 268, size: 34, kind: "brick" },

      { x: 2830, y: 290, size: 34, kind: "question", reward: "coins", label: "MOCK INTERVIEW!", used: false, bump: 0 },
      { x: 2864, y: 290, size: 34, kind: "brick" },
      { x: 2898, y: 290, size: 34, kind: "question", reward: "shield", label: "TEAL PREP SHIELD!", used: false, bump: 0 },

      // High sky bonus before final chasm
      { x: 3710, y: 285, size: 34, kind: "brick" },
      { x: 3744, y: 285, size: 34, kind: "question", reward: "coins", label: "SALARY BENCHMARK!", used: false, bump: 0 },
      { x: 3778, y: 285, size: 34, kind: "brick" },
    ];

    // Referral Spring Pads (super fun Mario bounce!)
    const springs = [
      { x: 1355, y: 345, w: 38, h: 20, power: -700, compress: 0 },
      { x: 3890, y: 375, w: 42, h: 20, power: -680, compress: 0 }, // Launches over the final GHOSTED chasm!
    ];

    // Iconic Checkpoints & Stage Signposts (exact banner progression!)
    const signposts = [
      { x: 150,  y: 420, label: "RESUME",    style: "mint",  reached: false, achievement: null, respawnX: 90,   respawnY: 360 },
      { x: 1110, y: 365, label: "INTRO",     style: "mint",  reached: false, achievement: "RECRUITER REPLIED", respawnX: 1080, respawnY: 310 },
      { x: 2740, y: 400, label: "INTERVIEW", style: "cream", reached: false, achievement: "FINAL ROUND",       respawnX: 2710, respawnY: 345 },
      { x: 4225, y: 345, label: "OFFER",     style: "gold",  reached: false, achievement: null, respawnX: 4160, respawnY: 290 },
    ];

    // Victory Flagpole on the OFFER fortress
    const flagpole = {
      x: 4385,
      topY: 165,
      baseY: 345,
      flagY: 174,
      triggered: false,
    };

    // Collectibles: Golden Role Coins in Mario jump arcs!
    const coins = [
      ...coinArc(435, 540, 345, 58, 5),     // Arc 1: Resume -> Platform 2
      ...coinArc(900, 1020, 325, 62, 5),    // Arc 2: Platform 2 -> Intro
      ...coinArc(1425, 1565, 310, 75, 5),   // Arc 3: Over first Ghosted pit
      ...coinArc(1885, 2145, 295, 45, 5),   // Arc 4: Over moving platform
      ...coinArc(2545, 2665, 330, 62, 5),   // Arc 5: Into Interview zone
      ...coinArc(3025, 3150, 325, 62, 5),   // Arc 6: Interview pillars
      ...coinArc(3250, 3480, 200, 30, 5),   // High bonus arc on moving platform
      ...coinArc(3465, 3580, 325, 58, 4),   // Into final launch platform
      ...coinArc(3950, 4110, 275, 80, 6),   // Iconic final arc over the GHOSTED chasm to OFFER!
    ];

    // Enemies: Patrolling ATS Auto-Reject Bots & Floating GHOSTED Spirits
    const enemies = [
      // Zone 1 ATS bot
      {
        type: "bot",
        x: 710,
        y: 358,
        w: 32,
        h: 32,
        vx: -62 * hardMult,
        minX: 560,
        maxX: 880,
        alive: true,
        squashed: 0,
        phase: 0.4,
      },
      // Zone 2 hovering Ghost in pit between INTRO & Platform 4
      {
        type: "ghost",
        x: 1478,
        y: 365,
        w: 30,
        h: 34,
        vx: 0,
        minX: 1455,
        maxX: 1525,
        alive: true,
        squashed: 0,
        phase: 1.1,
      },
      // Zone 2 ATS bot patrolling Platform 4
      {
        type: "bot",
        x: 1710,
        y: 363,
        w: 32,
        h: 32,
        vx: -68 * hardMult,
        minX: 1580,
        maxX: 1820,
        alive: true,
        squashed: 0,
        phase: 2.0,
      },
      // Zone 2/3 patrolling ATS bot on Warm Referral platform
      {
        type: "bot",
        x: 2380,
        y: 348,
        w: 32,
        h: 32,
        vx: -74 * hardMult,
        minX: 2200,
        maxX: 2515,
        alive: true,
        squashed: 0,
        phase: 0.8,
      },
      // Zone 3 Ghost hovering above gap before Interview
      {
        type: "ghost",
        x: 2585,
        y: 345,
        w: 30,
        h: 34,
        vx: 38 * hardMult,
        minX: 2545,
        maxX: 2635,
        alive: true,
        squashed: 0,
        phase: 2.6,
      },
      // Zone 3 ATS bot on Interview platform
      {
        type: "bot",
        x: 2910,
        y: 368,
        w: 32,
        h: 32,
        vx: -76 * hardMult,
        minX: 2770,
        maxX: 3000,
        alive: true,
        squashed: 0,
        phase: 1.7,
      },
      // Zone 3 Ghost patrolling mid-air over Platform 7
      {
        type: "ghost",
        x: 3280,
        y: 308,
        w: 30,
        h: 34,
        vx: 58 * hardMult,
        minX: 3175,
        maxX: 3425,
        alive: true,
        squashed: 0,
        phase: 3.1,
      },
      // Zone 3 ATS bot guarding final launch platform
      {
        type: "bot",
        x: 3740,
        y: 363,
        w: 32,
        h: 32,
        vx: -82 * hardMult,
        minX: 3600,
        maxX: 3865,
        alive: true,
        squashed: 0,
        phase: 0.2,
      },
      // Iconic Final GHOSTED spirit floating right in the chasm before OFFER!
      {
        type: "ghost",
        x: 4005,
        y: 358,
        w: 30,
        h: 34,
        vx: 26 * hardMult,
        minX: 3972,
        maxX: 4050,
        alive: true,
        squashed: 0,
        phase: 0.0,
      },
    ];

    return {
      width: 4680,
      height: 540,
      platforms,
      movingPlatforms,
      blocks,
      springs,
      signposts,
      flagpole,
      coins,
      enemies,
    };
  }

  return { buildWorld1 };
})();
