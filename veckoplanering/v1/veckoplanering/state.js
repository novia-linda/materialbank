

const initialView = new URL(location.href).searchParams.get('view');
const todayText = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Helsinki',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
}).format(new Date());
const today = new Date(todayText + 'T00:00:00Z');
const state = {
  token: '',
  data: null,
  current: '',
  busy: false,
  active: null,
  missingWeek: null,
  mode: ['table', 'gold', 'grade', 'inbox'].includes(initialView) ? initialView : 'week',
  whole: [],
  filtered: [],
  loadedTable: false,
  sortTable: {
    key: 'date',
    dir: 1
  },
  exportRows: [],
  chosenTypes: new Set(),
  courseCache: null,
  courseFetch: null,
  todoDoc: null,
  todoError: '',
  todoPending: 0,
  todoBusy: false,
  goldDate: null
};

export { state, today, todayText };
