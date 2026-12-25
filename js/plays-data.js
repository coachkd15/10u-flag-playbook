/* The team's plays, drawn from Coach KD's play cards (7-on-7: X, H, C, Y, Z, F, QB).

   Coordinates are yards. x runs 0 (left sideline) to 30 (right sideline), and the ball is at 15.
   y is measured from the line of scrimmage: positive is downfield, negative is backfield.

   scramble is left empty: the app works those paths out from the scramble rules.

   Each play has a base version plus "versions", one per backfield tag. A version holds only
   the players that change. */
(function (FP) {
  'use strict';

  function pts(list) { return (list || []).map(function (q) { return { x: q[0], y: q[1] }; }); }
  /* extra: delay (seconds), white (line color), sit (flat end, no arrow), zig (index of the hesitation segment) */
  function p(id, x, y, routeName, route, extra) {
    return Object.assign({
      id: id, x: x, y: y, routeName: routeName, delay: 0, white: false, sit: false, zig: -1,
      route: pts(route), scramble: []
    }, extra);
  }
  function c(watch, cues, mistakes) { return { watch: watch, cues: cues, mistakes: mistakes }; }

  /* ---------- backfield tags ---------- */
  FP.TAG_HELP = [
    ['1 / 2', '1 = F starts left. 2 = F starts right.'],
    ['Fake', 'F crosses behind the QB. QB fakes the handoff, then slides away from F to pass.'],
    ['Give', 'F crosses behind the QB, takes the handoff and carries it across. F is now the main QB.'],
    ['Jet', 'F goes in motion before the snap. QB gives behind. F is now the main QB.'],
    ['Flash', 'F goes in motion before the snap. QB fakes behind.'],
    ['After every tag', 'QB slides away from F.'],
    ['After a Give or Jet', 'F can run, throw, or throw it back to QB. The throw back starts the scramble rules.']
  ];

  /* F always crosses behind the QB to the other side. */
  function tagPlayers(side, action) {
    function m(list) { return side === 1 ? list : list.map(function (q) { return [30 - q[0], q[1]]; }); }
    var run = action === 'give' || action === 'jet';
    var start = m([[8, -4.5]])[0];
    var f = p('F', start[0], start[1], (run ? 'Carry, ' : 'Fake, ') + (side === 1 ? 'left to right' : 'right to left'),
      m(run ? [[11, -5.6], [15, -6], [19, -5.6], [23.5, -4], [26.6, -1], [27.6, 4]] : [[11, -5.6], [15, -6], [19, -5.7], [22.6, -5]]));
    /* After every exchange, QB slides to the side F came from, away from F.
       On Jet and Flash the exchange comes sooner after the snap. */
    var early = action === 'jet' || action === 'flash';
    var qb = p('QB', 15, -4.5, (run ? 'Give' : 'Fake') + ' behind, slide away', m([[12.5, -5.4], [9, -6.5]]), { delay: early ? 0.75 : 1.5 });
    return [f, qb];
  }
  /* side2: players that change when F is on the right */
  FP.tagVersions = function (side2) {
    var out = [];
    ['fake', 'give', 'jet', 'flash'].forEach(function (action) {
      [1, 2].forEach(function (side) {
        out.push({
          label: side + ' ' + action.charAt(0).toUpperCase() + action.slice(1), action: action,
          players: tagPlayers(side, action).concat(side === 2 && side2 ? FP.clone(side2) : [])
        });
      });
    });
    return out;
  };

  var F_BASE = function () { return p('F', 8, -4.5, 'Backfield action (tag)', []); };
  var QB_BASE = function () { return p('QB', 15, -4.5, 'Drop', [[15, -6.5]]); };

  FP.defaultPlays = function () {
    return [
      {
        id: 'miami', name: 'Miami', callName: 'Miami', action: 'pass', goalLine: null, baseLabel: 'Base',
        summary: 'Balanced crossing concept with twin corner routes. X and Z cross underneath to make the mesh, C runs a 5-yard hitch, H and Y attack the deep corners.',
        notes: 'Read the crossers (X and Z), then the 5-yard hitch (C), then the deep corners (H and Y).\nOn a Give or Jet, receivers run the exact same routes. F can still throw, so be ready for the ball.',
        reads: ['X', 'Z', 'C', 'H', 'Y'],
        players: [
          p('X', 4.3, -1, 'Shallow cross (over)', [[8.5, 1.3], [12, 2.1], [15, 2.5], [19, 2.8], [24, 3.2]], { white: true }),
          p('H', 11.4, -1, 'Corner', [[11.4, 5], [6.3, 10]]),
          p('C', 15, -1, '5-yard hitch', [[15, 5], [16.9, 3.9]]),
          p('Y', 18.6, -1, 'Corner', [[18.6, 5], [23.7, 10]]),
          p('Z', 25.7, -1, 'Shallow cross (under)', [[15, 1.1], [6.5, 2.2]], { white: true }),
          F_BASE(), QB_BASE()
        ],
        versions: FP.tagVersions([
          p('X', 4.3, -1, 'Shallow cross (under)', [[15, 1.1], [23.5, 2.2]], { white: true }),
          p('Z', 25.7, -1, 'Shallow cross (over)', [[21.5, 1.3], [18, 2.1], [15, 2.5], [11, 2.8], [6, 3.2]], { white: true }),
          p('C', 15, -1, '5-yard hitch', [[15, 5], [13.1, 3.9]])
        ]),
        coaches: {
          kd: c(
            ['C snaps, runs to 5, then turns to find the ball', 'QB looks mesh, then hitch, then corner', 'On a tag: F and QB sell the exchange the same way every time', 'After every tag, QB slides away from F', 'On a Give or Jet: F is the main QB. QB stays ready for the throw back'],
            ['"Mesh, hitch, corner!"', '"F: cross behind the QB!"', '"Fake it, then slide away!"'],
            ['C turns around at 3 yards. The hitch is at 5, so set a cone there', 'QB skips to the deep corner first. Make them say "mesh, hitch, corner" on every rep', 'F crosses in front of the QB. The exchange is always behind']),
          left: c(
            ['Z crosses to your side, shoulder to shoulder with X', 'H stays straight up the stem before breaking to the corner', 'On 1 calls Z goes under. On 2 calls Z goes over'],
            ['"Z under, H stem then break!"', '"Shoulder to shoulder in the mesh!"', '"Scramble! Where is the new QB?"'],
            ['Z crosses behind the line. Get past it, then run across', 'H leans to the corner early. Straight to 5, then break', 'X and Z leave a big gap. They should almost brush shoulders']),
          right: c(
            ['X crosses to your side', 'Y stays straight up the stem before breaking to the corner', 'On 1 calls X goes over the top of Z. On 2 calls X goes under'],
            ['"X over, Y stem then break!"', '"Keep running through the catch!"', '"Scramble! Where is the new QB?"'],
            ['X stops in the middle. Keep running to grass', 'Y rounds the corner route. Plant the inside foot at 5', 'X and Z run into each other. Walk it and call who is over'])
        }
      },
      {
        id: 'dolphins', name: 'Dolphins', callName: 'Dolphins', action: 'pass', goalLine: null, baseLabel: 'Base',
        summary: 'Multi-level flood and crossing concept. High-low read on the right with Y (corner), Z (snag) and C (flat). X (dig) comes open behind it and H (whip) is the outlet left.',
        notes: 'Z runs the snag at 45 degrees inside and sits in open space.',
        reads: ['Y', 'Z', 'C', 'X', 'H'],
        players: [
          p('X', 4.3, -1, 'Dig', [[4.3, 7], [11, 7]]),
          p('H', 12, -1, 'Whip', [[12.8, 1.2], [14.6, 1.9], [13.4, 1.5], [8.5, 1.5]], { white: true }),
          p('C', 15, -1, 'Flat', [[18, 1], [22.8, 1.5]], { white: true }),
          p('Y', 18.5, -1, 'Corner', [[18.5, 5], [23.6, 10]]),
          p('Z', 23.2, -1, 'Snag (sits)', [[25.3, 1], [21.9, 4.2]], { sit: true }),
          F_BASE(), QB_BASE()
        ],
        versions: FP.tagVersions(),
        coaches: {
          kd: c(
            ['C snaps and gets to the flat right away', 'QB reads the right side high to low, then comes back to the X dig', 'On a tag: F and QB sell the exchange the same way every time', 'After every tag, QB slides away from F', 'On a Give or Jet: F is the main QB. QB stays ready for the throw back'],
            ['"Corner, snag, flat, dig!"', '"High to low!"', '"C: snap and go flat!"'],
            ['QB throws to the snag while Z is still moving. Wait for Z to sit', 'C drifts upfield. Stay low in the flat', 'QB never looks back left. Call "dig!" when X is open']),
          left: c(
            ['X cuts the dig flat at 7 with no drifting upfield', 'H sells the inside move, then whips back out', 'Both finish past the line'],
            ['"Flat dig!"', '"Sell in, snap out!"', '"Scramble! Where is the new QB?"'],
            ['X drifts deep on the dig. Put cones at 7 and run along them', 'H turns out without selling the inside. Two hard steps in first', 'H whips behind the line. Get past it before you turn']),
          right: c(
            ['Y goes high to the corner', 'Z sits in open space in the middle', 'Keep Y, Z and C on three different levels'],
            ['"Y high, Z sit!"', '"Find the hole and show your hands!"', '"Scramble! Where is the new QB?"'],
            ['Z keeps running through the hole. Stop and sit', 'Y breaks early and pulls a defender onto Z. Stem to 5 first', 'Y, Z and C bunch up. High, middle, low'])
        }
      },
      {
        id: 'panthers', name: 'Panthers', callName: 'Panthers', action: 'pass', goalLine: null, baseLabel: 'Base',
        summary: 'Vertical stretch concept. The left side runs go, out, flat. The right side runs a post-wheel switch.',
        notes: 'QB picks a side before the snap.\nLeft: X go, H 10-yard out, C flat.\nRight: Z post, Y wheel.',
        reads: ['X', 'H', 'C', 'Z', 'Y'],
        players: [
          p('X', 4.3, -1, 'Go', [[4.3, 12.5]]),
          p('H', 12.2, -1, '10-yard out', [[13, 2], [13, 10], [8, 10]]),
          p('C', 15, -1, 'Flat left', [[12, 0.9], [7, 1.3]], { white: true, delay: 0.2 }),
          p('Y', 17.8, -1, 'Wheel', [[18.6, 0.6], [22.6, 1.5], [25.2, 3.8], [26, 7], [26, 11.5]], { white: true, delay: 0.3 }),
          p('Z', 25.7, -1, 'Post', [[24.3, 1.5], [24.2, 4.6], [16.5, 10]], { white: true }),
          F_BASE(), QB_BASE()
        ],
        versions: FP.tagVersions(),
        coaches: {
          kd: c(
            ['C snaps and gets flat to the left now', 'QB picks a side before the snap: post and wheel right, or go, out and flat left', 'On a tag: F and QB sell the exchange the same way every time', 'After every tag, QB slides away from F', 'On a Give or Jet: F is the main QB. QB stays ready for the throw back'],
            ['"Pick your side, then read it!"', '"Go, out, flat!"', '"Post, then wheel!"'],
            ['QB tries to read the whole field. One side only', 'QB underthrows the go. Throw it early and high', 'C waits after the snap. Snap and get flat']),
          left: c(
            ['X runs full speed to take the top off', 'H runs to 10, then breaks out sharply, underneath X', 'C arrives low in the flat'],
            ['"X go, H out at 10!"', '"X: run by them!"', '"Scramble! Where is the new QB?"'],
            ['X jogs when the ball goes right. Full speed every rep', 'H breaks early or rounds the out. Set a cone at 10, plant and snap the head around', 'H and C end up at the same depth. H at 10, C low']),
          right: c(
            ['Z gets vertical first and breaks to the post', 'Y passes underneath, then turns up the sideline', 'The switch happens past the line, not behind it'],
            ['"Z first, Y under!"', '"Y: hug the sideline, turn it up!"', '"Scramble! Where is the new QB?"'],
            ['Y leaves too soon and hits Z. Y waits one count', 'Z breaks to the post before clearing Y. Go up 5 first', 'Y stops in the flat. The wheel keeps going up the sideline'])
        }
      },
      {
        id: 'hurricanes', name: 'Hurricanes', callName: 'Hurricanes', action: 'reverse', goalLine: null, baseLabel: 'F throws',
        summary: 'Built-in double sweep and reverse. QB gives to Z coming left, Z gives to F going right, and F throws or runs. X and Y cross deep over the top and C runs a 5-yard hitch. Full team timing play.',
        notes: 'No backfield tags on this play.\nBall path: QB to Z, Z to F, then F throws or runs.\nF has to throw from behind the line.',
        reads: ['QB', 'X', 'Y', 'C', 'H'],
        players: [
          p('X', 4.3, -1, 'Deep cross right', [[7.2, 1.6], [8.2, 4.4], [10.6, 7.6], [15.8, 10.5]]),
          p('H', 12, -1, 'Delay, then cross', [[10.7, 0.7], [14, 1.8], [18, 2.2], [22, 2.2]], { white: true, zig: 0, delay: 0.5 }),
          p('C', 15, -1, '5-yard hitch', [[15, 5], [16.9, 3.9]]),
          p('Y', 17.9, -1, 'Deep cross left', [[16.7, 0.7], [12, 1.7], [7.4, 3.2], [4.4, 6], [2.9, 10.3]]),
          p('Z', 25.7, -1.5, 'Take the give, give to F', [[22.5, -3], [18, -3.9], [11.2, -3.7]], { white: true, sit: true }),
          p('F', 8.5, -3.8, 'Take it from Z, throw', [[14.5, -4.8], [22, -4.4]], { delay: 1.75 }),
          p('QB', 15, -2.8, 'Give to Z, then wheel', [[21.5, -2.2], [26, 1], [27.6, 4.8], [27.8, 9.5]], { white: true, delay: 2.2 })
        ],
        versions: [{
          label: 'F runs', action: 'reverserun',
          players: [p('F', 8.5, -3.8, 'Take it from Z, run', [[14.5, -4.8], [21, -4.3], [24.4, -1.5], [25.2, 5]], { delay: 1.75 })]
        }],
        coaches: {
          kd: c(
            ['C snaps and hitches at 5', 'Two clean exchanges: QB to Z, then Z to F', 'QB carries out the give, then slips up the sideline'],
            ['"Give, give, go!"', '"Squeeze it!"', '"F: throw it or run it!"'],
            ['The second exchange is rushed. Walk it until it is clean ten times', 'QB leaves before Z has the ball. Hand it off first', 'F leaves too early and misses Z. F waits until Z has the ball']),
          left: c(
            ['Y crosses the field deep to this side', 'Z takes the give from QB and brings it this way', 'Z gives to F coming the other way, then keeps moving like they still have it'],
            ['"Y climb!"', '"Z: take it, give it!"', '"Scramble! Where is the new QB?"'],
            ['Z and F collide. Pick a side for the exchange and walk it', 'Y runs flat across. Climb as you cross', 'Z stops and watches after the give. Sell the fake']),
          right: c(
            ['X crosses deep to this side without running into Y', 'H waits a count, then slides across shallow', 'F comes your way with the ball while QB runs up your sideline'],
            ['"X climb, H wait then go!"', '"F: eyes up! Open, throw it. Not open, run!"', '"QB: turn it up, look back!"'],
            ['F crosses the line and then throws. Decide before the line', 'H leaves too early. Count "one" out loud', 'QB looks back too soon and slows down. Turn upfield first'])
        }
      },
      {
        id: 'two-rams', name: '2 Rams', callName: 'Rams', action: 'give', goalLine: 6, baseLabel: '2 Give',
        summary: 'Goal-line series from the 6. F starts right. Give it to F sweeping left, or fake it and throw to the pylons.',
        notes: '2 Give Rams: F takes the handoff behind the QB, sweeps left and is the main QB. F can run it, throw it, or throw it back to QB.\n2 Fake Rams: pass play. Fake to freeze the defense, then read Y, C, X, H, Z.\nC curls 2 yards inside the goal line.',
        reads: ['Y', 'C', 'X', 'H', 'Z'],
        players: [
          p('X', 4.7, -1, 'Inside, hesitate, back pylon', [[6.2, 2], [7.6, 4], [7.5, 6.5], [1.8, 12.6]], { zig: 1 }),
          p('H', 12.8, -1, 'Across the back line', [[12.8, 9.5], [14, 12.4], [16.5, 14], [26, 14]]),
          p('C', 15, -1, 'Curl, 2 yards in', [[15, 7.6], [15.8, 8.3], [16.8, 7.8], [17.1, 7]]),
          p('Y', 17.1, -1, 'Delay to left front pylon', [[17.1, 1.6], [16.6, 2.4], [2, 6.4]], { zig: 0 }),
          p('Z', 25.3, -1, 'Corner to back pylon, then front pylon', [[25.3, 7], [28.5, 13.8], [28.5, 7]]),
          p('F', 20.8, -4.7, 'Carry, right to left', [[18.5, -6], [15, -6.4], [10, -6.3], [5.5, -4.8], [3.4, -1.8], [3, 3]]),
          p('QB', 15, -4.6, 'Give behind, slide away', [[17.5, -5.5], [21, -6.5]], { delay: 1.3 })
        ],
        versions: [{
          label: '2 Fake', action: 'fake',
          players: [
            p('F', 20.8, -4.7, 'Fake, right to left', [[18.5, -6], [15, -6.4], [7.2, -6.4]]),
            p('QB', 15, -4.6, 'Fake behind, slide away', [[17.5, -5.5], [21, -6.5]], { delay: 1.3 })
          ]
        }],
        coaches: {
          kd: c(
            ['QB hands or fakes behind to F coming from the right', 'After the give or the fake, QB slides away from F', 'On the fake, QB looks at Y first', 'C gets 2 yards inside the goal line before curling'],
            ['"Y, C, X, H, Z!"', '"Give: get outside! Fake: freeze them!"', '"C: two yards in, then turn!"'],
            ['The give and the fake look different. Same steps on both', 'QB stands and watches after the give. Slide away from F, ready for the throw back', 'QB waits for the back of the end zone. Y at the front pylon is first', 'C curls short of the goal line. A catch there is not a score']),
          left: c(
            ['X goes inside, hesitates, then breaks to the back pylon', 'Y delays, then comes across to the front pylon on your side', 'On the give, F sweeps to your side'],
            ['"X: in, wait, back pylon!"', '"Y: front pylon, hands ready!"', '"Scramble! Where is the new QB?"'],
            ['Y leaves right away. The delay is what gets Y open', 'X skips the hesitation. Sell it, then burst', 'X or Y steps out of bounds. Know where the pylon is']),
          right: c(
            ['H runs up, then across the back line', 'Z runs the corner to the back pylon, then breaks to the front pylon', 'Both run full speed on the give too, since F can throw it'],
            ['"H: ride the back line!"', '"Z: back pylon, then front pylon!"', '"Scramble! Where is the new QB?"'],
            ['H steps on the back line. Leave 2 yards', 'Z turns for the front pylon too early. Get all the way to the back pylon first', 'H turns across too early and runs into C. Get deep first'])
        }
      }
    ];
  };

  /* Coach KD's rules for the two-QB system. js/field.js turns them into each player's path. */
  FP.SCRAMBLE_RULES = [
    ['It starts when', 'The QB with the ball throws to the other QB.'],
    ['Short route, away from the new QB', 'Run to where the new QB can see you.'],
    ['Deep route, away from the new QB', 'Run to the post.'],
    ['Short route, new QB\'s side', 'Work to the sideline, then run up the field.'],
    ['Deep or intermediate route, new QB\'s side', 'Come back to the new QB (not the first one), or match their movement.']
  ];

  FP.newPlay = function () {
    return {
      id: FP.uid('play'), rules: 2, name: 'New Play', callName: '', action: 'pass', goalLine: null, baseLabel: 'Base',
      summary: '', notes: '', reads: ['X', 'Z', 'C'],
      players: [
        p('X', 4.3, -1, 'Hitch', [[4.3, 6], [5.3, 5]]),
        p('H', 11.4, -1, 'Out', [[11.4, 5], [7, 5]]),
        p('C', 15, -1, '5-yard hitch', [[15, 5], [17, 3.4]]),
        p('Y', 18.6, -1, 'Out', [[18.6, 5], [23, 5]]),
        p('Z', 25.7, -1, 'Hitch', [[25.7, 6], [24.7, 5]]),
        F_BASE(), QB_BASE()
      ],
      versions: FP.tagVersions(),
      coaches: {
        kd: c(['Snap, drop and QB eyes'], ['"Snap, set, throw!"'], ['QB stares at one receiver. Point to read 1 and read 2 before the snap']),
        left: c(['Routes on this side finish past the line'], ['"Get past the line, then break!"'], ['Breaking too early. Set a cone at the break point']),
        right: c(['Routes on this side finish past the line'], ['"Get past the line, then break!"'], ['Breaking too early. Set a cone at the break point'])
      }
    };
  };
})(window.FP);
