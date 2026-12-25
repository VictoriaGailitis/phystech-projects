import {
  B,
  Link,
  Icon,
  Heading,
  Title,
  Tabs,
  Search,
  Filter,
  Empty,
  Chip,
  Info,
  KV,
  Dialog,
  useApp,
} from './ui';
import { plural, age, uniq, stages, fdate, services } from './constants';
import { TicketList } from './support';
import { EventLine } from './events';
import { JobRows, Vacancy } from './team';

function download(name, content) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff', content], { type: 'text/plain;charset=utf-8' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1200);
}
export function Office() {
  const { D, waitingOSP, listVac, currentTest, openEvents } = useApp();
  const need = D.support.filter(waitingOSP),
    rows = [
      ['Ждут ответа ОСП', need.length, 'support//todo'],
      ['Вакансии старше недели', listVac().filter((x) => age(x.v.date) > 7).length, 'jobs//old'],
      ['Запросы на интервью', D.tests.filter(currentTest).length, 'tests'],
    ];
  return (
    <>
      <Title text="Рабочий стол">
        <B c="btn primary" icon="Upload" modal={['project', 'import']}>
          Импорт паспортов
        </B>
      </Title>
      <div className="overview">
        <section className="hero">
          <img src="/assets/product.png" alt="" />
          <div className="heroBody">
            <div className="heroMeta">Офис студенческого предпринимательства</div>
            <h2>
              {D.projects.length} {plural(D.projects.length, ['проект', 'проекта', 'проектов'])}
            </h2>
            <p>Вузов в общей базе — {new Set(D.projects.map((p) => p.uni)).size}</p>
            <div className="heroBtns">
              <B c="btn lavender" to="base">
                База проектов
              </B>
            </div>
          </div>
        </section>
        <div className="next">
          <Heading text="Требуют внимания" />
          {rows.map(([t, n, a]) => (
            <B c="switchrow" key={t} to={a}>
              <b className="num">{n}</b>
              <span>{t}</span>
              <Icon name="ChevronRight" />
            </B>
          ))}
        </div>
      </div>
      <Heading text="Запросы команд">
        <Link to="support" icon="ArrowRight">
          Все запросы
        </Link>
      </Heading>
      <TicketList items={need.slice(0, 4)} empty="Нет обращений, которые ждут ответа ОСП." />
      <Heading text="Ближайшие события">
        <Link modal={['event', 'new']} icon="Plus">
          Создать событие
        </Link>
      </Heading>
      {openEvents()
        .slice(0, 3)
        .map((e) => (
          <EventLine e={e} key={e.id} />
        ))}
    </>
  );
}
function Filters() {
  const { D, filter } = useApp();
  return (
    <div className="filters">
      <Search placeholder="Проект, основатель, тема" />
      {['uni', 'cohort', 'program', 'stage', 'topic'].map((k, i) => (
        <Filter
          key={k}
          name={k}
          label={['Вуз', 'Поток', 'Программа', 'Стадия', 'Отрасль'][i]}
          items={uniq(D.projects.map((p) => p[k]))}
        />
      ))}
      <Link onClick={() => filter()}>Сбросить</Link>
    </div>
  );
}
function Table({ items }) {
  const { stale } = useApp();
  return items.length ? (
    <div className="tableWrap">
      <table>
        <thead>
          <tr>
            <th>Проект</th>
            <th>Вуз</th>
            <th>Этап</th>
            <th>Действие команды</th>
          </tr>
        </thead>
        <tbody>
          {items.map((p) => (
            <tr key={p.id}>
              <td>
                <Link to={'passport/' + p.id}>{p.name}</Link>
                <small>{p.program}</small>
              </td>
              <td>{p.uni}</td>
              <td>
                <Chip>{p.active ? p.stage : 'Приостановлен'}</Chip>
              </td>
              <td>
                {p.last ? fdate(p.last, true) : 'Нет данных'}
                {stale(p) && <small>Нет свежих данных</small>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <Empty>Совпадений нет. Измените условия.</Empty>
  );
}
export function Base() {
  const { scope } = useApp(),
    ls = scope();
  function csv() {
    const rows = [
      ['Проект', 'Вуз', 'Стадия', 'Поток', 'Последнее действие команды', 'Продажи'],
      ...ls.map((p) => [p.name, p.uni, p.stage, p.cohort, p.last || '', p.sale ? 'Да' : 'Нет']),
    ];
    download(
      'Проекты.csv',
      rows
        .map((row) =>
          row
            .map(
              (s) =>
                '"' +
                String(s)
                  .replace(/^\s*[=+\-@]/, "'$&")
                  .replaceAll('"', '""') +
                '"',
            )
            .join(';'),
        )
        .join('\r\n'),
    );
  }
  return (
    <>
      <Title text="База проектов">
        <B icon="Upload" c="btn primary" modal={['project', 'import']}>
          Импорт
        </B>
        <B icon="Download" onClick={csv}>
          CSV
        </B>
      </Title>
      <Tabs
        items={{
          all: 'Все проекты',
          active: 'В работе',
          paused: 'На паузе',
          stale: 'Нет свежих данных',
        }}
      />
      <Filters />
      <Heading text={'Найдено проектов — ' + ls.length} />
      <Table items={ls} />
    </>
  );
}
export function Jobs() {
  const { listVac, tab } = useApp(),
    ls = listVac().filter((x) => tab !== 'old' || age(x.v.date) > 7);
  return (
    <>
      <Title text="Знакомства" />
      <Tabs
        items={{ all: 'Вакансии', old: 'Открыты больше недели', respond: 'Приглашения и отклики' }}
      />
      {tab === 'respond' ? (
        <JobRows />
      ) : (
        <div className="cards">
          {ls.length ? (
            ls.map((x) => <Vacancy {...x} key={x.v.id} />)
          ) : (
            <Empty>Нет открытых позиций.</Empty>
          )}
        </div>
      )}
    </>
  );
}
