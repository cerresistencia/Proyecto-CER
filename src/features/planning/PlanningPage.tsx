import { useState } from 'react';
import type { AppActions } from '../../app/actions';
import { Badge, Empty, Icon, ModuleIcon, PageHeader } from '../../components';
import { moduleById } from '../../data';
import { addDays, canManage, canPlan, formatDate, iso, monthTitle, parseDate, pendingTaskInstances, taskStatus, today } from '../../domain';
import { useVisibleWorkspace } from '../../shared/hooks/useVisibleWorkspace';
import { ModuleSelect, SearchField } from '../../shared/ui/filters';
import { SectionTabs } from '../../shared/ui/SectionTabs';
import { useApp } from '../../store';
import { calendarControls } from './calendarEvents';
import { activeModules, operationalTasks, taskAssignees, taskFormId, workspaceForms } from '../../modules/controlForms';
import { ReportsPage } from '../reports/ReportsPage';

const views = [{ value: 'list', label: 'Pendientes' }, { value: 'calendar', label: 'Calendario' }, { value: 'annual', label: 'Cronograma' }];
const statuses = ['all', 'Vencido', 'Para hoy', 'Próximo', 'Programado'];
const statusLabels: Record<string, string> = { all: 'Todos', Vencido: 'Vencidos', 'Para hoy': 'Hoy', Próximo: 'Próximos', Programado: 'Más adelante', Realizado: 'Realizados' };

export function PlanningPage({ actions, initialView, onViewChange }: { actions: AppActions; initialView?: string; onViewChange: (view: string) => void }) {
  const data = useVisibleWorkspace();
  const { user } = useApp();
  const availableViews = canManage(user) ? views : views.filter(v => v.value !== 'annual');
  const view = availableViews.some(item => item.value === initialView) ? initialView : 'list';
  const [module, setModule] = useState('all');
  const [status, setStatus] = useState('all');
  const [query, setQuery] = useState('');
  const [month, setMonth] = useState(parseDate(today()));
  const [expandedDay, setExpandedDay] = useState('');
  const currentModule = activeModules(data).some(item => item.id === module) ? module : 'all';
  const dailyTasks = operationalTasks(data);
  const baseTasks = dailyTasks.filter(task => (task.active || task.reopenedDates?.length) && (currentModule === 'all' || task.module === currentModule) && task.title.toLowerCase().includes(query.trim().toLowerCase()));
  const effectiveStatus = view === 'list' && status === 'Realizado' ? 'all' : status;
  const drafts = canManage(user) ? dailyTasks.filter(t => t.awaitingAssignment && !t.archivedAt && (currentModule === 'all' || t.module === currentModule) && t.title.toLowerCase().includes(query.trim().toLowerCase())) : [];
  const pendingTasks = pendingTaskInstances(baseTasks);
  const tasks = pendingTasks.filter(task => effectiveStatus === 'all' || taskStatus(task, data.settings.advanceDays) === effectiveStatus).sort((a, b) => a.due.localeCompare(b.due));
  const year = month.getFullYear();
  const start = new Date(year, month.getMonth(), 1);
  const calendarStart = new Date(start);
  calendarStart.setDate(1 - (start.getDay() + 6) % 7);
  const calendarDays = Array.from({ length: 42 }, (_, index) => addDays(iso(calendarStart), index));
  const allCalendarEvents = calendarControls(data, baseTasks, calendarDays[0], calendarDays[41], true, currentModule, query);
  const eventStatus = (event: typeof allCalendarEvents[number]) => event.record ? 'Realizado' : taskStatus({ ...event.task!, due: event.date, active: true }, data.settings.advanceDays);
  const events = allCalendarEvents.filter(event => effectiveStatus === 'all' || eventStatus(event) === effectiveStatus);
  const monthControls = allCalendarEvents.filter(event => parseDate(event.date).getMonth() === month.getMonth());
  const visibleStatuses = view === 'calendar' ? [...statuses, 'Realizado'] : statuses;
  const countStatus = (item: string) => view === 'calendar' ? monthControls.filter(event => item === 'all' || eventStatus(event) === item).length : pendingTasks.filter(task => item === 'all' || taskStatus(task, data.settings.advanceDays) === item).length;
  const monthEvents = events.filter(event => parseDate(event.date).getMonth() === month.getMonth());

  return <>
    <PageHeader title="Planificación" description="Todo lo pendiente y programado, en un solo lugar.">
      {canPlan(user) && <button className="button primary" onClick={() => actions.editTask()}><Icon name="Plus" size={17} />Programar control</button>}
    </PageHeader>
    <SectionTabs label="Vistas de planificación" page="planning" value={view ?? 'list'} items={availableViews} onChange={onViewChange} />
    {view === 'annual' ? <ReportsPage actions={actions} /> : <section className="panel planning-workspace">
      <div className="filter-bar"><SearchField value={query} onChange={setQuery} placeholder="Buscar control…" /><ModuleSelect value={currentModule} onChange={setModule} /></div>
      <div className="queue-filters" aria-label="Estado de los controles">{visibleStatuses.map(item => <button key={item} aria-pressed={effectiveStatus === item} onClick={() => setStatus(item)}>{statusLabels[item]}<span>{countStatus(item)}</span></button>)}</div>
      {view === 'list' && drafts.length > 0 && <section className="detail-section"><h3>Programaciones pendientes de asignación</h3>{drafts.map(t => <div className="scheduled-date-row" key={t.id}><button className="task-title-link" onClick={() => actions.viewTask(t)}>{t.title}</button><button className="button secondary small" onClick={() => actions.editTask(t)}>Editar programación</button></div>)}</section>}
      {view === 'list' ? <div className="planning-task-list">{tasks.length ? tasks.map(task => <article className="planning-task-row" key={`${task.id}-${task.due}`}>
        <ModuleIcon module={task.module} small />
        <div className="planning-task-copy"><button className="task-title-link" onClick={() => actions.viewTask(task)}>{task.title}</button><p>{workspaceForms(data).find(f => f.id === taskFormId(task))?.name ?? 'Control general'} · {task.frequency} · {taskAssignees(task).map(id => data.users.find(u => u.id === id)?.name ?? 'Sin asignar').join(', ')}</p></div>
        <div className="planning-task-date"><strong>{formatDate(task.due)}</strong><Badge>{taskStatus(task, data.settings.advanceDays)}</Badge></div>
        <button className="button secondary small" aria-label={`Realizar ${task.title}`} onClick={() => actions.newRecord(task.module, task)}>Realizar<Icon name="ArrowRight" size={15} /></button>
      </article>) : <Empty title="No hay controles con estos filtros" description="Cambiá el estado, el módulo o la búsqueda." />}</div> : <>
        <div className="calendar-nav unified-calendar-nav"><button className="icon-button" aria-label="Mes anterior" onClick={() => setMonth(new Date(year, month.getMonth() - 1, 1))}><Icon name="ChevronLeft" /></button><strong>{monthTitle(month)}</strong><button className="icon-button" aria-label="Mes siguiente" onClick={() => setMonth(new Date(year, month.getMonth() + 1, 1))}><Icon name="ChevronRight" /></button><button className="button secondary small" onClick={() => setMonth(parseDate(today()))}>Mes actual</button></div>
        <div className="calendar-scroll desktop-calendar"><div className="calendar-grid">{['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map(day => <div className="weekday" key={day}>{day}</div>)}{calendarDays.map(day => {
          const dayEvents = events.filter(event => event.date === day);
          return <div key={day} className={`calendar-day ${parseDate(day).getMonth() !== month.getMonth() ? 'outside' : ''} ${day === today() ? 'today' : ''}`}><span className="day-number">{parseDate(day).getDate()}</span>{dayEvents.slice(0, expandedDay === day ? undefined : 3).map(event => <button title={event.title} aria-label={`${event.title} · ${event.record ? 'realizado' : 'previsto'} · ${day}`} className={`calendar-event ${event.record ? 'completed' : moduleById(event.module, data.modules).color}`} key={event.key} onClick={() => event.record ? actions.viewRecord(event.record) : event.task && actions.viewTask(event.task, { date: day })}>{event.record ? '✓ ' : ''}{event.title}</button>)}{dayEvents.length > 3 && <button className="calendar-more" onClick={() => setExpandedDay(expandedDay === day ? '' : day)}>{expandedDay === day ? 'Ver menos' : `Ver ${dayEvents.length - 3} más`}</button>}</div>;
        })}</div></div>
        <div className="mobile-calendar-agenda">{Array.from(new Set(monthEvents.map(event => event.date))).sort().map(day => <section key={day}><h2>{formatDate(day, { weekday: 'long', day: 'numeric', month: 'short' })}</h2>{monthEvents.filter(event => event.date === day).map(event => <button key={event.key} aria-label={`${event.title} · ${event.record ? 'realizado' : 'previsto'} · ${day}`} onClick={() => event.record ? actions.viewRecord(event.record) : event.task && actions.viewTask(event.task, { date: day })}><ModuleIcon module={event.module} small /><span><strong>{event.title}</strong><small>{moduleById(event.module, data.modules).name} · {event.record ? 'Realizado' : 'Previsto'}</small></span><Icon name="ChevronRight" size={16} /></button>)}</section>)}</div>
        {!monthEvents.length && <Empty icon="CalendarDays" title="Sin controles para este mes" description="Elegí otro mes o cambiá los filtros." />}
      </>}
    </section>}
  </>;
}
