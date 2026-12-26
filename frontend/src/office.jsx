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
              <B c="subtle" to="metrics" icon="ChartColumn">
                Аналитика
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
function Chart({ title, rows, max }) {
  return (
    <article className="chart">
      <h3>{title}</h3>
      {rows.map(([k, items]) => (
        <B key={k} c="bar" modal={['metric', k, items]} title="Посмотреть состав показателя">
          <div className="row">
            <span>{k}</span>
            <b>{items.length}</b>
          </div>
          <meter value={items.length} max={Math.max(1, max)} />
        </B>
      ))}
    </article>
  );
}
export function MetricDialog({ x: title, y: items }) {
  return (
    <Dialog wide title={title}>
      {!items.length ? (
        <Empty>В этой выборке пока нет записей.</Empty>
      ) : typeof items[0] === 'string' ? (
        items.map((s, i) => (
          <div className="record" key={i}>
            {s}
          </div>
        ))
      ) : (
        <Table items={items} />
      )}
    </Dialog>
  );
}
export function Metrics() {
  const {
    D,
    scope,
    measures,
    report,
    graduateStats,
    person,
    proj,
    ev,
    vacancy,
    working,
    stale,
    tickets,
    outcomes,
    hasActivity,
  } = useApp();
  const ls = scope(),
    m = measures(ls),
    ids = new Set(ls.map((p) => p.id)),
    users = ls.flatMap((p) => p.team);
  const joined = D.jobs.filter((j) => ids.has(j.pid) && j.joined),
    total = ls.flatMap((p) => p.vacancies.map((v) => ({ ...v, name: p.name })));
  const regs = D.regs.filter((r) => (r.project ? ids.has(r.project) : users.includes(r.user)));
  const out = D.invitations
    .filter((n) => ids.has(n.ids[0]))
    .map((n) => ({ user: n.users[0], event: n.event, at: n.at }));
  const converted = out.filter((n) =>
    regs.some((r) => r.user === n.user && r.event === n.event && Date.parse(r.at) >= Date.parse(n.at)),
  );
  const repeat = regs.filter(
    (r, i) =>
      regs.findIndex((q) => q.user === r.user) === i &&
      regs.filter((q) => q.user === r.user).length > 1,
  );
  const events = (rows) => rows.map((r) => person(r.user).name + ' · ' + ev(r.event).title);
  const positions = (rows) => rows.map((v) => v.name + ' · ' + v.role);
  const hires = (rows) =>
    rows.map((j) => proj(j.pid).name + ' · ' + person(j.user).name + ' · ' + vacancy(j.vac).role);
  const alumni = ls.filter((p) => p.alumni),
    after = (fn) => alumni.filter((p) => tickets(p).some((r) => r.graduate && fn(r)));
  return (
    <>
      <Title text="Аналитика">
        <B c="btn primary" icon="FileText" onClick={() => download('Отчёт ОСП.txt', report(ls))}>
          Отчёт
        </B>
      </Title>
      <Filters />
      <Info>
        Демоданные. В выборке проектов — {m.all}. Нажмите на показатель, чтобы увидеть исходные записи.
        В работе — проекты с действием команды за последние 30 дней без отметки о паузе. Отсутствие
        свежих данных не означает закрытие. {graduateStats(ls)}
      </Info>
      {ls.length ? (
        <>
          <div className="cards charts">
            <Chart
              title="Развитие проектов"
              max={m.all}
              rows={[
                ['В работе', ls.filter(working)],
                ['Достигли MVP или продаж', ls.filter((p) => stages.indexOf(p.stage) >= 2)],
                [
                  'Проводили тесты в сервисе',
                  ls.filter((p) => D.tests.some((t) => t.pid === p.id && t.done.length)),
                ],
                ['Подтвердили первые продажи', ls.filter((p) => p.sale)],
                ['Нет свежих данных', ls.filter(stale)],
                ['На паузе', ls.filter((p) => !p.active)],
              ]}
            />
            <Chart
              title="Формирование команд"
              max={total.length}
              rows={[
                ['Всего позиций', positions(total)],
                ['Открыты', positions(total.filter((v) => v.open))],
                ['Участники приняты', hires(joined)],
                [
                  'Из другого вуза',
                  hires(joined.filter((j) => proj(j.pid).uni !== person(j.user).uni)),
                ],
                [
                  'В команде 30 дней и дольше',
                  hires(
                    joined.filter(
                      (j) =>
                        j.state === 'В команде' &&
                        age(j.joined) >= 30 &&
                        proj(j.pid).team.includes(j.user),
                    ),
                  ),
                ],
              ]}
            />
            <Chart
              title="Обращения после выпуска"
              max={alumni.length}
              rows={[
                ['Выпускники', alumni],
                ['Обратились за поддержкой', after(() => true)],
                ['Получили ответ ОСП', after((r) => r.history.some((h) => h.label === 'Ответ ОСП'))],
                ['Подтвердили результат', after((r) => r.state === 'done')],
              ]}
            />
            <Chart
              title="Участие в программах"
              max={Math.max(regs.length, out.length)}
              rows={[
                ['Приглашений на события', events(out)],
                ['Регистраций после приглашения', events(converted)],
                ['Регистраций всего', events(regs)],
                ['Посетили', events(regs.filter((r) => r.attended))],
                ['Повторных участников', repeat.map((r) => person(r.user).name)],
              ]}
            />
            <Chart
              title="Результаты поддержки"
              max={m.all}
              rows={Object.values(services).map((s, i) => [s.result, ls.filter(outcomes(ls)[i])])}
            />
            <Chart
              title="Действия после выпуска"
              max={alumni.length}
              rows={[30, 90].map((n) => [
                n -
                  29 +
                  '–' +
                  n +
                  ' дней · из ' +
                  alumni.filter((p) => p.exit && age(p.exit) >= n).length +
                  ' команд',
                ls.filter((p) => hasActivity(p, n)),
              ])}
            />
          </div>
          <p className="meta">
            Результаты подтверждают сами команды. Для каждого периода учитываем проекты, у которых он
            завершился. Считаем команду один раз, если за эти 30 дней она обращалась за помощью, меняла
            паспорт, работала с составом, тестами или программами.
          </p>
          <KV
            items={{
              'Успешные знакомства': total.length
                ? Math.round((joined.length * 100) / total.length) + '% от числа позиций'
                : 'Нет данных',
              'Средний срок подбора': joined.length
                ? (
                    joined.reduce((sum, j) => sum + age(vacancy(j.vac).date) - age(j.joined), 0) /
                    joined.length
                  ).toFixed(1) + ' дня'
                : 'Ещё нет закрытых наймом позиций',
              'Конверсия приглашений': out.length
                ? Math.round((converted.length / out.length) * 100) + '%'
                : 'Нет приглашений по этим проектам',
            }}
          />
          <Heading text="Результаты по потокам" />
          <div className="tableWrap">
            <table>
              <thead>
                <tr>
                  <th>Поток</th>
                  <th>Проекты</th>
                  <th>MVP и выше</th>
                  <th>Продажи</th>
                  <th>Нет свежих данных</th>
                </tr>
              </thead>
              <tbody>
                {uniq(ls.map((p) => p.cohort)).map((k) => {
                  const v = measures(ls.filter((p) => p.cohort === k));
                  return (
                    <tr key={k}>
                      <td>{k}</td>
                      <td>{v.all}</td>
                      <td>{v.mvp}</td>
                      <td>{v.sale}</td>
                      <td>{v.stale}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Heading text="Проекты в выборке" />
          <Table items={ls} />
        </>
      ) : (
        <Empty>Нет проектов с такими параметрами.</Empty>
      )}
    </>
  );
}
