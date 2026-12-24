import { useState } from 'react';
import {
  useApp,
  B,
  IB,
  Link,
  Icon,
  Heading,
  Title,
  Tabs,
  Search,
  Filter,
  Empty,
  Chip,
  Chips,
  Star,
  Dismiss,
  KV,
  Dialog,
  Form,
  Info,
  field,
  select,
  tick,
  checks,
} from './ui';
import { age, fdate, daysFrom, localDay, uniq, needs } from './constants';

export function EventLine({ e }) {
  const { enrolled } = useApp();
  return (
    <B c="eventline" modal={['event', 'show', e.id]}>
      <div className="date">
        <b>{Number(e.day.slice(8))}</b>
        {new Date(e.day + 'T12:00:00').toLocaleString('ru', { month: 'short' }).replace('.', '')}
      </div>
      <span>
        <b>{e.title}</b>
        <small>
          {e.time} · {e.place}
        </small>
      </span>
      <Icon name={enrolled(e) ? 'CircleCheck' : 'ChevronRight'} size={17} />
    </B>
  );
}
export function EventCard({ e, rec }) {
  const { enrolled, eventTopic, explain } = useApp(),
    modal = ['event', 'show', e.id];
  return (
    <article className="eventCard">
      <B c="photo" modal={modal} title={e.title}>
        <img alt="" src={'/assets/' + e.img} />
        {rec && <span className="photoTag">{eventTopic(e)}</span>}
      </B>
      <div className="save">
        <Star type="event" id={e.id} />
        {rec && <Dismiss type="event" id={e.id} />}
      </div>
      <div className="evbody">
        <span className="meta">
          {e.type} · {fdate(e.day)}, {e.time}
        </span>
        <h3>
          <B c="" modal={modal}>
            {e.title}
          </B>
        </h3>
        <div className="row">
          <Link icon="ArrowUpRight" modal={modal}>
            {enrolled(e)
              ? 'Вы зарегистрированы'
              : age(e.deadline) > 0
                ? 'Смотреть программу'
                : 'Подробнее'}
          </Link>
          {rec && <Link modal={['reason', explain(e)]}>Почему мне?</Link>}
        </div>
      </div>
    </article>
  );
}
export function Events() {
  const { D, staff, tab, openEvents, matchQ, filters, own, enrolled, suggestedEvents } = useApp();
  const list = (
    tab === 'past'
      ? D.events.filter((e) => age(e.day) > 0)
      : tab === 'reco'
        ? suggestedEvents()
        : openEvents()
  ).filter(
    (e) =>
      matchQ(e.title, e.tags, e.org) &&
      (!filters.type || e.type === filters.type) &&
      (tab !== 'mine' || enrolled(e)),
  );
  return (
    <>
      <Title text="Программы и встречи">
        {staff() ? (
          <B c="btn primary" icon="Plus" modal={['event', 'new']}>
            Создать событие
          </B>
        ) : (
          <B icon="CalendarDays" to="calendar">
            Календарь
          </B>
        )}
      </Title>
      <Tabs
        items={
          staff()
            ? { all: 'Предстоящие', past: 'Архив' }
            : { all: 'Все', reco: 'Для вас', mine: 'Мои регистрации', past: 'Завершённые' }
        }
      />
      <div className="filters">
        <Search placeholder="Название или тема" />
        <Filter name="type" label="Любой формат" items={uniq(D.events.map((e) => e.type))} />
      </div>
      {tab === 'past' &&
        !staff() &&
        own()
          .filter((p) => p.alumni && matchQ(p.name, p.program))
          .map((p) => (
            <div key={p.id} className="panel spaced">
              <Chip>{p.cohort}</Chip>
              <h3>{p.program}</h3>
              <Link to={'passport/' + p.id + '/history'}>{p.name} · История участия</Link>
            </div>
          ))}
      {list.length ? (
        <div className="cards">
          {list.map((e) => (
            <EventCard key={e.id} e={e} />
          ))}
        </div>
      ) : (
        <Empty>
          Других событий нет. <Link to="events">Все программы</Link>
        </Empty>
      )}
    </>
  );
}
export function Calendar() {
  const { D, filters, enrolled, openEvents } = useApp(),
    [month, setMonth] = useState(0);
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() + month);
  const offset = (d.getDay() + 6) % 7,
    count = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  const visible = (e) => !filters.mine || enrolled(e),
    list = D.events.filter(visible),
    key = localDay(d).slice(0, 7);
  return (
    <>
      <Title text="Календарь">
        <Link to="events">Все программы</Link>
      </Title>
      <div className="filters">
        <IB title="Назад" icon="ChevronLeft" onClick={() => setMonth(month - 1)} />
        <h3>{d.toLocaleDateString('ru', { month: 'long', year: 'numeric' })}</h3>
        <IB title="Вперёд" icon="ChevronRight" onClick={() => setMonth(month + 1)} />
        <B onClick={() => setMonth(0)}>Сегодня</B>
        <Filter name="mine" label="Все события" items={[['1', 'Только мои']]} />
      </div>
      <div className="calendar">
        {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((x) => (
          <strong key={x}>{x}</strong>
        ))}
        {Array.from({ length: offset + count }, (_, i) => {
          const n = i + 1 - offset,
            day = key + '-' + String(n).padStart(2, '0');
          return n < 1 ? (
            <div key={i} />
          ) : (
            <div key={i} className={day === daysFrom(0) ? 'day today' : 'day'}>
              <b>{n}</b>
              {list
                .filter((e) => e.day === day || e.deadline === day)
                .map((e) => (
                  <B key={e.id} modal={['event', 'show', e.id]} c={enrolled(e) ? 'signed' : ''}>
                    {e.deadline === day ? 'Заявки до · ' : ''}
                    {e.title}
                  </B>
                ))}
            </div>
          );
        })}
      </div>
      <Heading text="Ближайшие события" />
      {openEvents()
        .filter(visible)
        .slice(0, 4)
        .map((e) => (
          <EventLine e={e} key={e.id} />
        ))}
    </>
  );
}
export function EventDialog({ x: mode, y: id }) {
  const {
    D,
    ev,
    staff,
    enrolled,
    person,
    send,
    explain,
    replace,
    own,
    founder,
    P,
    me,
    eventAudience,
    projectNeeds,
  } = useApp();
  if (mode === 'new')
    return (
      <Dialog title="Новое событие" wide>
        <Form
          path="events"
          submit="Опубликовать и подобрать аудиторию"
          message="Событие опубликовано"
          after={(e) => replace('event', 'invite', e.id)}
        >
          {field('title', 'Название', '', 'text', { required: true, maxLength: 95 })}
          {field('desc', 'Что получат участники?', '', 'area', { required: true })}
          <div className="pair">
            {select('type', 'Формат', uniq(D.events.map((e) => e.type)))}
            {field('org', 'Организатор', 'ОСП МФТИ', 'text', { required: true })}
          </div>
          <div className="pair">
            {field('day', 'Дата', daysFrom(8), 'date', { min: daysFrom(0), required: true })}
            {field('time', 'Начало', '18:00', 'time', { required: true })}
          </div>
          <div className="pair">
            {field('place', 'Место', 'Онлайн', 'text', { required: true })}
            {field('deadline', 'Конец регистрации', daysFrom(6), 'date', {
              min: daysFrom(0),
              required: true,
            })}
          </div>
          {field('conditions', 'Условия', 'Для участников программ ОСП')}
          {checks('tags', 'Кому рекомендовать по задачам проекта', needs, [needs[0]])}
          <Info>После публикации вы сможете проверить аудиторию и отправить приглашения.</Info>
        </Form>
      </Dialog>
    );
  const e = ev(id),
    path = 'events/' + id + '/',
    regs = D.regs.filter((r) => r.event === id);
  if (!e) return <Dialog title="Событие недоступно" />;
  if (mode === 'invite') {
    const projects = eventAudience(e);
    return (
      <Dialog title={e.title}>
        {projects.length ? (
          <Form
            path={path + 'invite'}
            submit="Пригласить на событие"
            message="Приглашения отправлены в демо"
          >
            <Info>
              Приглашение появится в кабинете основателя. Подобраны проекты с совпадениями по открытым
              задачам и темам встречи.
            </Info>
            <div className="audience">
              {projects.map((p) =>
                tick(
                  'targets',
                  p.name +
                    ' · ' +
                    p.uni +
                    ' · ' +
                    projectNeeds(p)
                      .filter((n) => e.tags.includes(n))
                      .join(', '),
                  true,
                  p.id,
                ),
              )}
            </div>
          </Form>
        ) : (
          <Empty>Нет новых команд с подходящими задачами для приглашения.</Empty>
        )}
      </Dialog>
    );
  }
  if (mode === 'attendance')
    return (
      <Dialog title="Посещаемость">
        {regs.length ? (
          <Form path={path + 'attendance'} message="Посещаемость сохранена">
            {regs.map((r) => tick('users', person(r.user).name, r.attended, r.user))}
          </Form>
        ) : (
          <Empty>Нет регистраций.</Empty>
        )}
      </Dialog>
    );
  if (mode === 'register')
    return (
      <Dialog title="Регистрация">
        <Form path={path + 'register'} submit="Подтвердить" message="Событие добавлено в ваш календарь">
          <h3>{e.title}</h3>
          <KV items={{ Участник: me().name, Вуз: me().uni, Время: fdate(e.day) + ', ' + e.time }} />
          {select(
            'project',
            'Проект',
            [...own().map((p) => [p.id, p.name]), [0, 'Без проекта']],
            founder() ? P().id : 0,
          )}
          <Info>Профиль заполнен автоматически. Регистрация останется в демобазе.</Info>
        </Form>
      </Dialog>
    );
  const expired = <Chip>Приём заявок закрыт</Chip>;
  return (
    <Dialog title={e.title}>
      <img className="cover" src={'/assets/' + e.img} alt="" />
      <p className="meta">
        {e.type} · {e.org}
      </p>
      <h3>
        {fdate(e.day, true)} в {e.time}
      </h3>
      <p>{e.desc}</p>
      <Chips items={e.tags} />
      <KV items={{ Участие: e.conditions, Место: e.place, 'Заявки до': fdate(e.deadline, true) }} />
      {staff() ? (
        <KV items={{ Записались: regs.map((r) => person(r.user).name).join(', ') || 'Пока никто' }} />
      ) : (
        <details>
          <summary>Почему мне это подходит?</summary>
          <p>{explain(e)}</p>
        </details>
      )}
      <div className="formbar">
        {staff() ? (
          age(e.day) > 0 ? (
            <B modal={['event', 'attendance', id]} icon="Users">
              Отметить посещаемость
            </B>
          ) : age(e.deadline) > 0 ? (
            expired
          ) : (
            <B modal={['event', 'invite', id]} icon="Send" c="btn primary">
              Пригласить участников
            </B>
          )
        ) : (
          <>
            <Star type="event" id={id} />
            {age(e.day) > 0 ? (
              <Chip>Завершено</Chip>
            ) : enrolled(e) ? (
              <B onClick={() => send(path + 'cancel', {}, 'Регистрация отменена')}>
                Отменить регистрацию
              </B>
            ) : age(e.deadline) > 0 ? (
              expired
            ) : (
              <B c="btn primary" modal={['event', 'register', id]}>
                Зарегистрироваться
              </B>
            )}
          </>
        )}
      </div>
    </Dialog>
  );
}
