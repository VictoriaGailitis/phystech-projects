import { useEffect } from 'react';
import {
  useApp,
  B,
  Link,
  Heading,
  Title,
  Chip,
  Empty,
  Icon,
  KV,
  Tabs,
  Search,
  Filter,
  Dialog,
  Form,
  Info,
  field,
  select,
  tick,
} from './ui';
import { services, isOpen, ticketStates, fdate } from './constants';

export function TicketList({ items, empty = 'Здесь появятся обращения команды.' }) {
  const { proj } = useApp();
  return items.length ? (
    <div className="panel">
      {items.map((r) => (
        <B c="switchrow requestRow" key={r.id} to={'support/' + r.id}>
          <span>
            <b>{services[r.kind].name}</b>
            <small>
              {proj(r.pid).name} · {fdate(r.day, true)}
            </small>
            <small>{r.question.slice(0, 120)}</small>
          </span>
          <Chip color={isOpen(r)}>{ticketStates[r.state]}</Chip>
          <Icon name="ChevronRight" size={18} />
        </B>
      ))}
    </div>
  ) : (
    <Empty>{empty}</Empty>
  );
}
function Services({ p }) {
  return Object.entries(services).map(([k, s]) => (
    <B c="switchrow" key={k} modal={['support', 'form', p.id, k]}>
      <Icon name={s.icon} size={22} />
      <span>
        <b>{s.name}</b>
        <small>{s.hint}</small>
      </span>
      <Icon name="ChevronRight" size={18} />
    </B>
  ));
}
export function Support() {
  const { D, staff, detail, own, matchQ, proj, person, filters, tab } = useApp();
  if (detail) return <TicketDetail r={D.support.find((r) => r.id === detail)} />;
  const ps = own(),
    ls = D.support.filter(
      (r) =>
        matchQ(proj(r.pid).name, r.question, person(r.user).name) &&
        (!filters.kind || filters.kind === r.kind),
    );
  const queue = ls.filter((r) =>
    tab === 'open'
      ? isOpen(r)
      : tab === 'resolved'
        ? !isOpen(r)
        : tab === 'todo'
          ? ['new', 'work'].includes(r.state)
          : true,
  );
  return (
    <>
      <Title text={staff() ? 'Запросы команд' : 'Поддержка ОСП'}>
        {!staff() && ps.length > 0 && (
          <B c="btn primary" icon="Plus" modal={['support', 'new']}>
            Запросить поддержку ОСП
          </B>
        )}
      </Title>
      {!staff() && !ps.length ? (
        <Empty>
          Для обращения нужен паспорт проекта.{' '}
          <B modal={['project', 'new']} icon="Plus">
            Создать проект
          </B>
          <B to="team//projects">Найти команду</B>
        </Empty>
      ) : !staff() && !D.support.length && ps.length === 1 ? (
        <>
          <Heading text={ps[0].name} />
          <div className="panel">
            <Services p={ps[0]} />
          </div>
        </>
      ) : (
        <>
          <Tabs
            items={{
              all: 'Все',
              ...(staff() ? { todo: 'Ждут ответа ОСП' } : {}),
              open: 'Открытые',
              resolved: 'Завершённые',
            }}
          />
          <div className="filters">
            <Search placeholder="Проект, участник или вопрос" />
            <Filter
              name="kind"
              label="Все направления"
              items={Object.entries(services).map(([k, v]) => [k, v.name])}
            />
          </div>
          <TicketList items={queue} empty="По этим условиям обращений нет." />
        </>
      )}
    </>
  );
}

function TicketDetail({ r }) {
  const { staff, proj, person, send, inbox, markRead } = useApp();
  const unread = inbox().find((n) => n.link === 'support' && n.target === r?.id && !n.read);
  useEffect(() => {
    if (unread) markRead(unread.id);
  }, [unread?.id]);
  const back = (
    <Link to="support" icon="ArrowLeft">
      Все запросы
    </Link>
  );
  if (!r)
    return (
      <>
        {back}
        <Empty>Запрос недоступен.</Empty>
      </>
    );
  const p = proj(r.pid),
    s = services[r.kind],
    act = (k) => ['support', k, r.id];
  return (
    <>
      {back}
      <Title text={s.name}>
        <Chip color>{ticketStates[r.state]}</Chip>
      </Title>
      <div className="helpDetail">
        <section className="panel">
          <Heading text="Обращение">
            <Link to={'passport/' + p.id} icon="FileText">
              Паспорт
            </Link>
          </Heading>
          <KV
            items={{
              Команда: p.name + ' · ' + p.stage,
              Автор: person(r.user).name,
              Тема: r.topic,
              Сумма: r.amount && Number(r.amount).toLocaleString('ru-RU') + ' ₽',
              Презентация: r.deck,
              Партнёр: r.partner,
              'Критерий успеха': r.criterion,
              [s.question]: r.question,
              Знакомство:
                r.kind !== 'consult'
                  ? r.share
                    ? 'Автор разрешил передать описание и имя'
                    : 'Без передачи данных третьим лицам'
                  : '',
            }}
          />
        </section>
        <section className="panel">
          <Heading text="Переписка с ОСП" />
          {r.history.map((h, i) => (
            <div className="helpEntry" key={i}>
              <small>
                {h.by === 4 ? 'ОСП' : person(h.by).name} · {fdate(h.day, true)}
              </small>
              <b>{h.label}</b>
              <p>{h.body}</p>
            </div>
          ))}
          {isOpen(r) && (
            <div className="actions">
              {staff() ? (
                r.state === 'new' ? (
                  <B
                    c="btn primary"
                    onClick={() => send('tickets/' + r.id + '/work', {}, 'ОСП взял запрос в работу')}
                  >
                    Взять в работу
                  </B>
                ) : r.state === 'work' ? (
                  <>
                    <B c="btn primary" icon="Send" modal={act('reply')}>
                      Ответить команде
                    </B>
                    <B modal={act('ask')}>Задать вопрос</B>
                  </>
                ) : (
                  <B modal={act('reply')}>Дополнить ответ</B>
                )
              ) : (
                <>
                  {r.state === 'reply' && (
                    <B c="btn primary" icon="Check" modal={act('finish')}>
                      {s.result}
                    </B>
                  )}
                  <B c={r.state === 'ask' ? 'btn primary' : 'btn'} icon="Send" modal={act('note')}>
                    {r.state === 'ask' ? 'Ответить ОСП' : 'Дополнить запрос'}
                  </B>
                  <Link modal={act('close')}>Закрыть запрос</Link>
                </>
              )}
            </div>
          )}
        </section>
      </div>
    </>
  );
}

export function SupportDialog({ x: mode, y: id, z: kind }) {
  const { D, proj, own, projectNeeds, go, toast } = useApp();
  const after = (r) => {
    go('support/' + r.id);
    toast(r.label);
  };
  if (mode === 'new') {
    const p = proj(id) || (own().length === 1 ? own()[0] : null);
    return p ? (
      <Dialog title="Запросить поддержку ОСП">
        <h3>{p.name}</h3>
        <Services p={p} />
      </Dialog>
    ) : (
      <Dialog title="Выберите проект">
        {own().map((q) => (
          <B key={q.id} modal={['support', 'new', q.id]}>
            {q.name}
          </B>
        ))}
      </Dialog>
    );
  }
  if (mode === 'form') {
    const p = proj(id),
      s = services[kind];
    return (
      <Dialog title={s.name}>
        <Form
          path={'projects/' + p.id + '/tickets'}
          after={after}
          transform={(d) => ({ ...d, kind })}
          submit="Отправить запрос"
        >
          <KV
            items={{
              Проект: p.name,
              'Из паспорта': [p.topic, p.stage, p.tech].filter(Boolean).join(' · '),
            }}
          />
          {kind === 'consult' ? (
            select(
              'topic',
              'Тема консультации',
              [
                'Продуктовая аналитика',
                'Интервью и тесты',
                'Продажи',
                'Инвестиции',
                'Компьютерное зрение',
                'Разработка',
                'Дизайн',
                'Сбор команды',
                'Другое',
              ],
              projectNeeds(p)[0],
            )
          ) : kind === 'investor' ? (
            <>
              {field('amount', 'Сколько планируете привлечь, ₽', '', 'number', {
                required: true,
                min: 1,
                max: 1000000000000,
              })}
              {field('deck', 'Ссылка на презентацию, если есть', p.presentation)}
            </>
          ) : (
            <>
              {field('partner', 'Какая площадка или компания нужна?', p.market || p.audience, 'text', {
                required: true,
              })}
              {field('criterion', 'Как вы оцените успех пилота?', '', 'text', {
                required: true,
                placeholder: 'Например, выявлено 95% дефектов за месяц',
              })}
            </>
          )}
          {field('question', s.question, '', 'area', { required: true, maxLength: 2000 })}
          {kind !== 'consult' &&
            tick('share', 'Разрешаю ОСП передать описание проекта и моё имя для знакомства')}
          <Info>ОСП увидит запрос и паспорт. Ответ придёт в раздел «Поддержка ОСП».</Info>
        </Form>
      </Dialog>
    );
  }
  const r = D.support.find((r) => r.id === id),
    expert = r.kind === 'consult';
  const [title, label, submit] = {
    ask: ['Уточнить детали', 'Что нужно уточнить?', 'Отправить вопрос'],
    reply: [
      'Ответ команде',
      expert
        ? 'Что предлагаете и как договориться о встрече?'
        : r.kind === 'investor'
          ? 'Какой инвестор подходит и как с ним связаться?'
          : 'Где можно провести пилот и с чего начать?',
      'Отправить ответ',
    ],
    note: ['Сообщение для ОСП', 'Уточнение по запросу', 'Отправить'],
    finish: [
      services[r.kind].result + '?',
      'Итог или следующий шаг, если есть',
      'Подтвердить результат',
    ],
    close: ['Закрыть без результата?', 'Причина, если хотите поделиться', 'Закрыть запрос'],
  }[mode];
  return (
    <Dialog title={title}>
      <Form path={'tickets/' + id + '/' + mode} submit={submit} after={after}>
        {mode === 'reply' &&
          (expert ? (
            select(
              'expert',
              'Предложить эксперта',
              [['', 'Без рекомендации'], ...D.experts],
              D.experts[/зрение|Разработка/.test(r.topic) ? 1 : /Продажи/.test(r.topic) ? 2 : 0],
            )
          ) : (
            <Info>
              {r.share
                ? 'Автор согласен на знакомство. Согласуйте с командой следующий шаг.'
                : 'Передача данных не разрешена. Предложите команде контакт или способ обратиться самостоятельно.'}
            </Info>
          ))}
        {field('body', label, '', 'area', { required: !['finish', 'close'].includes(mode) })}
      </Form>
    </Dialog>
  );
}
