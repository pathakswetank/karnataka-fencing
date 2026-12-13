// Dashboard overview: headline numbers and simple bar charts, drawn from the loaded rows.
(() => {
  const $ = id => document.getElementById(id);
  const make = (tag, text, attrs = {}) => {
    const el = Object.assign(document.createElement(tag), attrs);
    if (text !== '') el.textContent = text;
    return el;
  };
  // "S B CHERAN" and "CHERAN S B" are the same person: compare the words, not their order
  const person = name => name.toUpperCase().split(/[\s.]+/).filter(Boolean).sort().join(' ');
  const count = (rows, key) => {
    const groups = new Map();
    rows.forEach(r => {
      const k = key(r);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(r);
    });
    return [...groups.values()];
  };
  const golds = rows => rows.filter(r => r.medal === 'Gold').length;
  // most medals first, then most golds
  const rank = groups => groups.sort((a, b) => b.length - a.length || golds(b) - golds(a));

  function table(head, lines) {
    const box = make('details', '');
    const t = make('table', '');
    [head, ...lines].forEach((line, i) => {
      const tr = make('tr', '');
      line.forEach(v => tr.append(make(i ? 'td' : 'th', v)));
      t.append(tr);
    });
    box.append(make('summary', 'Show as a table'), t);
    return box;
  }
  const BLUE = '#3a4db5', OCHRE = '#c98500', INK = '#141a33', MUTED = '#5a6178';
  const drawn = {};
  if (window.Chart) Chart.defaults.font.family = 'Inter, system-ui, sans-serif';
  // the number at the end of each bar
  const values = upright => ({
    id: 'values',
    afterDatasetsDraw(chart) {
      const ctx = chart.ctx;
      ctx.save();
      ctx.font = '600 11px Inter, system-ui, sans-serif';
      ctx.fillStyle = INK;
      ctx.textBaseline = upright ? 'bottom' : 'middle';
      ctx.textAlign = upright ? 'center' : 'left';
      chart.data.datasets.forEach((set, d) => chart.getDatasetMeta(d).data.forEach((bar, i) => {
        if (chart.isDatasetVisible(d)) ctx.fillText(set.data[i], bar.x + (upright ? 0 : 6), bar.y - (upright ? 3 : 0));
      }));
      ctx.restore();
    }
  });
  // long names go over two or three lines beside the bars
  const wrapped = (text, width) => String(text).split(' ').reduce((lines, word) => {
    const last = lines[lines.length - 1];
    if (last && `${last} ${word}`.length <= width) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
    return lines;
  }, []);

  // items: { name, note, values: one number for each series }
  function chart(id, title, hint, items, series, columns) {
    const holder = $(id);
    // upright columns need room for the names under them; on a narrow card the bars lie flat
    const upright = columns && holder.clientWidth >= 480;
    if (drawn[id]) drawn[id].destroy();
    delete drawn[id];
    holder.replaceChildren(make('h2', title), make('p', hint, { className: 'hint' }));
    if (!items.length) return holder.append(make('p', 'No results yet.', { className: 'hint' }));
    // the table under the chart still shows the figures if the library did not load
    if (!window.Chart) return holder.append(make('p', 'The chart could not be loaded.', { className: 'hint' }));
    const box = make('div', '', { className: 'plot' });
    const canvas = make('canvas', '', { role: 'img', ariaLabel: `${title}. ${hint}` });
    box.append(canvas);
    if (columns && !upright) box.style.height = `${items.length * 54 + 40}px`;
    holder.append(box);
    const category = {
      grid: { display: false },
      border: { color: '#c5cbe0' },
      ticks: {
        color: INK, autoSkip: false, maxRotation: 0, font: { size: 11, weight: 600 },
        callback(value) { return wrapped(this.getLabelForValue(value), upright ? (this.chart.width < 600 ? 7 : 11) : this.chart.width < 360 ? 13 : 20); }
      }
    };
    const amount = { beginAtZero: true, display: false };
    drawn[id] = new Chart(canvas, {
      type: 'bar',
      plugins: [values(upright)],
      data: {
        labels: items.map(i => i.name),
        datasets: series.map((s, n) => ({
          label: s.label, data: items.map(i => i.values[n]), backgroundColor: s.color,
          borderRadius: 4, maxBarThickness: upright ? 22 : 18, categoryPercentage: .7, barPercentage: .88
        }))
      },
      options: {
        indexAxis: upright ? 'x' : 'y',
        responsive: true,
        maintainAspectRatio: false,
        layout: { padding: upright ? { top: 16 } : { right: 34 } },
        interaction: { mode: 'index', axis: upright ? 'x' : 'y', intersect: false },
        scales: upright ? { x: category, y: amount } : { x: amount, y: category },
        plugins: {
          legend: { display: series.length > 1, position: 'top', align: 'end', labels: { color: MUTED, boxWidth: 10, boxHeight: 10 } },
          tooltip: {
            backgroundColor: INK, padding: 10, cornerRadius: 8,
            callbacks: { afterBody: found => items[found[0].dataIndex].note || '' }
          }
        }
      }
    });
  }

  let results = [], athletes = [], championships = [], content = [];
  const day = d => new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const open = selector => document.querySelector(selector).click();

  // ranked list of the athletes with the most medals
  function leaders(people, medals) {
    const holder = $('top-people');
    holder.replaceChildren(make('h2', 'Top medal winners'), make('p', 'A name written in a different order counts as one person', { className: 'hint' }));
    if (!people.length) return holder.append(make('p', 'No results yet.', { className: 'hint' }));
    const t = make('table', '', { className: 'ranks' });
    const head = make('tr', '');
    ['#', 'Name', 'Gold', 'Silver', 'Bronze', 'Total'].forEach(h => head.append(make('th', h)));
    t.append(head);
    people.slice(0, 8).forEach((g, i) => {
      const tr = make('tr', '');
      const who = make('td', '');
      who.append(make('strong', g[0].name), make('small', g[0].club));
      tr.append(make('td', i + 1), who, ...medals(g).map(n => make('td', n)), make('td', g.length));
      t.append(tr);
    });
    holder.append(t);
  }

  function glance() {
    const today = new Date().toLocaleDateString('en-CA');
    const next = championships.filter(c => c.ends_on >= today).sort((a, b) => a.starts_on.localeCompare(b.starts_on))[0];
    const box = $('next-championship');
    const text = make('div', '');
    text.append(make('small', 'Next championship'), make('strong', next ? next.name : 'No date announced'));
    if (next) text.append(make('small', [day(next.starts_on), next.venue].filter(Boolean).join(' · ')));
    box.replaceChildren(text, make('button', next ? 'Manage' : 'Announce', { type: 'button', className: 'plain', onclick: () => open('[data-tab=dates-tab]') }));
    $('content-counts').replaceChildren(...[['committee', 'Committee'], ['officials', 'Officials'], ['districts', 'Districts'], ['centres', 'Centres'],
      ['gallery', 'Photos'], ['news', 'News'], ['circulars', 'Circulars'], ['affiliations', 'Affiliations']].map(([key, name]) => {
      const tile = make('button', '', { type: 'button', onclick: () => open(`[data-section=${key}]`) });
      tile.append(make('strong', content.filter(r => r.section === key).length), make('span', name));
      return tile;
    }));
  }

  function draw() {
    const years = [...new Set(results.map(r => r.year))].sort((a, b) => b - a);
    const chosen = $('season').value;
    $('season').replaceChildren(make('option', 'All years', { value: '' }), ...years.map(y => make('option', y)));
    $('season').value = years.includes(Number(chosen)) ? chosen : '';
    const season = Number($('season').value);
    const rows = season ? results.filter(r => r.year === season) : results;

    const people = rank(count(rows, r => person(r.name)));
    const clubs = rank(count(rows, r => r.club));
    const medals = g => ['Gold', 'Silver', 'Bronze'].map(m => g.filter(r => r.medal === m).length);
    const summary = g => { const [a, b, c] = medals(g); return `${a} gold · ${b} silver · ${c} bronze`; };
    const period = season ? `Season ${season}` : 'All years';

    $('stat-medals').textContent = rows.length;
    $('stat-people').textContent = people.length;
    $('stat-clubs').textContent = clubs.length;
    $('stat-live').textContent = athletes.filter(a => a.published).length;
    $('note-medals').textContent = `${golds(rows)} gold · ${period}`;
    $('note-people').textContent = period;
    $('note-clubs').textContent = clubs.length ? `Leader: ${clubs[0][0].club}` : period;
    $('note-live').textContent = `of ${athletes.length} saved`;

    chart('chart-clubs', 'Medals by club', `${period}, top 6 clubs`,
      clubs.slice(0, 6).map(g => ({ name: g[0].club, note: summary(g), values: [g.length] })), [{ label: 'Medals', color: BLUE }]);
    if (clubs.length) $('chart-clubs').append(table(['Club', 'Gold', 'Silver', 'Bronze', 'Total'], clubs.map(g => [g[0].club, ...medals(g), g.length])));

    // always compares the two most recent seasons, whatever the filter says
    const [now, before] = years;
    const pair = before ? rank(count(results.filter(r => r.year === now || r.year === before), r => r.club)).slice(0, 6) : [];
    const inYear = (g, y) => g.filter(r => r.year === y).length;
    $('chart-years').hidden = !before;
    if (before) {
      chart('chart-years', `${before} and ${now}`, 'Medals by club, season on season',
        pair.map(g => ({ name: g[0].club, values: [inYear(g, before), inYear(g, now)] })),
        [{ label: String(before), color: OCHRE }, { label: String(now), color: BLUE }], true);
      $('chart-years').append(table(['Club', before, now], pair.map(g => [g[0].club, inYear(g, before), inYear(g, now)])));
    }
    leaders(people, medals);
    glance();
  }
  $('season').addEventListener('change', draw);
  // redraw when the screen changes size, so the season chart can stand up or lie flat
  let resizing;
  window.addEventListener('resize', () => { clearTimeout(resizing); resizing = setTimeout(draw, 200); });
  // each part of the dashboard reports what it has loaded
  window.updateOverview = data => {
    results = data.results || results;
    athletes = data.athletes || athletes;
    championships = data.championships || championships;
    content = data.content || content;
    draw();
  };
})();
