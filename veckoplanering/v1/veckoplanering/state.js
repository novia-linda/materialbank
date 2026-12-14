

const initialView = new URL(location.href).searchParams.get('view');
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

export { state };
