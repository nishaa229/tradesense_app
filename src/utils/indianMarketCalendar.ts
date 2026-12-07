// Real Indian Stock Market (NSE / BSE) Holiday Calendar & Session Engine

export interface IndianMarketStatus {
  isOpen: boolean;             // True strictly during 09:15 AM - 03:30 PM IST on official trading days
  isPreMarket: boolean;        // 09:00 AM - 09:15 AM IST
  isPostMarket: boolean;       // 03:30 PM - 04:00 PM IST
  isWeekend: boolean;
  isHoliday: boolean;
  holidayName?: string;
  statusTitle: string;         // 'NSE LIVE' | 'MARKET CLOSED' | 'PRE-MARKET' | 'POST-MARKET'
  statusDescription: string;   // Human-readable summary with holiday / schedule info
  nextSessionNotice: string;   // e.g. "Reopens Wednesday, 25 Nov at 09:15 AM IST"
  currentISTTime: string;      // Current IST time string
}

// Comprehensive Gazetted NSE / BSE Trading Holidays (2024 - 2028)
const NSE_BSE_HOLIDAYS: Record<string, string> = {
  // 2024
  '2024-01-22': 'Ayodhya Ram Mandir Pran Pratishtha',
  '2024-01-26': 'Republic Day',
  '2024-03-08': 'Mahashivratri',
  '2024-03-25': 'Holi',
  '2024-03-29': 'Good Friday',
  '2024-04-11': 'Id-Ul-Fitr (Ramzan Id)',
  '2024-04-14': 'Dr. Baba Saheb Ambedkar Jayanti',
  '2024-04-17': 'Ram Navami',
  '2024-05-01': 'Maharashtra Day',
  '2024-05-20': 'Parliamentary Elections 2024',
  '2024-06-17': 'Bakri Id / Eid-ul-Adha',
  '2024-07-17': 'Muharram',
  '2024-08-15': 'Independence Day',
  '2024-10-02': 'Mahatma Gandhi Jayanti',
  '2024-10-12': 'Dussehra',
  '2024-11-01': 'Diwali Laxmi Pujan',
  '2024-11-15': 'Guru Nanak Jayanti',
  '2024-11-20': 'Maharashtra Assembly Elections',
  '2024-12-25': 'Christmas',

  // 2025
  '2025-01-26': 'Republic Day',
  '2025-02-26': 'Mahashivratri',
  '2025-03-14': 'Holi',
  '2025-03-31': 'Id-Ul-Fitr',
  '2025-04-10': 'Mahavir Jayanti',
  '2025-04-14': 'Dr. Baba Saheb Ambedkar Jayanti',
  '2025-04-18': 'Good Friday',
  '2025-05-01': 'Maharashtra Day',
  '2025-06-07': 'Bakri Id',
  '2025-07-06': 'Muharram',
  '2025-08-15': 'Independence Day',
  '2025-08-27': 'Ganesh Chaturthi',
  '2025-10-02': 'Mahatma Gandhi Jayanti',
  '2025-10-21': 'Dussehra',
  '2025-10-22': 'Diwali Balipratipada',
  '2025-11-05': 'Guru Nanak Jayanti',
  '2025-12-25': 'Christmas',

  // 2026
  '2026-01-26': 'Republic Day',
  '2026-02-15': 'Mahashivratri',
  '2026-03-03': 'Holi',
  '2026-03-20': 'Id-Ul-Fitr',
  '2026-04-03': 'Good Friday',
  '2026-04-14': 'Dr. Baba Saheb Ambedkar Jayanti',
  '2026-04-20': 'Mahavir Jayanti',
  '2026-05-01': 'Maharashtra Day',
  '2026-05-27': 'Bakri Id / Eid-ul-Adha',
  '2026-06-25': 'Muharram',
  '2026-08-15': 'Independence Day',
  '2026-09-14': 'Ganesh Chaturthi',
  '2026-10-02': 'Mahatma Gandhi Jayanti',
  '2026-10-20': 'Dussehra',
  '2026-11-08': 'Diwali Laxmi Pujan',
  '2026-11-10': 'Diwali Balipratipada',
  '2026-11-24': 'Guru Nanak Jayanti',
  '2026-12-25': 'Christmas',

  // 2027
  '2027-01-26': 'Republic Day',
  '2027-03-06': 'Mahashivratri',
  '2027-03-22': 'Holi',
  '2027-03-26': 'Good Friday',
  '2027-04-14': 'Dr. Baba Saheb Ambedkar Jayanti',
  '2027-04-19': 'Mahavir Jayanti',
  '2027-05-01': 'Maharashtra Day',
  '2027-05-16': 'Bakri Id / Eid-ul-Adha',
  '2027-06-15': 'Muharram',
  '2027-08-15': 'Independence Day',
  '2027-09-04': 'Ganesh Chaturthi',
  '2027-10-02': 'Mahatma Gandhi Jayanti',
  '2027-10-09': 'Dussehra',
  '2027-10-29': 'Diwali Laxmi Pujan',
  '2027-10-31': 'Diwali Balipratipada',
  '2027-11-14': 'Guru Nanak Jayanti',
  '2027-12-25': 'Christmas',

  // 2028
  '2028-01-26': 'Republic Day',
  '2028-02-23': 'Mahashivratri',
  '2028-03-11': 'Holi',
  '2028-04-07': 'Good Friday',
  '2028-04-14': 'Dr. Baba Saheb Ambedkar Jayanti',
  '2028-05-01': 'Maharashtra Day',
  '2028-08-15': 'Independence Day',
  '2028-10-02': 'Mahatma Gandhi Jayanti',
  '2028-10-18': 'Dussehra',
  '2028-11-06': 'Diwali Laxmi Pujan',
  '2028-12-02': 'Guru Nanak Jayanti',
  '2028-12-25': 'Christmas',
};

// Recurring National Holidays that fall on fixed annual dates
const FIXED_ANNUAL_HOLIDAYS: Record<string, string> = {
  '01-26': 'Republic Day',
  '04-14': 'Dr. Baba Saheb Ambedkar Jayanti',
  '05-01': 'Maharashtra Day',
  '08-15': 'Independence Day',
  '10-02': 'Mahatma Gandhi Jayanti',
  '12-25': 'Christmas',
};

/**
 * Returns accurate Date components in Indian Standard Time (IST, UTC+05:30)
 */
export function getISTDate(baseDate: Date = new Date()): {
  date: Date;
  year: number;
  month: number;
  day: number;
  dayOfWeek: number; // 0 = Sun, 6 = Sat
  hours: number;
  minutes: number;
  dateKey: string;   // 'YYYY-MM-DD'
  monthDayKey: string; // 'MM-DD'
} {
  // Convert UTC time to Asia/Kolkata
  const istFormatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const parts = istFormatter.formatToParts(baseDate);
  const partMap: Record<string, string> = {};
  parts.forEach(p => { partMap[p.type] = p.value; });

  const year = parseInt(partMap.year, 10);
  const month = parseInt(partMap.month, 10);
  const day = parseInt(partMap.day, 10);
  const hours = parseInt(partMap.hour, 10);
  const minutes = parseInt(partMap.minute, 10);

  // Reconstruct local equivalent in IST
  const istDate = new Date(year, month - 1, day, hours, minutes);
  const dayOfWeek = istDate.getDay();

  const pad = (n: number) => String(n).padStart(2, '0');
  const dateKey = `${year}-${pad(month)}-${pad(day)}`;
  const monthDayKey = `${pad(month)}-${pad(day)}`;

  return {
    date: istDate,
    year,
    month,
    day,
    dayOfWeek,
    hours,
    minutes,
    dateKey,
    monthDayKey,
  };
}

/**
 * Checks if a specific date key (YYYY-MM-DD) or MM-DD is an official NSE/BSE holiday
 */
export function checkIsNSEHoliday(dateKey: string, monthDayKey?: string): string | null {
  if (NSE_BSE_HOLIDAYS[dateKey]) {
    return NSE_BSE_HOLIDAYS[dateKey];
  }
  if (monthDayKey && FIXED_ANNUAL_HOLIDAYS[monthDayKey]) {
    return FIXED_ANNUAL_HOLIDAYS[monthDayKey];
  }
  return null;
}

/**
 * Computes next valid trading day and opening time for Indian exchanges
 */
export function getNextTradingSession(currentIST: ReturnType<typeof getISTDate>): string {
  let target = new Date(currentIST.year, currentIST.month - 1, currentIST.day);

  // If today is a trading day and it's before 09:15 AM, next session is today at 09:15 AM
  const todayHoliday = checkIsNSEHoliday(currentIST.dateKey, currentIST.monthDayKey);
  const isTodayTradingDay = currentIST.dayOfWeek !== 0 && currentIST.dayOfWeek !== 6 && !todayHoliday;
  const currentMinute = currentIST.hours * 60 + currentIST.minutes;

  if (isTodayTradingDay && currentMinute < 9 * 60 + 15) {
    return 'Today at 09:15 AM IST';
  }

  // Look ahead up to 14 days to find the next valid trading day
  for (let i = 1; i <= 14; i++) {
    target.setDate(target.getDate() + 1);
    const day = target.getDay();
    if (day === 0 || day === 6) continue; // Skip Saturday & Sunday

    const pad = (n: number) => String(n).padStart(2, '0');
    const y = target.getFullYear();
    const m = pad(target.getMonth() + 1);
    const d = pad(target.getDate());
    const dKey = `${y}-${m}-${d}`;
    const mdKey = `${m}-${d}`;

    const holiday = checkIsNSEHoliday(dKey, mdKey);
    if (!holiday) {
      const weekdayName = target.toLocaleDateString('en-IN', { weekday: 'long' });
      const monthName = target.toLocaleDateString('en-IN', { month: 'short' });
      return `${weekdayName}, ${d} ${monthName} at 09:15 AM IST`;
    }
  }

  return 'Next trading day at 09:15 AM IST';
}

/**
 * Comprehensive real-time status of Indian Stock Exchanges (NSE / BSE)
 */
export function getIndianMarketStatus(customDate?: Date): IndianMarketStatus {
  const ist = getISTDate(customDate || new Date());
  const holidayName = checkIsNSEHoliday(ist.dateKey, ist.monthDayKey);
  const isHoliday = !!holidayName;
  const isWeekend = ist.dayOfWeek === 0 || ist.dayOfWeek === 6;

  const currentMinutes = ist.hours * 60 + ist.minutes;
  const preMarketOpen = 9 * 60;          // 09:00 AM
  const marketOpen = 9 * 60 + 15;        // 09:15 AM
  const marketClose = 15 * 60 + 30;      // 03:30 PM
  const postMarketClose = 16 * 60;       // 04:00 PM

  const timeFormatted = ist.date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  const currentISTTime = `${timeFormatted} IST`;
  const nextSessionNotice = getNextTradingSession(ist);

  // 1. Weekend Check
  if (isWeekend) {
    const dayName = ist.dayOfWeek === 6 ? 'Saturday' : 'Sunday';
    return {
      isOpen: false,
      isPreMarket: false,
      isPostMarket: false,
      isWeekend: true,
      isHoliday: false,
      statusTitle: 'MARKET CLOSED',
      statusDescription: `Market Closed (${dayName} / Weekend)`,
      nextSessionNotice,
      currentISTTime,
    };
  }

  // 2. Official Holiday Check (e.g. Guru Nanak Jayanti, Diwali, Holi)
  if (isHoliday) {
    return {
      isOpen: false,
      isPreMarket: false,
      isPostMarket: false,
      isWeekend: false,
      isHoliday: true,
      holidayName: holidayName || 'National Holiday',
      statusTitle: 'MARKET CLOSED',
      statusDescription: `Market Closed: ${holidayName}`,
      nextSessionNotice,
      currentISTTime,
    };
  }

  // 3. Normal Trading Day Session Breakdown
  if (currentMinutes >= marketOpen && currentMinutes <= marketClose) {
    return {
      isOpen: true,
      isPreMarket: false,
      isPostMarket: false,
      isWeekend: false,
      isHoliday: false,
      statusTitle: 'NSE LIVE',
      statusDescription: 'Live Market Open (09:15 AM - 03:30 PM IST)',
      nextSessionNotice: 'Continuous Live Trading Active',
      currentISTTime,
    };
  }

  if (currentMinutes >= preMarketOpen && currentMinutes < marketOpen) {
    return {
      isOpen: false,
      isPreMarket: true,
      isPostMarket: false,
      isWeekend: false,
      isHoliday: false,
      statusTitle: 'PRE-MARKET',
      statusDescription: 'Pre-Market Order Discovery & Matching',
      nextSessionNotice: 'Normal Trading opens at 09:15 AM IST',
      currentISTTime,
    };
  }

  if (currentMinutes > marketClose && currentMinutes <= postMarketClose) {
    return {
      isOpen: false,
      isPreMarket: false,
      isPostMarket: true,
      isWeekend: false,
      isHoliday: false,
      statusTitle: 'POST-MARKET',
      statusDescription: 'Post-Market Closing Session (Closing Price Trading)',
      nextSessionNotice,
      currentISTTime,
    };
  }

  // Early morning before 09:00 AM or night after 04:00 PM
  return {
    isOpen: false,
    isPreMarket: false,
    isPostMarket: false,
    isWeekend: false,
    isHoliday: false,
    statusTitle: 'MARKET CLOSED',
    statusDescription: currentMinutes < preMarketOpen
      ? 'Pre-Session Closed (Opens at 09:00 AM)'
      : 'Market Closed at 03:30 PM (Post-Market)',
    nextSessionNotice,
    currentISTTime,
  };
}
