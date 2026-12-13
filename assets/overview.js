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
  const values = {
    id: 'values',
    afterDatasetsDraw(chart) {
      const ctx = chart.ctx;
      ctx.save();
      ctx.font = '600 11px Inter, system-ui, sans-serif';
      ctx.fillStyle = INK;
      ctx.textBaseline = 'middle';
      chart.data.datasets.forEach((set, d) => chart.getDatasetMeta(d).data.forEach((bar, i) => {
        if (chart.isDatasetVisible(d)) ctx.fillText(set.data[i], bar.x + 6, bar.y);
      }));
      ctx.restore();
    }
  };
  // long names go over two or three lines beside the bars
  const wrapped = (text, width) => String(text).split(' ').reduce((lines, word) => {
    const last = lines[lines.length - 1];
    if (last && `${last} ${word}`.length <= width) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
    return lines;
  }, []);

  // items: { name, note, values: one number for each series }
  function chart(id, title, hint, items, series) {
    const holder = $(id);
    if (drawn[id]) drawn[id].destroy();
    delete drawn[id];
    holder.replaceChildren(make('h2', title), make('p', hint, { className: 'hint' }));
    if (!items.length) return holder.append(make('p', 'No results yet.', { className: 'hint' }));
    // the table under the chart still shows the figures if the library did not load
    if (!window.Chart) return holder.append(make('p', 'The chart could not be loaded.', { className: 'hint' }));
    const box = make('div', '', { className: 'plot' });
    box.style.height = `${items.length * (series.length > 1 ? 54 : 40) + (series.length > 1 ? 40 : 10)}px`;
    const canvas = make('canvas', '', { role: 'img', ariaLabel: `${title}. ${hint}` });
    box.append(canvas);
    holder.append(box);
    drawn[id] = new Chart(canvas, {
      type: 'bar',
      plugins: [values],
      data: {
        labels: items.map(i => i.name),
        datasets: series.map((s, n) => ({
          label: s.label, data: items.map(i => i.values[n]), backgroundColor: s.color,
          borderRadius: 4, maxBarThickness: 16, categoryPercentage: .72, barPercentage: .86
        }))
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        layout: { padding: { right: 34 } },
        interaction: { mode: 'index', axis: 'y', intersect: false },
        scales: {
          x: { beginAtZero: true, display: false },
          y: {
            grid: { display: false },
            border: { color: '#c5cbe0' },
            ticks: {
              color: INK, autoSkip: false, font: { size: 11, weight: 600 },
              callback(value) { return wrapped(this.getLabelForValue(value), this.chart.width < 360 ? 13 : 22); }
            }
          }
        },
        plugins: {
          legend: { display: series.length > 1, position: 'top', align: 'start', labels: { color: MUTED, boxWidth: 10, boxHeight: 10 } },
          tooltip: {
            backgroundColor: INK, padding: 10, cornerRadius: 8,
            callbacks: { afterBody: found => items[found[0].dataIndex].note || '' }
          }
        }
      }
    });
  }

  let results = [], athletes = [];
  function draw() {
    const years = [...new Set(results.map(r => r.year))].sort((a, b) => b - a);
    const chosen = $('season').value;
    $('season').replaceChildren(make('option', 'All years', { value: '' }), ...years.map(y => make('option', y)));
    $('season').value = years.includes(Number(chosen)) ? chosen : '';
    const season = Number($('season').value);
    const rows = season ? results.filter(r => r.year === season) : results;

    const people = rank(count(rows, r => person(r.name)));
    const clubs = rank(count(rows, r => r.club));
    $('stat-medals').textContent = rows.length;
    $('stat-people').textContent = people.length;
    $('stat-clubs').textContent = clubs.length;
    $('stat-live').textContent = `${athletes.filter(a => a.published).length} of ${athletes.length}`;

    const medals = g => ['Gold', 'Silver', 'Bronze'].map(m => g.filter(r => r.medal === m).length);
    const summary = g => { const [a, b, c] = medals(g); return `${a} gold · ${b} silver · ${c} bronze`; };

    chart('chart-clubs', 'Medals by club', season ? `Season ${season}, top 8 clubs` : 'All years, top 8 clubs',
      clubs.slice(0, 8).map(g => ({ name: g[0].club, note: summary(g), values: [g.length] })), [{ label: 'Medals', color: BLUE }]);
    if (clubs.length) $('chart-clubs').append(table(['Club', 'Gold', 'Silver', 'Bronze', 'Total'], clubs.map(g => [g[0].club, ...medals(g), g.length])));

    // always compares the two most recent seasons, whatever the filter says
    const [now, before] = years;
    const pair = before ? rank(count(results.filter(r => r.year === now || r.year === before), r => r.club)).slice(0, 8) : [];
    const inYear = (g, y) => g.filter(r => r.year === y).length;
    $('chart-years').hidden = !before;
    if (before) {
      chart('chart-years', `${before} and ${now}`, 'Medals by club in the two latest seasons',
        pair.map(g => ({ name: g[0].club, values: [inYear(g, before), inYear(g, now)] })),
        [{ label: String(before), color: OCHRE }, { label: String(now), color: BLUE }]);
      $('chart-years').append(table(['Club', before, now], pair.map(g => [g[0].club, inYear(g, before), inYear(g, now)])));
    }

    chart('chart-people', 'Top medal winners', 'A name written in a different order counts as one person',
      people.slice(0, 8).map(g => ({ name: g[0].name, note: summary(g), values: [g.length] })), [{ label: 'Medals', color: BLUE }]);
    if (people.length) $('chart-people').append(table(['Name', 'Gold', 'Silver', 'Bronze', 'Total'], people.slice(0, 8).map(g => [g[0].name, ...medals(g), g.length])));
  }
  $('season').addEventListener('change', draw);
  window.drawOverview = (r, a) => { results = r; athletes = a; draw(); };
})();
