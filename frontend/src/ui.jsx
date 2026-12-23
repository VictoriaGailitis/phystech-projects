import { createContext, useContext, useLayoutEffect, useRef, createElement } from 'react';
import { icons } from './icons';
import { split } from './constants';
export const Context = createContext(null);
export const useApp = () => useContext(Context);

export function Icon({ name, size = 20 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {(icons[name] || icons.CircleHelp).map(([tag, attr], i) =>
        createElement(tag, { ...attr, key: i }),
      )}
    </svg>
  );
}
export function B({ children, icon, c = 'btn', to, modal, onClick, title }) {
  const { go, open, busy } = useApp();
  return (
    <button
      type="button"
      disabled={busy}
      className={c}
      title={title}
      aria-label={title}
      onClick={onClick || (() => (to ? go(to) : open(...modal)))}
    >
      {icon && <Icon name={icon} size={c.includes('mini') ? 16 : 19} />}
      {children}
    </button>
  );
}
export const Link = (props) => <B c="link" {...props} />;
export const IB = (props) => <B c="icon" {...props} />;
export const Title = ({ text, children }) => (
  <div className="pagetitle">
    <h1>{text}</h1>
    <div className="actions">{children}</div>
  </div>
);
export const Heading = ({ text, children }) => (
  <div className="heading">
    <h2>{text}</h2>
    {children}
  </div>
);
export const Empty = ({ children }) => <div className="empty">{children}</div>;
export const Chip = ({ children, color }) => (
  <span className={color ? 'chip color' : 'chip'}>{children}</span>
);
export const Chips = ({ items }) => (
  <div className="chips">
    {items.map((x, i) => (
      <Chip key={i}>{x}</Chip>
    ))}
  </div>
);
export const Info = ({ children }) => (
  <p className="info">
    <Icon name="Info" size={18} />
    <span>{children}</span>
  </p>
);
export const KV = ({ items }) => (
  <dl>
    {Object.entries(items)
      .filter(([, v]) => v)
      .map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
  </dl>
);
export function Avatar({ id, size = 46 }) {
  let u = useApp().person(id);
  return (
    <img
      className="avatar"
      width={size}
      height={size}
      src={'/assets/p' + u.photo + '.jpg'}
      alt={u.name}
    />
  );
}
export const Faces = ({ ids, size }) => (
  <div className="faces">
    {ids.slice(0, 5).map((id) => (
      <Avatar key={id} id={id} size={size} />
    ))}
  </div>
);
export function Tabs({ items, initial = 'all' }) {
  const { page, detail, tab } = useApp();
  return (
    <div className="tabs">
      {Object.entries(items).map(([key, l]) => (
        <B key={key} c={(tab || initial) === key ? 'on' : ''} to={page + '/' + detail + '/' + key}>
          {l}
        </B>
      ))}
    </div>
  );
}
export function Search({ placeholder }) {
  const { filters, filter } = useApp();
  return (
    <div className="search">
      <Icon name="Search" size={18} />
      <input
        aria-label="Поиск"
        placeholder={placeholder}
        value={filters.q || ''}
        onChange={(e) => filter('q', e.target.value)}
      />
    </div>
  );
}
function options(items) {
  return items.map((a) => {
    let [k, l] = Array.isArray(a) ? a : [a, a];
    return (
      <option value={k} key={k}>
        {l}
      </option>
    );
  });
}
export function Filter({ name, label, items }) {
  const { filters, filter } = useApp();
  return (
    <select
      aria-label={label}
      value={filters[name] || ''}
      onChange={(e) => filter(name, e.target.value)}
    >
      {options([['', label], ...items])}
    </select>
  );
}
export function Star({ type, id }) {
  const { starred, send, uid } = useApp(),
    on = starred(type, id);
  return (
    <IB
      c={on ? 'icon purple' : 'icon'}
      title={on ? 'Убрать из сохранённых' : 'Сохранить'}
      icon={on ? 'BookmarkCheck' : 'Bookmark'}
      onClick={() =>
        send(
          'bookmarks/star',
          { key: [uid(), type, id].join('/') },
          on ? 'Удалено из сохранённых' : 'Сохранено',
          () => {},
        )
      }
    />
  );
}
export function Dismiss({ type, id }) {
  const { send, hideKey } = useApp();
  return (
    <IB
      title="Скрыть рекомендацию"
      icon="X"
      onClick={() =>
        send(
          'bookmarks/dismiss',
          { key: hideKey(type, id) },
          'Подсказка скрыта. Вернуть её можно в настройках рекомендаций.',
        )
      }
    />
  );
}
export function Dialog({ title, wide, children }) {
  const ref = useRef(null),
    { close, back, stack, notice } = useApp();
  useLayoutEffect(() => {
    const el = ref.current;
    el.showModal();
    el.querySelector('input:not([type=checkbox]):not([type=file])')?.focus({ preventScroll: true });
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={wide ? 'wide' : ''}
      aria-labelledby="modalTitle"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) {
          let r = ref.current.getBoundingClientRect();
          if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
            close();
        }
      }}
    >
      <div className="modalhead">
        {stack.length > 1 && <IB icon="ArrowLeft" title="Назад" onClick={back} />}
        <h2 id="modalTitle">{title}</h2>
        <IB icon="X" title="Закрыть" onClick={close} />
      </div>
      <div className="inside">{children}</div>
      {notice && (
        <div className="toast show" role="status">
          {notice}
        </div>
      )}
    </dialog>
  );
}
export function field(name, label, value = '', type = 'text', props = {}) {
  const attrs = { name, defaultValue: value ?? '', ...props };
  return (
    <label className="field" key={name}>
      <span>{label}</span>
      {type === 'area' ? <textarea rows="3" {...attrs} /> : <input type={type} {...attrs} />}
    </label>
  );
}
export function select(name, label, items, value, required = false) {
  return (
    <label className="field">
      <span>{label}</span>
      <select name={name} defaultValue={value} required={required}>
        {options(items)}
      </select>
    </label>
  );
}
export function tick(name, label, checked = false, value = null, c = 'check') {
  return (
    <label className={c} key={value ?? name}>
      <input
        type="checkbox"
        name={name}
        value={value ?? 'yes'}
        defaultChecked={checked}
        data-flag={value === null ? '1' : undefined}
      />
      <span>{label}</span>
    </label>
  );
}
export function checks(name, label, items, values = []) {
  return (
    <fieldset>
      <legend>{label}</legend>
      <div className="choices">{items.map((v) => tick(name, v, values.includes(v), v, 'choice'))}</div>
    </fieldset>
  );
}
export function Form({
  path,
  children,
  submit = 'Сохранить',
  extra,
  message,
  after,
  transform,
  onSubmit,
}) {
  const { busy, send, toast } = useApp();
  async function save(e) {
    e.preventDefault();
    const form = e.currentTarget,
      f = new FormData(form),
      data = Object.fromEntries(f);
    for (const i of form.querySelectorAll('[required]'))
      if (!i.value.trim()) {
        i.focus();
        return toast('Заполните обязательные поля');
      }
    for (const i of form.querySelectorAll('[data-flag]')) data[i.name] = i.checked;
    for (const name of ['interests', 'goals', 'needs', 'tags', 'targets', 'users']) {
      if (form.elements.namedItem(name)) data[name] = f.getAll(name);
    }
    if (path === 'profile') {
      data.skills = split(data.skills);
      data.course = data.course || null;
    }
    if (data.assign === '') data.assign = null;
    if (onSubmit) return onSubmit(data);
    await send(path, transform ? transform(data) : data, message, after);
  }
  return (
    <form onSubmit={save}>
      {children}
      <div className="formbar">
        {extra}
        <button type="submit" className="btn primary" disabled={busy}>
          {submit}
        </button>
      </div>
    </form>
  );
}
