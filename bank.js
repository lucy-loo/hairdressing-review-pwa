(() => {
  const $ = selector => document.querySelector(selector);
  const { icon, markedList, notify } = window.studyUI;
  const output = $('#questions');
  const field = $('#bank-search');
  const status = $('#bank-results');
  const answers = $('#show-answers');
  const kinds = document.querySelectorAll('[data-kind]');
  const pager = $('.pager');
  const controls = document.querySelectorAll('[data-page]');
  const sheet = $('.answer-sheet');
  const dialog = $('#sheet-dialog');
  const grid = $('#jump-grid');
  const picker = $('#goto-page');
  const favorites = markedList('favorites');
  const attempts = new Map();
  const pageSize = 20;
  let questions = [];
  let page = 0;
  let kind = '';
  let selected = 0;
  let visible = [];
  let activeButton;
  let frame;

  const normalize = value => value.normalize('NFKC').toLowerCase().replace(/\s/g, '');
  function element(tag, value, name) {
    const node = document.createElement(tag);
    if (value) node.textContent = value;
    if (name) node.className = name;
    return node;
  }
  function action(name, symbol, label) {
    const button = element('button', '', name);
    button.type = 'button';
    button.append(icon(symbol));
    if (label) button.append(label);
    return button;
  }
  function jumpToQuestion(number) {
    if (dialog.open) dialog.close();
    const target = document.getElementById('q' + number);
    if (!target) return;
    target.scrollIntoView({ block:'start' });
    target.focus({ preventScroll:true });
    trackVisible();
  }
  function trackVisible() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const line = $('.bank-tools').getBoundingClientRect().bottom + 45;
      const current = [...output.children].find(el => el.getBoundingClientRect().bottom > line);
      const next = current && grid.querySelector('[data-target="' + current.id + '"]');
      if (next === activeButton) return;
      activeButton?.removeAttribute('aria-current');
      activeButton = next;
      activeButton?.setAttribute('aria-current', 'true');
    });
  }
  function markGrid(q, button) {
    const picked = attempts.get(q.number);
    const result = !picked ? '' : picked === q.answer ? 'right' : 'wrong';
    button.className = result;
    button.setAttribute('aria-label', '第 ' + q.number + ' 题，' + ({right:'答对',wrong:'答错'}[result] || '未答'));
  }
  function buildSheet(total, pages) {
    $('#range-label').textContent = total ? '共 ' + total.toLocaleString('zh-CN') + ' 题' : '暂无题目';
    const options = Array.from({length: pages}, (_, i) => new Option('第 ' + (i + 1) + ' / ' + pages + ' 页', i));
    picker.replaceChildren(...options);
    picker.value = page;
    picker.disabled = pages < 2;
    grid.replaceChildren(...visible.map(q => {
      const button = element('button', String(q.number));
      button.type = 'button';
      button.dataset.target = 'q' + q.number;
      markGrid(q, button);
      button.addEventListener('click', () => jumpToQuestion(q.number));
      return button;
    }));
    trackVisible();
    $('.show-sheet').disabled = !total;
    for (const button of controls) button.disabled = button.dataset.page === 'previous' ? page === 0 : page >= pages-1;
    $('#page-number').textContent = (page+1) + ' / ' + pages;
    pager.hidden = pages < 2;
    $('.sheet-pager').hidden = pages < 2;
    $('.sheet-key').hidden = !total;
  }

  function questionCard(q) {
    const card = element('article', '', 'question panel' + (q.number === selected ? ' target' : ''));
    card.id = 'q' + q.number;
    card.tabIndex = -1;
    const heading = element('header');
    const number = element('span', '第 ' + q.number + ' 题', 'question-number');
    const type = element('span', q.type+'题', 'question-kind ' + (q.type==='单选'?'blue':'teal'));
    const favorite = action('favorite','star');
    function updateStar() {
      const active = favorites.has(q.number);
      favorite.setAttribute('aria-pressed', String(active));
      favorite.title = (active ? '取消收藏第 ' : '收藏第 ') + q.number + ' 题';
      favorite.setAttribute('aria-label', favorite.title);
    }
    updateStar();
    favorite.addEventListener('click', () => {
      const saved = favorites.toggle(q.number);
      updateStar();
      notify(saved ? '已收藏第 ' + q.number + ' 题' : '已取消收藏');
      if (kind === '收藏' && !saved) render();
    });
    heading.append(type, number, favorite);
    const title = element('h2', q.question);
    title.id = 'title-' + q.number;
    const list = element('ul', '', 'choices');
    const max = Math.max(...q.options.map(option => option.length));
    if (max <= 5) list.classList.add('compact');
    else if (max <= 12) list.classList.add('medium');
    list.setAttribute('aria-labelledby',title.id);
    const detail = element('details', '', 'answer');
    const summary = element('summary');
    const answerText = q.answer + ' · ' + q.options[q.answer.charCodeAt(0)-65];
    const solution = element('p', answerText, 'solution');
    const bottom = element('div','','response');
    const feedback = element('span','','feedback');
    feedback.setAttribute('role','status');
    const retry = action('retry','retry','重做');
    const link = element('a','看考点','point-link');
    link.href = './coverage.html#point-'+q.number;
    link.append(icon('forward'));
    detail.append(summary, solution);
    bottom.append(detail,feedback,retry,link);

    function paint() {
      const picked = attempts.get(q.number);
      const correct = picked === q.answer;
      summary.replaceChildren(icon(detail.open ? 'eye-off':'eye'), detail.open ? '收起答案':'查看答案');
      for (const button of list.querySelectorAll('button')) {
        const selected = button.value === picked;
        const key = button.value === q.answer;
        button.setAttribute('aria-pressed', String(selected));
        button.classList.toggle('right', detail.open && key);
        button.classList.toggle('wrong', detail.open && selected && !key);
        button.querySelector('.icon')?.remove();
        if (detail.open && (key || selected)) button.append(icon(key?'tick':'cross'));
      }
      feedback.hidden = !picked || !detail.open;
      feedback.className = 'feedback ' + (correct ? 'right':'wrong');
      const message = picked && detail.open ? (correct ? '答对了' : '答错了') : '';
      if (feedback.textContent !== message) feedback.textContent = message;
      retry.hidden = !picked;
      link.hidden = !!picked;
    }
    function choose(value) {
      if (value) attempts.set(q.number, value);
      else attempts.delete(q.number);
      detail.open = !!value || answers.checked;
      paint();
      markGrid(q, grid.querySelector('[data-target="'+card.id+'"]'));
    }
    for (const [index, option] of q.options.entries()) {
      const char = String.fromCharCode(65 + index);
      const row = element('li');
      const choice = element('button','','choice');
      choice.type = 'button';
      choice.value = char;
      choice.append(element('span',char,'letter'),element('span',option,'value'));
      choice.addEventListener('click', () => choose(char));
      row.append(choice);
      list.append(row);
    }
    retry.addEventListener('click', () => {
      choose(null);
      list.querySelector('button').focus({preventScroll:true});
    });
    detail.open = answers.checked || attempts.has(q.number);
    detail.addEventListener('toggle', paint);
    paint();
    card.append(heading,title,list,bottom);
    return card;
  }

  function render() {
    const query = normalize(field.value);
    const number = query.match(/^(?:#|第)?0*([0-9]+)(?:题)?$/)?.[1];
    const matches = questions.filter(row => (!kind || (kind === '收藏' ? favorites.has(row.number) : kind === row.type))
      && (!query || (number ? row.number === Number(number) : row.search.includes(query))));
    const total = matches.length;
    const pages = Math.max(1, Math.ceil(total / pageSize));
    page = Math.max(0, Math.min(page, pages-1));
    const start = page * pageSize;
    visible = matches.slice(start, start+pageSize);
    for (const button of kinds) button.setAttribute('aria-pressed', String(button.dataset.kind === kind));
    status.textContent = total ? '共 ' + total.toLocaleString('zh-CN') + ' 题，显示第 ' + (start+1) + '–' + (start+visible.length) + ' 条' : '没有符合条件的题目';
    status.classList.toggle('visually-hidden', (!query && !kind) || !total);
    if (total) {
      output.replaceChildren(...visible.map(questionCard));
    } else {
      const empty = element('div', '', 'panel empty');
      const star = !query && kind === '收藏';
      const button = element('button', '查看全部题目');
      button.type = 'button';
      button.addEventListener('click', () => {
        kind = field.value = '';
        reset();
      });
      empty.append(icon(star?'star':'search'),
        element('h2',star?'还没有收藏':'没有找到题目'),
        element('p',star?'点题目右上角的星标，方便下次复习。':'试试其他关键词，或切换到全部题型。'),button);
      output.replaceChildren(empty);
    }
    buildSheet(total,pages);
  }
  function clearHash() {
    selected = 0;
    if (location.hash.startsWith('#q')) history.replaceState(null,'',location.pathname+location.search);
  }
  function reset() {
    clearHash();
    page = 0;
    const column = $('.question-column');
    const bar = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--bar'),10);
    const scrolled = column.getBoundingClientRect().top < bar;
    render();
    if (scrolled) column.scrollIntoView({block:'start'});
  }
  function changePage(n) {
    if (dialog.open) dialog.close();
    clearHash();
    page = n;
    render();
    $('.question-column').scrollIntoView({block:'start'});
    output.firstElementChild?.focus({preventScroll:true});
  }
  function jumpToHash() {
    const number = Number(location.hash.match(/^#q(\d+)$/)?.[1] || 0);
    if (number < 1 || number > questions.length) return false;
    selected = number;
    kind = field.value = '';
    page = Math.floor((number - 1) / pageSize);
    render();
    requestAnimationFrame(() => jumpToQuestion(number));
    return true;
  }

  function init(data) {
    questions = data.map(row => ({...row,search:normalize([row.question,...row.options].join(' '))}));
    $('#bank-search-form').addEventListener('submit', event => {
      event.preventDefault();
      reset();
      field.blur();
    });
    field.addEventListener('input',reset);
    for (const button of kinds) button.addEventListener('click', () => {
      kind = button.dataset.kind;
      reset();
    });
    answers.addEventListener('change',() => {
      const current = activeButton && document.getElementById(activeButton.dataset.target);
      const before = current?.getBoundingClientRect().top;
      for (const detail of output.querySelectorAll('details')) detail.open = answers.checked;
      if (current) scrollBy(0, current.getBoundingClientRect().top - before);
    });
    for (const button of controls) button.addEventListener('click', () => {
      changePage(page + (button.dataset.page === 'previous' ? -1 : 1));
    });
    picker.addEventListener('change', () => changePage(Number(picker.value)));
    $('.show-sheet').addEventListener('click', () => {
      dialog.append(sheet);
      dialog.showModal();
    });
    $('.close-sheet').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => $('#sheet-dock').append(sheet));
    const desktop = matchMedia('(min-width: 881px)');
    desktop.addEventListener('change', () => { if (desktop.matches && dialog.open) dialog.close(); });
    addEventListener('hashchange',jumpToHash);
    addEventListener('scroll',trackVisible,{passive:true});
    addEventListener('resize',trackVisible);
    if (!jumpToHash()) render();
  }

  fetch('./questions.json').then(response => {
    if (!response.ok) throw Error('题库加载失败');
    return response.json();
  }).then(init).catch(() => {
    status.classList.remove('visually-hidden');
    status.textContent = '题库没有加载成功，请联网后重试。';
    const retry = element('button','重新加载','primary');
    retry.addEventListener('click', () => location.reload());
    output.append(retry);
  });
})();
