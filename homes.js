// 家的地址和座標：加密後才放在這裡，輸入密碼才解得開（PBKDF2 + AES-GCM）。
// 請不要把門牌地址或精確座標直接寫進這個公開的 repo。
const HOMES_ENC = {"v":1,"iter":600000,"salt":"8REWX2Ujco6IcfLmOItRcw==","iv":"acil12wS2mMLSQnn","ct":"GCceaVKmUD1nLDD8aaej/7afvD0RkASAyLGv03iiAIUheTcPK2OO9WN+e/IBdqr9NF+iEG6RQzinKnEyDXOh8Rh2NQyhwPkPhdJ8bJDbx5swrnjKAgYvpRg5fqOcXEkVJ6QLTLB2u5W3kcJH27LVdS/nvaBtTBdy+JDY8lmKoyIZhqPL+HvD3eKv56iFgYzyJzdx5Ej205wiev4zf+IgnjOY+BFcZ8HNmsyV5x4k9NvpbtmzWDEOy1dkATqOEpOprGXHtB6IaTCYTk4CbhJdr9/FaEIRbps58PdG5H5tj2IRYzrsgOp+p7nNuPmfHtYdzJbboCrEYNJ6iz/fBZwXI2mL52wExxQyfwQKWpjkCP2OtOaSNB/aScYBiB3r00pkZGAsE0QeqGAXOBVVLKudN4NR9g6SgCVm9Jy304nNM3xe0RzOUHPi3Q3beO9RcHdjgJxseb6z+8HjAl40jE3yVuDB+2p8QOiN0WagC5Zu2XPO5BzctIzPmeikMzehNj/MOyAZzeCPl5/1Zt5SNyqFyJf7mQWItT+hmKUOB/Jg2ZhGSt9RW72z3KEg3MCqv0UybOzIR1mVDg9/JrdihR2TdtHvjErmVYKF2bMqTJqgSPvHNPSSnN587k7Y2qDekT++6/htoltvUCQb3AD+Bm3uuYKPMWeLlW+4VlxkB+9yw9XRZyumDNLVn83TdmOzVGnC7CJaFUqVzJGpIpbZ5d+nYx8/ZGFxWfYCjXqGX/dW97kXHWs5UDMW/CWM3oUBUIcSI+7v4ui9kshhsdTGEYgBg0DCX4hkYN4nLdxjrIM4vzUno9VAblYAEOQuaTUOIiKwO6Jy7nnEY3cfKq0J+YDBnOgMBH4MUc42bxiUKDgKoDptpG26Y9TRPAPDBtxZPlevewXqFPte5OuigfpDmQ12NIb1/bDAqV/fl0dl88JkK29z7kHvy1QFWklfn1Y9Cqs/lKSTSThhwQPE4uuPIMH+q2HWgWXOwl4w2eBqIHymhNhfY38WsrA="};
const HOMES_KEY_STORE = 'food_map_home_key';      // 這台裝置記住的解鎖金鑰
const HOMES_SKIP_STORE = 'food_map_home_skip';    // 按過「先不用」，不再自動跳出
let HOMES = null;                                 // 解鎖後才有內容

const b64ToBytes = s => Uint8Array.from(atob(s), ch => ch.charCodeAt(0));
const bytesToB64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));

async function decryptHomes(rawKey) {
    const key = await crypto.subtle.importKey('raw', rawKey, 'AES-GCM', false, ['decrypt']);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64ToBytes(HOMES_ENC.iv) }, key, b64ToBytes(HOMES_ENC.ct));
    return JSON.parse(new TextDecoder().decode(plain));
}

// 開啟網頁時：這台裝置解鎖過就直接用
async function initHomes() {
    const saved = safeStorage.getItem(HOMES_KEY_STORE);
    if (saved) {
        try { HOMES = await decryptHomes(b64ToBytes(saved)); }
        catch (e) { safeStorage.removeItem(HOMES_KEY_STORE); }   // 密碼換過了，要重新輸入
    }
}

async function unlockHomes(password) {
    const pw = String(password).toLowerCase().replace(/[^a-z0-9]/g, '');
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
    const raw = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: b64ToBytes(HOMES_ENC.salt), iterations: HOMES_ENC.iter }, base, 256);
    HOMES = await decryptHomes(new Uint8Array(raw));   // 密碼錯會丟錯
    safeStorage.setItem(HOMES_KEY_STORE, bytesToB64(raw));
}

function updateHomeLockButton() {
    const btn = document.getElementById('btn-home-lock');
    if (!btn) return;
    btn.title = HOMES ? '家的位置已解鎖（點一下可鎖回去）' : '輸入密碼顯示家的位置';
    btn.setAttribute('aria-label', btn.title);
    btn.innerHTML = `<i data-lucide="${HOMES ? 'lock-open' : 'lock'}"></i>`;
    if (typeof lucide !== 'undefined') lucide.createIcons();
}

function setupHomeLock() {
    const modal = document.getElementById('modal-home-lock');
    const input = document.getElementById('home-lock-input');
    const msg = document.getElementById('home-lock-msg');
    const submit = document.getElementById('btn-home-lock-ok');
    const open = () => { msg.textContent = ''; input.value = ''; modal.classList.add('active'); setTimeout(() => input.focus(), 100); };
    const close = () => { modal.classList.remove('active'); safeStorage.setItem(HOMES_SKIP_STORE, '1'); };

    document.getElementById('btn-home-lock').addEventListener('click', () => {
        if (!HOMES) return open();
        if (!confirm('要在這台裝置鎖回家的位置嗎？下次要重新輸入密碼。')) return;
        HOMES = null;
        safeStorage.removeItem(HOMES_KEY_STORE);
        updateHomeLockButton();
        applyFiltersAndRender(false);
    });
    document.getElementById('btn-home-lock-skip').addEventListener('click', close);
    document.getElementById('form-home-lock').addEventListener('submit', async e => {
        e.preventDefault();
        if (!input.value.trim()) return;
        submit.disabled = true; msg.textContent = '解鎖中…';
        try {
            await unlockHomes(input.value);
            close();
            updateHomeLockButton();
            applyFiltersAndRender(false);
        } catch (err) {
            msg.textContent = window.crypto && crypto.subtle ? '密碼不對，再試一次' : '這個瀏覽器不支援解鎖，請用 https 網址開啟';
            input.select();
        } finally { submit.disabled = false; }
    });
    updateHomeLockButton();
    if (!HOMES && !safeStorage.getItem(HOMES_SKIP_STORE)) open();
}
