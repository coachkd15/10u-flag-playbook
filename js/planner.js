/* Practice plan builder. The working copy is kept on the phone until it is saved. */
(function (FP) {
  'use strict';
  FP.views = FP.views || {};
  var esc = FP.esc, store = FP.store;

  FP.views.plan = function (el) {
    var kept = store.read('planDraft') || {};
    var draft = FP.cleanPlan(kept.plan), dirty = !!(draft && kept.dirty);
    if (!draft || !store.plan(draft.id)) { draft = FP.clone(store.plans()[0]); dirty = false; }
    else if (!dirty) draft = FP.clone(store.plan(draft.id));

    function keep() { store.write('planDraft', { plan: draft, dirty: dirty }); }
    function touch() { dirty = true; keep(); status(); }
    function total() { return draft.blocks.reduce(function (n, b) { return n + b.min; }, 0); }
    function status() {
      el.querySelector('#total').textContent = total() + ' min';
      el.querySelector('#state').textContent = dirty ? 'Unsaved changes' : 'Saved';
      el.querySelector('#save').disabled = !dirty;
    }

    function draw() {
      el.innerHTML = '<div class="page-head"><h1>Practice Plan</h1><span class="total" id="total"></span></div>' +
        '<label class="field-row"><span>Template</span><select id="pick">' + store.plans().map(function (p) {
          return '<option value="' + esc(p.id) + '"' + (p.id === draft.id ? ' selected' : '') + '>' + esc(p.name) + '</option>';
        }).join('') + '</select></label>' +
        '<label class="field-row"><span>Template name</span><input type="text" id="name" maxlength="60" autocomplete="off" value="' + esc(draft.name) + '"></label>' +
        '<div class="stack"><button type="button" class="btn primary wide" data-act="run">Run this practice</button>' +
        '<button type="button" class="btn wide" data-act="share">Share this practice</button></div>' +
        '<div class="pair"><button type="button" class="btn blue" id="save" data-act="save">Save</button><button type="button" class="btn" data-act="save-new">Save as new</button></div>' +
        '<p class="hint" id="state" role="status"></p>' +
        '<ol class="plan-blocks">' + draft.blocks.map(function (b, i) {
          return '<li class="panel plan-block" data-i="' + i + '">' +
            '<div class="plan-top"><span class="num">' + (i + 1) + '</span><input type="text" data-f="name" maxlength="60" autocomplete="off" aria-label="Block ' + (i + 1) + ' name" value="' + esc(b.name) + '"></div>' +
            '<div class="plan-tools"><div class="stepper"><button type="button" class="btn" data-act="less" aria-label="1 minute less">−</button><output>' + b.min + ' min</output>' +
            '<button type="button" class="btn" data-act="more" aria-label="1 minute more">+</button></div>' +
            '<button type="button" class="btn" data-act="up" aria-label="Move up"' + (i ? '' : ' disabled') + '>↑</button>' +
            '<button type="button" class="btn" data-act="down" aria-label="Move down"' + (i < draft.blocks.length - 1 ? '' : ' disabled') + '>↓</button></div>' +
            '<details><summary>Notes</summary><textarea rows="5" data-f="notes" maxlength="1500" aria-label="Block ' + (i + 1) + ' notes">' + esc(b.notes) + '</textarea>' +
            '<div class="pair"><button type="button" class="btn" data-act="dup">Duplicate</button><button type="button" class="btn danger" data-act="remove">Remove</button></div></details></li>';
        }).join('') + '</ol>' +
        '<div class="stack"><button type="button" class="btn wide" data-act="add">Add drill block</button>' +
        '<button type="button" class="btn danger wide" data-act="delete">Delete this template</button></div>';
      status();
    }

    function load(id) { draft = FP.clone(store.plan(id)); dirty = false; keep(); draw(); }
    function commit() {
      if (!draft.name.trim()) { FP.toast('Give the template a name first.'); el.querySelector('#name').focus(); return false; }
      if (!store.savePlan(draft)) return false;
      load(draft.id);
      return true;
    }

    el.oninput = function (e) {
      var t = e.target;
      if (t.id === 'name') { draft.name = t.value; touch(); }
      else if (t.dataset.f) { draft.blocks[Number(t.closest('[data-i]').dataset.i)][t.dataset.f] = t.value; touch(); }
    };
    el.onchange = function (e) {
      if (e.target.id !== 'pick') return;
      var id = e.target.value;
      if (!dirty) { load(id); return; }
      FP.confirm('Switch without saving?', 'Your changes to "' + draft.name + '" will be lost.', 'Switch without saving', true).then(function (ok) {
        if (ok) load(id); else el.querySelector('#pick').value = draft.id;
      });
    };
    el.onclick = function (e) {
      var t = e.target.closest('[data-act]');
      if (!t) return;
      var li = t.closest('[data-i]'), i = li ? Number(li.dataset.i) : -1, list = draft.blocks, act = t.dataset.act;

      if (act === 'less' || act === 'more') {
        list[i].min = FP.clamp(list[i].min + (act === 'more' ? 1 : -1), 1, 60);
        li.querySelector('output').textContent = list[i].min + ' min';
        touch();
      } else if (act === 'up' || act === 'down') {
        var j = act === 'up' ? i - 1 : i + 1;
        list.splice(j, 0, list.splice(i, 1)[0]);
        touch(); draw();
        var row = el.querySelector('[data-i="' + j + '"]');
        row.scrollIntoView({ block: 'nearest' });
        var b = row.querySelector('[data-act="' + act + '"]');
        (b.disabled ? row.querySelector('[data-act="' + (act === 'up' ? 'down' : 'up') + '"]') : b).focus({ preventScroll: true });
      } else if (act === 'dup') {
        list.splice(i + 1, 0, Object.assign({}, list[i], { id: FP.uid('b') }));
        touch(); draw();
      } else if (act === 'remove') {
        if (list.length < 2) { FP.toast('A practice needs at least one block.'); return; }
        FP.confirm('Remove "' + list[i].name + '"?', 'It comes off this plan. Save to keep the change.', 'Remove block', true).then(function (ok) {
          if (ok) { list.splice(i, 1); touch(); draw(); }
        });
      } else if (act === 'add') {
        if (list.length >= 40) { FP.toast('40 blocks is the most one practice can have.'); return; }
        list.push(FP.newBlock());
        touch(); draw();
        var input = el.querySelector('[data-i="' + (list.length - 1) + '"] input');
        input.focus(); input.select();
      } else if (act === 'save') { if (commit()) FP.toast('Template saved'); }
      else if (act === 'save-new') {
        var was = store.plan(draft.id), before = FP.clone(draft);
        draft = FP.clone(draft);
        draft.id = FP.uid('plan');
        if (was && was.name === draft.name) draft.name = draft.name.slice(0, 55) + ' copy';
        if (commit()) FP.toast('Saved as "' + draft.name + '"'); else draft = before;
      } else if (act === 'run') FP.loadPractice(FP.cleanPlan(draft));
      else if (act === 'share') FP.sharePractice(FP.cleanPlan(draft));
      else if (act === 'delete') {
        if (store.plans().length < 2) { FP.toast('Keep at least one template.'); return; }
        FP.confirm('Delete this template?', '"' + store.plan(draft.id).name + '" will be removed from this phone.', 'Delete template', true).then(function (ok) {
          if (ok && store.deletePlan(draft.id)) { load(store.plans()[0].id); FP.toast('Template deleted'); }
        });
      }
    };
    draw();
    return null;
  };
})(window.FP);
