// 手機「返回」：先關掉目前開著的東西（視窗、明細、非首頁的分頁），都關完了才離開這一頁。
// 用法：BackNav.init([[是否開著, 怎麼關], ...])，由底層排到最上層。
//   是否開著：CSS 選擇器或函式；怎麼關：要點的按鈕（CSS 選擇器）或函式
(() => {
  let layers = [], armed = false, moving = false, timer = 0;
  const test = o => typeof o === 'function' ? !!o() : !!document.querySelector(o);
  const open = () => layers.filter(l => test(l[0]));
  const depth = () => (history.state && history.state.bk) || 0;
  const shut = l => { const c = l[1]; if (typeof c === 'function') c(); else document.querySelector(c)?.click(); };

  // 讓瀏覽器紀錄的層數和畫面上開著的層數一致
  function sync() {
    if (!armed || moving) return;
    const n = open().length, d = depth();
    if (n > d) for (let i = d + 1; i <= n; i++) history.pushState({ bk: i }, '');
    else if (n < d) { moving = true; clearTimeout(timer); timer = setTimeout(() => { moving = false; }, 600); history.go(n - d); }
  }

  function init(list) {
    layers = list;
    if (depth()) history.replaceState({ bk: 0 }, '');   // 重新整理後從頭算
    window.addEventListener('popstate', () => {
      if (moving) { moving = false; clearTimeout(timer); return; }   // 自己用按鈕關掉的，紀錄已經對齊
      let list = open();
      while (list.length > depth()) {
        shut(list[list.length - 1]);
        const next = open();
        if (next.length >= list.length) break;   // 沒關成（例如按了取消），稍後由 sync 補回
        list = next;
      }
    });
    const later = () => { armed = true; setTimeout(sync, 0); };
    document.addEventListener('click', later, true);
    document.addEventListener('keyup', later, true);
    setInterval(sync, 700);   // 存檔後才自動關閉的視窗
  }
  window.BackNav = { init, sync, depth };
})();
