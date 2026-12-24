import {
  B,
  Link,
  Icon,
  Title,
  Heading,
  Chip,
  Info,
  Empty,
  Dialog,
  Form,
  KV,
  field,
  select,
  useApp,
} from './ui';
import { daysFrom, fdate } from './constants';
import { PersonRow } from './team';
export function TestRow({ t }) {
  const { uid, can, proj, currentTest } = useApp(),
    p = proj(t.pid);
  return (
    <B c="switchrow" modal={['test', 'show', t.id]}>
      <span>
        <b>{t.title}</b>
        <small>
          {p.name} · {t.mode}, {t.duration} мин · до {fdate(t.until)}
        </small>
      </span>
      <Chip color>
        {t.closed
          ? 'Завершено'
          : can(p)
            ? t.agreed.length + ' из ' + t.count
            : t.agreed.includes(uid())
              ? 'Участвую'
              : t.declined.includes(uid())
                ? 'Отказ'
                : !currentTest(t)
                  ? 'Набор закрыт'
                  : 'Приглашение'}
      </Chip>
      <Icon name="ChevronRight" />
    </B>
  );
}
export function Tests() {
  const { D, staff, founder, own, P } = useApp(),
    p = P();
  return (
    <>
      <Title text="Тестирования">
        {!staff() && own().length > 0 && (
          <B c="btn primary" icon="Plus" modal={['test', 'new', p.id]}>
            Создать запрос
          </B>
        )}
      </Title>
      {founder() && (
        <div className="strip">
          <h3>{p.name}</h3>
          <p>{p.audience || 'Добавьте целевую аудиторию в паспорт проекта.'}</p>
          <Link to={'passport/' + p.id + '/research'} icon="FileText">
            Критерии из паспорта
          </Link>
        </div>
      )}
      <Heading text={staff() ? 'Все исследования' : 'Мои запросы и приглашения'} />
      {D.tests.length ? (
        D.tests.map((t) => <TestRow key={t.id} t={t} />)
      ) : (
        <Empty>Здесь будут приглашения на интервью и результаты тестирования.</Empty>
      )}
    </>
  );
}
export function TestDialog({ x: mode, y: id }) {
  const { test, proj, can, uid, currentTest, replace, person, send } = useApp();
  if (mode === 'new') {
    const p = proj(id);
    return (
      <Dialog title="Набор респондентов">
        <Form
          path={'projects/' + id + '/studies'}
          after={(r) => replace('test', 'show', r.id)}
          submit="Подобрать людей"
        >
          <Info>Аудитория и критерии взяты из паспорта проекта. Уточните их для этого теста.</Info>
          {field('title', 'Что хотите проверить?', '', 'text', {
            required: true,
            placeholder: 'Например, как инженеры находят брак',
          })}
          {field('audience', 'Аудитория, роли и навыки', p.audience, 'text', { required: true })}
          {field('criteria', 'Нужный опыт', p.criteria)}
          {field('exclusions', 'Кто не подходит', p.exclusions)}
          <div className="pair">
            {select('mode', 'Формат', ['Онлайн-интервью', 'Опрос', 'Тест прототипа', 'Очная встреча'])}
            {field('duration', 'Длительность, мин', 20, 'number', { min: 1, max: 300, required: true })}
          </div>
          <div className="pair">
            {field('count', 'Сколько человек', 5, 'number', { min: 1, max: 1000, required: true })}
            {field('until', 'До какого числа', daysFrom(14), 'date', {
              min: daysFrom(0),
              required: true,
            })}
          </div>
        </Form>
      </Dialog>
    );
  }
  const t = test(id);
  if (!t) return <Dialog title="Запрос недоступен" />;
  const p = proj(t.pid),
    admin = can(p),
    people = [...new Set([...t.matches, ...t.invited])],
    path = 'studies/' + id + '/';
  const invite = (users) => send(path + 'invite', { users }, 'Приглашения отправлены в демо', () => {});
  return (
    <Dialog title={t.title} wide={admin}>
      <KV
        items={{
          Проект: p.name,
          Аудитория: t.audience,
          Опыт: t.criteria,
          Исключения: t.exclusions,
          Формат: t.mode + ', ' + t.duration + ' мин',
          До: fdate(t.until, true),
          Итог: t.result,
        }}
      />
      {admin ? (
        <>
          <div className="funnel">
            {[
              ['Найдено', people.length],
              ['Приглашено', t.invited.length],
              ['Согласились', t.agreed.length],
              ['Проведено', t.done.length],
            ].map(([l, x]) => (
              <div key={l}>
                <b>{x}</b>
                {l}
              </div>
            ))}
          </div>
          <Info>
            Отбор по совпадениям в профиле. Уточните опыт и стоп-критерии до встречи. Для участия нужно
            согласие.
          </Info>
          {currentTest(t) && t.matches.some((i) => !t.invited.includes(i)) && (
            <B icon="Send" onClick={() => invite(t.matches)}>
              Пригласить подходящих
            </B>
          )}
          {people.map((i) => (
            <PersonRow key={i} u={person(i)}>
              {t.done.includes(i) ? (
                <Chip>Проведено</Chip>
              ) : t.declined.includes(i) ? (
                <Chip>Отказ</Chip>
              ) : t.agreed.includes(i) && !t.closed ? (
                <B
                  c="btn mini"
                  icon="Check"
                  onClick={() => send(path + 'done/' + i, {}, 'Встреча отмечена', () => {})}
                >
                  Проведено
                </B>
              ) : t.invited.includes(i) ? (
                <Chip>{t.agreed.includes(i) ? 'Согласие' : 'Приглашён'}</Chip>
              ) : currentTest(t) ? (
                <B c="btn mini" onClick={() => invite([i])}>
                  Пригласить
                </B>
              ) : (
                <Chip>Закрыто</Chip>
              )}
            </PersonRow>
          ))}
          {!people.length && <Empty>Пока нет совпадений.</Empty>}
          {!t.closed && (
            <Form
              path={path + 'finish'}
              message="Результаты добавлены в паспорт"
              submit="Завершить тест"
            >
              {field('result', 'Что узнали?', '', 'area', { required: true })}
            </Form>
          )}
        </>
      ) : t.done.includes(uid()) ? (
        <Chip>Интервью проведено</Chip>
      ) : t.agreed.includes(uid()) ? (
        <Chip>Участие подтверждено</Chip>
      ) : !currentTest(t) ? (
        <Chip>Набор закрыт</Chip>
      ) : t.declined.includes(uid()) ? (
        <Chip>Вы отказались</Chip>
      ) : (
        <div className="actions">
          <B
            c="btn primary"
            icon="Check"
            onClick={() => send(path + 'respond/yes', {}, 'Ответ сохранён')}
          >
            Согласиться
          </B>
          <B onClick={() => send(path + 'respond/no', {}, 'Ответ сохранён')}>Отказаться</B>
        </div>
      )}
    </Dialog>
  );
}
