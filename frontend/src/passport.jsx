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
  Empty,
  Chip,
  Chips,
  KV,
  Dialog,
  Form,
  Info,
  field,
  select,
  tick,
  checks,
} from './ui';
import { projectDefaults, needs, stages, sampleData, fdate, daysFrom, age } from './constants';
import { readFile } from './import';
import { PersonRow, Vacancy } from './team';
import { TicketList } from './support';
import { TestRow } from './studies';
import { EventLine } from './events';

function ProjectList() {
  const { own, change, founder, page, P } = useApp();
  return (
    <>
      {own().map((q) => (
        <B
          c="switchrow"
          key={q.id}
          onClick={() =>
            change(
              founder() ? { project: q.id } : {},
              founder() && page === 'home' ? 'home' : 'passport/' + q.id,
            )
          }
        >
          <span>
            <b>{q.name}</b>
            <small>
              {q.uni} · {q.stage} · {q.program}
            </small>
          </span>
          <Icon name={q.id === P().id ? 'Check' : 'ChevronRight'} />
        </B>
      ))}
    </>
  );
}
function ProjectSection({ p }) {
  const { D, staff, tab, tickets, person, uid, projectNeeds, openEvents, ev } = useApp();
  const vacancies = p.vacancies.filter((v) => v.open).map((v) => <Vacancy key={v.id} p={p} v={v} />);
  switch (tab) {
    case 'support':
      return (
        <>
          <Heading text="Обращения команды" />
          <TicketList items={tickets(p)} />
        </>
      );
    case 'members':
      return (
        <>
          <Heading text="Состав команды">
            <B c="btn primary" icon="Plus" modal={['team', 'new', p.id]}>
              Открыть поиск
            </B>
          </Heading>
          {p.team.map((id) => (
            <div key={id} className="teamMember">
              <PersonRow u={person(id)}>
                {id !== p.team[0] && (staff() || uid() === p.team[0] || uid() === id) && (
                  <IB icon="UserMinus" title="Участник выбыл" modal={['team', 'remove', p.id, id]} />
                )}
              </PersonRow>
              <div className="responsibility">
                {p.duties[id] || person(id).role}{' '}
                <Link icon="Pencil" modal={['team', 'duties', p.id, id]}>
                  Роль и задачи
                </Link>
              </div>
            </div>
          ))}
          <KV items={{ 'Из паспорта': p.staff }} />
          <Heading text="Открытые позиции" />
          {vacancies}
        </>
      );
    case 'research':
      return (
        <>
          <Heading text="Поиск респондентов">
            <B c="btn primary" icon="Plus" modal={['test', 'new', p.id]}>
              Создать тест
            </B>
          </Heading>
          <KV
            items={{
              'Целевая аудитория': p.audience,
              Критерии: p.criteria,
              'Кто не подходит': p.exclusions,
              'Результаты интервью': p.interview,
            }}
          />
          {D.tests
            .filter((t) => t.pid === p.id)
            .map((t) => (
              <TestRow key={t.id} t={t} />
            ))}
        </>
      );
    case 'history':
      return (
        <>
          <Heading text="Программы и встречи" />
          <KV
            items={{
              Акселератор: p.program,
              Поток: p.cohort,
              Трекер: p.mentor,
              Выпуск: p.alumni && p.exit ? fdate(p.exit, true) : '',
            }}
          />
          {D.regs
            .filter((r) => r.project === p.id)
            .map((r) => (
              <EventLine key={r.event + '/' + r.user} e={ev(r.event)} />
            ))}
          <Heading text="Встречи с трекером">
            {staff() && (
              <Link icon="Plus" modal={['project', 'mentor', p.id]}>
                Добавить запись
              </Link>
            )}
          </Heading>
          {p.meetings.length ? (
            p.meetings.map((q, i) => (
              <div className="record" key={i}>
                <span>{fdate(q.day, true)}</span>
                {q.txt}
              </div>
            ))
          ) : (
            <p>Здесь появятся итоги встреч и задачи команды.</p>
          )}
          <Heading text="История проекта" />
          {p.logs.map((x, i) => (
            <div className="record" key={i}>
              <span>{fdate(x.day, true)}</span>
              {x.msg}
            </div>
          ))}
        </>
      );
    case 'needs':
      return (
        <>
          <Heading text="Задачи команды">
            <B icon="Pencil" modal={['project', 'status', p.id]}>
              Изменить
            </B>
          </Heading>
          <Chips items={projectNeeds(p)} />
          <Heading text="Подходящие программы" />
          {openEvents()
            .filter((e) => age(e.deadline) <= 0 && e.tags.some((t) => projectNeeds(p).includes(t)))
            .map((e) => (
              <EventLine key={e.id} e={e} />
            ))}
          <Heading text="Поиск специалистов" />
          {vacancies}
          <B icon="Plus" modal={['team', 'new', p.id]}>
            Открыть позицию
          </B>
        </>
      );
    default:
      return (
        <>
          <Heading text="Паспорт проекта">
            <Link icon="Pencil" modal={['project', 'edit', p.id]}>
              Редактировать
            </Link>
          </Heading>
          <KV
            items={{
              Основатель: p.founder,
              Контакт: p.contact,
              Вуз: p.uni,
              Страна: p.country,
              Отрасль: p.topic,
              Продукт: p.description,
              Проблема: p.problem,
              Ценность: p.value,
              Технологии: p.tech,
              'Целевая аудитория': p.audience,
              Результаты: p.results,
              'Первые продажи': p.sale ? 'Подтверждены командой' : 'Не подтверждены',
              Видимость: p.visible
                ? 'В каталоге доступно краткое описание и открытые позиции'
                : 'Только команда и ОСП',
            }}
          />
          <Heading text="Рынок и бизнес-модель" />
          <KV
            items={{
              'Рынок и сегменты': p.market,
              Конкуренты: p.competition,
              'Бизнес-модель': p.model,
              Сайт: p.link,
              Материалы: p.folder,
              Презентация: p.presentation,
            }}
          />
          {!staff() && (
            <div className="actions">
              <B icon="Upload" modal={['project', 'import']}>
                Импорт паспорта
              </B>
              <B icon="Plus" modal={['project', 'new']}>
                Создать другой проект
              </B>
            </div>
          )}
        </>
      );
  }
}
export function Passport() {
  const { staff, own, detail, P, proj, can } = useApp(),
    p = detail ? proj(detail) : P();
  if (!p || !can(p) || (!detail && !staff() && own().length > 1))
    return (
      <>
        <Title text="Мои проекты">
          <B modal={['project', 'new']} icon="Plus">
            Новый проект
          </B>
        </Title>
        {own().length ? (
          <ProjectList />
        ) : (
          <Empty>
            Найдите проект или создайте свой. <B to="team//projects">Найти проект</B>
            <B modal={['project', 'new']} c="btn primary" icon="Plus">
              Создать
            </B>
          </Empty>
        )}
      </>
    );
  return (
    <>
      {staff() ? (
        <Link to="base" icon="ArrowLeft">
          База проектов
        </Link>
      ) : (
        <Link icon="FolderOpen" modal={['project', 'pick']}>
          Мои проекты
        </Link>
      )}
      <Title text={p.name}>
        <B icon="Pencil" modal={['project', 'status', p.id]}>
          Этап и задачи
        </B>
        {staff() ? (
          <B c="btn primary" to={'passport/' + p.id + '/support'} icon="Handshake">
            Обращения
          </B>
        ) : (
          <B c="btn primary" modal={['support', 'new', p.id]}>
            Запросить поддержку ОСП
          </B>
        )}
      </Title>
      <div className="chips">
        <Chip color>{p.active ? p.stage : 'На паузе'}</Chip>
        <Chip>{p.program}</Chip>
        <Chip>{p.uni}</Chip>
        <span className="meta">
          {p.last ? 'Действие команды · ' + fdate(p.last, true) : 'Нет действий команды'}
        </span>
      </div>
      <Tabs
        items={{
          about: 'Обзор',
          members: 'Команда',
          needs: 'Потребности',
          research: 'Тесты',
          support: 'Поддержка ОСП',
          history: 'История',
        }}
        initial="about"
      />
      <section className="panel">
        <ProjectSection p={p} />
      </section>
    </>
  );
}

function ImportDialog() {
  const { open } = useApp(),
    [error, setError] = useState('');
  async function preview({ upload }) {
    try {
      open('project', 'preview', await readFile(upload));
    } catch (e) {
      setError(e.message);
    }
  }
  return (
    <Dialog title="Импорт паспорта">
      <Form
        onSubmit={preview}
        submit="Проверить файл"
        extra={
          <B icon="FileSpreadsheet" modal={['project', 'preview', sampleData]}>
            Открыть пример
          </B>
        }
      >
        <Info>
          Файл читается на устройстве. Структура основана на примере Unidad. Автоматически распознаются
          только основные поля, остальные можно внести вручную.
        </Info>
        <label className="upload">
          <Icon name="Upload" size={32} />
          <b>Выбрать файл</b>
          <input type="file" required name="upload" accept=".xlsx,.csv,.json" />
          <small>Excel XLSX, CSV или JSON до 10 МБ</small>
        </label>
        <p className="error">{error}</p>
      </Form>
      <p>
        Для Google Таблиц скачайте паспорт в формате XLSX.{' '}
        <a href="/Образец.csv" download>
          Скачать образец CSV
        </a>
      </p>
    </Dialog>
  );
}
export function ProjectDialog({ x: mode, y: data }) {
  const { D, me, proj, founder, staff, change } = useApp(),
    imported = mode === 'preview';
  if (mode === 'import') return <ImportDialog />;
  if (mode === 'pick')
    return (
      <Dialog title="Мои проекты">
        <ProjectList />
        <div className="formbar">
          <B icon="Upload" modal={['project', 'import']}>
            Импортировать
          </B>
          <B icon="Plus" c="btn primary" modal={['project', 'new']}>
            Новый проект
          </B>
        </div>
      </Dialog>
    );
  const p = imported
    ? { ...projectDefaults(), ...data }
    : mode === 'new'
      ? { ...projectDefaults(), founder: me().name, uni: me().uni }
      : proj(data);
  const path = 'projects/' + p.id;
  if (mode === 'mentor')
    return (
      <Dialog title="Итоги встречи с трекером">
        <Form path={path + '/meetings'} message="Итоги доступны команде">
          {field('day', 'Дата', daysFrom(0), 'date', { max: daysFrom(0), required: true })}
          {field('txt', 'Договорённости и задачи', '', 'area', { required: true })}
        </Form>
      </Dialog>
    );
  if (mode === 'status')
    return (
      <Dialog title={'Этап и задачи «' + p.name + '»'}>
        <Form path={path + '/status'} message="Изменения сохранены">
          <div className="pair">
            {select('stage', 'Стадия', stages, p.stage)}
            {select(
              'active',
              'Статус',
              [
                ['yes', 'В работе'],
                ['no', 'На паузе'],
              ],
              p.active ? 'yes' : 'no',
            )}
          </div>
          {checks('needs', 'Дополнительные темы для рекомендаций', needs, p.needs)}
          {field('results', 'Результаты проекта', p.results, 'area')}
          {tick('sale', 'Есть первые продажи', p.sale)}
          {tick('alumni', 'Команда завершила акселератор', p.alumni)}
          <Info>Открытые запросы, позиции и тестирования учитываются автоматически.</Info>
        </Form>
      </Dialog>
    );
  const input = (key, label, type = 'text', props = {}) => field(key, label, p[key], type, props);
  return (
    <Dialog
      title={imported ? 'Проверить данные паспорта' : p.id ? 'Редактировать паспорт' : 'Создать проект'}
      wide
    >
      <Form
        path={path}
        message="Паспорт сохранён"
        after={(r) => change(founder() ? { project: r.id } : {}, 'passport/' + r.id)}
        submit={imported ? 'Подтвердить импорт' : 'Сохранить'}
      >
        {imported && (
          <Info>
            Проверьте распознанные поля. Контакты и материалы не публикуются. Совпадения по названию
            будут отмечены при сохранении.
          </Info>
        )}
        {staff() &&
          !p.id &&
          select(
            'assign',
            'Связать с кабинетом для демонстрации',
            [
              ['', 'Пока не связывать'],
              ...D.people.filter((u) => u.id !== 4).map((u) => [u.id, u.name + ' · ' + u.uni]),
            ],
            '',
          )}
        <div className="pair">
          {input('name', 'Название', 'text', { required: true, maxLength: 60 })}
          {input('uni', 'Вуз', 'text', { required: true })}
        </div>
        <div className="pair">
          {input('founder', 'Основатель')}
          {input('contact', 'Контакт основателя')}
        </div>
        <div className="pair">
          {input('country', 'Страна')}
          {input('program', 'Акселератор')}
        </div>
        <div className="pair">
          {input('cohort', 'Поток')}
          {select('stage', 'Стадия', stages, p.stage)}
        </div>
        {input('description', 'Описание продукта', 'area', { required: true })}
        <div className="pair">
          {input('topic', 'Отрасль')}
          {input('tech', 'Технологии')}
        </div>
        {input('staff', 'Участники, роли и задачи', 'area')}
        <h3>Целевая аудитория и интервью</h3>
        {input('audience', 'Аудитория')}
        {input('criteria', 'Кого ищем')}
        {input('exclusions', 'Кто не подходит')}
        {input('interview', 'Результаты интервью', 'area')}
        <details>
          <summary>Продукт, рынок и материалы</summary>
          {[
            ['problem', 'Проблема'],
            ['value', 'Ценность'],
            ['competition', 'Конкуренты'],
            ['market', 'Рынок'],
            ['model', 'Бизнес-модель'],
            ['link', 'Веб-сайт'],
            ['folder', 'Папка проекта'],
            ['presentation', 'Презентация'],
          ].map(([k, l]) => input(k, l))}
        </details>
        {checks('needs', 'Текущие задачи', needs, p.needs)}
        {tick('visible', 'Показывать описание проекта и вакансии другим вузам', p.visible)}
      </Form>
    </Dialog>
  );
}
