// 搜索页逻辑：读取构建时生成的 window.SEARCH_DATA，在标题、摘要和标签里查找关键词。
(function () {
  var data = window.SEARCH_DATA || [];
  // 脚本位于站点根目录的 assets/ 下，由此得到根目录地址，服务器和本地文件两种打开方式都能用
  var base = ((document.currentScript && document.currentScript.src) || '').replace(/assets\/search\.js$/, '');
  var form = document.getElementById('search-form');
  var input = document.getElementById('search-input');
  var status = document.getElementById('search-status');
  var list = document.getElementById('search-results');
  var empty = document.getElementById('search-empty');
  var emptyQuery = document.getElementById('search-empty-query');
  if (!form || !input || !status || !list || !empty || !emptyQuery) return;

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  // 把命中的关键词包进 <mark>；用 DOM 节点拼接，不拼 HTML 字符串
  function highlight(text, terms) {
    var frag = document.createDocumentFragment();
    var lower = text.toLowerCase();
    var ranges = [];
    terms.forEach(function (term) {
      var from = 0;
      var at;
      while ((at = lower.indexOf(term, from)) !== -1) {
        ranges.push([at, at + term.length]);
        from = at + term.length;
      }
    });
    ranges.sort(function (a, b) { return a[0] - b[0]; });

    var merged = [];
    ranges.forEach(function (range) {
      var last = merged[merged.length - 1];
      if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1]);
      else merged.push(range.slice());
    });

    var pos = 0;
    merged.forEach(function (range) {
      if (range[0] > pos) frag.appendChild(document.createTextNode(text.slice(pos, range[0])));
      frag.appendChild(el('mark', null, text.slice(range[0], range[1])));
      pos = range[1];
    });
    if (pos < text.length) frag.appendChild(document.createTextNode(text.slice(pos)));
    return frag;
  }

  function resultItem(item, terms) {
    var li = el('li');

    var meta = el('div', 'search-meta');
    meta.appendChild(el('time', null, item.date));
    meta.appendChild(el('span', 'search-cat', item.category));
    li.appendChild(meta);

    var title = el('h3');
    var link = el('a');
    link.href = base + item.url;
    link.appendChild(highlight(item.title, terms));
    title.appendChild(link);
    li.appendChild(title);

    var excerpt = el('p');
    excerpt.appendChild(highlight(item.excerpt, terms));
    li.appendChild(excerpt);

    var tags = el('div', 'tags');
    item.tags.forEach(function (tag) {
      var tagLink = el('a', null, tag);
      tagLink.href = base + 'search/index.html?q=' + encodeURIComponent(tag);
      tags.appendChild(tagLink);
    });
    li.appendChild(tags);

    return li;
  }

  function render(query) {
    var trimmed = query.trim();
    var terms = trimmed.toLowerCase().split(/\s+/).filter(Boolean);
    list.textContent = '';

    if (!terms.length) {
      status.textContent = '共收录 ' + data.length + ' 篇文章，输入关键词开始搜索。';
      empty.hidden = true;
      return;
    }

    var hits = data.filter(function (item) {
      var hay = (item.title + '\n' + item.excerpt + '\n' + item.tags.join(' ')).toLowerCase();
      return terms.every(function (term) { return hay.indexOf(term) !== -1; });
    });

    status.textContent = '找到 ' + hits.length + ' 篇与「' + trimmed + '」相关的文章';
    empty.hidden = hits.length > 0;
    if (!hits.length) emptyQuery.textContent = trimmed;
    hits.forEach(function (item) { list.appendChild(resultItem(item, terms)); });
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    var query = input.value;
    var url = base + 'search/index.html?q=' + encodeURIComponent(query.trim());
    // 本地文件方式打开时不能改写地址栏，服务器方式下才同步网址
    if (location.protocol !== 'file:' && location.href !== url) history.replaceState(null, '', url);
    render(query);
  });

  input.addEventListener('input', function () { render(input.value); });

  var initial = new URLSearchParams(location.search).get('q') || '';
  input.value = initial;
  render(initial);
  input.focus();
})();
