// Default game content. The admin can change all of this in the app
// (Profils → Administrators); the edited copy is stored in state.config.
// This file is only the starting point for a new install.

export const AREAS = [
  { id: 'physical', name: 'Fiziskās spējas', short: 'Fiziskās', icon: '💪', color: '#f2683c' },
  { id: 'intellectual', name: 'Intelektuālās spējas', short: 'Intelektuālās', icon: '🧠', color: '#3e8ef7' },
  { id: 'emotional', name: 'Emocionālās spējas', short: 'Emocionālās', icon: '❤️', color: '#e5468f' },
];
export const OVERALL_COLOR = '#e3b341';
// Habit types the admin can choose: log time, log an amount, or just mark it done.
export const HABIT_MODES = {
  time: 'Laiks (minūtes vai stundas)',
  count: 'Daudzums (piem., glāzes, lapas)',
  done: 'Tikai atzīme "izdarīts"',
};

export const DEFAULT_CONFIG = {
  version: 1,
  tasksVersion: 2,
  rules: {
    // XP needed to go from skill level L to L+1: round(base * growth^(L-1))
    skillXpBase: 100,
    skillXpGrowth: 1.1,
    // Overall level from total XP of all skills: round(base * growth^(L-1))
    overallXpBase: 300,
    overallXpGrowth: 1.12,
    // Decay: each day without XP in a skill removes this share of one active day's gain
    decayShare: 0.5,
    decayMinLevel: 5,          // levels never drop below this one
    decayLookbackDays: 14,     // "one active day" = average of the active days in this window
    decayMinPerDay: 5,         // smallest decay per inactive day once a skill has XP
    // Area levels (the three rings on the home screen) from the XP of the area's skills
    areaXpBase: 200,
    areaXpGrowth: 1.12,
    maxMinutesPerLog: 240,     // one log can't be longer than 4 hours
    mentorMinLevel: 20,        // overall level needed to create a mentor program
    mentorSharePercent: 10,    // mentors get this % of the bonus XP their students earn
    weeklyTaskCount: 4,        // random weekly tasks each player gets
    monthlyTaskCount: 2,       // random monthly challenges each player gets
    // How the character feels today (home screen), from today's minutes in each area.
    // Below "low" = first mood, from "low" = second, from "high" = third.
    // Habits logged as a count or "done" count as moodMinutesPerMark minutes.
    moodPhysicalLow: 15, moodPhysicalHigh: 45,
    moodIntellectualLow: 15, moodIntellectualHigh: 45,
    moodEmotionalLow: 10, moodEmotionalHigh: 30,
    moodMinutesPerMark: 15,
    mentorTaskXpWeek: 100,     // XP for a mentor's weekly task (set by the admin, not the mentor)
    mentorTaskXpMonth: 300,    // XP for a mentor's monthly task
    mentorBaseParticipants: 5, // participants a level-20 mentor can accept
    mentorParticipantsPerLevel: 1, // +this many per overall level above 20
    mentorBaseTasks: 2,        // tasks a level-20 mentor can create
    mentorLevelsPerTask: 3,    // +1 task every this many levels above 20
  },
  skills: [
    { id: 'strength', area: 'physical', name: 'Spēks', icon: '🏋️' },
    { id: 'endurance', area: 'physical', name: 'Izturība', icon: '🏃' },
    { id: 'flexibility', area: 'physical', name: 'Lokanība', icon: '🤸' },
    { id: 'health', area: 'physical', name: 'Veselība', icon: '🥗' },
    { id: 'knowledge', area: 'intellectual', name: 'Zināšanas', icon: '📚' },
    { id: 'focus', area: 'intellectual', name: 'Fokuss', icon: '🎯' },
    { id: 'languages', area: 'intellectual', name: 'Valodas', icon: '🗣️' },
    { id: 'creativity', area: 'intellectual', name: 'Radošums', icon: '🎨' },
    { id: 'relationships', area: 'emotional', name: 'Attiecības', icon: '👨‍👩‍👧' },
    { id: 'calm', area: 'emotional', name: 'Miers', icon: '🧘' },
    { id: 'discipline', area: 'emotional', name: 'Pašdisciplīna', icon: '🛡️' },
  ],
  // Predefined habits. mode: 'time' (default) | 'count' | 'done'.
  //  time:  xpPerMin = XP per minute, maxMinutesPerDay = daily limit (more gives no XP)
  //  count: unit, xpPerUnit, maxPerDay
  //  done:  xpDone, once a day
  // skills = where the XP goes; weights are shares and should add up to 1.
  habits: [
    { id: 'gym', name: 'Spēka treniņš', icon: '🏋️', xpPerMin: 2, maxMinutesPerDay: 120, skills: [{ id: 'strength', w: 0.8 }, { id: 'discipline', w: 0.2 }] },
    { id: 'run', name: 'Skriešana / kardio', icon: '🏃', xpPerMin: 2, maxMinutesPerDay: 120, skills: [{ id: 'endurance', w: 0.8 }, { id: 'health', w: 0.2 }] },
    { id: 'walk', name: 'Pastaiga', icon: '🚶', xpPerMin: 1, maxMinutesPerDay: 120, skills: [{ id: 'endurance', w: 0.5 }, { id: 'calm', w: 0.5 }] },
    { id: 'stretch', name: 'Stiepšanās / joga', icon: '🤸', xpPerMin: 2, maxMinutesPerDay: 60, skills: [{ id: 'flexibility', w: 0.7 }, { id: 'calm', w: 0.3 }] },
    { id: 'cook', name: 'Veselīga ēdiena gatavošana', icon: '🥗', xpPerMin: 1, maxMinutesPerDay: 90, skills: [{ id: 'health', w: 1 }] },
    { id: 'sleep', name: 'Laicīgi gulēt (pirms 23:00)', icon: '😴', mode: 'done', xpDone: 30, skills: [{ id: 'health', w: 0.6 }, { id: 'discipline', w: 0.4 }] },
    { id: 'water', name: 'Izdzert glāzi ūdens', icon: '💧', mode: 'count', unit: 'glāzes', xpPerUnit: 3, maxPerDay: 8, skills: [{ id: 'health', w: 1 }] },
    { id: 'read', name: 'Lasīt grāmatu', icon: '📚', xpPerMin: 2, maxMinutesPerDay: 120, skills: [{ id: 'knowledge', w: 0.8 }, { id: 'focus', w: 0.2 }] },
    { id: 'study', name: 'Mācīties / kurss', icon: '🎓', xpPerMin: 2, maxMinutesPerDay: 180, skills: [{ id: 'knowledge', w: 0.6 }, { id: 'focus', w: 0.4 }] },
    { id: 'deepwork', name: 'Dziļais darbs bez telefona', icon: '🎯', xpPerMin: 1.5, maxMinutesPerDay: 240, skills: [{ id: 'focus', w: 0.7 }, { id: 'discipline', w: 0.3 }] },
    { id: 'language', name: 'Valodas apguve', icon: '🗣️', xpPerMin: 2, maxMinutesPerDay: 90, skills: [{ id: 'languages', w: 1 }] },
    { id: 'create', name: 'Radošs hobijs', icon: '🎨', xpPerMin: 1.5, maxMinutesPerDay: 120, skills: [{ id: 'creativity', w: 1 }] },
    { id: 'family', name: 'Kvalitatīvs laiks ar ģimeni', icon: '👨‍👩‍👧', xpPerMin: 1.5, maxMinutesPerDay: 180, skills: [{ id: 'relationships', w: 1 }] },
    { id: 'friends', name: 'Laiks ar draugiem', icon: '🤝', xpPerMin: 1, maxMinutesPerDay: 180, skills: [{ id: 'relationships', w: 1 }] },
    { id: 'meditate', name: 'Meditācija / elpošana', icon: '🧘', xpPerMin: 3, maxMinutesPerDay: 45, skills: [{ id: 'calm', w: 1 }] },
    { id: 'journal', name: 'Dienasgrāmata / pateicība', icon: '📝', xpPerMin: 3, maxMinutesPerDay: 30, skills: [{ id: 'calm', w: 1 }] },
    { id: 'nophone', name: 'Bez sociālajiem tīkliem', icon: '📵', xpPerMin: 0.5, maxMinutesPerDay: 240, skills: [{ id: 'discipline', w: 0.6 }, { id: 'focus', w: 0.4 }] },
  ],
  // Tasks. period: 'week' | 'month'.
  //  type 'habitDays':  log `habit` on `count` different days
  //  type 'areaMinutes': log `minutes` in one area (a whole period total)
  //  type 'dayMinutes':  log `minutes` of one area in a single day, `count` days
  //  type 'totalXp':    earn `xp` XP in total
  // Task archive. Every player gets their own random pick each period:
  // rules.weeklyTaskCount weekly tasks and rules.monthlyTaskCount monthly challenges.
  tasks: [
    // ---- weekly
    { id: 'w-family', period: 'week', type: 'habitDays', habit: 'family', count: 1, rewardXp: 60, title: 'Pavadi kvalitatīvu laiku ar ģimeni' },
    { id: 'w-sport', period: 'week', type: 'dayMinutes', area: 'physical', minutes: 30, count: 3, rewardXp: 120, title: 'Veic 30 min sporta aktivitātes 3 dienas' },
    { id: 'w-read', period: 'week', type: 'areaMinutes', area: 'intellectual', minutes: 120, rewardXp: 80, title: 'Velti prātam 2 stundas' },
    { id: 'w-calm', period: 'week', type: 'habitDays', habit: 'meditate', count: 3, rewardXp: 60, title: 'Meditē 3 dienas' },
    { id: 'w-walk', period: 'week', type: 'habitDays', habit: 'walk', count: 4, rewardXp: 60, title: 'Ej pastaigā 4 dienas' },
    { id: 'w-water', period: 'week', type: 'habitDays', habit: 'water', count: 5, rewardXp: 50, title: 'Dzer ūdeni 5 dienas' },
    { id: 'w-sleep', period: 'week', type: 'habitDays', habit: 'sleep', count: 4, rewardXp: 70, title: 'Ej gulēt laicīgi 4 vakarus' },
    { id: 'w-stretch', period: 'week', type: 'habitDays', habit: 'stretch', count: 3, rewardXp: 60, title: 'Izstaipies 3 dienas' },
    { id: 'w-cook', period: 'week', type: 'habitDays', habit: 'cook', count: 2, rewardXp: 50, title: 'Pagatavo veselīgu ēdienu 2 reizes' },
    { id: 'w-mind3h', period: 'week', type: 'areaMinutes', area: 'intellectual', minutes: 180, rewardXp: 100, title: 'Velti prātam 3 stundas' },
    { id: 'w-language', period: 'week', type: 'habitDays', habit: 'language', count: 4, rewardXp: 70, title: 'Mācies valodu 4 dienas' },
    { id: 'w-deep', period: 'week', type: 'dayMinutes', area: 'intellectual', minutes: 60, count: 2, rewardXp: 90, title: 'Divas dienas ar stundu domāšanas darba' },
    { id: 'w-friends', period: 'week', type: 'habitDays', habit: 'friends', count: 1, rewardXp: 50, title: 'Satiec draugus' },
    { id: 'w-journal', period: 'week', type: 'habitDays', habit: 'journal', count: 3, rewardXp: 60, title: 'Raksti dienasgrāmatu 3 dienas' },
    { id: 'w-nophone', period: 'week', type: 'habitDays', habit: 'nophone', count: 3, rewardXp: 70, title: '3 dienas bez sociālajiem tīkliem' },
    { id: 'w-heart', period: 'week', type: 'areaMinutes', area: 'emotional', minutes: 150, rewardXp: 90, title: 'Velti 2,5 stundas sev un tuviniekiem' },
    { id: 'w-run', period: 'week', type: 'habitDays', habit: 'run', count: 2, rewardXp: 70, title: 'Izskrien 2 reizes' },
    { id: 'w-gym', period: 'week', type: 'habitDays', habit: 'gym', count: 3, rewardXp: 90, title: '3 spēka treniņi' },
    { id: 'w-xp', period: 'week', type: 'totalXp', xp: 800, rewardXp: 100, title: 'Iegūstiet kopā 800 XP' },
    { id: 'w-create', period: 'week', type: 'habitDays', habit: 'create', count: 2, rewardXp: 60, title: 'Radošs hobijs 2 reizes' },
    { id: 'w-active', period: 'week', type: 'dayMinutes', area: 'physical', minutes: 45, count: 4, rewardXp: 120, title: '4 dienas pa 45 min kustības' },
    // ---- monthly
    { id: 'm-xp', period: 'month', type: 'totalXp', xp: 3000, rewardXp: 400, title: 'Iegūstiet kopā 3000 XP' },
    { id: 'm-balance', period: 'month', type: 'areaMinutes', area: 'emotional', minutes: 600, rewardXp: 300, title: '10 stundas emocionālajai attīstībai' },
    { id: 'm-gym', period: 'month', type: 'habitDays', habit: 'gym', count: 12, rewardXp: 400, title: '12 spēka treniņi' },
    { id: 'm-run', period: 'month', type: 'habitDays', habit: 'run', count: 10, rewardXp: 350, title: 'Izskrien 10 reizes' },
    { id: 'm-walk', period: 'month', type: 'habitDays', habit: 'walk', count: 20, rewardXp: 350, title: '20 dienas ar pastaigu' },
    { id: 'm-sleep', period: 'month', type: 'habitDays', habit: 'sleep', count: 20, rewardXp: 400, title: '20 vakarus laicīgi gulēt' },
    { id: 'm-water', period: 'month', type: 'habitDays', habit: 'water', count: 25, rewardXp: 300, title: 'Dzer ūdeni 25 dienas' },
    { id: 'm-read', period: 'month', type: 'habitDays', habit: 'read', count: 15, rewardXp: 400, title: 'Lasi grāmatu 15 dienas' },
    { id: 'm-language', period: 'month', type: 'habitDays', habit: 'language', count: 15, rewardXp: 350, title: 'Mācies valodu 15 dienas' },
    { id: 'm-meditate', period: 'month', type: 'habitDays', habit: 'meditate', count: 15, rewardXp: 350, title: 'Meditē 15 dienas' },
    { id: 'm-family', period: 'month', type: 'habitDays', habit: 'family', count: 8, rewardXp: 400, title: '8 dienas kopā ar ģimeni' },
    { id: 'm-journal', period: 'month', type: 'habitDays', habit: 'journal', count: 15, rewardXp: 300, title: 'Raksti dienasgrāmatu 15 dienas' },
    { id: 'm-body20h', period: 'month', type: 'areaMinutes', area: 'physical', minutes: 1200, rewardXp: 450, title: '20 stundas kustībai' },
    { id: 'm-mind20h', period: 'month', type: 'areaMinutes', area: 'intellectual', minutes: 1200, rewardXp: 450, title: '20 stundas prātam' },
    { id: 'm-xp5000', period: 'month', type: 'totalXp', xp: 5000, rewardXp: 500, title: 'Iegūstiet kopā 5000 XP' },
    { id: 'm-deep', period: 'month', type: 'dayMinutes', area: 'intellectual', minutes: 90, count: 10, rewardXp: 450, title: '10 dienas pa 1,5 h prāta darba' },
    { id: 'm-active', period: 'month', type: 'dayMinutes', area: 'physical', minutes: 30, count: 15, rewardXp: 450, title: '15 dienas pa 30 min kustības' },
    { id: 'm-nophone', period: 'month', type: 'habitDays', habit: 'nophone', count: 12, rewardXp: 350, title: '12 dienas bez sociālajiem tīkliem' },
  ],
};
