/* ---------- Planning Mode, live ----------
   A working version of the card that used to be a screenshot: four
   questions the Assistant asks before it builds, answerable by click or
   by number key, then the plan it assembles from the answers.

   Keys are only bound while focus is inside the demo, so the card never
   steals arrow keys from the page.
-------------------------------------------------*/
(function () {
  var QUESTIONS = [
    {
      q: 'What are we building?',
      options: [
        { label: 'An obby', note: 'Jump-and-climb course' },
        { label: 'A tycoon', note: 'Earn, buy, expand' },
        { label: 'A simulator', note: 'Grind a number upward' },
        { label: 'Other\u2026', note: '' }
      ]
    },
    {
      q: 'How many stages should the obby have?',
      options: [
        { label: '5 stages', note: 'Quick course, good for a demo' },
        { label: '10 stages', note: 'Standard length with checkpoints' },
        { label: '20 stages', note: 'Full experience with progressive difficulty' },
        { label: 'Other\u2026', note: '' }
      ]
    },
    {
      q: 'How should the difficulty climb?',
      options: [
        { label: 'Gentle', note: 'Everyone reaches the end' },
        { label: 'Steady', note: 'One new trick per stage' },
        { label: 'Punishing', note: 'Expect most players to quit' },
        { label: 'Other\u2026', note: '' }
      ]
    },
    {
      q: 'What happens when a player falls?',
      options: [
        { label: 'Last checkpoint', note: 'Forgiving, keeps momentum' },
        { label: 'Start of the stage', note: 'The usual obby rule' },
        { label: 'Back to stage one', note: 'For the rage-bait crowd' },
        { label: 'Other\u2026', note: '' }
      ]
    }
  ];

  function init(root) {
    var elQ = root.querySelector('[data-pm-question]');
    var elCount = root.querySelector('[data-pm-count]');
    var elOptions = root.querySelector('[data-pm-options]');
    var elPrev = root.querySelector('[data-pm-prev]');
    var elNext = root.querySelector('[data-pm-next]');
    var elSkip = root.querySelector('[data-pm-skip]');
    var elPanel = root.querySelector('[data-pm-panel]');
    var elPlan = root.querySelector('[data-pm-plan]');
    var elPlanList = root.querySelector('[data-pm-plan-list]');
    var elReset = root.querySelector('[data-pm-reset]');

    var answers = QUESTIONS.map(function () { return null; });
    var at = 0;

    function done() {
      return answers.every(function (a) { return a !== null; });
    }

    function renderPlan(hadFocus) {
      elPanel.hidden = true;
      elPlan.hidden = false;
      elPlanList.innerHTML = '';
      answers.forEach(function (a, i) {
        if (a === null) return;
        var li = document.createElement('li');
        li.textContent = QUESTIONS[i].options[a].label;
        elPlanList.appendChild(li);
      });
      if (hadFocus) elReset.focus();
    }

    function render() {
      // Rebuilding the option list throws away whatever was focused, which
      // kills the key bindings on the next press. Put focus back where it was.
      var hadFocus = root.contains(document.activeElement);
      if (done()) { renderPlan(hadFocus); return; }
      elPanel.hidden = false;
      elPlan.hidden = true;

      var question = QUESTIONS[at];
      elQ.textContent = question.q;
      elCount.textContent = (at + 1) + '/' + QUESTIONS.length;
      elPrev.disabled = at === 0;
      elNext.disabled = at === QUESTIONS.length - 1;

      elOptions.innerHTML = '';
      question.options.forEach(function (opt, i) {
        var li = document.createElement('li');
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pm-option';
        if (answers[at] === i) btn.classList.add('is-picked');
        btn.setAttribute('aria-pressed', answers[at] === i ? 'true' : 'false');

        var num = document.createElement('span');
        num.className = 'pm-num';
        num.textContent = String(i + 1);

        var text = document.createElement('span');
        text.className = 'pm-text';
        var label = document.createElement('span');
        label.className = 'pm-label';
        label.textContent = opt.label;
        text.appendChild(label);
        if (opt.note) {
          var note = document.createElement('span');
          note.className = 'pm-note';
          note.textContent = opt.note;
          text.appendChild(note);
        }

        btn.appendChild(num);
        btn.appendChild(text);
        btn.addEventListener('click', function () { pick(i); });
        li.appendChild(btn);
        elOptions.appendChild(li);
      });

      if (hadFocus) {
        var refocus = elOptions.querySelector('.is-picked') ||
                      elOptions.querySelector('.pm-option');
        if (refocus) refocus.focus();
      }
    }

    function pick(i) {
      answers[at] = i;
      if (at < QUESTIONS.length - 1) at += 1;
      render();
    }
    function move(delta) {
      var next = at + delta;
      if (next < 0 || next > QUESTIONS.length - 1) return;
      at = next;
      render();
    }

    elPrev.addEventListener('click', function () { move(-1); });
    elNext.addEventListener('click', function () { move(1); });
    elSkip.addEventListener('click', function () {
      if (at < QUESTIONS.length - 1) { move(1); return; }
      // Skipping the last one leaves it unanswered, so fill the gaps and show
      // what the Assistant would have assumed.
      answers = answers.map(function (a) { return a === null ? 1 : a; });
      render();
    });
    elReset.addEventListener('click', function () {
      answers = QUESTIONS.map(function () { return null; });
      at = 0;
      render();
    });

    root.addEventListener('keydown', function (e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'ArrowLeft') { move(-1); e.preventDefault(); return; }
      if (e.key === 'ArrowRight') { move(1); e.preventDefault(); return; }
      var n = parseInt(e.key, 10);
      if (n >= 1 && n <= QUESTIONS.length && !elPanel.hidden) {
        pick(n - 1);
        e.preventDefault();
      }
    });

    render();
  }

  document.querySelectorAll('[data-planning-demo]').forEach(init);
})();
