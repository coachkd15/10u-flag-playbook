/* The six built-in 10U plays (5-on-5: QB, C, X, Z, F).

   Coordinates are yards. x runs 0 (left sideline) to 30 (right sideline).
   y is measured from the line of scrimmage: positive is downfield, negative is backfield.
   So a route reaches past the line whenever its y is above 0.

   alt = a second version of the same play, holding only what changes. */
(function (FP) {
  'use strict';

  function p(id, x, y, routeName, route, scramble, delay) {
    return {
      id: id, x: x, y: y, routeName: routeName, delay: delay || 0,
      route: route.map(function (q) { return { x: q[0], y: q[1] }; }),
      scramble: (scramble || []).map(function (q) { return { x: q[0], y: q[1] }; })
    };
  }
  function c(watch, cues, mistakes) { return { watch: watch, cues: cues, mistakes: mistakes }; }

  var STARTER = 'Starter design. Routes were drawn for this app, so match them to your own install with Edit Play.';

  FP.defaultPlays = function () {
    return [
      {
        id: 'miami', name: 'Miami', action: 'pass', goalLine: null,
        summary: 'Flood one side with a deep corner, a drag and a short out. F stacks behind X or Z.',
        notes: 'F lines up 2 yards behind X or Z and waits one count so the stack does not collide. Switch the version to show F on the other side.',
        reads: ['X', 'Z', 'F'],
        players: [
          p('QB', 15, -5, 'Short drop', [[15, -7]], [[8, -6.5]]),
          p('C', 15, -1, 'Middle sit', [[15, 9], [15, 8]], [[19, 14.5]], 0.3),
          p('X', 7, -1, 'Corner', [[7, 7.5], [2, 13]], [[5, 9]]),
          p('Z', 23, -1, 'Drag', [[22, 3], [10, 5]], [[6.5, 5]]),
          p('F', 7, -3.4, 'Short out', [[6.5, 1.5], [1.8, 3]], [[1.6, 9], [1.8, 15.5]], 0.5)
        ],
        alt: {
          baseLabel: 'F behind X', label: 'F behind Z',
          players: [p('F', 23, -3.4, 'Short out', [[23.5, 2], [28, 4]], [[22, 8.5]], 0.5)]
        },
        coaches: {
          kd: c(
            ['QB eyes go to the corner first, then down to the drag', 'Snap is chest high and the drop is only 2 yards', 'Center gets out past the line after the snap'],
            ['"Snap, set, throw!"', '"High, low: X, then Z!"', '"Nobody open? Scramble left, eyes up!"'],
            ['QB stares at one receiver. Have them point to read 1, then read 2, before the snap', 'QB drifts back 8 yards. Put a cone at 7 and stop there', 'Center forgets the route after snapping. Walk it: snap, step, go']),
          left: c(
            ['X runs the corner stem to 7 or 8 yards before breaking', 'F lines up right behind X, waits one count, then breaks out past the line', 'On a scramble: X comes back, F turns up the sideline'],
            ['"X: seven steps, plant, corner!"', '"F: wait... go! Get past the line!"', '"Scramble! Deep comes back, short goes deep!"'],
            ['X breaks early at 3 yards. Set a cone at 7 and plant there', 'F leaves with X and they bump. Count "one" out loud', 'F runs the out behind the line. Make F touch a cone 2 yards past it']),
          right: c(
            ['Z gets 3 yards past the line, then runs flat across the field', 'Z shows hands while crossing', 'If F is behind Z: F waits one count, then breaks out to the right sideline'],
            ['"Z: up, then across!"', '"Keep running, do not stop in traffic!"', '"Scramble! Z keeps running with the QB!"'],
            ['Z drags along the line or behind it. Cone at 3 yards, go over the top of it', 'Z drifts deep into X. Run at the far sideline, not the end zone', 'F stands still after Z leaves. F owns that empty side now'])
        }
      },
      {
        id: 'dolphins', name: 'Dolphins', action: 'pass', goalLine: null,
        summary: 'X and Z cross at two depths over the middle while F wheels up the right side.',
        notes: STARTER + ' Memory hook: dolphins swim past each other. X swims under, Z swims over.',
        reads: ['X', 'Z', 'F'],
        players: [
          p('QB', 15, -5, 'Short drop', [[15, -7]], [[22, -6.5]]),
          p('C', 15, -1, 'Deep sit', [[15, 11], [15, 10]], [[11, 15.5]], 0.3),
          p('X', 4, -1, 'Under cross', [[5, 3], [23, 4]], [[26, 5]]),
          p('Z', 26, -1, 'Over cross', [[25, 6], [7, 7.5]], [[13, 5.5]]),
          p('F', 19, -5, 'Wheel', [[26, -1.5], [28, 2], [28, 8]], [[28, 15.5]])
        ],
        alt: null,
        coaches: {
          kd: c(
            ['QB waits for X to clear the middle before throwing', 'F leaves right at the snap and does not drift backward', 'QB feet point at the target'],
            ['"Let them cross, then throw!"', '"Lead X, throw to the open grass!"', '"F: out, then up!"'],
            ['QB throws into the crossing traffic. Say "one-two" before the throw', 'QB throws behind the crosser. Aim at the front shoulder', 'F stops at the line. Finish at least 8 yards downfield']),
          left: c(
            ['X goes under at 3 to 4 yards', 'Z arrives on your side at about 7 yards', 'X and Z pass without touching'],
            ['"X: swim under!"', '"Eyes back to the QB when you cross!"', '"Scramble! Run with the QB!"'],
            ['X runs across behind the line. Get 3 yards first, then cross', 'X slows down in the middle. Run all the way to the numbers', 'X and Z run at the same depth. Walk it with cones at 3 and 6']),
          right: c(
            ['Z climbs to 6 yards before crossing', 'F wheels outside and stays in bounds', 'X is coming to your side, so call for hands'],
            ['"Z: swim over!"', '"F: hug the sideline, then turn up!"', '"Scramble right! F go deep, X stay with the QB!"'],
            ['Z cuts flat too early and hits X. Touch the 6-yard cone first', 'F runs out of bounds. Leave 2 yards of grass', 'Receivers turn their backs to the QB. Head around on the break'])
        }
      },
      {
        id: 'hurricanes', name: 'Hurricanes', action: 'pass', goalLine: null,
        summary: 'Deep shot. Z runs a post, X runs a go, with a short answer on each side.',
        notes: STARTER + ' Memory hook: hurricanes blow straight downfield. Best after a few short completions.',
        reads: ['Z', 'X', 'C'],
        players: [
          p('QB', 15, -5, 'Short drop', [[15, -7]], [[21, -6.5]]),
          p('C', 15, -1, 'Out', [[15, 5], [24, 6]], [[27.5, 12]], 0.3),
          p('X', 4, -1, 'Go', [[4, 16]], [[9, 10]]),
          p('Z', 26, -1, 'Post', [[26, 8], [18, 15.5]], [[21, 9]]),
          p('F', 11, -5, 'Swing', [[5, -2.5], [3, 1], [3, 5]], [[12, 5]])
        ],
        alt: null,
        coaches: {
          kd: c(
            ['QB sets their feet before the deep throw', 'The ball goes up early, before Z is open', 'Center gets 5 yards, then breaks out'],
            ['"Set, step, let it fly!"', '"Post first, go second, center is home!"', '"High and far, let Z run to it!"'],
            ['QB waits too long and underthrows. Throw when Z breaks', 'QB forces the deep ball every time. Praise the short throw to C', 'QB leans back. Finish with the back foot coming forward']),
          left: c(
            ['X runs full speed past the defender the whole way', 'F swings out and gets past the line', 'X stays 3 to 4 yards from the sideline'],
            ['"X: win the race!"', '"F: swing, then turn up!"', '"Scramble! X comes back, F cross the field!"'],
            ['X looks back at 5 yards and slows down. Look at 10', 'F catches behind the line standing still. Keep moving upfield', 'X drifts out of bounds. Run on a line of cones']),
          right: c(
            ['Z sells the go for 8 yards, then breaks to the middle', 'Z plants the outside foot', 'C is coming to your side at 5 to 6 yards'],
            ['"Z: eight, plant, post!"', '"Run under it, two hands!"', '"Scramble right! Z back to the ball, C turn up!"'],
            ['Z rounds the break. Stick the foot and lean in', 'Z breaks at 4 yards. Use a cone at 8', 'Z stops when the ball is in the air. Run through the catch'])
        }
      },
      {
        id: 'two-rams', name: '2 Rams', action: 'pass', goalLine: null,
        summary: 'Two slants attack the middle, X low and Z high, with short outs underneath.',
        notes: STARTER + ' Memory hook: two rams (X and Z) charge at each other. Quick throw, so call it against a fast rush.',
        reads: ['X', 'C', 'Z'],
        players: [
          p('QB', 15, -5, 'Catch and set', [[15, -6]], [[22, -6.5]]),
          p('C', 15, -1, 'Quick out', [[16, 2], [25, 3]], [[28, 9]], 0.4),
          p('X', 5, -1, 'Low slant', [[5, 2], [13, 6]], [[18, 6]]),
          p('Z', 25, -1, 'High slant', [[25, 5], [17, 11]], [[21.5, 8.5]]),
          p('F', 11, -5, 'Flat', [[5, -1.5], [2, 2], [2, 4]], [[8, 11]])
        ],
        alt: null,
        coaches: {
          kd: c(
            ['The ball is out fast, about two counts after the snap', 'QB sees whether the middle defender jumps X or C', 'F and the QB do not bump at the snap'],
            ['"Catch, set, throw!"', '"Hit X in stride!"', '"Middle is covered? Center in the flat!"'],
            ['QB holds the ball too long. Count "one, two, throw"', 'QB throws high over the middle. Aim at the numbers', 'Center sprints out before the snap is finished. Good snap comes first']),
          left: c(
            ['X takes 2 or 3 steps past the line, then slants', 'X catches with hands out front', 'F gets to the flat and past the line'],
            ['"X: three steps and charge!"', '"Hands ready right now!"', '"Scramble! X keep running with the QB!"'],
            ['X slants straight along the line. The slant goes up and in', 'X is not looking when the ball arrives. Eyes back on the break', 'F stops behind the line. Finish 3 or 4 yards past it']),
          right: c(
            ['Z breaks at 5 yards, higher than X', 'C arrives in the flat on your side', 'Z and X stay at two different depths'],
            ['"Z: five and charge!"', '"Stay above X!"', '"Scramble right! C turn up, Z come back!"'],
            ['Z breaks too early and runs into X. Cone at 5', 'C runs flat behind the line. Get to 2 yards first', 'Z gives up when the ball goes to X. Turn, find the runner and stay out of the way: no blocking'])
        }
      },
      {
        id: 'fake-give', name: 'Backfield Fake / Give', action: 'give', goalLine: null,
        summary: 'Same backfield look twice. Give it to F around the right, or fake it and throw the post.',
        notes: 'Run the Give until the defense chases F, then call the Fake. Check your league rules on no-run zones near midfield and the goal line. Flag football has no blocking, so receivers clear space by running defenders off.',
        reads: ['F'],
        players: [
          p('QB', 15, -5, 'Give and freeze', [[15, -6.5]], [], 1.1),
          p('C', 15, -1, 'Clear left', [[14, 2], [10.5, 7]], [], 0.3),
          p('X', 4, -1, 'Clear out', [[4, 12]], []),
          p('Z', 26, -1, 'Clear out', [[26.5, 14]], []),
          p('F', 10, -6, 'Take the give', [[14.4, -4], [19, -1.5], [21.5, 3], [22, 11]], [])
        ],
        alt: {
          baseLabel: 'Give', label: 'Fake', action: 'fake', reads: ['Z', 'F', 'X'],
          players: [
            p('QB', 15, -5, 'Fake and set', [[15.5, -7]], [[22, -6.5]], 1.1),
            p('C', 15, -1, 'Clear left', [[14, 2], [10.5, 7]], [[8, 14]], 0.3),
            p('X', 4, -1, 'Deep cross', [[4, 7], [13, 10]], [[17, 5.5]]),
            p('Z', 26, -1, 'Post', [[26, 8], [19, 15]], [[22.5, 8.5]]),
            p('F', 10, -6, 'Fake, then flat', [[14.4, -4], [20, -1.5], [25, 2], [28, 4]], [[28, 14]])
          ]
        },
        coaches: {
          kd: c(
            ['QB puts the ball in the belly button pocket on the give', 'F makes a pocket: inside elbow up, other hand low', 'On the fake, the QB hides the ball on the back hip and F runs like they have it'],
            ['"Pocket! Look it in!"', '"Give: squeeze and go!"', '"Fake: empty hands, sell it, eyes up!"'],
            ['F grabs at the ball. F makes the pocket and the QB places it', 'QB fakes by waving the ball. Short, real motion, then hide it', 'F slows down on the fake. Run full speed for 5 more yards']),
          left: c(
            ['X runs off the defender every time, give or fake', 'C clears to your side', 'On the fake: X breaks across at 7 yards'],
            ['"X: run fast, you are the decoy!"', '"Same start on both plays!"', '"Scramble! X work back to the QB!"'],
            ['X jogs when it is a run. Full speed or the fake never works', 'X stands and watches F. Take the defender deep', 'X tells the play by looking at the backfield. Eyes downfield']),
          right: c(
            ['Z takes the defender deep to open the edge for F', 'F turns upfield past Z\'s old spot', 'On the fake: Z breaks to the post at 8 yards'],
            ['"Z: take them deep!"', '"F: get outside, then get north!"', '"Fake: sell it, plant, post!"'],
            ['Z drifts inside into F\'s lane. Stay wide on the give', 'F runs sideways to the sideline. Turn up as soon as there is grass', 'F stops after the fake. Finish the flat past the line'])
        }
      },
      {
        id: 'red-zone-pylon', name: 'Red-Zone Pylon', action: 'pass', goalLine: 5,
        summary: 'Ball on the 5. F to the front pylon, X to the back pylon, Z across the back.',
        notes: 'The front pylon is a quick throw. The back pylon goes high so only X can reach it. Works well inside a no-run zone because it is all pass.',
        reads: ['F', 'X', 'Z'],
        players: [
          p('QB', 15, -5, 'Catch and set', [[15, -6]], [[9, -6.5]]),
          p('C', 15, -1, 'Goal-line sit', [[15, 8], [15, 7]], [[12, 7]], 0.3),
          p('X', 7, -1, 'Back pylon', [[7, 6.5], [2, 13]], [[6, 10]]),
          p('Z', 24, -1, 'Back-line cross', [[24, 9], [14, 12]], [[9.5, 13]]),
          p('F', 7, -3.4, 'Front pylon', [[6.5, 2.5], [1.8, 6.2]], [[1.8, 11.5]], 0.4)
        ],
        alt: null,
        coaches: {
          kd: c(
            ['QB decides fast: front pylon, then back pylon', 'The ball is thrown to the pylon and not to the player', 'Center sits just inside the goal line'],
            ['"Front, back, middle!"', '"Throw it to the pylon!"', '"Nobody open? Scramble left, throw it away if you must!"'],
            ['QB waits for F to be wide open. Throw as F breaks', 'QB throws flat to the back pylon. Put it up high', 'QB runs backward. Set at 6 yards and throw']),
          left: c(
            ['F waits one count behind X, then breaks to the front pylon', 'X gets past the goal line before breaking to the back pylon', 'Both stay in bounds'],
            ['"F: front pylon, look now!"', '"X: back pylon, hands high!"', '"Scramble! X comes back, F slides to the back!"'],
            ['F catches it short of the goal line. Break at the pylon, not in front of it', 'X and F run to the same spot. Front and back, 6 yards apart', 'Stepping out before the catch. Practice one foot down, then fall']),
          right: c(
            ['Z gets into the end zone before turning across', 'Z stays in front of the back line', 'Z keeps moving, since late throws come here'],
            ['"Z: up, then ride the back line!"', '"Find the window and show your hands!"', '"Scramble! Keep running with the QB!"'],
            ['Z cuts across at the goal line into the center. Go to 9 yards first', 'Z runs out the back. Leave 2 yards behind you', 'Z quits because the play goes left. The scramble throw is often Z'])
        }
      }
    ];
  };

  FP.SCRAMBLE_RULES = [
    ['QB', 'Roll to one side, stay behind the line, eyes downfield.'],
    ['Deep receiver', 'Come back toward the QB.'],
    ['Short receiver', 'Turn up and go deep.'],
    ['Crossing receiver', 'Keep running the same way as the QB.'],
    ['Far-side receiver', 'Work back across to open grass.']
  ];

  FP.newPlay = function () {
    return {
      id: FP.uid('play'), name: 'New Play', action: 'pass', goalLine: null,
      summary: '', notes: '', reads: ['X', 'Z', 'C'],
      players: [
        p('QB', 15, -5, 'Short drop', [[15, -7]], [[21, -6.5]]),
        p('C', 15, -1, 'Middle sit', [[15, 6]], [[18, 12]], 0.3),
        p('X', 4, -1, 'Hitch', [[4, 7], [5, 6]], [[10, 8]]),
        p('Z', 26, -1, 'Hitch', [[26, 7], [25, 6]], [[27, 13]]),
        p('F', 11, -5, 'Flat', [[6, -1], [3, 3]], [[12, 4]])
      ],
      alt: null,
      coaches: {
        kd: c(['Snap, drop and QB eyes'], ['"Snap, set, throw!"'], ['QB stares at one receiver. Point to read 1 and read 2 before the snap']),
        left: c(['Left-side routes finish past the line'], ['"Get past the line, then break!"'], ['Breaking too early. Set a cone at the break point']),
        right: c(['Right-side routes finish past the line'], ['"Get past the line, then break!"'], ['Breaking too early. Set a cone at the break point'])
      }
    };
  };
})(window.FP);
