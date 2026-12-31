// Contact form: background submit, success / error message, and Cloudflare Turnstile loaded only once someone
// starts filling the form in (when a site key is configured).
const form = document.querySelector<HTMLFormElement>('[data-form]');
if (form) {
  const ok = form.querySelector<HTMLElement>('[data-ok]')!;
  const err = form.querySelector<HTMLElement>('[data-err]')!;
  const key = form.dataset.turnstile;
  if (new URLSearchParams(location.search).get('sent') === '1') ok.hidden = false;
  if (key) {
    form.addEventListener('focusin', () => {
      (window as any).onTs = () => (window as any).turnstile.render(form.querySelector('.ts'), { sitekey: key, theme: 'auto' });
      const s = document.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?onload=onTs&render=explicit';
      s.async = true;
      document.head.append(s);
    }, { once: true });
  }
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    btn.disabled = true;
    err.hidden = true;
    try {
      const r = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { accept: 'application/json' } });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.success) throw new Error(j?.data?.message || 'Something went wrong. Please try again.');
      form.reset();
      ok.hidden = false;
      ok.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    } catch (x) {
      err.textContent = (x as Error).message;
      err.hidden = false;
    } finally {
      btn.disabled = false;
    }
  });
}

// "Report a correction" links pass the page they came from: fill it in. It travels in the fragment (#page=/…), which
// search engines ignore; ?page= is still read for links saved before that.
const from = new URLSearchParams(location.hash.slice(1)).get('page') || new URLSearchParams(location.search).get('page');
const pageField = document.getElementById('f-url') as HTMLInputElement | null;
if (from && from.startsWith('/') && pageField && !pageField.value) pageField.value = location.origin + from;
