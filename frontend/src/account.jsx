import { useState } from 'react';
import {
  useApp,
  B,
  IB,
  Link,
  Icon,
  Avatar,
  Faces,
  Title,
  Heading,
  Empty,
  Tabs,
  Dialog,
  Form,
  Info,
  KV,
  field,
  select,
  tick,
  checks,
} from './ui';
import { daysFrom, needs, plural, roles, sectors, services, norm } from './constants';
import { PersonRow, Vacancy } from './team';
import { EventCard, EventLine } from './events';

function openNotice(a, n) {
  a.send('notifications/' + n.id, {}, '', () => {
    if (n.link === 'event') a.open('event', 'show', n.target);
    else if (n.link === 'jobs') a.go('team//jobs');
    else a.go(n.link + (n.target ? '/' + n.target : ''));
  });
}
function highlight(a, p) {
  const {
    D,
    founder,
    currentVac,
    candidates,
    hideKey,
    projectNeeds,
    currentTest,
    listVac,
    can,
    jobFor,
    uid,
    me,
    score,
  } = a;
  if (!founder()) {
    const item = listVac()
      .filter(
        ({ p, v }) =>
          !can(p) &&
          !jobFor(v, uid()) &&
          candidates(v, p).includes(me()) &&
          !D.hidden.includes(hideKey('vac', v.id)),
      )
      .sort((a, b) => score(me(), b.v) - score(me(), a.v))[0];
    return item ? <Vacancy {...item} rec /> : null;
  }
  const v = currentVac(p),
    people = v ? candidates(v) : [];
  if (!p.active) return null;
  if (people.length && !D.hidden.includes(hideKey('role', v.id)))
    return (
      <article className="focusCard">
        <div className="row">
          <span className="category">
            <Icon name="UsersRound" size={17} />В команду
          </span>
          <Hide type="role" id={v.id} />
        </div>
        <h3>
          <B c="" to={'team/' + v.id}>
            {v.role}
          </B>
        </h3>
        <p>{v.task}</p>
        <div className="candidateRow">
          <Faces ids={people.map((u) => u.id)} size={43} />
          <strong>
            {people.length} {plural(people.length, ['кандидат', 'кандидата', 'кандидатов'])}
          </strong>
        </div>
        <div className="row">
          <B c="btn black" to={'team/' + v.id}>
            Смотреть кандидатов
          </B>
          <IB
            icon="Info"
            title="Почему эти кандидаты?"
            modal={[
              'reason',
              'В паспорте открыта позиция «' +
                v.role +
                '». У этих участников совпали навыки или направление, формат и доступное время.',
            ]}
          />
        </div>
      </article>
    );
  if (
    projectNeeds(p).includes(needs[1]) &&
    !D.tests.some((t) => t.pid === p.id && currentTest(t)) &&
    !D.hidden.includes(hideKey('test', p.id))
  )
    return (
      <article className="focusCard">
        <div className="row">
          <span className="category">
            <Icon name="FlaskConical" />
            Проверка гипотезы
          </span>
          <Hide type="test" id={p.id} />
        </div>
        <h3>Кого позвать на интервью?</h3>
        <p>{p.audience || 'Опишите целевую аудиторию, чтобы найти участников исследования.'}</p>
        <B c="btn black" modal={['test', 'new', p.id]}>
          Подобрать респондентов
        </B>
      </article>
    );
  return null;
}
import { Dismiss as Hide } from './ui';
export function Home() {
  const a = useApp(),
    { P, me, founder, inbox, suggestedEvents, openEvents, enrolled } = a;
  const p = P(),
    u = me(),
    issued = inbox().find((x) => !x.read && (x.invitation || x.link === 'support')),
    rec = suggestedEvents();
  const ahead = openEvents()
    .filter((e) => enrolled(e) || rec.includes(e))
    .slice(0, 3);
  const first = highlight(a, p),
    n = first ? 1 : 2;
  return (
    <>
      <Title text={'Добрый день, ' + u.name.split(' ')[0] + '!'}>
        {founder() && (
          <B c="projectPick" modal={['project', 'pick']} icon="ChevronDown">
            {p.name}
          </B>
        )}
      </Title>
      {issued && (
        <B c="notice" icon="Mail" onClick={() => openNotice(a, issued)}>
          {issued.text.slice(0, 105)}
          <Icon name="ArrowRight" />
        </B>
      )}
      <div className="overview">
        <article className="hero">
          <img src={founder() ? '/assets/case-programs.png' : '/assets/product.png'} alt="" />
          <div className="heroBody">
            {founder() ? (
              <>
                <div className="heroMeta">
                  <span className="dot" />
                  {p.active ? 'В работе' : 'На паузе'}
                  <span className="sep" />
                  {p.stage}
                </div>
                <h2>{p.name}</h2>
                <div className="heroTeam">
                  <Faces ids={p.team} size={31} />
                  <span>{p.team.length} в команде</span>
                </div>
                <div className="heroBtns">
                  <B c="btn lavender" modal={['support', 'new', p.id]}>
                    Запросить поддержку ОСП
                  </B>
                  <B c="subtle" to={'passport/' + p.id} icon="FileText">
                    Паспорт проекта
                  </B>
                </div>
              </>
            ) : (
              <>
                <div className="heroMeta">
                  {u.uni}
                  <span className="sep" />
                  {u.major}
                </div>
                <h2>{u.name}</h2>
                <p>{u.skills.slice(0, 3).join(' • ')}</p>
                <div className="heroBtns">
                  <B c="btn lavender" to="team//projects">
                    Найти команду
                  </B>
                  <B c="subtle" icon="Pencil" modal={['profile']}>
                    Мой профиль
                  </B>
                </div>
              </>
            )}
          </div>
        </article>
        <section className="next">
          <Heading text="Ближайшее">
            <IB icon="CalendarDays" title="Открыть календарь" to="calendar" />
          </Heading>
          {ahead.length ? (
            ahead.map((e) => <EventLine e={e} key={e.id} />)
          ) : (
            <Empty>Нет запланированных событий</Empty>
          )}
        </section>
      </div>
      <div className="sectionhead">
        <Heading text="Рекомендации для вас">
          <Link c="link gray" modal={['personal']} icon="SlidersHorizontal">
            Настроить
          </Link>
        </Heading>
      </div>
      <div className="cards recs">
        {first}
        {rec.slice(0, n).map((e) => (
          <EventCard e={e} key={e.id} rec />
        ))}
        {!first && !rec.length && (
          <Empty>
            Вы просмотрели все рекомендации. <Link to="events">Все программы</Link>
          </Empty>
        )}
      </div>
      {rec.length > n && (
        <>
          <Heading text="Ещё возможности">
            <Link to="events" icon="ArrowRight">
              Все программы
            </Link>
          </Heading>
          <div className="panel">
            {rec.slice(n, n + 3).map((e) => (
              <EventLine key={e.id} e={e} />
            ))}
          </div>
        </>
      )}
    </>
  );
}

export function Alerts() {
  const a = useApp(),
    {
      tab,
      inbox,
      me,
      pending,
      digestItems,
      send,
      founder,
      own,
      P,
      currentVac,
      candidates,
      D,
      hideKey,
      suggestedEvents,
      openEvents,
      enrolled,
      projectNeeds,
    } = a;
  let q = me().prefs,
    p = founder() && (own().find((p) => p.name === q.project) || P()),
    v = p && p.active && currentVac(p),
    users = v ? candidates(v, p) : [];
  const events =
    p && p !== P()
      ? openEvents().filter(
          (e) =>
            !enrolled(e) &&
            e.tags.some((t) => projectNeeds(p).includes(t)) &&
            e.deadline >= daysFrom(0) &&
            !D.hidden.includes([me().id, p.id, 'event', e.id].join('/')),
        )
      : suggestedEvents();
  return (
    <>
      <Title text="Уведомления">
        <B modal={['prefs']} icon="Settings2">
          Настроить
        </B>
      </Title>
      <Tabs items={{ all: 'Входящие', digest: 'Дайджест' }} />
      {tab === 'digest' ? (
        !q.enabled ? (
          <Empty>
            Дайджест выключен. <Link modal={['prefs']}>Включить</Link>
          </Empty>
        ) : (
          <article className="digest">
            <b>Физтех.Проекты · {q.digest}</b>
            <p>{me().name.split(' ')[0]}, ваши новости</p>
            {digestItems().map((n) => (
              <p key={n.id}>{n.text}</p>
            ))}
            {q.matches && users.length > 0 && !D.hidden.includes(hideKey('role', v.id)) && (
              <p>
                <Link to={'team/' + v.id}>
                  {p.name} · {v.role} — {users.length}{' '}
                  {plural(users.length, ['кандидат', 'кандидата', 'кандидатов'])}
                </Link>
              </p>
            )}
            {q.events && events.slice(0, 2).map((e) => <EventLine key={e.id} e={e} />)}
          </article>
        )
      ) : (
        <>
          <div className="row spaced">
            <span>Новых — {pending()}</span>
            <Link
              icon="CheckCheck"
              onClick={() => send('notifications/0', {}, 'Все сообщения прочитаны')}
            >
              Прочитать все
            </Link>
          </div>
          {inbox().map((n) => (
            <B
              c={n.read ? 'switchrow' : 'switchrow unread'}
              key={n.id}
              icon={n.read ? 'Mail' : 'Bell'}
              onClick={() => openNotice(a, n)}
            >
              <span>{n.text}</span>
              <Icon name="ArrowRight" />
            </B>
          ))}
          {!inbox().length && <Empty>Пока нет уведомлений</Empty>}
        </>
      )}
    </>
  );
}

export function Saved() {
  const { D, starred, listVac } = useApp();
  const people = D.people.filter((u) => starred('person', u.id)),
    events = D.events.filter((e) => starred('event', e.id)),
    jobs = listVac().filter((x) => starred('vac', x.v.id));
  return (
    <>
      <Title text="Сохранённое" />
      {people.map((u) => (
        <PersonRow key={u.id} u={u} />
      ))}
      <div className="cards">
        {events.map((e) => (
          <EventCard e={e} key={e.id} />
        ))}
        {jobs.map((x) => (
          <Vacancy {...x} key={x.v.id} />
        ))}
      </div>
      {!people.length && !events.length && !jobs.length && (
        <Empty>Нажмите на закладку в профиле или у события, чтобы вернуться к нему позже.</Empty>
      )}
    </>
  );
}

function PlatformSearch() {
  const [q, setQ] = useState(''),
    { D, can, staff, proj, open, go, listVac } = useApp();
  const has = (t) => norm(t).includes(norm(q)),
    hits = [
      ...D.support
        .filter((r) => has(services[r.kind].name + ' ' + r.question + ' ' + proj(r.pid).name))
        .map((r) => [services[r.kind].name, proj(r.pid).name, () => go('support/' + r.id)]),
      ...D.projects
        .filter((p) => can(p) && has(p.name + ' ' + p.description))
        .map((p) => [p.name, 'Паспорт', () => go('passport/' + p.id)]),
      ...D.people
        .filter((u) => (u.open || staff()) && has(u.name + ' ' + u.skills))
        .map((u) => [u.name, u.uni, () => open('team', 'person', u.id)]),
      ...D.events
        .filter((e) => has(e.title + ' ' + e.tags))
        .map((e) => [e.title, e.type, () => open('event', 'show', e.id)]),
      ...listVac()
        .filter((x) => has(x.p.name + ' ' + x.v.role))
        .map((x) => [x.p.name, x.v.role, () => open('team', 'show', x.v.id)]),
    ];
  return (
    <Dialog title="Поиск по платформе">
      <input
        type="search"
        placeholder="Команда, навык или мероприятие"
        aria-label="Запрос"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      {hits.length ? (
        hits.slice(0, 30).map(([l, m, run], i) => (
          <B c="switchrow" key={i} onClick={run}>
            <span>
              {l}
              <small>{m}</small>
            </span>
            <Icon name="ArrowUpRight" />
          </B>
        ))
      ) : (
        <Empty>По вашему запросу ничего не нашлось.</Empty>
      )}
    </Dialog>
  );
}
export function AccountDialog({ name, x }) {
  const { D, me, person, change, role, own, founder, P, staff, send, close, replace } = useApp();
  const u = me(),
    q = u.prefs;
  if (name === 'search') return <PlatformSearch />;
  if (name === 'switch')
    return (
      <Dialog title="Деморежим">
        <p>Выберите, от чьего лица посмотреть проект. Изменения сохраняются в общей демобазе.</p>
        {Object.keys(roles).map((k, i) => {
          const a = person([0, D.person, 4][i]);
          return (
            <B c="switchrow" key={k} onClick={() => change({ role: k })}>
              <Avatar id={a.id} />
              <span>
                <b>{roles[k]}</b>
                <small>
                  {a.name} · {a.uni}
                </small>
              </span>
              <Icon name={k === role() ? 'Check' : 'ArrowRight'} />
            </B>
          );
        })}
        <Form
          onSubmit={(d) => change({ role: 'member', person: +d.actor })}
          submit="Открыть участника"
          extra={
            <Link icon="RotateCcw" modal={['reset']}>
              Сбросить демоданные
            </Link>
          }
        >
          {select(
            'actor',
            'Посмотреть другого участника',
            D.people.filter((u) => ![0, 4].includes(u.id)).map((x) => [x.id, x.name + ' · ' + x.uni]),
            D.person,
          )}
        </Form>
      </Dialog>
    );
  if (name === 'reset')
    return (
      <Dialog title="Сбросить демоданные?">
        <p>
          Созданные проекты, обращения, события и отклики будут удалены для всех пользователей этой
          демобазы.
        </p>
        <div className="formbar">
          <B onClick={close}>Отмена</B>
          <B
            c="btn danger"
            onClick={() =>
              send('demo/reset', { confirm: true }, 'Демоданные восстановлены', () =>
                change({ role: 'founder', person: 6, project: 1 }),
              )
            }
          >
            Сбросить
          </B>
        </div>
      </Dialog>
    );
  if (name === 'help')
    return (
      <Dialog title="Как пройти демо">
        <p>
          Переключатель ролей находится вверху справа. В каждом кабинете видны последствия действий в
          других ролях.
        </p>
        <KV
          items={{
            Основатель:
              'Запросите поддержку ОСП для VisionLab или пригласите Анну Ким в команду. Создайте тестирование на основе аудитории из паспорта.',
            Участник:
              'Анна из ИТМО может принять приглашение или сама откликнуться на позицию в VisionLab.',
            'Сотрудник ОСП':
              'Откройте запрос команды, предложите следующий шаг и вернитесь в кабинет основателя, чтобы увидеть ответ.',
          }}
        />
        <Info>
          Все профили, даты и показатели демонстрационные. Не вводите реальные персональные сведения.
        </Info>
        <div className="actions">
          <B modal={['switch']} icon="ArrowLeftRight">
            Сменить роль
          </B>
          {staff() ? (
            <B modal={['project', 'import']} c="btn primary">
              Импорт паспорта
            </B>
          ) : (
            <B modal={['intro']} c="btn primary">
              Пройти знакомство
            </B>
          )}
        </div>
      </Dialog>
    );
  if (name === 'reason')
    return (
      <Dialog title="Почему мне это рекомендовано?">
        <p>{x}</p>
        <Link modal={['personal']} icon="Settings2">
          Настроить рекомендации
        </Link>
      </Dialog>
    );
  if (name === 'personal')
    return (
      <Dialog title="Настроить рекомендации">
        <p>
          Предложения зависят от ваших компетенций, интересов и задач проекта. Скрытые подсказки можно
          вернуть.
        </p>
        <div className="vstack">
          {founder() && (
            <B modal={['project', 'status', P().id]} icon="Pencil">
              Изменить задачи проекта
            </B>
          )}
          <B modal={['profile']} icon="UserRound">
            Изменить профиль
          </B>
          <B icon="Eye" onClick={() => send('bookmarks/unhide', {}, 'Рекомендации восстановлены')}>
            Вернуть скрытые рекомендации
          </B>
        </div>
      </Dialog>
    );
  if (name === 'prefs')
    return (
      <Dialog title="Уведомления">
        <Form path="preferences" message="Настройки сохранены">
          {select('digest', 'Дайджест', ['Сразу', 'Раз в день', 'Раз в неделю'], q.digest)}
          {select('project', 'Проект', ['Все проекты', ...own().map((p) => p.name)], q.project)}
          {[
            ['enabled', 'Показывать дайджест'],
            ['events', 'Программы и дедлайны'],
            ['matches', 'Совпадения и отклики'],
            ['tests', 'Приглашения на тесты'],
          ].map(([k, l]) => tick(k, l, q[k]))}
          <Info>Настройки применяются к дайджесту. Все уведомления остаются в кабинете.</Info>
        </Form>
      </Dialog>
    );
  const intro = name === 'intro';
  return (
    <Dialog wide title={intro ? 'Знакомство с платформой' : 'Мой профиль'}>
      <Form
        path="profile"
        message="Профиль обновлён"
        after={
          intro
            ? () => (own().length ? change({}, 'passport/' + own()[0].id) : replace('project', 'pick'))
            : close
        }
        submit={intro ? 'Продолжить' : 'Сохранить'}
        extra={
          <B modal={['prefs']} icon="Bell">
            Уведомления
          </B>
        }
      >
        {intro && own().length > 0 && (
          <Info>
            Мы нашли ваш проект «{own()[0].name}». Данные паспорта уже доступны в разделе «Мои проекты».
          </Info>
        )}
        <div className="pair">
          {field('name', 'Имя и фамилия', u.name, 'text', { required: true, maxLength: 45 })}
          {field('uni', 'Вуз', u.uni, 'text', { required: true })}
        </div>
        <div className="pair">
          {field('major', 'Направление', u.major)}
          {field('course', 'Курс', u.course, 'number', { min: 1, max: 8 })}
        </div>
        {field('skills', 'Компетенции через запятую', u.skills.join(', '))}
        {field('bio', 'Опыт работы и проекты', u.bio, 'area')}
        <div className="pair">
          {field('hours', 'Свободно часов в неделю', u.hours, 'number', {
            min: 0,
            max: 80,
            required: true,
          })}
          {select('format', 'Формат', ['Гибрид', 'Удалённо', 'Очно'], u.format)}
        </div>
        {checks('interests', 'Отрасли', sectors, u.interests)}
        {checks(
          'goals',
          'Мои цели',
          [
            'Найти команду',
            'Найти проект',
            'Найти специалиста',
            'Участвовать в тестах',
            'Проверить продукт',
            'Найти эксперта',
            'Посещать мероприятия',
            'Изучить возможности',
          ],
          u.goals,
        )}
        {tick('open', 'Показывать профиль в поиске специалистов', u.open)}
        {tick('respond', 'Принимать приглашения на исследования', u.respond)}
      </Form>
    </Dialog>
  );
}
