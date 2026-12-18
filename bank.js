(() => {
  const output = document.querySelector('#questions');
  if (!output) return;
  const SEARCH = document.querySelector('#bank-search');
  const FORM = document.querySelector('#bank-search-form');
  const STATUS = document.querySelector('#bank-results');
  const ANSWERS = document.querySelector('#show-answers');
  const PAGER = document.querySelector('.pager');
  const PREVIOUS = PAGER.querySelector('[data-page="previous"]');
  const NEXT = PAGER.querySelector('[data-page="next"]');
  const KINDS = document.querySelectorAll('[data-kind]');
  const PAGE_SIZE = 20;
  let list = [];
  let page = 0;
  let type = '';
  let selected = 0;

  const normalize = value => value.normalize('NFKC').toLowerCase().replace(/\s/g, '');
  function textNode(tag, value, className) {
    const node = document.createElement(tag);
    node.textContent = value;
    if (className) node.className = className;
    return node;
  }

  function questionCard(question) {
    const card = document.createElement('article');
    card.id = 'q' + question.number;
    card.className = question.number === selected ? 'question target' : 'question';
    const title = document.createElement('h2');
    title.append(textNode('span', question.number + '.', 'question-number'), textNode('span', question.question));
    const options = document.createElement('ul');
    for (const [index, option] of question.options.entries()) {
      const row = document.createElement('li');
      row.append(textNode('span', String.fromCharCode(65 + index) + '.'), textNode('span', option));
      options.append(row);
    }
    const answer = document.createElement('details');
    const key = question.answer.charCodeAt(0) - 65;
    answer.open = ANSWERS.checked;
    answer.append(textNode('summary', '查看答案'), textNode('p', question.answer + ' · ' + question.options[key]));
    card.append(title, textNode('p', question.type + '题', 'question-kind'), options, answer);
    return card;
  }

  function render() {
    const query = normalize(SEARCH.value.trim());
    const number = query.match(/^(?:#|第)?0*([0-9]+)(?:题)?$/)?.[1];
    const matches = list.filter(row => (!type || row.type === type)
      && (!query || (number ? row.number === Number(number) : row.search.includes(query))));
    const pageCount = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
    page = Math.max(0, Math.min(page, pageCount - 1));
    const start = page * PAGE_SIZE;
    const visible = matches.slice(start, start + PAGE_SIZE);
    STATUS.textContent = matches.length
      ? '找到 ' + matches.length + ' 题 · 当前显示第 ' + (start + 1) + '–' + (start + visible.length) + ' 条'
      : '没有找到符合条件的题目';
    output.replaceChildren(...visible.map(questionCard));
    PAGER.hidden = pageCount === 1;
    PREVIOUS.disabled = page === 0;
    NEXT.disabled = page >= pageCount - 1;
    document.querySelector('#page-number').textContent = (page + 1) + ' / ' + pageCount;
  }

  function updateKind() {
    for (const button of KINDS) button.setAttribute('aria-pressed', String(button.dataset.kind === type));
  }

  function reset() {
    selected = 0;
    if (location.hash.startsWith('#q')) history.replaceState(null, '', location.pathname + location.search);
    page = 0;
    render();
  }

  function jumpToHash() {
    const number = Number(location.hash.match(/^#q(\d+)$/)?.[1] || 0);
    if (!Number.isInteger(number) || number < 1 || number > list.length) return;
    selected = number;
    type = '';
    SEARCH.value = '';
    page = Math.floor((number - 1) / PAGE_SIZE);
    updateKind();
    render();
    requestAnimationFrame(() => document.getElementById('q' + number)?.scrollIntoView({block: 'start'}));
  }

  function init() {
    FORM.addEventListener('submit', event => {
      event.preventDefault();
      reset();
      SEARCH.blur();
    });
    SEARCH.addEventListener('input', reset);
    for (const button of KINDS) {
      button.addEventListener('click', () => {
        type = button.dataset.kind;
        updateKind();
        reset();
      });
    }
    ANSWERS.addEventListener('change', () => {
      for (const details of output.querySelectorAll('details')) details.open = ANSWERS.checked;
    });
    for (const button of [PREVIOUS, NEXT]) {
      button.addEventListener('click', () => {
        page += button === PREVIOUS ? -1 : 1;
        render();
        STATUS.scrollIntoView({block: 'center'});
      });
    }
    window.addEventListener('hashchange', jumpToHash);
    render();
    jumpToHash();
  }

  fetch('./questions.json')
    .then(response => {
      if (!response.ok) throw new Error('题库加载失败');
      return response.json();
    })
    .then(data => {
      list = data.map(row => ({...row, search: normalize([row.question, ...row.options].join(' '))}));
      init();
    })
    .catch(() => {
      STATUS.textContent = '题库没有加载成功。请联网后重新打开。';
      const retry = textNode('button', '重新加载', 'search-submit');
      retry.type = 'button';
      retry.addEventListener('click', () => location.reload());
      output.append(retry);
    });
})();
