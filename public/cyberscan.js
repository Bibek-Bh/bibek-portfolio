// =========================================================
// Cyberscan — client-side cybersecurity tools
// All checks happen in the browser. Privacy by design.
// =========================================================

document.addEventListener('DOMContentLoaded', () => {
  setupPasswordCheck();
  setupIpLookup();
  setupExternalLinkBuilders();
});

async function setupPasswordCheck() {
  const input  = document.getElementById('pw-input');
  const btn    = document.getElementById('pw-check');
  const toggle = document.getElementById('pw-toggle');
  const result = document.getElementById('pw-result');
  const hashOut = document.getElementById('pw-hash');
  if (!input || !btn || !result) return;

  if (toggle) toggle.addEventListener('click', () => {
    const isPw = input.type === 'password';
    input.type = isPw ? 'text' : 'password';
    toggle.textContent = isPw ? 'hide' : 'show';
  });

  btn.addEventListener('click', async () => {
    const password = input.value;
    if (!password) { result.innerHTML = '<p class="result-warn">Type a password first.</p>'; return; }
    btn.disabled = true;
    if (hashOut) hashOut.style.display = 'block';
    result.innerHTML = '<p class="result-info">Checking… (only the first 5 chars of the hash are sent)</p>';
    try {
      const buffer = new TextEncoder().encode(password);
      const hashBuffer = await crypto.subtle.digest('SHA-1', buffer);
      const hashHex = Array.from(new Uint8Array(hashBuffer))
        .map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
      const prefix = hashHex.slice(0, 5);
      const suffix = hashHex.slice(5);
      if (hashOut) hashOut.innerHTML =
        `<span style="color:var(--accent)">${prefix}</span>` +
        `<span style="color:var(--text-faint)">${'•'.repeat(35)}</span>` +
        ` &nbsp;<em>(only the teal part was sent over the network)</em>`;
      const res = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
        headers: { 'Add-Padding': 'true' }
      });
      if (!res.ok) throw new Error('HIBP unreachable');
      const text = await res.text();
      let count = 0;
      for (const line of text.split('\n')) {
        const [s, c] = line.trim().split(':');
        if (s === suffix) { count = parseInt(c, 10); break; }
      }
      if (count > 0) {
        result.innerHTML = `<div class="result-bad"><strong>⚠ This password has appeared in <span style="font-size:1.2em">${count.toLocaleString()}</span> known data breaches.</strong><p>Stop using it anywhere. Generate a unique long passphrase or use a password manager (Bitwarden is free).</p></div>`;
      } else {
        result.innerHTML = `<div class="result-good"><strong>✓ Not found in any known breach corpus.</strong><p>That doesn't make it strong — a unique password also needs length, randomness, and a password manager. Reuse is still the bigger risk.</p></div>`;
      }
    } catch (err) {
      result.innerHTML = '<p class="result-warn">Network error: couldn\'t reach the breach database.</p>';
    } finally {
      btn.disabled = false;
    }
  });
}

async function setupIpLookup() {
  const btn = document.getElementById('ip-go');
  const result = document.getElementById('ip-result');
  if (!btn || !result) return;
  const escape = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    result.innerHTML = '<p class="result-info">Asking ipapi.co for your public IP info…</p>';
    try {
      const res = await fetch('https://ipapi.co/json/');
      if (!res.ok) throw new Error();
      const d = await res.json();
      result.innerHTML = `<div class="result-info"><table class="kv">
        <tr><th>Public IP</th><td><code>${escape(d.ip)}</code></td></tr>
        <tr><th>City</th><td>${escape(d.city || '—')}</td></tr>
        <tr><th>Region</th><td>${escape(d.region || '—')}</td></tr>
        <tr><th>Country</th><td>${escape(d.country_name || '—')} (${escape(d.country_code || '')})</td></tr>
        <tr><th>Postal</th><td>${escape(d.postal || '—')}</td></tr>
        <tr><th>Timezone</th><td>${escape(d.timezone || '—')}</td></tr>
        <tr><th>ISP / Org</th><td>${escape(d.org || '—')}</td></tr>
        <tr><th>ASN</th><td><code>${escape(d.asn || '—')}</code></td></tr>
        <tr><th>Lat / Lon</th><td>${escape(String(d.latitude || '—'))}, ${escape(String(d.longitude || '—'))}</td></tr>
      </table>
      <p style="margin-top:1rem; font-size:0.85rem; color:var(--text-faint);">// anyone running a website can see this automatically. A VPN masks the public IP — but DNS, browser fingerprinting, and TLS metadata leak more than most people realise.</p></div>`;
    } catch (err) {
      result.innerHTML = '<p class="result-warn">Could not reach the IP service.</p>';
    } finally { btn.disabled = false; }
  });
}

function setupExternalLinkBuilders() {
  const builders = [
    { input: 'email-input',       btn: 'email-go',       build: v => `https://haveibeenpwned.com/account/${encodeURIComponent(v)}`,                            empty: 'Type an email address first.' },
    { input: 'headers-input',     btn: 'headers-go',     build: v => `https://securityheaders.com/?q=${encodeURIComponent(v)}&hide=on&followRedirects=on`,    empty: 'Paste a website URL first.' },
    { input: 'observatory-input', btn: 'observatory-go', build: v => `https://observatory.mozilla.org/analyze/${encodeURIComponent(v.replace(/^https?:\/\//, ''))}`, empty: 'Paste a domain first.' },
    { input: 'wayback-input',     btn: 'wayback-go',     build: v => `https://web.archive.org/web/*/${encodeURIComponent(v)}`,                                empty: 'Paste a URL first.' },
    { input: 'crt-input',         btn: 'crt-go',         build: v => `https://crt.sh/?q=${encodeURIComponent(v)}`,                                            empty: 'Type a domain first.' },
    { input: 'cve-input',         btn: 'cve-go',         build: v => `https://nvd.nist.gov/vuln/search/results?form_type=Basic&query=${encodeURIComponent(v)}`, empty: 'Type a keyword.' },
    { input: 'whois-input',       btn: 'whois-go',       build: v => `https://rdap.org/domain/${encodeURIComponent(v)}`,                                       empty: 'Type a domain first.' },
    { input: 'phish-input',       btn: 'phish-go',       build: v => `https://urlscan.io/search/#${encodeURIComponent(v)}`,                                    empty: 'Paste a URL or domain first.' },
  ];
  builders.forEach(({ input, btn, build, empty }) => {
    const i = document.getElementById(input);
    const b = document.getElementById(btn);
    if (!i || !b) return;
    const go = () => {
      const v = i.value.trim();
      if (!v) { alert(empty); return; }
      window.open(build(v), '_blank', 'noopener,noreferrer');
    };
    b.addEventListener('click', go);
    i.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
  });
}
