(function () {
  const storageKey = "done-web-state-v1";
  const weekdaySymbols = ["月", "火", "水", "木", "金", "土", "日"];

  const statusLabel = document.getElementById("statusLabel");
  const doneButton = document.getElementById("doneButton");
  const undoButton = document.getElementById("undoButton");
  const momentumLabel = document.getElementById("momentumLabel");
  const completionRate = document.getElementById("completionRate");
  const completedCount = document.getElementById("completedCount");
  const currentStreak = document.getElementById("currentStreak");
  const startDateLabel = document.getElementById("startDateLabel");
  const startDateInput = document.getElementById("startDateInput");
  const summaryLabel = document.getElementById("summaryLabel");
  const streakLabel = document.getElementById("streakLabel");
  const progressBar = document.getElementById("progressBar");
  const resetButton = document.getElementById("resetButton");
  const monthLabel = document.getElementById("monthLabel");
  const prevMonthButton = document.getElementById("prevMonthButton");
  const nextMonthButton = document.getElementById("nextMonthButton");
  const calendarGrid = document.getElementById("calendarGrid");

  const today = startOfDay(new Date());
  const todayKey = formatDayKey(today);
  let state = loadState();
  let displayedMonth = startOfMonth(today);

  render();

  doneButton.addEventListener("click", function () {
    if (state.completedDays.includes(todayKey)) return;
    state.completedDays.push(todayKey);
    state.completedDays.sort();
    saveState();
    render();
  });

  undoButton.addEventListener("click", function () {
    state.completedDays = state.completedDays.filter(function (key) {
      return key !== todayKey;
    });
    saveState();
    render();
  });

  startDateInput.addEventListener("change", function (event) {
    const value = event.target.value;
    if (!value) return;
    const nextDate = startOfDay(new Date(value + "T00:00:00"));
    state.startDate = formatDayKey(nextDate > today ? today : nextDate);
    displayedMonth = startOfMonth(parseDayKey(state.startDate));
    saveState();
    render();
  });

  resetButton.addEventListener("click", function () {
    const ok = window.confirm("記録を空にして、開始日を今日に戻します。");
    if (!ok) return;
    state = {
      startDate: todayKey,
      completedDays: []
    };
    displayedMonth = startOfMonth(today);
    saveState();
    render();
  });

  prevMonthButton.addEventListener("click", function () {
    displayedMonth = addMonths(displayedMonth, -1);
    renderCalendar();
  });

  nextMonthButton.addEventListener("click", function () {
    displayedMonth = addMonths(displayedMonth, 1);
    renderCalendar();
  });

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("./sw.js").catch(function () {
        return undefined;
      });
    });
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) {
        return { startDate: todayKey, completedDays: [] };
      }
      const parsed = JSON.parse(raw);
      const startDate = typeof parsed.startDate === "string" ? parsed.startDate : todayKey;
      const completedDays = Array.isArray(parsed.completedDays)
        ? parsed.completedDays.filter(function (value) { return typeof value === "string"; })
        : [];
      return { startDate: startDate, completedDays: Array.from(new Set(completedDays)).sort() };
    } catch (error) {
      return { startDate: todayKey, completedDays: [] };
    }
  }

  function saveState() {
    localStorage.setItem(storageKey, JSON.stringify(state));
  }

  function render() {
    const startDate = clampDate(parseDayKey(state.startDate), today);
    const completedDaysInRange = state.completedDays.filter(function (key) {
      return key >= formatDayKey(startDate) && key <= todayKey;
    });
    const totalTrackedDays = daysBetween(startDate, today) + 1;
    const rate = totalTrackedDays > 0 ? completedDaysInRange.length / totalTrackedDays : 0;
    const isDoneToday = state.completedDays.includes(todayKey);
    const streak = computeCurrentStreak(startDate, state.completedDays);
    const best = computeBestStreak(startDate, state.completedDays);

    state.startDate = formatDayKey(startDate);
    startDateInput.value = state.startDate;

    statusLabel.textContent = isDoneToday ? "今日は記録済みです" : "今日を記録する";
    doneButton.disabled = isDoneToday;
    undoButton.hidden = !isDoneToday;
    momentumLabel.textContent = isDoneToday
      ? (streak > 1 ? streak + "日連続を更新中。" : "最初の1日を記録しました。")
      : (completedDaysInRange.length === 0 ? "今日の記録はまだありません。" : "今日を押すと、積み上がりが続きます。");

    completionRate.textContent = Math.round(rate * 100) + "%";
    completedCount.textContent = completedDaysInRange.length + "日";
    currentStreak.textContent = streak + "日";
    startDateLabel.textContent = formatDateLabel(startDate);
    summaryLabel.textContent = "開始日から今日まで " + totalTrackedDays + " 日中、" + completedDaysInRange.length + " 日を記録。";
    streakLabel.textContent = "最長 " + best + " 日連続。";
    progressBar.style.width = Math.round(rate * 100) + "%";

    if (displayedMonth < startOfMonth(startDate)) {
      displayedMonth = startOfMonth(startDate);
    }
    if (displayedMonth > startOfMonth(today)) {
      displayedMonth = startOfMonth(today);
    }

    resetButton.hidden = completedDaysInRange.length === 0 && state.startDate === todayKey;
    renderCalendar();
    saveState();
  }

  function renderCalendar() {
    const startDate = parseDayKey(state.startDate);
    calendarGrid.innerHTML = "";

    weekdaySymbols.forEach(function (symbol) {
      const node = document.createElement("div");
      node.className = "weekday";
      node.textContent = symbol;
      calendarGrid.appendChild(node);
    });

    const firstDay = startOfMonth(displayedMonth);
    const firstWeekday = mondayBasedWeekday(firstDay);
    const daysInMonth = new Date(firstDay.getFullYear(), firstDay.getMonth() + 1, 0).getDate();

    for (let index = 0; index < firstWeekday; index += 1) {
      const blank = document.createElement("div");
      calendarGrid.appendChild(blank);
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
      const date = new Date(firstDay.getFullYear(), firstDay.getMonth(), day);
      const key = formatDayKey(date);
      const isTrackable = date >= startDate && date <= today;
      const cell = document.createElement("div");
      cell.className = "day-cell";
      if (!isTrackable) cell.classList.add("is-inactive");
      if (isSameDay(date, today)) cell.classList.add("is-today");
      if (state.completedDays.includes(key)) cell.classList.add("is-done");
      cell.textContent = String(day);
      calendarGrid.appendChild(cell);
    }

    monthLabel.textContent = displayedMonth.getFullYear() + "年" + String(displayedMonth.getMonth() + 1).padStart(2, "0") + "月";
    prevMonthButton.disabled = startOfMonth(displayedMonth) <= startOfMonth(startDate);
    nextMonthButton.disabled = startOfMonth(displayedMonth) >= startOfMonth(today);
  }

  function computeCurrentStreak(startDate, completedDays) {
    let anchor = null;
    if (completedDays.includes(todayKey)) {
      anchor = today;
    } else {
      const yesterday = addDays(today, -1);
      if (completedDays.includes(formatDayKey(yesterday))) {
        anchor = yesterday;
      }
    }
    if (!anchor) return 0;

    let streak = 0;
    let cursor = anchor;
    while (cursor >= startDate && completedDays.includes(formatDayKey(cursor))) {
      streak += 1;
      cursor = addDays(cursor, -1);
    }
    return streak;
  }

  function computeBestStreak(startDate, completedDays) {
    const dates = completedDays
      .map(parseDayKey)
      .filter(function (date) { return date >= startDate && date <= today; })
      .sort(function (a, b) { return a - b; });
    if (!dates.length) return 0;

    let best = 1;
    let current = 1;
    for (let index = 1; index < dates.length; index += 1) {
      if (daysBetween(dates[index - 1], dates[index]) === 1) {
        current += 1;
        best = Math.max(best, current);
      } else if (daysBetween(dates[index - 1], dates[index]) > 1) {
        current = 1;
      }
    }
    return best;
  }

  function formatDayKey(date) {
    return [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0")
    ].join("-");
  }

  function parseDayKey(value) {
    const parts = value.split("-").map(Number);
    return startOfDay(new Date(parts[0], parts[1] - 1, parts[2]));
  }

  function formatDateLabel(date) {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric"
    }).format(date);
  }

  function startOfDay(date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  function startOfMonth(date) {
    return new Date(date.getFullYear(), date.getMonth(), 1);
  }

  function addMonths(date, delta) {
    return new Date(date.getFullYear(), date.getMonth() + delta, 1);
  }

  function addDays(date, delta) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + delta);
  }

  function daysBetween(start, end) {
    const millisecondsPerDay = 24 * 60 * 60 * 1000;
    return Math.round((startOfDay(end) - startOfDay(start)) / millisecondsPerDay);
  }

  function clampDate(date, maxDate) {
    return date > maxDate ? maxDate : date;
  }

  function isSameDay(a, b) {
    return formatDayKey(a) === formatDayKey(b);
  }

  function mondayBasedWeekday(date) {
    return (date.getDay() + 6) % 7;
  }
})();
