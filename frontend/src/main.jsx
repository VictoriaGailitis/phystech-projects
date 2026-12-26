import { createRoot } from 'react-dom/client';
import { useEffect, useRef, useState } from 'react';
import { Context, useApp, Icon, Avatar, IB, B, Link, Empty } from './ui';
import { roles, menus } from './constants';
import { model } from './model';
import { Home, Alerts, AccountDialog, Saved } from './account';
import { Team, TeamDialog } from './team';
import { Passport, ProjectDialog } from './passport';
import { Tests, TestDialog } from './studies';
import { Support, SupportDialog } from './support';
import { Events, Calendar, EventDialog } from './events';
import { Office, Base, Jobs, Metrics, MetricDialog } from './office';
import './style.css';

const initial = { role: 'founder', person: 6, project: 1 };
function identity() {
  try {
    return { ...initial, ...JSON.parse(sessionStorage.getItem('demo')) };
  } catch {
    return initial;
  }
}
async function request(actor, path, body) {
  const res = await fetch('/api/' + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'X-Actor': String(actor), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const detail = (await res.json().catch(() => ({}))).detail;
    throw Error(
      typeof detail === 'string'
        ? detail
        : res.status === 422
          ? 'Проверьте поля формы.'
          : 'Не удалось выполнить запрос. Повторите попытку.',
    );
  }
  return res.json();
}
function App() {
  const [actor, setActor] = useState(identity),
    [snapshot, setSnapshot] = useState(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const [hash, setHash] = useState(location.hash),
    [filters, setFilters] = useState({}),
    [stack, setStack] = useState([]),
    [notice, setNotice] = useState('');
  const sequence = useRef(0),
    timer = useRef(),
    locked = useRef(false);
  const id = actor.role === 'office' ? 4 : actor.role === 'founder' ? 0 : actor.person;
  const [page = 'home', param = '', tab = ''] = (hash.slice(1) || 'home').split('/'),
    detail = Number(param) || '';
  const close = () => setStack([]),
    open = (...item) => setStack((old) => [...old, item]),
    replace = (...item) => setStack([item]);
  function toast(msg) {
    clearTimeout(timer.current);
    setNotice(msg);
    timer.current = setTimeout(() => setNotice(''), 3300);
  }
  function route() {
    close();
    document.body.classList.remove('menuOpen');
    setHash(location.hash);
    setFilters({});
    window.scrollTo(0, 0);
  }
  function go(to) {
    if (location.hash === '#' + to) route();
    else location.hash = to;
  }
  function change(config, to = 'home') {
    const next = { ...actor, ...config };
    try {
      sessionStorage.setItem('demo', JSON.stringify(next));
    } catch {}
    if (next.role !== actor.role || next.person !== actor.person) setSnapshot(null);
    setActor(next);
    close();
    go(to);
  }
  async function refresh() {
    const n = ++sequence.current;
    try {
      const data = await request(id, 'dashboard');
      if (sequence.current === n) {
        setSnapshot(data);
        setError('');
      }
    } catch (e) {
      if (n === sequence.current) setError('Нет связи с сервером. Проверьте запуск API и PostgreSQL.');
      throw e;
    }
  }
  async function markRead(nid) {
    const current = sequence.current;
    try {
      await request(id, 'notifications/' + nid, {});
      if (current === sequence.current)
        setSnapshot(
          (old) =>
            old && {
              ...old,
              notifications: old.notifications.map((n) => (n.id === nid ? { ...n, read: true } : n)),
            },
        );
    } catch {
      toast('Не удалось отметить уведомление прочитанным');
    }
  }
  async function send(path, body = {}, msg = '', after = close) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    try {
      const result = await request(id, path, body);
      await refresh();
      after(result);
      if (msg) toast(msg);
    } catch (e) {
      toast(e.message);
      refresh().catch(() => {});
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    const reload = () => refresh().catch(() => {});
    function keys(e) {
      if (
        e.key === '/' &&
        !document.querySelector('dialog[open]') &&
        !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)
      ) {
        e.preventDefault();
        open('search');
      }
      if (e.key === 'Escape') document.body.classList.remove('menuOpen');
    }
    function focus() {
      if (!document.querySelector('dialog[open]') && !locked.current) reload();
    }
    reload();
    window.addEventListener('focus', focus);
    window.addEventListener('hashchange', route);
    window.addEventListener('keydown', keys);
    return () => {
      sequence.current++;
      window.removeEventListener('focus', focus);
      window.removeEventListener('hashchange', route);
      window.removeEventListener('keydown', keys);
    };
  }, [id]);
  if (!snapshot)
    return (
      <main>
        {error ? (
          <Empty>
            {error}{' '}
            <button className="btn" onClick={() => location.reload()}>
              Повторить
            </button>
          </Empty>
        ) : (
          'Загружаем проекты…'
        )}
      </main>
    );
  const D = { ...snapshot, ...actor },
    logic = model(D, filters, tab);
  const ctx = {
    ...logic,
    D,
    page,
    detail,
    tab,
    filters,
    filter: (k, v) => setFilters((old) => (k ? { ...old, [k]: v } : {})),
    stack,
    open,
    replace,
    close,
    back: () => setStack((old) => old.slice(0, -1)),
    go,
    change,
    send,
    markRead,
    toast,
    notice,
    busy,
  };
  const office = logic.staff();
  const pages = {
    home: office ? Office : Home,
    support: Support,
    passport: Passport,
    team: Team,
    tests: Tests,
    events: Events,
    calendar: Calendar,
    alerts: Alerts,
    saved: Saved,
    ...(office ? { base: Base, metrics: Metrics, jobs: Jobs } : {}),
  };
  const Page = Object.hasOwn(pages, page) ? pages[page] : null;
  const [name, x, y, z] = stack.at(-1) || [];
  const Modal =
    {
      project: ProjectDialog,
      team: TeamDialog,
      test: TestDialog,
      support: SupportDialog,
      event: EventDialog,
      metric: MetricDialog,
    }[name] || AccountDialog;
  return (
    <Context.Provider value={ctx}>
      <Shell />
      {error && <div className="toast show">{error}</div>}
      <main key={page}>
        {Page ? (
          <Page />
        ) : (
          <Empty>
            Этот раздел доступен в другом кабинете. <Link to="home">На главную</Link>
          </Empty>
        )}
      </main>
      {name ? (
        <Modal key={stack.length + name + String(x)} name={name} x={x} y={y} z={z} />
      ) : (
        notice && (
          <div className="toast show" role="status">
            {notice}
          </div>
        )
      )}
    </Context.Provider>
  );
}
function Shell() {
  const { staff, role, uid, page, pending, go } = useApp();
  const menu = menus[staff() ? 'office' : 'user'],
    toggle = () => document.body.classList.toggle('menuOpen');
  return (
    <>
      <header>
        <div className="brandarea">
          <IB icon="Menu" c="icon burger" title="Разделы" onClick={toggle} />
          <a className="brand" href="#home">
            <img src="/assets/mark.png" alt="" />
            Физтех.Проекты
          </a>
        </div>
        <B c="glob" modal={['search']} title="Поиск по платформе" icon="Search">
          <span>Поиск по платформе</span>
          <kbd>/</kbd>
        </B>
        <div className="topright">
          <B c="who" modal={['switch']} title="Переключить роль">
            <Icon name="ArrowLeftRight" size={16} />
            <span>{roles[role()]}</span>
            <Icon name="ChevronDown" size={16} />
          </B>
          <B c="bell icon" title="Уведомления" to="alerts">
            <Icon name="Bell" size={22} />
            {pending() > 0 && <b />}
          </B>
          <B c="profileIcon" modal={['profile']} title="Мой профиль">
            <Avatar id={uid()} size={36} />
          </B>
        </div>
      </header>
      <div className="veil" onClick={toggle} />
      <aside>
        <nav>
          {menu.map(([key, i, l], idx) => (
            <NavItem
              key={key}
              id={key}
              icon={i}
              label={l}
              divider={idx === (staff() ? 7 : 5)}
              active={(page === 'passport' && staff() ? 'base' : page) === key}
              count={key === 'alerts' ? pending() : 0}
              go={go}
            />
          ))}
        </nav>
        <div className="lower">
          <B c="sidebtn" modal={['help']} icon="CircleHelp">
            Как пользоваться
          </B>
          <B c="sidebtn" modal={['profile']} icon="Settings">
            Мой профиль
          </B>
          <hr />
          <div className="footlogo">
            <img src="/assets/mipt-white.png" alt="МФТИ" />
            <span>
              Офис студенческого
              <br />
              предпринимательства
            </span>
          </div>
          <B c="demolink" modal={['switch']} icon="Play">
            Деморежим
          </B>
        </div>
      </aside>
    </>
  );
}
function NavItem({ id, icon, label, divider, active, count, go }) {
  return (
    <>
      {divider && <hr />}
      <a
        href={'#' + id}
        className={active ? 'active' : ''}
        onClick={(e) => {
          e.preventDefault();
          go(id);
        }}
      >
        <Icon name={icon} />
        {label}
        {count > 0 && <b>{count}</b>}
      </a>
    </>
  );
}
createRoot(document.getElementById('app')).render(<App />);
