import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { playPartyBlower, playJingleBells, playChime, playSchoolBell, playBusHorn, playApplause, playCameraShutter, playSpooky } from '../lib/festiveSounds';
import { 
  X, 
  ChevronLeft, 
  ChevronRight, 
  Cake, 
  Sun, 
  Cloud, 
  CloudRain, 
  Snowflake, 
  StickyNote, 
  Trash2,
  Plus,
  Pencil
} from 'lucide-react';

interface CalendarEvent {
  id: string;
  type: 'birthday' | 'weather' | 'sticky' | 'holiday' | 'conference' | 'fieldtrip' | 'assembly' | 'noschool' | 'earlydismissal' | 'spiritday' | 'pictureday';
  icon?: string;
  text?: string;
  studentName?: string;
  color?: string;
}

interface CalendarOverlayProps {
  calendarData: { events: Record<string, CalendarEvent[]> };
  onUpdateCalendarData: (data: { events: Record<string, CalendarEvent[]> }) => void;
  onClose: () => void;
}

const WEATHER_ICONS = [
  { icon: '☀️', label: 'Sunny', color: 'text-yellow-500' },
  { icon: '☁️', label: 'Cloudy', color: 'text-slate-400' },
  { icon: '🌧️', label: 'Rainy', color: 'text-blue-400' },
  { icon: '❄️', label: 'Snowy', color: 'text-cyan-300' },
  { icon: '⛈️', label: 'Stormy', color: 'text-indigo-600' },
  { icon: '🌬️', label: 'Windy', color: 'text-teal-400' },
];

const HOLIDAYS = [
  { icon: '🎆', label: "New Year's Day" },
  { icon: '🕊️', label: 'MLK Day' },
  { icon: '❤️', label: "Valentine's Day" },
  { icon: '🍀', label: "St. Patrick's Day" },
  { icon: '🐣', label: 'Easter' },
  { icon: '🎖️', label: 'Memorial Day' },
  { icon: '🇺🇸', label: 'Independence Day' },
  { icon: '🛠️', label: 'Labor Day' },
  { icon: '🎃', label: 'Halloween' },
  { icon: '🎖️', label: "Veterans Day" },
  { icon: '🦃', label: 'Thanksgiving' },
  { icon: '🎄', label: 'Christmas' },
];

const SCHOOL_DAY_TOOLS = [
  { icon: '🚌', label: 'Field Trip', type: 'fieldtrip' as const, color: 'bg-amber-500' },
  { icon: '🎤', label: 'Assembly', type: 'assembly' as const, color: 'bg-violet-500' },
  { icon: '🚫', label: 'No School', type: 'noschool' as const, color: 'bg-slate-500' },
  { icon: '🕐', label: 'Early Dismissal', type: 'earlydismissal' as const, color: 'bg-teal-500' },
  { icon: '🎉', label: 'Spirit Day', type: 'spiritday' as const, color: 'bg-pink-500' },
  { icon: '📸', label: 'Picture Day', type: 'pictureday' as const, color: 'bg-sky-500' },
];

const STICKY_COLORS = [
  'bg-yellow-100 border-yellow-200',
  'bg-blue-100 border-blue-200',
  'bg-pink-100 border-pink-200',
  'bg-green-100 border-green-200',
  'bg-purple-100 border-purple-200',
];

const WEATHER_SOUNDS: Record<string, string> = {
  Sunny: 'https://assets.mixkit.co/active_storage/sfx/2019/2019-preview.mp3',
  Rainy: 'https://assets.mixkit.co/active_storage/sfx/2393/2393-preview.mp3',
  Stormy: 'https://assets.mixkit.co/active_storage/sfx/2438/2438-preview.mp3',
  Windy: 'https://assets.mixkit.co/active_storage/sfx/1173/1173-preview.mp3',
  Snowy: 'https://assets.mixkit.co/active_storage/sfx/2533/2533-preview.mp3',
};

const CalendarOverlay: React.FC<CalendarOverlayProps> = ({ 
  calendarData, 
  onUpdateCalendarData, 
  onClose 
}) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDayEvents, setSelectedDayEvents] = useState<{ date: string, events: CalendarEvent[] } | null>(null);
  const [isAddingBirthday, setIsAddingBirthday] = useState<{ date: string } | null>(null);
  const [isAddingSticky, setIsAddingSticky] = useState<{ date: string } | null>(null);
  const [isAddingHoliday, setIsAddingHoliday] = useState<{ date: string } | null>(null);
  const [isAddingConference, setIsAddingConference] = useState<{ date: string } | null>(null);
  const [isEditingSticky, setIsEditingSticky] = useState<{ date: string, event: CalendarEvent } | null>(null);
  // Generic edit — every tool item is editable by the teacher, not just
  // sticky notes. Birthday/conference edit the student name, weather and
  // holiday pick a new icon/label, everything else edits its name.
  const [editingEvent, setEditingEvent] = useState<{ date: string, event: CalendarEvent } | null>(null);
  const [editName, setEditName] = useState('');
  const [editPick, setEditPick] = useState<{ icon: string; text: string } | null>(null);
  const [dragOverDate, setDragOverDate] = useState<string | null>(null);
  const [dragging, setDragging] = useState<null | { type: string; icon: string | React.ReactNode; label: string; color?: string; offsetX: number; offsetY: number; x: number; y: number }>(null);
  // Click-to-place: tap a tool once to "arm" it, then tap a date to place it.
  // Drag-and-drop still works — a press that moves >10px is a drag, not a tap.
  const [armedTool, setArmedTool] = useState<null | { type: string; icon: string | React.ReactNode; label: string; color?: string }>(null);
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({
    celebrations: true,
    planning: true,
    weather: false,
    school: true,
  });
  const [expandedSticky, setExpandedSticky] = useState<CalendarEvent | null>(null);
  const [activeWeatherEffect, setActiveWeatherEffect] = useState<string | null>(null);
  const [celebrationName, setCelebrationName] = useState<string | null>(null);
  const [studentName, setStudentName] = useState('');
  const [stickyText, setStickyText] = useState('');
  const [stickyColor, setStickyColor] = useState(STICKY_COLORS[0]);
  const dayRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const calendarGhostRef = useRef<HTMLDivElement>(null);
  const weatherAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setArmedTool(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const todayStr = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  };

  // Open today's agenda automatically when the calendar opens, so the
  // teacher lands on what matters today instead of an empty grid.
  useEffect(() => {
    const today = todayStr();
    setSelectedDayEvents({ date: today, events: (calendarData?.events || {})[today] || [] });
    // Only on open — closing/reopening the calendar re-runs this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the open agenda in sync when events are added/edited/removed.
  useEffect(() => {
    if (selectedDayEvents) {
      setSelectedDayEvents({
        date: selectedDayEvents.date,
        events: (calendarData?.events || {})[selectedDayEvents.date] || [],
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calendarData]);

  const events = calendarData?.events || {};

  const daysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();
  const firstDayOfMonth = (year: number, month: number) => new Date(year, month, 1).getDay();

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const monthName = currentDate.toLocaleString('default', { month: 'long' });

  const prevMonth = () => setCurrentDate(new Date(year, month - 1, 1));
  const nextMonth = () => setCurrentDate(new Date(year, month + 1, 1));
  const goToToday = () => setCurrentDate(new Date());

  const handleAddEvent = (dateStr: string, event: Omit<CalendarEvent, 'id'>) => {
    const newEvent = { ...event, id: Math.random().toString(36).substr(2, 9) };
    const dayEvents = events[dateStr] || [];
    const updatedEvents = {
      ...events,
      [dateStr]: [...dayEvents, newEvent]
    };
    onUpdateCalendarData({ events: updatedEvents });
  };

  const handleRemoveEvent = (dateStr: string, eventId: string) => {
    const dayEvents = events[dateStr] || [];
    const updatedEvents = {
      ...events,
      [dateStr]: dayEvents.filter(e => e.id !== eventId)
    };
    onUpdateCalendarData({ events: updatedEvents });
  };

  const handleUpdateStickyText = (dateStr: string, eventId: string, text: string) => {
    const dayEvents = events[dateStr] || [];
    const updatedEvents = {
      ...events,
      [dateStr]: dayEvents.map(e => e.id === eventId ? { ...e, text } : e)
    };
    onUpdateCalendarData({ events: updatedEvents });
  };

  const handleUpdateEvent = (dateStr: string, eventId: string, updates: Partial<CalendarEvent>) => {
    const dayEvents = events[dateStr] || [];
    const updatedEvents = {
      ...events,
      [dateStr]: dayEvents.map(e => e.id === eventId ? { ...e, ...updates } : e)
    };
    onUpdateCalendarData({ events: updatedEvents });
  };

  const openEditEvent = (dateStr: string, event: CalendarEvent) => {
    // Sticky notes keep their existing colour-picker editor.
    if (event.type === 'sticky') {
      setStickyText(event.text || '');
      setStickyColor(event.color || STICKY_COLORS[0]);
      setIsEditingSticky({ date: dateStr, event });
      return;
    }
    setEditName(event.studentName || event.text || '');
    setEditPick(
      event.type === 'weather' || event.type === 'holiday'
        ? { icon: event.icon || '', text: event.text || '' }
        : null
    );
    setEditingEvent({ date: dateStr, event });
  };

  const saveEditEvent = () => {
    if (!editingEvent) return;
    const { date, event } = editingEvent;
    if ((event.type === 'weather' || event.type === 'holiday') && editPick) {
      handleUpdateEvent(date, event.id, { icon: editPick.icon, text: editPick.text });
    } else if (event.type === 'birthday' || event.type === 'conference') {
      if (editName.trim()) handleUpdateEvent(date, event.id, { studentName: editName.trim() });
    } else if (editName.trim()) {
      handleUpdateEvent(date, event.id, { text: editName.trim() });
    }
    setEditingEvent(null);
  };

  const handleDrop = (dateStr: string, type: CalendarEvent['type'], extra?: any) => {
    setArmedTool(null);
    if (type === 'birthday') {
      setIsAddingBirthday({ date: dateStr });
    } else if (type === 'sticky') {
      setIsAddingSticky({ date: dateStr });
    } else if (type === 'holiday') {
      setIsAddingHoliday({ date: dateStr });
    } else if (type === 'conference') {
      setIsAddingConference({ date: dateStr });
    } else {
      handleAddEvent(dateStr, { type, ...extra });
      if (type === 'weather' && extra?.text) {
        triggerWeatherEffect(extra.text);
      }
    }
  };

  // Click a date while a tool is armed: place it there, same as dropping it.
  const handleDayClick = (dateStr: string, dayEvents: CalendarEvent[]) => {
    if (armedTool) {
      const extra =
        armedTool.type === 'weather'
          ? { icon: armedTool.icon, text: armedTool.label }
          : SCHOOL_DAY_TOOLS.some(s => s.type === armedTool.type)
            ? { icon: armedTool.icon, text: armedTool.label }
            : {};
      handleDrop(dateStr, armedTool.type as CalendarEvent['type'], extra);
      return;
    }
    setSelectedDayEvents({ date: dateStr, events: dayEvents });
  };

  const DraggableTool: React.FC<{ type: string, icon: string | React.ReactNode, label: string, color?: string }> = ({ type, icon, label, color }) => {
    const isArmed = armedTool?.type === type && armedTool?.label === label;
    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      e.stopPropagation();
      e.preventDefault();
      const startX = e.clientX;
      const startY = e.clientY;
      const rect = e.currentTarget.getBoundingClientRect();
      const offsetX = e.clientX - rect.left;
      const offsetY = e.clientY - rect.top;
      setDragging({ type, icon, label, color, offsetX, offsetY, x: e.clientX, y: e.clientY });
      const move = (ev: PointerEvent) => {
        setDragging(d => d ? { ...d, x: ev.clientX, y: ev.clientY } : null);
      };
      const up = (ev: PointerEvent) => {
        document.removeEventListener('pointermove', move);
        document.removeEventListener('pointerup', up);
        setDragging(null);
        const moved = Math.hypot(ev.clientX - startX, ev.clientY - startY);
        // Tap (moved < 10px) = arm the tool for click-to-place.
        // Drag (moved >= 10px) = drop it on the date under the pointer.
        if (moved < 10) {
          setArmedTool(prev =>
            prev?.type === type && prev?.label === label ? null : { type, icon, label, color }
          );
          return;
        }
        const target = document.elementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null;
        const dayEl = target?.closest('[data-date]') as HTMLElement | null;
        if (dayEl) {
          const dateStr = dayEl.getAttribute('data-date')!;
          const extra =
            type === 'weather'
              ? { icon, text: label }
              : SCHOOL_DAY_TOOLS.some(s => s.type === type)
                ? { icon, text: label }
                : {};
          handleDrop(dateStr, type as any, extra);
        }
      };
      document.addEventListener('pointermove', move);
      document.addEventListener('pointerup', up);
    };

    return (
      <div
        onPointerDown={handlePointerDown}
        role="button"
        aria-pressed={isArmed}
        title={isArmed ? `Tap a date to place ${label}, or tap again to cancel` : `Drag ${label} onto a date, or tap to place it`}
        className={`flex flex-col items-center justify-center gap-1 p-3 rounded-2xl bg-white shadow-sm border-2 cursor-grab active:cursor-grabbing hover:scale-105 transition-all touch-none min-h-[64px] min-w-[72px] ${isArmed ? 'border-blue-500 ring-4 ring-blue-100 bg-blue-50' : 'border-slate-100 hover:border-blue-200'}`}
      >
        <div className="text-4xl leading-none">{icon}</div>
        <span className="text-base font-black uppercase tracking-wider text-slate-500 text-center leading-tight">{label}</span>
        {isArmed && <span className="text-xs font-black text-blue-600 uppercase">Tap a date ✓</span>}
      </div>
    );
  };

  const ToolCategory: React.FC<{ id: string; title: string; emoji: string; children: React.ReactNode }> = ({ id, title, emoji, children }) => {
    const open = expandedCategories[id] !== false;
    return (
      <div className="w-full">
        <button
          type="button"
          onClick={() => setExpandedCategories(prev => ({ ...prev, [id]: !open }))}
          aria-expanded={open}
          className="w-full flex items-center justify-between gap-2 px-3 py-3 rounded-2xl bg-white border-2 border-slate-100 hover:border-blue-200 transition-all min-h-[52px]"
        >
          <span className="flex items-center gap-2 text-base font-black text-slate-700">
            <span className="text-2xl leading-none">{emoji}</span>{title}
          </span>
          <span className={`text-slate-400 text-xl transition-transform ${open ? 'rotate-180' : ''}`}>⌄</span>
        </button>
        {open && <div className="flex md:flex-col gap-3 mt-3 overflow-x-auto md:overflow-visible pb-1">{children}</div>}
      </div>
    );
  };

  const burstConfetti = (colors: string[], count = 120) => {
    confetti({ particleCount: count, spread: 70, origin: { y: 0.6 }, colors });
    // Side cannons, a beat later — it reads as a real party popper.
    setTimeout(() => confetti({ particleCount: 60, angle: 60, spread: 60, origin: { x: 0, y: 0.7 }, colors }), 250);
    setTimeout(() => confetti({ particleCount: 60, angle: 120, spread: 60, origin: { x: 1, y: 0.7 }, colors }), 400);
  };

  const triggerConfetti = (name: string) => {
    setCelebrationName(name);

    // Party blower (synthesized, always works) layered over the
    // existing celebration clip.
    playPartyBlower();
    const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2017/2017-preview.mp3');
    audio.volume = 0.5;
    audio.play().catch(e => console.log('Celebration audio failed:', e));

    burstConfetti(['#FF69B4', '#FFD700', '#00BFFF', '#32CD32', '#FF4500'], 150);
    setTimeout(() => setCelebrationName(null), 4000);
  };

  // One tap on an agenda event plays its sound + effect. Every
  // playful tool gets one — holidays by name, school-day tools by
  // type — so kids learn that tapping is how you play.
  const triggerEventEffect = (event: CalendarEvent) => {
    if (event.type === 'birthday') {
      triggerConfetti(event.studentName || '');
      return;
    }
    if (event.type === 'weather') {
      triggerWeatherEffect(event.text || '');
      return;
    }
    if (event.type === 'sticky') {
      setExpandedSticky(event);
      return;
    }
    if (event.type === 'holiday') {
      const label = event.text || '';
      if (/christmas/i.test(label)) {
        playJingleBells();
        triggerWeatherEffect('Snowy');
      } else if (/halloween/i.test(label)) {
        playSpooky();
        burstConfetti(['#FF7518', '#000000', '#7B2FBE'], 120);
      } else if (/new year/i.test(label)) {
        playPartyBlower();
        burstConfetti(['#FFD700', '#FF69B4', '#00BFFF'], 150);
      } else if (/valentine/i.test(label)) {
        playChime([523.25, 659.25, 783.99, 1046.5]);
        burstConfetti(['#FF69B4', '#FF0000', '#FFB6C1'], 100);
      } else if (/thanksgiving/i.test(label)) {
        playChime([392, 523.25, 659.25]);
        burstConfetti(['#FF7518', '#FFD700', '#8B4513'], 100);
      } else if (/easter/i.test(label)) {
        playChime([523.25, 659.25, 783.99]);
        burstConfetti(['#FFB6C1', '#FFFF99', '#98FB98', '#87CEEB'], 100);
      } else if (/patrick/i.test(label)) {
        playChime([392, 523.25, 587.33]);
        burstConfetti(['#32CD32', '#FFD700', '#228B22'], 100);
      } else {
        playChime();
        burstConfetti(['#FFD700', '#00BFFF', '#FF69B4'], 100);
      }
      return;
    }
    if (event.type === 'fieldtrip') { playBusHorn(); burstConfetti(['#FFD700', '#FF7518'], 60); return; }
    if (event.type === 'assembly') { playApplause(); burstConfetti(['#A855F7', '#FFD700'], 80); return; }
    if (event.type === 'spiritday') { playPartyBlower(); burstConfetti(['#FF69B4', '#FFD700', '#00BFFF'], 120); return; }
    if (event.type === 'pictureday') { playCameraShutter(); burstConfetti(['#87CEEB', '#FFFFFF'], 60); return; }
    if (event.type === 'noschool' || event.type === 'earlydismissal') { playSchoolBell(); return; }
    if (event.type === 'conference') { playChime([523.25, 783.99]); return; }
  };

  const triggerWeatherEffect = (type: string) => {
    if (weatherAudioRef.current) {
      weatherAudioRef.current.pause();
      weatherAudioRef.current = null;
    }

    setActiveWeatherEffect(type);
    
    const soundUrl = WEATHER_SOUNDS[type];
    if (soundUrl) {
      const audio = new Audio(soundUrl);
      audio.volume = 0.4;
      audio.play().catch(e => console.log('Audio play failed:', e));
      weatherAudioRef.current = audio;
    }

    const duration = 6000;
    setTimeout(() => {
      setActiveWeatherEffect(null);
      if (weatherAudioRef.current) {
        weatherAudioRef.current.pause();
        weatherAudioRef.current = null;
      }
    }, duration);
  };

  const renderCalendar = () => {
    const totalDays = daysInMonth(year, month);
    const startDay = firstDayOfMonth(year, month);
    const calendarDays = [];

    for (let i = 0; i < startDay; i++) {
      calendarDays.push(<div key={`empty-${i}`} className="min-h-[80px] sm:min-h-[110px] bg-slate-50/50 border border-slate-100 rounded-xl" />);
    }

    for (let d = 1; d <= totalDays; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dayEvents = events[dateStr] || [];
      const isToday = new Date().toDateString() === new Date(year, month, d).toDateString();

      calendarDays.push(
        <div 
          key={d} 
          ref={el => dayRefs.current[dateStr] = el}
          data-date={dateStr}
          className={`min-h-[80px] sm:min-h-[110px] p-1.5 sm:p-2 border-2 rounded-2xl transition-all relative group overflow-hidden ${
            armedTool
              ? 'border-blue-300 bg-blue-50/40 hover:border-blue-500 hover:ring-4 hover:ring-blue-100 cursor-pointer'
              : dragOverDate === dateStr 
              ? 'border-blue-500 bg-blue-100/50 ring-4 ring-blue-50 shadow-lg scale-[1.02] z-10' 
              : isToday 
                ? 'border-blue-400 bg-blue-50/50 shadow-inner' 
                : 'border-slate-100 bg-white hover:border-blue-200 hover:shadow-md'
          } touch-none`}
          onClick={() => handleDayClick(dateStr, dayEvents)}
          onPointerEnter={() => setDragOverDate(dateStr)}
          onPointerLeave={() => setDragOverDate(null)}
        >
          <span className={`text-base sm:text-lg font-black ${isToday ? 'text-blue-600' : 'text-slate-500'}`}>{d}</span>
          
          <div className="flex flex-wrap gap-0.5 sm:gap-1 mt-0.5 sm:mt-1">
            {dayEvents.map(event => (
              <div key={event.id} className="relative">
                {event.type === 'birthday' && (
                  <div className="w-7 h-7 bg-pink-500 rounded-full flex items-center justify-center text-xs shadow-lg border-2 border-white animate-bounce-gentle z-20" title={`Birthday: ${event.studentName}`}>
                    🎂
                  </div>
                )}
                {event.type === 'holiday' && (
                  <div className="w-7 h-7 bg-orange-500 rounded-full flex items-center justify-center text-xs shadow-lg border-2 border-white z-20" title={event.text}>
                    {event.icon}
                  </div>
                )}
                {event.type === 'conference' && (
                  <div className="w-7 h-7 bg-indigo-500 rounded-full flex items-center justify-center text-xs shadow-lg border-2 border-white z-20" title="Parent-Teacher Conference">
                    🏫
                  </div>
                )}
                {event.type === 'weather' && (
                  <div className="w-6 h-6 bg-blue-50 rounded-full flex items-center justify-center text-xs shadow-sm border border-blue-100" title={event.text}>
                    {event.icon}
                  </div>
                )}
                {event.type === 'sticky' && (
                  <div className={`w-6 h-6 rounded-md flex items-center justify-center text-xs shadow-sm border ${event.color || STICKY_COLORS[0]}`} title={event.text}>
                    📝
                  </div>
                )}
                {(event.type === 'fieldtrip' || event.type === 'assembly' || event.type === 'noschool' || event.type === 'earlydismissal' || event.type === 'spiritday' || event.type === 'pictureday') && (
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs shadow-lg border-2 border-white z-20 ${SCHOOL_DAY_TOOLS.find(s => s.type === event.type)?.color || 'bg-slate-500'} text-white`} title={event.text}>
                    {event.icon}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      );
    }

    return calendarDays;
  };

  return (
    <div className="fixed inset-0 z-[500] flex items-center justify-center p-4 sm:p-8 bg-black/40 backdrop-blur-sm" onClick={onClose}>
      <motion.div 
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        className="bg-white w-full max-w-6xl rounded-[3rem] shadow-2xl overflow-hidden flex flex-col md:flex-row max-h-[90vh] border-[12px] border-blue-50"
        onClick={e => e.stopPropagation()}
      >
        {/* Sidebar Tools */}
        <div className="w-full md:w-64 bg-slate-50 p-6 border-b-4 md:border-b-0 md:border-r-4 border-slate-100 flex md:flex-col gap-4 overflow-x-auto md:overflow-y-auto hide-scrollbar">
          <h3 className="hidden md:block text-base font-black text-slate-500 uppercase tracking-widest mb-2">Calendar Tools</h3>
          <ToolCategory id="celebrations" title="Celebrations" emoji="🎉">
            <DraggableTool type="birthday" icon="🎂" label="Birthday" />
            <DraggableTool type="holiday" icon="🎆" label="Holiday" />
          </ToolCategory>
          <ToolCategory id="planning" title="Planning" emoji="📋">
            <DraggableTool type="conference" icon="🏫" label="Conference" />
            <DraggableTool type="sticky" icon="📝" label="Sticky Note" />
          </ToolCategory>
          <ToolCategory id="weather" title="Weather" emoji="🌤️">
            {WEATHER_ICONS.map(w => (
              <DraggableTool key={w.label} type="weather" icon={w.icon} label={w.label} />
            ))}
          </ToolCategory>
          <ToolCategory id="school" title="School Days" emoji="🏫">
            {SCHOOL_DAY_TOOLS.map(s => (
              <DraggableTool key={s.label} type={s.type} icon={s.icon} label={s.label} />
            ))}
          </ToolCategory>
          <div className="mt-auto hidden md:block p-4 bg-blue-50 rounded-2xl text-base font-bold text-blue-600 italic">
            👆 Tap a tool, then tap a date to place it. Tap an event in the agenda to play its sound!
          </div>
        </div>

        {/* Main Calendar Area */}
        <div className="flex-1 flex flex-col overflow-hidden bg-white">
          {/* Header */}
          <div className="p-4 sm:p-6 bg-blue-500 text-white flex justify-between items-center border-b-8 border-blue-700">
            <div className="flex items-center gap-4 sm:gap-6">
              <div className="w-12 h-12 sm:w-16 sm:h-16 bg-white/20 rounded-2xl flex items-center justify-center text-3xl sm:text-4xl shadow-inner">📅</div>
              <div>
                <h2 className="text-2xl sm:text-3xl font-black tracking-tight">{monthName} {year}</h2>
              </div>
            </div>
            <div className="flex items-center gap-2 sm:gap-4">
              <button 
                onClick={goToToday}
                className="px-5 py-2.5 bg-white/20 hover:bg-white/30 rounded-xl text-base font-black uppercase tracking-widest transition-all active:scale-95 min-h-[44px]"
              >
                Today
              </button>
              <div className="flex bg-blue-600 rounded-2xl p-1 shadow-inner">
                <button onClick={prevMonth} className="p-1.5 sm:p-2 hover:bg-white/10 rounded-xl transition-colors"><ChevronLeft size={18} /></button>
                <button onClick={nextMonth} className="p-1.5 sm:p-2 hover:bg-white/10 rounded-xl transition-colors"><ChevronRight size={18} /></button>
              </div>
              <button onClick={onClose} className="w-8 h-8 sm:w-10 sm:h-10 bg-white/20 hover:bg-rose-500 rounded-xl flex items-center justify-center transition-all active:scale-90"><X size={18} /></button>
            </div>
          </div>

          {armedTool && (
            <div className="mx-4 sm:mx-6 mt-4 p-4 bg-blue-50 border-2 border-blue-200 rounded-2xl flex items-center justify-between gap-4">
              <span className="text-base sm:text-lg font-black text-blue-700">
                {armedTool.icon} Tap a date to place <span className="underline">{armedTool.label}</span>
              </span>
              <button
                onClick={() => setArmedTool(null)}
                className="shrink-0 px-4 py-2 bg-white border-2 border-blue-200 rounded-xl text-base font-black text-blue-600 hover:bg-blue-100 min-h-[44px]"
              >
                Cancel
              </button>
            </div>
          )}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 custom-scrollbar">
            <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-4">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                <div key={day} className="text-center font-black text-slate-500 text-base sm:text-lg uppercase tracking-widest py-2">{day}</div>
              ))}
              {renderCalendar()}
            </div>
          </div>
        </div>


        {/* Day Details Modal — today's agenda opens automatically.
            Friendly, big and simple: a warm header, one big card per
            event with a clear tap-to-play hint, always-visible Edit /
            Delete buttons (hover-only buttons are invisible on touch),
            and quick-add chips so the teacher can add to this day
            without going back to the sidebar. */}
        <AnimatePresence>
          {selectedDayEvents && (
            <div className="fixed inset-0 z-[600] flex items-center justify-center p-4 bg-black/20 backdrop-blur-sm" onClick={() => setSelectedDayEvents(null)}>
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 20 }}
                className="bg-white w-full max-w-lg rounded-[2.5rem] shadow-2xl p-6 sm:p-8 border-8 border-blue-50 max-h-[90vh] overflow-y-auto custom-scrollbar"
                onClick={e => e.stopPropagation()}
              >
                <div className="flex justify-between items-start gap-4 mb-2">
                  <div>
                    <div className="text-4xl mb-1">📅</div>
                    <h3 className="text-2xl sm:text-3xl font-black text-slate-800 leading-tight">
                      {new Date(selectedDayEvents.date + 'T00:00:00').toLocaleDateString('default', { weekday: 'long', month: 'long', day: 'numeric' })}
                    </h3>
                    <p className="text-lg font-bold text-slate-500 mt-1">
                      {selectedDayEvents.date === todayStr()
                        ? (selectedDayEvents.events.length === 0
                            ? "Today is a fresh page! Add something fun below. ✨"
                            : selectedDayEvents.events.length === 1
                              ? "1 fun thing today! 🎉"
                              : `${selectedDayEvents.events.length} fun things today! 🎉`)
                        : selectedDayEvents.events.length === 0
                          ? "Nothing planned yet — add something fun below! ✨"
                          : selectedDayEvents.events.length === 1
                            ? "1 fun thing planned! 🎉"
                            : `${selectedDayEvents.events.length} fun things planned! 🎉`}
                    </p>
                  </div>
                  <button
                    onClick={() => setSelectedDayEvents(null)}
                    aria-label="Close agenda"
                    className="shrink-0 w-11 h-11 min-w-[44px] min-h-[44px] bg-slate-100 hover:bg-rose-100 rounded-2xl flex items-center justify-center text-slate-500 hover:text-rose-500 transition-colors"
                  >
                    <X size={24} />
                  </button>
                </div>
                {selectedDayEvents.date !== todayStr() && (
                  <button
                    onClick={() => {
                      const today = todayStr();
                      setCurrentDate(new Date(today + 'T00:00:00'));
                      setSelectedDayEvents({ date: today, events: events[today] || [] });
                    }}
                    className="mb-4 px-4 py-2 bg-blue-50 hover:bg-blue-100 rounded-full text-base font-black text-blue-600 min-h-[44px]"
                  >
                    ← Back to today
                  </button>
                )}

                <div className="space-y-4">
                  {selectedDayEvents.events.length === 0 ? (
                    <div className="text-center py-8 px-4 bg-blue-50/60 rounded-3xl border-2 border-dashed border-blue-200">
                      <div className="text-6xl mb-3">🌈</div>
                      <div className="text-xl font-black text-slate-700">Nothing planned yet!</div>
                      <div className="text-lg font-bold text-slate-500 mt-1">Tap a button below to add something fun.</div>
                    </div>
                  ) : (
                    selectedDayEvents.events.map(event => (
                      <div key={event.id} className={`p-4 sm:p-5 rounded-3xl border-2 flex items-center gap-4 transition-all hover:scale-[1.01] ${event.type === 'birthday' ? 'bg-pink-50 border-pink-200' : event.type === 'sticky' ? (event.color || STICKY_COLORS[0]) : 'bg-blue-50 border-blue-100'}`}>
                        <button
                          aria-label="Play this event"
                          onClick={() => triggerEventEffect(event)}
                          className="shrink-0 w-14 h-14 sm:w-16 sm:h-16 bg-white rounded-full flex items-center justify-center text-3xl sm:text-4xl shadow-md border-2 border-white active:scale-90 transition-transform"
                        >
                          {event.type === 'birthday' ? '🎂' : event.type === 'conference' ? '🏫' : event.type === 'sticky' ? '📝' : (event.icon || '⭐')}
                        </button>
                        <div className="flex-1 min-w-0">
                          {event.type === 'birthday' && (
                            <>
                              <div className="font-black text-slate-900 text-xl sm:text-2xl truncate">{event.studentName} 🎉</div>
                              <div className="text-base font-bold text-pink-500">Birthday! 🎂</div>
                              <span className="inline-block mt-1 px-3 py-1 bg-pink-500 text-white rounded-full text-sm font-black animate-pulse">👆 Tap me!</span>
                            </>
                          )}
                          {event.type === 'holiday' && (
                            <>
                              <div className="font-black text-slate-900 text-xl sm:text-2xl">{event.text}</div>
                              <div className="text-base font-bold text-slate-500">Holiday fun! 🎆</div>
                              <span className="inline-block mt-1 px-3 py-1 bg-orange-500 text-white rounded-full text-sm font-black animate-pulse">👆 Tap me!</span>
                            </>
                          )}
                          {event.type === 'conference' && (
                            <>
                              <div className="font-black text-slate-900 text-xl sm:text-2xl">Parent-Teacher Conference</div>
                              {event.studentName && <div className="text-lg font-bold text-slate-700">Student: {event.studentName}</div>}
                              <div className="text-base font-bold text-slate-500">A chat with the family 🏫</div>
                              <span className="inline-block mt-1 px-3 py-1 bg-indigo-500 text-white rounded-full text-sm font-black animate-pulse">👆 Tap me!</span>
                            </>
                          )}
                          {event.type === 'weather' && (
                            <>
                              <div className="font-black text-slate-900 text-xl sm:text-2xl">{event.text}</div>
                              <div className="text-base font-bold text-blue-500">Weather! 🌦️</div>
                              <span className="inline-block mt-1 px-3 py-1 bg-blue-500 text-white rounded-full text-sm font-black animate-pulse">👆 Tap me!</span>
                            </>
                          )}
                          {event.type === 'sticky' && (
                            <>
                              <div className="font-bold text-slate-700 whitespace-pre-wrap text-xl line-clamp-3">{event.text}</div>
                              <div className="text-base font-bold text-slate-500">A note for you! 📝</div>
                              <span className="inline-block mt-1 px-3 py-1 bg-slate-700 text-white rounded-full text-sm font-black animate-pulse">👆 Tap me!</span>
                            </>
                          )}
                          {(event.type === 'fieldtrip' || event.type === 'assembly' || event.type === 'noschool' || event.type === 'earlydismissal' || event.type === 'spiritday' || event.type === 'pictureday') && (
                            <>
                              <div className="font-black text-slate-900 text-xl sm:text-2xl">{event.text}</div>
                              <div className="text-base font-bold text-slate-500">A special school day! ✨</div>
                              <span className="inline-block mt-1 px-3 py-1 bg-teal-500 text-white rounded-full text-sm font-black animate-pulse">👆 Tap me!</span>
                            </>
                          )}
                        </div>
                        <div className="flex flex-col gap-2 shrink-0">
                          <button
                            onClick={(e) => { e.stopPropagation(); openEditEvent(selectedDayEvents.date, event); }}
                            aria-label={`Edit ${event.text || event.studentName || 'event'}`}
                            className="w-11 h-11 min-w-[44px] min-h-[44px] bg-white border-2 border-blue-100 rounded-2xl flex items-center justify-center text-blue-500 hover:bg-blue-100 active:scale-90 transition-all"
                          >
                            <Pencil size={20} />
                          </button>
                          <button
                            onClick={(e) => { e.stopPropagation(); handleRemoveEvent(selectedDayEvents.date, event.id); }}
                            aria-label={`Delete ${event.text || event.studentName || 'event'}`}
                            className="w-11 h-11 min-w-[44px] min-h-[44px] bg-white border-2 border-rose-100 rounded-2xl flex items-center justify-center text-rose-500 hover:bg-rose-100 active:scale-90 transition-all"
                          >
                            <Trash2 size={20} />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Quick-add: add to this day without leaving the agenda */}
                <div className="mt-6 pt-5 border-t-2 border-dashed border-slate-200">
                  <div className="text-base font-black text-slate-500 uppercase tracking-widest mb-3">Add to this day</div>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { type: 'birthday' as const, icon: '🎂', label: 'Birthday' },
                      { type: 'holiday' as const, icon: '🎆', label: 'Holiday' },
                      { type: 'conference' as const, icon: '🏫', label: 'Conference' },
                      { type: 'sticky' as const, icon: '📝', label: 'Note' },
                      { type: 'fieldtrip' as const, icon: '🚌', label: 'Field Trip' },
                      { type: 'pictureday' as const, icon: '📸', label: 'Picture Day' },
                    ].map(chip => (
                      <button
                        key={chip.label}
                        onClick={() => handleDrop(selectedDayEvents.date, chip.type, chip.type === 'fieldtrip' || chip.type === 'pictureday' ? { icon: chip.icon, text: chip.label } : {})}
                        className="flex items-center gap-2 px-4 py-2.5 bg-white border-2 border-slate-200 hover:border-blue-300 hover:bg-blue-50 rounded-full text-base font-black text-slate-700 min-h-[48px] active:scale-95 transition-all"
                      >
                        <span className="text-xl leading-none">{chip.icon}</span>{chip.label}
                      </button>
                    ))}
                  </div>
                  <p className="text-base font-black text-blue-600 mt-3">👆 Tap any event to play its sound — tap ✏️ to rename it.</p>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Edit any event — teacher can rename it, pick a new weather
            or holiday, or change the student name. */}
        <AnimatePresence>
          {editingEvent && (
            <div className="fixed inset-0 z-[750] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm" onClick={() => setEditingEvent(null)}>
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl p-8 border-8 border-blue-100 max-h-[90vh] overflow-y-auto custom-scrollbar"
                onClick={e => e.stopPropagation()}
              >
                <h3 className="text-2xl sm:text-3xl font-black text-slate-800 mb-2 text-center">
                  Edit {editingEvent.event.type === 'birthday' ? 'Birthday 🎂' : editingEvent.event.type === 'conference' ? 'Conference 🏫' : editingEvent.event.type === 'weather' ? 'Weather 🌦️' : editingEvent.event.type === 'holiday' ? 'Holiday 🎆' : 'Event ✨'}
                </h3>
                <p className="text-lg font-bold text-slate-500 text-center mb-6">Teachers can rename anything here.</p>

                {(editingEvent.event.type === 'weather') && (
                  <div className="grid grid-cols-3 gap-3 mb-6">
                    {WEATHER_ICONS.map(w => (
                      <button
                        key={w.label}
                        onClick={() => setEditPick({ icon: w.icon, text: w.label })}
                        className={`flex flex-col items-center gap-1 p-4 rounded-2xl border-2 min-h-[72px] ${editPick?.text === w.label ? 'border-blue-500 bg-blue-50 ring-2 ring-blue-200' : 'border-slate-100 bg-slate-50 hover:border-blue-200'}`}
                      >
                        <span className="text-3xl leading-none">{w.icon}</span>
                        <span className="text-sm font-black text-slate-700">{w.label}</span>
                      </button>
                    ))}
                  </div>
                )}

                {(editingEvent.event.type === 'holiday') && (
                  <div className="grid grid-cols-3 gap-3 mb-6 max-h-[300px] overflow-y-auto custom-scrollbar p-1">
                    {HOLIDAYS.map(h => (
                      <button
                        key={h.label}
                        onClick={() => { setEditPick({ icon: h.icon, text: h.label }); setEditName(h.label); }}
                        className={`flex flex-col items-center gap-1 p-3 rounded-2xl border-2 min-h-[72px] ${editPick?.text === h.label ? 'border-blue-500 bg-blue-50 ring-2 ring-blue-200' : 'border-slate-100 bg-slate-50 hover:border-blue-200'}`}
                      >
                        <span className="text-3xl leading-none">{h.icon}</span>
                        <span className="text-sm font-black text-slate-900 text-center leading-tight">{h.label}</span>
                      </button>
                    ))}
                  </div>
                )}

                {editingEvent.event.type !== 'weather' && (
                  <div className="mb-6">
                    <label className="block text-base font-black text-slate-500 uppercase tracking-widest mb-2">
                      {editingEvent.event.type === 'birthday' || editingEvent.event.type === 'conference' ? 'Student name' : 'Event name'}
                    </label>
                    <input
                      type="text"
                      value={editName}
                      onChange={e => setEditName(e.target.value)}
                      placeholder="Give it a name…"
                      autoFocus
                      className="w-full px-6 py-4 rounded-2xl bg-slate-50 border-4 border-slate-100 focus:border-blue-300 outline-none font-bold text-xl"
                    />
                  </div>
                )}

                <div className="flex gap-4">
                  <button onClick={() => setEditingEvent(null)} className="flex-1 py-4 rounded-2xl font-black text-slate-500 bg-slate-100 hover:bg-slate-200 transition-all text-lg min-h-[56px]">Cancel</button>
                  <button onClick={saveEditEvent} className="flex-1 py-4 rounded-2xl font-black text-white bg-blue-500 hover:bg-blue-600 shadow-xl transition-all text-lg min-h-[56px]">Save ✓</button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {isAddingHoliday && (
            <div className="fixed inset-0 z-[700] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm" onClick={() => setIsAddingHoliday(null)}>
              <motion.div 
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl p-8 border-8 border-orange-100"
                onClick={e => e.stopPropagation()}
              >
                <h3 className="text-2xl font-black text-slate-800 mb-6 text-center">Select a Holiday 🎆</h3>
                <div className="grid grid-cols-3 gap-4 max-h-[400px] overflow-y-auto p-2 custom-scrollbar">
                  {HOLIDAYS.map(h => (
                    <button 
                      key={h.label}
                      onClick={() => {
                        handleAddEvent(isAddingHoliday.date, { type: 'holiday', icon: h.icon, text: h.label });
                        setIsAddingHoliday(null);
                      }}
                      className="flex flex-col items-center gap-2 p-4 rounded-2xl bg-orange-50 hover:bg-orange-100 border-2 border-transparent hover:border-orange-200 transition-all group"
                    >
                      <span className="text-4xl group-hover:scale-110 transition-transform">{h.icon}</span>
                      <span className="text-sm font-black uppercase tracking-tight text-slate-900 text-center leading-tight">{h.label}</span>
                    </button>
                  ))}
                </div>
                <button onClick={() => setIsAddingHoliday(null)} className="w-full mt-6 py-4 rounded-2xl font-black text-slate-400 hover:bg-slate-50 transition-colors text-lg">Cancel</button>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {isAddingConference && (
            <div className="fixed inset-0 z-[700] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm" onClick={() => setIsAddingConference(null)}>
              <motion.div 
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl p-8 border-8 border-indigo-100"
                onClick={e => e.stopPropagation()}
              >
                <h3 className="text-2xl font-black text-slate-800 mb-6 text-center">Parent-Teacher Conference 🏫</h3>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-black text-slate-400 uppercase tracking-widest mb-2">Student Name (Optional)</label>
                    <input 
                      type="text"
                      value={studentName}
                      onChange={(e) => setStudentName(e.target.value)}
                      placeholder="Enter student name..."
                      className="w-full px-6 py-4 rounded-2xl bg-slate-50 border-4 border-slate-100 focus:border-indigo-300 outline-none font-bold text-lg"
                      autoFocus
                    />
                  </div>
                  <div className="flex gap-4 pt-4">
                    <button 
                      onClick={() => setIsAddingConference(null)}
                      className="flex-1 py-4 rounded-2xl font-black text-slate-400 bg-slate-100 hover:bg-slate-200 transition-all"
                    >
                      Cancel
                    </button>
                    <button 
                      onClick={() => {
                        handleAddEvent(isAddingConference.date, { 
                          type: 'conference', 
                          icon: '🏫', 
                          text: 'Parent-Teacher Conference',
                          studentName: studentName.trim() || undefined
                        });
                        setStudentName('');
                        setIsAddingConference(null);
                      }}
                      className="flex-1 py-4 rounded-2xl font-black text-white bg-indigo-500 hover:bg-indigo-600 shadow-xl shadow-indigo-200 transition-all"
                    >
                      Add Event
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {isEditingSticky && (
            <div className="fixed inset-0 z-[700] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm" onClick={() => setIsEditingSticky(null)}>
              <motion.div 
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className={`w-full max-w-sm rounded-[2.5rem] shadow-2xl p-8 border-8 ${stickyColor}`}
                onClick={e => e.stopPropagation()}
              >
                <h3 className="text-2xl font-black text-slate-800 mb-6 text-center">Edit Sticky Note 📝</h3>
                <div className="flex justify-center gap-3 mb-6">
                  {STICKY_COLORS.map(color => (
                    <button 
                      key={color}
                      onClick={() => setStickyColor(color)}
                      className={`w-8 h-8 rounded-full border-2 ${color} ${stickyColor === color ? 'ring-2 ring-blue-400 scale-110' : 'opacity-60 hover:opacity-100'}`}
                    />
                  ))}
                </div>
                <textarea 
                  value={stickyText}
                  onChange={(e) => setStickyText(e.target.value)}
                  placeholder="Type your note here..."
                  className="w-full h-40 p-6 rounded-2xl bg-white/50 border-4 border-white/20 focus:border-white/40 outline-none font-bold text-lg resize-none placeholder:text-slate-400"
                  autoFocus
                />
                <div className="flex gap-4 mt-6">
                  <button 
                    onClick={() => setIsEditingSticky(null)}
                    className="flex-1 py-4 rounded-2xl font-black text-slate-500 bg-white/30 hover:bg-white/50 transition-all"
                  >
                    Cancel
                  </button>
                  <button 
                    onClick={() => {
                      if (stickyText.trim()) {
                        handleUpdateStickyText(isEditingSticky.date, isEditingSticky.event.id, stickyText.trim());
                        // Also update color if it changed
                        handleUpdateEvent(isEditingSticky.date, isEditingSticky.event.id, { color: stickyColor });
                        
                        // Update selectedDayEvents to reflect changes in the list
                        if (selectedDayEvents) {
                          setSelectedDayEvents({
                            ...selectedDayEvents,
                            events: selectedDayEvents.events.map(e => 
                              e.id === isEditingSticky.event.id 
                                ? { ...e, text: stickyText.trim(), color: stickyColor } 
                                : e
                            )
                          });
                        }
                        
                        setStickyText('');
                        setIsEditingSticky(null);
                      }
                    }}
                    className="flex-1 py-4 rounded-2xl font-black text-white bg-slate-800 hover:bg-slate-900 shadow-xl transition-all"
                  >
                    Update
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Sticky Note Modal */}
        <AnimatePresence>
          {isAddingSticky && (
            <div className="fixed inset-0 z-[700] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm" onClick={() => setIsAddingSticky(null)}>
              <motion.div 
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className={`w-full max-w-sm rounded-[2.5rem] shadow-2xl p-8 border-8 ${stickyColor}`}
                onClick={e => e.stopPropagation()}
              >
                <h3 className="text-2xl font-black text-slate-800 mb-2">Add a Note 📝</h3>
                <div className="flex gap-2 mb-6">
                  {STICKY_COLORS.map(color => (
                    <button 
                      key={color}
                      onClick={() => setStickyColor(color)}
                      className={`w-8 h-8 rounded-full border-2 ${color} ${stickyColor === color ? 'ring-2 ring-blue-400 scale-110' : 'opacity-60 hover:opacity-100'}`}
                    />
                  ))}
                </div>
                <textarea 
                  autoFocus
                  className="w-full px-6 py-4 rounded-2xl bg-white/50 border-4 border-black/5 focus:border-black/10 outline-none font-bold text-lg mb-6 resize-none"
                  placeholder="What's the note?"
                  rows={4}
                  value={stickyText}
                  onChange={e => setStickyText(e.target.value)}
                />
                <div className="flex gap-4">
                  <button onClick={() => setIsAddingSticky(null)} className="flex-1 py-4 rounded-2xl font-black text-slate-400 hover:bg-slate-50 transition-colors">Cancel</button>
                  <button 
                    onClick={() => {
                      if (stickyText.trim()) {
                        handleAddEvent(isAddingSticky.date, { type: 'sticky', text: stickyText.trim(), color: stickyColor });
                        setStickyText('');
                        setIsAddingSticky(null);
                      }
                    }}
                    className="flex-1 bg-blue-500 text-white font-black py-4 rounded-2xl shadow-xl hover:scale-105 active:scale-95 transition-all"
                  >
                    Save Note
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
        <AnimatePresence>
          {isAddingBirthday && (
            <div className="fixed inset-0 z-[700] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm" onClick={() => setIsAddingBirthday(null)}>
              <motion.div 
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="bg-white w-full max-w-sm rounded-[2.5rem] shadow-2xl p-8 border-8 border-pink-100"
                onClick={e => e.stopPropagation()}
              >
                <h3 className="text-2xl font-black text-slate-800 mb-2">Whose birthday? 🎂</h3>
                <p className="text-slate-400 font-bold text-lg mb-6">Enter the student's name below.</p>
                <input 
                  type="text" 
                  autoFocus
                  className="w-full px-6 py-4 rounded-2xl border-4 border-pink-50 focus:border-pink-300 outline-none font-black text-xl mb-6"
                  placeholder="Student Name"
                  value={studentName}
                  onChange={e => setStudentName(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && studentName.trim()) {
                      handleAddEvent(isAddingBirthday.date, { type: 'birthday', studentName: studentName.trim() });
                      setStudentName('');
                      setIsAddingBirthday(null);
                    }
                  }}
                />
                <div className="flex gap-4">
                  <button onClick={() => setIsAddingBirthday(null)} className="flex-1 py-4 rounded-2xl font-black text-slate-400 hover:bg-slate-50 transition-colors text-lg">Cancel</button>
                  <button 
                    onClick={() => {
                      if (studentName.trim()) {
                        handleAddEvent(isAddingBirthday.date, { type: 'birthday', studentName: studentName.trim() });
                        setStudentName('');
                        setIsAddingBirthday(null);
                      }
                    }}
                    className="flex-1 bg-pink-500 text-white font-black py-4 rounded-2xl shadow-xl hover:scale-105 active:scale-95 transition-all text-lg"
                  >
                    Add 🎂
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Expanded Sticky Note */}
        <AnimatePresence>
          {expandedSticky && (
            <div className="fixed inset-0 z-[800] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md" onClick={() => setExpandedSticky(null)}>
              <motion.div 
                initial={{ opacity: 0, scale: 0.5, rotate: -10 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                exit={{ opacity: 0, scale: 0.5, rotate: 10 }}
                className={`w-full max-w-lg aspect-square rounded-3xl shadow-2xl p-12 flex flex-col items-center justify-center text-center relative border-8 ${expandedSticky.color || STICKY_COLORS[0]}`}
                onClick={e => e.stopPropagation()}
              >
                <button onClick={() => setExpandedSticky(null)} className="absolute top-6 right-6 text-slate-400 hover:text-slate-600"><X size={32} /></button>
                <div className="text-3xl font-black text-slate-800 whitespace-pre-wrap leading-relaxed">
                  {expandedSticky.text}
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Weather Effects Overlay */}
        <AnimatePresence>
          {activeWeatherEffect && (
            <div className="fixed inset-0 z-[900] pointer-events-none overflow-hidden">
              {activeWeatherEffect === 'Rainy' && (
                <div className="absolute inset-0 bg-blue-900/10 animate-rain">
                  {[...Array(50)].map((_, i) => (
                    <div key={i} className="absolute w-0.5 h-8 bg-blue-400/40 rounded-full" style={{ left: `${Math.random() * 100}%`, top: `${Math.random() * 100}%`, animation: `rain-drop ${0.5 + Math.random()}s linear infinite` }} />
                  ))}
                </div>
              )}
              {activeWeatherEffect === 'Cloudy' && (
                <div className="absolute inset-0 overflow-hidden">
                  {[...Array(12)].map((_, i) => (
                    <div 
                      key={i} 
                      className="absolute text-[12rem] opacity-60" 
                      style={{ 
                        top: `${-10 + Math.random() * 90}%`, 
                        left: '-400px',
                        animation: `cloud-move ${4 + Math.random() * 2}s linear forwards`,
                        animationDelay: `${Math.random() * 0.5}s`
                      }}
                    >
                      ☁️
                    </div>
                  ))}
                </div>
              )}
              {activeWeatherEffect === 'Snowy' && (
                <div className="absolute inset-0">
                  {[...Array(50)].map((_, i) => (
                    <div key={i} className="absolute text-white animate-snow" style={{ left: `${Math.random() * 100}%`, top: `${Math.random() * 100}%`, fontSize: `${10 + Math.random() * 20}px`, animation: `snow-fall ${3 + Math.random() * 5}s linear infinite` }}>❄️</div>
                  ))}
                </div>
              )}
              {activeWeatherEffect === 'Stormy' && (
                <div className="absolute inset-0 bg-slate-900/20 animate-lightning">
                  {[...Array(5)].map((_, i) => (
                    <div 
                      key={i} 
                      className="absolute w-1.5 bg-blue-200 shadow-[0_0_30px_rgba(0,191,255,1)]"
                      style={{ 
                        left: `${10 + Math.random() * 80}%`, 
                        top: '-100px',
                        height: '120vh',
                        transform: `rotate(${Math.random() * 10 - 5}deg)`,
                        animation: `lightning-bolt ${0.5 + Math.random() * 1}s infinite`,
                        animationDelay: `${Math.random() * 0.5}s`
                      }}
                    />
                  ))}
                </div>
              )}
              {activeWeatherEffect === 'Sunny' && (
                <div className="absolute inset-0 bg-yellow-400/10 animate-sun-glow flex items-center justify-center">
                  <motion.div 
                    initial={{ scale: 0, rotate: -30 }}
                    animate={{ 
                      scale: [0, 1.2, 1.1],
                      rotate: [0, 5, -5, 0]
                    }}
                    transition={{ duration: 0.8, times: [0, 0.6, 1] }}
                    className="text-[18rem] sm:text-[25rem] drop-shadow-[0_0_60px_rgba(255,220,0,0.6)] filter"
                  >
                    🌞
                  </motion.div>
                </div>
              )}
              {activeWeatherEffect === 'Windy' && (
                <div className="absolute inset-0 overflow-hidden">
                  {/* Breeze lines */}
                  {[...Array(15)].map((_, i) => (
                    <motion.div
                      key={`breeze-${i}`}
                      initial={{ x: "-20vw", opacity: 0, y: `${Math.random() * 100}%` }}
                      animate={{ 
                        x: ["-20vw", "120vw"],
                        opacity: [0, 0.2, 0.2, 0],
                        y: [
                          `${Math.random() * 100}%`, 
                          `${Math.random() * 100}%`, 
                          `${Math.random() * 100}%`, 
                          `${Math.random() * 100}%`
                        ]
                      }}
                      transition={{ 
                        duration: 3 + Math.random() * 3,
                        repeat: Infinity,
                        ease: "easeInOut",
                        delay: Math.random() * 2
                      }}
                      className="absolute h-1 w-64 bg-white/30 blur-sm rounded-full"
                    />
                  ))}
                  {/* Whirling leaves */}
                  {[...Array(20)].map((_, i) => (
                    <motion.div
                      key={`leaf-${i}`}
                      initial={{ 
                        x: "-10vw", 
                        y: `${Math.random() * 100}%`,
                        rotate: 0,
                        scale: 0.5 + Math.random() * 0.7
                      }}
                      animate={{ 
                        x: "110vw",
                        y: [
                          `${Math.random() * 100}%`, 
                          `${Math.random() * 100}%`, 
                          `${Math.random() * 100}%`, 
                          `${Math.random() * 100}%`
                        ],
                        rotate: [0, 360, 720, 1080],
                      }}
                      transition={{ 
                        duration: 4 + Math.random() * 4,
                        repeat: Infinity,
                        ease: "linear",
                        delay: Math.random() * 3
                      }}
                      className="absolute text-4xl drop-shadow-sm"
                    >
                      🍃
                    </motion.div>
                  ))}
                </div>
              )}
            </div>
          )}
        </AnimatePresence>

        {/* Birthday Celebration Overlay */}
        <AnimatePresence>
          {celebrationName && (
            <div className="fixed inset-0 z-[1000] flex items-center justify-center pointer-events-none">
              <motion.div 
                initial={{ opacity: 0, scale: 0.5, y: 50 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 1.5, y: -100 }}
                className="bg-white/90 backdrop-blur-md px-12 py-8 rounded-[3rem] shadow-2xl border-8 border-pink-400 text-center"
              >
                <div className="text-6xl mb-4">🎂✨</div>
                <h2 className="text-5xl font-black text-pink-600 mb-2">Happy Birthday!</h2>
                <div className="text-7xl font-black text-black uppercase tracking-tighter">
                  {celebrationName}
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </motion.div>

      {dragging && (
        <div
          className="fixed z-[1000] pointer-events-none flex flex-col items-center gap-1 p-3 rounded-2xl bg-white shadow-2xl border-2 border-blue-400 opacity-90"
          style={{ left: dragging.x - dragging.offsetX, top: dragging.y - dragging.offsetY }}
        >
          <div className="text-4xl leading-none">{dragging.icon}</div>
          <span className="text-base font-black uppercase tracking-wider text-slate-500">{dragging.label}</span>
        </div>
      )}

      <style>{`
        @keyframes bounce-gentle { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-5px); } }
        @keyframes rain-drop { from { transform: translateY(-100vh); } to { transform: translateY(100vh); } }
        @keyframes snow-fall { from { transform: translateY(-100vh) rotate(0deg); } to { transform: translateY(100vh) rotate(360deg); } }
        @keyframes lightning { 0%, 85%, 90%, 95%, 100% { background-color: transparent; } 88%, 92%, 98% { background-color: rgba(255,255,255,0.4); } }
        @keyframes lightning-bolt { 0%, 94%, 100% { opacity: 0; } 95%, 98% { opacity: 1; } }
        @keyframes cloud-move { from { transform: translateX(0); } to { transform: translateX(150vw); } }
        @keyframes sun-glow { 0%, 100% { background-color: rgba(255,220,0,0.05); } 50% { background-color: rgba(255,220,0,0.15); } }
        @keyframes wind-blow { from { transform: translateX(-100vw); } to { transform: translateX(100vw); } }
        
        .animate-bounce-gentle { animation: bounce-gentle 2s ease-in-out infinite; }
        .animate-lightning { animation: lightning 4s infinite; }
        .animate-sun-glow { animation: sun-glow 3s ease-in-out infinite; }
      `}</style>
    </div>
  );
};

export default CalendarOverlay;
