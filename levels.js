/* THE GOLDEN MOVE: tutorial + 15 levels. par = proven minimum moves, target = expected seconds (30 + 8 x par). */
const LEVELS = [
 {
  "id": 0,
  "title": "Tutorial",
  "isDemo": true,
  "player": {
   "id": "player",
   "name": "Boy",
   "x": 0,
   "y": 2,
   "width": 2,
   "height": 1,
   "direction": "horizontal"
  },
  "exit": {
   "x": 5,
   "y": 2
  },
  "pieces": [
   {
    "id": "chair1",
    "name": "Single Chair",
    "type": "chair",
    "x": 2,
    "y": 2,
    "width": 1,
    "height": 1,
    "direction": "4way"
   }
  ],
  "par": 2,
  "tip": "Tutorial: drag the purple chair up or down, then drag the boy right to the EXIT \u279c",
  "target": 46
 },
 {
  "id": 1,
  "title": "Welcome Counter",
  "par": 3,
  "player": {
   "id": "player",
   "name": "Boy",
   "x": 0,
   "y": 2,
   "width": 2,
   "height": 1,
   "direction": "horizontal"
  },
  "exit": {
   "x": 5,
   "y": 2
  },
  "pieces": [
   {
    "id": "p1",
    "type": "counter-silver",
    "x": 0,
    "y": 3,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p2",
    "type": "chair",
    "x": 4,
    "y": 2,
    "width": 1,
    "height": 1,
    "direction": "4way"
   },
   {
    "id": "p3",
    "type": "sofa",
    "x": 4,
    "y": 5,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p4",
    "type": "chair",
    "x": 5,
    "y": 2,
    "width": 1,
    "height": 1,
    "direction": "4way"
   }
  ],
  "tip": "Drag the counters out of the boy's row, then drag the boy to the green EXIT. Purple chairs move in all four directions.",
  "target": 54
 },
 {
  "id": 2,
  "title": "Gold Lane",
  "par": 4,
  "player": {
   "id": "player",
   "name": "Boy",
   "x": 0,
   "y": 2,
   "width": 2,
   "height": 1,
   "direction": "horizontal"
  },
  "exit": {
   "x": 5,
   "y": 2
  },
  "pieces": [
   {
    "id": "p1",
    "type": "counter-gold",
    "x": 2,
    "y": 5,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p2",
    "type": "counter-silver",
    "x": 2,
    "y": 3,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p3",
    "type": "sofa-long",
    "x": 2,
    "y": 0,
    "width": 1,
    "height": 3,
    "direction": "vertical"
   },
   {
    "id": "p4",
    "type": "counter-platinum",
    "x": 4,
    "y": 3,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p5",
    "type": "counter-diamond",
    "x": 3,
    "y": 0,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   }
  ],
  "target": 62
 },
 {
  "id": 3,
  "title": "Kolusu Corner",
  "par": 6,
  "player": {
   "id": "player",
   "name": "Boy",
   "x": 0,
   "y": 2,
   "width": 2,
   "height": 1,
   "direction": "horizontal"
  },
  "exit": {
   "x": 5,
   "y": 2
  },
  "pieces": [
   {
    "id": "p1",
    "type": "counter-diamond",
    "x": 4,
    "y": 3,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p2",
    "type": "counter-silver",
    "x": 4,
    "y": 4,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p3",
    "type": "sofa",
    "x": 1,
    "y": 0,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p4",
    "type": "sofa-long",
    "x": 3,
    "y": 0,
    "width": 3,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p5",
    "type": "counter-platinum",
    "x": 5,
    "y": 1,
    "width": 1,
    "height": 2,
    "direction": "vertical"
   },
   {
    "id": "p6",
    "type": "counter-gold",
    "x": 2,
    "y": 2,
    "width": 1,
    "height": 2,
    "direction": "vertical"
   },
   {
    "id": "p7",
    "type": "chair",
    "x": 3,
    "y": 2,
    "width": 1,
    "height": 1,
    "direction": "4way"
   }
  ],
  "target": 78
 },
 {
  "id": 4,
  "title": "Platinum Path",
  "par": 7,
  "player": {
   "id": "player",
   "name": "Boy",
   "x": 0,
   "y": 2,
   "width": 2,
   "height": 1,
   "direction": "horizontal"
  },
  "exit": {
   "x": 5,
   "y": 2
  },
  "pieces": [
   {
    "id": "p1",
    "type": "counter-gold",
    "x": 2,
    "y": 2,
    "width": 1,
    "height": 2,
    "direction": "vertical"
   },
   {
    "id": "p2",
    "type": "counter-gold",
    "x": 5,
    "y": 0,
    "width": 1,
    "height": 3,
    "direction": "vertical"
   },
   {
    "id": "p3",
    "type": "sofa",
    "x": 4,
    "y": 4,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p4",
    "type": "counter-diamond",
    "x": 4,
    "y": 5,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p5",
    "type": "counter-silver",
    "x": 4,
    "y": 3,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p6",
    "type": "counter-platinum",
    "x": 4,
    "y": 1,
    "width": 1,
    "height": 2,
    "direction": "vertical"
   }
  ],
  "target": 86
 },
 {
  "id": 5,
  "title": "Necklace Row",
  "par": 9,
  "player": {
   "id": "player",
   "name": "Boy",
   "x": 0,
   "y": 2,
   "width": 2,
   "height": 1,
   "direction": "horizontal"
  },
  "exit": {
   "x": 5,
   "y": 2
  },
  "pieces": [
   {
    "id": "p1",
    "type": "chair",
    "x": 3,
    "y": 2,
    "width": 1,
    "height": 1,
    "direction": "4way"
   },
   {
    "id": "p2",
    "type": "counter-diamond",
    "x": 3,
    "y": 3,
    "width": 1,
    "height": 2,
    "direction": "vertical"
   },
   {
    "id": "p3",
    "type": "sofa-long",
    "x": 4,
    "y": 0,
    "width": 1,
    "height": 3,
    "direction": "vertical"
   },
   {
    "id": "p4",
    "type": "counter-silver",
    "x": 5,
    "y": 2,
    "width": 1,
    "height": 2,
    "direction": "vertical"
   },
   {
    "id": "p5",
    "type": "counter-platinum",
    "x": 3,
    "y": 5,
    "width": 3,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p6",
    "type": "counter-platinum",
    "x": 1,
    "y": 4,
    "width": 1,
    "height": 2,
    "direction": "vertical"
   },
   {
    "id": "p7",
    "type": "counter-gold",
    "x": 4,
    "y": 4,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   }
  ],
  "target": 102
 },
 {
  "id": 6,
  "title": "Silver Street",
  "par": 10,
  "player": {
   "id": "player",
   "name": "Boy",
   "x": 0,
   "y": 2,
   "width": 2,
   "height": 1,
   "direction": "horizontal"
  },
  "exit": {
   "x": 5,
   "y": 2
  },
  "pieces": [
   {
    "id": "p1",
    "type": "sofa-long",
    "x": 3,
    "y": 2,
    "width": 1,
    "height": 3,
    "direction": "vertical"
   },
   {
    "id": "p2",
    "type": "sofa",
    "x": 4,
    "y": 3,
    "width": 1,
    "height": 2,
    "direction": "vertical"
   },
   {
    "id": "p3",
    "type": "counter-silver",
    "x": 1,
    "y": 4,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p4",
    "type": "counter-gold",
    "x": 0,
    "y": 4,
    "width": 1,
    "height": 2,
    "direction": "vertical"
   },
   {
    "id": "p5",
    "type": "counter-platinum",
    "x": 2,
    "y": 1,
    "width": 1,
    "height": 3,
    "direction": "vertical"
   },
   {
    "id": "p6",
    "type": "counter-diamond",
    "x": 3,
    "y": 1,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p7",
    "type": "counter-platinum",
    "x": 3,
    "y": 5,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   }
  ],
  "target": 110
 },
 {
  "id": 7,
  "title": "Bridal Section",
  "par": 12,
  "player": {
   "id": "player",
   "name": "Boy",
   "x": 0,
   "y": 2,
   "width": 2,
   "height": 1,
   "direction": "horizontal"
  },
  "exit": {
   "x": 5,
   "y": 2
  },
  "pieces": [
   {
    "id": "p1",
    "type": "chair",
    "x": 5,
    "y": 5,
    "width": 1,
    "height": 1,
    "direction": "4way"
   },
   {
    "id": "p2",
    "type": "counter-gold",
    "x": 2,
    "y": 2,
    "width": 1,
    "height": 3,
    "direction": "vertical"
   },
   {
    "id": "p3",
    "type": "counter-platinum",
    "x": 2,
    "y": 5,
    "width": 3,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p4",
    "type": "sofa",
    "x": 0,
    "y": 4,
    "width": 1,
    "height": 2,
    "direction": "vertical"
   },
   {
    "id": "p5",
    "type": "counter-gold",
    "x": 4,
    "y": 2,
    "width": 1,
    "height": 2,
    "direction": "vertical"
   },
   {
    "id": "p6",
    "type": "counter-silver",
    "x": 4,
    "y": 1,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p7",
    "type": "counter-silver",
    "x": 5,
    "y": 2,
    "width": 1,
    "height": 3,
    "direction": "vertical"
   }
  ],
  "target": 126
 },
 {
  "id": 8,
  "title": "Pillar Hall",
  "par": 14,
  "player": {
   "id": "player",
   "name": "Boy",
   "x": 1,
   "y": 2,
   "width": 2,
   "height": 1,
   "direction": "horizontal"
  },
  "exit": {
   "x": 5,
   "y": 2
  },
  "pieces": [
   {
    "id": "p1",
    "type": "counter-gold",
    "x": 3,
    "y": 0,
    "width": 3,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p2",
    "type": "counter-platinum",
    "x": 5,
    "y": 1,
    "width": 1,
    "height": 3,
    "direction": "vertical"
   },
   {
    "id": "p3",
    "type": "sofa",
    "x": 1,
    "y": 0,
    "width": 1,
    "height": 2,
    "direction": "vertical"
   },
   {
    "id": "p4",
    "type": "counter-silver",
    "x": 4,
    "y": 2,
    "width": 1,
    "height": 2,
    "direction": "vertical"
   },
   {
    "id": "p5",
    "type": "counter-platinum",
    "x": 4,
    "y": 4,
    "width": 1,
    "height": 2,
    "direction": "vertical"
   },
   {
    "id": "p6",
    "type": "counter-diamond",
    "x": 2,
    "y": 0,
    "width": 1,
    "height": 2,
    "direction": "vertical"
   },
   {
    "id": "p7",
    "type": "counter-silver",
    "x": 0,
    "y": 2,
    "width": 1,
    "height": 3,
    "direction": "vertical"
   },
   {
    "id": "p8",
    "type": "counter-gold",
    "x": 2,
    "y": 5,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p9",
    "type": "sofa",
    "x": 3,
    "y": 2,
    "width": 1,
    "height": 2,
    "direction": "vertical"
   },
   {
    "id": "p10",
    "type": "pillar",
    "x": 0,
    "y": 0,
    "width": 1,
    "height": 1,
    "direction": "fixed"
   },
   {
    "id": "p11",
    "type": "counter-silver",
    "x": 0,
    "y": 5,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   }
  ],
  "tip": "New! Gold-rimmed marble pillars are FIXED \u2014 they never move. Plan around them.",
  "target": 142
 },
 {
  "id": 9,
  "title": "Diamond Desk",
  "par": 15,
  "player": {
   "id": "player",
   "name": "Boy",
   "x": 0,
   "y": 2,
   "width": 2,
   "height": 1,
   "direction": "horizontal"
  },
  "exit": {
   "x": 5,
   "y": 2
  },
  "pieces": [
   {
    "id": "p1",
    "type": "sofa-long",
    "x": 5,
    "y": 1,
    "width": 1,
    "height": 3,
    "direction": "vertical"
   },
   {
    "id": "p2",
    "type": "counter-silver",
    "x": 2,
    "y": 5,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p3",
    "type": "counter-gold",
    "x": 1,
    "y": 4,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p4",
    "type": "counter-silver",
    "x": 2,
    "y": 1,
    "width": 1,
    "height": 3,
    "direction": "vertical"
   },
   {
    "id": "p5",
    "type": "counter-platinum",
    "x": 0,
    "y": 4,
    "width": 1,
    "height": 2,
    "direction": "vertical"
   },
   {
    "id": "p6",
    "type": "counter-gold",
    "x": 4,
    "y": 2,
    "width": 1,
    "height": 3,
    "direction": "vertical"
   },
   {
    "id": "p7",
    "type": "sofa",
    "x": 0,
    "y": 0,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   }
  ],
  "target": 150
 },
 {
  "id": 10,
  "title": "Festival Rush",
  "par": 17,
  "player": {
   "id": "player",
   "name": "Boy",
   "x": 0,
   "y": 2,
   "width": 2,
   "height": 1,
   "direction": "horizontal"
  },
  "exit": {
   "x": 5,
   "y": 2
  },
  "pieces": [
   {
    "id": "p1",
    "type": "counter-diamond",
    "x": 3,
    "y": 0,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p2",
    "type": "pillar",
    "x": 4,
    "y": 3,
    "width": 1,
    "height": 1,
    "direction": "fixed"
   },
   {
    "id": "p3",
    "type": "counter-silver",
    "x": 0,
    "y": 3,
    "width": 3,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p4",
    "type": "counter-silver",
    "x": 4,
    "y": 1,
    "width": 1,
    "height": 2,
    "direction": "vertical"
   },
   {
    "id": "p5",
    "type": "counter-platinum",
    "x": 0,
    "y": 4,
    "width": 3,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p6",
    "type": "counter-gold",
    "x": 3,
    "y": 5,
    "width": 3,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p7",
    "type": "counter-platinum",
    "x": 1,
    "y": 0,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p8",
    "type": "sofa-long",
    "x": 5,
    "y": 0,
    "width": 1,
    "height": 3,
    "direction": "vertical"
   },
   {
    "id": "p9",
    "type": "counter-silver",
    "x": 3,
    "y": 1,
    "width": 1,
    "height": 3,
    "direction": "vertical"
   },
   {
    "id": "p10",
    "type": "chair",
    "x": 2,
    "y": 5,
    "width": 1,
    "height": 1,
    "direction": "4way"
   }
  ],
  "target": 166
 },
 {
  "id": 11,
  "title": "Akshaya Tritiya",
  "par": 19,
  "player": {
   "id": "player",
   "name": "Boy",
   "x": 0,
   "y": 2,
   "width": 2,
   "height": 1,
   "direction": "horizontal"
  },
  "exit": {
   "x": 5,
   "y": 2
  },
  "pieces": [
   {
    "id": "p1",
    "type": "counter-diamond",
    "x": 3,
    "y": 2,
    "width": 1,
    "height": 2,
    "direction": "vertical"
   },
   {
    "id": "p2",
    "type": "sofa",
    "x": 4,
    "y": 0,
    "width": 1,
    "height": 2,
    "direction": "vertical"
   },
   {
    "id": "p3",
    "type": "counter-platinum",
    "x": 2,
    "y": 0,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p4",
    "type": "counter-gold",
    "x": 5,
    "y": 0,
    "width": 1,
    "height": 3,
    "direction": "vertical"
   },
   {
    "id": "p5",
    "type": "counter-gold",
    "x": 4,
    "y": 5,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p6",
    "type": "counter-silver",
    "x": 1,
    "y": 0,
    "width": 1,
    "height": 2,
    "direction": "vertical"
   },
   {
    "id": "p7",
    "type": "counter-diamond",
    "x": 2,
    "y": 1,
    "width": 1,
    "height": 2,
    "direction": "vertical"
   },
   {
    "id": "p8",
    "type": "sofa",
    "x": 4,
    "y": 2,
    "width": 1,
    "height": 2,
    "direction": "vertical"
   },
   {
    "id": "p9",
    "type": "counter-platinum",
    "x": 3,
    "y": 4,
    "width": 1,
    "height": 2,
    "direction": "vertical"
   },
   {
    "id": "p10",
    "type": "chair",
    "x": 5,
    "y": 4,
    "width": 1,
    "height": 1,
    "direction": "4way"
   }
  ],
  "target": 182
 },
 {
  "id": 12,
  "title": "Vault Corridor",
  "par": 22,
  "player": {
   "id": "player",
   "name": "Boy",
   "x": 0,
   "y": 2,
   "width": 2,
   "height": 1,
   "direction": "horizontal"
  },
  "exit": {
   "x": 5,
   "y": 2
  },
  "pieces": [
   {
    "id": "p1",
    "type": "counter-gold",
    "x": 2,
    "y": 1,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p2",
    "type": "counter-silver",
    "x": 3,
    "y": 0,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p3",
    "type": "counter-gold",
    "x": 0,
    "y": 4,
    "width": 3,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p4",
    "type": "counter-platinum",
    "x": 3,
    "y": 3,
    "width": 1,
    "height": 2,
    "direction": "vertical"
   },
   {
    "id": "p5",
    "type": "counter-silver",
    "x": 5,
    "y": 2,
    "width": 1,
    "height": 3,
    "direction": "vertical"
   },
   {
    "id": "p6",
    "type": "counter-diamond",
    "x": 4,
    "y": 1,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p7",
    "type": "sofa",
    "x": 0,
    "y": 0,
    "width": 1,
    "height": 2,
    "direction": "vertical"
   },
   {
    "id": "p8",
    "type": "chair",
    "x": 1,
    "y": 1,
    "width": 1,
    "height": 1,
    "direction": "4way"
   },
   {
    "id": "p9",
    "type": "counter-gold",
    "x": 2,
    "y": 2,
    "width": 1,
    "height": 2,
    "direction": "vertical"
   },
   {
    "id": "p10",
    "type": "counter-silver",
    "x": 1,
    "y": 0,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   }
  ],
  "target": 206
 },
 {
  "id": 13,
  "title": "Grand Showroom",
  "par": 24,
  "player": {
   "id": "player",
   "name": "Boy",
   "x": 0,
   "y": 2,
   "width": 2,
   "height": 1,
   "direction": "horizontal"
  },
  "exit": {
   "x": 5,
   "y": 2
  },
  "pieces": [
   {
    "id": "p1",
    "type": "counter-diamond",
    "x": 4,
    "y": 0,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p2",
    "type": "counter-gold",
    "x": 2,
    "y": 0,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p3",
    "type": "counter-silver",
    "x": 5,
    "y": 1,
    "width": 1,
    "height": 3,
    "direction": "vertical"
   },
   {
    "id": "p4",
    "type": "sofa",
    "x": 4,
    "y": 4,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p5",
    "type": "counter-platinum",
    "x": 1,
    "y": 0,
    "width": 1,
    "height": 2,
    "direction": "vertical"
   },
   {
    "id": "p6",
    "type": "counter-silver",
    "x": 1,
    "y": 5,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p7",
    "type": "counter-diamond",
    "x": 0,
    "y": 3,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p8",
    "type": "counter-gold",
    "x": 3,
    "y": 3,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p9",
    "type": "sofa",
    "x": 3,
    "y": 4,
    "width": 1,
    "height": 2,
    "direction": "vertical"
   },
   {
    "id": "p10",
    "type": "chair",
    "x": 4,
    "y": 5,
    "width": 1,
    "height": 1,
    "direction": "4way"
   }
  ],
  "target": 222
 },
 {
  "id": 14,
  "title": "Royal Treasury",
  "par": 28,
  "player": {
   "id": "player",
   "name": "Boy",
   "x": 0,
   "y": 2,
   "width": 2,
   "height": 1,
   "direction": "horizontal"
  },
  "exit": {
   "x": 5,
   "y": 2
  },
  "pieces": [
   {
    "id": "p1",
    "type": "counter-platinum",
    "x": 5,
    "y": 1,
    "width": 1,
    "height": 2,
    "direction": "vertical"
   },
   {
    "id": "p2",
    "type": "counter-gold",
    "x": 4,
    "y": 1,
    "width": 1,
    "height": 2,
    "direction": "vertical"
   },
   {
    "id": "p3",
    "type": "counter-silver",
    "x": 4,
    "y": 3,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p4",
    "type": "counter-diamond",
    "x": 1,
    "y": 3,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p5",
    "type": "counter-gold",
    "x": 3,
    "y": 4,
    "width": 3,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p6",
    "type": "counter-platinum",
    "x": 3,
    "y": 0,
    "width": 3,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p7",
    "type": "sofa",
    "x": 2,
    "y": 4,
    "width": 1,
    "height": 2,
    "direction": "vertical"
   },
   {
    "id": "p8",
    "type": "sofa-long",
    "x": 3,
    "y": 1,
    "width": 1,
    "height": 3,
    "direction": "vertical"
   },
   {
    "id": "p9",
    "type": "counter-platinum",
    "x": 0,
    "y": 5,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p10",
    "type": "counter-gold",
    "x": 0,
    "y": 3,
    "width": 1,
    "height": 2,
    "direction": "vertical"
   }
  ],
  "target": 254
 },
 {
  "id": 15,
  "title": "The Golden Maze",
  "par": 35,
  "player": {
   "id": "player",
   "name": "Boy",
   "x": 0,
   "y": 2,
   "width": 2,
   "height": 1,
   "direction": "horizontal"
  },
  "exit": {
   "x": 5,
   "y": 2
  },
  "pieces": [
   {
    "id": "p1",
    "type": "counter-gold",
    "x": 5,
    "y": 2,
    "width": 1,
    "height": 3,
    "direction": "vertical"
   },
   {
    "id": "p2",
    "type": "counter-platinum",
    "x": 2,
    "y": 0,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p3",
    "type": "counter-gold",
    "x": 4,
    "y": 0,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p4",
    "type": "counter-silver",
    "x": 3,
    "y": 4,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p5",
    "type": "sofa",
    "x": 2,
    "y": 4,
    "width": 1,
    "height": 2,
    "direction": "vertical"
   },
   {
    "id": "p6",
    "type": "counter-diamond",
    "x": 0,
    "y": 3,
    "width": 1,
    "height": 2,
    "direction": "vertical"
   },
   {
    "id": "p7",
    "type": "counter-platinum",
    "x": 3,
    "y": 1,
    "width": 1,
    "height": 2,
    "direction": "vertical"
   },
   {
    "id": "p8",
    "type": "counter-gold",
    "x": 1,
    "y": 0,
    "width": 1,
    "height": 2,
    "direction": "vertical"
   },
   {
    "id": "p9",
    "type": "sofa-long",
    "x": 1,
    "y": 3,
    "width": 3,
    "height": 1,
    "direction": "horizontal"
   },
   {
    "id": "p10",
    "type": "counter-silver",
    "x": 4,
    "y": 1,
    "width": 1,
    "height": 2,
    "direction": "vertical"
   },
   {
    "id": "p11",
    "type": "sofa",
    "x": 0,
    "y": 5,
    "width": 2,
    "height": 1,
    "direction": "horizontal"
   }
  ],
  "target": 310
 }
];
