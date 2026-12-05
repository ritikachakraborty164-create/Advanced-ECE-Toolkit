
const $ = id => document.getElementById(id);

const historyItems = JSON.parse(
  localStorage.getItem('eceToolkit2History') || '[]'
);

function num(id) {
  const v = Number($(id).value);
  if (!Number.isFinite(v)) {
    throw Error('Enter a valid number.');
  }
  return v;
}

function positive(id, allowZero = false) {
  const v = num(id);

  if (allowZero ? v < 0 : v <= 0) {
    throw Error(
      allowZero
        ? 'Value cannot be negative.'
        : 'Enter a value greater than zero.'
    );
  }

  return v;
}

function fmt(v) {
  if (!Number.isFinite(v)) return 'Not finite';
  return Number(v.toPrecision(6)).toString();
}

function show(id, msg, error = false) {
  const el = $(id);
  el.className = 'result' + (error ? ' error' : '');
  el.innerHTML = msg;
}

function safeCalc(id, fn) {
  try {
    const msg = fn();
    show(id, msg);

    saveHistory(
      id.replace('Out', ''),
      msg.replace(/<[^>]*>/g, ' ')
    );

  } catch (e) {
    show(id, e.message, true);
  }
}

function saveHistory(tool, result) {
  historyItems.unshift({
    tool,
    result,
    time: new Date().toLocaleString()
  });

  historyItems.splice(100);

  localStorage.setItem(
    'eceToolkit2History',
    JSON.stringify(historyItems)
  );

  renderHistory();
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

function renderHistory() {
  const el = $('historyList');

  if (!historyItems.length) {
    el.innerHTML = '<p class="muted">No calculations saved yet.</p>';
    return;
  }

  el.innerHTML = historyItems.map(x => `
    <div class="history-item">
      <b>${escapeHtml(x.tool)}</b> —
      ${escapeHtml(x.result)}
      <br>
      <span class="muted">${escapeHtml(x.time)}</span>
    </div>
  `).join('');
}

/* NAVIGATION */

document.querySelectorAll('.nav').forEach(button => {
  button.addEventListener('click', () => {
    document.querySelectorAll('.nav').forEach(x =>
      x.classList.remove('active')
    );

    document.querySelectorAll('.panel').forEach(x =>
      x.classList.remove('active')
    );

    button.classList.add('active');
    $(button.dataset.tab).classList.add('active');

    if (button.dataset.tab === 'history') {
      renderHistory();
    }
  });
});

/* DARK MODE */

$('themeBtn').onclick = () => {
  document.body.classList.toggle('dark');

  const dark = document.body.classList.contains('dark');

  localStorage.setItem(
    'eceToolkit2Theme',
    dark ? 'dark' : 'light'
  );

  $('themeBtn').textContent =
    dark ? '☀️ Light mode' : '🌙 Dark mode';
};

if (localStorage.getItem('eceToolkit2Theme') === 'dark') {
  document.body.classList.add('dark');
  $('themeBtn').textContent = '☀️ Light mode';
}

/* PDF / PRINT */

$('reportBtn').onclick = () => window.print();

/* OHM'S LAW */

$('ohmBtn').onclick = () =>
safeCalc('ohmOut', () => {

  let v = $('ohmV').value.trim();
  let i = $('ohmI').value.trim();
  let r = $('ohmR').value.trim();

  const count = [v, i, r].filter(x => x !== '').length;

  if (count !== 2) {
    throw Error('Enter exactly two values.');
  }

  v = v === '' ? null : Number(v);
  i = i === '' ? null : Number(i);
  r = r === '' ? null : Number(r);

  if ([v, i, r].some(
    x => x !== null && (!Number.isFinite(x) || x < 0)
  )) {
    throw Error('Use valid non-negative values.');
  }

  if (v === null) v = i * r;

  if (i === null) {
    if (r === 0) throw Error('Resistance cannot be zero.');
    i = v / r;
  }

  if (r === null) {
    if (i === 0) throw Error('Current cannot be zero.');
    r = v / i;
  }

  return `
    Voltage = <b>${fmt(v)} V</b><br>
    Current = <b>${fmt(i)} A</b><br>
    Resistance = <b>${fmt(r)} Ω</b><br>
    Power = <b>${fmt(v * i)} W</b>
  `;
});

/* SERIES / PARALLEL RESISTANCE */

$('resBtn').onclick = () =>
safeCalc('resOut', () => {

  const values = $('resValues').value
    .split(',')
    .map(x => Number(x.trim()));

  if (
    values.length < 2 ||
    values.some(x => !Number.isFinite(x) || x <= 0)
  ) {
    throw Error('Enter at least two positive resistor values.');
  }

  const result =
    $('resMode').value === 'series'
      ? values.reduce((sum, x) => sum + x, 0)
      : 1 / values.reduce((sum, x) => sum + 1 / x, 0);

  return `Equivalent resistance = <b>${fmt(result)} Ω</b>`;
});

/* REACTANCE */

$('reactType').onchange = () => {
  $('reactValueLabel').firstChild.textContent =
    $('reactType').value === 'L'
      ? 'Inductance (H)'
      : 'Capacitance (F)';
};

$('reactBtn').onclick = () =>
safeCalc('reactOut', () => {

  const f = positive('reactF');
  const x = positive('reactValue');

  const result =
    $('reactType').value === 'L'
      ? 2 * Math.PI * f * x
      : 1 / (2 * Math.PI * f * x);

  return `Reactance = <b>${fmt(result)} Ω</b>`;
});

/* RC TIME CONSTANT */

$('rcBtn').onclick = () =>
safeCalc('rcOut', () => {

  const tau = positive('rcR') * positive('rcC');

  return `
    Time constant τ = <b>${fmt(tau)} seconds</b><br>
    Approximate 5τ settling time = ${fmt(5 * tau)} seconds
  `;
});

/* LED RESISTOR */

$('ledBtn').onclick = () =>
safeCalc('ledOut', () => {

  const vs = positive('ledVs');
  const vf = positive('ledVf', true);
  const ma = positive('ledMa');

  if (vs <= vf) {
    throw Error('Supply voltage must exceed LED voltage.');
  }

  const current = ma / 1000;
  const resistance = (vs - vf) / current;
  const power = (vs - vf) * current;

  return `
    Calculated resistor = <b>${fmt(resistance)} Ω</b><br>
    Resistor power = ${fmt(power)} W<br>
    Check the LED and resistor ratings before selecting components.
  `;
});

/* RESISTOR COLOUR CODE */

const colors = [
  ['Black', 0],
  ['Brown', 1],
  ['Red', 2],
  ['Orange', 3],
  ['Yellow', 4],
  ['Green', 5],
  ['Blue', 6],
  ['Violet', 7],
  ['Grey', 8],
  ['White', 9],
  ['Gold', -1],
  ['Silver', -2]
];

function fillColors() {
  ['band1', 'band2'].forEach(id => {
    $(id).innerHTML = colors.slice(0, 10)
      .map(c => `<option value="${c[1]}">${c[0]}</option>`)
      .join('');
  });

  $('band3').innerHTML = colors.map(c =>
    `<option value="${c[1]}">${c[0]}</option>`
  ).join('');

  $('bandTol').innerHTML = `
    <option value="5">Gold ±5%</option>
    <option value="10">Silver ±10%</option>
    <option value="1">Brown ±1%</option>
    <option value="2">Red ±2%</option>
    <option value="0.5">Green ±0.5%</option>
    <option value="0.25">Blue ±0.25%</option>
  `;
}

fillColors();

$('bandBtn').onclick = () =>
safeCalc('bandOut', () => {

  const a = Number($('band1').value);
  const b = Number($('band2').value);
  const m = Number($('band3').value);
  const t = Number($('bandTol').value);

  const resistance = (10 * a + b) * Math.pow(10, m);

  if (!Number.isFinite(resistance)) {
    throw Error('Invalid colour combination.');
  }

  return `
    Resistance = <b>${fmt(resistance)} Ω</b><br>
    Tolerance = ±${t}%<br>
    Minimum = ${fmt(resistance * (1 - t / 100))} Ω<br>
    Maximum = ${fmt(resistance * (1 + t / 100))} Ω
  `;
});

/* SERIES RLC */

$('rlcBtn').onclick = () =>
safeCalc('rlcOut', () => {

  const r = positive('rlcR', true);
  const l = positive('rlcL', true);
  const c = positive('rlcC');
  const f = positive('rlcF');
  const v = positive('rlcV', true);

  if (r === 0 && l === 0) {
    throw Error('Add resistance or inductance.');
  }

  const xl = 2 * Math.PI * f * l;
  const xc = 1 / (2 * Math.PI * f * c);
  const x = xl - xc;
  const z = Math.hypot(r, x);

  if (z < 1e-12) {
    throw Error('Impedance is zero in this ideal condition. Add resistance.');
  }

  const current = v / z;
  const phase = Math.atan2(x, r);
  const pf = Math.cos(phase);
  const fr = 1 / (2 * Math.PI * Math.sqrt(l * c));

  return `
    XL = ${fmt(xl)} Ω<br>
    XC = ${fmt(xc)} Ω<br>
    Impedance Z = <b>${fmt(z)} Ω</b><br>
    Current = ${fmt(current)} A RMS<br>
    Phase angle = ${fmt(phase * 180 / Math.PI)}°<br>
    Power factor = ${fmt(pf)}<br>
    Resonant frequency = ${fmt(fr)} Hz<br>
    Circuit: ${Math.abs(x) < 0.01 ? 'Near resonance' :
      x > 0 ? 'Net inductive' : 'Net capacitive'}
  `;
});

/* SIGNAL GENERATOR PREVIEW */

function drawWave() {

  const canvas = $('waveCanvas');
  const ctx = canvas.getContext('2d');

  const width = canvas.width;
  const height = canvas.height;

  const amp = Math.max(0.1, Number($('waveAmp').value) || 1);
  const cycles = Math.max(
    1,
    Math.min(8, Number($('waveCycles').value) || 1)
  );

  const type = $('waveType').value;

  ctx.clearRect(0, 0, width, height);

  ctx.strokeStyle = '#888';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, height / 2);
  ctx.lineTo(width, height / 2);
  ctx.stroke();

  ctx.strokeStyle = '#2c9b61';
  ctx.lineWidth = 3;
  ctx.beginPath();

  for (let x = 0; x < width; x++) {

    const t = x / width * cycles * 2 * Math.PI;

    let y;

    if (type === 'sine') {
      y = Math.sin(t);
    } else if (type === 'square') {
      y = Math.sin(t) >= 0 ? 1 : -1;
    } else {
      y = (2 / Math.PI) * Math.asin(Math.sin(t));
    }

    const py =
      height / 2 -
      y * (height * 0.38) * Math.min(amp / 5, 1);

    if (x === 0) {
      ctx.moveTo(x, py);
    } else {
      ctx.lineTo(x, py);
    }
  }

  ctx.stroke();
}

$('waveBtn').onclick = drawWave;
drawWave();

/* NUMBER SYSTEM CONVERTER */

$('numBtn').onclick = () =>
safeCalc('numOut', () => {

  const input = $('numInput').value.trim().toUpperCase();
  const base = Number($('numBase').value);

  if (!input) throw Error('Enter a number.');

  const allowed = {
    2: /^[01]+$/,
    8: /^[0-7]+$/,
    10: /^\d+$/,
    16: /^[0-9A-F]+$/
  };

  if (!allowed[base].test(input)) {
    throw Error('Invalid number for the selected base.');
  }

  const decimal = parseInt(input, base);

  return `
    Decimal: <b>${decimal}</b><br>
    Binary: ${decimal.toString(2)}<br>
    Octal: ${decimal.toString(8)}<br>
    Hexadecimal: ${decimal.toString(16).toUpperCase()}
  `;
});

/* BOOLEAN TRUTH TABLE */

$('truthBtn').onclick = () => {

  const op = $('logicOp').value;

  const operations = {
    AND: (a, b) => a & b,
    OR: (a, b) => a | b,
    XOR: (a, b) => a ^ b,
    NAND: (a, b) => 1 - (a & b),
    NOR: (a, b) => 1 - (a | b),
    XNOR: (a, b) => 1 - (a ^ b)
  };

  let table = `
    <table>
      <tr><th>A</th><th>B</th><th>Y</th></tr>
  `;

  for (let a = 0; a <= 1; a++) {
    for (let b = 0; b <= 1; b++) {
      table += `
        <tr>
          <td>${a}</td>
          <td>${b}</td>
          <td><b>${operations[op](a, b)}</b></td>
        </tr>
      `;
    }
  }

  table += '</table>';

  show('truthOut', table);
  saveHistory('Truth table', op + ' generated');
};

/* OP-AMP CALCULATOR */

$('opMode').onchange = () => {

  const mode = $('opMode').value;
  const sum = mode === 'sum';
  const non = mode === 'noninv';

  $('opV2Label').style.display = sum ? 'block' : 'none';
  $('opR2Label').style.display =
    non || sum ? 'block' : 'none';

  $('opR2Label').firstChild.textContent =
    non ? 'R2 (to ground) (Ω)' :
    'R2 / second input resistor (Ω)';
};

$('opMode').dispatchEvent(new Event('change'));

$('opBtn').onclick = () =>
safeCalc('opOut', () => {

  const mode = $('opMode').value;

  const r1 = positive('opR1');
  const rf = positive('opRf');
  const v1 = num('opV1');

  let output;

  if (mode === 'inv') {
    output = -(rf / r1) * v1;

  } else if (mode === 'noninv') {

    const r2 = positive('opR2');
    output = (1 + rf / r2) * v1;

  } else {

    const r2 = positive('opR2');
    const v2 = num('opV2');

    output = -rf * (v1 / r1 + v2 / r2);
  }

  return `
    Ideal output voltage Vout =
    <b>${fmt(output)} V</b><br>
    Calculated using the selected ideal op-amp configuration.
  `;
});

/* FILTER DESIGN CALCULATOR */

$('filterBtn').onclick = () =>
safeCalc('filterOut', () => {

  const r = positive('filterR');
  const c = positive('filterC');
  const f = positive('filterF');
  const vin = positive('filterV', true);

  const fc = 1 / (2 * Math.PI * r * c);
  const ratio = f / fc;

  const isLowPass = $('filterType').value === 'lp';

  const magnitude = isLowPass
    ? 1 / Math.sqrt(1 + ratio * ratio)
    : ratio / Math.sqrt(1 + ratio * ratio);

  const phase = isLowPass
    ? -Math.atan(ratio)
    : Math.PI / 2 - Math.atan(ratio);

  return `
    Cutoff frequency = <b>${fmt(fc)} Hz</b><br>
    Magnitude ratio = ${fmt(magnitude)}<br>
    Output magnitude = ${fmt(vin * magnitude)} V RMS<br>
    Phase = ${fmt(phase * 180 / Math.PI)}°<br>
    At cutoff, output is approximately 0.707 of passband value.
  `;
});

/* CIRCUIT VISUALIZER */

function circuitSvg(type, r1, r2, voltage) {

  if (type === 'rc') {
    return `
      <svg viewBox="0 0 700 230">
        <g fill="none" stroke="#29945e" stroke-width="3">
          <path d="M75 110 H190 M290 110 H420 M520 110 H620 V180 H75 V110"/>
          <path d="M190 110 l10 -13 15 26 15 -26 15 26 15 -13 H290"/>
          <path d="M420 110 V130 M400 130 H440 M400 143 H440 M420 143 V180"/>
        </g>
        <g fill="currentColor" font-size="15">
          <text x="55" y="85">Vin</text>
          <text x="205" y="75">R = ${fmt(r1)} Ω</text>
          <text x="450" y="145">C</text>
          <text x="300" y="205">RC low-pass concept</text>
        </g>
      </svg>
    `;
  }

  return `
    <svg viewBox="0 0 700 230">
      <g fill="none" stroke="#29945e" stroke-width="3"
         stroke-linecap="round" stroke-linejoin="round">
        <path d="M70 110 H145 M235 110 H330 M420 110 H600 V180 H70 V110"/>
        <path d="M145 110 l10 -13 15 26 15 -26 15 26 15 -13 H235"/>
        <path d="M330 110 l10 -13 15 26 15 -26 15 26 15 -13 H420"/>
      </g>
      <g fill="currentColor" font-size="15">
        <text x="55" y="90">+${fmt(voltage)} V</text>
        <text x="160" y="75">R1 = ${fmt(r1)} Ω</text>
        <text x="345" y="75">R2 = ${fmt(r2)} Ω</text>
        <text x="485" y="205">Ground / return</text>
        <text x="260" y="145">
          ${type === 'divider'
            ? 'Vout across R2'
            : 'Series path'}
        </text>
      </g>
    </svg>
  `;
}

$('drawCircuitBtn').onclick = () =>
safeCalc('circuitOut', () => {

  const r1 = positive('visR1');
  const r2 = positive('visR2');
  const voltage = positive('visV', true);

  const type = $('circuitType').value;

  $('circuitDrawing').innerHTML =
    circuitSvg(type, r1, r2, voltage);

  if (type === 'divider') {

    const output =
      voltage * r2 / (r1 + r2);

    return `
      Ideal voltage divider output =
      <b>${fmt(output)} V</b>
    `;
  }

  if (type === 'series') {

    const total = r1 + r2;

    return `
      Total resistance = <b>${fmt(total)} Ω</b><br>
      Current = ${fmt(voltage / total)} A
    `;
  }

  return `
    Conceptual RC low-pass connection.
    Use the Filter Design tab for cutoff calculations.
  `;
});

$('drawCircuitBtn').click();

/* FREQUENCY CONVERTER */

$('freqBtn').onclick = () =>
safeCalc('freqOut', () => {

  const value = positive('freqValue', true);

  const from = Number($('freqFrom').value);
  const to = Number($('freqTo').value);

  const result = value * from / to;

  return `
    Converted frequency =
    <b>${fmt(result)} ${$('freqTo').selectedOptions[0].text}</b>
  `;
});

/* COMPONENT DATABASE */

const components = [

  [
    '555 Timer IC',
    'Timer / oscillator',
    'Used in monostable and astable timing circuits.'
  ],

  [
    'LM741 Op-Amp',
    'Operational amplifier',
    'Classic op-amp for learning amplifier configurations. Check supply and device limits.'
  ],

  [
    '1N4007',
    'Rectifier diode',
    'General-purpose rectifier diode used in low-frequency power circuits.'
  ],

  [
    '1N4148',
    'Switching diode',
    'Small-signal fast switching diode used in signal circuits.'
  ],

  [
    'BC547',
    'NPN transistor',
    'General-purpose NPN transistor for low-current switching and amplification.'
  ],

  [
    '2N2222',
    'NPN transistor',
    'Common NPN switching transistor. Check package pinout and current limits.'
  ],

  [
    '7805',
    '5 V regulator',
    'Linear voltage regulator family. Check input voltage and thermal requirements.'
  ],

  [
    'ESP32',
    'Wi-Fi / Bluetooth MCU',
    'Microcontroller family used in IoT, sensing and wireless control projects.'
  ],

  [
    'Arduino Uno',
    'Microcontroller board',
    'ATmega328P-based learning and prototyping board.'
  ],

  [
    'LDR',
    'Light sensor',
    'Resistance changes with incident light.'
  ],

  [
    'LM35',
    'Temperature sensor',
    'Analog temperature sensor with voltage output proportional to temperature.'
  ]
];

function renderComponents() {

  const query =
    $('componentSearch').value.toLowerCase();

  const filtered = components.filter(item =>
    item.join(' ').toLowerCase().includes(query)
  );

  $('componentList').innerHTML = filtered.length
    ? filtered.map(item => `
        <div class="component">
          <strong>${escapeHtml(item[0])}</strong>
          <span class="small">${escapeHtml(item[1])}</span>
          <p>${escapeHtml(item[2])}</p>
        </div>
      `).join('')
    : '<p class="muted">No matching component found.</p>';
}

$('componentSearch').oninput = renderComponents;
renderComponents();

/* ECE QUIZ */

const questions = [

  {
    q: 'What is the SI unit of capacitance?',
    o: ['Henry', 'Farad', 'Ohm', 'Tesla'],
    a: 1,
    e: 'Capacitance is measured in farads (F).'
  },

  {
    q: 'Which logic gate gives output 1 only when both inputs are 1?',
    o: ['OR', 'XOR', 'AND', 'NOR'],
    a: 2,
    e: 'The AND gate output is 1 only when A=1 and B=1.'
  },

  {
    q: 'What is the ideal gain magnitude of an inverting amplifier?',
    o: ['Rf/Rin', '1 + Rf/Rin', 'Rin/Rf', 'Rf × Rin'],
    a: 0,
    e: 'The signed gain is -Rf/Rin.'
  },

  {
    q: 'The cutoff frequency of a first-order RC filter is:',
    o: ['1/RC', 'RC/2π', '1/(2πRC)', '2πRC'],
    a: 2,
    e: 'fc = 1/(2πRC).'
  },

  {
    q: 'Which device is commonly used for AC-to-DC rectification?',
    o: ['Diode', 'LDR', 'Thermistor', 'Capacitor only'],
    a: 0,
    e: 'A diode is commonly used in rectifier circuits.'
  },

  {
    q: 'Binary 1010 is equal to which decimal number?',
    o: ['8', '9', '10', '12'],
    a: 2,
    e: '1010 in binary equals 10 in decimal.'
  }

];

let questionIndex = 0;
let score = 0;
let answered = false;

function renderQuestion() {

  const q = questions[questionIndex];

  $('quizProgress').textContent =
    `Question ${questionIndex + 1} of ${questions.length}`;

  $('quizScore').textContent = `Score: ${score}`;

  $('quizQuestion').textContent = q.q;

  $('quizFeedback').textContent = '';

  $('nextQuestionBtn').disabled = true;

  answered = false;

  $('nextQuestionBtn').textContent =
    questionIndex === questions.length - 1
      ? 'Restart quiz'
      : 'Next question';

  $('quizOptions').innerHTML = q.o.map((option, i) => `
    <button data-index="${i}">
      ${String.fromCharCode(65 + i)}. ${option}
    </button>
  `).join('');

  $('quizOptions').querySelectorAll('button').forEach(button => {

    button.onclick = () => {

      if (answered) return;

      answered = true;

      const index = Number(button.dataset.index);

      if (index === q.a) {

        score++;

        button.classList.add('correct');

        $('quizFeedback').textContent =
          'Correct! ' + q.e;

      } else {

        button.classList.add('wrong');

        $('quizOptions')
          .children[q.a]
          .classList.add('correct');

        $('quizFeedback').textContent =
          'Not quite. ' + q.e;
      }

      $('quizOptions')
        .querySelectorAll('button')
        .forEach(x => x.disabled = true);

      $('quizScore').textContent = `Score: ${score}`;

      $('nextQuestionBtn').disabled = false;
    };

  });
}

$('nextQuestionBtn').onclick = () => {

  if (questionIndex === questions.length - 1) {

    questionIndex = 0;
    score = 0;

  } else {

    questionIndex++;
  }

  renderQuestion();
};

renderQuestion();

/* CSV EXPORT */

function download(filename, data, type) {

  const blob = new Blob([data], { type });

  const url = URL.createObjectURL(blob);

  const a = document.createElement('a');

  a.href = url;
  a.download = filename;

  a.click();

  URL.revokeObjectURL(url);
}

$('exportCsvBtn').onclick = () => {

  const rows = [
    ['Tool', 'Result', 'Time'],
    ...historyItems.map(x => [
      x.tool,
      x.result,
      x.time
    ])
  ];

  const csv = rows.map(row =>
    row.map(value =>
      '"' + String(value).replace(/"/g, '""') + '"'
    ).join(',')
  ).join('\n');

  download(
    'ece-calculation-history.csv',
    csv,
    'text/csv'
  );
};

/* CLEAR HISTORY */

$('clearHistoryBtn').onclick = () => {

  if (confirm('Clear all saved calculation history?')) {

    historyItems.length = 0;

    localStorage.removeItem('eceToolkit2History');

    renderHistory();
  }
};

/* INITIALIZE HISTORY */

renderHistory();
