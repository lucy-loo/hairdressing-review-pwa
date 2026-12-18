(() => {
  const field = document.querySelector('#coverage-search');
  if (!field) return;
  const kind = document.querySelector('#coverage-type');
  const count = document.querySelector('#coverage-count');
  const groups = Array.from(document.querySelectorAll('.coverage-topic'));
  const normalize = value => value.normalize('NFKC').toLowerCase().replace(/\s/g, '');
  const entries = Array.from(document.querySelectorAll('.coverage-point'), node => ({
    node,
    group: node.closest('.coverage-topic'),
    ids: node.dataset.numbers.split(','),
    text: normalize(node.querySelector('.point-stem').textContent + ' ' + node.querySelector('.point-answer').textContent)
  }));
  const initialOpen = new Map(groups.map(group => [group, group.open]));
  let filtering = false;

  function render() {
    const query = normalize(field.value.trim());
    const number = query.match(/^(?:#|第)?0*([0-9]+)(?:题)?$/)?.[1];
    const active = Boolean(query || kind.value);
    const matchingGroups = new Set();
    let points = 0;
    let questions = 0;

    for (const entry of entries) {
      const match = (!kind.value || entry.node.dataset.topic === kind.value)
        && (!query || (number ? entry.ids.includes(number) : entry.text.includes(query)));
      entry.node.hidden = !match;
      if (!match) continue;
      matchingGroups.add(entry.group);
      points++;
      questions += entry.ids.length;
    }
    for (const group of groups) {
      group.hidden = !matchingGroups.has(group);
      if (active && !group.hidden) group.open = true;
      if (!active && filtering) group.open = initialOpen.get(group);
    }
    filtering = active;
    count.textContent = points ? points + ' 个条目 · 覆盖 ' + questions + ' 题' : '没有找到对应考点';
  }
  field.form.addEventListener('submit', event => {
    event.preventDefault();
    render();
    field.blur();
  });
  field.addEventListener('input', render);
  kind.addEventListener('change', render);
  const id = location.hash.match(/^#point-(\d+)$/)?.[1];
  if (id) {
    const match = entries.find(entry => entry.ids.includes(id));
    if (match) {
      match.group.open = true;
      requestAnimationFrame(() => match.node.scrollIntoView({block: 'start'}));
    }
  }
})();
