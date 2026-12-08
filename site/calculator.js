/* WayBill calculator demo widget
   Mirrors the app's cent-exact split math (src/utils/settlement.ts):
   - unique participants via Set
   - exact mode: sum rounded shares; return directly iff sum === amount,
     otherwise fall back to equal split
   - equal split: base = floor(amount/count), remainder cents go to the
     earliest participants in deterministic order (payer last, others by
     localeCompare)
*/
(() => {
  const FACTOR = 100;

  const els = {
    amount: document.getElementById('calc-amount'),
    payer: document.getElementById('calc-payer'),
    modeRadios: document.querySelectorAll('input[name="calc-mode"]'),
    exactPanel: document.getElementById('calc-exact'),
    exactInputs: document.querySelectorAll('[data-exact]'),
    exactSum: document.getElementById('calc-exact-sum'),
    sharesList: document.getElementById('calc-shares'),
    count: document.getElementById('calc-count'),
    note: document.getElementById('calc-note'),
    warning: document.getElementById('calc-warning'),
    warningText: document.getElementById('calc-warning-text'),
  };

  const PARTICIPANTS = [
    { id: 'maya', name: 'Maya Chen' },
    { id: 'kenji', name: 'Kenji Sato' },
    { id: 'elena', name: 'Elena Morales' },
    { id: 'noah', name: 'Noah Brooks' },
    { id: 'tessa', name: 'Tessa Lind' },
  ];

  const checkboxes = document.querySelectorAll('[data-p]');

  function parseAmount(raw) {
    const cleaned = raw.trim().replace(/[$,€£¥,\s]|CA\$|MX\$|A\$|CHF/gi, '');
    if (!cleaned) return null;
    const pattern = /^\d+(\.\d{0,2})?$/;
    if (!pattern.test(cleaned)) return null;
    const parsed = Number(cleaned);
    if (!Number.isFinite(parsed) || parsed <= 0) return null;
    return Math.round(parsed * FACTOR);
  }

  function parseNonNegative(raw) {
    const cleaned = raw.trim().replace(/[$,€£¥,\s]|CA\$|MX\$|A\$|CHF/gi, '');
    if (cleaned === '') return 0;
    const pattern = /^\d+(\.\d{0,2})?$/;
    if (!pattern.test(cleaned)) return null;
    const parsed = Number(cleaned);
    if (!Number.isFinite(parsed) || parsed < 0) return null;
    return Math.round(parsed * FACTOR);
  }

  function sortParticipantsDeterministically(participantIds, paidById) {
    return [...participantIds].sort((a, b) => {
      if (a === paidById && b !== paidById) return 1;
      if (b === paidById && a !== paidById) return -1;
      return a.localeCompare(b);
    });
  }

  function computeShares(amountMinor, participantIds, paidById, exactSharesMinor) {
    const unique = Array.from(new Set(participantIds));
    const shares = {};
    if (unique.length === 0 || amountMinor <= 0) {
      return { shares, exact: false, fallback: false };
    }

    if (exactSharesMinor) {
      let assignedTotal = 0;
      for (const id of unique) {
        const value = Math.max(0, Math.round(exactSharesMinor[id] ?? 0));
        shares[id] = value;
        assignedTotal += value;
      }
      if (assignedTotal === amountMinor) {
        return { shares, exact: true, fallback: false };
      }
    }

    // Equal split: deterministic order, remainder cents to the earliest.
    const count = unique.length;
    const base = Math.floor(amountMinor / count);
    const remainder = amountMinor % count;
    const order = sortParticipantsDeterministically(unique, paidById);
    let idx = 0;
    for (const id of order) {
      shares[id] = base + (idx < remainder ? 1 : 0);
      idx += 1;
    }
    return { shares, exact: false, fallback: true };
  }

  function formatMoney(minor) {
    const abs = Math.abs(minor);
    const major = (abs / FACTOR).toFixed(2);
    return (
      '$' +
      major.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
    );
  }

  function getSelectedParticipants() {
    const ids = [];
    checkboxes.forEach((cb) => {
      if (cb.checked) ids.push(cb.dataset.p);
    });
    return ids;
  }

  function getExactShares(ids) {
    const shares = {};
    ids.forEach((id) => {
      const input = document.querySelector(`[data-exact="${id}"]`);
      const v = input ? parseNonNegative(input.value) : 0;
      shares[id] = v === null ? 0 : v;
    });
    return shares;
  }

  function render() {
    const amountMinor = parseAmount(els.amount.value);
    const payer = els.payer.value;
    const modeEqual =
      document.querySelector('input[name="calc-mode"]:checked').value === 'equal';
    const ids = getSelectedParticipants();

    els.exactPanel.hidden = modeEqual;

    els.sharesList.innerHTML = '';
    els.count.textContent = '0 transfers';
    els.note.textContent = '';
    els.warning.hidden = true;

    if (!amountMinor) {
      els.note.textContent = 'Enter a receipt amount to see shares.';
      return;
    }
    if (ids.length === 0) {
      els.note.textContent = 'Select at least one participant.';
      return;
    }

    const exactShares = modeEqual ? null : getExactShares(ids);
    const result = computeShares(amountMinor, ids, payer, exactShares);
    const shares = result.shares;

    const total = Object.values(shares).reduce((a, b) => a + b, 0);

    const order = sortParticipantsDeterministically(ids, payer);
    for (const id of order) {
      const person = PARTICIPANTS.find((p) => p.id === id);
      const li = document.createElement('li');
      li.innerHTML =
        '<span class="share-name">' +
        person.name +
        (id === payer ? ' (paid)' : '') +
        '</span>' +
        '<span class="share-amount">' +
        formatMoney(shares[id]) +
        '</span>';
      els.sharesList.appendChild(li);
    }

    els.count.textContent = ids.length + ' people · total ' + formatMoney(total);

    if (result.fallback) {
      els.note.textContent = "Exact shares didn't add up — split equally instead.";
      els.note.style.color = '#dc2626';
    } else if (!modeEqual) {
      els.note.textContent = 'Exact split applied.';
      els.note.style.color = '#059669';
    } else {
      els.note.textContent = 'Split equally.';
      els.note.style.color = '#059669';
    }

    updateExactSum();
  }

  function updateExactSum() {
    const modeEqual =
      document.querySelector('input[name="calc-mode"]:checked').value === 'equal';
    if (modeEqual) {
      els.exactSum.textContent = '';
      return;
    }
    const ids = getSelectedParticipants();
    let sum = 0;
    let count = 0;
    els.exactInputs.forEach((input) => {
      const id = input.dataset.exact;
      if (!ids.includes(id)) return;
      const v = parseNonNegative(input.value);
      if (v !== null && v > 0) {
        sum += v;
        count += 1;
      }
    });
    const amountMinor = parseAmount(els.amount.value);
    if (!amountMinor) {
      els.exactSum.textContent = '';
      return;
    }
    const diff = sum - amountMinor;
    let text = 'Total: ' + formatMoney(sum);
    if (count > 0) {
      text +=
        ' · ' +
        (diff === 0
          ? 'matches receipt'
          : diff > 0
            ? 'over by ' + formatMoney(diff)
            : 'under by ' + formatMoney(Math.abs(diff)));
    }
    els.exactSum.textContent = text;
    els.exactSum.style.color = diff === 0 && count > 0 ? '#059669' : '#dc2626';
  }

  function bind() {
    [els.amount, els.payer].forEach((el) => el.addEventListener('input', render));
    els.modeRadios.forEach((r) =>
      r.addEventListener('change', () => {
        render();
        updateExactSum();
      })
    );
    checkboxes.forEach((cb) => cb.addEventListener('change', render));
    els.exactInputs.forEach((input) =>
      input.addEventListener('input', () => {
        render();
        updateExactSum();
      })
    );
  }

  bind();
  render();
})();
