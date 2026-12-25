import { projectDefaults, norm, stages } from './constants';
async function zipXml(file, pattern) {
  const b = await file.arrayBuffer(),
    d = new DataView(b),
    u16 = (n) => d.getUint16(n, true),
    u32 = (n) => d.getUint32(n, true),
    decode = (b) => new TextDecoder().decode(b);
  let pos = b.byteLength - 22,
    res = {},
    size = 0;
  while (pos >= 0 && u32(pos) !== 0x06054b50) pos--;
  if (pos < 0) throw Error('Не удалось прочитать архив.');
  let files = u16(pos + 10),
    off = u32(pos + 16);
  for (let i = 0; i < files; i++) {
    let n = u16(off + 28),
      path = decode(b.slice(off + 46, off + 46 + n)),
      l = u32(off + 42),
      start = l + 30 + u16(l + 26) + u16(l + 28);
    if (pattern.test(path)) {
      size += u32(off + 24);
      if (size > 20000000) throw Error('Слишком много данных для прототипа.');
      let raw = b.slice(start, start + u32(off + 20));
      if (u16(off + 10) === 8)
        raw = await new Response(
          new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')),
        ).text();
      else raw = decode(raw);
      res[path] = new DOMParser().parseFromString(raw, 'application/xml');
    }
    off += 46 + n + u16(off + 30) + u16(off + 32);
  }
  return res;
}
const tags = (doc, k) => Array.from(doc?.getElementsByTagNameNS('*', k) || []);

function parseCsv(text) {
  const header = text.split(/\r?\n/, 1)[0];
  const delimiter = header.includes('\t') ? '\t' : header.includes(';') ? ';' : ',';
  const rows = [];
  let row = [],
    cell = '',
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (c === delimiter || c === '\n')) {
      row.push(cell.trim());
      cell = '';
      if (c === '\n') {
        rows.push(row);
        row = [];
      }
    } else cell += c;
  }
  if (quoted) throw Error('Проверьте кавычки в CSV.');
  rows.push([...row, cell.trim()]);
  return rows;
}
export async function readFile(file) {
  if (!file || file.size > 10485760) throw Error('Выберите файл до 10 МБ.');
  let kind = file.name.split('.').pop().toLowerCase(),
    rows = [];

  if (kind === 'xlsx') {
    let xml = await zipXml(file, /^xl\/(sharedStrings|worksheets\/sheet\d+)\.xml$/),
      dict = tags(xml['xl/sharedStrings.xml'], 'si').map((t) => t.textContent);
    for (let doc of Object.values(xml))
      for (let row of tags(doc, 'row')) {
        rows.push(
          tags(row, 'c')
            .map((c) => {
              let v = tags(c, 'v')[0]?.textContent;
              return c.getAttribute('t') === 's' ? dict[+v] : v || tags(c, 'is')[0]?.textContent || '';
            })
            .filter((x) => x?.trim()),
        );
      }
  } else if (kind === 'json')
    rows = Object.entries(JSON.parse(await file.text())).map(([k, v]) => [k, String(v)]);
  else if (kind === 'csv') rows = parseCsv(await file.text());
  else throw Error('Выберите XLSX, CSV или JSON.');
  let p = { ...projectDefaults(), id: 0, program: '', mentor: '', uni: '', country: '' },
    aliases = {
      name: /^(наименование проекта|проект|название( проекта| продукта.*)?|название стартапа)$/,
      uni: /^вуз/,
      cohort: /^поток/,
      founder: /^(инициатор|основатель|фаундер)/,
      program: /^акселератор/,
      country: /^страна/,
      link: /^веб-сайт|^сайт/,
      folder: /ссылка на папку/,
      topic: /^отрасль/,
      stage: /^стадия/,
      description: /^идея продукта|^описание продукта|^описание проекта|^продукт$|^ассортиментные/,
      audience: /^целевая аудитория$|^кого ищем|^предположите вашего/,
      criteria: /^критерии/,
      exclusions: /^стоп-критерии/,
      problem: /^проблема в основе|^проблема$|^какую основную проблему/,
      tech: /^технологии|^на базе какой технологии/,
      value: /^какой эффект|^ценность/,
      competition: /^в чем основное отличие/,
      interview: /^ссылка на результаты/,
      market: /^рынок$/,
      model: /^бизнес-модель/,
      presentation: /^презентация проекта/,
      staff: /^участники/,
    };
  let found = new Set();
  rows.forEach((r, i) => {
    for (let j = 0; j < r.length - 1; j++) {
      let l = norm(r[j]).replace(/\s+/g, ' '),
        v = r[j + 1];
      if (!l || !v) continue;
      if (l === 'фио' && norm(v).includes('программа'))
        p.staff = rows
          .slice(i + 1, i + 8)
          .filter((t) => t.length >= 3)
          .slice(0, 4)
          .map((t) => t.join(' · '))
          .join('\n');
      if (l === 'роли' && norm(v) === 'ца' && rows[i + 1]?.length >= 5) {
        let t = rows[i + 1].slice(-6);
        p.audience = t[1];
        p.criteria = t[2];
        p.exclusions = t.at(-1);
      }
      for (let [k, re] of Object.entries(aliases))
        if (!found.has(k) && (re.test(l) || l === norm(k))) {
          if (k === 'stage' && !stages.includes(v)) continue;
          p[k] = v;
          found.add(k);
        }
    }
  });
  if (!found.size) throw Error('Поля не найдены. Проверьте файл по образцу CSV.');
  return p;
}
