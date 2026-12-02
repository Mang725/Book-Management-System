/* ==================================================================
 * 云书房 · 数据访问层 (store.js)
 * ------------------------------------------------------------------
 * 职责：向上层 UI 提供语义化数据方法；向下双通道适配——
 *   ① 真实通道：按 OpenAPI 3.1 定义 fetch 调用 FastAPI 后端
 *   ② 演示通道：内置内存数据引擎，完整复刻 26 个端点语义
 * UI 层不感知通道差异，切换只需改配置。
 *
 * 接口清单与字段映射集中在本文件末尾 ENDPOINTS，供页面「接口信息」
 * 浮层与交付文档共用，保证实现与文档一致。
 * ================================================================== */
(function (global) {
  'use strict';

  var CONFIG_KEY = 'bookLibraryUI.config.v1';

  /* ==================== 错误模型 ==================== */
  function ApiError(status, message, opts) {
    opts = opts || {};
    var err = Error.call(this, message);
    this.name = 'ApiError';
    this.message = message;
    this.stack = err.stack;
    this.status = status;
    this.detail = opts.detail || null;      // 422 的 detail 原始数组
    this.isNetwork = !!opts.isNetwork;
    this.hint = opts.hint || '';
    this.payload = opts.payload || null;
  }
  ApiError.prototype = Object.create(Error.prototype);
  ApiError.prototype.constructor = ApiError;

  /** 把 HTTP 状态 / FastAPI 校验错误翻译成普通用户能读懂的提示 */
  function humanMessage(status, detail) {
    switch (status) {
      case 0:    return '无法连接到服务器，请检查服务是否已启动、地址是否正确，以及跨域（CORS）配置。';
      case 400:  return '请求内容有误，请检查填写的信息后重试。';
      case 401:  return '登录状态已失效，请重新登录后重试。';
      case 403:  return '没有权限执行此操作，请联系管理员。';
      case 404:  return '未找到这条记录，它可能已经被删除了。';
      case 409:  return '数据发生冲突（例如编号重复），请刷新后重试。';
      case 422:  return '部分字段未通过校验，请按提示修改后重新提交。';
      case 429:  return '操作太频繁了，请稍等片刻再试。';
      case 500:  return '服务暂时不可用，请稍后重试。';
      case 502:
      case 503:
      case 504:  return '服务响应超时或网关异常，请稍后重试。';
      default:   return '请求失败（HTTP ' + status + '），请重试。';
    }
  }

  /** 从 422 detail 中抽取 { 字段名: 提示 }，用于表单字段级回填 */
  function fieldErrors(err) {
    var out = {};
    var detail = err && err.detail;
    if (!Array.isArray(detail)) return out;
    detail.forEach(function (item) {
      var loc = item.loc || [];
      var field = String(loc[loc.length - 1] || '');
      // 嵌套 body: body.filters.keyword -> 取最后一段
      if (!field) field = '_form';
      out[field] = out[field] ? out[field] + '；' + item.msg : (item.msg || '校验未通过');
    });
    return out;
  }

  /* ==================== 配置 ==================== */
  var defaults = {
    baseUrl: 'http://localhost:8000',
    mock: true,          // 默认演示模式：双击页面即可完整体验
    scenario: 'normal',  // normal | empty | slow | server | validation | offline
    theme: null          // null = 跟随系统
  };

  var config = Object.assign({}, defaults);
  try {
    var saved = JSON.parse(localStorage.getItem(CONFIG_KEY) || '{}');
    Object.keys(defaults).forEach(function (k) {
      if (saved[k] !== undefined && saved[k] !== null) config[k] = saved[k];
    });
  } catch (e) { /* 隐私模式 / 损坏缓存：忽略，使用默认值 */ }

  var listeners = [];
  function persist() {
    try { localStorage.setItem(CONFIG_KEY, JSON.stringify(config)); } catch (e) { /* noop */ }
  }
  function setConfig(patch) {
    Object.assign(config, patch);
    persist();
    listeners.forEach(function (fn) { try { fn(config); } catch (e) { /* noop */ } });
  }
  function onConfigChange(fn) { listeners.push(fn); }

  var SCENARIOS = [
    { id: 'normal',     label: '正常',     hint: '完整数据，约 320ms 网络延迟' },
    { id: 'empty',      label: '空数据',   hint: '所有列表返回空，验证空状态' },
    { id: 'slow',       label: '慢加载',   hint: '延迟 1.8s，验证骨架屏与按钮加载态' },
    { id: 'server',     label: '服务异常', hint: '返回 HTTP 500，验证错误提示与重试' },
    { id: 'validation', label: '校验失败', hint: '写操作返回 422，验证字段级错误回填' },
    { id: 'offline',    label: '断网',     hint: '模拟网络不可达，验证连接提示' }
  ];

  /* ==================== 演示数据：种子 ==================== */
  var DAY = 86400000;
  var T0 = Date.now();
  function iso(daysAgo) { return new Date(T0 - daysAgo * DAY).toISOString(); }

  var RAW_CATS = [
    ['计算机科学', '程序设计、算法、操作系统、数据科学'],
    ['文学小说', '中外小说、散文与诗歌'],
    ['历史人文', '通史、断代史与人文随笔'],
    ['经济与管理', '经济学理论、商业与管理实践'],
    ['艺术设计', '设计原理、绘画与视觉艺术'],
    ['自然科学', '数学、物理、生物与科普'],
    ['少儿读物', '绘本、童话与青少年科普'],
    ['生活百科', '健康、烹饪、旅行与家居']
  ];

  // [书名, 作者, ISBN, 价格, 库存, 分类ID, 创建于N天前]
  var RAW_BOOKS = [
    ['深入理解计算机系统', 'Randal E. Bryant', '9787111544937', 139.00, 12, 1, 2],
    ['算法导论（第3版）', 'Thomas H. Cormen', '9787111407010', 128.00, 7, 1, 5],
    ['Python 编程：从入门到实践', 'Eric Matthes', '9787115428028', 89.00, 34, 1, 1],
    ['设计模式：可复用面向对象软件的基础', 'Erich Gamma', '9787111075752', 68.00, 0, 1, 12],
    ['数据库系统概念', 'Abraham Silberschatz', '9787111375296', 99.00, 3, 1, 18],
    ['百年孤独', '加西亚·马尔克斯', '9787544253994', 39.50, 26, 2, 4],
    ['活着', '余华', '9787506365437', 28.00, 41, 2, 3],
    ['围城', '钱钟书', '9787020024759', 32.00, 15, 2, 22],
    ['追风筝的人', '卡勒德·胡赛尼', '9787208061644', 36.00, 0, 2, 30],
    ['人类简史', '尤瓦尔·赫拉利', '9787508647357', 68.00, 19, 3, 6],
    ['万历十五年', '黄仁宇', '9787101054491', 42.00, 8, 3, 16],
    ['史记（精装全四册）', '司马迁', '9787101053661', 268.00, 2, 3, 40],
    ['国富论', '亚当·斯密', '9787100026390', 58.00, 11, 4, 25],
    ['卓有成效的管理者', '彼得·德鲁克', '9787111604358', 49.00, 23, 4, 9],
    ['精益创业', '埃里克·莱斯', '9787508635378', 45.00, 0, 4, 33],
    ['写给大家看的设计书', 'Robin Williams', '9787115194404', 59.00, 14, 5, 11],
    ['设计中的设计', '原研哉', '9787209049528', 72.00, 6, 5, 28],
    ['时间简史', '史蒂芬·霍金', '9787535732309', 45.00, 17, 6, 20],
    ['几何原本', '欧几里得', '9787542630476', 88.00, 4, 6, 46],
    ['自私的基因', '理查德·道金斯', '9787508631448', 56.00, 1, 6, 38],
    ['小王子', '圣埃克苏佩里', '9787020042494', 22.00, 52, 7, 7],
    ['夏洛的网', 'E.B.怀特', '9787532760844', 26.00, 30, 7, 14],
    ['中国国家地理·旅行指南', '中国国家地理杂志社', '9787503161239', 78.00, 9, 8, 27],
    ['家常菜谱大全', '王瑞秋', '9787538454211', 35.00, 0, 8, 50],
    ['断舍离', '山下英子', '9787549520749', 32.00, 21, 8, 21],
    ['重构：改善既有代码的设计', 'Martin Fowler', '9787111557998', 118.00, 5, 1, 8],
    ['微服务设计', 'Sam Newman', '9787115434010', 79.00, 2, 1, 35],
    ['未归档样书', '佚名', '9780000000000', 15.00, 1, null, 2],
    ['待分类期刊合订本', '编辑部', '9780000000001', 66.00, 0, null, 13],
    ['沉默的大多数', '王小波', '9787530212978', 34.00, 13, 2, 44]
  ];

  var COVER_COLORS = ['#5a72e8', '#8b6ee6', '#3f9ea8', '#d0814a', '#4f9d77', '#c25f7c', '#6a7fa8', '#b0803f'];
  function coverColor(id) { return COVER_COLORS[(id - 1) % COVER_COLORS.length]; }

  var DB = {
    categories: RAW_CATS.map(function (c, i) {
      return { id: i + 1, name: c[0], description: c[1], created_at: iso(60 - i * 3), updated_at: iso(i) };
    }),
    books: RAW_BOOKS.map(function (b, i) {
      return {
        id: i + 1, title: b[0], author: b[1], isbn: b[2], price: b[3], stock: b[4],
        category_id: b[5], created_at: iso(b[6]), updated_at: iso(Math.max(0, b[6] - 1))
      };
    }),
    nextCatId: RAW_CATS.length + 1,
    nextBookId: RAW_BOOKS.length + 1
  };

  /* ==================== 演示引擎：通用逻辑 ==================== */
  function clone(v) { return v == null ? v : JSON.parse(JSON.stringify(v)); }
  function nowIso() { return new Date().toISOString(); }
  function num(v, dflt) {
    if (v === '' || v === null || v === undefined) return dflt;
    var n = Number(v);
    return isNaN(n) ? dflt : n;
  }
  function truthy(v, dflt) {
    if (v === '' || v === null || v === undefined) return dflt;
    return v === true || v === 'true' || v === 1 || v === '1';
  }
  function has(v) { return v !== undefined && v !== null && v !== ''; }
  function like(text, kw) { return String(text == null ? '' : text).toLowerCase().indexOf(String(kw).toLowerCase()) >= 0; }

  /** 按 Filter / Query 过滤分类：keyword 通用模糊，name / description 分别匹配 */
  function filterCats(list, f) {
    f = f || {};
    return list.filter(function (c) {
      if (has(f.keyword) && !(like(c.name, f.keyword) || like(c.description, f.keyword))) return false;
      if (has(f.name) && !like(c.name, f.name)) return false;
      if (has(f.description) && !like(c.description, f.description)) return false;
      return true;
    });
  }

  /** 按 Filter / Query 过滤图书 */
  function filterBooks(list, f) {
    f = f || {};
    return list.filter(function (b) {
      if (has(f.keyword) && !(like(b.title, f.keyword) || like(b.author, f.keyword) || like(b.isbn, f.keyword))) return false;
      if (has(f.category_id) && b.category_id !== num(f.category_id, -1)) return false;
      if (has(f.price_min) && !(b.price >= num(f.price_min, 0))) return false;
      if (has(f.price_max) && !(b.price <= num(f.price_max, Infinity))) return false;
      if (has(f.stock_less_than) && !(b.stock < num(f.stock_less_than, Infinity))) return false;
      return true;
    });
  }

  /** 排序：OpenAPI 未定义 mode 语义，引擎采用 0=ID / 1=创建时间 / 2=价格(书)·名称(分类) */
  function sortList(list, q, kind) {
    q = q || {};
    var mode = has(q.mode) ? num(q.mode, 0) : 0;
    var desc = truthy(q.is_desc, true);
    var key = mode === 2 ? (kind === 'book' ? 'price' : 'name') : (mode === 1 ? 'created_at' : 'id');
    return list.slice().sort(function (a, b) {
      var r;
      if (typeof a[key] === 'number' && typeof b[key] === 'number') r = a[key] - b[key];
      else r = String(a[key]).localeCompare(String(b[key]), 'zh-CN');
      return desc ? -r : r;
    });
  }

  function paginate(list, q) {
    q = q || {};
    var page = Math.max(1, Math.floor(num(q.page, 1)));
    var size = Math.min(100, Math.max(1, Math.floor(num(q.page_size, 10))));
    return { total: list.length, page: page, page_size: size, items: clone(list.slice((page - 1) * size, page * size)) };
  }

  function catById(id) {
    var found = null;
    DB.categories.forEach(function (c) { if (c.id === Number(id)) found = c; });
    return found;
  }
  function bookById(id) {
    var found = null;
    DB.books.forEach(function (b) { if (b.id === Number(id)) found = b; });
    return found;
  }

  /* 联查结果装配 */
  function categoriesWithBooks(join) {
    return DB.categories
      .filter(function (c) { return join === 'left' || DB.books.some(function (b) { return b.category_id === c.id; }); })
      .map(function (c) {
        return {
          id: c.id, name: c.name, description: c.description,
          books: DB.books.filter(function (b) { return b.category_id === c.id; })
            .map(function (b) { return { title: b.title, author: b.author, isbn: b.isbn }; })
        };
      });
  }
  function booksWithCategory(join) {
    return DB.books
      .filter(function (b) { return join === 'left' || (b.category_id != null && !!catById(b.category_id)); })
      .map(function (b) {
        var c = b.category_id != null ? catById(b.category_id) : null;
        return {
          title: b.title, author: b.author, isbn: b.isbn,
          category: c ? { id: c.id, name: c.name, description: c.description } : null
        };
      });
  }
  function flatBooks(sortByPrice) {
    var list = DB.books.map(function (b) {
      var c = b.category_id != null ? catById(b.category_id) : null;
      return { book_title: b.title, book_price: b.price, category_name: c ? c.name : null };
    });
    if (sortByPrice) list.sort(function (a, b) { return b.book_price - a.book_price; });
    return list;
  }

  /* 写操作 */
  function createCat(data) {
    var c = {
      id: DB.nextCatId++, name: String(data.name),
      description: data.description === undefined ? null : data.description,
      created_at: nowIso(), updated_at: nowIso()
    };
    DB.categories.push(c);
    return clone(c);
  }
  function updateCat(id, data) {
    var c = catById(id);
    if (!c) return null;
    Object.keys(data || {}).forEach(function (k) {
      if (['name', 'description'].indexOf(k) >= 0 && data[k] !== undefined) c[k] = data[k];
    });
    c.updated_at = nowIso();
    return clone(c);
  }
  function deleteCat(id) {
    var idx = -1;
    DB.categories.forEach(function (c, i) { if (c.id === Number(id)) idx = i; });
    if (idx < 0) return false;
    var removed = DB.categories.splice(idx, 1)[0];
    // 模拟外键 SET NULL：分类删除后，其下图书变为「未分类」
    DB.books.forEach(function (b) { if (b.category_id === removed.id) { b.category_id = null; b.updated_at = nowIso(); } });
    return true;
  }
  function createBook(data) {
    var b = {
      id: DB.nextBookId++,
      title: String(data.title), author: String(data.author), isbn: String(data.isbn),
      price: Number(data.price), stock: data.stock === undefined ? 0 : Number(data.stock),
      category_id: data.category_id === undefined || data.category_id === null ? null : Number(data.category_id),
      created_at: nowIso(), updated_at: nowIso()
    };
    DB.books.push(b);
    return clone(b);
  }
  function updateBook(id, data) {
    var b = bookById(id);
    if (!b) return null;
    Object.keys(data || {}).forEach(function (k) {
      if (data[k] === undefined) return;
      if (k === 'price' || k === 'stock') b[k] = Number(data[k]);
      else if (k === 'category_id') b[k] = data[k] === null ? null : Number(data[k]);
      else if (['title', 'author', 'isbn'].indexOf(k) >= 0) b[k] = data[k];
    });
    b.updated_at = nowIso();
    return clone(b);
  }
  function deleteBook(id) {
    var idx = -1;
    DB.books.forEach(function (b, i) { if (b.id === Number(id)) idx = i; });
    if (idx < 0) return false;
    DB.books.splice(idx, 1);
    return true;
  }

  /* ==================== 演示引擎：路由 ==================== */
  function mockRoute(method, path, query, body) {
    var m, id;
    body = body || {};
    query = query || {};

    // ---- 分类 ----
    if (method === 'GET' && path === '/category/') {
      return { status: 200, data: paginate(sortList(filterCats(DB.categories, query), query, 'cat'), query) };
    }
    if (method === 'POST' && path === '/category/') return { status: 201, data: createCat(body) };
    if (method === 'POST' && path === '/category/batch-add') {
      var added = Array.isArray(body) ? body : (body.items || []);
      return { status: 200, data: added.map(createCat) };
    }
    if (method === 'PATCH' && path === '/category/batch-update') {
      var fc = (body.filters || {}), uc = body.update_data || {};
      var hitc = filterCats(DB.categories, fc);
      hitc.forEach(function (c) { updateCat(c.id, uc); });
      return { status: 200, data: { affected: hitc.length } };
    }
    if (method === 'DELETE' && path === '/category/batch-delete') {
      var dc = filterCats(DB.categories, body.filters || body || {});
      dc.forEach(function (c) { deleteCat(c.id); });
      return { status: 200, data: { affected: dc.length } };
    }
    if ((m = /^\/category\/(\d+)$/.exec(path))) {
      id = Number(m[1]);
      if (method === 'GET') return catById(id) ? { status: 200, data: clone(catById(id)) } : notFound();
      if (method === 'PATCH') { var uc2 = updateCat(id, body); return uc2 ? { status: 200, data: uc2 } : notFound(); }
      if (method === 'DELETE') return deleteCat(id) ? { status: 204, data: null } : notFound();
    }

    // ---- 图书 ----
    if (method === 'GET' && path === '/book/') {
      return { status: 200, data: paginate(sortList(filterBooks(DB.books, query), query, 'book'), query) };
    }
    if (method === 'POST' && path === '/book/') return { status: 200, data: createBook(body) };
    if (method === 'POST' && path === '/book/batch-add') {
      var arr = Array.isArray(body) ? body : (body.items || []);
      return { status: 200, data: arr.map(createBook) };
    }
    if (method === 'PATCH' && path === '/book/batch-update') {
      var hb = filterBooks(DB.books, body.filters || {});
      hb.forEach(function (b) { updateBook(b.id, body.update_data || {}); });
      return { status: 200, data: { affected: hb.length } };
    }
    if (method === 'DELETE' && path === '/book/batch-delete') {
      var db = filterBooks(DB.books, body.filters || body || {});
      db.forEach(function (b) { deleteBook(b.id); });
      return { status: 200, data: { affected: db.length } };
    }
    if ((m = /^\/book\/(\d+)$/.exec(path))) {
      id = Number(m[1]);
      if (method === 'GET') return bookById(id) ? { status: 200, data: clone(bookById(id)) } : notFound();
      if (method === 'PATCH') { var ub = updateBook(id, body); return ub ? { status: 200, data: ub } : notFound(); }
      if (method === 'DELETE') return deleteBook(id) ? { status: 204, data: null } : notFound();
    }

    // ---- 联查（无分页） ----
    if (method === 'GET' && path === '/book_and_category/CategoryWithBooks/inner') return { status: 200, data: categoriesWithBooks('inner') };
    if (method === 'GET' && path === '/book_and_category/CategoryWithBooks/left') return { status: 200, data: categoriesWithBooks('left') };
    if (method === 'GET' && path === '/book_and_category/BookWithCategory/inner') return { status: 200, data: booksWithCategory('inner') };
    if (method === 'GET' && path === '/book_and_category/BookWithCategory/left') return { status: 200, data: booksWithCategory('left') };
    if (method === 'GET' && path === '/book_and_category/columns') return { status: 200, data: flatBooks(false) };

    // ---- 联查（+ 分页） ----
    if (method === 'GET' && path === '/book_and_category_with_pagination/CategoryWithBooks/inner') return { status: 200, data: paginate(categoriesWithBooks('inner'), query) };
    if (method === 'GET' && path === '/book_and_category_with_pagination/CategoryWithBooks/left') return { status: 200, data: paginate(categoriesWithBooks('left'), query) };
    if (method === 'GET' && path === '/book_and_category_with_pagination/BookWithCategory/inner') return { status: 200, data: paginate(booksWithCategory('inner'), query) };
    if (method === 'GET' && path === '/book_and_category_with_pagination/BookWithCategory/left') return { status: 200, data: paginate(booksWithCategory('left'), query) };
    if (method === 'GET' && path === '/book_and_category_with_pagination/columns') return { status: 200, data: paginate(flatBooks(true), query) };

    return { status: 404, data: { detail: '未找到该接口：' + method + ' ' + path } };
  }

  function notFound() { return { status: 404, data: { detail: 'Not Found' } }; }

  function validationError(body) {
    var field = 'name';
    if (body && typeof body === 'object') {
      if ('title' in body) field = 'title';
      else if ('price' in body) field = 'price';
      else if ('filters' in body) field = 'filters';
      else field = Object.keys(body)[0] || 'name';
    }
    return {
      status: 422,
      data: { detail: [{ loc: ['body', field], msg: '演示场景：该字段未通过服务端校验，请修改后重试', type: 'value_error', input: null }] }
    };
  }

  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  /* ==================== 统一请求入口 ==================== */
  function buildQuery(query) {
    var usp = new URLSearchParams();
    Object.keys(query || {}).forEach(function (k) {
      var v = query[k];
      if (!has(v)) return;                    // 空值不下发，契合并非必填的参数语义
      usp.append(k, typeof v === 'boolean' ? String(v) : String(v));
    });
    var s = usp.toString();
    return s ? '?' + s : '';
  }

  /**
   * 统一请求：真实通道走 fetch，演示通道走内存引擎。
   * @returns Promise<{ status, data }>，非 2xx 抛出 ApiError
   */
  async function request(method, path, opts) {
    opts = opts || {};
    var query = opts.query || {};
    var body = opts.body;

    /* ---------- 演示通道 ---------- */
    if (config.mock) {
      var delay = config.scenario === 'slow' ? 1800 : 320;
      await wait(delay);
      if (config.scenario === 'offline') {
        throw new ApiError(0, humanMessage(0), { isNetwork: true });
      }
      if (config.scenario === 'server') {
        throw new ApiError(500, humanMessage(500), { payload: { detail: 'Internal Server Error' } });
      }
      if (config.scenario === 'validation' && method !== 'GET') {
        var vr = validationError(body);
        throw new ApiError(422, humanMessage(422, vr.data.detail), { detail: vr.data.detail });
      }
      var res;
      if (config.scenario === 'empty' && method === 'GET') {
        // 读请求返回空：列表类返回空 PageResponse 或空数组，单条返回 404
        if (/\/category\/$|^\/book\/$/.test(path) || /with_pagination/.test(path)) {
          res = { status: 200, data: paginate([], query) };
        } else if (/^\/category\/\d+$|^\/book\/\d+$/.test(path)) {
          res = notFound();
        } else {
          res = { status: 200, data: [] };
        }
      } else {
        res = mockRoute(method, path, query, body);
      }
      if (res.status >= 400) {
        throw new ApiError(res.status, humanMessage(res.status, res.data && res.data.detail), {
          detail: res.data && res.data.detail, payload: res.data
        });
      }
      return res;
    }

    /* ---------- 真实通道 ---------- */
    var base = String(config.baseUrl || '').replace(/\/+$/, '');
    if (!base) throw new ApiError(0, '尚未配置 API 基础地址，请在「连接设置」中填写。', { isNetwork: true });
    var url = base + path + buildQuery(query);

    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, 15000);
    var init = { method: method, signal: controller.signal, headers: { Accept: 'application/json' } };
    if (body !== undefined && body !== null) {
      init.headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(body);
    }

    var resp;
    try {
      resp = await fetch(url, init);
    } catch (e) {
      clearTimeout(timer);
      var aborted = e && e.name === 'AbortError';
      throw new ApiError(0, aborted ? '请求超时，服务器长时间没有响应，请检查服务状态后重试。' : humanMessage(0), { isNetwork: true, hint: aborted ? 'timeout' : 'network' });
    }
    clearTimeout(timer);

    var payload = null;
    if (resp.status !== 204) {
      var text = await resp.text();
      if (text) { try { payload = JSON.parse(text); } catch (e) { payload = text; } }
    }
    if (!resp.ok) {
      var detail = payload && payload.detail;
      throw new ApiError(resp.status, humanMessage(resp.status, detail), { detail: detail, payload: payload });
    }
    return { status: resp.status, data: payload };
  }

  /* ==================== 语义化 API（UI 只调用这一层） ==================== */
  var API = {
    // 分类
    listCategories: function (q) { return request('GET', '/category/', { query: q }); },
    getCategory: function (id) { return request('GET', '/category/' + id); },
    createCategory: function (d) { return request('POST', '/category/', { body: d }); },
    updateCategory: function (id, d) { return request('PATCH', '/category/' + id, { body: d }); },
    deleteCategory: function (id) { return request('DELETE', '/category/' + id); },
    batchAddCategories: function (list) { return request('POST', '/category/batch-add', { body: list }); },
    batchUpdateCategories: function (f, u) { return request('PATCH', '/category/batch-update', { body: { filters: f, update_data: u } }); },
    batchDeleteCategories: function (f) { return request('DELETE', '/category/batch-delete', { body: { filters: f } }); },

    // 图书
    listBooks: function (q) { return request('GET', '/book/', { query: q }); },
    getBook: function (id) { return request('GET', '/book/' + id); },
    createBook: function (d) { return request('POST', '/book/', { body: d }); },
    updateBook: function (id, d) { return request('PATCH', '/book/' + id, { body: d }); },
    deleteBook: function (id) { return request('DELETE', '/book/' + id); },
    batchAddBooks: function (list) { return request('POST', '/book/batch-add', { body: list }); },
    batchUpdateBooks: function (f, u) { return request('PATCH', '/book/batch-update', { body: { filters: f, update_data: u } }); },
    batchDeleteBooks: function (f) { return request('DELETE', '/book/batch-delete', { body: { filters: f } }); },

    // 关联联查（join: inner|left，paged: 是否走分页版）
    listCategoriesWithBooks: function (join, paged, q) {
      var root = paged ? '/book_and_category_with_pagination' : '/book_and_category';
      return request('GET', root + '/CategoryWithBooks/' + join, { query: paged ? q : {} });
    },
    listBooksWithCategory: function (join, paged, q) {
      var root = paged ? '/book_and_category_with_pagination' : '/book_and_category';
      return request('GET', root + '/BookWithCategory/' + join, { query: paged ? q : {} });
    },
    listFlatBooks: function (paged, q) {
      var root = paged ? '/book_and_category_with_pagination' : '/book_and_category';
      return request('GET', root + '/columns', { query: paged ? q : {} });
    }
  };

  /* ==================== 接口元数据（页面「接口信息」浮层 / 交付文档） ==================== */
  var ENDPOINTS = {
    catList:      { method: 'GET',    path: '/category/', summary: '查询所有分类', request: 'mode, is_desc, keyword, name, description, page, page_size', response: 'PageResponse<CategoryResponse>: total, page, page_size, items[].id/name/description/created_at/updated_at' },
    catGet:       { method: 'GET',    path: '/category/{category_id}', summary: '按 ID 查询分类', request: 'path: category_id', response: 'CategoryResponse: id, name, description, created_at, updated_at' },
    catCreate:    { method: 'POST',   path: '/category/', summary: '创建分类', request: 'CategoryCreate: name*, description', response: '201 · CategoryResponse' },
    catUpdate:    { method: 'PATCH',  path: '/category/{category_id}', summary: '更新分类', request: 'path: category_id; CategoryUpdate: name, description', response: 'CategoryResponse' },
    catDelete:    { method: 'DELETE', path: '/category/{category_id}', summary: '删除分类', request: 'path: category_id', response: '204 无内容' },
    catBatchAdd:  { method: 'POST',   path: '/category/batch-add', summary: '批量创建分类', request: 'CategoryCreate[]', response: 'CategoryResponse[]' },
    catBatchUpd:  { method: 'PATCH',  path: '/category/batch-update', summary: '批量更新分类', request: 'CategoryBatchUpdateRequest: filters(CategoryFilter) + update_data(CategoryUpdate)', response: '200 · {}（实现相关）' },
    catBatchDel:  { method: 'DELETE', path: '/category/batch-delete', summary: '批量删除分类', request: 'CategoryFilter: keyword, name, description', response: '200 · {}（实现相关）' },

    bookList:     { method: 'GET',    path: '/book/', summary: '查询所有图书', request: 'mode, is_desc, keyword, category_id, price_min, price_max, stock_less_than, page, page_size', response: 'PageResponse<BookResponse>: total, page, page_size, items[].id/title/author/isbn/price/stock/category_id/created_at/updated_at' },
    bookGet:      { method: 'GET',    path: '/book/{book_id}', summary: '查询单本图书', request: 'path: book_id', response: 'BookResponse' },
    bookCreate:   { method: 'POST',   path: '/book/', summary: '创建图书', request: 'BookCreate: title*, author*, isbn*, price*, stock=0, category_id', response: 'BookResponse' },
    bookUpdate:   { method: 'PATCH',  path: '/book/{book_id}', summary: '更新图书', request: 'BookUpdate: title, author, isbn, price, stock, category_id（均可选）', response: 'BookResponse' },
    bookDelete:   { method: 'DELETE', path: '/book/{book_id}', summary: '删除图书', request: 'path: book_id', response: '204 无内容' },
    bookBatchAdd: { method: 'POST',   path: '/book/batch-add', summary: '批量创建图书', request: 'BookCreate[]', response: 'BookResponse[]' },
    bookBatchUpd: { method: 'PATCH',  path: '/book/batch-update', summary: '批量更新图书', request: 'BookBatchUpdateRequest: filters(BookFilter) + update_data(BookUpdate)', response: '200 · {}（实现相关）' },
    bookBatchDel: { method: 'DELETE', path: '/book/batch-delete', summary: '批量删除图书', request: 'BookFilter: keyword, category_id, price_min, price_max, stock_less_than', response: '200 · {}（实现相关）' },

    joinCatInner: { method: 'GET', path: '/book_and_category/CategoryWithBooks/inner', summary: '分类→图书（仅有藏书）', request: '无参数', response: 'CategoryWithBooksResponse[]: id, name, description, books[].title/author/isbn' },
    joinCatLeft:  { method: 'GET', path: '/book_and_category/CategoryWithBooks/left', summary: '分类→图书（含空分类）', request: '无参数', response: 'CategoryWithBooksResponse[]' },
    joinBookInner:{ method: 'GET', path: '/book_and_category/BookWithCategory/inner', summary: '图书→分类（仅已归类）', request: '无参数', response: 'BookWithCategoryResponse[]: title, author, isbn, category{id,name,description}|null' },
    joinBookLeft: { method: 'GET', path: '/book_and_category/BookWithCategory/left', summary: '图书→分类（含未归类）', request: '无参数', response: 'BookWithCategoryResponse[]' },
    joinColumns:  { method: 'GET', path: '/book_and_category/columns', summary: '自定义列', request: '无参数', response: 'FlatBookResponse[]: book_title, book_price, category_name|null' },

    pageCatInner: { method: 'GET', path: '/book_and_category_with_pagination/CategoryWithBooks/inner', summary: '分类→图书（分页·仅有藏书）', request: 'page, page_size', response: 'PageResponse<CategoryWithBooksResponse>' },
    pageCatLeft:  { method: 'GET', path: '/book_and_category_with_pagination/CategoryWithBooks/left', summary: '分类→图书（分页·含空分类）', request: 'page, page_size', response: 'PageResponse<CategoryWithBooksResponse>' },
    pageBookInner:{ method: 'GET', path: '/book_and_category_with_pagination/BookWithCategory/inner', summary: '图书→分类（分页·仅已归类）', request: 'page, page_size', response: 'PageResponse<BookWithCategoryResponse>' },
    pageBookLeft: { method: 'GET', path: '/book_and_category_with_pagination/BookWithCategory/left', summary: '图书→分类（分页·含未归类）', request: 'page, page_size', response: 'PageResponse<BookWithCategoryResponse>' },
    pageColumns:  { method: 'GET', path: '/book_and_category_with_pagination/columns', summary: '自定义列（分页·价格降序）', request: 'page, page_size', response: 'PageResponse<FlatBookResponse>' }
  };

  /* ==================== 导出 ==================== */
  global.Store = {
    config: config,
    setConfig: setConfig,
    onConfigChange: onConfigChange,
    scenarios: SCENARIOS,
    endpoints: ENDPOINTS,
    request: request,
    api: API,
    ApiError: ApiError,
    fieldErrors: fieldErrors,
    humanMessage: humanMessage,
    coverColor: coverColor,
    coverColors: COVER_COLORS,
    // 供工作台统计使用（仅演示通道需要；真实通道由列表接口 total 提供）
    _debugDB: DB
  };
})(window);
