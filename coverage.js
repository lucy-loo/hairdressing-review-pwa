(() => {
  const field = document.querySelector('#coverage-search');
  const filter = document.querySelector('#coverage-type');
  const status = document.querySelector('#coverage-count');
  const intro = status.textContent;
  const toggle = document.querySelector('#toggle-groups');
  const empty = document.querySelector('.coverage-empty');
  const groups = [...document.querySelectorAll('.coverage-topic')];
  const sections = [...document.querySelectorAll('.point-section')];
  const byId = new Map();
  const norm = text => text.normalize('NFKC').toLowerCase().replace(/[\s，。、“”「」,？?（）()]/g, '');
  const entries = [...document.querySelectorAll('.coverage-point')].map(node => {
    const entry = {
      node, topic:node.dataset.topic,
      ids:node.dataset.numbers.split(','),
      text:norm([...node.querySelectorAll('.point-stem,.point-answer,.variant p')].map(el=>el.textContent).join('|')),
      section:node.closest('.point-section'),
      group:node.closest('.coverage-topic')
    };
    for (const id of entry.ids) byId.set(id,entry);
    return entry;
  });
  let beforeSearch;
  let selected;
  function clearSelection() {
    if (!selected) return;
    const { node, detail, open, ref } = selected;
    node.classList.remove('selected');
    detail.open = open;
    ref?.removeAttribute('aria-current');
    ref?.closest('.variant').classList.remove('matched');
    selected = null;
  }
  function highlight(id, entry) {
    const node = entry.node;
    const ref = node.querySelector('.refs a[href$="#q' + id + '"]');
    const detail = node.querySelector('.variants');
    selected = {node, detail, open:detail.open, ref};
    entry.group.open = true;
    node.classList.add('selected');
    ref?.setAttribute('aria-current','true');
    ref?.closest('.variant').classList.add('matched');
    detail.open = true;
  }
  function updateToggle() {
    const visible = groups.filter(g => !g.hidden);
    toggle.hidden = !visible.length;
    const all = visible.every(g => g.open);
    toggle.textContent = visible.length === 1 ? (all?'收起专题':'展开专题') : (all?'全部收起':'全部展开');
  }
  function render(resetLocation = true) {
    if (resetLocation && location.hash.startsWith('#point-')) {
      history.replaceState(null,'',location.pathname+location.search);
    }
    clearSelection();
    const term = norm(field.value);
    const number = term.match(/^(?:#|第)?0*([0-9]+)(?:题)?$/)?.[1];
    const active = Boolean(term || filter.value);
    if (active && !beforeSearch) beforeSearch = groups.map(group => group.open);
    const visibleSections = new Set();
    const totals = new Map(groups.map(group=>[group,{points:0,ids:0}]));
    let points = 0;
    let questions = 0;
    for (const entry of entries) {
      const show = (!filter.value || entry.topic === filter.value)
        && (!term || (number ? byId.get(number) === entry : entry.text.includes(term)));
      entry.node.hidden = !show;
      if (!show) continue;
      visibleSections.add(entry.section);
      const current = totals.get(entry.group);
      current.points++;
      current.ids += entry.ids.length;
      points++;
      questions += entry.ids.length;
      if (number) highlight(number,entry);
    }
    for (const section of sections) section.hidden = !visibleSections.has(section);
    groups.forEach((group,index) => {
      const summary = totals.get(group);
      group.hidden = !summary.points;
      group.querySelector('.group-count').textContent = summary.points + ' 个考点 · ' + summary.ids + ' 题';
      if (active) group.open = !group.hidden;
      else if (beforeSearch) group.open = beforeSearch[index];
    });
    if (!active) beforeSearch = undefined;
    status.textContent = !active ? intro : !points ? '没有匹配的考点' :
      number ? '第 ' + number + ' 题 · 同组共 ' + questions + ' 题' :
      points + ' 个考点 · 关联 ' + questions + ' 题';
    empty.hidden = points !== 0;
    updateToggle();
  }
  function search() {
    const top = document.querySelector('.coverage-shell');
    const pinned = top.getBoundingClientRect().top < parseInt(getComputedStyle(document.documentElement).getPropertyValue('--bar'),10);
    render();
    if (pinned) top.scrollIntoView({block:'start'});
  }
  function jump() {
    const id = location.hash.match(/^#point-(\d+)$/)?.[1];
    const entry = byId.get(id);
    if (!entry) return;
    field.value = filter.value = '';
    render(false);
    highlight(id, entry);
    requestAnimationFrame(() => entry.node.scrollIntoView({block:'start'}));
  }

  for (const group of groups) group.addEventListener('toggle', updateToggle);
  toggle.addEventListener('click', () => {
    const visible = groups.filter(g=>!g.hidden);
    const open = !visible.every(g=>g.open);
    for (const group of visible) group.open = open;
    updateToggle();
  });
  field.form.addEventListener('submit',event=>{
    event.preventDefault();
    search();
    field.blur();
  });
  field.addEventListener('input',search);
  filter.addEventListener('change',search);
  empty.querySelector('button').addEventListener('click', () => {
    field.value = filter.value = '';
    search();
    field.focus();
  });
  addEventListener('hashchange',jump);
  updateToggle();
  jump();
})();
