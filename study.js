(() => {
  const { icon, markedList, notify } = window.studyUI;
  for (const button of document.querySelectorAll('[data-recall-toggle]')) {
    const scope = button.closest('[data-recall-scope]');
    const cards = [...scope.querySelectorAll('details.recall')];
    function label() {
      const show = cards.some(card => card.open);
      if (button.dataset.shown === String(show)) return;
      button.dataset.shown = String(show);
      button.replaceChildren(icon(show?'eye-off':'eye'), show?'收起答案':'展开答案');
    }
    button.hidden = false;
    label();
    for (const card of cards) card.addEventListener('toggle',label);
    button.addEventListener('click', () => {
      const open = !cards.some(card => card.open);
      for (const card of cards) card.open = open;
      label();
    });
  }

  let questionRequest;
  let questionsById;
  function loadQuestions() {
    if (questionsById) return Promise.resolve(questionsById);
    if (!questionRequest) {
      questionRequest = fetch('./questions.json')
        .then(response => {
          if (!response.ok) throw new Error('HTTP ' + response.status);
          return response.json();
        })
        .then(list => {
          questionsById = new Map(list.map(question => [String(question.number), question]));
          return questionsById;
        })
        .catch(error => {
          questionRequest = undefined;
          throw error;
        });
    }
    return questionRequest;
  }

  function node(tag, text, className) {
    const element = document.createElement(tag);
    if (text) element.textContent = text;
    if (className) element.className = className;
    return element;
  }

  function questionCard(question) {
    const card = node('article', '', 'ref-card');
    const header = node('header', '', 'ref-card-head');
    header.append(
      node('span', '第 ' + question.number + ' 题', 'ref-card-number'),
      node('span', question.type + '题', 'ref-card-kind ' + (question.type === '判断' ? 'teal' : 'blue'))
    );
    const answer = node('span', '', 'ref-card-answer');
    answer.append(
      node('span', '题库答案'),
      node('strong', question.answer + ' · ' + question.options[question.answer.charCodeAt(0) - 65])
    );
    header.append(answer);
    const options = node('ol', '', 'ref-card-options');
    const answerIndex = question.answer.charCodeAt(0) - 65;
    for (const [index, option] of question.options.entries()) {
      const item = node('li', '', index === answerIndex ? 'correct' : '');
      item.append(
        node('span', String.fromCharCode(65 + index), 'ref-option-key'),
        node('span', option, 'ref-option-text')
      );
      if (index === answerIndex) item.append(node('span', '答案', 'ref-option-answer'));
      options.append(item);
    }
    card.append(header, node('p', question.question, 'ref-card-stem'), options);
    return card;
  }

  let panelNumber = 0;
  for (const refs of document.querySelectorAll('.notes-page .refs')) {
    const items = [...refs.querySelectorAll('a[href*="#q"]')]
      .map(link => {
        const id = link.hash.match(/^#q(\d+)$/)?.[1];
        return id ? { id: String(Number(id)), link } : null;
      })
      .filter(Boolean);
    if (!items.length) continue;

    const panel = node('div', '', 'refs-panel');
    panel.id = 'refs-panel-' + (++panelNumber);
    panel.hidden = true;
    const parent = refs.parentElement;
    (parent?.tagName === 'P' ? parent : refs).insertAdjacentElement('afterend', panel);

    const opened = new Map();
    const opening = new Set();
    let notice;
    const item = id => items.find(entry => entry.id === id);
    const allOpen = () => items.every(entry => opened.has(entry.id));
    const clearNotice = () => {
      notice?.remove();
      notice = undefined;
    };
    const showNotice = (text, state = 'loading') => {
      if (!notice) {
        notice = node('p', '', 'refs-notice');
        notice.setAttribute('role', 'status');
        panel.prepend(notice);
      }
      notice.className = 'refs-notice ' + state;
      notice.textContent = text;
      panel.hidden = false;
    };
    const updateControls = () => {
      for (const entry of items) {
        entry.link.setAttribute('aria-expanded', String(opened.has(entry.id)));
        entry.link.setAttribute('aria-controls', panel.id);
      }
      groupToggle.setAttribute('aria-expanded', String(opened.size > 0));
      groupToggle.title = allOpen() ? '收起本组原题' : '展开本组全部原题';
      panel.hidden = !opened.size && !notice;
    };
    const appendQuestion = (id, question) => {
      if (opened.has(id)) return;
      const card = questionCard(question);
      opened.set(id, card);
      panel.append(card);
    };
    const openQuestion = async id => {
      if (opened.has(id) || opening.has(id)) return;
      opening.add(id);
      item(id).link.setAttribute('aria-busy', 'true');
      try {
        if (!questionsById) showNotice('正在展开原题…');
        const questions = await loadQuestions();
        const question = questions.get(id);
        if (!question) showNotice('未找到第 ' + id + ' 题', 'error');
        else {
          appendQuestion(id, question);
          clearNotice();
        }
      } catch {
        showNotice('暂时无法加载原题，请检查网络后再试', 'error');
      } finally {
        opening.delete(id);
        item(id).link.removeAttribute('aria-busy');
        updateControls();
      }
    };
    const closeQuestion = id => {
      opened.get(id)?.remove();
      opened.delete(id);
    };

    const groupToggle = node('button', '原题', 'refs-toggle');
    groupToggle.type = 'button';
    groupToggle.setAttribute('aria-controls', panel.id);
    const label = [...refs.childNodes].find(child => child.nodeType === Node.TEXT_NODE && child.textContent.includes('原题'));
    label?.remove();
    refs.prepend(groupToggle);

    groupToggle.addEventListener('click', async () => {
      if (allOpen()) {
        for (const entry of items) closeQuestion(entry.id);
        updateControls();
        return;
      }
      if (groupToggle.getAttribute('aria-busy') === 'true') return;
      groupToggle.setAttribute('aria-busy', 'true');
      try {
        if (!questionsById) showNotice('正在展开原题…');
        const questions = await loadQuestions();
        for (const entry of items) {
          if (opened.has(entry.id)) continue;
          const question = questions.get(entry.id);
          if (question) appendQuestion(entry.id, question);
        }
        clearNotice();
      } catch {
        showNotice('暂时无法加载原题，请检查网络后再试', 'error');
      } finally {
        groupToggle.removeAttribute('aria-busy');
        updateControls();
      }
    });

    for (const entry of items) {
      entry.link.addEventListener('click', event => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        if (opened.has(entry.id)) {
          closeQuestion(entry.id);
          clearNotice();
          updateControls();
        } else {
          openQuestion(entry.id);
        }
      });
    }
    updateControls();
  }

  const verified = markedList('verified');
  for (const button of document.querySelectorAll('button.verified')) {
    const item = button.closest('.case');
    const display = () => {
      const done = verified.has(item.id);
      item.classList.toggle('done',done);
      button.setAttribute('aria-pressed',String(done));
      button.querySelector('span').textContent = done ? '已核对':'标为已核对';
    };
    button.hidden = false;
    display();
    button.addEventListener('click', () => {
      const saved = verified.toggle(item.id);
      display();
      notify(saved ? '已核对 · 保存在当前浏览器' : '已取消核对标记');
    });
  }

  const sections = [...document.querySelectorAll('.section-nav a')].map(link => ({
    link, section: document.querySelector(link.hash)
  }));
  let active;
  let checking = false;
  function setSection() {
    if (checking) return;
    checking = true;
    requestAnimationFrame(() => {
      checking = false;
      const y = matchMedia('(min-width:881px)').matches ? 110 : 85;
      let next = sections[0].link;
      for (const {link,section} of sections) {
        if (section.getBoundingClientRect().top <= y) next = link;
      }
      if (Math.ceil(innerHeight + scrollY) >= document.documentElement.scrollHeight) next = sections.at(-1).link;
      if (next === active) return;
      active?.removeAttribute('aria-current');
      active = next;
      active.setAttribute('aria-current','location');
    });
  }
  function reveal(hash) {
    const target = document.getElementById(hash.slice(1));
    if (!target) return;
    let current = target;
    while (current) {
      if (current.matches('details')) current.open = true;
      current = current.parentElement;
    }
    requestAnimationFrame(() => target.scrollIntoView({block:'start'}));
  }
  for (const link of document.querySelectorAll('a[href^="#"]')) {
    link.addEventListener('click', () => reveal(link.hash));
  }
  window.addEventListener('hashchange',() => reveal(location.hash));
  window.addEventListener('scroll',setSection,{passive:true});
  window.addEventListener('resize',setSection);
  document.addEventListener('toggle',setSection,true);
  reveal(location.hash);
  setSection();
})();
