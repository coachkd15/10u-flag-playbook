/* Built-in 10U practice templates. Minutes are whole numbers. */
(function (FP) {
  'use strict';

  var B = {
    warm: ['Warm-Up', 'Jog, high knees, butt kicks, shuffles, then partner toss at 5 yards.\nKD: QB and center snaps\nLeft and Right: partner toss, thumbs together above the waist'],
    flag: ['Agility / Flag Pulling', 'Cone weave, then 1-on-1 flag pulls in a 5-yard lane.\nEyes on the hips, short steps, pull down and hold the flag up.\nKD: feeds ball carriers\nLeft and Right: one lane each'],
    install: ['Drag & Corner Route Install', 'Miami routes. Half speed first, then full speed with a throw.\nKD: C 5-yard hitch and QB eyes: mesh, hitch, corner\nLeft: H corner. Straight up to 5, then break\nRight: X and Z cross. Shoulder to shoulder and past the line. Then Y corner'],
    team: ['Team Offense Reps', 'Huddle, break, line up, run it. Aim for a snap every 30 seconds.\nMiami, Dolphins, Panthers, Hurricanes. Add a tag: Fake, Give, Jet or Flash.\nNo tags on Hurricanes.\nKD: calls the play and coaches the backfield\nLeft and Right: alignment first, then route depth'],
    scramble: ['Scramble Drill', 'Run any pass play. The QB throws to the other QB and everyone follows their rule.\nNew QB\'s side: short goes to the sideline and up, deep comes back or matches.\nAway side: short gets in the new QB\'s vision, deep runs to the post.\nLeft and Right: freeze it and fix anyone standing still'],
    red: ['Red-Zone Pylon', '2 Rams with the ball on the 6. Run 2 Give, then 2 Fake.\nKD: same look on both. Reads are Y, C, X, H, Z\nLeft: X to the back pylon, Y delay to the front pylon\nRight: H across the back line, Z back pylon, then front pylon'],
    water: ['Water Break', 'Water, one good thing from each coach, and remind them of the next play.']
  };
  function block(key, min) {
    return { id: FP.uid('b'), name: B[key][0], min: min, notes: B[key][1] };
  }

  FP.defaultPlans = function () {
    return [
      { id: 'standard-60', name: '10U Standard (60 min)', blocks: [
        block('warm', 8), block('flag', 8), block('install', 12), block('team', 12),
        block('scramble', 8), block('red', 9), block('water', 3)] },
      { id: 'short-45', name: '10U Short Practice (45 min)', blocks: [
        block('warm', 5), block('flag', 7), block('install', 8), block('water', 2),
        block('team', 11), block('scramble', 6), block('red', 6)] },
      { id: 'pregame-20', name: '10U Pregame (20 min)', blocks: [
        block('warm', 5), block('flag', 4), block('team', 6), block('red', 3), block('water', 2)] }
    ];
  };

  /* Built-in instructions are sent by key, which keeps a shared practice link short. */
  FP.drillKey = function (notes) { return Object.keys(B).find(function (k) { return B[k][1] === notes; }) || ''; };
  FP.drillNotes = function (key) { return Object.prototype.hasOwnProperty.call(B, key) ? B[key][1] : ''; };

  FP.newBlock = function () {
    return { id: FP.uid('b'), name: 'New Drill', min: 5, notes: '' };
  };
})(window.FP);
