export const needs = [
  'Компьютерное зрение',
  'Интервью и тесты',
  'Разработка',
  'Дизайн',
  'Продажи',
  'Инвестиции',
  'Продуктовая аналитика',
  'Сбор команды',
  'Пилотный проект',
  'Консультация',
];
export const stages = ['Идея', 'Прототип', 'Тестирование MVP', 'Первые продажи', 'Масштабирование'];
export const sectors = ['Промышленность', 'Образование', 'Медицина', 'ИТ', 'Энергетика'];
export const studyRoles = [
  'Студент',
  'Инженер',
  'Руководитель проекта',
  'Разработчик',
  'Основатель',
  'Дизайнер',
  'Аналитик',
];
export const daysFrom = (n) => {
  let d = new Date();
  d.setDate(d.getDate() + Number(n));
  return localDay(d);
};
export const localDay = (d) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
export const participationTypes = {
  paid: 'С оплатой',
  equity: 'Доля без оплаты',
  both: 'Оплата и доля',
  volunteer: 'Без оплаты и доли · за опыт',
};
export const projectDefaults = () => ({
  id: 0,
  name: '',
  founder: '',
  uni: 'МФТИ',
  country: 'Россия',
  link: '',
  folder: '',
  contact: '',
  topic: 'ИТ',
  tech: '',
  stage: 'Идея',
  description: '',
  value: '',
  problem: '',
  audience: '',
  competition: '',
  market: '',
  model: '',
  criteria: '',
  exclusions: '',
  interview: '',
  presentation: '',
  team: [],
  staff: '',
  program: 'Вне программы',
  cohort: 'Без потока',
  needs: [],
  updated: daysFrom(0),
  last: daysFrom(0),
  alumni: false,
  active: true,
  visible: false,
  mentor: 'Ирина Соколова',
  logs: [],
  vacancies: [],
  results: '',
  sale: false,
});
export const services = {
  consult: {
    name: 'Консультация',
    icon: 'UserRound',
    hint: 'Разобрать конкретный вопрос с экспертом',
    question: 'Какой вопрос вы хотите обсудить?',
    result: 'Консультация состоялась',
    tag: 'Консультация',
  },
  investor: {
    name: 'Поиск инвесторов',
    icon: 'ChartColumn',
    hint: 'Подобрать инвесторов под стадию проекта и сумму',
    question: 'На что нужны инвестиции?',
    result: 'Состоялась встреча с инвестором',
    tag: 'Инвестиции',
  },
  pilot: {
    name: 'Поиск партнёров для пилота',
    icon: 'Handshake',
    hint: 'Найти площадку для проверки продукта',
    question: 'Что вы хотите проверить у партнёра?',
    result: 'Пилот начался',
    tag: 'Пилотный проект',
  },
};
export const ticketStates = {
  new: 'Новый',
  work: 'В работе',
  ask: 'Нужны уточнения',
  reply: 'ОСП ответил',
  done: 'Есть результат',
  closed: 'Закрыт',
};
export const isOpen = (r) => !['done', 'closed'].includes(r.state);
export const roles = { founder: 'Основатель', member: 'Участник', office: 'Сотрудник ОСП' };
export const menus = {
  user: [
    ['home', 'House', 'Главная'],
    ['passport', 'FolderKanban', 'Мои проекты'],
    ['team', 'Users', 'Люди и команды'],
    ['tests', 'FlaskConical', 'Тестирования'],
    ['support', 'Handshake', 'Поддержка ОСП'],
    ['events', 'Compass', 'Программы'],
    ['calendar', 'CalendarDays', 'Календарь'],
    ['saved', 'Bookmark', 'Сохранённое'],
    ['alerts', 'Bell', 'Уведомления'],
  ],
  office: [
    ['home', 'LayoutDashboard', 'Рабочий стол'],
    ['base', 'FolderKanban', 'База проектов'],
    ['support', 'ClipboardList', 'Запросы команд'],
    ['team', 'Users', 'Участники'],
    ['jobs', 'Handshake', 'Знакомства'],
    ['tests', 'FlaskConical', 'Тестирования'],
    ['events', 'CalendarDays', 'Программы'],
    ['metrics', 'ChartNoAxesCombined', 'Аналитика'],
  ],
};
export const norm = (v) =>
  String(v || '')
    .trim()
    .toLowerCase()
    .replace(/ё/g, 'е');
export const split = (v) =>
  String(v || '')
    .split(/[,;\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
export const uniq = (v) => Array.from(new Set(v.filter(Boolean)));
export const fdate = (d, year = false) =>
  d
    ? new Date(d + 'T12:00:00').toLocaleDateString('ru-RU', {
        day: 'numeric',
        month: 'long',
        ...(year ? { year: 'numeric' } : {}),
      })
    : 'Дата не указана';

export const age = (d) => Math.round((Date.parse(daysFrom(0)) - Date.parse(d)) / 86400000);
export const plural = (n, w) =>
  n % 100 >= 11 && n % 100 <= 14 ? w[2] : w[n % 10 === 1 ? 0 : n % 10 >= 2 && n % 10 <= 4 ? 1 : 2];
export function hasTerms(v) {
  return !!v && Object.hasOwn(participationTypes, v.participation);
}
export function termsLabel(v) {
  return hasTerms(v)
    ? [participationTypes[v.participation], v.termsNote].filter(Boolean).join(' · ')
    : 'Условия не указаны';
}
export const sampleData = {
  name: 'Модуль',
  founder: 'Алексей Захаров',
  uni: 'МФТИ',
  program: 'Физтех.Идея+',
  cohort: 'Осень 2026',
  topic: 'ИТ',
  tech: 'Python, ML',
  stage: 'Прототип',
  description: 'Собираем решения из переписки с подрядчиками в журнал проекта.',
  problem: 'Договорённости теряются между чатами и почтой.',
  staff: 'Руководитель продукта — интервью и проверка спроса. Разработчик — сборка прототипа.',
  audience: 'Руководитель проекта в ИТ',
  criteria: 'Координирует два и более проекта',
  exclusions: 'Не работают с подрядчиками',
  model: 'Подписка на команду',
  needs: ['Интервью и тесты', 'Разработка'],
};
