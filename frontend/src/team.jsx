import {
  B,
  IB,
  Link,
  Icon,
  Avatar,
  Empty,
  Title,
  Tabs,
  Search,
  Filter,
  Star,
  Dismiss,
  Chip,
  Chips,
  Dialog,
  Form,
  Info,
  KV,
  field,
  select,
  tick,
  useApp,
} from './ui';
import {
  split,
  termsLabel,
  needs,
  participationTypes,
  uniq,
  studyRoles,
  sectors,
  norm,
} from './constants';

export function PersonRow({ u, v, children }) {
  const modal = ['team', 'person', u.id, v?.id];
  return (
    <div className="personRow">
      <B c="grow rowbtn" modal={modal}>
        <Avatar id={u.id} size={50} />
        <span>
          <b>{u.name}</b>
          <small>
            {u.uni} · {u.role} · {u.hours} ч/нед.
          </small>
          <small className="skills">{u.skills.slice(0, 4).join(' · ')}</small>
        </span>
      </B>
      {children || <Star type="person" id={u.id} />}
      <IB icon="ChevronRight" title="Открыть профиль" modal={modal} />
    </div>
  );
}
export function Vacancy({ p, v, rec }) {
  const { jobFor, uid, can, score, me, candidates } = useApp();
  const j = jobFor(v, uid()),
    owned = can(p),
    id = v.id;
  return (
    <article className="focusCard vacancy">
      <div className="row">
        <span className="category">
          {p.name} · {p.uni}
        </span>
        {rec ? <Dismiss type="vac" id={id} /> : <Star type="vac" id={id} />}
      </div>
      <h3>{v.role}</h3>
      <p>{p.description}</p>
      <Chips items={split(v.skills)} />
      <p className="meta">
        {v.hours} ч в неделю · {v.format}
      </p>
      <p className="vacTerms">{termsLabel(v)}</p>
      <div className="actions">
        {owned ? (
          <>
            <B c="btn black" icon="Users" to={'team/' + id}>
              Кандидаты ({candidates(v, p).length})
            </B>
            <Link modal={['team', 'close', id]}>Закрыть позицию</Link>
          </>
        ) : (
          <>
            <B c="btn black" modal={['team', 'show', id]}>
              {j ? j.state : 'О проекте'}
            </B>
            {rec && (
              <Link
                modal={[
                  'reason',
                  'Подбор отсортирован по совпадениям с вашими навыками. Совпадений — ' +
                    score(me(), v) +
                    '.',
                ]}
              >
                Почему мне?
              </Link>
            )}
          </>
        )}
      </div>
    </article>
  );
}
export function JobRows() {
  const { myJobs, person, proj, vacancy, uid, can, staff, send } = useApp();
  if (!myJobs().length) return <Empty>Пока нет приглашений и откликов.</Empty>;
  return myJobs().map((j) => {
    const u = person(j.user),
      p = proj(j.pid),
      v = vacancy(j.vac),
      received = j.dir === 'out' ? uid() === u.id : can(p),
      pending = ['Приглашение', 'Отклик'].includes(j.state);
    const answer = (yes) =>
      send(
        'jobs/' + j.id + '/' + (yes ? 'yes' : 'no'),
        {},
        yes ? 'Команда и паспорт обновлены' : 'Запрос закрыт',
      );
    return (
      <article className="item" key={j.id}>
        <div className="row">
          <b>
            {p.name} · {v.role}
          </b>
          <Chip color>{j.state}</Chip>
        </div>
        <p className="vacTerms">{termsLabel(v)}</p>
        <PersonRow u={u} />
        <p>{j.message}</p>
        {pending && !staff() && (
          <div className="actions">
            {received && (
              <B c="btn primary" icon="Check" onClick={() => answer(true)}>
                Принять
              </B>
            )}
            <B onClick={() => answer(false)}>{received ? 'Отклонить' : 'Отозвать'}</B>
          </div>
        )}
        {j.state === 'В команде' && <Info>Знакомство подтверждено. Состав команды обновлён.</Info>}
      </article>
    );
  });
}
export function Team() {
  const {
    D,
    staff,
    founder,
    uid,
    filters: f,
    filter,
    detail,
    tab,
    vacancy,
    vOwner,
    P,
    can,
    candidates,
    listVac,
    matchQ,
    jobFor,
  } = useApp();
  const mode = tab || (!staff() && !founder() && !detail ? 'projects' : 'people'),
    v = vacancy(detail),
    p = v ? vOwner(v.id) : P(),
    users = v ? candidates(v, p) : D.people.filter((u) => staff() || (u.open && u.id !== uid()));
  if (detail && (!v || !can(p) || !v.open))
    return (
      <>
        <Title text="Люди и команды" />
        <Empty>
          Подбор доступен команде по открытой позиции. <Link to="team//projects">К проектам</Link>
        </Empty>
      </>
    );
  const projects = mode === 'projects',
    list = projects
      ? listVac().filter(
          ({ p, v }) =>
            matchQ(v.role, v.skills, p.name, p.description) &&
            (!f.uni || p.uni === f.uni) &&
            (!f.fmt || v.format === 'Любой' || v.format === f.fmt) &&
            (!f.topic || p.topic === f.topic),
        )
      : users.filter(
          (u) =>
            matchQ(u.name, u.role, u.skills, u.bio, u.experience) &&
            (!f.uni || u.uni === f.uni) &&
            (!f.fmt || u.format === f.fmt) &&
            (!f.hour || u.hours >= +f.hour) &&
            (!f.major || u.role === f.major) &&
            (!f.interest || u.interests.includes(f.interest)),
        );
  return (
    <>
      <Title text={v ? 'Кандидаты в ' + p.name : staff() ? 'Участники' : 'Люди и команды'}>
        {founder() && (
          <B modal={['team', 'new', p.id]} icon="Plus" c="btn primary">
            Открыть позицию
          </B>
        )}
      </Title>
      {v && (
        <>
          <div className="row spaced">
            <Chip color>
              {v.role} · {v.skills}
            </Chip>
            <Link to="team//people">Все участники</Link>
          </div>
          <p className="vacTerms">{termsLabel(v)}</p>
        </>
      )}
      <Tabs
        items={{ people: 'Специалисты', projects: 'Проекты', jobs: 'Отклики и приглашения' }}
        initial={mode}
      />
      {mode === 'jobs' ? (
        <JobRows />
      ) : (
        <>
          <div className="filters">
            <Search placeholder="Имя, навык или опыт" />
            <Filter
              name="uni"
              label="Все вузы"
              items={uniq((projects ? D.projects : D.people).map((u) => u.uni))}
            />
            <Filter name="fmt" label="Формат" items={['Удалённо', 'Гибрид', 'Очно']} />
            {projects ? (
              <Filter name="topic" label="Отрасль" items={sectors} />
            ) : (
              <>
                <Filter
                  name="hour"
                  label="Время"
                  items={[
                    ['5', 'От 5 ч'],
                    ['10', 'От 10 ч'],
                  ]}
                />
                <Filter name="major" label="Все роли" items={studyRoles} />
                <Filter name="interest" label="Интересы" items={sectors} />
              </>
            )}
          </div>
          {!list.length ? (
            <Empty>
              Совпадений нет. Измените критерии поиска.{' '}
              <Link onClick={() => filter()}>Сбросить фильтры</Link>
            </Empty>
          ) : projects ? (
            <div className="cards">
              {list.map((x) => (
                <Vacancy {...x} key={x.v.id} />
              ))}
            </div>
          ) : (
            <div className="panel">
              {list.map((u) => (
                <PersonRow u={u} v={v} key={u.id}>
                  {v &&
                    (jobFor(v, u.id) ? (
                      <Chip>{jobFor(v, u.id).state}</Chip>
                    ) : (
                      !staff() && (
                        <B c="btn mini" modal={['team', 'invite', v.id, u.id]}>
                          Пригласить
                        </B>
                      )
                    ))}
                </PersonRow>
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}

export function TeamDialog({ x: mode, y: id, z: extra }) {
  const { P, proj, me, person, uid, can, vacancy, vOwner, jobFor, staff, send, go, replace, close } =
    useApp();
  const u = person(id),
    v = vacancy(mode === 'person' ? extra : id),
    p = v ? vOwner(v.id) : P();
  if (mode === 'person') {
    const matches = v
        ? u.skills.filter((t) => [v.area, ...split(v.skills)].map(norm).includes(norm(t)))
        : [],
      j = v && jobFor(v, u.id);
    return (
      <Dialog title={u.name}>
        <div className="rowbtn">
          <Avatar id={id} size={72} />
          <div>
            <h3>
              {u.role} · {u.uni}
            </h3>
            <p>
              {u.major} · {u.course} курс
            </p>
          </div>
        </div>
        <p>{u.bio}</p>
        <Chips items={u.skills} />
        <KV
          items={{
            'Участие в программах': u.experience,
            Занятость: u.hours + ' ч в неделю · ' + u.format,
            Цели: u.goals.join(', '),
            Интересы: u.interests.join(', '),
          }}
        />
        {v && (
          <Info>
            {matches.length
              ? 'Совпадение по навыкам — ' +
                matches.join(', ') +
                '. Доступность ' +
                u.hours +
                ' ч при запросе ' +
                v.hours +
                ' ч в неделю.'
              : 'Нет точного совпадения с требованиями позиции.'}
          </Info>
        )}
        <div className="formbar">
          <Star type="person" id={id} />
          {!staff() &&
            can(p) &&
            !p.team.includes(id) &&
            u.open &&
            (v?.open ? (
              j ? (
                <Chip>{j.state}</Chip>
              ) : (
                <B c="btn primary" icon="Send" modal={['team', 'invite', v.id, id]}>
                  Пригласить в {p.name}
                </B>
              )
            ) : (
              <B c="btn primary" icon="Plus" modal={['team', 'choose', id]}>
                Выбрать позицию
              </B>
            ))}
        </div>
      </Dialog>
    );
  }
  if (mode === 'choose')
    return (
      <Dialog title="Выберите позицию">
        {p.vacancies.some((v) => v.open) ? (
          p.vacancies
            .filter((v) => v.open)
            .map((v) => (
              <B key={v.id} modal={['team', 'person', id, v.id]} icon="BriefcaseBusiness">
                {v.role}
              </B>
            ))
        ) : (
          <B modal={['team', 'new', p.id]} icon="Plus">
            Открыть позицию
          </B>
        )}
      </Dialog>
    );
  if (mode === 'new') return <NewVacancy p={proj(id)} old={extra?.member} duty={extra?.duty} />;
  if (['remove', 'duties'].includes(mode)) {
    const project = proj(id),
      member = person(extra),
      path = 'projects/' + id + '/members/' + extra;
    if (mode === 'duties')
      return (
        <Dialog title={member.name}>
          <Form path={path} message="Задачи обновлены">
            {field('duty', 'Роль и задачи в проекте', project.duties[extra] || member.role, 'area', {
              required: true,
            })}
          </Form>
        </Dialog>
      );
    return (
      <Dialog title="Подтвердите изменение">
        <p>
          Участник {member.name} покидает команду «{project.name}»?
        </p>
        <div className="formbar">
          <B onClick={close}>Нет</B>
          <B
            c="btn primary"
            onClick={() =>
              send(path, {}, 'Состав обновлён', () =>
                extra === uid()
                  ? go('home')
                  : replace('team', 'left', id, { member, duty: project.duties[extra] }),
              )
            }
          >
            Да, обновить
          </B>
        </div>
      </Dialog>
    );
  }
  if (mode === 'left')
    return (
      <Dialog title="Состав обновлён">
        <p>{extra.member.name} больше не в команде. Открыть поиск замены с теми же навыками?</p>
        <div className="formbar">
          <B onClick={close}>Пока нет</B>
          <B c="btn primary" icon="UserPlus" modal={['team', 'new', id, extra]}>
            Найти замену
          </B>
        </div>
      </Dialog>
    );
  if (!v) return <Dialog title="Позиция закрыта" />;
  if (mode === 'close')
    return (
      <Dialog title="Закрыть позицию?">
        <p>Позиция «{v.role}» исчезнет из каталога, активные приглашения и отклики будут закрыты.</p>
        <B c="btn primary" onClick={() => send('vacancies/' + id + '/close', {}, 'Позиция закрыта')}>
          Закрыть позицию
        </B>
      </Dialog>
    );
  if (mode === 'show') {
    const j = jobFor(v, uid());
    return (
      <Dialog title={p.name + ' · ' + v.role}>
        <p>{p.description}</p>
        <Chips items={[p.stage, p.uni, p.topic]} />
        <KV
          items={{
            Задача: v.task,
            'Условия участия': termsLabel(v),
            Навыки: v.skills,
            Формат: v.format,
            Время: v.hours + ' ч в неделю',
            Команда: (p.teamSize ?? p.team.length) + ' чел.',
          }}
        />
        <div className="formbar">
          <Star type="vac" id={id} />
          {!v.open ? (
            <Chip>Позиция закрыта</Chip>
          ) : can(p) ? (
            <B to={'team/' + v.id}>Смотреть кандидатов</B>
          ) : j ? (
            <B to="team//jobs">{j.state}</B>
          ) : (
            <B c="btn primary" icon="Send" modal={['team', 'apply', id]}>
              Откликнуться
            </B>
          )}
        </div>
      </Dialog>
    );
  }
  const invite = mode === 'invite',
    user = invite ? person(extra) : me();
  return (
    <Dialog title={invite ? 'Пригласить в команду' : 'Откликнуться'}>
      <Form
        path={'vacancies/' + id + '/jobs'}
        transform={(d) => (invite ? { ...d, candidate: extra } : d)}
        submit="Отправить"
        message="Отправлено. Статус доступен в откликах."
      >
        <h3>
          {p.name} · {v.role}
        </h3>
        <p className="vacTerms">{termsLabel(v)}</p>
        {field(
          'message',
          'Сообщение',
          invite
            ? user.name.split(' ')[0] + ', приглашаем обсудить роль «' + v.role + '». ' + v.task
            : 'Хочу присоединиться к команде. Могу уделять проекту ' +
                user.hours +
                ' ч в неделю. ' +
                user.bio,
          'area',
          { required: true },
        )}
      </Form>
    </Dialog>
  );
}
function NewVacancy({ p, old, duty }) {
  const { go } = useApp();
  const area = old?.skills.find((t) => needs.includes(t)) || p.needs[0] || needs[0];
  return (
    <Dialog title={'Открыть позицию · ' + p.name}>
      <Form
        path={'projects/' + p.id + '/vacancies'}
        after={(r) => go('team/' + r.id)}
        submit="Найти кандидатов"
      >
        {field('role', 'Роль', duty?.split(' · ')[0] || old?.role || '', 'text', {
          required: true,
          placeholder: 'Например, ML-разработчик',
        })}
        {select('area', 'Направление', needs.slice(0, 8), area)}
        {field('skills', 'Навыки через запятую', old?.skills.join(', ') || '', 'text', {
          required: true,
          placeholder: 'Python, OpenCV',
        })}
        {field('task', 'Задача в проекте', duty?.split(' · ').slice(1).join(' · ') || '', 'area', {
          required: true,
        })}
        <div className="pair">
          {field('hours', 'Часов в неделю', 6, 'number', { min: 1, max: 80, required: true })}
          {select('format', 'Формат', ['Любой', 'Удалённо', 'Гибрид', 'Очно'])}
        </div>
        {select(
          'participation',
          'Условия участия',
          [['', 'Выберите вариант'], ...Object.entries(participationTypes)],
          '',
          true,
        )}
        {field('termsNote', 'Сумма, размер доли или другие детали (необязательно)', '', 'text', {
          maxLength: 140,
          placeholder: 'Например, 25 000 ₽ в месяц',
        })}
        {tick('visible', 'Открыть описание и вакансию для студентов других вузов', p.visible)}
      </Form>
    </Dialog>
  );
}
