/* ==================================================================
 * 云书房 · 图书管理台 —— UI 逻辑 (app.js)
 * ------------------------------------------------------------------
 * 面向普通用户：不暴露 HTTP 方法 / 路径 / mode 等接口术语，
 * 但完整覆盖 OpenAPI 定义中的业务功能与全部响应字段。
 *
 * 分层：store.js（数据）→ app.js（视图 / 交互 / 状态）
 * 目录：
 *   ① 工具与图标      ② 运行时状态     ③ 反馈（Toast / 抽屉 / 确认框）
 *   ④ 导航与页面骨架  ⑤ 通用状态渲染  ⑥ 表单控件与校验
 *   ⑦ 工作台          ⑧ 图书管理      ⑨ 分类管理
 *   ⑩ 写入 / 批量操作 ⑪ 关联浏览与设置 ⑫ 事件与初始化
 * ================================================================== */
(function () {
  'use strict';

  var S = window.Store;
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var esc = function (v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var money = function (n) { return '¥' + (Number(n) || 0).toFixed(2); };
  var fmtDate = function (s) {
    if (!s) return '—';
    var d = new Date(s);
    if (isNaN(d.getTime())) return esc(s);
    return d.toLocaleString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  };
  var attr = function (v) { return esc(v); };

  /* ==================== ① 工具与图标 ==================== */
  var PATH = {
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    book: '<path d="M12 6.6C9.9 4.9 7.1 4.3 3 4.6v13.8c4.1-.3 6.9.3 9 2 2.1-1.7 4.9-2.3 9-2V4.6c-4.1-.3-6.9.3-9 2Z"/><path d="M12 6.6v13.8"/>',
    folder: '<path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h4l2 2h7A2.5 2.5 0 0 1 21 9.5v7a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5Z"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/><path d="m3 17 9 5 9-5"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13"/><path d="M3 6h.01M3 12h.01M3 18h.01"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16 9"/>',
    alert: '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 2.4 17.5A2 2 0 0 0 4.1 20.5h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/>',
    inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.4 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.4-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.8 1.1Z"/>',
    refresh: '<path d="M3 12a9 9 0 0 1 15.5-6.2L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15.5 6.2L3 16"/><path d="M3 21v-5h5"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    send: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    stack: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    warning: '<path d="M12 9v4M12 17h.01"/><circle cx="12" cy="12" r="9"/>',
    chevron: '<path d="m9 18 6-6-6-6"/>',
    sort: '<path d="M3 6h18M6 12h12M10 18h4"/>',
    spark: '<path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>'
  };
  var icon = function (k, cls) {
    return '<svg' + (cls ? ' class="' + cls + '"' : '') + ' viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (PATH[k] || '') + '</svg>';
  };

  /* ==================== ② 运行时状态 ==================== */
  var state = {
    route: 'dashboard',
    pending: null,
    books: { page: 1, page_size: 10 },
    cats: { page: 1, page_size: 10 },
    shelf: { join: 'left', paged: true, page: 1, page_size: 6 },
    catalog: { join: 'left', paged: true, page: 1, page_size: 10 },
    report: { paged: true, page: 1, page_size: 10 },
    cache: { cats: [], catsError: null, counts: {} },
    totals: { books: null, cats: null }
  };
  var retryMap = {};        // 区域 id -> 重新加载函数（错误态「重试」入口）
  var confirmMap = {};      // 确认框 id -> 确认回调
  var actions = {};         // data-act 分发表（后续分段 Object.assign 追加）
  var batchDraft = { kind: 'book', rows: 2 };

  function catName(id) {
    if (id === null || id === undefined || id === '') return '未分类';
    var hit = state.cache.cats.filter(function (c) { return String(c.id) === String(id); })[0];
    return hit ? hit.name : ('分类 #' + id);
  }
  function catOptions(selected, mode) {
    var html = mode === 'edit'
      ? '<option value="">保持不变</option><option value="__null__">不关联分类（清除）</option>'
      : '<option value="">不关联分类</option>';
    state.cache.cats.forEach(function (c) {
      html += '<option value="' + attr(c.id) + '"' + (String(selected) === String(c.id) ? ' selected' : '') + '>' + esc(c.name) + '</option>';
    });
    return html;
  }
  function fillCategorySelects() {
    $$('select[data-cat-select]').forEach(function (sel) {
      var keep = sel.value;
      var mode = sel.getAttribute('data-mode') || 'filter';
      if (mode === 'filter') {
        var first = sel.querySelector('option[value=""]');
        var label = first ? first.textContent : '全部分类';
        sel.innerHTML = '<option value="">' + esc(label) + '</option>' + state.cache.cats.map(function (c) {
          return '<option value="' + attr(c.id) + '">' + esc(c.name) + '</option>';
        }).join('');
      } else {
        sel.innerHTML = catOptions(keep, mode);
      }
      sel.value = keep;
    });
  }
  async function ensureCats(force) {
    if (!force && state.cache.cats.length && !state.cache.catsError) return;
    try {
      var r = await S.api.listCategories({ page: 1, page_size: 100 });
      state.cache.cats = (r.data && r.data.items) || [];
      state.cache.catsError = null;
      state.totals.cats = r.data ? r.data.total : null;
      fillCategorySelects();
      renderNav();
    } catch (e) {
      state.cache.catsError = e;
    }
  }

  /* ==================== ③ 反馈：Toast / 抽屉 / 确认框 ==================== */
  function toast(type, title, msg) {
    var icons = { success: 'checkCircle', error: 'alert', warning: 'warning', info: 'info' };
    var el = document.createElement('div');
    el.className = 'toast ' + type;
    el.innerHTML = icon(icons[type] || 'info') +
      '<div class="toast-copy"><strong>' + esc(title) + '</strong>' + (msg ? '<span>' + esc(msg) + '</span>' : '') + '</div>' +
      '<button class="icon-btn" type="button" aria-label="关闭提示">' + icon('x') + '</button>';
    el.querySelector('button').addEventListener('click', function () { el.remove(); });
    $('#toasts').appendChild(el);
    setTimeout(function () { el.style.opacity = '0'; el.style.transform = 'translateX(12px)'; setTimeout(function () { el.remove(); }, 220); }, type === 'error' ? 6000 : 3600);
  }

  function setConn(kind, title, hint) {
    var dot = $('#connDot');
    if (!dot) return;
    dot.className = 'conn-dot' + (kind === 'error' ? ' is-error' : kind === 'loading' ? ' is-loading' : '');
    $('#connTitle').textContent = title;
    $('#connHint').textContent = hint;
  }
  function syncConnBase() {
    if (S.config.mock) {
      setConn('ok', '演示数据', '无需连接后端即可体验');
    } else {
      var host = String(S.config.baseUrl || '').replace(/^https?:\/\//, '').replace(/\/$/, '');
      setConn('ok', '已配置后端', host || '未填写地址');
    }
  }
  function markRequestError(err) {
    setConn('error', err.isNetwork ? '连接失败' : '请求异常',
      err.isNetwork ? '请检查地址与跨域设置' : ('HTTP ' + err.status));
  }

  function closeOverlay() {
    $('#overlayRoot').innerHTML = '';
    confirmMap = {};
  }
  function openDrawer(opts) {
    $('#overlayRoot').innerHTML =
      '<div class="overlay" data-act="close-overlay"></div>' +
      '<aside class="drawer' + (opts.wide ? ' wide' : '') + '" role="dialog" aria-modal="true" aria-label="' + attr(opts.title) + '">' +
        '<div class="drawer-head"><div><h2>' + esc(opts.title) + '</h2><p>' + esc(opts.subtitle || '') + '</p></div>' +
        '<button class="icon-btn" type="button" data-act="close-overlay" aria-label="关闭">' + icon('x') + '</button></div>' +
        '<div class="drawer-body" id="drawerBody">' + opts.body + '</div>' +
        '<div class="drawer-foot" id="drawerFoot">' + (opts.foot || '') + '</div>' +
      '</aside>';
  }
  function drawerAlert(err, retryAct, retryLabel) {
    var box = $('#drawerAlert');
    if (!box) return;
    box.innerHTML = '<div class="inline-alert">' + icon('alert') +
      '<div><strong>' + esc(err.message) + '</strong><br>' +
      '<span>' + esc(err.isNetwork ? '请检查连接设置，或切换到演示模式。' : '服务端返回 HTTP ' + err.status + '。') + '</span>' +
      (retryAct ? '<br><button class="btn btn-sm" style="margin-top:8px" type="button" data-act="' + attr(retryAct) + '">' + icon('refresh') + esc(retryLabel || '重试提交') + '</button>' : '') +
      '</div></div>';
  }
  function openConfirm(opts) {
    var id = 'c' + Date.now();
    confirmMap[id] = opts.onConfirm;
    var danger = opts.danger !== false;
    $('#overlayRoot').innerHTML =
      '<div class="overlay" data-act="close-overlay"></div>' +
      '<div class="modal" role="alertdialog" aria-modal="true">' +
        '<div class="modal-head"><div class="modal-icon' + (danger ? '' : ' neutral') + '">' + icon(danger ? 'alert' : 'info') + '</div>' +
        '<div><h2>' + esc(opts.title) + '</h2><p>' + esc(opts.subtitle || '') + '</p></div></div>' +
        '<div class="modal-body">' + (opts.body || '') +
        (opts.requireCheck ? '<label class="inline-check" style="margin-top:12px"><input type="checkbox" id="confirmCheck" /> 我已确认影响范围，知晓此操作不可撤销</label>' : '') +
        '</div>' +
        '<div class="modal-foot"><button class="btn" type="button" data-act="close-overlay">取消</button>' +
        '<button class="btn ' + (danger ? 'btn-danger' : 'btn-primary') + '" type="button" data-act="confirm-yes" data-id="' + id + '">' +
        esc(opts.confirmText || '确认') + '</button></div>' +
      '</div>';
  }

  /* ==================== ④ 导航与页面骨架 ==================== */
  var NAV = [
    { group: '概览', items: [{ id: 'dashboard', label: '工作台', icon: 'grid' }] },
    { group: '藏书管理', items: [
      { id: 'books', label: '图书管理', icon: 'book', count: 'books' },
      { id: 'categories', label: '分类管理', icon: 'folder', count: 'cats' }
    ] },
    { group: '关联浏览', items: [
      { id: 'shelf', label: '分类书架', icon: 'layers' },
      { id: 'catalog', label: '图书归类', icon: 'link' },
      { id: 'report', label: '书目报表', icon: 'list' }
    ] }
  ];
  var PAGE_META = {
    dashboard:  ['工作台', '藏书概况与快捷操作'],
    books:      ['图书管理', '检索、录入与维护馆藏图书'],
    categories: ['分类管理', '维护图书分类与书架结构'],
    shelf:      ['分类书架', '按分类浏览其下的全部藏书'],
    catalog:    ['图书归类', '查看每本图书所属的分类'],
    report:     ['书目报表', '书名、价格与分类的精简清单']
  };
  function renderNav() {
    $('#nav').innerHTML = NAV.map(function (g) {
      return '<div class="nav-group"><div class="nav-group-label">' + esc(g.group) + '</div>' +
        g.items.map(function (it) {
          var c = it.count ? state.totals[it.count] : null;
          return '<button class="nav-item' + (state.route === it.id ? ' active' : '') + '" type="button" data-act="nav" data-route="' + it.id + '">' +
            icon(it.icon) + '<span>' + esc(it.label) + '</span>' +
            (c != null ? '<span class="nav-count">' + esc(c) + '</span>' : '') + '</button>';
        }).join('') + '</div>';
    }).join('');
  }
  function go(route, params) {
    state.route = route;
    state.pending = params || null;
    var meta = PAGE_META[route] || PAGE_META.dashboard;
    $('#pageTitle').textContent = meta[0];
    $('#pageSubtitle').textContent = meta[1];
    document.title = meta[0] + ' · 云书房';
    renderNav();
    $('#sidebar').closest('.app').classList.remove('nav-open');
    $('#view').scrollTop = 0;
    var renders = {
      dashboard: renderDashboard, books: renderBooks, categories: renderCategories,
      shelf: renderShelf, catalog: renderCatalog, report: renderReport
    };
    (renders[route] || renderDashboard)();
  }

  function infoBtn(keys, label) {
    return '<button class="btn btn-sm btn-ghost" type="button" data-act="info" data-keys="' + attr(keys) + '" title="查看该区域使用的接口与字段">' +
      icon('info') + esc(label || '接口信息') + '</button>';
  }
  function openApiInfo(keys) {
    var rows = keys.split(',').map(function (k) { return S.endpoints[k.trim()]; }).filter(Boolean);
    var body = rows.map(function (e) {
      return '<div class="card" style="margin-bottom:12px"><div class="card-body">' +
        '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">' +
        '<span class="badge badge-brand mono">' + esc(e.method) + '</span><code class="mono" style="font-size:12px">' + esc(e.path) + '</code></div>' +
        '<div style="font-size:13px;font-weight:600;margin-bottom:8px">' + esc(e.summary) + '</div>' +
        '<div class="kv-pair"><span>请求字段</span><div style="text-align:right;max-width:78%">' + esc(e.request) + '</div></div>' +
        '<div class="kv-pair"><span>响应字段</span><div style="text-align:right;max-width:78%">' + esc(e.response) + '</div></div>' +
        '</div></div>';
    }).join('');
    openDrawer({
      title: '此区域使用的接口', subtitle: '依据 OpenAPI 3.1 定义，共 ' + rows.length + ' 个端点',
      body: body + '<div class="hint-bar" style="margin:4px 0 0">' + icon('info') +
        '<span>页面已把这些字段转成普通用户可读的文案与控件。mode / is_desc 的排序语义由后端定义，演示数据采用 0=编号、1=收录时间、2=价格或名称。</span></div>',
      foot: '<button class="btn" type="button" data-act="close-overlay">知道了</button>'
    });
  }

  /* ==================== ⑤ 通用状态渲染 ==================== */
  function bindRetry(zone, fn) { retryMap[zone] = fn; }
  function skeletonTable(rows) {
    var out = '<div class="sk-table">';
    for (var i = 0; i < (rows || 6); i++) {
      out += '<div class="sk-row"><div class="skeleton"></div>' +
        '<div class="skeleton sk-col"></div><div class="skeleton sk-col mid"></div>' +
        '<div class="skeleton sk-col short"></div><div class="skeleton sk-col short"></div></div>';
    }
    return out + '</div>';
  }
  function skeletonCards(n) {
    var out = '<div class="shelf-grid">';
    for (var i = 0; i < (n || 6); i++) out += '<div class="card"><div class="card-body"><div class="skeleton sk-line" style="width:55%"></div><div class="skeleton sk-line" style="width:85%"></div><div class="skeleton sk-line" style="width:70%"></div></div></div>';
    return out + '</div>';
  }
  function loadingHtml(kind) {
    return '<div class="state" aria-busy="true"><div class="state-icon">' + icon('refresh') + '</div>' +
      '<h3>正在加载…</h3><p>正在从服务端获取数据，请稍候</p></div>' + (kind === 'table' ? skeletonTable(6) : kind === 'cards' ? skeletonCards(6) : '');
  }
  function emptyHtml(title, desc, acts) {
    return '<div class="state"><div class="state-icon">' + icon('inbox') + '</div><h3>' + esc(title) + '</h3>' +
      '<p>' + esc(desc) + '</p><div class="state-actions">' + (acts || '') + '</div></div>';
  }
  function errorHtml(err, zone) {
    var raw = '';
    if (err.detail) raw = typeof err.detail === 'string' ? err.detail : JSON.stringify(err.detail, null, 2);
    else if (err.payload && err.payload !== err.message) raw = typeof err.payload === 'string' ? err.payload : JSON.stringify(err.payload, null, 2);
    return '<div class="state"><div class="state-icon is-error">' + icon('alert') + '</div>' +
      '<h3>' + esc(err.isNetwork ? '连接不上服务器' : '数据加载失败') + '</h3>' +
      '<p>' + esc(err.message) + '</p>' +
      (raw ? '<div class="error-detail">' + esc(raw) + '</div>' : '') +
      '<div class="state-actions">' +
      '<button class="btn btn-primary" type="button" data-act="retry" data-zone="' + attr(zone) + '">' + icon('refresh') + '重新加载</button>' +
      '<button class="btn" type="button" data-act="open-settings">' + icon('info') + '检查连接设置</button>' +
      '</div></div>';
  }
  function pagerHtml(scope, page, pageSize, total) {
    if (!total) return '';
    var pages = Math.ceil(total / pageSize);
    var btns = '';
    var start = Math.max(1, Math.min(page - 2, pages - 4));
    var end = Math.min(pages, Math.max(page + 2, 5));
    if (start > 1) btns += '<button type="button" data-act="page" data-scope="' + scope + '" data-page="1">1</button><span class="muted">…</span>';
    for (var i = start; i <= end; i++) {
      btns += '<button type="button" class="' + (i === page ? 'active' : '') + '" data-act="page" data-scope="' + scope + '" data-page="' + i + '">' + i + '</button>';
    }
    if (end < pages) btns += '<span class="muted">…</span><button type="button" data-act="page" data-scope="' + scope + '" data-page="' + pages + '">' + pages + '</button>';
    return '<div class="table-foot"><span>共 <strong class="tabnum">' + total + '</strong> 条记录 · 第 ' + page + ' / ' + pages + ' 页</span>' +
      '<span class="spacer"></span>' +
      '<span class="page-size">每页 <select class="control" data-page-size="' + scope + '">' +
      [5, 10, 20, 50, 100].map(function (n) { return '<option value="' + n + '"' + (n === pageSize ? ' selected' : '') + '>' + n + '</option>'; }).join('') +
      '</select> 条</span>' +
      '<div class="pager">' +
      '<button type="button" data-act="page" data-scope="' + scope + '" data-page="' + (page - 1) + '"' + (page <= 1 ? ' disabled' : '') + '>上一页</button>' +
      btns +
      '<button type="button" data-act="page" data-scope="' + scope + '" data-page="' + (page + 1) + '"' + (page >= pages ? ' disabled' : '') + '>下一页</button>' +
      '</div></div>';
  }
  function queryFrom(form) {
    var q = {};
    if (!form) return q;
    new FormData(form).forEach(function (v, k) { if (v !== '' && v !== null && v !== undefined) q[k] = v; });
    return q;
  }
  function btnLoading(btn, on) {
    if (!btn) return;
    btn.classList.toggle('is-loading', !!on);
    btn.disabled = !!on;
    if (on) {
      if (!btn.dataset.origHtml) btn.dataset.origHtml = btn.innerHTML;
      btn.innerHTML = '<span class="spinner"></span> 处理中…';
    } else if (btn.dataset.origHtml) {
      btn.innerHTML = btn.dataset.origHtml;
      delete btn.dataset.origHtml;
    }
  }
  function summarize(q, labels) {
    var parts = [];
    Object.keys(q).forEach(function (k) {
      if (['page', 'page_size', 'mode', 'is_desc'].indexOf(k) >= 0) return;
      if (q[k] === '' || q[k] == null) return;
      parts.push((labels[k] || k) + ' = ' + (k === 'category_id' ? catName(q[k]) : q[k]));
    });
    return parts.length ? parts.join('，') : '（无筛选条件，将作用于全部记录）';
  }

  /* ==================== ⑥ 表单控件与校验 ==================== */
  // 字段描述符与 OpenAPI schema 一一对应；validate 按 minLength / maxLength / exclusiveMinimum / minimum 校验
  var F = {
    bTitle:  { name: 'title', label: '书名', type: 'text', required: true, max: 200, span: 2, placeholder: '如：深入理解计算机系统' },
    bAuthor: { name: 'author', label: '作者', type: 'text', required: true, max: 100, placeholder: '如：Randal E. Bryant' },
    bIsbn:   { name: 'isbn', label: 'ISBN', type: 'text', required: true, max: 20, placeholder: '如：9787111544937' },
    bPrice:  { name: 'price', label: '价格 (¥)', type: 'number', required: true, exclusiveMin: 0, step: '0.01', placeholder: '必须大于 0' },
    bStock:  { name: 'stock', label: '库存', type: 'number', min: 0, integer: true, step: '1', placeholder: '默认 0', def: '0' },
    bCatId:  { name: 'category_id', label: '所属分类', type: 'select', options: 'cats', span: 2, help: '可不关联；删除分类后该图书会显示为「未分类」' },
    cName:   { name: 'name', label: '分类名称', type: 'text', required: true, max: 100, span: 2, placeholder: '如：计算机科学' },
    cDesc:   { name: 'description', label: '分类描述', type: 'textarea', span: 2, placeholder: '简要描述这个分类…', help: '可留空；编辑时可勾选「清空此字段」显式置为 null' }
  };
  function fieldHtml(f, value, mode, uid) {
    var v = value === undefined || value === null ? (f.def || '') : value;
    var id = 'f_' + f.name + '_' + (uid || mode || 'x');
    var cls = 'field' + (f.span === 2 ? ' span-2' : '');
    var label = '<label for="' + id + '">' + esc(f.label) + (f.required ? '<span class="req">*</span>' : '<span class="optional">选填</span>') + '</label>';
    var ctrl;
    if (f.type === 'textarea') {
      ctrl = '<textarea class="control" id="' + id + '" name="' + f.name + '" placeholder="' + attr(f.placeholder || '') + '">' + esc(v) + '</textarea>';
    } else if (f.type === 'select') {
      ctrl = '<select class="control" id="' + id + '" name="' + f.name + '" data-mode="' + (mode === 'create' ? 'create' : 'edit') + '">' + catOptions(v, mode === 'create' ? 'create' : 'edit') + '</select>';
    } else {
      var extra = '';
      if (f.type === 'number') extra = ' min="' + (f.min !== undefined ? f.min : (f.exclusiveMin !== undefined ? f.exclusiveMin : '')) + '" step="' + (f.step || '1') + '"';
      if (f.max) extra += ' maxlength="' + f.max + '"';
      ctrl = '<input class="control" id="' + id + '" name="' + f.name + '" type="' + (f.type === 'number' ? 'number' : 'text') + '" value="' + attr(v) + '" placeholder="' + attr(f.placeholder || '') + '"' + extra + ' />';
    }
    var clearBox = '';
    if (mode === 'edit' && f.name === 'description') {
      clearBox = '<label class="inline-check" style="margin-top:6px"><input type="checkbox" name="__clear_description" /> 清空此字段（提交 null）</label>';
    }
    return '<div class="' + cls + '" data-field-wrap="' + f.name + '">' + label + ctrl + clearBox +
      (f.help ? '<div class="field-help">' + esc(f.help) + '</div>' : '') +
      '<div class="field-error" data-error-for="' + f.name + '" hidden></div></div>';
  }
  function readForm(root) {
    var out = {};
    $$('[name]', root).forEach(function (el) {
      if (el.name.indexOf('__') === 0 || el.disabled) return;
      out[el.name] = el.type === 'checkbox' ? el.checked : el.value;
    });
    return out;
  }
  /** 校验：返回 { field: message }。update 模式下空值视为「不更新」，不参与校验 */
  function validate(values, fields, mode) {
    var errs = {};
    fields.forEach(function (f) {
      var raw = values[f.name];
      var empty = raw === '' || raw === null || raw === undefined;
      if (mode === 'update' && empty) return;
      if (f.required && empty) { errs[f.name] = '请填写' + f.label; return; }
      if (empty) return;
      if (f.max && String(raw).length > f.max) { errs[f.name] = f.label + '不能超过 ' + f.max + ' 个字符'; return; }
      if (f.type === 'number') {
        var n = Number(raw);
        if (isNaN(n) || raw === '-') { errs[f.name] = '请输入有效数字'; return; }
        if (f.integer && !Number.isInteger(n)) { errs[f.name] = f.label + '必须是整数'; return; }
        if (f.min !== undefined && n < f.min) { errs[f.name] = f.label + '不能小于 ' + f.min; return; }
        if (f.exclusiveMin !== undefined && n <= f.exclusiveMin) { errs[f.name] = f.label + '必须大于 ' + f.exclusiveMin; return; }
      }
    });
    return errs;
  }
  function showFieldErrors(errs) {
    $$('[data-field-wrap]').forEach(function (w) { w.classList.remove('has-error'); });
    $$('[data-error-for]').forEach(function (e) { e.hidden = true; e.textContent = ''; });
    Object.keys(errs || {}).forEach(function (k) {
      var box = $('[data-error-for="' + k + '"]');
      var wrap = $('[data-field-wrap="' + k + '"]');
      if (box) { box.hidden = false; box.textContent = errs[k]; }
      if (wrap) wrap.classList.add('has-error');
      // 422 的 loc 可能指向 filters 等嵌套字段：兜底展示在表单顶部
    });
    var unmapped = Object.keys(errs || {}).filter(function (k) { return !$('[data-error-for="' + k + '"]'); });
    if (unmapped.length) {
      var box2 = $('#drawerAlert');
      if (box2) box2.innerHTML = '<div class="inline-alert">' + icon('alert') + '<div>' +
        unmapped.map(function (k) { return esc(k) + '：' + esc(errs[k]); }).join('<br>') + '</div></div>';
    }
    var first = $('[data-field-wrap].has-error .control');
    if (first) first.focus();
  }
  /** 组装请求体：create 丢弃空可选字段；update 只发送有变更的字段 */
  function buildPayload(values, fields, mode, clearFlags, original) {
    var p = {};
    fields.forEach(function (f) {
      var raw = values[f.name];
      if (raw === '' || raw === null || raw === undefined) {
        if (mode === 'update' && f.name === 'description' && clearFlags && clearFlags.__clear_description) p.description = null;
        return;
      }
      // 编辑时只发送真正改动的字段，忠实于 PATCH 的部分更新语义
      if (mode === 'update' && original && String(raw) === String(original[f.name] == null ? '' : original[f.name])) return;
      if (f.type === 'select') {
        if (raw === '__null__') { p.category_id = null; return; }
        if (mode === 'update' && raw === '') return;
        p.category_id = Number(raw);
        return;
      }
      if (f.type === 'number') p[f.name] = Number(raw);
      else p[f.name] = String(raw).trim ? String(raw).trim() : raw;
    });
    if (mode === 'create' && p.stock === undefined) p.stock = 0;  // BookCreate.stock 默认 0
    return p;
  }

  /* ==================== ⑦ 工作台 ==================== */
  function renderDashboard() {
    $('#view').innerHTML = '<div class="view-inner" id="dashRoot">' +
      '<div class="hero"><div class="hero-copy"><h2>欢迎回来，这里是你的云书房</h2>' +
      '<p>统一管理馆藏图书与分类。下面的数据直接来自图书与分类查询接口，点击任意入口即可开始。</p></div>' +
      '<div class="hero-actions">' +
      '<button class="btn btn-solid" type="button" data-act="book-new">' + icon('plus') + '新增图书</button>' +
      '<button class="btn" type="button" data-act="cat-new">' + icon('plus') + '新增分类</button>' +
      '</div></div>' +
      '<div class="sk-stats" id="dashStats"></div>' +
      '<div class="dash-grid" style="margin-top:16px" id="dashPanels"></div>' +
      '</div>';
    loadDashboard();
  }
  async function loadDashboard() {
    var zone = 'dashboard';
    bindRetry(zone, loadDashboard);
    $('#dashStats').innerHTML = '<div class="sk-stats">' +
      [1, 2, 3, 4].map(function () { return '<div class="sk-stat"><div class="skeleton"></div><div class="skeleton big"></div></div>'; }).join('') + '</div>';
    $('#dashPanels').innerHTML = '<div class="card"><div class="card-body">' + skeletonTable(5) + '</div></div>' +
      '<div class="card"><div class="card-body">' + skeletonTable(5) + '</div></div>';
    setConn('loading', '正在同步', '正在读取馆藏概况');
    try {
      // 6 个轻量查询：total 均来自 PageResponse.total，零库存来自 stock_less_than 过滤
      var rs = await Promise.all([
        S.api.listBooks({ page: 1, page_size: 1 }),
        S.api.listCategories({ page: 1, page_size: 1 }),
        S.api.listBooks({ page: 1, page_size: 1, stock_less_than: 5 }),
        S.api.listBooks({ page: 1, page_size: 1, stock_less_than: 1 }),
        S.api.listBooks({ page: 1, page_size: 8, mode: 1, is_desc: true }),
        S.api.listBooks({ page: 1, page_size: 5, stock_less_than: 1 })
      ]);
      var totalBooks = rs[0].data.total, totalCats = rs[1].data.total;
      var low = rs[2].data.total, zero = rs[3].data.total;
      var recent = rs[4].data.items || [], zeroList = rs[5].data.items || [];
      state.totals.books = totalBooks;
      state.totals.cats = totalCats;
      renderNav();
      syncConnBase();

      $('#dashStats').className = 'stat-grid';
      $('#dashStats').innerHTML = [
        { label: '馆藏图书', value: totalBooks, foot: 'GET /book/ · total', ico: 'book', cls: '' },
        { label: '图书分类', value: totalCats, foot: 'GET /category/ · total', ico: 'folder', cls: 'i-success' },
        { label: '低库存预警', value: low, foot: '库存 < 5 的图书', ico: 'warning', cls: 'i-warning' },
        { label: '零库存图书', value: zero, foot: '库存 = 0，需补货', ico: 'inbox', cls: 'i-danger' }
      ].map(function (s) {
        return '<div class="stat"><div class="stat-icon ' + s.cls + '">' + icon(s.ico) + '</div>' +
          '<div class="stat-body"><div class="stat-label">' + esc(s.label) + '</div>' +
          '<div class="stat-value">' + esc(s.value) + '</div><div class="stat-foot">' + esc(s.foot) + '</div></div></div>';
      }).join('');

      $('#dashPanels').innerHTML =
        '<div class="card"><div class="card-head"><h2>最近收录</h2><span class="sub">按收录时间排序的前 ' + recent.length + ' 本</span>' +
        '<div class="head-actions">' + infoBtn('bookList', '字段来源') +
        '<button class="btn btn-sm" type="button" data-act="nav" data-route="books">查看全部' + icon('chevron') + '</button></div></div>' +
        '<div class="card-body">' + (recent.length ? '<div class="recent-list">' + recent.map(function (b) {
          return '<div class="recent-item"><div class="recent-cover" style="background:' + S.coverColor(b.id) + ';color:#fff">' + esc(String(b.title).charAt(0)) + '</div>' +
            '<div class="recent-main"><strong>' + esc(b.title) + '</strong><span>' + esc(b.author) + ' · ' + esc(catName(b.category_id)) + ' · ' + esc(fmtDate(b.created_at)) + '</span></div>' +
            '<span class="recent-price">' + money(b.price) + '</span></div>';
        }).join('') + '</div>' : emptyHtml('还没有图书', '从录入第一本馆藏开始吧。',
          '<button class="btn btn-primary" type="button" data-act="book-new">' + icon('plus') + '新增图书</button>')) + '</div></div>' +
        '<div><div class="card"><div class="card-head"><h2>快捷操作</h2></div><div class="card-body">' +
        '<div class="quick-list">' +
        '<button class="quick-item" type="button" data-act="batch-books-add">' + icon('stack') + '<div><strong>批量录入图书</strong><span>一次提交多本新书</span></div></button>' +
        '<button class="quick-item" type="button" data-act="nav" data-route="shelf">' + icon('layers') + '<div><strong>浏览分类书架</strong><span>按分类查看藏书分布</span></div></button>' +
        '<button class="quick-item" type="button" data-act="nav" data-route="report">' + icon('list') + '<div><strong>查看书目报表</strong><span>价格从高到低一览</span></div></button>' +
        '</div></div></div>' +
        '<div class="card" style="margin-top:16px"><div class="card-head"><h2>需要补货</h2><span class="sub">零库存</span></div><div class="card-body">' +
        (zeroList.length ? '<ul class="notice-list">' + zeroList.map(function (b) {
          return '<li><span class="badge badge-danger badge-dot">缺货</span><span class="n-title">' + esc(b.title) + '</span>' +
            '<button class="btn btn-sm" type="button" data-act="book-edit" data-id="' + attr(b.id) + '">补录库存</button></li>';
        }).join('') + '</ul>' : '<p class="muted" style="font-size:12.5px">目前没有零库存图书，馆藏状态良好。</p>') +
        '</div></div></div>';
    } catch (err) {
      markRequestError(err);
      $('#dashStats').innerHTML = '';
      $('#dashPanels').innerHTML = '<div class="card">' + errorHtml(err, zone) + '</div>';
    }
  }

  /* ==================== ⑧ 图书管理 ==================== */
  function booksToolbar() {
    return '<form id="booksFilter" class="toolbar" onsubmit="return false">' +
      '<div class="filter-grid cols-5">' +
      '<div class="field"><label for="bq_kw">搜索图书</label><div class="search-box">' + icon('search') +
      '<input class="control" id="bq_kw" name="keyword" placeholder="书名 / 作者 / ISBN" value="' + attr((state.pending && state.pending.keyword) || '') + '" /></div></div>' +
      '<div class="field"><label for="bq_cat">所属分类</label><select class="control" id="bq_cat" name="category_id" data-cat-select data-mode="filter">' +
      '<option value="">全部分类</option>' + state.cache.cats.map(function (c) {
        return '<option value="' + attr(c.id) + '"' + (state.pending && String(state.pending.category_id) === String(c.id) ? ' selected' : '') + '>' + esc(c.name) + '</option>';
      }).join('') + '</select></div>' +
      '<div class="field"><label>价格区间 (¥)</label><div class="range-row">' +
      '<input class="control" name="price_min" type="number" min="0" step="0.01" placeholder="最低" />' +
      '<span>~</span><input class="control" name="price_max" type="number" min="0" step="0.01" placeholder="最高" /></div></div>' +
      '<div class="field"><label for="bq_stock">库存低于</label>' +
      '<input class="control" id="bq_stock" name="stock_less_than" type="number" min="0" step="1" placeholder="如：5（不含 5）" /></div>' +
      '<div class="field"><label for="bq_sort">排序方式</label><select class="control" id="bq_sort" name="mode">' +
      '<option value="1">按收录时间</option><option value="0">按编号</option><option value="2">按价格</option></select></div>' +
      '<div class="field"><label for="bq_dir">排序方向</label><select class="control" id="bq_dir" name="is_desc">' +
      '<option value="true">降序（新→旧 / 高→低）</option><option value="false">升序（旧→新 / 低→高）</option></select></div>' +
      '</div><div class="toolbar-actions">' +
      '<button class="btn btn-primary" type="button" data-act="books-search">' + icon('search') + '查询</button>' +
      '<button class="btn" type="button" data-act="books-reset">' + icon('refresh') + '重置</button>' +
      '<span class="spacer"></span>' +
      '<button class="btn" type="button" data-act="batch-books-add">' + icon('stack') + '批量录入</button>' +
      '<button class="btn" type="button" data-act="batch-books-update">' + icon('edit') + '按筛选更新</button>' +
      '<button class="btn" type="button" data-act="batch-books-delete">' + icon('trash') + '按筛选删除</button>' +
      '<button class="btn btn-primary" type="button" data-act="book-new">' + icon('plus') + '新增图书</button>' +
      '</div></form>';
  }
  function renderBooks() {
    if (state.pending && state.pending.category_id) state.books.page = 1;
    $('#view').innerHTML = '<div class="view-inner">' +
      '<div class="section-head"><div><h2>馆藏图书</h2><p>按书名、作者、ISBN、分类、价格与库存检索；支持单条维护与按条件的批量操作。</p></div>' +
      '<div class="head-actions">' + infoBtn('bookList,bookCreate,bookUpdate,bookDelete,bookBatchAdd,bookBatchUpd,bookBatchDel', '本页接口') + '</div></div>' +
      '<div class="hint-bar">' + icon('info') + '<span><strong>关于批量操作：</strong>本系统的批量更新 / 删除是按<strong>筛选条件</strong>作用的，而不是勾选若干行。请先用上方条件确认范围，提交前页面会显示预计影响的记录数；条件全部留空将作用于全部图书。</span></div>' +
      '<div class="card">' + booksToolbar() + '<div id="booksData"></div></div></div>';
    ensureCats();
    loadBooks();
  }
  function booksQuery() {
    var q = queryFrom($('#booksFilter'));
    q.page = state.books.page;
    q.page_size = state.books.page_size;
    // 前端做一次区间校验，避免把矛盾条件发给后端
    return q;
  }
  async function loadBooks() {
    var zone = 'booksData';
    var box = $('#' + zone);
    if (!box) return;
    bindRetry(zone, loadBooks);
    box.innerHTML = loadingHtml('table');
    var q = booksQuery();
    try {
      var r = await S.api.listBooks(q);
      var d = r.data || { total: 0, items: [] };
      state.totals.books = d.total;
      syncConnBase();
      // 并发补充「分类 → 藏书数」仅分类页使用；此处静默更新分类缓存
      if (!state.cache.cats.length) ensureCats();
      var rows = d.items || [];
      box.innerHTML = rows.length ? booksTableHtml(rows) + pagerHtml('books', d.page, d.page_size, d.total)
        : emptyHtml('没有找到符合条件的图书', '可以调整筛选条件，或清空条件后重试；也可以录入一本新书。',
          '<button class="btn" type="button" data-act="books-reset">' + icon('refresh') + '清除筛选</button>' +
          '<button class="btn btn-primary" type="button" data-act="book-new">' + icon('plus') + '新增图书</button>');
    } catch (err) {
      markRequestError(err);
      box.innerHTML = errorHtml(err, zone);
    }
  }
  function booksTableHtml(rows) {
    return '<div class="table-wrap"><table class="data-table"><thead><tr>' +
      '<th>图书</th><th>作者</th><th>ISBN</th><th>价格</th><th>库存</th><th>分类</th><th>更新时间</th><th style="text-align:right">操作</th>' +
      '</tr></thead><tbody>' + rows.map(function (b) {
        var stockCls = b.stock === 0 ? 'stock-zero' : (b.stock < 5 ? 'stock-low' : '');
        return '<tr>' +
          '<td data-label="图书"><div class="cell-title"><div class="book-cover" style="background:' + S.coverColor(b.id) + '">' + esc(String(b.title).charAt(0)) + '</div>' +
          '<div style="min-width:0"><strong title="' + attr(b.title) + '">' + esc(b.title) + '</strong><span># ' + esc(b.id) + '</span></div></div></td>' +
          '<td data-label="作者" class="truncate">' + esc(b.author) + '</td>' +
          '<td data-label="ISBN" class="mono">' + esc(b.isbn) + '</td>' +
          '<td data-label="价格" class="price">' + money(b.price) + '</td>' +
          '<td data-label="库存" class="' + stockCls + ' tabnum">' + esc(b.stock) + (b.stock === 0 ? ' · 缺货' : '') + '</td>' +
          '<td data-label="分类">' + (b.category_id == null ? '<span class="badge">未分类</span>' : '<span class="badge badge-brand">' + esc(catName(b.category_id)) + '</span>') + '</td>' +
          '<td data-label="更新时间" class="muted nowrap">' + esc(fmtDate(b.updated_at)) + '</td>' +
          '<td data-label="操作"><div class="cell-actions">' +
          '<button class="icon-btn" type="button" data-act="book-detail" data-id="' + attr(b.id) + '" title="查看详情" aria-label="查看详情">' + icon('eye') + '</button>' +
          '<button class="icon-btn" type="button" data-act="book-edit" data-id="' + attr(b.id) + '" title="编辑" aria-label="编辑">' + icon('edit') + '</button>' +
          '<button class="icon-btn danger" type="button" data-act="book-delete" data-id="' + attr(b.id) + '" data-title="' + attr(b.title) + '" title="删除" aria-label="删除">' + icon('trash') + '</button>' +
          '</div></td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  /* ==================== ⑨ 分类管理 ==================== */
  function renderCategories() {
    $('#view').innerHTML = '<div class="view-inner">' +
      '<div class="section-head"><div><h2>图书分类</h2><p>维护书架结构；可查看每个分类下的藏书数量，并直接跳转到该分类的图书列表。</p></div>' +
      '<div class="head-actions">' + infoBtn('catList,catCreate,catUpdate,catDelete,catBatchAdd,catBatchUpd,catBatchDel,joinCatLeft', '本页接口') + '</div></div>' +
      '<div class="hint-bar">' + icon('info') + '<span><strong>删除分类前请注意：</strong>分类删除后，原本属于它的图书不会被删除，而会变成「未分类」。批量删除同样按筛选条件作用，条件留空会影响全部分类。</span></div>' +
      '<div class="card"><form id="catsFilter" class="toolbar" onsubmit="return false">' +
      '<div class="filter-grid cols-5">' +
      '<div class="field"><label for="cq_kw">搜索分类</label><div class="search-box">' + icon('search') +
      '<input class="control" id="cq_kw" name="keyword" placeholder="名称或描述" /></div></div>' +
      '<div class="field"><label for="cq_name">按名称匹配</label><input class="control" id="cq_name" name="name" placeholder="分类名称包含…" /></div>' +
      '<div class="field"><label for="cq_desc">按描述匹配</label><input class="control" id="cq_desc" name="description" placeholder="描述内容包含…" /></div>' +
      '<div class="field"><label for="cq_sort">排序方式</label><select class="control" id="cq_sort" name="mode">' +
      '<option value="0">按编号</option><option value="1">按创建时间</option><option value="2">按名称</option></select></div>' +
      '<div class="field"><label for="cq_dir">排序方向</label><select class="control" id="cq_dir" name="is_desc">' +
      '<option value="true">降序</option><option value="false">升序</option></select></div>' +
      '</div><div class="toolbar-actions">' +
      '<button class="btn btn-primary" type="button" data-act="cats-search">' + icon('search') + '查询</button>' +
      '<button class="btn" type="button" data-act="cats-reset">' + icon('refresh') + '重置</button>' +
      '<span class="spacer"></span>' +
      '<button class="btn" type="button" data-act="batch-cats-add">' + icon('stack') + '批量录入</button>' +
      '<button class="btn" type="button" data-act="batch-cats-update">' + icon('edit') + '按筛选更新</button>' +
      '<button class="btn" type="button" data-act="batch-cats-delete">' + icon('trash') + '按筛选删除</button>' +
      '<button class="btn btn-primary" type="button" data-act="cat-new">' + icon('plus') + '新增分类</button>' +
      '</div></form><div id="catsData"></div></div></div>';
    loadCategories();
  }
  async function loadCategories() {
    var zone = 'catsData';
    var box = $('#' + zone);
    if (!box) return;
    bindRetry(zone, loadCategories);
    box.innerHTML = loadingHtml('table');
    var q = queryFrom($('#catsFilter'));
    q.page = state.cats.page;
    q.page_size = state.cats.page_size;
    try {
      var r = await S.api.listCategories(q);
      var d = r.data || { total: 0, items: [] };
      state.totals.cats = d.total;
      syncConnBase();
      // 用联查（左连接）补充每个分类的藏书数；失败静默降级，不影响主列表
      try {
        var joined = await S.api.listCategoriesWithBooks('left', true, { page: 1, page_size: 100 });
        var counts = {};
        ((joined.data && joined.data.items) || []).forEach(function (c) { counts[c.id] = (c.books || []).length; });
        state.cache.counts = counts;
      } catch (e) { state.cache.counts = {}; }
      var rows = d.items || [];
      box.innerHTML = rows.length ? catsTableHtml(rows) + pagerHtml('cats', d.page, d.page_size, d.total)
        : emptyHtml('还没有分类', '创建第一个分类，再把图书归到书架上。',
          '<button class="btn" type="button" data-act="cats-reset">' + icon('refresh') + '清除筛选</button>' +
          '<button class="btn btn-primary" type="button" data-act="cat-new">' + icon('plus') + '新增分类</button>');
    } catch (err) {
      markRequestError(err);
      box.innerHTML = errorHtml(err, zone);
    }
  }
  function catsTableHtml(rows) {
    return '<div class="table-wrap"><table class="data-table"><thead><tr>' +
      '<th>分类</th><th>ID</th><th>藏书数</th><th>创建时间</th><th>更新时间</th><th style="text-align:right">操作</th>' +
      '</tr></thead><tbody>' + rows.map(function (c) {
        var n = state.cache.counts[c.id];
        return '<tr>' +
          '<td data-label="分类"><div class="cell-title"><div class="shelf-icon">' + icon('folder') + '</div>' +
          '<div style="min-width:0"><strong>' + esc(c.name) + '</strong><span class="truncate" style="display:block">' + esc(c.description || '暂无描述') + '</span></div></div></td>' +
          '<td data-label="ID" class="mono"># ' + esc(c.id) + '</td>' +
          '<td data-label="藏书数">' + (n == null ? '<span class="muted">—</span>' : '<span class="badge ' + (n ? 'badge-brand' : '') + '">' + n + ' 本</span>') + '</td>' +
          '<td data-label="创建时间" class="muted nowrap">' + esc(fmtDate(c.created_at)) + '</td>' +
          '<td data-label="更新时间" class="muted nowrap">' + esc(fmtDate(c.updated_at)) + '</td>' +
          '<td data-label="操作"><div class="cell-actions">' +
          '<button class="icon-btn" type="button" data-act="cat-view-books" data-id="' + attr(c.id) + '" title="查看该分类图书" aria-label="查看该分类图书">' + icon('book') + '</button>' +
          '<button class="icon-btn" type="button" data-act="cat-detail" data-id="' + attr(c.id) + '" title="查看详情" aria-label="查看详情">' + icon('eye') + '</button>' +
          '<button class="icon-btn" type="button" data-act="cat-edit" data-id="' + attr(c.id) + '" title="编辑" aria-label="编辑">' + icon('edit') + '</button>' +
          '<button class="icon-btn danger" type="button" data-act="cat-delete" data-id="' + attr(c.id) + '" data-title="' + attr(c.name) + '" title="删除" aria-label="删除">' + icon('trash') + '</button>' +
          '</div></td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  /* ==================== ⑩ 写入 / 批量操作 ==================== */
  var BOOK_FIELDS = [F.bTitle, F.bAuthor, F.bIsbn, F.bPrice, F.bStock, F.bCatId];
  var CAT_FIELDS = [F.cName, F.cDesc];
  var FILTER_LABELS = {
    keyword: '关键字', category_id: '分类', price_min: '最低价', price_max: '最高价',
    stock_less_than: '库存低于', name: '名称', description: '描述'
  };
  var lastSubmit = null;
  var stateFormOriginal = null;

  function clearDrawerAlert() { var b = $('#drawerAlert'); if (b) b.innerHTML = ''; }
  function refreshCurrent() {
    if (state.route === 'books') loadBooks();
    else if (state.route === 'categories') loadCategories();
    else if (state.route === 'dashboard') loadDashboard();
    else if (state.route === 'shelf') loadShelf();
    else if (state.route === 'catalog') loadCatalog();
    else if (state.route === 'report') loadReport();
  }
  function afterWrite(kind, msg) {
    closeOverlay();
    toast('success', '操作成功', msg);
    ensureCats(true);           // 分类可能已被增删改，刷新下拉与导航计数
    refreshCurrent();
  }
  function handleWriteError(err) {
    markRequestError(err);
    if (err.status === 422) {
      showFieldErrors(S.fieldErrors(err));
      toast('error', '提交未通过', '请按标红提示修改字段（服务端校验）');
    } else if (err.status === 404) {
      drawerAlert(err, 'retry-submit');
      toast('error', '记录不存在', '它可能已被删除，请返回列表刷新');
    } else {
      drawerAlert(err, 'retry-submit');
      toast('error', '操作失败', err.message);
    }
  }
  /** 所有写操作统一入口：按钮加载态 → 执行 → 错误归类；保留闭包供「重试提交」复用 */
  async function runWrite(btn, fn) {
    lastSubmit = { btn: btn, fn: fn };
    clearDrawerAlert();
    btnLoading(btn, true);
    try { await fn(); }
    catch (err) { handleWriteError(err); }
    finally { btnLoading(btn, false); }
  }
  /** 确认框里的危险操作：失败时在弹窗内给出可读提示，确认按钮可直接再点重试 */
  async function runConfirm(btn, fn) {
    btnLoading(btn, true);
    try { await fn(); closeOverlay(); }
    catch (err) {
      btnLoading(btn, false);
      var body = $('.modal-body');
      if (body) {
        var old = body.querySelector('.inline-alert');
        if (old) old.remove();
        body.insertAdjacentHTML('afterbegin', '<div class="inline-alert">' + icon('alert') +
          '<div><strong>' + esc(err.message) + '</strong><br>' +
          esc(err.isNetwork ? '请检查连接设置后再次点击确认重试。' : '服务端返回 HTTP ' + err.status + '，可再次点击确认重试。') + '</div></div>');
      }
      toast('error', '操作失败', err.message);
      markRequestError(err);
    }
  }

  /* ---------- 图书新增 / 编辑 ---------- */
  function openBookForm(mode, data) {
    data = data || {};
    stateFormOriginal = data;
    var catField = Object.assign({}, F.bCatId, {
      help: mode === 'edit'
        ? '当前：' + catName(data.category_id) + '。保持默认则不改动；选择「不关联分类」可解除关联。'
        : '可不关联分类；分类删除后图书会显示为「未分类」。'
    });
    var fields = BOOK_FIELDS.slice(0, 5).concat([catField]);
    var body = '<div id="drawerAlert"></div><div class="form-grid">' +
      fields.map(function (f) {
        var v = f.name === 'category_id' && mode === 'edit' ? '' : data[f.name];
        return fieldHtml(f, v, mode, 'main');
      }).join('') +
      '<div class="form-divider">填写说明</div>' +
      '<div class="hint-bar span-2" style="margin:0">' + icon('info') +
      '<span>' + (mode === 'edit'
        ? '仅需填写要修改的字段，留空的字段不会提交。价格必须大于 0，库存为非负整数。'
        : '书名、作者、ISBN、价格为必填；价格必须大于 0，库存为非负整数，留空按 0 处理。') +
      '</span></div></div>';
    openDrawer({
      title: mode === 'edit' ? '编辑图书' : '新增图书',
      subtitle: mode === 'edit' ? ('ID #' + data.id + ' · PATCH /book/{book_id}') : '创建后会立即出现在馆藏列表中',
      body: body,
      foot: '<button class="btn" type="button" data-act="close-overlay">取消</button><span class="spacer"></span>' +
        '<button class="btn btn-primary" type="button" id="primarySubmit" data-act="submit-book" data-mode="' + mode + '" data-id="' + attr(data.id || '') + '">' +
        icon('check') + (mode === 'edit' ? '保存修改' : '创建图书') + '</button>'
    });
  }
  function submitBook(btn) {
    var mode = btn.dataset.mode, id = btn.dataset.id;
    runWrite(btn, async function () {
      var root = $('#drawerBody');
      var v = readForm(root);
      var clearEl = $('[name="__clear_description"]', root);
      var flags = { __clear_description: !!(clearEl && clearEl.checked) };
      var fields = BOOK_FIELDS;
      var errs = validate(v, fields, mode);
      if (Object.keys(errs).length) { showFieldErrors(errs); toast('warning', '请检查填写内容', '有字段未通过校验'); return; }
      var payload = buildPayload(v, fields, mode, flags, stateFormOriginal);
      if (mode === 'update' && !Object.keys(payload).length) { toast('info', '没有需要保存的改动', '请至少修改一个字段'); return; }
      if (mode === 'create') await S.api.createBook(payload);
      else await S.api.updateBook(id, payload);
      afterWrite('book', mode === 'create' ? '《' + (payload.title || '新图书') + '》已加入馆藏' : '图书信息已更新');
    });
  }

  /* ---------- 分类新增 / 编辑 ---------- */
  function openCatForm(mode, data) {
    data = data || {};
    stateFormOriginal = data;
    var body = '<div id="drawerAlert"></div><div class="form-grid">' +
      CAT_FIELDS.map(function (f) { return fieldHtml(f, data[f.name], mode, 'main'); }).join('') +
      '<div class="form-divider">填写说明</div>' +
      '<div class="hint-bar span-2" style="margin:0">' + icon('info') +
      '<span>分类名称必填且不超过 100 字符；描述可留空。编辑时如需清空描述，请勾选「清空此字段」。</span></div></div>';
    openDrawer({
      title: mode === 'edit' ? '编辑分类' : '新增分类',
      subtitle: mode === 'edit' ? ('ID #' + data.id + ' · 删除分类不会删除其下图书') : '创建后可在录入图书时选择该分类',
      body: body,
      foot: '<button class="btn" type="button" data-act="close-overlay">取消</button><span class="spacer"></span>' +
        '<button class="btn btn-primary" type="button" id="primarySubmit" data-act="submit-cat" data-mode="' + mode + '" data-id="' + attr(data.id || '') + '">' +
        icon('check') + (mode === 'edit' ? '保存修改' : '创建分类') + '</button>'
    });
  }
  function submitCat(btn) {
    var mode = btn.dataset.mode, id = btn.dataset.id;
    runWrite(btn, async function () {
      var root = $('#drawerBody');
      var v = readForm(root);
      var clearEl = $('[name="__clear_description"]', root);
      var flags = { __clear_description: !!(clearEl && clearEl.checked) };
      var errs = validate(v, CAT_FIELDS, mode);
      if (Object.keys(errs).length) { showFieldErrors(errs); toast('warning', '请检查填写内容', '有字段未通过校验'); return; }
      var payload = buildPayload(v, CAT_FIELDS, mode, flags, stateFormOriginal);
      if (mode === 'update' && !Object.keys(payload).length) { toast('info', '没有需要保存的改动', '请至少修改一个字段'); return; }
      if (mode === 'create') await S.api.createCategory(payload);
      else await S.api.updateCategory(id, payload);
      afterWrite('cat', mode === 'create' ? '分类「' + (payload.name || '新分类') + '」已创建' : '分类信息已更新');
    });
  }

  /* ---------- 详情抽屉（含加载 / 错误 + 重试） ---------- */
  function openDetail(kind, id) {
    openDrawer({
      title: kind === 'book' ? '图书详情' : '分类详情',
      subtitle: '记录 ID #' + id + ' · 数据来自单条查询接口',
      body: '<div id="drawerAlert"></div><div id="detailBody"></div>',
      foot: '<button class="btn" type="button" data-act="close-overlay">关闭</button><span class="spacer"></span>' +
        '<button class="btn" type="button" data-act="' + (kind === 'book' ? 'book-edit' : 'cat-edit') + '" data-id="' + attr(id) + '">' + icon('edit') + '编辑</button>'
    });
    loadDetail(kind, id);
  }
  async function loadDetail(kind, id) {
    var box = $('#detailBody');
    if (!box) return;
    bindRetry('detail', function () { loadDetail(kind, id); });
    box.innerHTML = loadingHtml();
    try {
      var r = kind === 'book' ? await S.api.getBook(id) : await S.api.getCategory(id);
      var d = r.data || {};
      syncConnBase();
      var rows = kind === 'book'
        ? [
            ['书名', esc(d.title)], ['ID', '<span class="mono">#' + esc(d.id) + '</span>'],
            ['作者', esc(d.author)], ['ISBN', '<span class="mono">' + esc(d.isbn) + '</span>'],
            ['价格', '<strong class="price">' + money(d.price) + '</strong>'],
            ['库存', esc(d.stock) + ' 本' + (d.stock === 0 ? ' <span class="badge badge-danger">缺货</span>' : '')],
            ['所属分类', d.category_id == null ? '<span class="badge">未分类</span>' : '<span class="badge badge-brand">' + esc(catName(d.category_id)) + '</span> <span class="muted mono"># ' + esc(d.category_id) + '</span>'],
            ['创建时间', esc(fmtDate(d.created_at))], ['更新时间', esc(fmtDate(d.updated_at))]
          ]
        : [
            ['分类名称', esc(d.name)], ['ID', '<span class="mono">#' + esc(d.id) + '</span>'],
            ['描述', d.description ? esc(d.description) : '<span class="muted">暂无描述</span>'],
            ['藏书数量', state.cache.counts[d.id] != null ? state.cache.counts[d.id] + ' 本' : '<span class="muted">—</span>'],
            ['创建时间', esc(fmtDate(d.created_at))], ['更新时间', esc(fmtDate(d.updated_at))]
          ];
      box.innerHTML = '<div class="card" style="box-shadow:none"><div class="card-body">' +
        '<dl class="detail-list">' + rows.map(function (p) {
          return '<div class="detail-row"><dt>' + esc(p[0]) + '</dt><dd>' + p[1] + '</dd></div>';
        }).join('') + '</dl></div></div>' +
        '<div class="hint-bar" style="margin:16px 0 0">' + icon('info') +
        '<span>' + (kind === 'book' ? '以上为 BookResponse 的全部字段。' : '以上为 CategoryResponse 的全部字段；藏书数量由分类联查接口补充。') + '</span></div>';
      if ($('#drawerFoot') && !$('#drawerFoot [data-act="detail-delete"]')) {
        $('#drawerFoot').insertAdjacentHTML('beforeend',
          '<button class="btn btn-danger" type="button" data-act="detail-delete" data-kind="' + kind + '" data-id="' + attr(id) + '" data-title="' + attr(d.title || d.name) + '">' + icon('trash') + '删除</button>');
      }
    } catch (err) {
      markRequestError(err);
      box.innerHTML = errorHtml(err, 'detail');
    }
  }

  /* ---------- 删除（单条二次确认） ---------- */
  function confirmDeleteSingle(kind, id, title) {
    openConfirm({
      title: '确认删除这条记录？',
      subtitle: kind === 'book' ? '删除图书' : '删除分类',
      body: '<p>即将删除 <strong>' + esc(title || '该记录') + '</strong>（ID #' + esc(id) + '），此操作不可撤销。</p>' +
        (kind === 'cat' ? '<div class="inline-alert warning" style="margin-top:12px">' + icon('warning') +
          '<div>该分类下的图书<strong>不会</strong>被删除，但会变为「未分类」。</div></div>' : ''),
      confirmText: '确认删除', danger: true,
      onConfirm: function (btn) {
        return runConfirm(btn, async function () {
          if (kind === 'book') await S.api.deleteBook(id);
          else await S.api.deleteCategory(id);
          afterWrite(kind, '「' + (title || '记录') + '」已删除');
        });
      }
    });
  }

  /* ---------- 批量：筛选条件（严格按 Filter schema 取字段） ---------- */
  function batchFilters(kind) {
    var form = $('#' + (kind === 'book' ? 'booksFilter' : 'catsFilter'));
    var q = queryFrom(form);
    var allowed = kind === 'book'
      ? ['keyword', 'category_id', 'price_min', 'price_max', 'stock_less_than']
      : ['keyword', 'name', 'description'];
    var f = {};
    allowed.forEach(function (k) { if (q[k] !== undefined && q[k] !== '') f[k] = q[k]; });
    return f;
  }
  async function countImpact(kind, f) {
    var q = Object.assign({}, f, { page: 1, page_size: 1 });
    var r = kind === 'book' ? await S.api.listBooks(q) : await S.api.listCategories(q);
    return r.data.total;
  }
  function fillImpact(kind, f) {
    var box = $('#impactBox');
    if (!box) return;
    box.className = 'inline-alert warning';
    box.innerHTML = icon('refresh') + '<div>正在统计影响范围…</div>';
    countImpact(kind, f).then(function (n) {
      if (!$('#impactBox')) return;
      var empty = !Object.keys(f).length;
      $('#impactBox').className = 'inline-alert ' + (empty || n === 0 ? '' : 'warning');
      if (empty) $('#impactBox').className = 'inline-alert';
      $('#impactBox').innerHTML = icon(empty ? 'alert' : 'info') +
        '<div>当前筛选：<strong>' + esc(summarize(f, FILTER_LABELS)) + '</strong><br>' +
        '预计影响 <strong>' + n + '</strong> 条记录' +
        (empty ? '。<strong style="color:var(--danger)">注意：条件全部留空，将作用于全部记录。</strong>' : '。') + '</div>';
      var btn = $('[data-act="confirm-yes"]');
      if (btn) btn.disabled = n === 0;
    }).catch(function (err) {
      if (!$('#impactBox')) return;
      $('#impactBox').className = 'inline-alert';
      $('#impactBox').innerHTML = icon('alert') + '<div><strong>无法确认影响范围：' + esc(err.message) + '</strong><br>' +
        '出于安全考虑已禁用确认按钮。' +
        '<button class="btn btn-sm" style="margin-top:8px" type="button" data-act="recount" data-kind="' + kind + '">' + icon('refresh') + '重新统计</button></div>';
      var btn = $('[data-act="confirm-yes"]');
      if (btn) btn.disabled = true;
    });
  }

  /* ---------- 批量录入 ---------- */
  function batchRowHtml(kind, i, values) {
    values = values || {};
    var fields = kind === 'book' ? BOOK_FIELDS : CAT_FIELDS;
    return '<div class="batch-row" data-row="' + i + '"><div class="batch-row-head">' + icon('stack') + ' 第 ' + (i + 1) + ' 条' +
      '<button class="btn btn-sm btn-ghost" type="button" data-act="batch-row-remove" data-row="' + i + '">' + icon('trash') + '移除</button></div>' +
      '<div class="batch-fields">' + fields.map(function (f) {
        return fieldHtml(f, values[f.name], 'create', 'r' + i);
      }).join('') + '</div></div>';
  }
  function batchValues() {
    return $$('.batch-row').map(function (row) {
      var v = {};
      $$('[name]', row).forEach(function (el) { if (el.name.indexOf('__') !== 0) v[el.name] = el.value; });
      return v;
    });
  }
  function renderBatchRows(kind, values) {
    var box = $('#batchRows');
    if (!box) return;
    values = values || [{}];
    box.innerHTML = values.map(function (v, i) { return batchRowHtml(kind, i, v); }).join('');
    var cnt = $('#batchCount');
    if (cnt) cnt.textContent = '共 ' + values.length + ' 条';
    var sub = $('[data-act="submit-batch-add"]');
    if (sub) sub.innerHTML = icon('send') + '提交 ' + values.length + ' 条';
  }
  function openBatchAdd(kind) {
    var book = kind === 'book';
    var fields = book ? BOOK_FIELDS : CAT_FIELDS;
    var body = '<div id="drawerAlert"></div>' +
      '<div class="hint-bar">' + icon('info') + '<span>一次提交多条记录，服务端返回创建成功的' + (book ? '图书' : '分类') +
      '列表。每行都会按 ' + (book ? 'BookCreate' : 'CategoryCreate') + ' 的规则单独校验。</span></div>' +
      '<div class="batch-rows" id="batchRows"></div>' +
      '<div style="margin-top:12px"><button class="btn btn-sm" type="button" data-act="batch-row-add" data-kind="' + kind + '">' + icon('plus') + '添加一行</button></div>';
    openDrawer({
      title: '批量录入' + (book ? '图书' : '分类'),
      subtitle: 'POST /' + (book ? 'book' : 'category') + '/batch-add · ' + (book ? 'BookCreate[]' : 'CategoryCreate[]'),
      wide: book, body: body,
      foot: '<span class="muted" id="batchCount">共 2 条</span><span class="spacer"></span>' +
        '<button class="btn" type="button" data-act="close-overlay">取消</button>' +
        '<button class="btn btn-primary" type="button" id="primarySubmit" data-act="submit-batch-add" data-kind="' + kind + '">' + icon('send') + '提交 2 条</button>'
    });
    renderBatchRows(kind, [{}, {}]);
  }
  function submitBatchAdd(btn) {
    var kind = btn.dataset.kind;
    var fields = kind === 'book' ? BOOK_FIELDS : CAT_FIELDS;
    runWrite(btn, async function () {
      var values = batchValues();
      if (!values.length) { toast('warning', '没有可提交的记录', '请至少添加一行'); return; }
      var errs = [];
      values.forEach(function (v, i) {
        var e = validate(v, fields, 'create');
        Object.keys(e).forEach(function (k) { errs.push('第 ' + (i + 1) + ' 行 · ' + e[k]); });
      });
      if (errs.length) {
        $('#drawerAlert').innerHTML = '<div class="inline-alert">' + icon('alert') +
          '<div><strong>有 ' + errs.length + ' 处需要修改：</strong><br>' + errs.map(esc).join('<br>') + '</div></div>';
        toast('warning', '请检查录入内容', '共 ' + errs.length + ' 处校验未通过');
        return;
      }
      var payload = values.map(function (v) { return buildPayload(v, fields, 'create'); });
      if (kind === 'book') await S.api.batchAddBooks(payload);
      else await S.api.batchAddCategories(payload);
      afterWrite(kind, '成功录入 ' + payload.length + ' 条记录');
    });
  }

  /* ---------- 批量更新（按筛选条件） ---------- */
  function openBatchUpdate(kind) {
    var book = kind === 'book';
    var f = batchFilters(kind);
    var fields = (book ? BOOK_FIELDS : CAT_FIELDS).map(function (x) {
      return Object.assign({}, x, { required: false, help: '留空表示不更新该字段' });
    });
    var body = '<div id="drawerAlert"></div><div id="impactBox"></div>' +
      '<div class="hint-bar">' + icon('info') + '<span>批量更新按<strong>筛选条件</strong>作用：下方只填写要修改的字段，留空字段不会提交。' +
      '筛选条件取自列表页工具栏，与「按筛选删除」一致。</span></div>' +
      '<div class="form-grid">' + fields.map(function (x, i) { return fieldHtml(x, '', 'update', 'bu' + i); }).join('') + '</div>';
    openDrawer({
      title: '按筛选条件批量更新' + (book ? '图书' : '分类'),
      subtitle: 'PATCH /' + (book ? 'book' : 'category') + '/batch-update · filters + update_data',
      wide: book, body: body,
      foot: '<button class="btn" type="button" data-act="close-overlay">取消</button><span class="spacer"></span>' +
        '<button class="btn btn-primary" type="button" id="primarySubmit" data-act="submit-batch-update" data-kind="' + kind + '">' + icon('check') + '提交更新</button>'
    });
    fillImpact(kind, f);
  }
  function submitBatchUpdate(btn) {
    var kind = btn.dataset.kind;
    var fields = kind === 'book' ? BOOK_FIELDS : CAT_FIELDS;
    runWrite(btn, async function () {
      var v = readForm($('#drawerBody'));
      var errs = validate(v, fields, 'update');
      if (Object.keys(errs).length) { showFieldErrors(errs); toast('warning', '请检查填写内容', '有字段未通过校验'); return; }
      var updateData = buildPayload(v, fields, 'update', null, null);
      if (!Object.keys(updateData).length) { toast('warning', '没有填写更新内容', '请至少填写一个要修改的字段'); return; }
      var f = batchFilters(kind);
      if (kind === 'book') await S.api.batchUpdateBooks(f, updateData);
      else await S.api.batchUpdateCategories(f, updateData);
      afterWrite(kind, '已按筛选条件批量更新');
    });
  }

  /* ---------- 批量删除（按筛选条件 + 危险确认） ---------- */
  function openBatchDelete(kind) {
    var book = kind === 'book';
    var f = batchFilters(kind);
    openConfirm({
      title: '按筛选条件批量删除？',
      subtitle: 'DELETE /' + (book ? 'book' : 'category') + '/batch-delete',
      body: '<div id="impactBox"></div>' +
        '<div class="inline-alert" style="margin-top:12px">' + icon('alert') +
        '<div><strong>此操作不可撤销。</strong>删除范围由列表页当前的筛选条件决定，而不是勾选的行。' +
        '请确认上方「当前筛选」与「预计影响」符合预期。</div></div>',
      confirmText: '确认批量删除', danger: true, requireCheck: true,
      onConfirm: function (btn) {
        return runConfirm(btn, async function () {
          if (kind === 'book') await S.api.batchDeleteBooks(f);
          else await S.api.batchDeleteCategories(f);
          afterWrite(kind, '已按筛选条件批量删除');
        });
      }
    });
    fillImpact(kind, f);
  }

  /* ==================== ⑪ 关联浏览视图 ==================== */
  function segBtn(label, active, act, attrs) {
    return '<button type="button" class="' + (active ? 'active' : '') + '" data-act="' + act + '" ' + (attrs || '') + '>' + esc(label) + '</button>';
  }
  function joinSwitch(scope, join) {
    return '<div class="segmented">' +
      segBtn('全部（含空分类 / 未归类）', join === 'left', 'join-' + scope, 'data-join="left"') +
      segBtn('仅已有藏书的', join === 'inner', 'join-' + scope, 'data-join="inner"') + '</div>';
  }
  function pagedSwitch(scope, paged) {
    return '<div class="segmented">' +
      segBtn('分页浏览', paged, 'paged-' + scope, 'data-paged="true"') +
      segBtn('查看全部', !paged, 'paged-' + scope, 'data-paged="false"') + '</div>';
  }
  function viewHead(title, desc, keys, switches) {
    return '<div class="section-head"><div><h2>' + esc(title) + '</h2><p>' + esc(desc) + '</p></div>' +
      '<div class="head-actions">' + infoBtn(keys, '本页接口') +
      '<button class="btn btn-sm" type="button" data-act="refresh-view">' + icon('refresh') + '刷新</button></div></div>' +
      '<div class="view-switch">' + switches + '<span class="spacer"></span><span class="muted" style="font-size:12px">切换后立即重新查询</span></div>';
  }

  /* ---------- 分类书架：CategoryWithBooks ---------- */
  function renderShelf() {
    var s = state.shelf;
    $('#view').innerHTML = '<div class="view-inner">' +
      viewHead('分类书架', '按分类查看其下藏书；可切换是否包含暂无图书的分类，以及是否分页。',
        'joinCatInner,joinCatLeft,pageCatInner,pageCatLeft',
        joinSwitch('shelf', s.join) + pagedSwitch('shelf', s.paged)) +
      '<div class="hint-bar">' + icon('info') + '<span><strong>「全部」</strong>会显示所有分类，包括还没有藏书的分类；<strong>「仅已有藏书的」</strong>会过滤掉空分类。对应接口的左外连接 / 内连接两种查询方式。</span></div>' +
      '<div id="shelfData"></div></div>';
    loadShelf();
  }
  async function loadShelf() {
    var zone = 'shelfData', box = $('#' + zone);
    if (!box) return;
    bindRetry(zone, loadShelf);
    var s = state.shelf;
    box.innerHTML = loadingHtml('cards');
    var q = s.paged ? { page: s.page, page_size: s.page_size } : {};
    try {
      var r = await S.api.listCategoriesWithBooks(s.join, s.paged, q);
      var d = r.data;
      var items = s.paged ? (d.items || []) : (Array.isArray(d) ? d : []);
      var total = s.paged ? d.total : items.length;
      syncConnBase();
      if (!items.length) {
        box.innerHTML = '<div class="card">' + emptyHtml(
          s.join === 'inner' ? '还没有包含图书的分类' : '还没有任何分类',
          s.join === 'inner' ? '可以切换为「全部」查看空分类，或先录入图书与分类。' : '先创建分类，再把图书归到书架上。',
          (s.join === 'inner' ? '<button class="btn" type="button" data-act="join-shelf" data-join="left">' + icon('refresh') + '查看全部分类</button>' : '') +
          '<button class="btn btn-primary" type="button" data-act="cat-new">' + icon('plus') + '新增分类</button>') + '</div>';
        return;
      }
      box.innerHTML = '<div class="shelf-grid">' + items.map(function (c) {
        var books = c.books || [];
        return '<div class="shelf-card"><div class="shelf-card-head"><div class="shelf-icon">' + icon('folder') + '</div>' +
          '<div style="min-width:0"><h3>' + esc(c.name) + ' <span class="muted mono" style="font-size:11px">#' + esc(c.id) + '</span></h3>' +
          '<p>' + esc(c.description || '暂无描述') + '</p></div>' +
          '<span class="badge ' + (books.length ? 'badge-brand' : '') + '">' + books.length + ' 本</span></div>' +
          (books.length ? '<ul class="shelf-books">' + books.slice(0, 5).map(function (b, i) {
            return '<li><span class="b-index">' + (i + 1) + '</span><span class="b-name" title="' + attr(b.title) + '">' + esc(b.title) + '</span>' +
              '<span class="b-author">' + esc(b.author) + '</span></li>';
          }).join('') + (books.length > 5 ? '<li class="shelf-empty">还有 ' + (books.length - 5) + ' 本，前往图书管理查看</li>' : '') + '</ul>'
            : '<div class="shelf-empty">这个分类下暂时没有图书</div>') +
          '</div>';
      }).join('') + '</div>' +
        (s.paged ? '<div class="card" style="margin-top:16px">' + pagerHtml('shelf', d.page, d.page_size, total) + '</div>' : '');
    } catch (err) {
      markRequestError(err);
      box.innerHTML = '<div class="card">' + errorHtml(err, zone) + '</div>';
    }
  }

  /* ---------- 图书归类：BookWithCategory ---------- */
  function renderCatalog() {
    var s = state.catalog;
    $('#view').innerHTML = '<div class="view-inner">' +
      viewHead('图书归类', '逐本查看图书所属分类；可切换是否包含尚未归类的图书。',
        'joinBookInner,joinBookLeft,pageBookInner,pageBookLeft',
        '<div class="segmented">' +
        segBtn('全部（含未归类）', s.join === 'left', 'join-catalog', 'data-join="left"') +
        segBtn('仅已归类图书', s.join === 'inner', 'join-catalog', 'data-join="inner"') + '</div>' +
        pagedSwitch('catalog', s.paged)) +
      '<div class="hint-bar">' + icon('info') + '<span>未关联分类的图书在「全部」视图中仍会列出，但其分类字段为空；「仅已归类」会将其过滤掉。</span></div>' +
      '<div id="catalogData"></div></div>';
    loadCatalog();
  }
  async function loadCatalog() {
    var zone = 'catalogData', box = $('#' + zone);
    if (!box) return;
    bindRetry(zone, loadCatalog);
    var s = state.catalog;
    box.innerHTML = '<div class="card">' + loadingHtml('table') + '</div>';
    var q = s.paged ? { page: s.page, page_size: s.page_size } : {};
    try {
      var r = await S.api.listBooksWithCategory(s.join, s.paged, q);
      var d = r.data;
      var items = s.paged ? (d.items || []) : (Array.isArray(d) ? d : []);
      var total = s.paged ? d.total : items.length;
      syncConnBase();
      if (!items.length) {
        box.innerHTML = '<div class="card">' + emptyHtml('没有可显示的图书', '可能所有图书都未归类，或馆藏为空。',
          (s.join === 'inner' ? '<button class="btn" type="button" data-act="join-catalog" data-join="left">查看全部图书</button>' : '') +
          '<button class="btn btn-primary" type="button" data-act="book-new">' + icon('plus') + '新增图书</button>') + '</div>';
        return;
      }
      box.innerHTML = '<div class="card"><div class="table-wrap"><table class="data-table"><thead><tr>' +
        '<th>书名</th><th>作者</th><th>ISBN</th><th>所属分类</th><th>分类描述</th></tr></thead><tbody>' +
        items.map(function (b) {
          var c = b.category;
          return '<tr><td data-label="书名"><strong>' + esc(b.title) + '</strong></td>' +
            '<td data-label="作者">' + esc(b.author) + '</td>' +
            '<td data-label="ISBN" class="mono">' + esc(b.isbn) + '</td>' +
            '<td data-label="所属分类">' + (c ? '<span class="badge badge-brand">' + esc(c.name) + '</span> <span class="muted mono">#' + esc(c.id) + '</span>' : '<span class="badge">未归类</span>') + '</td>' +
            '<td data-label="分类描述" class="muted truncate">' + esc(c ? (c.description || '—') : '—') + '</td></tr>';
        }).join('') + '</tbody></table></div>' +
        (s.paged ? pagerHtml('catalog', d.page, d.page_size, total) : '') + '</div>';
    } catch (err) {
      markRequestError(err);
      box.innerHTML = '<div class="card">' + errorHtml(err, zone) + '</div>';
    }
  }

  /* ---------- 书目报表：FlatBookResponse ---------- */
  function renderReport() {
    var s = state.report;
    $('#view').innerHTML = '<div class="view-inner">' +
      viewHead('书目报表', '只保留书名、价格与分类名三个字段的精简清单；分页版按价格从高到低排列。',
        'joinColumns,pageColumns', pagedSwitch('report', s.paged)) +
      '<div class="hint-bar">' + icon('info') + '<span>分页版使用带排序的自定义列查询（价格降序），适合快速找出高价藏书；「查看全部」返回不分页的完整清单。</span></div>' +
      '<div id="reportData"></div></div>';
    loadReport();
  }
  async function loadReport() {
    var zone = 'reportData', box = $('#' + zone);
    if (!box) return;
    bindRetry(zone, loadReport);
    var s = state.report;
    box.innerHTML = '<div class="card">' + loadingHtml('table') + '</div>';
    var q = s.paged ? { page: s.page, page_size: s.page_size } : {};
    try {
      var r = await S.api.listFlatBooks(s.paged, q);
      var d = r.data;
      var items = s.paged ? (d.items || []) : (Array.isArray(d) ? d : []);
      var total = s.paged ? d.total : items.length;
      syncConnBase();
      if (!items.length) {
        box.innerHTML = '<div class="card">' + emptyHtml('暂无书目数据', '录入图书后，这里会自动生成清单。',
          '<button class="btn btn-primary" type="button" data-act="book-new">' + icon('plus') + '新增图书</button>') + '</div>';
        return;
      }
      var offset = s.paged ? (d.page - 1) * d.page_size : 0;
      box.innerHTML = '<div class="card"><div class="card-head"><h2>书目清单</h2>' +
        '<span class="sub">' + (s.paged ? '价格降序 · 共 ' + total + ' 条' : '全部 ' + items.length + ' 条') + '</span></div>' +
        '<div class="report-list">' + items.map(function (b, i) {
          var rank = offset + i + 1;
          return '<div class="report-row"><span class="rank' + (rank <= 3 ? ' top' : '') + '">' + rank + '</span>' +
            '<span class="report-title" title="' + attr(b.book_title) + '">' + esc(b.book_title) + '</span>' +
            '<span class="report-cat">' + (b.category_name ? '<span class="badge badge-brand">' + esc(b.category_name) + '</span>' : '<span class="badge">未分类</span>') + '</span>' +
            '<span class="report-price">' + money(b.book_price) + '</span></div>';
        }).join('') + '</div>' +
        (s.paged ? pagerHtml('report', d.page, d.page_size, total) : '') + '</div>';
    } catch (err) {
      markRequestError(err);
      box.innerHTML = '<div class="card">' + errorHtml(err, zone) + '</div>';
    }
  }

  /* ==================== 连接设置 / 主题 / 演示场景 ==================== */
  function renderScenario() {
    var wrap = $('#scenario');
    if (!wrap) return;
    wrap.hidden = !S.config.mock;
    if (!S.config.mock) return;
    $('#scenarioSeg').innerHTML = S.scenarios.map(function (s) {
      return '<button type="button" class="' + (S.config.scenario === s.id ? 'active' : '') + '" data-act="scenario" data-id="' + s.id + '" title="' + attr(s.hint) + '">' + esc(s.label) + '</button>';
    }).join('');
  }
  function applyTheme() {
    var t = S.config.theme;
    var dark = t === 'dark' || (!t && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    var ic = $('#themeIcon');
    if (ic) ic.innerHTML = dark ? PATH.sun : PATH.moon;
  }
  function toggleTheme() {
    var cur = document.documentElement.getAttribute('data-theme');
    S.setConfig({ theme: cur === 'dark' ? 'light' : 'dark' });
    applyTheme();
  }
  function openSettings() {
    var c = S.config;
    var body = '<div id="drawerAlert"></div>' +
      '<div class="hint-bar">' + icon('info') + '<span>页面默认使用<strong>演示模式</strong>，无需后端即可体验全部功能与状态。' +
      '接入真实服务时关闭演示模式并填写 API 基础地址。</span></div>' +
      '<div class="form-grid">' +
      '<div class="field span-2"><label for="setBase">API 基础地址</label>' +
      '<input class="control" id="setBase" type="text" spellcheck="false" autocomplete="off" value="' + attr(c.baseUrl) + '" placeholder="http://localhost:8000" />' +
      '<div class="field-help">对应 FastAPI 服务根地址，不含末尾斜杠。本页所有路径都按此地址拼接。</div></div>' +
      '<div class="field span-2"><label>数据模式</label>' +
      '<label class="inline-check"><input type="checkbox" id="setMock"' + (c.mock ? ' checked' : '') + ' /> 使用演示数据（关闭后发起真实网络请求）</label></div>' +
      '<div class="field span-2"><label for="setTheme">界面主题</label>' +
      '<select class="control" id="setTheme" data-theme-select>' +
      '<option value="auto"' + (!c.theme ? ' selected' : '') + '>跟随系统</option>' +
      '<option value="light"' + (c.theme === 'light' ? ' selected' : '') + '>浅色</option>' +
      '<option value="dark"' + (c.theme === 'dark' ? ' selected' : '') + '>深色</option></select></div>' +
      '</div>' +
      '<div class="form-divider">演示场景</div>' +
      '<div class="card" style="box-shadow:none"><div class="card-body">' +
      S.scenarios.map(function (s) { return '<div class="kv-pair"><span>' + esc(s.label) + '</span><strong style="font-weight:500;text-align:right">' + esc(s.hint) + '</strong></div>'; }).join('') +
      '</div></div>' +
      '<div class="form-divider">连接自检</div>' +
      '<div id="setTestResult"></div>' +
      '<button class="btn" type="button" data-act="test-connection" id="testConnBtn">' + icon('send') + '测试连接</button>' +
      '<div class="form-divider">接入提示（dev / prod）</div>' +
      '<div class="card" style="box-shadow:none"><div class="card-body" style="font-size:12.5px;line-height:1.8;color:var(--text-2)">' +
      '<strong style="color:var(--text)">开发环境</strong><br>浏览器直连 <code class="mono">http://localhost:8000</code> 属于跨域请求，FastAPI 需启用 CORS 中间件并放行对应的方法与请求头。<br><br>' +
      '<strong style="color:var(--text)">生产环境</strong><br>建议用 Nginx 把 <code class="mono">/api</code> 反向代理到后端，前端同源访问，避免跨域与地址暴露；同时为写操作补充鉴权。<br><br>' +
      '<strong style="color:var(--text)">已知约束</strong><br>文档中的批量删除使用带请求体的 DELETE，部分网关 / CDN 会剥离该请求体；如遇异常可改为代理层转发或由后端提供替代接口。' +
      '批量接口的筛选条件留空会命中全表，生产环境应增加权限校验与影响行数上限。<br><br>' +
      '<strong style="color:var(--text)">数据来源</strong><br>Book Management API · OpenAPI 3.1.0 · FastAPI + SQLAlchemy + aiomysql，共 26 个端点。' +
      '</div></div>';
    openDrawer({
      title: '连接设置',
      subtitle: '配置数据来源、界面主题与演示场景',
      body: body,
      foot: '<button class="btn" type="button" data-act="reset-demo">' + icon('refresh') + '重置演示数据</button><span class="spacer"></span>' +
        '<button class="btn" type="button" data-act="close-overlay">取消</button>' +
        '<button class="btn btn-primary" type="button" id="primarySubmit" data-act="save-settings">' + icon('check') + '保存并刷新</button>'
    });
  }
  async function testConnection(btn) {
    var result = $('#setTestResult');
    var mock = $('#setMock').checked;
    btnLoading(btn, true);
    if (mock) {
      result.innerHTML = '<div class="inline-alert success">' + icon('checkCircle') + '<div>当前为演示模式，数据由内置引擎提供，无需连接后端。</div></div>';
      btnLoading(btn, false);
      return;
    }
    var base = $('#setBase').value.trim().replace(/\/+$/, '');
    result.innerHTML = '<div class="inline-alert warning">' + icon('refresh') + '<div>正在请求 <code class="mono">' + esc(base + '/category/') + '</code> …</div></div>';
    try {
      var ctrl = new AbortController();
      var timer = setTimeout(function () { ctrl.abort(); }, 8000);
      var resp = await fetch(base + '/category/?page=1&page_size=1', { signal: ctrl.signal, headers: { Accept: 'application/json' } });
      clearTimeout(timer);
      var txt = await resp.text();
      var data = null;
      try { data = JSON.parse(txt); } catch (e) { /* 非 JSON 响应 */ }
      if (!resp.ok) {
        result.innerHTML = '<div class="inline-alert">' + icon('alert') + '<div><strong>连接失败：HTTP ' + resp.status + '</strong><br>' + esc(S.humanMessage(resp.status, data && data.detail)) + '</div></div>';
        return;
      }
      result.innerHTML = '<div class="inline-alert success">' + icon('checkCircle') + '<div><strong>连接成功</strong><br>' +
        '服务端返回 HTTP ' + resp.status + (data && data.total != null ? '，当前共有 ' + esc(data.total) + ' 个分类。' : '。') + '</div></div>';
      syncConnBase();
    } catch (e) {
      result.innerHTML = '<div class="inline-alert">' + icon('alert') + '<div><strong>无法连接</strong><br>' +
        esc(e && e.name === 'AbortError' ? '请求超时，请检查服务是否已启动。' : S.humanMessage(0)) +
        '<br>请确认地址、后端状态以及 CORS 配置。</div></div>';
    } finally {
      btnLoading(btn, false);
    }
  }
  function saveSettings(btn) {
    var base = $('#setBase').value.trim().replace(/\/+$/, '');
    var mock = $('#setMock').checked;
    var theme = $('#setTheme').value;
    if (!mock && !/^https?:\/\//i.test(base)) {
      $('#drawerAlert').innerHTML = '<div class="inline-alert">' + icon('alert') + '<div>请填写以 http:// 或 https:// 开头的 API 基础地址，或开启演示模式。</div></div>';
      toast('warning', '地址格式不正确', '请检查 API 基础地址');
      return;
    }
    S.setConfig({ baseUrl: base, mock: mock, theme: theme === 'auto' ? null : theme });
    applyTheme();
    renderScenario();
    syncConnBase();
    closeOverlay();
    toast('success', '设置已保存', mock ? '正在使用演示数据' : '已切换到真实后端：' + base);
    refreshCurrent();
    ensureCats(true);
  }

  /* ==================== ⑫ 事件分发与初始化 ==================== */
  async function editBook(id) {
    openDrawer({
      title: '编辑图书', subtitle: '正在读取图书信息…',
      body: '<div id="drawerAlert"></div><div id="detailBody"></div>',
      foot: '<button class="btn" type="button" data-act="close-overlay">取消</button>'
    });
    bindRetry('detail', function () { editBook(id); });
    $('#detailBody').innerHTML = loadingHtml();
    try {
      var r = await S.api.getBook(id);
      openBookForm('edit', r.data || {});
    } catch (err) {
      markRequestError(err);
      $('#detailBody').innerHTML = errorHtml(err, 'detail');
    }
  }
  async function editCat(id) {
    openDrawer({
      title: '编辑分类', subtitle: '正在读取分类信息…',
      body: '<div id="drawerAlert"></div><div id="detailBody"></div>',
      foot: '<button class="btn" type="button" data-act="close-overlay">取消</button>'
    });
    bindRetry('detail', function () { editCat(id); });
    $('#detailBody').innerHTML = loadingHtml();
    try {
      var r = await S.api.getCategory(id);
      openCatForm('edit', r.data || {});
    } catch (err) {
      markRequestError(err);
      $('#detailBody').innerHTML = errorHtml(err, 'detail');
    }
  }
  function searchWithValidation(kind) {
    var form = $('#' + (kind === 'book' ? 'booksFilter' : 'catsFilter'));
    if (!form) return;
    if (kind === 'book') {
      var q = queryFrom(form);
      if (q.price_min !== undefined && q.price_max !== undefined && Number(q.price_min) > Number(q.price_max)) {
        toast('warning', '价格区间不正确', '最低价不能高于最高价');
        return;
      }
      state.books.page = 1;
      loadBooks();
    } else {
      state.cats.page = 1;
      loadCategories();
    }
  }

  Object.assign(actions, {
    'nav': function (el) { go(el.dataset.route); },
    'close-overlay': function () { closeOverlay(); },
    'open-settings': function () { openSettings(); },
    'toggle-theme': function () { toggleTheme(); },
    'toggle-sidebar': function () { $('.app').classList.add('nav-open'); },
    'close-sidebar': function () { $('.app').classList.remove('nav-open'); },
    'scenario': function (el) {
      S.setConfig({ scenario: el.dataset.id });
      renderScenario();
      var sc = S.scenarios.filter(function (s) { return s.id === el.dataset.id; })[0];
      toast('info', '演示场景已切换', sc ? sc.hint : '');
      refreshCurrent();
    },
    'retry': function (el) {
      var fn = retryMap[el.dataset.zone];
      if (fn) fn(); else refreshCurrent();
    },
    'page': function (el) {
      var scope = el.dataset.scope, p = Number(el.dataset.page);
      if (p < 1 || !state[scope]) return;
      state[scope].page = p;
      ({ books: loadBooks, cats: loadCategories, shelf: loadShelf, catalog: loadCatalog, report: loadReport })[scope]();
    },
    'refresh-view': function () { refreshCurrent(); },
    'info': function (el) { openApiInfo(el.dataset.keys); },

    'books-search': function () { searchWithValidation('book'); },
    'books-reset': function () {
      var f = $('#booksFilter'); if (f) f.reset();
      state.books.page = 1; state.pending = null; loadBooks();
    },
    'cats-search': function () { searchWithValidation('cat'); },
    'cats-reset': function () {
      var f = $('#catsFilter'); if (f) f.reset();
      state.cats.page = 1; loadCategories();
    },

    'book-new': function () { openBookForm('create'); },
    'book-edit': function (el) { editBook(el.dataset.id); },
    'book-detail': function (el) { openDetail('book', el.dataset.id); },
    'book-delete': function (el) { confirmDeleteSingle('book', el.dataset.id, el.dataset.title); },
    'cat-new': function () { openCatForm('create'); },
    'cat-edit': function (el) { editCat(el.dataset.id); },
    'cat-detail': function (el) { openDetail('cat', el.dataset.id); },
    'cat-delete': function (el) { confirmDeleteSingle('cat', el.dataset.id, el.dataset.title); },
    'detail-delete': function (el) { confirmDeleteSingle(el.dataset.kind, el.dataset.id, el.dataset.title); },
    'cat-view-books': function (el) { go('books', { category_id: el.dataset.id }); },

    'batch-books-add': function () { openBatchAdd('book'); },
    'batch-books-update': function () { openBatchUpdate('book'); },
    'batch-books-delete': function () { openBatchDelete('book'); },
    'batch-cats-add': function () { openBatchAdd('cat'); },
    'batch-cats-update': function () { openBatchUpdate('cat'); },
    'batch-cats-delete': function () { openBatchDelete('cat'); },
    'batch-row-add': function (el) {
      var v = batchValues(); v.push({}); renderBatchRows(el.dataset.kind, v);
    },
    'batch-row-remove': function (el) {
      var v = batchValues();
      if (v.length <= 1) { toast('warning', '至少保留一行', '如需取消操作请直接关闭窗口'); return; }
      v.splice(Number(el.dataset.row), 1);
      renderBatchRows(el.dataset.kind, v);
    },
    'submit-book': function (el) { submitBook(el); },
    'submit-cat': function (el) { submitCat(el); },
    'submit-batch-add': function (el) { submitBatchAdd(el); },
    'submit-batch-update': function (el) { submitBatchUpdate(el); },
    'retry-submit': function () {
      if (!lastSubmit || !lastSubmit.fn) { toast('info', '无需重试', '请重新点击提交按钮'); return; }
      var btn = $('#primarySubmit') || lastSubmit.btn;
      runWrite(btn, lastSubmit.fn);
    },
    'confirm-yes': function (el) {
      var chk = $('#confirmCheck');
      if (chk && !chk.checked) { toast('warning', '请先确认', '请勾选「我已确认影响范围」后再继续'); return; }
      var fn = confirmMap[el.dataset.id];
      if (fn) fn(el);
    },
    'recount': function (el) {
      var btn = $('[data-act="confirm-yes"]');
      if (btn) btn.disabled = false;
      fillImpact(el.dataset.kind, batchFilters(el.dataset.kind));
    },

    'join-shelf': function (el) { state.shelf.join = el.dataset.join; state.shelf.page = 1; renderShelf(); },
    'paged-shelf': function (el) { state.shelf.paged = el.dataset.paged === 'true'; state.shelf.page = 1; renderShelf(); },
    'join-catalog': function (el) { state.catalog.join = el.dataset.join; state.catalog.page = 1; renderCatalog(); },
    'paged-catalog': function (el) { state.catalog.paged = el.dataset.paged === 'true'; state.catalog.page = 1; renderCatalog(); },
    'paged-report': function (el) { state.report.paged = el.dataset.paged === 'true'; state.report.page = 1; renderReport(); },

    'test-connection': function (el) { testConnection(el); },
    'save-settings': function () { saveSettings(); },
    'reset-demo': function () {
      S.setConfig({ mock: true, scenario: 'normal' });
      toast('info', '正在重置演示数据', '页面将重新载入初始数据');
      setTimeout(function () { location.reload(); }, 500);
    }
  });

  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
    if (!el) return;
    var fn = actions[el.dataset.act];
    if (!fn) return;
    if (el.tagName === 'BUTTON' || el.tagName === 'A') e.preventDefault();
    fn(el, e);
  });
  document.addEventListener('change', function (e) {
    var el = e.target;
    if (el.hasAttribute && el.hasAttribute('data-page-size')) {
      var scope = el.getAttribute('data-page-size');
      if (state[scope]) { state[scope].page_size = Number(el.value); state[scope].page = 1; refreshCurrent(); }
    }
    if (el.hasAttribute && el.hasAttribute('data-theme-select')) {
      S.setConfig({ theme: el.value === 'auto' ? null : el.value });
      applyTheme();
    }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if ($('#overlayRoot').innerHTML) closeOverlay();
      else $('.app').classList.remove('nav-open');
      return;
    }
    var typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || '');
    if (e.key === '/' && !typing) {
      var box = $('#view .search-box .control');
      if (box) { e.preventDefault(); box.focus(); }
    }
    if (e.key === 'Enter' && typing && e.target.closest && e.target.closest('form.toolbar')) {
      e.preventDefault();
      var form = e.target.closest('form.toolbar');
      if (form.id === 'booksFilter') searchWithValidation('book');
      else if (form.id === 'catsFilter') searchWithValidation('cat');
    }
  });
  $('#menuBtn').addEventListener('click', function () { $('.app').classList.add('nav-open'); });
  $('#sidebarClose').addEventListener('click', function () { $('.app').classList.remove('nav-open'); });
  $('#scrim').addEventListener('click', function () { $('.app').classList.remove('nav-open'); });
  $('#themeBtn').addEventListener('click', toggleTheme);
  $('#topSetting').addEventListener('click', openSettings);
  $('#sideSetting').addEventListener('click', openSettings);
  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    if (mq.addEventListener) mq.addEventListener('change', function () { if (!S.config.theme) applyTheme(); });
  }

  /* ---------- 启动 ---------- */
  function init() {
    applyTheme();
    renderScenario();
    syncConnBase();
    go('dashboard');
    ensureCats();
  }
  init();
})();
