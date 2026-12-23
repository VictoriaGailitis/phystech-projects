import { services, isOpen, age, daysFrom, norm, split, uniq, fdate, stages, needs } from './constants';
export function model(D, filters, tab) {
  const role = () => D.role,
    staff = () => role() === 'office',
    founder = () => role() === 'founder',
    uid = () => (staff() ? 4 : founder() ? 0 : D.person);
  const person = (id) => D.people.find((x) => x.id === +id),
    me = () => person(uid()),
    proj = (id) => D.projects.find((x) => x.id === +id),
    P = () => own().find((p) => p.id === D.project) || own()[0] || D.projects[0],
    ev = (id) => D.events.find((x) => x.id === +id),
    test = (id) => D.tests.find((x) => x.id === +id);
  const own = () => D.projects.filter((x) => x.team.includes(uid())),
    can = (p) => staff() || p.team.includes(uid()),
    publicProject = (p) => (p.visible && p.active) || can(p);
  const openEvents = () =>
    D.events
      .filter((e) => age(e.day) <= 0)
      .sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time));
  const enrolled = (e) => D.regs.some((r) => r.event === e.id && r.user === uid());
  const inbox = () => D.notifications,
    pending = () => inbox().filter((x) => !x.read).length;
  const hideKey = (type, id) => [uid(), founder() ? P().id : '', type, id].join('/');
  const starred = (type, id) => D.stars.includes(uid() + '/' + type + '/' + id);
  const matchQ = (...v) => !filters.q || norm(v.join(' ')).includes(norm(filters.q));
  const tickets = (p) => D.support.filter((r) => r.pid === p.id);
  const allowed = (r) => r && proj(r.pid) && can(proj(r.pid));
  const relevantTickets = () => D.support.filter(allowed);
  const currentTest = (t) => !t.full && !t.closed && age(t.until) <= 0 && t.agreed.length < t.count;
  const serviceTags = (p) => p.supportTopics || [];
  const projectNeeds = (p) => p.topics || [];
  const graduateStats = (ls) => {
    const grads = ls.filter((p) => p.alumni);
    const asked = grads.filter((p) => tickets(p).some((r) => r.graduate));
    const helped = asked.filter((p) => tickets(p).some((r) => r.graduate && r.state === 'done'));
    if (!grads.length) return 'В выборке нет выпускников.';
    return (
      'После выпуска обратились в ОСП ' +
      asked.length +
      ' из ' +
      grads.length +
      ' команд.' +
      (asked.length
        ? ' Подтвердили результат ' + helped.length + ' из ' + asked.length + ' обратившихся.'
        : '')
    );
  };

  function suggestedEvents() {
    return openEvents()
      .filter(
        (e) =>
          !D.hidden.includes(hideKey('event', e.id)) &&
          age(e.deadline) <= 0 &&
          !enrolled(e) &&
          relevant(e).length,
      )
      .sort((a, b) => rank(b) - rank(a));
  }
  function eventTopic(e) {
    return (
      (founder() && serviceTags(P()).find((t) => e.tags.includes(t))) ||
      e.tags.find((t) => interest().includes(t)) ||
      e.type
    );
  }
  function digestItems() {
    const prefs = me().prefs,
      project = own().find((p) => p.name === prefs.project);
    return inbox()
      .filter((n) => {
        if (
          (n.link === 'event' && !prefs.events) ||
          (n.link === 'jobs' && !prefs.matches) ||
          (n.link === 'tests' && !prefs.tests)
        )
          return false;
        if (n.link === 'support') {
          const r = D.support.find((r) => r.id === n.target);
          return !n.read && allowed(r) && (!project || r.pid === project.id);
        }
        return !project || !n.pid || n.pid === project.id;
      })
      .slice(0, 3);
  }
  function hasActivity(p, n) {
    return (
      p.alumni &&
      p.exit &&
      age(p.exit) >= n &&
      (p.activities || []).some((day) => {
        const offset = age(p.exit) - age(day);
        return offset > n - 30 && offset <= n;
      })
    );
  }
  const outcomes = (ls) =>
    Object.keys(services).map((k) => (p) => tickets(p).some((r) => r.kind === k && r.state === 'done'));

  const vacancy = (id) => D.projects.flatMap((p) => p.vacancies).find((v) => v.id === +id);
  const vOwner = (id) => D.projects.find((p) => p.vacancies.some((v) => v.id === +id));
  const currentVac = (p) => p?.vacancies.find((v) => v.open);
  const interest = () =>
    uniq([
      ...(founder() ? projectNeeds(P()) : own().flatMap(serviceTags)),
      ...me().skills,
      ...me().interests,
      ...me().goals.map(
        (q) =>
          ({
            'Найти команду': 'Сбор команды',
            'Найти специалиста': 'Сбор команды',
            'Проверить продукт': 'Интервью и тесты',
            'Найти эксперта': 'Консультация',
            'Участвовать в тестах': 'Интервью и тесты',
          })[q] || q,
      ),
    ]);
  const relevant = (e) => e.tags.filter((t) => interest().includes(t));
  const rank = (e) =>
    relevant(e).length +
    (founder() && serviceTags(P()).some((t) => e.tags.includes(t)) ? 14 : 0) +
    Number(!!e.created) * 4 +
    (e.tags.includes(projectNeeds(P())[0]) && founder() ? 6 : 0) +
    (founder() ? e.tags.filter((t) => projectNeeds(P()).includes(t)).length * 2 : 0) +
    (founder() && P().stage === 'Тестирование MVP' && e.type === 'Питч' ? 3 : 0);
  const score = (u, v) =>
    v ? u.skills.filter((t) => [v.area, ...split(v.skills)].map(norm).includes(norm(t))).length : 0;
  function candidates(v, p = P()) {
    return D.people
      .filter(
        (u) =>
          u.open &&
          u.hours > 0 &&
          !p.team.includes(u.id) &&
          (!v ||
            (score(u, v) > 0 && u.hours >= v.hours && (v.format === 'Любой' || v.format === u.format))),
      )
      .sort((a, b) => score(b, v) - score(a, v));
  }
  const listVac = () =>
    D.projects
      .filter(publicProject)
      .flatMap((p) => p.vacancies.filter((v) => v.open).map((v) => ({ p, v })));
  const myJobs = () => D.jobs.filter((j) => staff() || j.user === uid() || can(proj(j.pid)));
  function explain(e) {
    if (founder()) {
      const r = tickets(P()).find(
        (r) => isOpen(r) && e.tags.some((t) => [services[r.kind].tag, r.topic].includes(t)),
      );
      if (r)
        return (
          'У команды «' +
          P().name +
          '» открыт запрос «' +
          services[r.kind].name +
          '». В программе есть подходящая тема — ' +
          e.tags.filter((t) => [services[r.kind].tag, r.topic].includes(t)).join(', ') +
          '.'
        );
    }
    if (founder() && relevant(e).some((t) => projectNeeds(P()).includes(t)))
      return (
        'В паспорте «' +
        P().name +
        '» отмечена задача «' +
        relevant(e).find((t) => projectNeeds(P()).includes(t)) +
        '».' +
        (e.id === 1 && currentVac(P())?.area === needs[0]
          ? ' Вы ищете специалиста по работе с изображениями. На встрече можно обсудить модель с экспертами Yandex Cloud.'
          : ' Эта тема входит в программу встречи.')
      );
    return relevant(e).length
      ? 'Совпадение с вашими интересами или задачами проекта — ' +
          relevant(e).join(', ') +
          '. Организатор указал эти темы в программе.'
      : 'Событие доступно всем участникам платформы.';
  }
  const jobFor = (v, u) => D.jobs.find((j) => j.vac === v.id && j.user === u && j.state !== 'Отказ');
  function stale(p) {
    return p.active && (!p.last || age(p.last) >= 30);
  }
  const working = (p) => p.active && !stale(p);
  const waitingOSP = (r) => ['new', 'work'].includes(r.state);
  function scope() {
    return D.projects.filter(
      (p) =>
        matchQ(p.name, p.uni, p.founder, p.tech, p.program, projectNeeds(p)) &&
        ['uni', 'cohort', 'program', 'stage', 'topic'].every(
          (k) => !filters[k] || p[k] === filters[k],
        ) &&
        (tab !== 'stale' || stale(p)) &&
        (tab !== 'paused' || !p.active) &&
        (tab !== 'active' || working(p)),
    );
  }
  const measures = (ls) => ({
    all: ls.length,
    mvp: ls.filter((p) => stages.indexOf(p.stage) >= 2).length,
    active: ls.filter(working).length,
    sale: ls.filter((p) => p.sale).length,
    stale: ls.filter(stale).length,
  });
  function eventAudience(e) {
    if (!e || age(e.deadline) > 0) return [];
    return D.projects.filter(
      (p) =>
        p.active &&
        p.team.length &&
        projectNeeds(p).some((n) => e.tags.includes(n)) &&
        !D.regs.some((r) => r.event === e.id && r.user === p.team[0]) &&
        !D.invitations.some((i) => i.event === e.id && i.users.includes(p.team[0])),
    );
  }
  function report(ls) {
    let m = measures(ls);
    return (
      'Отчёт по проектам ОСП МФТИ · ' +
      fdate(daysFrom(0), true) +
      '\n\nПотоки — ' +
      uniq(ls.map((p) => p.cohort)).join(', ') +
      '. В выборке ' +
      m.all +
      ' проектов. По последним сведениям в работе ' +
      m.active +
      '. Стадии MVP или продаж достигли ' +
      m.mvp +
      '. Первые продажи подтвердили ' +
      m.sale +
      '.\n\nНет свежих данных у ' +
      m.stale +
      ' команд. На паузе ' +
      ls.filter((p) => !p.active).length +
      '. ' +
      graduateStats(ls) +
      '\n\n' +
      ls
        .map(
          (p) =>
            p.name + ' · ' + p.stage + ' · ' + (p.results || 'действие команды ' + fdate(p.last, true)),
        )
        .join('\n') +
      '\n\nИсточник — демонстрационные паспорта ОСП.'
    );
  }

  return {
    role,
    staff,
    founder,
    uid,
    person,
    me,
    proj,
    P,
    ev,
    test,
    own,
    can,
    publicProject,
    openEvents,
    enrolled,
    inbox,
    pending,
    hideKey,
    starred,
    matchQ,
    tickets,
    allowed,
    relevantTickets,
    currentTest,
    serviceTags,
    projectNeeds,
    graduateStats,
    suggestedEvents,
    eventTopic,
    digestItems,
    hasActivity,
    outcomes,
    vacancy,
    vOwner,
    currentVac,
    interest,
    relevant,
    rank,
    score,
    candidates,
    listVac,
    myJobs,
    explain,
    jobFor,
    stale,
    working,
    waitingOSP,
    scope,
    measures,
    eventAudience,
    report,
  };
}
